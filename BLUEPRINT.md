# Multi-Vendor Marketplace — Engineering Blueprint

Stack: Spring Boot 3.3 / Java 21 / Maven, Next.js 15 / TypeScript / Tailwind v4.

---

## 1. System Architecture

**Choice: modular monolith, feature-partitioned, deployed as one artifact.**

Rationale over microservices:
- Single dev (you) — no team-autonomy benefit to buy, only operational cost (N deployments, N databases, distributed tracing, service discovery).
- Interview value comes from demonstrating *bounded-context discipline*, not container count. A monolith with clean module boundaries + an event bus internally is what senior engineers actually recommend before scale forces the split.
- Migration path is explicit and demonstrable: each package below maps 1:1 to a future microservice. You can say "Order and Payment communicate only via `ApplicationEventPublisher` today; swapping that for a Kafka topic is a config change, not a rewrite" — this is a stronger interview answer than "I built 7 microservices for a project with 12 users."

If pushed for microservices in an interview, present the split as Phase 2 (Section 9 covers this trade-off explicitly).

### Diagram

```
                              ┌─────────────────┐
                              │   Next.js App    │
                              │ (SSR + ISR pages) │
                              └─────────┬────────┘
                                        │ HTTPS
                              ┌─────────▼────────┐
                              │  Spring Cloud     │
                              │  Gateway (edge)   │  rate limiting, JWT validation, routing
                              └─────────┬────────┘
                                        │
                 ┌──────────────────────┼──────────────────────┐
                 │                      │                      │
        ┌────────▼────────┐   ┌─────────▼────────┐   ┌─────────▼────────┐
        │  Marketplace     │   │   Search Sync     │   │  Notification    │
        │  Monolith        │   │   Worker          │   │  Worker          │
        │  (Spring Boot)   │   │  (Spring Boot)    │   │  (Spring Boot)   │
        │                  │   │                   │   │                  │
        │ auth · catalog   │   │ consumes Product   │   │ consumes Order   │
        │ order · payment  │   │ events → indexes   │   │ events → sends   │
        │ review · seller  │   │ Elasticsearch      │   │ email/WS push    │
        └────┬────────┬────┘   └─────────┬─────────┘   └─────────┬────────┘
             │        │                  │                        │
             │        │        ┌─────────▼─────────┐              │
             │        └───────►│   RabbitMQ         │◄─────────────┘
             │                 │ (topic exchange)   │
             │                 └────────────────────┘
             │
   ┌─────────▼─────────┐   ┌──────────────┐   ┌─────────────────┐   ┌────────────┐
   │  PostgreSQL 16     │   │  Redis 7      │   │ Elasticsearch 8  │   │  Stripe     │
   │  (system of record)│   │ cache/cart/   │   │ (product search) │   │  (external) │
   │                    │   │ distributed   │   │                  │   │            │
   │                    │   │ locks         │   │                  │   │            │
   └────────────────────┘   └──────────────┘   └──────────────────┘   └────────────┘
```

The two workers (search-sync, notification) are separate Spring Boot modules in the same Maven multi-module build, deployable independently — this is the concrete "modular monolith with extractable services" story.

### Services and responsibilities

| Module | Responsibility |
|---|---|
| `auth` | Registration, login, JWT issuance/refresh, role management (BUYER/SELLER/ADMIN) |
| `catalog` | Product CRUD, categories, image metadata, seller-owned inventory |
| `search-sync` | Consumes `ProductCreated/Updated/Deleted`, writes to Elasticsearch |
| `cart` | Redis-backed cart, TTL, price snapshot at add-time |
| `order` | Order lifecycle, saga orchestration for checkout |
| `payment` | Stripe session creation, webhook handling, idempotency |
| `review` | Ratings, verified-purchase flag, moderation queue |
| `seller` | Seller onboarding, performance metrics, payout ledger |
| `notification` | Async email/WebSocket push, templated messages |

### Communication rules

- **Synchronous REST**: only for reads the caller needs immediately (product detail page, cart contents). Kept inside the monolith as direct service calls (interface + impl), not HTTP — avoid network hops for what's really a method call today.
- **Asynchronous events (RabbitMQ)**: anything that crosses a consistency boundary or triggers a side effect elsewhere — inventory changes, order state transitions, notification triggers. This is where the Saga lives.

### Checkout Saga (choreography-based)

