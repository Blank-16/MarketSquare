# MarketSquare architecture

## Design goals

MarketSquare is designed around four properties: correctness at commerce boundaries, horizontal application scaling, explicit failure handling, and code that a small team can operate. It is not presented as a completed hyperscale platform. The repository provides the application and infrastructure seams needed to measure and evolve toward that scale.

## System shape

The backend is a stateless modular monolith deployed as replicated ECS tasks. Packages own their domain model and API:

- `auth` owns users and refresh sessions.
- `administration` owns staff invitations, account lifecycle controls, and control-plane audit events.
- `account` owns buyer addresses.
- `catalog` owns products, images, variants, and inventory counters.
- `cart` owns ephemeral cart state in Redis.
- `promotion` owns coupon policy.
- `order` owns checkout, order snapshots, fulfillment, returns, and the payment saga.
- `payment` owns Stripe integration and payment records.
- `fraud` owns deterministic risk assessment, review evidence, manual decisions, and refund-retry queries.
- `seller`, `review`, `wishlist`, `support`, and `notification` own their corresponding workflows.
- `common` contains security, error contracts, request correlation, paging, infrastructure configuration, and the outbox.

Synchronous operations remain in one process while they require a shared database transaction. Cross-consistency-boundary work uses durable events. This avoids premature network boundaries without hiding future service-extraction seams.

```text
Browser
  -> AWS WAF / HTTPS ALB
     -> Next.js Fargate tasks
     -> Spring Boot Fargate tasks
        -> RDS Proxy -> PostgreSQL
        -> ElastiCache Valkey cluster
        -> Amazon MQ RabbitMQ cluster
        -> Stripe API
```

## Data ownership and tenancy

PostgreSQL is the system of record. Shared tables use buyer or seller identifiers rather than one schema per merchant. Service-layer ownership checks are mandatory on every private resource. Seller order responses are projected down to the seller's own line items, preventing another seller's commercial data from leaking through a shared order.

Order items store immutable product, SKU, variant, price, and seller snapshots. Later catalog edits therefore cannot alter accounting or fulfillment history.

Flyway is the only production schema evolution mechanism. Hibernate runs with `ddl-auto=validate` outside tests. Migrations are forward-only and versioned.

## Authentication and authorization

Passwords use BCrypt strength 12. Email identity is normalized and protected by a case-insensitive unique index. Public registration can create buyer and seller accounts, never administrators.

Access tokens are short-lived signed JWTs. The authentication filter parses each credential once and requires an explicit `access` token type, a known role, a nonnegative authentication generation, and a bounded permission claim. Staff permissions are converted to Spring Security authorities and checked again at each administrator operation; the broad `ADMIN` role cannot manage administrator accounts, audit access, or platform settings. Staff requests also reload the account's current status, role, permission set, and authentication generation, so disabling an account or changing its authorization takes effect without waiting for an access token to expire. Disablement advances the generation, which prevents pre-disable tokens from becoming valid after reactivation. Buyer traffic avoids that database lookup.

`SUPER_ADMIN` is reserved for the platform control plane and cannot be created through self-service registration. After the first account is provisioned operationally, staff accounts are created through time-bounded, single-use invitations. The opaque activation value is returned only at creation and only its SHA-256 hash is persisted. Invitation acceptance is serialized with a row lock; duplicate email constraints provide the final race boundary. Disablement locks super-administrator rows in stable order, rejects self-disablement, preserves at least one active super administrator, and revokes every refresh-session family for the target account.

Staff accounts must enroll RFC 6238 TOTP before entering marketplace operations or the platform
control plane. TOTP seeds are encrypted at rest with AES-256-GCM and per-record nonces; the
encryption key is supplied through the deployment secret manager. Verification accepts only the
current 30-second counter and its immediate neighbors, persists the last accepted counter to reject
replay, and blocks an account for 15 minutes after ten failures. Enrollment returns ten high-entropy
recovery codes once, persists only their SHA-256 hashes, and consumes each code atomically. A
successful factor adds a ten-minute claim to a newly signed access token, while the staff verifier
still reloads the enabled MFA credential so removal invalidates stepped-up tokens immediately.

