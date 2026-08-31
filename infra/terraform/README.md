# AWS deployment

This Terraform root deploys the MarketSquare production topology. It creates billable, deletion-protected, Multi-AZ resources. Review the plan and expected regional cost before applying it.

## Prerequisites

- Terraform 1.15.8
- AWS credentials for the target account
- An ACM certificate in the selected region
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

Create a DNS alias from the storefront hostname to `load_balancer_dns_name`. Configure Stripe to deliver signed events to `https://YOUR_HOST/api/v1/payments/webhook`.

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
