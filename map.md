# Project Architecture & File Map

This document maps all directories and files across the marketplace repository, explaining the purpose and responsibility of each component to facilitate navigation, maintenance, and future iterations.

---

## 1. Repository Layout

```
marketplace/
├── assets/                  # Canonical storefront image assets
├── backend/                 # Spring Boot core backend service (Java 25)
├── docs/                    # Operational runbooks and monitoring documentation
├── frontend/                # Next.js 15 App Router web application (TypeScript / React 19)
├── infra/                   # Terraform AWS infrastructure provisioning
├── performance/             # Load testing suites, execution harnesses, and SLA contracts
├── .github/                 # GitHub Actions CI workflows and Dependabot configuration
├── BLUEPRINT.md             # System capacity guidelines and architectural constraints
├── DESIGN.md                # Domain models, database ERD, and API architecture specifications
├── docker-compose.yml       # Local multi-container development environment definition
├── map.md                   # This project structure map
└── README.md                # Quickstart, build, test, and security instructions
```

---

## 2. Root Configurations & Documentation

| File / Folder              | Purpose                                                                                                                                                                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docker-compose.yml`       | Orchestrates the local development stack: PostgreSQL 18, Redis 8, RabbitMQ 4, Spring Boot backend, and Next.js frontend with automated healthchecks and dependency wiring.                                                                                                   |
| `README.md`                | Primary setup manual covering prerequisites, build commands, Docker usage, code quality gates, and asset synchronization.                                                                                                                                                    |
| `BLUEPRINT.md`             | Documents performance budgets, load shedding limits, connection pool sizing, cache invalidation policies, and fail-safe designs.                                                                                                                                             |
| `DESIGN.md`                | Detailed architectural specification describing domain aggregates, state machines (Order Saga, Payment, Fraud), data model schemas, and API contracts.                                                                                                                       |
| `.gitignore`               | Configures exclusions for build targets (`target/`, `.next/`, `node_modules/`), local secrets (`.env`), Terraform state, and synced frontend assets (`frontend/public/assets/`).                                                                                             |
| `.github/workflows/ci.yml` | Multi-job continuous integration pipeline running backend checks (Spotless, JaCoCo, Checkstyle, SpotBugs, verify), frontend checks (Lint, Typecheck, Vitest, Playwright), Terraform validation, performance contract tests, OSV security scans, and Docker container builds. |
| `.github/dependabot.yml`   | Weekly dependency update automation for Maven, npm, GitHub Actions, and Docker packages.                                                                                                                                                                                     |

---

## 3. Assets (`assets/`)

| File / Folder             | Purpose                                                                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/frontend_assets/` | The canonical source directory for product imagery, category artwork, and branding assets. Synced to `frontend/public/assets/frontend_assets/` during frontend pre-build / pre-dev steps. |

---

## 4. Backend (`backend/`)

Spring Boot 3 application running on Java 25.

### Root Backend Files

