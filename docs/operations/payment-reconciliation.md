# Payment and order reconciliation

`v_payment_order_drift` (migration V33) lists orders and payments whose states disagree. It reads local
tables only. It does not compare against Stripe, so it finds drift between the two local records, not
money that Stripe holds and the platform has never heard about.

```sql
select drift_type, count(*), min(since) as oldest
from v_payment_order_drift
group by drift_type;
```

An empty result is the healthy state. Staff with the orders-read permission can see the same information in the
admin workspace under "Payments that need attention", backed by `GET /api/v1/admin/payments/drift`. The view
looks back 120 days; older discrepancies need a manual query. Run it on a schedule (hourly is enough) and alert on
any row older than the thresholds below.

| Drift type                       | Meaning                                                                                                                                | First checks                                                                                                                        | Usual repair                                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `ORDER_RELEASED_WITHOUT_CAPTURE` | Order is confirmed or shipped but there is no captured payment. Goods may be leaving unpaid.                                           | Stripe session status for `payments.stripe_session_id`; webhook delivery log; whether the session used a delayed-settlement method. | Place a fulfilment hold on the order (`fulfillment_hold`) until the payment is confirmed in Stripe. |
| `CAPTURED_ORDER_NOT_PROGRESSED`  | Money was captured more than 15 minutes ago but the order is still pending or was cancelled.                                           | Outbox backlog and dead-letter state for `order.payment.outcome`; saga errors.                                                      | Replay the outcome event; if the order was cancelled, refund through the normal refund path.        |
| `SESSION_NOT_RESOLVED`           | Payment is still `CREATED` more than 26 hours after creation. Checkout sessions expire within 24 hours, so an expiry event was missed. | Stripe session status.                                                                                                              | If expired in Stripe, apply the failure path to release stock; if paid, apply the capture path.     |
| `REFUND_STATE_MISMATCH`          | Payment and order disagree about whether a refund happened.                                                                            | Stripe refunds for the payment intent, including refunds made in the dashboard (the webhook does not listen for `charge.refunded`). | Align the local record with Stripe, then confirm inventory and customer messaging.                  |

The view is a set of heuristics reviewed against the current status model. `CAPTURED_ORDER_NOT_PROGRESSED`
for a cancelled order can be legitimate for a short time if a cancellation refunds asynchronously; the
15-minute grace keeps that quiet. Revisit the thresholds with operations after a few weeks of data.

## Delayed-settlement payment methods

The webhook now treats `checkout.session.completed` with `payment_status = unpaid` as "waiting" and
captures only when the session is paid, either on that event or on `checkout.session.async_payment_succeeded`.
Previously any completed session was captured. Whether delayed methods are enabled for the account is
a Stripe dashboard setting that is not visible from this repository; confirm it before relying on either
behaviour.

## Not covered yet

Disputes (`charge.dispute.created`), refunds made outside the platform, and a scheduled comparison of
Stripe sessions and payment intents against local rows. The last is the next step because it is the only
way to find money Stripe holds that no local record references.
