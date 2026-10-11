# Payment and order reconciliation

`v_payment_order_drift` (migration V33, extended by V35) lists orders and payments whose states disagree. It reads local
tables only. It does not compare against Stripe, so it finds drift between the two local records, not
money that Stripe holds and the platform has never heard about.

```sql
select drift_type, count(*), min(since) as oldest
from v_payment_order_drift
group by drift_type;
```

An empty result is the healthy state. Staff with the orders-read permission can see the same information in the
admin workspace under "Payments that need attention", backed by `GET /api/v1/admin/payments/drift`. The view
looks back 120 days, except `DISPUTE_OPEN`, which has a response deadline and is listed at any age. Older
discrepancies need a manual query. Run it on a schedule (hourly is enough) and alert on
any row older than the thresholds below.

| Drift type                       | Meaning                                                                                                                                                                                                                                              | First checks                                                                                                                        | Usual repair                                                                                                                                                                                                                        |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ORDER_RELEASED_WITHOUT_CAPTURE` | Order is confirmed or shipped but there is no captured payment. Goods may be leaving unpaid.                                                                                                                                                         | Stripe session status for `payments.stripe_session_id`; webhook delivery log; whether the session used a delayed-settlement method. | Place a fulfilment hold on the order (`fulfillment_hold`) until the payment is confirmed in Stripe.                                                                                                                                 |
| `CAPTURED_ORDER_NOT_PROGRESSED`  | Money was captured more than 15 minutes ago but the order is still pending or was cancelled.                                                                                                                                                         | Outbox backlog and dead-letter state for `order.payment.outcome`; saga errors.                                                      | Replay the outcome event; if the order was cancelled, refund through the normal refund path.                                                                                                                                        |
| `SESSION_NOT_RESOLVED`           | Payment is still `CREATED` more than 26 hours after creation. Checkout sessions expire within 24 hours, so an expiry event was missed.                                                                                                               | Stripe session status.                                                                                                              | If expired in Stripe, apply the failure path to release stock; if paid, apply the capture path.                                                                                                                                     |
| `REFUND_STATE_MISMATCH`          | Payment and order disagree about whether a refund happened. Since V35 the webhook records a full refund made in the Stripe dashboard on the payment only, so a live order next to a `REFUNDED` payment is the expected result of an external refund. | Stripe refunds for the payment intent; whether the goods have shipped.                                                              | Not shipped: cancel the order through the normal cancel path (the payment is already refunded, so no second refund is attempted). Shipped: decide with support whether the refund stands. Confirm inventory and customer messaging. |
| `DISPUTE_OPEN`                   | A card dispute is open against a captured payment (`charge.dispute.created`) and has not closed.                                                                                                                                                     | `payment_disputes.evidence_due_by` for the deadline; the dispute in the Stripe dashboard.                                           | Submit evidence in Stripe before the deadline. Hold fulfilment if the order has not shipped. The row leaves the view when `charge.dispute.closed` arrives.                                                                          |

The view is a set of heuristics reviewed against the current status model. `CAPTURED_ORDER_NOT_PROGRESSED`
for a cancelled order can be legitimate for a short time if a cancellation refunds asynchronously; the
15-minute grace keeps that quiet. Revisit the thresholds with operations after a few weeks of data.

## Delayed-settlement payment methods

The webhook now treats `checkout.session.completed` with `payment_status = unpaid` as "waiting" and
captures only when the session is paid, either on that event or on `checkout.session.async_payment_succeeded`.
Previously any completed session was captured. Whether delayed methods are enabled for the account is
a Stripe dashboard setting that is not visible from this repository; confirm it before relying on either
behaviour.

## Webhook events and redelivery

The endpoint must be subscribed to these events in the Stripe dashboard (not visible from this repository):
`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`,
`checkout.session.expired`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`. Stripe sends only
subscribed events, so the last three do nothing until they are added.

Refunds and disputes are matched to a payment by payment intent, which is stored when the capture is recorded.
Responses:

- Capture, refund and dispute events with no matching local payment, or that cannot be decoded, return 503 so Stripe
  delivers them again. Money has moved in each case and a dropped event would be invisible. Stripe's delivery log
  then shows the failure, which is the signal to investigate (an SDK and endpoint API version mismatch, or a payment
  that was never saved). The assumption is that the Stripe account serves only this platform; charges from other
  products on the same account would be retried until Stripe gives up.
- Failure and expiry events with no local payment return 200 and log an error. There is nothing local to undo.
- Sessions without an `orderId` in their metadata, and charges or disputes without a payment intent, return 200.