| File                               | Purpose                                                                                                                                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pom.xml`                          | Maven build definition containing dependencies (Spring Boot, Security, JPA, Flyway, Redis, RabbitMQ, Stripe, JWT, Actuator), plugin configurations (Spotless, SpotBugs, Checkstyle, JaCoCo), and JVM flags. |
| `Dockerfile`                       | Multi-stage Docker container build packaging the Spring Boot application into a lightweight Alpine runtime image.                                                                                           |
| `.dockerignore`                    | Prevents local build directories (`target/`), caches, and source logs from entering the Docker context.                                                                                                     |
| `.env.example`                     | Template for environment variable configurations (PostgreSQL, Redis, RabbitMQ, JWT secrets, Stripe API keys).                                                                                               |
| `config/checkstyle/checkstyle.xml` | Enforces Java style standards and best practices.                                                                                                                                                           |
| `config/spotbugs-exclude.xml`      | Filter definitions suppressing known false positives in static bug analysis.                                                                                                                                |

### Resources (`backend/src/main/resources/`)

| File / Folder                                         | Purpose                                                                                                                                                                                               |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `application.yml`                                     | Main configuration defining datasource URLs, JPA/Hibernate behavior, Redis host/port, RabbitMQ broker settings, JWT expiration/secret, Flyway migration paths, CORS policies, and actuator endpoints. |
| `application-test.yml`                                | Overrides configuration for unit/integration testing (H2/mock environments, disabled background workers).                                                                                             |
| `scripts/reserve_stock.lua`                           | Redis Lua script executing atomic inventory decrements and stock reservations to prevent race conditions under high concurrency.                                                                      |
| `scripts/release_stock_once.lua`                      | Redis Lua script ensuring idempotent inventory restoration on checkout cancellation or timeout.                                                                                                       |
| `db/migration/`                                       | Version-controlled Flyway schema migrations (`V1` to `V30`):                                                                                                                                          |
| `V1__baseline.sql`                                    | Base schema: users, sellers, categories, products, inventory, carts, orders, and payments.                                                                                                            |
| `V2__seed_categories.sql`                             | Initial category seed data.                                                                                                                                                                           |
| `V3__popular_products_concurrent_refresh.sql`         | Materialized view and concurrent refresh triggers for top-selling catalog items.                                                                                                                      |
| `V4__order_optimistic_locking.sql`                    | Optimistic locking version columns on orders.                                                                                                                                                         |
| `V5__product_variants.sql`                            | Schema for product variants (colors, sizes, SKUs, inventory per variant).                                                                                                                             |
| `V6__order_item_snapshots.sql`                        | Immutable snapshots of product title, price, and variant data captured at time of purchase.                                                                                                           |
| `V7__addresses.sql`                                   | Buyer address book schema with phone and country validations.                                                                                                                                         |
| `V8__fulfillment_and_payment_details.sql`             | Carrier tracking, shipping status, and Stripe transaction references.                                                                                                                                 |
| `V9__refresh_sessions.sql`                            | Cryptographic refresh token family storage for session revocation.                                                                                                                                    |
| `V10__transactional_outbox.sql`                       | Outbox table enabling transactional messaging with guaranteed at-least-once delivery.                                                                                                                 |
| `V11__promotions.sql`                                 | Promotion codes, discount rules, percentage/fixed off, and date validity checks.                                                                                                                      |
| `V12__order_discounts.sql`                            | Tracks promotion codes and monetary discounts applied per order.                                                                                                                                      |
| `V13__normalize_user_emails.sql`                      | Case-insensitive email normalization constraint.                                                                                                                                                      |
| `V14__refresh_session_families.sql`                   | Enhancements to detect token reuse and trigger session invalidation.                                                                                                                                  |
| `V15__payment_optimistic_locking.sql`                 | Versioning on payment status transitions to prevent concurrent charge races.                                                                                                                          |
| `V16__popular_products_concurrent_refresh.sql`        | Indexing enhancements for concurrent materialized view refreshing.                                                                                                                                    |
| `V17__seller_optimistic_locking.sql`                  | Optimistic locking on seller store updates.                                                                                                                                                           |
| `V18__align_fixed_width_columns.sql`                  | Standardized column lengths for currencies, hashes, and country codes.                                                                                                                                |
| `V19__order_return_window.sql`                        | Return expiration timestamps and return status columns.                                                                                                                                               |
| `V20__support_tickets.sql`                            | Customer support ticket threads and message schemas.                                                                                                                                                  |
| `V21__staff_roles.sql`                                | Role-based permissions supporting platform support and fraud review operators.                                                                                                                        |
| `V22__administrator_control_plane.sql`                | Administrator user directory, roles, and invitation token tracking.                                                                                                                                   |
| `V23__align_admin_invitation_hash.sql`                | Secure hashing format alignment for platform admin invites.                                                                                                                                           |
| `V24__version_user_authentication.sql`                | Token versioning on users for instant token invalidation upon password reset.                                                                                                                         |
| `V25__enforce_single_unresolved_admin_invitation.sql` | Constraint ensuring only one active invite exists per target administrator email.                                                                                                                     |
| `V26__staff_multi_factor_authentication.sql`          | TOTP MFA secret storage and backup recovery code hashes for staff accounts.                                                                                                                           |
| `V27__align_mfa_recovery_code_hash.sql`               | Salted SHA-256 hash formatting for MFA recovery codes.                                                                                                                                                |
| `V28__fraud_review_queue.sql`                         | Asynchronous fraud queue for orders flagged by automated risk policies.                                                                                                                               |
| `V29__catalog_browse_indexes.sql`                     | Composite indexes optimizing catalog browsing, filtering, and sorting.                                                                                                                                |
| `V30__product_max_order_quantity.sql`                 | Seller-configurable per-order purchase limit (`max_order_quantity`) constraint on products.                                                                                                           |
| `db/demo/R__demo_marketplace_catalog.sql`             | Repeatable Flyway migration populating comprehensive demo data (artisans, products, variants, images).                                                                                                |

### Java Domain Architecture (`backend/src/main/java/com/marketplace/`)

| Package                       | Purpose                                                                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MarketplaceApplication.java` | Spring Boot main application entrypoint, enabling caching, scheduling, and transaction management.                                                                                                                              |
| `account/`                    | Buyer account and address book domain: address creation, updating, deletion, and default shipping selection (`AddressController`, `AddressService`, `AddressRepository`, `Address`).                                            |
| `administration/`             | Platform administrator governance: admin directory management, invitation issuance/acceptance, and audit action logging (`PlatformAdministratorController`, `AdminAuditRecorder`, `AdminAuditEventRepository`).                 |
| `auth/`                       | Authentication and authorization: user registration, login, token refresh, password hashing with BCrypt, and security filters (`AuthController`, `AuthService`, `JwtTokenProvider`, `CustomUserDetailsService`).                |
| `cart/`                       | Shopping cart operations: add to cart, update quantity, remove item, merge anonymous carts on login, and stock limit/purchase cap verification (`CartController`, `CartService`, `CartServiceImpl`).                            |
| `catalog/`                    | Product catalog and discovery: categories, products, variants, inventory counts, search queries, and materialized view refreshing (`ProductController`, `CategoryController`, `ProductService`, `PopularProductsRefreshJob`).   |
| `common/`                     | Shared infrastructure: global exception handler (`GlobalExceptionHandler`), security configurations, correlation ID filters, load shedding filters, Redis cache configurations, and RabbitMQ bindings.                          |
| `fraud/`                      | Risk scoring and fraud prevention: automated rule evaluations, order review queues, hold/release actions, and fraud audit events (`FraudReviewController`, `FraudRuleEngine`, `FraudReviewQueue`).                              |
| `mfa/`                        | Multi-factor authentication: TOTP secret generation, QR code formatting, step-up verification, and recovery code consumption (`MfaService`, `TotpUtil`, `MfaRecoveryCode`).                                                     |
| `notification/`               | Event-driven notifications: asynchronous order confirmation handlers and event listeners dispatching alerts via RabbitMQ.                                                                                                       |
| `order/`                      | Order management and checkout orchestration: order creation saga, stock reservation, payment verification, status lifecycles, and immutable purchase snapshots (`OrderController`, `OrderService`, `CheckoutSagaOrchestrator`). |
| `outbox/`                     | Transactional Outbox pattern: persists domain events in PostgreSQL within the business transaction and reliably dispatches them to RabbitMQ with pipelined confirmations (`OutboxPublisherJob`, `OutboxEventRepository`).       |
| `payment/`                    | Payment lifecycle: Stripe payment intent creation, webhook processing, payment status tracking, and refund executions (`PaymentController`, `PaymentService`, `StripeWebhookHandler`).                                          |
| `promotion/`                  | Promotion and discount engine: coupon validation, discount calculation (percentage and fixed amounts), and usage tracking (`PromotionController`, `PromotionService`).                                                          |
| `review/`                     | Customer product reviews: star ratings, review text submissions, verified purchase checks, and rating aggregates (`ReviewController`, `ReviewService`).                                                                         |
| `seller/`                     | Marketplace seller stores: seller onboarding, approval lifecycle, store profile edits, and seller-specific product management (`SellerController`, `SellerService`, `SellerRepository`).                                        |
| `support/`                    | Customer support helpdesk: ticket opening, message exchanges, priority assignments, and resolution tracking (`SupportTicketController`, `SupportService`).                                                                      |
| `wishlist/`                   | Buyer wishlist persistence: adding, removing, and listing saved items across sessions (`WishlistController`, `WishlistService`).                                                                                                |

