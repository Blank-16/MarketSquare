# DESIGN.md

## Why a modular monolith, not microservices

One deployable, nine feature packages (`auth`, `catalog`, `cart`, `order`, `payment`, `seller`,
`review`, `notification`, plus `common`), each with its own `controller` / `service` /
`repository` / `dto` / `entity`. Cross-module calls inside a request go through a service
interface (e.g. `OrderServiceImpl` calls `StripeCheckoutService`, not an HTTP client); anything
that crosses a consistency boundary goes through RabbitMQ instead.

That second rule is the actual extraction seam. `catalog` publishes `ProductCatalogEvent` and
never calls a search service directly. `payment`'s webhook controller never touches the `Order`
entity — it publishes `PaymentOutcomeEvent` and lets `order.saga.CheckoutSagaOrchestrator` consume
it. Pulling `catalog` or `payment` out into its own deployable later is a matter of pointing the
existing RabbitMQ topic at a different process, not rewriting the integration.

## The checkout saga, concretely

```
POST /api/v1/orders (buyer)
  -> OrderServiceImpl.checkout()
     - read cart from Redis
     - for each line: ProductRepository.decrementStock() (optimistic, @Version-backed)
       any failure here rolls back the whole @Transactional method — no partial reservation
     - save Order (PENDING) + OrderItems
     - StripeCheckoutService.createCheckoutSession() -> Stripe Checkout URL
     - clear cart
  <- returns checkoutUrl; browser redirects to Stripe

Stripe webhook -> POST /api/v1/payments/webhook
  - verify signature
  - publish PaymentOutcomeEvent(CAPTURED | FAILED) to RabbitMQ
    (deliberately does NOT touch the Order row inline — see below)

CheckoutSagaOrchestrator (RabbitMQ consumer, order.saga package)
  - CAPTURED -> Order.confirm() [no-op if already CONFIRMED/CANCELLED] -> publish OrderStatusChanged
  - FAILED   -> Order.cancel() [no-op if already processed] -> release stock for every line
                (the saga's compensating action) -> publish OrderStatusChanged

OrderStatusNotifier (RabbitMQ consumer, notification package)
  - pushes OrderStatusChanged over WebSocket to the buyer
  - logs the email that would be sent (no SMTP provider wired up in this MVP)
```

**Why the webhook handler doesn't mutate `Order` directly:** Stripe expects a fast 2xx and retries
on timeout or non-2xx. If the webhook handler did the DB write inline and that write was slow (or
the process crashed mid-write), Stripe would retry and the handler would need the same
idempotency guard anyway. Publishing an event and returning immediately means the webhook path is
always fast, and the guard (`Order.confirm()` / `Order.cancel()` return `false` if the order isn't
`PENDING`) lives in exactly one place instead of being duplicated between an inline path and a
retry path.

**Compensating action:** stock was decremented at reservation time (checkout), before payment is
known to succeed. If payment fails, the saga's compensation is `Product.release(quantity)` for
every line in that order — this is the textbook Saga pattern: reserve first, confirm-or-compensate
after the external call resolves.

## Multi-tenancy: shared schema + `seller_id` column, not schema-per-seller

`products`, `orders`, etc. all carry a `seller_id` / `buyer_id` discriminator rather than living in
per-tenant schemas or databases. A handful of sellers sharing one connection pool and one query
planner is simpler to operate and reason about than N schemas, and ownership is enforced at two
layers: a Postgres row-level-security policy (`V1__baseline.sql`) as defense-in-depth, and an
explicit ownership check in the service layer (`ProductServiceImpl.findOwnedProduct`,
`OrderServiceImpl.findOwnedOrder`) as the primary guard, since RLS alone silently returns zero rows
rather than a meaningful 403.

## Inventory concurrency: two mechanisms, two contention profiles

