# Production service objectives and alert response

This runbook covers the production signals created by `infra/terraform`. The primary responder owns
coordination until explicitly handing over incident command. Organization-specific escalation,
status-page, and customer-communication contacts must be added to the hosted copy referenced by
`alert_routing.runbook_url` before deployment.

## Service objectives

The initial objectives are measured at the Application Load Balancer. They are deliberately limited
to signals the deployed stack produces and must be recalibrated with production-like load tests and
observed traffic.

| Indicator             | Objective                    | Measurement                                                           |
| --------------------- | ---------------------------- | --------------------------------------------------------------------- |
| Backend availability  | 99.9% over a rolling 28 days | Forwarded requests that do not produce a backend target 5xx response  |
| Frontend availability | 99.9% over a rolling 28 days | Forwarded requests that do not produce a frontend target 5xx response |
| Backend latency       | p95 at or below 750 ms       | ALB `TargetResponseTime` for the backend target group                 |
| Frontend latency      | p95 at or below 1 second     | ALB `TargetResponseTime` for the frontend target group                |

A 99.9% availability objective permits about 40 minutes and 19 seconds of error budget in 28 days.
Client 4xx responses are excluded because they do not indicate service failure. The current ALB
signals cannot distinguish browse, cart, login, and checkout journeys, so no route-specific objective
is claimed yet; those objectives require tagged application metrics and production traffic data.

## Severity and ownership

| Severity | Meaning                                                                           | Response target                                                                |
| -------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| P1       | Active customer impact, loss of a serving path, or imminent data-plane exhaustion | Acknowledge within 5 minutes and establish a mitigation plan within 30 minutes |
| P2       | Sustained degradation or capacity pressure with redundancy still available        | Acknowledge within 30 minutes and establish a remediation owner within 4 hours |

Response targets guide operations; they are not availability guarantees. Page only an actively
staffed destination. Treat an unowned or unconfirmed notification route as a deployment blocker.

## Activation and routing validation

1. Set at least one `notification_emails` entry or supported `additional_alarm_action_arns` entry in
   `alert_routing`, and publish this runbook at its final HTTPS `runbook_url`.
2. Run `terraform test`, review the production plan, and apply it through the approved deployment
   workflow.
3. Confirm every SNS email subscription from the recipient mailbox. AWS does not deliver topic
   messages to an email endpoint until that confirmation is complete.
4. Connect incident-management tooling through an additional CloudWatch alarm action ARN or a
   separately managed subscription to the `operations_alarm_topic_arn` output.
5. Publish a test message to that topic and verify every intended destination receives it. Perform a
   real alarm-transition exercise in a non-production environment before relying on the route.
6. Open the `operations_dashboard_name` output in CloudWatch and verify that service and data-plane
   widgets populate after traffic begins.

CloudWatch invokes actions only when an alarm changes state. A successful Terraform apply does not
prove that recipients acknowledged subscriptions or that downstream paging policies are staffed.

## First response

1. Acknowledge the alert, assign an incident commander for P1, and record the alarm name, start time,
   environment, and current customer impact.
2. Open the MarketSquare operations dashboard and compare the affected signal with deployments,
   ECS events, application logs, and dependency metrics over the same interval.
3. Prefer the smallest reversible mitigation: stop a rollout, restore the last known-good task
   definition, or add bounded capacity. Preserve logs and correlation identifiers.
4. Verify checkout, payment-webhook, inventory, and outbox behavior before declaring recovery. Do not
   replay payments, refunds, or messages in bulk without proving their idempotency boundary.
5. Keep ownership until the alarm is healthy and the customer journey remains stable for at least one
   complete slow-alert window.

## Service error rate

Target 5xx alarms run per service. The P1 fast window fires above 5% for two of five one-minute
periods; the P2 sustained window fires above 1% for three of six five-minute periods. A separate P1
alarm fires when ALB-generated 5xx responses exceed 1% for two of five one-minute periods.

- Separate `HTTPCode_Target_5XX_Count` from `HTTPCode_ELB_5XX_Count`. Target errors originate in the
  application; ALB errors indicate routing, connection, or target-response failures.
- Correlate the start with ECS deployments, target health, exception logs, database connections,
  cache failures, broker failures, and Stripe latency. Use request correlation IDs to inspect a
  representative failure without exposing secrets or payment data.