```
1. Order Service:    create Order(PENDING) → publish OrderPlaced
2. Payment Service:  on OrderPlaced → create Stripe session → publish PaymentSessionCreated
   (async) Stripe webhook → PaymentCaptured | PaymentFailed
3. Order Service:    on PaymentCaptured → Order.status = CONFIRMED → publish InventoryReserveConfirmed
                      on PaymentFailed  → Order.status = CANCELLED → publish InventoryReleased
4. Catalog Service:  on InventoryReserveConfirmed → decrement stock permanently
                      on InventoryReleased → release the optimistic reservation
5. Notification:     on OrderConfirmed/OrderCancelled → send email, push WS event
```

Compensating action = `InventoryReleased`. Each handler is idempotent (checks `order.status` before applying) since RabbitMQ gives at-least-once delivery — duplicate `PaymentCaptured` must not double-decrement stock.

---

## 2. Technology Stack

### Backend (`pom.xml` parent)

```xml
<parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.3.4</version>
</parent>

<properties>
    <java.version>21</java.version>
    <maven.compiler.release>21</maven.compiler.release>
</properties>

<dependencies>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-web</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-security</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-data-jpa</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-data-redis</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-amqp</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-validation</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-websocket</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-actuator</artifactId></dependency>
    <dependency><groupId>org.postgresql</groupId><artifactId>postgresql</artifactId><scope>runtime</scope></dependency>
    <dependency><groupId>org.flywaydb</groupId><artifactId>flyway-database-postgresql</artifactId></dependency>
    <dependency><groupId>io.jsonwebtoken</groupId><artifactId>jjwt-api</artifactId><version>0.12.6</version></dependency>
    <dependency><groupId>io.jsonwebtoken</groupId><artifactId>jjwt-impl</artifactId><version>0.12.6</version><scope>runtime</scope></dependency>
    <dependency><groupId>io.jsonwebtoken</groupId><artifactId>jjwt-jackson</artifactId><version>0.12.6</version><scope>runtime</scope></dependency>
    <dependency><groupId>com.stripe</groupId><artifactId>stripe-java</artifactId><version>27.2.0</version></dependency>
    <dependency><groupId>co.elastic.clients</groupId><artifactId>elasticsearch-java</artifactId><version>8.15.2</version></dependency>
    <dependency><groupId>com.bucket4j</groupId><artifactId>bucket4j-core</artifactId><version>8.10.1</version></dependency>
    <dependency><groupId>org.springdoc</groupId><artifactId>springdoc-openapi-starter-webmvc-ui</artifactId><version>2.6.0</version></dependency>

    <!-- test -->
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-test</artifactId><scope>test</scope></dependency>
    <dependency><groupId>org.testcontainers</groupId><artifactId>junit-jupiter</artifactId><scope>test</scope></dependency>
    <dependency><groupId>org.testcontainers</groupId><artifactId>postgresql</artifactId><scope>test</scope></dependency>
    <dependency><groupId>org.testcontainers</groupId><artifactId>rabbitmq</artifactId><scope>test</scope></dependency>
</dependencies>
```

Version pinning strategy: let Spring Boot's BOM own transitive versions (Jackson, Tomcat, Hibernate); only pin libraries the BOM doesn't manage (jjwt, stripe-java, elasticsearch-java, bucket4j, springdoc). Run `mvn versions:display-dependency-updates` monthly. CVE gate: `dependency-check-maven` fails the build on CVSS ≥ 7.

```xml
<plugin>
    <groupId>org.owasp</groupId>
    <artifactId>dependency-check-maven</artifactId>
    <version>10.0.4</version>
    <configuration>
        <failBuildOnCVSS>7</failBuildOnCVSS>
        <suppressionFile>owasp-suppressions.xml</suppressionFile>
    </configuration>
    <executions>
        <execution><goals><goal>check</goal></goals></execution>
    </executions>
</plugin>
<plugin>
    <groupId>com.diffplug.spotless</groupId>
    <artifactId>spotless-maven-plugin</artifactId>
    <version>2.43.0</version>
    <configuration>
        <java><googleJavaFormat><version>1.23.0</version></googleJavaFormat></java>
    </configuration>
</plugin>
<plugin>
    <groupId>org.apache.maven.plugins</groupId>
    <artifactId>maven-checkstyle-plugin</artifactId>
    <version>3.5.0</version>
    <configuration><configLocation>google_checks.xml</configLocation><failOnViolation>true</failOnViolation></configuration>
</plugin>
<plugin>
    <groupId>com.github.spotbugs</groupId>
    <artifactId>spotbugs-maven-plugin</artifactId>
    <version>4.8.6.4</version>
</plugin>
<plugin>
    <groupId>org.jacoco</groupId>
    <artifactId>jacoco-maven-plugin</artifactId>
    <version>0.8.12</version>
    <executions>
        <execution><goals><goal>prepare-agent</goal></goals></execution>
        <execution>
            <id>check</id><goals><goal>check</goal></goals>
            <configuration>
                <rules><rule><limits><limit><counter>LINE</counter><minimum>0.70</minimum></limit></limits></rule></rules>
            </configuration>
        </execution>
    </executions>
</plugin>
```