Refund handling: `payments.refunded_minor` holds the total Stripe reports and never decreases. Only a full refund
(`charge.refunded` with `refunded = true`) moves a captured payment to `REFUNDED`. A partial refund records the amount
and changes nothing else; it does not appear in the view. A refund the platform issued itself also arrives as
`charge.refunded` and is a no-op apart from recording the amount.

Dispute handling: one `payment_disputes` row per Stripe dispute, open until `charge.dispute.closed`. The webhook does
not change the order or hold fulfilment, because a hold is tied to a fraud review row and cannot be released without
one. Lost disputes stay in the table:

```sql
select d.stripe_dispute_id, d.status, d.amount_minor, d.currency, p.order_id, d.closed_at
from payment_disputes d join payments p on p.id = d.payment_id
where d.status = 'lost' order by d.closed_at desc;
```

## Stripe-side comparison (V36)

The webhook path only sees events Stripe managed to deliver. This hourly job lists recent Stripe checkout sessions
(with payment intent and latest charge, one request per 100 sessions) and compares them with `payments`. It is off by
default.

Enable it with `STRIPE_RECONCILIATION_ENABLED=true` on the backend, using the key for the Stripe mode whose data you want
checked. `STRIPE_RECONCILIATION_LOOKBACK_HOURS` (default 48) sets how far back it looks. It skips sessions younger than
15 minutes. Every instance schedules it at minute 7 of each hour; the row inserted into `stripe_reconciliation_runs`
for that hour is the claim, so one instance runs it.

| Finding                          | Meaning                                                                                      | Usual cause                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `STRIPE_PAID_UNKNOWN_LOCALLY`    | Stripe took payment for a session carrying one of our order ids and no local payment exists. | Payment row never saved after session creation. Refund at Stripe or recreate the payment by hand. |
| `STRIPE_PAID_LOCAL_NOT_CAPTURED` | Stripe took payment; local payment is `CREATED` or `FAILED`.                                 | Webhook missed, or an early failure event won a race. Replay the event from the Stripe dashboard. |
| `LOCAL_CAPTURED_STRIPE_NOT_PAID` | Local payment is captured or refunded; Stripe session is unpaid.                             | Test and live data mixed, or a manual database edit.                                              |
| `PAYMENT_INTENT_MISMATCH`        | Different payment intent ids.                                                                | Investigate before changing anything.                                                             |
| `STRIPE_REFUNDED_LOCAL_CAPTURED` | Charge fully refunded at Stripe; local payment still `CAPTURED`.                             | `charge.refunded` not delivered or not subscribed.                                                |
| `REFUND_AMOUNT_MISMATCH`         | Stripe's refunded total differs from `payments.refunded_minor`.                              | Same as above, or a refund made before V35 (the amount was never recorded).                       |
| `DISPUTE_NOT_RECORDED`           | Charge is disputed at Stripe; no row in `payment_disputes`.                                  | Dispute events not subscribed. Evidence deadlines are running.                                    |
| `LOCAL_PAYMENT_NOT_AT_STRIPE`    | Captured or refunded local payment whose session Stripe did not return.                      | Wrong Stripe key for this environment. Expect many at once.                                       |

A finding is recorded the first time it is seen, refreshed by each run that still sees it and resolved by the first run
that does not. Only findings older than 30 minutes count toward the metric, so a webhook still in flight does not alert.
A run that finds more than 500 differences records the first 500, logs an error and resolves nothing.

```sql
select finding_type, stripe_session_id, order_id, detail, first_seen_at, last_seen_at
from stripe_reconciliation_findings
where resolved_at is null
order by first_seen_at;

select bucket, status, sessions_checked, findings, error
from stripe_reconciliation_runs order by bucket desc limit 24;
```

Findings for sessions older than the lookback are no longer checked and are not resolved automatically. After fixing
one by hand, close it with `update stripe_reconciliation_findings set resolved_at = now() where id = ...`.

Metrics, read from the database on every scrape so all instances agree:
`marketplace_stripe_reconciliation_confirmed_findings` (alert above 0) and
`marketplace_stripe_reconciliation_seconds_since_success` (alert above 7200; -1 means no run has finished). No alarm is
defined in Terraform for either.

Logs to read: `stripe reconciliation checked N sessions and recorded M differences` on each run, `stripe reconciliation
failed` with a stack trace on errors, and a warning when the finding cap is hit.

## Not covered yet

Seller payout adjustments for refunds and lost disputes are not modelled. Stripe payouts and balance transactions are
not compared. The admin panel does not show Stripe findings; use the queries above.