- If a new task definition caused the regression, stop promotion and use the ECS deployment rollback
  path. If only one task or Availability Zone is unhealthy, replace that capacity before changing
  application behavior.
- Validate signed payment webhooks and the fraud refund-retry queue after mitigation. Never convert a
  provider timeout into an assumed payment failure or success.

## Service latency

The backend P1 threshold is p95 above 750 ms; the frontend P2 threshold is p95 above 1 second. Both
require three of five one-minute periods and ignore low-sample percentile evaluation.

- Compare latency with request volume, ECS CPU and memory, RDS CPU, Valkey capacity, RabbitMQ backlog,
  and external-provider timing.
- Identify whether latency is broad or isolated to a route by using structured application logs and
  metrics. The ALB percentile alone cannot identify the slow operation.
- Roll back a correlated release or add bounded ECS capacity when saturation is demonstrated. Do not
  increase client, database, or provider timeouts as the first mitigation; that can amplify queueing.
- Exercise browse and checkout after recovery and verify that the error rate did not rise while
  latency fell.

## Target health

A P1 alarm fires when any frontend or backend target is unhealthy for two consecutive minutes.
Missing target-health data is treated as a failure because a silent serving group is not healthy.

- Inspect the target health reason and ECS service events. The frontend check is `/`; the backend
  check is `/actuator/health`.
- Check task startup, container logs, image digest, port mappings, security groups, and dependency
  reachability. Compare healthy task count across both Availability Zones.
- Let the deployment circuit breaker replace a failed rollout. For an isolated task failure, replace
  the task and confirm the target enters service before closing the incident.

## ECS saturation

P2 alarms fire when average service CPU or memory exceeds 85% for three of five one-minute periods.

- Compare desired, pending, and running task counts with autoscaling activity and target latency.
- Check whether a hot route, memory leak, constrained downstream pool, or insufficient regional quota
  prevents scaling from restoring headroom.
- Scale within reviewed limits for immediate relief, then fix the workload or capacity model. Recheck
  JVM heap, database-pool, and RDS Proxy limits before raising task counts substantially.

## PostgreSQL

RDS CPU above 80% for three of five minutes is P2. Free storage below 20 GiB for two of three minutes
is P1; the instance is configured to autoscale from 100 GiB up to 1 TiB.

- Use Performance Insights to identify waits, expensive statements, connection pressure, or a
  maintenance event. Compare application pool demand with RDS Proxy capacity.
- Stop abusive queries or roll back the responsible release before resizing. Do not terminate unknown
  sessions or fail over the database without identifying transaction and customer impact.
- For storage pressure, identify table, index, temporary-file, or log growth. Increase the reviewed
  storage ceiling before it is exhausted; never delete order, payment, audit, or outbox data as an
  emergency shortcut.

## Valkey

Primary engine CPU above 80% for three of five minutes is P2. Memory counted for eviction above 80%
for three of five minutes is P1 because carts, rate limits, and inventory admission state share the
cluster.

- Inspect the affected shard, command latency, connections, evictions, and hot keys. Confirm whether
  traffic or a release changed key volume or expiry behavior.
- Scale or rebalance through a reviewed ElastiCache change when pressure is sustained. Preserve
  PostgreSQL as the inventory source of truth.
- Do not flush the cluster during response. After recovery, verify cart operations, rate limiting, and
  SKU reservation reconciliation.

## RabbitMQ

Broker CPU above 80% for three of five minutes is P2. Memory above 80% for three of five minutes is
P1. More than 1,000 ready messages for three consecutive five-minute periods is P2.

- Inspect broker health, connections, channels, consumer count, publish confirms, queue depth, and the
  backend outbox retry/dead-letter logs.
- Restore consumers or broker connectivity before increasing publisher throughput. The PostgreSQL
  outbox remains the durable source for unpublished domain events.
- Do not purge queues as a capacity response. Confirm consumer idempotency and event ownership before
  replaying or requeuing messages.

## Recovery and follow-up

Close the incident only after the alarm returns to healthy, the affected customer journey succeeds,
and delayed payment, refund, inventory, and outbox work is reconciled. Record the timeline, impact,
root cause, mitigation, evidence links, and follow-up owner. Review every P1 within three business
days. If the 28-day availability budget is exhausted, pause risk-increasing releases until owners
agree on corrective work or explicitly accept the risk.
