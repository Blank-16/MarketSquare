# ArtisanAlley — a multi-vendor marketplace

# ArtisanAlley — a multi-vendor marketplace

A working reference implementation of the architecture in `BLUEPRINT.md`: Spring Boot 3.5 / Java 21
backend, Next.js 15 / TypeScript frontend, event-driven checkout saga over RabbitMQ, Stripe
Checkout, Redis-backed cart and flash-sale-safe inventory reservation, and Flyway-managed
PostgreSQL — plus wishlists, a "popular in category" shelf backed by a scheduled materialized-view
refresh, basic keyword search, and public seller storefront profiles with a real, maintained
average rating and completed-order count.

This is a from-scratch MVP, since audited and revised four times (see "Second pass", "Third
pass", "Handling concurrent sales at scale", and "Fourth pass" in `DESIGN.md` — bugs found and
fixed each time, features completed rather than left as schema with no code behind it, a
dependency-staleness check that caught a genuinely severe bug (unrestricted self-service admin
registration), a checkout redesign after tracing exactly why the original single-transaction
design would collapse under real flash-sale contention, and — tracing that redesign itself — a
set of race conditions in the redesign's own compensation logic, closed with database-level
optimistic locking rather than application code that just hoped two processes wouldn't collide).
The frontend build is verified end to end in this environment
(see **Verification** below); the backend was not compiled here for reasons explained there, so
treat the Java side as a strong, structurally complete starting point rather than a proven build.

## Stack

| Layer | Technology |
|---|---|
| Backend | Spring Boot 3.5, Java 21, Spring Security (JWT), Spring Data JPA, Flyway, RabbitMQ, Redis |
| Frontend | Next.js 15 (App Router), TypeScript strict, Tailwind v4, TanStack Query, Zustand |
| Database | PostgreSQL 18 |
| Payments | Stripe Checkout Sessions + webhooks |
| Infra | Docker Compose (local), GitHub Actions (CI) |

## Project layout

```
backend/    Spring Boot API — see backend/src/main/java/com/marketplace
frontend/   Next.js app — see frontend/app, frontend/components, frontend/services
docker-compose.yml   Postgres, Redis, RabbitMQ, backend, frontend
.github/workflows/ci.yml
```

Backend package structure mirrors the blueprint: `auth`, `catalog`, `cart`, `order`, `payment`,
`seller`, `review`, `notification`, `common` — each with its own `controller` / `service` /
`repository` / `dto` / `entity` split. See `DESIGN.md` for the reasoning behind each module
boundary and the checkout saga.

## Running locally

1. Copy the env files and fill in real values (Stripe test keys at minimum):
   ```
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```
2. Start infrastructure and both apps:
   ```
   docker compose up --build
   ```
   - Backend: http://localhost:8080 (Swagger UI at `/swagger-ui.html`)
   - Frontend: http://localhost:3000
   - RabbitMQ management UI: http://localhost:15672 (marketplace / marketplace)

3. For iterative backend development outside Docker:
   ```
   cd backend
   docker compose up -d postgres redis rabbitmq   # from repo root
   ./mvnw spring-boot:run
   ```
4. For iterative frontend development:
   ```
   cd frontend
   pnpm install
   pnpm dev
   ```

### Stripe webhooks locally

Point the Stripe CLI at the webhook endpoint to exercise the checkout saga end to end:
```
stripe listen --forward-to localhost:8080/api/v1/payments/webhook
```
Copy the signing secret it prints into `STRIPE_WEBHOOK_SECRET`.

## Testing

```
cd backend
./mvnw test                 # unit tests (Mockito) — no external services required
./mvnw verify                # includes the full-context test; requires docker compose services running
```

## Verification performed in this environment

This sandbox has no route to Maven Central, so the backend could not be compiled here — see the
caveat below. The frontend **was** fully verified here: `npm install`, `npx tsc --noEmit`, `npx
eslint .`, and `npm run build` (full production build: typecheck, lint, and static generation
across all 11 routes) all pass cleanly against Next.js 15.5.18 / React 19. A `package-lock.json`
generated from that verified install is included; regenerate `pnpm-lock.yaml` with `pnpm install`
if you prefer pnpm (the Dockerfile uses pnpm, matching the blueprint's stack choice).

One dependency was intentionally changed from the original blueprint during this verification:
**Next.js 15.0.3 → 15.5.18**. `npm install` surfaced that 15.0.3 carries a critical, actively
exploited RCE (CVE-2025-66478, CVSS 10.0) in the App Router's React Server Components protocol;
15.5.18 is the patched release on the same maintenance-LTS line. This is the "OWASP Dependency-Check
would have caught this" scenario the blueprint's CI gate exists for, just caught by hand here since
the sandbox couldn't run the full pipeline.

## Known limitations

- **No edge-level admission control for truly extreme, instantaneous bursts.** The Redis-backed
  reservation gate (see DESIGN.md, "Handling concurrent sales at scale") makes the stock-check
  itself genuinely safe under very high concurrency, but one application tier still has finite
  capacity to *accept* connections in the first place. A real Ticketmaster/Supreme-drop-scale event
  needs a dedicated "virtual waiting room" service shedding load at the edge before requests reach
  the app at all — that's a separate service, not something this checkout method can provide by
  itself, and it's documented as the honest next layer rather than built here.
- **Single Redis instance is a new single point of failure for checkout**, introduced by moving
  the admission decision onto it. Redis Cluster/Sentinel is the production answer; nothing here
  sets that up.
- **Backend not compiled in this environment.** The sandbox that generated this code has no route
  to Maven Central, so `mvn` could not actually be run here. The backend was written carefully
  against the Spring Boot 3.3 / jjwt 0.12 / stripe-java 27 APIs, but **run `./mvnw clean verify`
  locally before relying on it**, and expect to fix minor import/signature issues.
- **Elasticsearch is not wired up.** `ProductSearchSyncListener` is a deliberate stub — it
  consumes the real `ProductCatalogEvent` messages from RabbitMQ and logs what it would index,
  so the event-driven seam is real and demoable even though the search backend itself (category +
  price + a plain `ILIKE` keyword filter, via Postgres) is the MVP-scope substitute described in
  `DESIGN.md`.
- **No image upload pipeline.** The product form takes a raw image URL instead of a pre-signed S3
  upload, to keep the demo runnable without cloud credentials.
- **No email provider wired up.** `EmailTemplateService` logs what it would send instead of
  calling a real SMTP/SES provider.
- **Order fulfillment is simulated.** There's no shipping-carrier integration; `POST
  /api/v1/admin/orders/{id}/deliver` marks an order `DELIVERED` directly so the verified-purchase
  review flow can be demoed.
- **Rate limiting is in-memory**, correct for a single instance only (documented in the code).

None of these are accidents — each is called out in `DESIGN.md` as a scoped-out extension point,
which is exactly the story to tell an interviewer: what's real, what's stubbed, and why.