Every invitation or lifecycle mutation requires a bounded reason and records actor, target, state transition, request correlation, source IP, and user agent. The application repository exposes no mutation methods for those events, and a PostgreSQL trigger rejects update and delete statements as a second line of defense. These records are an operational audit trail, not a substitute for exporting security logs to separately controlled immutable storage.

Refresh tokens cannot authenticate API requests. Refresh tokens carry unique IDs and are stored only as SHA-256 hashes in PostgreSQL. Rotation revokes the parent session, which limits replay and supports server-side logout. Rotation also rejects disabled accounts and revokes the complete token family.

The refresh cookie is HttpOnly, SameSite Strict, path-scoped, and Secure in production. Refresh and logout additionally reject mismatched browser origins. Redis-backed rate limits are shared by every backend replica; authentication and checkout fail closed if the protection store is unavailable, while catalog browsing fails open.

## Inventory and cart consistency

The cart is Redis-backed because it is high-churn, temporary state. Mutations use optimistic Redis transactions with bounded retries to avoid lost updates from multiple tabs or rapid clicks. Every line references a concrete SKU variant.

Checkout protects inventory twice:

1. A Redis Lua script performs an atomic high-contention reservation against the SKU counter.
2. A conditional PostgreSQL decrement updates both the variant and aggregate product stock inside the order transaction.

If the database reservation fails, Redis is compensated. If Stripe session creation fails, the persisted pending order is cancelled and both inventory layers are released. Persisted-order compensations carry an idempotency marker so broker redelivery cannot release the same reservation twice. Relative counter adjustments are used instead of blind cache overwrites so concurrent reservations are not lost.

Redis is an admission-control accelerator, not the accounting source of truth. PostgreSQL constraints, conditional writes, and optimistic versions remain the final consistency boundary.

## Checkout and payment flow

```text
Buyer checkout request
  -> validate address, cart, coupon, shipping, and current SKU prices
  -> reserve Redis inventory
  -> atomically decrement PostgreSQL inventory and create PENDING order snapshots
  -> create idempotent Stripe Checkout Session outside the database transaction
  -> attach the Stripe session in a short transaction
  -> return Stripe-hosted checkout URL

Signed Stripe webhook
  -> record payment outcome idempotently
  -> write PaymentOutcomeEvent to the transactional outbox
  -> RabbitMQ relay waits for publisher confirmation
  -> checkout saga confirms or compensates the order
  -> write OrderStatusChanged to the outbox
  -> notification consumers publish buyer updates
```

No database transaction is held open across a Stripe network call. A stale-order job cancels pending orders that never received a Stripe session. Optimistic row versions arbitrate webhook, timeout, cancellation, and fulfillment races.

Stripe's webhook is authoritative. The success redirect is informational and cannot confirm an order. Refund calls use idempotency keys and store the Stripe refund identifier.

## Fraud assessment and fulfillment holds

The checkout saga assesses an order immediately after the signed payment outcome confirms it. The
rules engine receives an immutable context assembled from the order, buyer-account age, previous
captured orders, shipping method, and aggregate quantity. It emits a bounded score, policy version,
and normalized evidence records. This keeps policy evaluation independent of persistence and makes
each historical decision explainable after thresholds change.

Version `rules-v1` assigns points for high order value, a recently created account, express shipping,
high item quantity, and the buyer's first captured order. Thresholds that define value, age, quantity,
and review admission come from validated configuration. The score is a deterministic prioritization
mechanism, not a statistical probability. A qualifying assessment persists the review, signals, and
order fulfillment hold in the same database transaction. Processing, shipment, and delivery methods
enforce the hold in the order aggregate rather than relying on hidden browser controls.

Approval locks the review, records the actor and reason, clears the hold, and appends an administrator
audit event atomically. Rejection uses a short compensating workflow:

1. Lock and reject the review, cancel the order, restore PostgreSQL inventory, and write audit/outbox
   records in one transaction.
2. Request the full Stripe refund outside that transaction with the order-derived idempotency key.
3. Release Redis admission inventory on a best-effort basis, then mark the order `REFUNDED` in a final
   short transaction.