- **Normal checkout:** `Product.version` (`@Version`) plus a conditional `UPDATE ... WHERE
  stock_quantity >= :quantity` (`ProductRepository.decrementStock`). A failed update returns `0`
  rows affected, which `OrderServiceImpl.reserveStock` turns into a `ConflictException`. Cheap, no
  locks held, correct under moderate contention.
- **Flash-sale path:** described in `BLUEPRINT.md` (Redis `DECRBY` via a Lua script) but not
  wired into this MVP's checkout flow — the JPA optimistic-locking path is what's implemented end
  to end here. The Lua script is a drop-in replacement for `reserveStock` when a listing needs
  flash-sale semantics; it wasn't worth adding a second inventory code path without a UI to drive
  it in the MVP.

## What's real vs. stubbed, and why (see also README "Known limitations")

Every stub in this codebase publishes or consumes the same event shape a real implementation
would — the goal was to make the seams demoable, not to fake working software behind a UI:

- `ProductSearchSyncListener` really consumes `ProductCatalogEvent` off RabbitMQ; it just logs
  instead of writing to Elasticsearch. Swapping in a real ES client touches one file.
- `EmailTemplateService` really gets invoked by `OrderStatusNotifier` on every status change; it
  just logs instead of calling SES/SendGrid.
- The Stripe webhook path is fully real (signature verification, idempotency key on session
  creation, event-driven confirmation) — only the SMTP/S3/Elasticsearch integrations are stubbed,
  because those require external credentials this environment doesn't have.

## What I'd do differently at 10x scale

1. Extract `catalog` first — it's the highest-read, most independently-scalable module, and its
   only coupling to the rest of the system is the `ProductCatalogEvent` it already publishes.
2. Move `order` → `payment` → `notification` off RabbitMQ topic exchanges onto Kafka once event
   volume needs replay/audit rather than at-least-once delivery to a handful of consumers.
3. Replace the in-memory `RateLimitFilter` bucket map with `bucket4j-redis` — flagged explicitly
   in the code as the first thing that breaks once there's more than one backend instance.
4. Add Postgres read replicas and route `GET /api/v1/products` traffic to them once catalog browse
   traffic dominates write traffic (which it will, immediately, in any real marketplace).

## Second pass: bugs found and fixed, features completed

A follow-up audit of the initial build — tracing every RabbitMQ binding, security-filter path,
transaction boundary, and cross-module ID contract by hand — turned up seven real bugs and a
handful of schema/entity support that had no application code wired to it. Fixed all of it in
place rather than listing it as future work, since these are exactly the kind of gaps a code
review at a real company would flag before merge.

**Bugs:**

1. **Security-filter-level 401/403 bypassed the API's error contract.** No `@PreAuthorize` is used
   anywhere in this codebase — every authorization rule is URL-based in `SecurityConfig`, which
   means those denials are handled by Spring Security's `ExceptionTranslationFilter`, never by
   `@RestControllerAdvice`. Fixed with `RestAuthenticationEntryPoint` / `RestAccessDeniedHandler`
   so a missing or invalid token now returns the same `{"error": {...}}` shape as every other
   failure, instead of an empty body.
2. **Lost-update race in the cart.** `CartServiceImpl.addItem` did read-JSON → mutate in memory →
   write-JSON against Redis with no locking — two concurrent requests for the same buyer (double
   click, two tabs) would silently drop one of the additions. Rewrote it to use Redis
   `WATCH`/`MULTI`/`EXEC` optimistic locking with a bounded retry loop, so a conflicting concurrent
   write now retries instead of losing data.
3. **A cosmetic failure could unwind a real transaction.** `cartService.clear()` ran inside the
   same `@Transactional` method as order creation and Stripe session creation. If Redis hiccuped on
   the clear call, the whole checkout rolled back — after Stripe already had a live session for an
   order that no longer existed in the database. Cart-clear is now best-effort and non-fatal; a
   failure there is logged and self-corrects on the buyer's next cart view.
