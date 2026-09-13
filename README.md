# MarketSquare

MarketSquare is a production-oriented, multi-vendor ecommerce reference application. It combines a dense global storefront with buyer, seller, and marketplace-operations workflows, real Stripe Checkout integration, transactional inventory handling, and an AWS deployment designed for horizontal scaling.

The implementation is a modular monolith. This keeps transactions and operations understandable today while preserving event-driven boundaries that can be extracted into services when measured load justifies it.

## Capabilities

- Product discovery across titles, brands, descriptions, and categories with price filters, bounded sorting, pagination, popular-product shelves, galleries, and SKU variants.
- Public approved-seller directory and storefronts with seller-scoped catalogs, reputation, and fulfillment history.
- Redis-backed carts, quantity management, wishlists, promotion codes, shipping choices, and saved addresses.
- Stripe Checkout Sessions with idempotency keys, Adaptive Pricing, signed webhooks, optional automatic tax, and refund tracking.
- Versioned post-payment risk assessment with persisted evidence, fulfillment holds, permission-gated manual review, audited decisions, and durable refund retries.
- Order lifecycle from pending payment through confirmation, processing, shipping, delivery, enforceable 30-day returns, cancellation, and refund.
- Buyer account center with address-book management, password rotation, session revocation, and account-linked support cases.
- Seller onboarding, moderated approval, listing/SKU management, inventory, publishing, public storefronts, and seller-scoped fulfillment views.
- Admin seller moderation, promotions, fulfillment, returns, refunds, and customer-support replies.
- Restricted super-admin control plane for staff invitations, account disablement/reactivation, and append-only audit review.
- Mandatory staff TOTP enrollment, replay-resistant step-up verification, and single-use recovery codes before privileged controls.
- Rotating, hashed refresh sessions; short-lived JWT access tokens; bounded staff permissions; per-operation administrator authorization; origin protection; and distributed Redis rate limits.
- Transactional outbox delivery to RabbitMQ with publisher confirms, retry backoff, dead-letter state, and replica-safe row claiming.
- Prometheus metrics, structured correlation IDs, graceful shutdown, health checks, immutable container images, and CI security gates.
- Routed CloudWatch service and data-plane alerts, a first-response dashboard, measurable initial SLOs, and an incident runbook.

## Technology

| Area           | Stack                                                                            |
| -------------- | -------------------------------------------------------------------------------- |
| Web            | Next.js 15, React 19, strict TypeScript, Tailwind CSS 4, TanStack Query, Zustand |
| API            | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Flyway               |
| Data           | PostgreSQL, Redis/Valkey, RabbitMQ                                               |
| Payments       | Stripe Checkout and signed webhooks                                              |
| Operations     | Docker, GitHub Actions, Terraform 1.15, AWS ECS Fargate                          |
| AWS data plane | RDS PostgreSQL + RDS Proxy, ElastiCache for Valkey, Amazon MQ                    |

## Repository layout

```text
backend/             Spring Boot API and Flyway migrations
frontend/            Next.js storefront and operations consoles
infra/terraform/     AWS production infrastructure
docs/operations/     Alert activation and incident-response runbooks
.github/workflows/   verification and container publishing
docker-compose.yml   local full-stack environment
DESIGN.md            architecture and consistency decisions
BLUEPRINT.md         implementation scope and evolution path
```

## Run locally

Requirements: Docker with Compose, or Java 21 + Maven and Node.js 24 + Corepack.

1. Create local configuration:

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```

2. Add Stripe test credentials to `backend/.env`. Placeholder values allow the application to start, but checkout requires valid Stripe test keys.

3. Keep the storefront images in `assets/frontend_assets/` at the repository root. `pnpm dev` and `pnpm build` copy the images from there into `frontend/public/assets/`, which is git-ignored. Docker builds receive the folder as the `assets` build context (already set in `docker-compose.yml` and CI), and non-image files such as `assets.js` are removed before the image is built. If you build the frontend image with plain `docker build`, add `--build-context assets=./assets`.

4. Start the stack:

   ```bash
   docker compose up --build
   ```

Services:

- Storefront: `http://localhost:3000`
- API: `http://localhost:8080/api/v1`
- OpenAPI UI: `http://localhost:8080/swagger-ui.html`
- RabbitMQ management: `http://localhost:15672` (`marketplace` / `marketplace`)

Docker Compose also loads an isolated demo catalog with 40 products across the four categories and
six approved sellers. The demo accounts all use the local-only password `Demo@12345`:

- Buyer: `buyer@demo.marketsquare.local`
- Admin: `admin@demo.marketsquare.local`
- Super admin: `owner@demo.marketsquare.local`
- Sellers: `hearth@demo.marketsquare.local`, `northstar@demo.marketsquare.local`,
  `aurelia@demo.marketsquare.local`, `silverline@demo.marketsquare.local`,
  `canvas@demo.marketsquare.local`, and `makers@demo.marketsquare.local`

The regular application configuration excludes the demo Flyway location, so these accounts and
listings are not created in production deployments.

Opening `/admin` or `/platform` after a staff login starts authenticator enrollment. The QR code is
generated in the browser, and the ten recovery codes are displayed only after the first code is
verified. Save those codes before continuing; each code can be used once and cannot be displayed
again.

For iterative development, start `postgres`, `redis`, and `rabbitmq` with Compose, then run:

```bash
cd backend
mvn spring-boot:run
```

