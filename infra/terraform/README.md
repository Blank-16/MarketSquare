# AWS deployment

This Terraform root deploys the MarketSquare production topology. It creates billable, deletion-protected, Multi-AZ resources. Review the plan and expected regional cost before applying it.

## Prerequisites

- Terraform 1.15.8
- AWS credentials for the target account
- An ACM certificate in the selected region for the load balancer (`certificate_arn`)
- An ACM certificate in us-east-1 for CloudFront (`edge_certificate_arn`). Both must cover the storefront hostname
- Immutable frontend and backend image URIs, preferably ECR digest references
- Stripe secret and webhook-signing keys
- A generated 256-bit key used to encrypt staff TOTP seeds
- At least one staffed alarm destination and an HTTPS copy of the operations runbook
- An existing S3 state bucket with versioning enabled

The state bucket is a bootstrap resource and is not created by this root. Secrets and generated passwords are present in Terraform state, so restrict state access and use an encrypted bucket.

## Initialize

```bash
terraform init \
  -backend-config="bucket=YOUR_STATE_BUCKET" \
  -backend-config="key=marketsquare/production.tfstate" \
  -backend-config="region=us-east-1"
```

Copy the reviewed non-secret inputs:

```bash
cp terraform.tfvars.example terraform.tfvars
```

Provide secrets through the environment rather than committing them:

```bash
export TF_VAR_stripe_secret_key='sk_test_value'
export TF_VAR_stripe_webhook_secret='whsec_value'
```

## Validate and deploy

```bash
terraform fmt -check
terraform validate
terraform test
terraform plan -out=production.tfplan
terraform apply production.tfplan
```

Create a DNS alias from the storefront hostname to `cloudfront_domain_name`. Do not point DNS at the load balancer: its security group admits only CloudFront origin-facing addresses and its listener rejects requests without the origin secret. Configure Stripe to deliver signed events to `https://YOUR_HOST/api/v1/payments/webhook`.

## Request path and capacity model

```text
client -> CloudFront + edge WAF -> ALB (origin secret required) -> ECS Fargate -> RDS Proxy / Valkey / Amazon MQ
```

- CloudFront caches `/_next/static/*` and `/images/*` for the long term, HTML for at most 60 seconds, and anonymous `GET /api/v1/products*` and `/api/v1/categories*` for the TTL the backend sets in `Cache-Control` (30 seconds by default, never above 300). Authenticated and error responses are `no-store`, and `Authorization` is part of the cache key.
- The edge WAF rate-limits per real client IP. The regional WAF keeps managed rules only, because the load balancer sees CloudFront addresses.
- The backend reads `CloudFront-Viewer-Address` for its Redis rate limits. This is safe only because the origin is unreachable without CloudFront.
- ECS services scale on CPU and on ALB requests per target. Terraform ignores `desired_count` after creation so applies do not undo scaling. Keep `backend_max_capacity * backend_db_pool_size` below the RDS Proxy connection limit (90% of the instance `max_connections`).
- VPC endpoints carry ECR, CloudWatch Logs, Secrets Manager and S3 traffic so a scale-out does not saturate the NAT gateways.
- Frontend throughput was measured on one shared vCPU (load generator on the same core, standalone production build, autocannon, 50 connections): the home page, `/help`, and cached product pages each sustained about 700 to 770 requests per second, images about 1,500, and static JS and CSS about 2,400. Before the home page and the product and storefront pages were made static or ISR, the home page saturated near 65 requests per second per vCPU. `frontend_requests_per_target` (24,000 per minute, 400 per second) sits at roughly half the measured ceiling.
- The backend could not be built in that environment, so its capacity is unmeasured. Run the k6 suite in `performance/` against staging and set `backend_requests_per_target` from the saturation point before launch.
- Backend protections, all per instance and configurable through task environment variables:
  - `LOAD_SHEDDING_MAX_IN_FLIGHT` (default 1000) caps concurrent requests. Excess requests get an immediate 503 with `Retry-After: 1` instead of queueing behind the database pool. Health probes and Stripe webhooks are exempt. Watch `marketplace_http_shed_total` and `marketplace_http_in_flight`.
  - Anonymous catalog reads (search, popular, category list, public product pages) are cached in process for 10 to 60 seconds with one database load per key, so a cold CDN edge cannot fan out into duplicate queries. Hit rates are exported as `cache_gets_total{cache="catalog.*"}`. Writes evict on the instance that handled them; other instances converge within the TTL, and checkout always reads authoritative stock.
  - The outbox relay confirms a whole batch (`OUTBOX_BATCH_SIZE`, default 200) per broker round trip. Consumers run 4 to 16 threads per queue (`RABBIT_LISTENER_CONCURRENCY`, `RABBIT_LISTENER_MAX_CONCURRENCY`).
  - Seller order counters are updated atomically in SQL, so a busy seller no longer causes optimistic-lock retries on every confirmation.
- Treat the capacity defaults as a starting point. The empirical gate in `BLUEPRINT.md` still applies.

## Operational notes

- The default topology uses multiple Fargate tasks, two NAT gateways, Multi-AZ RDS, RDS Proxy, six Valkey nodes, and a clustered Amazon MQ broker. It is intended for production resilience, not low-cost demos.
- RDS and the ALB have deletion protection. RDS destruction also requires a final snapshot.
- Application secrets use a 30-day Secrets Manager recovery window.
- Containers use read-only roots with task-local writable mounts only for `/tmp` and the Next.js cache.
- ElastiCache and Amazon MQ are private and accept traffic only from application security groups.
- Terraform enables a deployment circuit breaker, but promotion between environments should still require health and application smoke checks.
- CloudWatch service and data-plane alarms route to an encrypted SNS topic and any additional action ARNs in `alert_routing`. Email recipients must confirm their SNS subscriptions before they receive notifications.
- The operations dashboard and every alarm link to the configured runbook. Validate routing and response ownership by following [the alert activation procedure](../../docs/operations/alerts.md) before launch.
- Add organization-standard DNS, CloudTrail, GuardDuty, Security Hub, centralized log retention, budgets, and backup policies around this application root.