4. **The seller-approval workflow was entirely unenforced.** `ProductServiceImpl` never checked
   that a `Seller` profile existed, let alone was `APPROVED`, before allowing product creation or
   publishing — any account with `ROLE_SELLER` could sell immediately with zero vetting, despite
   the frontend already implying this gate. `create()` now requires a registered seller profile;
   `publish()` now requires `APPROVED` status.
5. **Malformed requests surfaced as 500s.** Missing required query params, unparseable JSON
   bodies, and non-UUID path segments had no handlers in `GlobalExceptionHandler` and fell through
   to the generic 500 branch. Added handlers for `MissingServletRequestParameterException`,
   `MethodArgumentTypeMismatchException`, and `HttpMessageNotReadableException`; also switched the
   `orders?status=` query param to a typed `OrderStatus` so an invalid value is now a clean 400
   instead of an unhandled `IllegalArgumentException`.
6. **Pagination size cap was inconsistent.** Only `ProductServiceImpl` capped page size at 100;
   `OrderServiceImpl` and `ReviewServiceImpl` didn't, so a client could request an unbounded page.
   Extracted `PageableSupport.capped()` and applied it uniformly.
7. **Product images were write-once.** `ProductUpdateRequest` had no `imageUrls` field, so a
   seller could never fix or add photos after creating a listing. Added the field, plus
   `Product.replaceImages()` (a full replace, not a merge, relying on the existing
   `orphanRemoval=true` to clean up the old rows).

**Orphaned schema/entity support, now wired up:**

- `Seller.recordCompletedOrder()` existed but nothing ever called it. `CheckoutSagaOrchestrator`
  now credits every distinct seller in a confirmed order exactly once per order (not once per line
  item — three items from the same seller in one checkout is one completed order for their trust
  score, not three).
- `Seller.averageRating` existed but was never computed. `ReviewServiceImpl` now recomputes it
  after every new review, via a theta-join aggregate query (`ReviewRepository.findAverageRatingForSeller`)
  rather than a live join on the hot product-search path — denormalized on write, cheap on read.
- The `popular_products` materialized view from the very first migration had zero application code
  touching it. Added `PopularProductsRefreshJob` (`@Scheduled`, refreshes every 15 minutes,
  `CONCURRENTLY` so refreshes never block reads — which needed one more migration adding the
  unique index that `CONCURRENTLY` requires), `ProductRepository.findPopular()`, and
  `GET /api/v1/products/popular`.
- The `wishlists` table existed in the schema with no entity, repository, service, or controller
  anywhere. Built the full vertical slice (`wishlist` package: entity, repository, service,
  controller) plus the frontend (`useWishlist` hook shared across the product card, product detail
  page, and a new `/wishlist` page).

**New, on top of what the schema already implied:**

- Basic keyword search (`ProductRepository.search` now takes an optional case-insensitive
  `ILIKE`-style title filter) — not real full-text ranking, but a meaningful step up from
  browse-only, and honestly scoped as a Postgres substitute for the Elasticsearch integration this
  MVP doesn't have.
- A public seller storefront lookup (`GET /api/v1/sellers/by-user/{userId}`) so a product page can
  show "Sold by X · 4.8★ · 112 orders" — which only became meaningful once average rating and
  order count were actually being maintained (the two bullets above).

## Third pass: severe bugs, dependency staleness, and a near-miss

A second audit — this time also checking whether pinned dependency versions were still current,
since the frontend's Next.js CVE catch in the first pass suggested it was worth checking
everywhere, not just once. Found one severe security bug, several more real correctness issues,
and confirmed the entire pinned Spring Boot line had gone end-of-life since this was first written.

**Severe: unrestricted self-service admin registration.** `RegisterRequest.role` was passed straight
through to `AuthServiceImpl.register()` with no restriction, and `POST /api/v1/auth/register` is a
public, unauthenticated endpoint. Anyone could `POST {"role": "ADMIN", ...}` and receive a fully
privileged admin JWT — able to approve or suspend any seller, mark any order delivered, everything
under `/api/v1/admin/**`. The frontend never exposed ADMIN as a signup option, which is exactly
what made this dangerous: it was invisible from the UI and only visible by reading the API. Fixed
by rejecting `role == ADMIN` at registration with a dedicated `InvalidRegistrationException`;
admin accounts now have no self-service path at all, matching how they'd actually be provisioned
in production (seeded directly, or promoted by an existing admin).