Stripe failure leaves the review `REJECTED` and order `CANCELLED`, which prevents fulfillment and
preserves an idempotent retry. A dedicated query returns only rejected reviews whose order is still
cancelled, so provider retries remain visible after a browser reload without mixing completed refunds
into the active queue. Redis compensation failure cannot suppress a successful payment refund because
PostgreSQL remains authoritative. Buyer cancellation closes a pending review in the cancellation
transaction. Review decisions require `admin:fraud:manage`, reads require `admin:fraud:read`, and the
shared MFA boundary protects both capabilities.

## Transactional outbox

Publishing directly after a database commit creates a dual-write gap. Domain event producers instead insert an `outbox_events` row in the same transaction as the domain change.

Relay replicas claim batches with PostgreSQL `FOR UPDATE SKIP LOCKED`, deserialize the recorded event type, publish with a correlation ID, and wait for a RabbitMQ publisher acknowledgement. Failed events use exponential backoff. After ten attempts, the row is marked dead-lettered for operator inspection instead of blocking the queue forever.

The guarantee is at-least-once. Consumers must remain idempotent because a broker acknowledgement can succeed immediately before a database commit fails.

## Product discovery

Current search is a bounded PostgreSQL query over published products with category, keyword, and price filtering. Popular products use a concurrently refreshed materialized view. Read responses use pagination caps and batched associations to prevent unbounded payloads and common N+1 access patterns.

Public catalog queries require both a published listing and an approved seller. Search covers title,
brand, description, and category name; seller filters power public storefronts without exposing
draft, archived, pending-seller, or suspended-seller inventory. Client-provided sort fields are
allowlisted before reaching persistence.

## Account, returns, and support

Saved addresses remain user-owned resources and are managed from both checkout and the account
center through one shared form contract. Password changes verify the existing password, replace the
BCrypt hash, and revoke every refresh-session family for the account.

Delivery time is persisted when fulfillment reaches `DELIVERED`. The API calculates return
eligibility from that timestamp and enforces the 30-day window in the order aggregate; the browser
does not infer authorization from status alone. Support cases may reference only an order owned by
the requesting account, and administrator replies remain visible in the authenticated Help Center.

`ProductCatalogEvent` already crosses RabbitMQ through the outbox. A future OpenSearch consumer can build an external index without changing catalog write transactions. Search-engine adoption should follow measured query/relevance requirements, not precede them.

## Frontend architecture

The Next.js App Router application separates transport services, shared commerce calculations, persistent auth state, and route-level experiences. TanStack Query owns server state and invalidation; Zustand stores the short-lived access identity. API calls have bounded timeouts and a single-flight refresh path so simultaneous 401 responses do not rotate the same refresh session repeatedly.

The interface provides loading, empty, error, disabled, and out-of-stock states. Forms use semantic labels and bounded browser validation. Keyboard focus, reduced motion, skip navigation, responsive layouts, and an automated axe smoke test form the accessibility baseline.

The restricted `/platform` route composes separate administrator-directory, invitation, and audit modules instead of extending the marketplace-operations page. One-time activation links place their opaque token in the URL fragment, which browsers do not transmit in HTTP requests or referrer headers; the acceptance screen reads the fragment into memory and immediately removes it from browser history before calling the API.

Both privileged routes share a staff MFA boundary composed from independent enrollment, step-up,
and recovery-code modules. Privileged queries are not mounted until the in-memory session contains
a recent factor. A protected API rejection clears only that factor state, preserving the signed-in
identity while returning the operator to step-up verification.

Security headers are emitted by Next.js, including CSP, HSTS, frame denial, MIME sniffing protection, and a restricted permissions policy. Seller media bypasses the server image optimizer and loads directly over HTTPS, avoiding an arbitrary-host server-side fetch path.

## AWS deployment

Terraform provisions:

- two availability zones with separate public, private application, and private data subnets;
- one NAT gateway per AZ to avoid a cross-AZ egress dependency;
- an HTTPS-only Application Load Balancer with modern TLS, invalid-header dropping, deletion protection, and WAF;
- ARM64 ECS Fargate services with a minimum replica count, CPU autoscaling, rolling health checks, deployment rollback, read-only roots, and writable ephemeral cache/temp mounts;
- RDS PostgreSQL 18 with encryption, Multi-AZ, backups, Performance Insights, deletion protection, managed credentials, and RDS Proxy connection pooling;
- a three-shard Multi-AZ ElastiCache for Valkey 9 cluster with replicas, TLS, authentication, and snapshots;
- an Amazon MQ RabbitMQ 4.2 Multi-AZ cluster;
- Secrets Manager, immutable ECR repositories with scan-on-push, CloudWatch logs, Container Insights, and a first-response operations dashboard;
- an encrypted SNS notification topic plus fast and sustained service error, latency, target-health, ECS, RDS, Valkey, and RabbitMQ alarms.

Application tasks have no broad AWS task permissions. Only the ECS execution role can read the exact secrets needed during startup. Containers run as non-root and CI publishes provenance and SBOM attestations.

## Service objectives and incident response

The initial availability objective is 99.9% over a rolling 28 days for both frontend and backend ALB
target groups. Backend p95 target response time is bounded at 750 ms and frontend p95 at one second.
Fast and sustained error-rate windows catch acute incidents and prolonged budget consumption without
using absolute error counts that page on ordinary traffic growth. The objectives are intentionally
service-level: per-journey objectives for browse, cart, login, and checkout require tagged application
metrics and production traffic measurements before they can be credible.

Terraform requires a staffed email or additional alarm action ARN and an HTTPS runbook URL. Every
alarm sends both alarm and recovery transitions to those destinations. Missing request metrics do not
page when a service has no traffic, while missing target-health and data-plane metrics are treated as
breaching because loss of those signals can hide an outage. The checked-in [operations runbook](docs/operations/alerts.md)
defines activation, severity, first response, subsystem recovery, and post-incident ownership.

## Failure behavior

| Failure                                     | Behavior                                                                                                                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Duplicate Stripe webhook                    | Payment/order state transitions are idempotent.                                                                                 |
| Stripe unavailable during session creation  | Pending order is compensated and inventory is released.                                                                         |
| Stripe unavailable during a fraud rejection | Order remains cancelled and the review stays visible in the idempotent refund-retry queue.                                      |
| Redis unavailable after a fraud refund      | PostgreSQL inventory remains restored; the cache error is logged and cannot prevent refund finalization.                        |
| RabbitMQ unavailable                        | Outbox rows retry with backoff; domain commits remain durable.                                                                  |
| Relay replica crash                         | Locked rows become available after transaction rollback.                                                                        |
| Redis unavailable on login/checkout         | Request fails with 503 rather than bypassing critical protection.                                                               |
| Redis unavailable on catalog browse         | Request proceeds because browse availability is preferred.                                                                      |
| ECS deployment health failure               | Deployment circuit breaker rolls back.                                                                                          |
| One AZ fails                                | ALB, ECS, RDS, Valkey, MQ, and NAT topology retains a second-AZ path.                                                           |
| Service or data-plane threshold is breached | CloudWatch sends alarm and recovery transitions to every configured route and links responders to the relevant runbook section. |

## Scale evolution

Scaling decisions should follow telemetry:

1. Load test catalog reads, cart mutation, and checkout separately with production-like SKU skew.
2. Tune Fargate targets, JVM heap, Hikari pools, RDS Proxy pools, database indexes, and Valkey shards from latency and saturation data.
3. Add CloudFront and a product-media CDN, then move catalog search to OpenSearch when PostgreSQL relevance or read I/O is the constraint.
4. Partition high-volume order/outbox tables and add read replicas when retention and reporting pressure justify them.
5. Extract catalog, notification, or payment modules only when independent deployment or scaling benefits exceed distributed-system cost.
6. Add multi-region routing only after defining order ownership, payment-webhook routing, and data recovery semantics. Active-active checkout cannot be obtained by duplicating containers alone.

## Deliberate boundaries

Carrier APIs, outbound email, seller media ingestion, marketplace payouts, tax registration, external device/identity intelligence, and a dedicated search engine are integration seams rather than pretend implementations. These areas require provider credentials, policies, and operational ownership that cannot be made production-ready with code scaffolding alone.