```bash
cd frontend
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

## Stripe test checkout

Forward Stripe test events to the backend:

```bash
stripe listen --forward-to localhost:8080/api/v1/payments/webhook
```

Put the emitted `whsec_...` value in `backend/.env` as `STRIPE_WEBHOOK_SECRET`, restart the backend, and use a Stripe test card in hosted Checkout. Checkout success is finalized by the signed webhook, not by trusting the browser redirect.

## Fraud review operations

Captured orders are assessed by a deterministic, versioned policy before fulfillment begins. A score
at or above `FRAUD_REVIEW_THRESHOLD` creates a review and holds fulfillment while leaving the
customer-facing order in `CONFIRMED`. The stored signal points explain queue priority; they are not a
probability or proof of fraud.

Staff with `admin:fraud:read` can inspect the pending queue after MFA step-up. Staff with
`admin:fraud:manage` can approve fulfillment or reject the order after recording a bounded reason.
Rejection is deliberately confirmed twice in the interface, restores authoritative inventory, and
requests a full Stripe refund using an order-scoped idempotency key. If the provider call fails, the
order remains safely cancelled and the same review appears under **Provider retry required** until an
operator completes the refund. Every original decision is written to the append-only administrator
audit trail.

The default policy can be tuned without rebuilding the application:

| Variable                        |  Default | Meaning                                           |
| ------------------------------- | -------: | ------------------------------------------------- |
| `FRAUD_REVIEW_THRESHOLD`        |     `50` | Minimum policy score that holds fulfillment       |
| `FRAUD_HIGH_VALUE_THRESHOLD`    | `500.00` | High-value threshold in the order ledger currency |
| `FRAUD_NEW_ACCOUNT_HOURS`       |     `24` | Account-age window treated as a signal            |
| `FRAUD_HIGH_QUANTITY_THRESHOLD` |      `8` | Total unit count treated as a signal              |

Change thresholds only through a reviewed configuration rollout. Track queue age, approval rate,
refund-retry age, false-positive feedback, and chargebacks before and after each change. The local
rules complement, rather than replace, [Stripe Radar rules](https://docs.stripe.com/radar/rules),
provider-side signals, and a documented dispute-response process.

## Verification

Backend:

```bash
cd backend
mvn spotless:check
mvn clean verify
mvn checkstyle:check spotbugs:check
```

Frontend:

```bash
cd frontend
corepack pnpm install --frozen-lockfile
corepack pnpm audit --audit-level=moderate
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec playwright install chromium
corepack pnpm e2e
```

With the Compose stack running, set `E2E_BASE_URL=http://localhost:3000` to include live catalog,
buyer, and staff-access scenarios. The administrator-invitation lifecycle is intentionally opt-in:
set `E2E_OWNER_TOTP_SECRET` only in the test process when the demo owner has already enrolled that
exact local authenticator secret. Do not commit the seed or put it in shared CI logs.

Infrastructure:

```bash
cd infra/terraform
terraform fmt -check
terraform init -backend=false
terraform validate
terraform test
```

The CI workflow runs the same gates, enforces an OSV dependency scan, optionally runs OWASP Dependency-Check when `NVD_API_KEY` is configured, and publishes multi-architecture GHCR images with provenance and SBOM attestations after main-branch verification.

## Production deployment

The Terraform stack provisions two-AZ networking, an HTTPS ALB, WAF, private Fargate services, autoscaling, RDS PostgreSQL with RDS Proxy, clustered Valkey, clustered Amazon MQ, Secrets Manager, ECR, logs, routed alarms, and a CloudWatch operations dashboard. It intentionally does not create DNS or the Terraform state bucket because those are organization-level bootstrap resources.

Read [infra/terraform/README.md](infra/terraform/README.md) before applying and activate notifications using the [production alert runbook](docs/operations/alerts.md). The default topology is resilient and intentionally expensive; use smaller, single-AZ resources only in disposable non-production environments.

## Security and operational boundaries

- Never use the example JWT or database credentials in a shared environment.
- `MFA_ENCRYPTION_KEY` must decode to exactly 32 random bytes. Generate it with
  `openssl rand -base64 32`, store it in the environment's secret manager, and back it up before
  enrolling staff; replacing the key makes existing encrypted TOTP seeds unreadable.
- Admin users cannot self-register. Provision the first super administrator through a controlled operational process; that account can issue time-bounded, single-use invitations for later staff accounts.
- Invitation tokens are returned once for manual delivery in the current local workflow, stored only as SHA-256 hashes, and never included in invitation listings or audit records. Production delivery requires an approved transactional-email provider and secret-handling policy.
- Disabling a staff account revokes its refresh sessions and invalidates existing staff access tokens on their next request. The final active super administrator and the acting account cannot be disabled.
- Administrator lifecycle changes require a reason and produce database-enforced append-only audit events with actor, target, request correlation, source, and state transition metadata.
- Fraud policy scores prioritize human review and must never be presented as a finding of wrongdoing. Keep thresholds versioned, restrict evidence to authorized staff, and regularly measure false positives and review latency.
- Product media accepts bounded HTTPS URLs. A production merchandising system should replace this with malware-scanned, pre-signed object uploads and an image CDN.
- Catalog keyword search currently uses PostgreSQL; the RabbitMQ indexing seam is ready for a dedicated search engine when relevance and query volume demand it.
- Support replies are available in the authenticated account. Email delivery and carrier integrations are adapters, not active external integrations, so outbound email and fulfillment remain deliberately simulated.
- Stripe processes payment, but marketplace split payouts, seller KYC, tax registrations, and jurisdiction-specific compliance require a Stripe Connect and legal/compliance rollout.
- The architecture supports horizontal scaling, but no honest system can claim “millions” from topology alone. Capacity targets must be proven with production-like load tests, failure injection, database sizing, and regional traffic measurements.