**Real bugs, found by re-tracing the code rather than by category:**

- **Stripe webhook deserialization failures were silent.** `event.getDataObjectDeserializer().getObject()`
  returns an empty `Optional` — no exception, no log line of its own — when the event's
  `api_version` doesn't match the SDK's pinned version. The original handler did
  `extractSession(event).ifPresent(...)`, which meant a version mismatch made a successful payment
  silently never confirm: no order update, nothing to alert on, nothing in the logs. Now logs an
  error identifying the event id/type so the failure is at least observable instead of vanishing.
  Also hardened the `orderId` extraction from session metadata against a missing or malformed
  value, which previously threw an unguarded `NullPointerException`.
- **Draft (unpublished) products were publicly fetchable by id.** `GET /api/v1/products/{id}` is
  `permitAll` and had no status check at all — an unauthenticated caller who knew or guessed a
  draft's UUID could see its title, description, and price before the seller ever published it.
  Fixed with ownership-aware visibility: a DRAFT is only visible to the seller who owns it,
  everyone else gets a 404 (ARCHIVED products stay visible to everyone, since a delisted product
  can still be linked from a past order or review). The wishlist had the same leak on the write
  side (`add()` never checked product status) and got the same fix.
- **That fix almost shipped a worse regression.** The first version resolved the caller's id with
  `@AuthenticationPrincipal UUID requesterId` on the now-ownership-aware endpoint. On a `permitAll`
  route, an anonymous request still has a non-null `Authentication` in the security context —
  Spring's `AnonymousAuthenticationFilter` populates one, with the principal set to the string
  `"anonymousUser"`, not `null`. Resolving that directly into a `UUID`-typed argument would have
  thrown on every anonymous product-page view. Caught before shipping by tracing exactly what
  populates the security context on a permitAll route, not by running it. Fixed by taking the raw
  `Authentication` and checking the principal's actual type (`instanceof UUID`) instead of trusting
  Spring to resolve it for us.
- **Rate limiter had unbounded memory growth.** `RateLimitFilter`'s `ip → Bucket` map never evicted
  anything — every distinct client IP that ever hit a rate-limited endpoint added a permanent
  entry, for the lifetime of the process. Added a size cap with a stale-entry sweep so the map
  can't grow without bound even on a single long-running instance (separate from the
  already-documented limitation that it isn't shared across multiple instances).
- **A suspended seller could still create new listings.** `ProductServiceImpl.create()` only
  checked that a seller profile *existed*, not its status — a `SUSPENDED` seller could still
  create (though not publish) new drafts. Now blocked at creation, not just at publish time.
- **`RegisterRequest.password` accepted `null`.** `@Size` alone doesn't reject `null` in Bean
  Validation — a request with `"password": null` passed validation and then hit
  `BCryptPasswordEncoder.encode(null)`, which throws, surfacing as an unhandled 500 instead of a
  clean 400. Added the missing `@NotNull`.
- **`CategoryController` bypassed the service layer**, injecting `CategoryRepository` directly —
  the only controller in the codebase doing that. Extracted `CategoryService` for consistency with
  every other module's controller → service → repository layering.
- **Correlation IDs were unvalidated.** A client-supplied `X-Correlation-Id` header flowed straight
  into every log line for the request and was echoed back verbatim, with no length or character
  restriction — an opening for log-forging. Constrained to a conservative charset and length.

**Dependency staleness.** Checked whether every pinned version was still current, not just Next.js:

- **Spring Boot 3.3.4 was pinned to a fully end-of-life line.** All of 3.3, 3.4, and 3.5 have
  reached end of life; only 4.0/4.1 (Spring Framework 7) currently receive patches. A full 4.x
  migration is a genuinely large, well-documented breaking change (Spring Security 7's DSL
  rewrite and CSRF-enabled-by-default for REST APIs, Jackson 3, Hibernate 7, package
  relocations) — not something to attempt blind in an environment with no compiler feedback to
  catch what breaks. Moved to **3.5.16**, the final and most-patched 3.x release, as the safe
  improvement within reach; the 4.x migration is the correct next step for a team that can
  actually run the test suite through it, not a guess to make without one.
- **stripe-java 27.2.0 → 33.1.1** (six majors behind; verified the specific API surface this
  codebase uses — `Session.create`, `Webhook.constructEvent`,
  `event.getDataObjectDeserializer().getObject()` — is still current usage per the 33.1.1 API
  docs, so this was a version bump, not a rewrite).
- **springdoc-openapi 2.6.0 → 2.8.5** to track the Spring Boot 3.5 line.
- **Docker base images**: `node:20-alpine` → `node:24-alpine` (Node 20 is EOL as of April 2026);
  `postgres:16-alpine` → `postgres:18-alpine`; `rabbitmq:3.13-management-alpine` →
  `rabbitmq:4.2-management-alpine` (3.13 was approaching its own end of support); `redis:7-alpine`
  → `redis:8-alpine`. All four are base-image swaps with no code depending on version-specific
  behavior, low risk.
- **Removed the Elasticsearch service from `docker-compose.yml` entirely.** It was never used —
  no `elasticsearch-java` dependency, no client code, nothing but an idle container `docker
  compose up` would spin up for zero benefit. `ProductSearchSyncListener` remains the documented,
  real seam for adding it back.

**Feature gap closed:** sellers could create and publish listings but had no way to fix a typo or
update price/stock afterward — `ProductUpdateRequest` supported it from the second pass, but
nothing in the UI ever called it. Added `/seller/products/[id]/edit` and an "Edit" link on every
row of the seller dashboard's listing table.

## Handling concurrent sales at scale

Asked directly: could this handle hundreds of thousands of concurrent buyers against limited
stock, with race conditions actually prevented? As originally built: no. Not "slow" — the entire
application would become unavailable, not just checkout. Here's the exact mechanism, and the fix.

### The original bottleneck, precisely

`OrderServiceImpl.checkout()` was one `@Transactional` method. The stock decrement
(`UPDATE products SET stock_quantity = stock_quantity - :qty WHERE id = :id AND stock_quantity >=
:qty`) is a single atomic SQL statement — correct in isolation, Postgres serializes concurrent
writers to the same row via a standard row-level lock. The problem is what happened next, still
inside the same transaction, still holding that lock: a synchronous HTTP call to Stripe. Postgres
doesn't release a row lock until the transaction ends, so for the entire round-trip to Stripe
(100ms–2s+, unpredictable), one specific product row was locked exclusively against every other
buyer contending for the same item.

Connection pooling made this worse, not just slower: HikariCP's pool was never tuned, so Boot's
default of 10 connections applied. Under contention, the 11th concurrent buyer for a hot item
didn't get a connection at all — and once the pool exhausted, every *other* unrelated request
(login, browsing, anything touching the database) stalled too, because nothing segregated this
endpoint's connections from the rest of the app. Separately, `POST /api/v1/orders` had zero rate
limiting — `RateLimitFilter` only ever guarded `GET /products`.