### Frontend (`package.json` core deps)

```json
{
  "dependencies": {
    "next": "15.0.3",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "@tanstack/react-query": "5.59.16",
    "zustand": "5.0.1",
    "zod": "3.23.8",
    "tailwindcss": "4.0.0-beta.7"
  },
  "devDependencies": {
    "typescript": "5.6.3",
    "eslint": "9.13.0",
    "eslint-config-next": "15.0.3",
    "prettier": "3.3.3",
    "@typescript-eslint/eslint-plugin": "8.11.0"
  }
}
```

`tsconfig.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`. CI runs `pnpm audit --audit-level=high` — fail on high/critical.

### Containers

```dockerfile
# backend, multi-stage, non-root
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY .mvn/ .mvn
COPY mvnw pom.xml ./
RUN ./mvnw dependency:go-offline -B
COPY src ./src
RUN ./mvnw package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-jar", "app.jar"]
```

```dockerfile
# frontend
FROM node:20-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN corepack enable && pnpm build

FROM node:20-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER app
EXPOSE 3000
CMD ["node", "server.js"]
```

---

## 3. Core Features & User Flows

| Feature | User flow | Interview demo angle |
|---|---|---|
| Seller onboarding | Register → email verify → seller profile (KYC-lite fields) → status PENDING → admin approves | Show role escalation and `SELLER` scoped endpoints rejecting unapproved sellers |
| Product listing | Seller creates draft → uploads images (pre-signed S3 URL) → publishes → `ProductCreated` event | Demonstrate direct-to-S3 upload (no backend proxying binary data) |
| Faceted search | Buyer filters by category/price/rating → ES `bool` query with aggregations for facet counts | Show ES query, explain why not `LIKE '%x%'` in Postgres |
| Cart | Add to cart → Redis hash `cart:{userId}` with price snapshot, 30-min TTL | Explain price-snapshot-at-add-time vs. live price (prevents mid-cart price change disputes) |
| Checkout | Cart → address → Stripe Checkout Session → webhook confirms → order created | Walk through the saga diagram live |
| Order history | Buyer views orders, statuses, tracking stub | Pagination + filtering by status/date |
| Reviews | Buyer reviews only if `order.status = DELIVERED` and buyer owns that order line | Show verified-purchase enforcement query |
| Admin dashboard | Seller approval queue, flagged reviews, GMV chart | Aggregation query + simple chart |

Wow features (build if time remains, in this order of ROI):
1. **"Most popular in category"** — materialized view refreshed every 15 min (`order_items` join, `GROUP BY product_id`), trivial to explain, looks like real personalization.
2. **Wishlist** — one table, `UNIQUE(user_id, product_id)`, low effort/high demo value.
3. **Seller performance metrics** — fulfillment rate, average rating, response time; powers a trust badge.
4. **Flash-sale readiness** — Redis `DECR` with Lua script for atomic check-and-decrement (Section 4).
5. **AI product-description generator** (optional) — call Anthropic API server-side with the seller's bullet points, return a polished description. Good full-stack + AI-integration story but do it last; it's a nice-to-have, not core.

---

## 4. Database Schema & Data Modeling

See `schema.sql` for full DDL. Key decisions:

**Multi-tenancy: shared schema, `seller_id` discriminator column** (not schema-per-seller, not database-per-seller).

Justification: schema/DB-per-tenant only pays off at hundreds+ of tenants needing hard isolation (compliance, noisy-neighbor). At marketplace scale with tens of sellers sharing catalog/search infrastructure, a discriminator column plus a Postgres Row-Level-Security policy gives equivalent isolation guarantees with one connection pool, one migration path, and one query planner to reason about — this is also the answer Etsy-scale systems actually use.

```sql
alter table products enable row level security;

create policy seller_isolation on products
    using (seller_id = current_setting('app.current_seller_id')::uuid);
```

**Inventory concurrency**: optimistic locking (`@Version`) for normal checkout; Redis `DECR`-based atomic reservation for flash sales.

```java
@Entity
public class Product {
    @Id
    private UUID id;

    @Version
    private long version;

    private int stockQuantity;
}
```

```java
public interface InventoryRepository {
    /** Throws OptimisticLockException on concurrent modification, retried by the caller. */
    @Modifying
    @Query("update Product p set p.stockQuantity = p.stockQuantity - :qty where p.id = :id and p.stockQuantity >= :qty")
    int decrementStock(@Param("id") UUID id, @Param("qty") int qty);
}
```

