# MarketSquare implementation blueprint

This blueprint records what belongs in the deployable marketplace, what is implemented in this repository, and which capabilities require a separate operational program. Architecture details live in `DESIGN.md`.

## Product scope

### Buyer experience

- [x] Responsive catalog home, category discovery, search, filters, sorting, and pagination
- [x] Product detail gallery, price/offer display, SKU selection, availability, and reviews
- [x] Account registration and login with persistent refresh sessions
- [x] Account center, address-book management, password rotation, and global session revocation
- [x] Wishlist and Redis-backed cart
- [x] Saved shipping addresses and standard/express delivery selection
- [x] Promotion codes and transparent order totals
- [x] Stripe-hosted test checkout and signed-webhook confirmation
- [x] Order history, status timeline, tracking, cancellation, and return request
- [ ] Localized catalog content and currency presentation beyond Stripe Adaptive Pricing
- [x] Account-linked customer support cases and administrator replies

### Seller experience

- [x] Seller profile onboarding and administrator approval
- [x] Public approved-seller directory and seller-scoped storefronts
- [x] Draft product and multi-SKU variant management
- [x] Price, compare-at price, attributes, inventory, and HTTPS media links
- [x] Publish/archive workflow
- [x] Seller-scoped order and fulfillment visibility
- [ ] Managed product-media upload and moderation pipeline
- [ ] Settlement ledger, fees, disputes, and Stripe Connect payouts

### Marketplace operations

- [x] Seller approval and suspension
- [x] Promotion creation and activation
- [x] Processing, shipment tracking, delivery, return acceptance, and refund controls
- [x] Persisted delivery time and server-enforced 30-day return eligibility
- [x] Order/payment audit snapshots and correlation IDs
- [x] Fraud-review queue and policy engine
- [x] Customer-service case queue and account-visible replies
- [ ] Carrier integrations and outbound support notifications

## Engineering scope

### Correctness and security

- [x] Role-based API authorization with public-admin registration blocked
- [x] Signed, bounded staff permissions with per-operation administrator authorization
- [x] Super-administrator invitation, lifecycle, immediate session invalidation, and append-only audit APIs
- [x] Responsive platform control-plane console and secure invitation-acceptance flow
- [x] Staff MFA enrollment and step-up enforcement
- [x] Short access JWTs and hashed, rotating refresh sessions
- [x] Access/refresh token-type separation
- [x] Case-normalized email identity and strong password bounds
- [x] Authenticated password change with refresh-session revocation
- [x] HttpOnly/Secure/SameSite cookies and cookie-mutation origin checks
- [x] Distributed endpoint rate limiting
- [x] Bounded request validation, pagination, and product URL/SKU validation
- [x] Seller ownership enforcement and seller-specific order projections
- [x] Stripe signature verification and idempotent external operations
- [x] Browser security headers and accessibility smoke coverage

### Commerce consistency

- [x] Atomic Redis SKU reservation
- [x] Conditional PostgreSQL SKU and product inventory updates
- [x] Compensating inventory release on checkout/payment failure
- [x] Immutable order-line snapshots
- [x] Optimistic versions for racing state transitions
- [x] Transactional outbox with publisher confirms and dead-letter state
- [x] Stale pending-order cleanup

### Availability and operations

- [x] Stateless, gracefully terminating application containers
- [x] Health checks, metrics, logs, and correlation IDs
- [x] Multi-stage non-root images with read-only production roots
- [x] Multi-AZ AWS networking and managed data services
- [x] ECS autoscaling and deployment rollback
- [x] RDS Proxy connection pooling
- [x] CloudFront and edge WAF in front of an origin-locked load balancer, with CDN caching of anonymous catalog reads
- [x] In-process catalog read cache with single-flight loads, per-instance load shedding, pipelined outbox confirms, and atomic seller counters
- [x] Request-count and CPU autoscaling, least-outstanding-requests balancing, and VPC endpoints for scale-out bursts
- [x] WAF, modern TLS, encrypted storage/transit, and scoped secrets
- [x] Immutable image repositories, dependency audits, SBOM, and provenance in CI
- [ ] Production load-test targets and capacity results
- [ ] Disaster-recovery drills and measured RPO/RTO
- [x] Alert routing, on-call runbooks, and initial service-level objectives

## Quality gates

Every change should preserve these gates:

```text
Backend:  Spotless -> compile/tests -> JaCoCo baseline -> Checkstyle -> SpotBugs -> keyed OWASP scan
Frontend: frozen pnpm install -> moderate dependency audit -> ESLint -> TypeScript -> Vitest -> Next build
Infra:    Terraform format -> offline init -> validate -> mocked plan tests -> reviewed plan before apply
Images:   multi-architecture build -> registry scan -> SBOM/provenance -> immutable digest deployment
```

The coverage baseline is intentionally enforceable rather than aspirational. Raise it as domain tests are added; do not lower it to accommodate new untested commerce logic.

## Capacity validation before a high-traffic launch

The infrastructure can scale horizontally, but the launch gate is empirical:

1. Define latency and error-rate SLOs for browse, cart, login, and checkout.
2. Generate production-like product counts, seller counts, cart sizes, and highly skewed hot-SKU traffic.
3. Exercise steady load, sudden bursts, payment latency, broker loss, cache failover, database failover, and rolling deployments.
4. Confirm no oversell, duplicate charge, cross-tenant response, or unreconciled outbox event.
5. Size ECS, RDS, Proxy, Valkey shards, MQ, NAT, and WAF limits from observed saturation.
6. Record recovery procedures and repeat the test after material schema, checkout, or infrastructure changes.

## Next extraction points

- Catalog search: consume existing catalog events into OpenSearch.
- Notifications: replace logging adapter with SES and push providers.
- Media: pre-signed object upload, scanning, transformations, and CDN distribution.
- Payments: Stripe Connect onboarding, ledger, settlement, dispute, and reconciliation services.
- Fulfillment: carrier label, tracking webhook, warehouse, and reverse-logistics adapters.

These are separate initiatives because each introduces external contracts and operational ownership. They should not be represented as complete until they are integrated and exercised end to end.