At 300,000 concurrent attempts against one row: effective throughput was bounded by how long each
holder kept the lock (Stripe's latency, not microseconds), so a handful of requests per second
succeeded cleanly while the rest queued, timed out, and retried — compounding the problem instead
of resolving it.

### The fix

**1. Redis as the admission gate, Postgres as the system of record.** This is what the blueprint
always specified for exactly this scenario (`BLUEPRINT.md` §4, "flash sale readiness") but the
original build never actually wired in — `catalog.service.InventoryReservationService`, backed by
`RedisInventoryReservationService` and a Lua script (`scripts/reserve_stock.lua`) for atomic
check-and-decrement. Redis executes a script as one uninterruptible command — no window between
reading the count and acting on it for a second request to race into, and no per-row lock
contention the way Postgres has, because there's no multi-statement transaction holding anything
open. `OrderServiceImpl.checkout()` now gates on this first: a loser finds out in single-digit
milliseconds, not by queueing behind everyone ahead of them for a lock.

**2. Checkout split into short, explicit phases, with the external call outside all of them.**
No more class-level `@Transactional`. `TransactionTemplate` scopes exactly two short database
transactions — (a) create the order and decrement Postgres's stock column, now an audit/system-of-
record mirror rather than the admission decision, and (b) attach the Stripe session id once it
exists. The Stripe call itself sits between them, holding no lock and no connection while in
flight. Each phase has an explicit compensating action if a later phase fails — this is
deliberately a small hand-written saga, not one big transaction with implicit rollback, because
you can't wrap an external, unreliable dependency in ACID semantics no matter how the rest of the
method is structured.

**3. The cache has to survive a cold start and a concurrent warm-up without corrupting itself.**
Two subtleties that would have been real bugs if shipped as first-written, caught by tracing the
interleaving rather than by running it:

- A product created before this feature existed (or a Redis restart with no persistence) has no
  seeded key. The Lua script distinguishes "key missing" from "genuinely insufficient stock" in
  its return value, and a missing key triggers a one-time fallback: read Postgres, seed Redis,
  retry. This is a lazy per-key fallback, not a request-time hammering risk, *because*
  `InventoryCacheWarmupRunner` seeds every published product from Postgres once at application
  boot — the fallback exists as a safety net for an edge case, not as the normal path for live
  traffic.
- That warmup runs while the embedded server may already be accepting connections (Spring Boot
  starts the web server before `ApplicationRunner` beans execute). If the warmup did a blind
  `SET` for a product that live traffic had *already* decremented via the cold-start fallback in
  the narrow window before warmup reached it, it would silently erase that legitimate sale. Both
  paths use `seedIfAbsent` (Redis `SETNX`), not `seed` (blind `SET`) — whichever writer gets there
  first wins, the other is a no-op, and neither can stomp a decrement the other already applied.

**4. A stock update from a seller is a delta, never an overwrite.** `ProductServiceImpl.update()`
computes `newStock - oldStock` and applies that as a relative Redis `INCRBY`/`DECRBY`
(`InventoryReservationService.adjust()`), not a `seed()`. A blind overwrite here would silently
undo every unit sold since the last time this product's row was read — the same class of bug as
the warmup race, just triggered by a seller editing a listing instead of a server restart.

**5. Checkout gets its own, much stricter rate-limit tier.** `RateLimitFilter` now distinguishes
`GET /products` (generous, browsing) from `POST /orders` (5/minute per IP) — blunt, single-client
abuse prevention in front of the part of the system actually designed to handle contention, where
previously there was nothing at all.

**6. The phased design trades away some crash-atomicity, and that trade needed its own fix.** One
bundled transaction is more resilient to a process crash by construction — it's all-or-nothing at
the crash boundary. Splitting checkout into phases means a crash between "order created, stock
committed" and "Stripe session created" now leaves an order stuck `PENDING` forever, with no
session for Stripe's webhook to ever fire against. `StalePendingOrderSweepJob` (`@Scheduled`,
every 5 minutes) finds and releases exactly this: PENDING orders older than 10 minutes with no
Stripe session ever attached.

**7. Explicit HikariCP sizing**, `application.yml`, with a short connection timeout (3s, fail fast
rather than queue) — sized around the fact that every transaction is now short and none of them
span an external call, so connections turn over quickly instead of being held for however long
Stripe takes to respond.

### What this does and doesn't claim