---

## 5. Frontend (`frontend/`)

Next.js 15 application utilizing React 19, TypeScript, Tailwind CSS, TanStack Query, and Zustand.

### Configuration & Tooling

| File                                     | Purpose                                                                                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `package.json`                           | Defines dependencies (`next`, `react`, `@tanstack/react-query`, `zustand`, `lucide-react`, `tailwindcss`) and lifecycle scripts (`sync:assets`, `predev`, `prebuild`, `dev`, `build`, `typecheck`, `test`, `e2e`). |
| `pnpm-workspace.yaml` & `pnpm-lock.yaml` | PNPM package management configurations and dependency tree locks.                                                                                                                                                  |
| `tsconfig.json`                          | Strict TypeScript configuration with `@/*` path mapping to project root.                                                                                                                                           |
| `next.config.mjs`                        | Next.js configuration enabling standalone output, security headers (CSP, HSTS, X-Frame-Options), and cache policies.                                                                                               |
| `postcss.config.mjs`                     | PostCSS processing for Tailwind CSS v4.                                                                                                                                                                            |
| `eslint.config.mjs`                      | ESLint configuration adhering to Next.js core web vitals and code conventions.                                                                                                                                     |
| `vitest.config.ts`                       | Vitest testing setup for unit and utility tests.                                                                                                                                                                   |
| `playwright.config.ts`                   | Playwright configuration for browser-driven end-to-end tests across mobile and desktop viewports.                                                                                                                  |
| `Dockerfile`                             | Multi-stage Docker build producing a standalone Next.js production container.                                                                                                                                      |
| `scripts/sync-assets.mjs`                | Build hook that selectively copies product images from `../../assets/frontend_assets/` into `public/assets/frontend_assets/` while excluding non-image files.                                                      |