Flash sale path — pre-warm Redis with stock count at sale start, use a Lua script for atomic check-and-decrement (avoids the read-then-write race that row-level locking would serialize under high contention):

```lua
-- reserve.lua: KEYS[1]=stock key, ARGV[1]=quantity requested
local stock = tonumber(redis.call('GET', KEYS[1]))
if stock == nil or stock < tonumber(ARGV[1]) then
    return -1
end
redis.call('DECRBY', KEYS[1], ARGV[1])
return stock - tonumber(ARGV[1])
```

```java
@Component
@RequiredArgsConstructor
public class FlashSaleReservationService {

    private final StringRedisTemplate redisTemplate;
    private final RedisScript<Long> reserveScript;

    /** Returns remaining stock, or throws InsufficientStockException if the reservation fails. */
    public long reserve(UUID productId, int quantity) {
        Long remaining = redisTemplate.execute(
                reserveScript,
                List.of("flash-stock:" + productId),
                String.valueOf(quantity));
        if (remaining == null || remaining < 0) {
            throw new InsufficientStockException(productId);
        }
        return remaining;
    }
}
```

A background job reconciles the Redis counter back to Postgres asynchronously after the sale window closes — Redis is the hot path during contention, Postgres remains the system of record.

**Elasticsearch sync**: application publishes domain events, never dual-writes directly.

```
ProductCreated / ProductUpdated / ProductDeleted
        │  (RabbitMQ topic exchange: "catalog.events")
        ▼
  search-sync consumer
        │  upsert / delete document
        ▼
  Elasticsearch index "products"
```

Eventual consistency handling: the consumer is idempotent (upsert by product ID, not append), and a nightly reconciliation job diffs Postgres against ES by `updated_at` to catch any missed events (dropped connection, consumer crash mid-processing). This is the honest answer to "what if the event is lost" — accept a bounded staleness window and reconcile, rather than claiming false strong consistency.

---

## 5. API Design & Communication

Base path: `/api/v1`. OpenAPI 3.0 generated via springdoc, served at `/v3/api-docs` and Swagger UI at `/swagger-ui.html`.

```
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh

GET    /api/v1/products?category=&minPrice=&maxPrice=&page=&size=&sort=
POST   /api/v1/products                (SELLER)
PATCH  /api/v1/products/{id}           (SELLER, owner-only)
DELETE /api/v1/products/{id}           (SELLER, owner-only)

POST   /api/v1/cart/items
DELETE /api/v1/cart/items/{productId}
GET    /api/v1/cart

POST   /api/v1/orders                  (creates order from cart, initiates saga)
GET    /api/v1/orders?status=&page=&size=

POST   /api/v1/payments/webhook        (Stripe signature-verified, unauthenticated)

POST   /api/v1/reviews                 (BUYER, verified-purchase enforced server-side)
```

Pagination/filtering — Spring Data `Pageable` bound from query params, capped max page size to prevent abuse:

```java
@GetMapping
public Page<ProductResponse> search(
        @RequestParam(required = false) String category,
        @RequestParam(required = false) BigDecimal minPrice,
        @RequestParam(required = false) BigDecimal maxPrice,
        @PageableDefault(size = 20) Pageable pageable) {
    if (pageable.getPageSize() > 100) {
        throw new InvalidPageSizeException(pageable.getPageSize());
    }
    return productService.search(category, minPrice, maxPrice, pageable);
}
```

Error contract — every error response, from validation failures to unhandled exceptions, takes this shape:

```json
{
  "error": {
    "code": "PRODUCT_NOT_FOUND",
    "message": "Product 3f2e... does not exist",
    "details": []
  }
}
```

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MarketplaceException.class)
    public ResponseEntity<ErrorResponse> handleMarketplace(MarketplaceException ex) {
        String correlationId = MDC.get("correlationId");
        log.warn("business error [{}] correlationId={}", ex.getErrorCode(), correlationId, ex);
        return ResponseEntity.status(ex.getStatus())
                .body(new ErrorResponse(ex.getErrorCode(), ex.getMessage(), ex.getDetails()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        List<String> details = ex.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + ": " + f.getDefaultMessage())
                .toList();
        return ResponseEntity.badRequest().body(new ErrorResponse("VALIDATION_FAILED", "Request validation failed", details));
    }
}
```

Correlation ID — filter sets MDC before request enters the controller, cleared after, so every log line in the request's lifecycle carries it:

```java
@Component
public class CorrelationIdFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String correlationId = Optional.ofNullable(req.getHeader("X-Correlation-Id"))
                .orElse(UUID.randomUUID().toString());
        MDC.put("correlationId", correlationId);
        res.setHeader("X-Correlation-Id", correlationId);
        try {
            chain.doFilter(req, res);
        } finally {
            MDC.remove("correlationId");
        }
    }
}
```

Rate limiting — Bucket4j, per-IP token bucket on public read endpoints:

```java
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    private Bucket newBucket() {
        Bandwidth limit = Bandwidth.classic(100, Refill.greedy(100, Duration.ofMinutes(1)));
        return Bucket.builder().addLimit(limit).build();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        Bucket bucket = buckets.computeIfAbsent(req.getRemoteAddr(), ip -> newBucket());
        if (bucket.tryConsume(1)) {
            chain.doFilter(req, res);
        } else {
            res.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        }
    }
}
```

Note: in-memory buckets work for a single instance; a real multi-instance deployment needs the Redis-backed `bucket4j-redis` module — flag this trade-off explicitly in an interview if asked about horizontal scaling.

### Inter-service events (contract)

```java
public record OrderPlaced(UUID orderId, UUID buyerId, List<OrderLine> lines, BigDecimal total, Instant occurredAt) {}
public record PaymentCaptured(UUID orderId, String stripePaymentIntentId, Instant occurredAt) {}
public record PaymentFailed(UUID orderId, String reason, Instant occurredAt) {}
public record InventoryReserveConfirmed(UUID orderId, List<OrderLine> lines, Instant occurredAt) {}
```

Published via `RabbitTemplate` to a topic exchange `order.events`, routing key `order.placed` / `order.payment.captured` / etc. Consumers bind queues to the routing keys they care about — this is the piece you swap for Kafka topics if throughput ever demands log-based replay instead of a broker.

---

## 6. Payment Integration

```java
@Service
@RequiredArgsConstructor
public class StripeCheckoutService {

    private final OrderRepository orderRepository;