The admission decision itself — "is there stock left, yes or no" — now happens on a mechanism
(Redis, single atomic command) that can genuinely sustain a very high request rate with no lock
contention, which is the specific, correctness-critical part of "prevent race conditions under
extreme concurrency." That claim is real.

What this doesn't claim: that one Spring Boot instance, or even a modestly-sized cluster, can
*accept and route* 300,000 simultaneous HTTP requests by itself. At genuinely extreme,
instantaneous bursts (a real Supreme-drop or Ticketmaster-scale event), the bottleneck moves
somewhere this change doesn't reach — network and CPU capacity to even accept that many
connections, and TLS/HTTP overhead per request. Real systems at that scale run a dedicated
admission layer in front of the application tier entirely (a "virtual waiting room" — Ticketmaster
and Queue-it both use this pattern), shedding and pacing load at the edge before it ever reaches
application servers, with payment itself often deliberately deferred rather than attempted inline.
Building that is a genuinely separate service — its own datastore, its own way of holding a
caller's place in line and communicating position back to them — not a change to this checkout
method, and it's the honest next architectural layer rather than something bolted on here. Two
things this change *does* set up for that future layer: the admission decision is already
decoupled from anything slow, and the app tier can now be scaled horizontally behind a load
balancer without the single-row lock problem following it to every new instance, since the row
lock is no longer what's gating admission.

Single Redis instance is also, now, a new single point of failure for the hot path — worth naming
rather than glossing over. At real production scale this argues for Redis Cluster or Sentinel,
which nothing in this codebase sets up; the `StringRedisTemplate`/`RedisTemplate` abstraction this
was built against makes that an infrastructure change, not an application-code one, when it's
needed.

## Fourth pass: race conditions in the concurrency fix itself

The scale redesign above introduced three independent processes that can each try to cancel or
confirm the same `Order` — the synchronous checkout request (if Stripe initiation fails), the
async saga reacting to a payment webhook, and the stale-order sweep. Tracing how those three
actually interact surfaced bugs in the redesign itself, caught before ever running the code.

- **Two of three cancellation paths released stock unconditionally, then cancelled — the third
  (already-correct) one checked first.** `CheckoutSagaOrchestrator.cancelAndReleaseInventory` was
  written correctly from the start: check `order.cancel()`, only release stock if it returned
  `true`. `OrderServiceImpl.compensateFailedCheckout` and `StalePendingOrderSweepJob.sweep` both
  released stock *unconditionally*, then cancelled — meaning if either of them ever fired for an
  order some other process had already cancelled, stock would be released twice: phantom
  inventory, not just a logging inconsistency. Both now follow the same gate-on-`cancel()`-success
  pattern.
- **No guard stopped a cancelled order from later gaining a live, payable Stripe session.**
  `Order.attachStripeSession()` set the field unconditionally. If the stale-order sweep ever
  cancelled an order while Phase 3's Stripe call was still genuinely in flight (only possible if
  that call took longer than the sweep's staleness threshold — rare, but not impossible under a
  real Stripe outage), Phase 4 would still attach the session that came back, leaving a CANCELLED
  order — stock already released, presumed abandoned — with a working checkout link. Now refuses
  to attach unless the order is still PENDING, and logs at error level (needs a human, not a
  retry) when that happens, since production would also need to call Stripe to expire the now-
  orphaned session.
- **The in-memory PENDING checks that make `confirm()`/`cancel()` idempotent only protect against
  a *sequential* double-call, not two transactions that both load the same row before either
  commits — both would see PENDING and both would believe they'd won.** Added `@Version` to
  `Order` (matching the pattern `Product` already used) so that's a real, database-enforced
  `OptimisticLockingFailureException` instead of a race the application code just hoped wouldn't
  happen. Required a new migration (`V4__order_optimistic_locking.sql`) — `ddl-auto: validate`
  means the column has to actually exist, and its absence would have failed at application
  startup, not at some later moment under load.