### Public Assets (`frontend/public/`)

| File / Folder              | Purpose                                                                         |
| -------------------------- | ------------------------------------------------------------------------------- |
| `placeholder-product.webp` | Global fallback image used across the UI when a product has no uploaded photos. |
| `images/catalog/`          | Optimized WebP images used by demo products and featured category tiles.        |
| `assets/frontend_assets/`  | Runtime directory populated automatically by `sync-assets.mjs` (git-ignored).   |

### App Router (`frontend/app/`)

| Route                                                                 | Purpose                                                                                                                     |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `layout.tsx`                                                          | Root HTML shell mounting global font variables, theme providers, React Query client, and top-right toast container.         |
| `page.tsx`                                                            | Home storefront page featuring hero banners, category grids, and curated product collections.                               |
| `globals.css`                                                         | Global styling, Tailwind imports, CSS variables, and dark mode themes.                                                      |
| `loading.tsx`, `error.tsx`, `not-found.tsx`                           | Global UI fallbacks for asynchronous suspense loading, runtime error boundaries, and 404 pages.                             |
| `products/[id]/page.tsx`                                              | Product detail page featuring multi-image viewer, variant options, stock limits, add-to-cart, and buyer reviews.            |
| `cart/page.tsx`                                                       | Shopping cart page managing item quantities, stock availability warnings, purchase cap validations, and order summaries.    |
| `checkout/page.tsx`                                                   | Multi-step checkout view handling address selection, shipping method, promo code entry, and payment submission.             |
| `checkout/success/page.tsx` & `checkout/cancel/page.tsx`              | Post-payment redirect pages displaying order confirmation or cancellation guidance.                                         |
| `account/page.tsx`                                                    | Buyer account hub with address book manager, active orders, and personal details.                                           |
| `orders/page.tsx`                                                     | Order history list and detailed shipment tracking views.                                                                    |
| `seller/dashboard/page.tsx`                                           | Seller analytics, sales overview, and catalog inventory table.                                                              |
| `seller/products/new/page.tsx` & `seller/products/[id]/edit/page.tsx` | Product creation and editing forms supporting title, description, category, price, stock, and max order quantity limit.     |
| `stores/[id]/page.tsx` & `stores/page.tsx`                            | Public artisan store view listing verified seller information and store catalog.                                            |
| `admin/page.tsx`                                                      | Administrative console providing tabs for seller moderation, fraud review, promotion management, and support ticket triage. |
| `platform/page.tsx`                                                   | Platform administrator directory, invitation dispatch, and audit trail timeline.                                            |
| `staff/invitations/accept/page.tsx`                                   | Invitation redemption page for newly appointed staff administrators.                                                        |
| `login/page.tsx` & `register/page.tsx`                                | Buyer/seller authentication forms with TOTP MFA challenge prompts.                                                          |
| `wishlist/page.tsx`                                                   | Saved products gallery with direct add-to-cart shortcuts.                                                                   |
| `help/page.tsx`                                                       | Customer support portal for opening inquiries and reviewing ticket responses.                                               |