    /** Creates a Checkout Session; idempotency key prevents duplicate sessions on client retry. */
    public String createCheckoutSession(Order order) {
        RequestOptions options = RequestOptions.builder()
                .setIdempotencyKey("order-" + order.getId())
                .build();

        SessionCreateParams params = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .setSuccessUrl(successUrl(order.getId()))
                .setCancelUrl(cancelUrl(order.getId()))
                .putMetadata("orderId", order.getId().toString())
                .addLineItem(toLineItem(order))
                .build();

        Session session = Session.create(params, options);
        return session.getUrl();
    }
}
```

Webhook — signature verification is mandatory, never trust an unverified payload:

```java
@PostMapping("/webhook")
public ResponseEntity<Void> handleWebhook(
        @RequestBody String payload,
        @RequestHeader("Stripe-Signature") String signature) {

    Event event;
    try {
        event = Webhook.constructEvent(payload, signature, webhookSecret);
    } catch (SignatureVerificationException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
    }

    switch (event.getType()) {
        case "checkout.session.completed" -> orderEventPublisher.publishPaymentCaptured(event);
        case "checkout.session.async_payment_failed" -> orderEventPublisher.publishPaymentFailed(event);
        default -> log.debug("unhandled stripe event type: {}", event.getType());
    }
    return ResponseEntity.ok().build();
}
```

Retry logic: Stripe retries webhook delivery itself on non-2xx; on our side, the handler is idempotent because `Order.status` transitions are guarded (`if (order.getStatus() != PENDING) return;`) before applying `PaymentCaptured` — duplicate deliveries are a no-op.

---

## 7. Security & Authentication

JWT: short-lived access token (15 min) in memory on the client, refresh token (7 days) in an httpOnly, `Secure`, `SameSite=Strict` cookie.

```java
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtAuthFilter jwtAuthFilter) throws Exception {
        return http
                .csrf(CsrfConfigurer::disable) // stateless JWT API, no session cookie to forge
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(headers -> headers
                        .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'self'"))
                        .frameOptions(FrameOptionsConfig::deny))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/v1/auth/**", "/api/v1/payments/webhook").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/products/**").permitAll()
                        .requestMatchers("/api/v1/products/**").hasRole("SELLER")
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }
}
```

OWASP Top 10 mapping:

| Risk | Mitigation |
|---|---|
| Injection | JPA parameterized queries exclusively; no string-concatenated JPQL/SQL |
| Broken auth | BCrypt (cost 12), short-lived JWT, refresh rotation, account lockout after N failed attempts |
| Sensitive data exposure | Secrets via env vars / AWS Secrets Manager, never in source or logs; HTTPS enforced at gateway |
| XXE / deserialization | Jackson default typing disabled; no custom XML parsing |
| Broken access control | `@PreAuthorize` on every mutating endpoint, ownership checks in service layer, not just role checks |
| Security misconfiguration | CSP, `X-Content-Type-Options`, `X-Frame-Options` headers; actuator endpoints restricted to `ADMIN` role and internal network |
| XSS | React auto-escapes by default; CSP as defense-in-depth; no `dangerouslySetInnerHTML` on user content |
| Vulnerable components | OWASP Dependency-Check gate in CI, `pnpm audit` gate in CI |
| Insufficient logging | Structured logs with correlation ID on every auth failure and authorization denial |

Ownership check example (role alone isn't enough — a seller must own the product they're editing):

```java
@PreAuthorize("hasRole('SELLER')")
public void updateProduct(UUID productId, UUID requestingSellerId, ProductUpdateRequest request) {
    Product product = productRepository.findById(productId)
            .orElseThrow(() -> new ProductNotFoundException(productId));
    if (!product.getSellerId().equals(requestingSellerId)) {
        throw new AccessDeniedException("Seller does not own this product");
    }
    product.applyUpdate(request);
}
```

---

## 8. Real-Time Features & Notifications

WebSocket (STOMP) for order status push:

```java
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic");
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(allowedOrigin).withSockJS();
    }
}
```

```java
@Component
@RequiredArgsConstructor
public class OrderStatusNotifier {

    private final SimpMessagingTemplate messagingTemplate;

    @RabbitListener(queues = "order.status.notification")
    public void onOrderStatusChanged(OrderStatusChanged event) {
        messagingTemplate.convertAndSendToUser(
                event.buyerId().toString(), "/topic/orders", event);
    }
}
```

Email — async consumer, templated, never sent synchronously in the request path:

```java
@RabbitListener(queues = "notification.email")
public void sendOrderConfirmation(OrderConfirmed event) {
    EmailMessage message = emailTemplateService.render("order-confirmation", event);
    emailSender.send(message);
}
```

---

## 9. Product Decisions & Trade-offs

**Seller ranking in search results** — weighted composite score, not pure text-match relevance:

```
score = 0.5 * text_relevance (BM25 from Elasticsearch)
      + 0.3 * seller_rating_normalized (0-1)
      + 0.2 * order_volume_normalized (log-scaled, 0-1)
```

Log-scale order volume so an established seller with 10,000 orders doesn't drown out a new seller with 50 orders and a perfect rating — otherwise the marketplace calcifies around early sellers and never lets new, good sellers surface. State this trade-off explicitly if asked — it's a genuine product judgment call, not a formula you looked up.

**Building trust**: verified-purchase badge (review allowed only if a `DELIVERED` order line exists for that buyer/product), review moderation queue for reports, a clearly stated return-window field on every listing, seller response time surfaced on the seller profile.

**Flash-sale oversell prevention**: Redis atomic decrement (Section 4) rejects any request once the counter hits zero — no read-check-write race window, unlike an application-level "check stock, then decrement" pattern under concurrent load.

**Metrics to instrument** (via Micrometer → Prometheus):
- Conversion funnel: product view → add-to-cart → checkout-start → checkout-complete, each as a counter tagged by category.
- Cart abandonment rate: `1 - (checkout_complete / checkout_start)` windowed hourly.
- Real-time GMV: sum of `order.total` for `CONFIRMED` orders, exposed as a gauge, graphed in Grafana.

**Scaling bottlenecks and the honest next step for each**:
| Bottleneck | First lever |
|---|---|
| Postgres read load (product browsing) | Read replicas, route `GET` traffic to replica via routing datasource |
| Elasticsearch under search load | Add data nodes, shard the `products` index by category |
| RabbitMQ under event volume | Partition by routing key across multiple queues/consumers, or migrate hot topics to Kafka for replay + higher throughput |
| Single monolith deployment | Extract `catalog` and `order` as independent services first — they have the clearest bounded contexts and the least chatty coupling to the rest |

---

## 10. Code Quality, Best Practices & Production Readiness

### Package structure (single Maven module, feature-based)

```
com.marketplace
├── MarketplaceApplication.java
├── auth
│   ├── controller/AuthController.java
│   ├── service/AuthService.java, AuthServiceImpl.java
│   ├── repository/UserRepository.java
│   ├── dto/RegisterRequest.java, LoginRequest.java, AuthResponse.java
│   ├── entity/User.java
│   └── exception/InvalidCredentialsException.java
├── catalog
│   ├── controller/ProductController.java, CategoryController.java
│   ├── service/ProductService.java, ProductServiceImpl.java
│   ├── repository/ProductRepository.java
│   ├── dto/ProductRequest.java, ProductResponse.java
│   ├── entity/Product.java, Category.java
│   └── event/ProductCreated.java, ProductUpdated.java
├── cart
│   ├── controller/CartController.java
│   ├── service/CartService.java, CartServiceImpl.java
│   └── dto/CartItemRequest.java, CartResponse.java
├── order
│   ├── controller/OrderController.java
│   ├── service/OrderService.java, OrderServiceImpl.java, saga/CheckoutSagaOrchestrator.java
│   ├── repository/OrderRepository.java
│   ├── entity/Order.java, OrderItem.java
│   └── event/OrderPlaced.java, OrderStatusChanged.java
├── payment
│   ├── controller/PaymentWebhookController.java
│   ├── service/StripeCheckoutService.java
│   └── event/PaymentCaptured.java, PaymentFailed.java
├── review
│   ├── controller/ReviewController.java
│   ├── service/ReviewService.java, ReviewServiceImpl.java
│   └── entity/Review.java
├── seller
│   ├── controller/SellerController.java
│   ├── service/SellerService.java, SellerServiceImpl.java
│   └── entity/Seller.java
├── notification
│   ├── listener/OrderStatusNotifier.java, EmailNotificationListener.java
│   └── service/EmailTemplateService.java
└── common
    ├── config/SecurityConfig.java, WebSocketConfig.java, RabbitConfig.java, OpenApiConfig.java
    ├── exception/MarketplaceException.java, GlobalExceptionHandler.java, ErrorResponse.java
    └── filter/JwtAuthFilter.java, CorrelationIdFilter.java, RateLimitFilter.java
```

Every `service` package exposes an interface (`ProductService`) with a single `Impl` — enables mocking in tests and is the seam you'd cut along if a feature module is later extracted to its own deployable.

### Exception hierarchy

```java
public abstract class MarketplaceException extends RuntimeException {
    private final String errorCode;
    private final HttpStatus status;
    private final List<String> details;

    protected MarketplaceException(String errorCode, String message, HttpStatus status, List<String> details) {
        super(message);
        this.errorCode = errorCode;
        this.status = status;
        this.details = details;
    }
}

public class ProductNotFoundException extends MarketplaceException {
    public ProductNotFoundException(UUID productId) {
        super("PRODUCT_NOT_FOUND", "Product " + productId + " does not exist", HttpStatus.NOT_FOUND, List.of());
    }
}

public class InsufficientStockException extends MarketplaceException {
    public InsufficientStockException(UUID productId) {
        super("INSUFFICIENT_STOCK", "Product " + productId + " is out of stock", HttpStatus.CONFLICT, List.of());
    }
}
```

### Testing strategy

- **Unit**: service layer with Mockito, mocking repositories/publishers — verifies business rules in isolation (e.g., `InsufficientStockException` thrown when quantity exceeds stock).
- **Integration**: Testcontainers spins real Postgres, Redis, RabbitMQ — verifies the actual saga flow end-to-end, migrations apply cleanly, optimistic locking actually throws under concurrent updates.
- **API**: `MockMvc` / `WebTestClient` hitting controllers through Spring Security filters, asserting the full error-contract shape on failure paths.

```java
@SpringBootTest
@Testcontainers
class CheckoutSagaIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Container
    static RabbitMQContainer rabbit = new RabbitMQContainer("rabbitmq:3.13-management-alpine");

    @DynamicPropertySource
    static void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.rabbitmq.host", rabbit::getHost);
        registry.add("spring.rabbitmq.port", rabbit::getAmqpPort);
    }

    @Test
    void concurrentCheckout_onlyOneSucceedsWhenStockIsOne() throws InterruptedException {
        // arrange: product with stockQuantity = 1
        // act: two threads call checkout concurrently
        // assert: exactly one Order is CONFIRMED, the other is CANCELLED with INSUFFICIENT_STOCK
    }
}
```

Minimum coverage gate: 70% line coverage via JaCoCo, enforced in CI (build fails below threshold).

---

## 11. Development & Deployment Roadmap

### Week-by-week (4 weeks, solo)

**Week 1 — Foundation**
- Project scaffolding, Docker Compose (Postgres, Redis, RabbitMQ, Elasticsearch), Flyway baseline migration.
- `auth` module: register/login/JWT/refresh, Spring Security config, BCrypt.
- Next.js scaffolding, Tailwind, shadcn/ui, auth pages wired to backend.

**Week 2 — Catalog & Search**
- `catalog` module: product CRUD, category tree, S3 pre-signed upload.
- `search-sync` worker: RabbitMQ consumer, Elasticsearch index + mapping.
- Frontend: product listing page (SSR), product detail page, seller dashboard shell.

**Week 3 — Cart, Checkout, Payment**
- `cart` module (Redis), `order` module with saga orchestrator, `payment` module with Stripe integration + webhook.
- Frontend: cart UI (Zustand), checkout flow, order history page (TanStack Query).
- Integration tests for the saga with Testcontainers.

**Week 4 — Reviews, Realtime, Hardening, Deploy**
- `review` module, WebSocket order-status push, email notifications.
- CI pipeline: Checkstyle/PMD/SpotBugs/OWASP/JaCoCo gates, frontend lint/typecheck/audit.
- Deploy backend to AWS ECS (Fargate) or GCP Cloud Run, frontend to Vercel, wire environment secrets.
- README, DESIGN.md, demo video, seed data script for a convincing live demo.

### Local dev — `docker-compose.yml`

See `docker-compose.yml` in this bundle — spins Postgres, Redis, RabbitMQ, Elasticsearch, backend, frontend with one `docker compose up`.

### CI/CD — GitHub Actions

See `.github/workflows/ci.yml` in this bundle.

---

## 12. Presentation for Placements

### README structure

```
1. One-paragraph pitch — what it is, who it's for, why it's architecturally interesting.
2. Live demo link + 90-second demo GIF at the top (recruiters skim).
3. Architecture diagram (the one from Section 1, rendered as an image).
4. Feature list, grouped by buyer/seller/admin.
5. Tech stack table.
6. Local setup: `docker compose up`, `./mvnw spring-boot:run`, `pnpm dev`.
7. Testing: how to run unit/integration tests, coverage badge.
8. Link to DESIGN.md for the deeper architectural narrative.
```

### DESIGN.md — what belongs in it

- Why modular monolith over microservices, with the extraction seams called out explicitly (mirrors Section 1).
- Why shared-schema multi-tenancy over schema-per-seller (mirrors Section 4).
- The checkout saga, with the diagram and a note on what happens on partial failure at each step.
- Known limitations and the deliberate scope cuts (e.g., in-memory rate limiter, no read replicas yet) — naming these yourself, unprompted, reads as engineering maturity rather than gaps found by the interviewer.
- "What I'd do differently at 10x scale" — 4-5 bullets, directly reusable as spoken answers.

### 2-minute demo video structure

1. (0:00–0:15) One sentence on what it is and the architectural angle you want remembered.
2. (0:15–0:45) Buyer flow: search → filter → add to cart → checkout → Stripe → order confirmation arriving via WebSocket live on screen.
3. (0:45–1:15) Seller flow: create listing → watch it become searchable (shows the event-driven sync, not just CRUD).
4. (1:15–1:45) One architecture slide, narrated: point at the saga diagram, say the one sentence about why monolith-first.
5. (1:45–2:00) Close on the GitHub link and one sentence on the extraction plan to microservices — leaves the reviewer with a scaling narrative, not just a working prototype.

### Sample answers to expected questions

**"How would you scale to 1 million products?"**
Vertical read-scaling first: Postgres read replicas for browse traffic, Elasticsearch remains the search path so `LIKE` queries never hit Postgres at that volume. Shard the ES index by category once single-shard query latency degrades. Cache hot product detail pages at the edge (CDN/ISR) since product data changes far less often than it's read. Only after those levers are exhausted would I split `catalog` into its own service with its own datastore, to scale it independently of `order`/`payment` traffic.

**"How do you handle payment failures?"**
Stripe webhook drives the state transition, not the client redirect — a client that closes the tab mid-payment doesn't leave the order stuck, because the webhook is the source of truth. `PaymentFailed` triggers a compensating `InventoryReleased` event so reserved stock returns to the pool. The webhook handler is idempotent on `order.status`, so Stripe's at-least-once retry delivery can't double-process a failure or a success.

**"Explain your inventory locking mechanism."**
Two paths for two contention profiles. Normal checkout: JPA optimistic locking via a `@Version` column — cheap, no locks held, and a version conflict just means "someone else bought it first," which the caller retries or surfaces as out-of-stock. Flash-sale checkout: optimistic locking would thrash under high concurrent contention (many failed retries on the same row), so instead I pre-warm a Redis counter and use a Lua script for atomic check-and-decrement, which serializes the check-and-decrement as a single atomic operation on Redis's single-threaded command execution — no race window, no retry storm. Redis is reconciled back to Postgres once the sale window closes.