- **Adding that `@Version` field surfaced a second, subtler bug: two side effects in
  `CheckoutSagaOrchestrator` weren't rollback-able, but ran before the transaction that could now
  fail.** The Redis release and the RabbitMQ status-changed publish (which drives the WebSocket
  push and email) happened *inside* the same `@Transactional` method as the Postgres mutation —
  meaning if that method's Postgres commit ever failed with the new optimistic-lock check, Postgres
  would roll back while Redis and the notification had already irreversibly gone out. Restructured
  into the same phased pattern used elsewhere in this pass: a short transaction that does
  Postgres-only work and returns a plain result object (the `Order` entity itself is detached and
  unsafe to touch once that transaction returns), then the non-transactional side effects only run
  after that transaction has actually succeeded. A genuine conflict on the CAPTURED path — a real
  successful payment colliding with the sweep — is logged at error level as a case needing manual
  reconciliation, not silently retried, since it means a buyer may have paid for stock that's
  already been released to someone else. The FAILED path's conflict is lower-stakes (whichever
  process wins still releases the stock exactly once) and is logged at info level accordingly.
- **The stale-order sweep ran its whole batch in one transaction**, meaning a single contested
  order would roll back the cleanup already done for every other legitimately-stale order in that
  run. Each order now gets its own short transaction, so one conflict can't undo unrelated work.

**A related, lower-severity gap, traced and consciously left as-is:** `ProductServiceImpl.update()`
calls `InventoryReservationService.adjust()` (the Redis delta) inside the same `@Transactional`
method as the Postgres update, with the same "non-rollback-able side effect before a commit that
could still fail" shape as the bug above. The difference is severity and blast radius: only the
owning seller can update their own product, so the realistic trigger is that seller's own
double-submission (a double-click, two tabs), not a background job racing live traffic, and the
failure mode isn't oversell — it's `OrderServiceImpl`'s existing drift-detection logging catching
a Redis/Postgres mismatch at the next checkout attempt and surfacing a clean, if confusing, error
rather than silently succeeding. Worth the same phased-transaction treatment eventually; not worth
it ahead of the higher-stakes Order-side fixes above.

## Fifth pass: Identity mapping and silent desyncs

A final deep dive into the integration between layers and the database schema uncovered three more severe bugs that would have completely broken core functionality in production:

1. **Foreign Key Violation on Product Creation.** `ProductController` correctly extracted the `userId` of the authenticated caller, but `ProductServiceImpl` blindly passed this `userId` to the `Product` constructor as the `sellerId`. Because the `products.seller_id` column explicitly references `sellers.id`, this threw a 500 `DataIntegrityViolationException` on every single attempt to create a product. Fixed by resolving the `userId` to a `Seller` profile first, then passing `seller.getId()`. Also fixed `findBySeller` and `getById` which both suffered from the same identity mix-up, previously causing them to return empty lists or false ownership checks.
2. **Silent Inventory Desync in Sweep Job.** The `StalePendingOrderSweepJob` correctly isolated each order cancellation into its own short transaction, but mistakenly called `inventoryReservationService.release(...)` *inside* the `transactionTemplate.execute(...)` lambda. Because Redis operations don't participate in Postgres transactions, any Postgres commit failure (e.g., an `OptimisticLockingFailureException`) would roll back the database state (leaving the order PENDING) while the Redis inventory was permanently released, allowing overselling. Fixed by moving the Redis release call outside the transaction block, mirroring the correct architecture used elsewhere.
3. **Empty RLS Policy Blocked All Product Visibility.** The `V1__baseline.sql` migration enabled Postgres Row-Level Security on the `products` table (`using (seller_id = current_setting('app.current_seller_id', true)::uuid);`). However, nothing in the Spring Boot application ever actually set this session variable. Because RLS defaults to denying access unless a policy grants it, this meant every single query to `products` (whether from a buyer or a seller) would silently return 0 rows. Removed the incomplete RLS implementation since application-level ownership checks (`ProductServiceImpl.findOwnedProduct`) were already handling this correctly.