### Components (`frontend/components/`)

| Component / Subdirectory                   | Purpose                                                                                                                                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Navbar.tsx`                               | Floating frosted header: logo, `SearchBox`, theme switch, account, wishlist, cart badge, category and role links.                                                                                                                           |
| `SearchBox.tsx`                            | Debounced combobox search with product suggestions, keyboard navigation and recent searches (`lib/recentSearches.ts`).                                                                                                                      |
| `ProductCard.tsx`                          | Reusable product card with image lazy-loading, badge overlays, and quick add-to-cart trigger.                                                                                                                                               |
| `ProductDetail.tsx`                        | Full product view with gallery thumbnails, variant selectors, purchase limit warnings, and reviews.                                                                                                                                         |
| `CatalogHome.tsx` & `CatalogHomeRoute.tsx` | Homepage presentation components rendering promotional hero blocks and popular category carousels.                                                                                                                                          |
| `StorefrontView.tsx`                       | Public seller profile view showing store stats, ratings, and catalog listings.                                                                                                                                                              |
| `ToastContainer.tsx`                       | Fixed top-right live region of frosted toasts with per-type accent, progress bar, hover/focus pause and exit animation.                                                                                                                     |
| `ThemeToggle.tsx`                          | Sliding light/dark `role=switch`; CSS-driven so its size never shifts; adds `.theme-switching` for colour cross-fades.                                                                                                                      |
| `ui/*`                                     | Shared primitives: `Button`/`ButtonLink`, `Badge`, `Field` (`Input`, `Select`, `Textarea`, `FormField`), `QuantityStepper`, `AccordionSection`, `Skeleton`s, `EmptyState`.                                                                  |
| `Providers.tsx`                            | Wraps application in `QueryClientProvider`, `ThemeProvider`, and mounts `ToastContainer`.                                                                                                                                                   |
| `account/AddressForm.tsx`                  | Modal/form for adding and editing shipping addresses with country code and phone pattern validation.                                                                                                                                        |
| `seller/ProductForm.tsx`                   | Product editor for sellers with fields for price, inventory stock, and max order quantity limits.                                                                                                                                           |
| `admin/`                                   | Operational panels: `AdminWorkspace.tsx`, `FraudReviewPanel.tsx`, `FraudReviewCard.tsx`, `FraudRefundRetryCard.tsx`, `SellerModerationPanel.tsx`, `SupportOperationsPanel.tsx`, `PromotionManagementPanel.tsx`, `OrderOperationsPanel.tsx`. |
| `auth/`                                    | Security components: `MfaEnrollment.tsx`, `MfaStepUpForm.tsx`, `RecoveryCodesPanel.tsx`, `StaffMfaBoundary.tsx`, `MfaShell.tsx`.                                                                                                            |
| `platform/`                                | Governance components: `PlatformWorkspace.tsx`, `AdministratorDirectory.tsx`, `InvitationForm.tsx`, `InvitationList.tsx`, `InvitationManager.tsx`, `AuditTimeline.tsx`.                                                                     |

### Client Hooks & State (`frontend/hooks/`)

| Hook              | Purpose                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| `useAuthStore.ts` | Zustand store managing current user identity, roles, JWT access tokens, and logout state.                          |
| `useToast.ts`     | Zustand notification store exposing `toast.success`, `toast.error`, `toast.warning`, and `toast.info` with timers. |
| `useWishlist.ts`  | Hook providing reactive buyer wishlist management synced to local state and backend APIs.                          |

### Utilities & Core Libraries (`frontend/lib/`)

| File                | Purpose                                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `api.ts`            | Central HTTP client with base URL routing, bearer token injection, automated token refresh on 401s, and normalized error responses. |
| `commerce.ts`       | Utility functions for formatting prices, currency symbols, timestamps, and order status labels.                                     |
| `authorization.ts`  | Role verification utilities (`hasRole`, `isStaff`, `isPlatformAdmin`) for client-side route guarding.                               |
| `fraud.ts`          | Helpers for computing fraud risk badge color schemes, severity labels, and recommendation formatting.                               |
| `mfa.ts`            | Formatting utilities for TOTP setup strings and recovery code validation.                                                           |
| `administration.ts` | Formats administrative audit events and parses platform invitation statuses.                                                        |

### Typed API Services (`frontend/services/`)

| Service                    | Target Backend API                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| `authService.ts`           | `/api/v1/auth/*` (login, register, refresh, logout, password reset).                              |
| `cartService.ts`           | `/api/v1/cart/*` (fetch cart, add item, update quantity, remove item, merge).                     |
| `productService.ts`        | `/api/v1/products/*` and `/api/v1/categories/*` (catalog browsing, search, item detail).          |
| `orderService.ts`          | `/api/v1/orders/*` (place order, fetch history, track shipment, cancel).                          |
| `addressService.ts`        | `/api/v1/account/addresses/*` (address book CRUD operations).                                     |
| `sellerService.ts`         | `/api/v1/sellers/*` and `/api/v1/seller/products/*` (store creation, product catalog management). |
| `promotionService.ts`      | `/api/v1/promotions/*` (promo code validation and administrative discounts).                      |
| `reviewService.ts`         | `/api/v1/reviews/*` and `/api/v1/products/{id}/reviews` (reviews and ratings).                    |
| `supportService.ts`        | `/api/v1/support/tickets/*` (ticket creation, replies, resolution).                               |
| `fraudService.ts`          | `/api/v1/admin/fraud/*` (review queue retrieval, order approval/rejection).                       |
| `administrationService.ts` | `/api/v1/platform/admins/*` (administrator directory, invitations, audit logs).                   |
| `mfaService.ts`            | `/api/v1/auth/mfa/*` (TOTP setup, challenge verification, recovery code regeneration).            |
| `wishlistService.ts`       | `/api/v1/wishlist/*` (fetch saved items, toggle wishlist items).                                  |

### TypeScript Definitions (`frontend/types/`)

| Type File           | Defines                                                                           |
| ------------------- | --------------------------------------------------------------------------------- |
| `catalog.ts`        | `Product`, `ProductPayload`, `Category`, `ProductVariant`, and pagination types.  |
| `cart.ts`           | `Cart`, `CartItem`, `CartSummary`, and item manipulation payloads.                |
| `order.ts`          | `Order`, `OrderItem`, `OrderStatus`, `FulfillmentDetails`, and checkout payloads. |
| `auth.ts`           | `User`, `AuthResponse`, `LoginRequest`, `RegisterRequest`, and role enums.        |
| `address.ts`        | `Address`, `AddressRequest`, and address list responses.                          |
| `seller.ts`         | `Seller`, `SellerStatus`, `StoreDetails`, and seller onboarding payloads.         |
| `mfa.ts`            | `MfaEnrollmentResponse`, `MfaChallengeRequest`, `RecoveryCodesResponse`.          |
| `fraud.ts`          | `FraudReviewQueueItem`, `FraudRiskScore`, `FraudDecisionRequest`.                 |
| `support.ts`        | `SupportTicket`, `TicketMessage`, `TicketPriority`, `TicketStatus`.               |
| `review.ts`         | `Review`, `CreateReviewRequest`, `ProductRatingSummary`.                          |
| `promotion.ts`      | `Promotion`, `PromotionType`, `ApplyPromotionRequest`.                            |
| `administration.ts` | `PlatformAdmin`, `AdminInvitation`, `AdminAuditEvent`.                            |
| `wishlist.ts`       | `WishlistItem`, `WishlistResponse`.                                               |
| `api-error.ts`      | `ApiError`, `ValidationErrorDetail`, and standardized error structures.           |

### End-to-End Testing (`frontend/e2e/`)

| Test File              | Verification Scope                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `storefront.spec.ts`   | Automated browser tests verifying home catalog load, search, product detail navigation, and cart additions. |
| `fraud-review.spec.ts` | Browser tests covering administrative login, MFA step-up boundary, and fraud review queue decision flows.   |

---

## 6. Infrastructure as Code (`infra/terraform/`)

Terraform definitions targeting production AWS deployments.

| File / Folder                         | Purpose                                                                                                                                                                       |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main.tf`                             | Core AWS topology: VPC, public/private subnets, ECS Fargate backend service, RDS PostgreSQL Aurora database, ElastiCache Redis replication group, and SQS dead-letter queues. |
| `edge.tf`                             | CloudFront distribution configuration, origin request policies, edge SSL certificates, and AWS WAF rate-limiting rules.                                                       |
| `endpoints.tf`                        | Application Load Balancer (ALB) listeners, target groups, and path-based routing rules.                                                                                       |
| `monitoring_dashboard.tf`             | CloudWatch dashboard configuration displaying request volume, latency p95/p99, database connection pool saturation, and error rates.                                          |
| `monitoring_data.tf`                  | Data sources fetching existing VPCs, Route53 hosted zones, and IAM policies.                                                                                                  |
| `monitoring_notifications.tf`         | SNS topic definitions routing high-priority operational alarms to on-call targets.                                                                                            |
| `monitoring_services.tf`              | CloudWatch composite alarms and metric monitors for ECS CPU/memory and RDS storage limits.                                                                                    |
| `variables.tf` & `outputs.tf`         | Configurable input parameters (regions, CIDR blocks, instance types) and exported endpoints.                                                                                  |
| `versions.tf` & `.terraform.lock.hcl` | Terraform and AWS provider version constraints.                                                                                                                               |
| `terraform.tfvars.example`            | Example variable assignment values for staging and production deployments.                                                                                                    |
| `tests/monitoring.tftest.hcl`         | Unit test suite validating Terraform metric threshold formulas and alarm resource bindings.                                                                                   |
| `README.md`                           | Deployment guide covering Terraform initialization, plan verification, and state storage.                                                                                     |

---

## 7. Performance & Benchmarking (`performance/`)

Load simulation suite ensuring the application satisfies throughput and latency contracts.

| File / Folder           | Purpose                                                                                                                       |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `run.sh`                | Main execution runner executing scenarios against local or remote environments.                                               |
| `verify.sh`             | Quality gate script evaluating benchmark results against strict SLA thresholds (latency p95 < 200ms, 0% dropped connections). |
| `catalog.js`            | Primary load scenario simulating concurrent catalog browsing, category filtering, and product detail queries.                 |
| `toolchain.env`         | Environment configurations for benchmark run concurrency, durations, and output formats.                                      |
| `config/profiles.js`    | Defines traffic load profiles (smoke, stress, sustained throughput).                                                          |
| `config/environment.js` | Configures target hostnames, ports, and authorization headers.                                                                |
| `lib/contracts.js`      | Performance assertion contracts defining acceptable error rates and response time envelopes.                                  |
| `lib/dataset.js`        | Generates realistic synthetic traffic distributions across product IDs and categories.                                        |
| `lib/requests.js`       | Optimized HTTP driver with keep-alive connection pooling.                                                                     |
| `lib/summary.js`        | Aggregates latency histograms and formats terminal markdown performance summaries.                                            |

---

## 8. Operations Documentation (`docs/`)

| File                        | Purpose                                                                                                                                                                                             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/operations/alerts.md` | Operational triage runbook detailing alert severity tiers (P1 to P4), trigger conditions (high error rates, connection pool exhaustion, Redis latency), diagnostic commands, and remediation steps. |

## Design system notes

- Direction: flat, ledger-like storefront. Jost (display and UI) is paired with Newsreader (product titles and long text). Copy is sentence case with no all-caps labels.
- The home hero is one sentence with inline product photos that link to collections. Product cards are borderless gallery-label captions (maker, title, price, status text).
- Palettes are pinned by the brief: Aquatic Essence (light) and Night Sky (dark, `data-theme="dark"`) in `frontend/app/globals.css`. Legacy token names (`brand-*`, `ink-*`, `board`, `surface-card`) are remapped, and Tailwind's `rounded-xl`/`2xl`/`3xl` resolve to 0.5rem.
- Glass and `backdrop-filter` are limited to `.frost` (header, toasts, search dropdown). `prefers-reduced-transparency` and `prefers-contrast: more` fall back to solid surfaces.
- Contrast is enforced for both themes by `frontend/lib/contrast.test.ts`.
- Catalog filters are URL driven (`lib/catalogFilters.ts`); checkout step, address and shipping persist in `sessionStorage` (`hooks/useSessionState.ts`, `lib/checkout.ts`).
- `CartLine` carries `stockQuantity` and `maxOrderQuantity` snapshot hints (backend `cart/dto/CartLine.java`); the server still revalidates every mutation.
- Theme and viewport e2e: `frontend/e2e/themes.spec.ts` (set `E2E_VISUAL=1` and run once with `--update-snapshots` to create screenshot baselines).

## Performance and capacity artifacts

- `docs/architecture/next-phase-engineering-plan.md`: findings, measurements, target architecture and phases.
- `performance/` k6 journeys (browse, suggest, detail, sellers); `performance/db/` executable database checks.
- Migration `V31__catalog_keyword_search_index.sql` adds `products.search_text` (trigger maintained) and a trigram index; `GET /api/v1/products/suggest` serves autocomplete.
- Migrations V32 (count index) and V33 (`v_payment_order_drift` reconciliation view, see `docs/operations/payment-reconciliation.md`).
- `performance/cart.js`: authenticated cart-session k6 suite (test accounts only, never production); select with `MARKETPLACE_LOAD_SUITE=cart` in `performance/run.sh`.
- V34 adds the missing foreign-key and lookup indexes; `performance/db/check_foreign_key_indexes.py` keeps new ones from slipping through. Order, review and support lists now default to newest first.
- Admin: `PaymentDriftPanel` (frontend) and `GET /api/v1/admin/payments/drift` (backend) show the reconciliation view to staff with the orders-read permission.
- V35 adds `payment_disputes`, `payments.refunded_minor`, a unique index on `payments.payment_intent_id` and the `DISPUTE_OPEN` drift type. The webhook records full external refunds and disputes (`payment/service/PaymentRefundRecorder`, `PaymentDisputeRecorder`); see `docs/operations/payment-reconciliation.md`.
- V36 adds `stripe_reconciliation_runs` and `stripe_reconciliation_findings`. `payment/reconciliation/` holds the hourly job that compares Stripe sessions with local payments; its SQL is in `backend/src/main/resources/sql/stripe-reconciliation/`. Enable with `STRIPE_RECONCILIATION_ENABLED=true`.
