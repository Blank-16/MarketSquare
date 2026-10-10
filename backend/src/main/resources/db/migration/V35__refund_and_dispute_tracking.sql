-- Webhook lookups for refund and dispute events arrive with a payment intent id and no session id.
-- One checkout session yields one payment intent, so the index is unique; it is partial because
-- payments stay without an intent until captured.
create unique index uk_payments_payment_intent on payments (payment_intent_id)
    where payment_intent_id is not null;

-- Cumulative amount refunded at Stripe, in the charge currency's minor unit. Written from
-- charge.refunded events and never lowered. Partial refunds change nothing else on the payment.
alter table payments add column refunded_minor bigint;

create table payment_disputes
(
    id                uuid primary key default uuid_generate_v4(),
    payment_id        uuid         not null references payments (id),
    stripe_dispute_id varchar(255) not null,
    status            varchar(64)  not null,
    reason            varchar(64),
    amount_minor      bigint       not null,
    currency          varchar(3)   not null,
    evidence_due_by   timestamptz,
    opened_at         timestamptz  not null default now(),
    closed_at         timestamptz,
    version           bigint       not null default 0
);
create unique index uk_payment_disputes_stripe on payment_disputes (stripe_dispute_id);
create index idx_payment_disputes_payment on payment_disputes (payment_id);
create index idx_payment_disputes_open on payment_disputes (opened_at) where closed_at is null;

-- Adds DISPUTE_OPEN to the reconciliation view. An open dispute has a response deadline, so it is
-- listed regardless of the 120-day order window; the partial index above keeps that cheap.
create or replace view v_payment_order_drift as
select o.id                as order_id,
       p.id                as payment_id,
       'ORDER_RELEASED_WITHOUT_CAPTURE' as drift_type,
       o.status            as order_status,
       p.status            as payment_status,
       o.updated_at        as since
from orders o
         left join payments p on p.order_id = o.id
where o.status in ('CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED')
  and (p.id is null or p.status not in ('CAPTURED', 'REFUNDED'))
  and o.created_at > now() - interval '120 days'
union all
select o.id, p.id, 'CAPTURED_ORDER_NOT_PROGRESSED', o.status, p.status, p.created_at
from payments p
         join orders o on o.id = p.order_id
where p.status = 'CAPTURED'
  and o.status in ('PENDING', 'CANCELLED')
  and p.created_at < now() - interval '15 minutes'
  and o.created_at > now() - interval '120 days'
union all
select o.id, p.id, 'SESSION_NOT_RESOLVED', o.status, p.status, p.created_at
from payments p
         join orders o on o.id = p.order_id
where p.status = 'CREATED'
  and o.status = 'PENDING'
  and p.created_at < now() - interval '26 hours'
  and o.created_at > now() - interval '120 days'
union all
select o.id, p.id, 'REFUND_STATE_MISMATCH', o.status, p.status, o.updated_at
from orders o
         join payments p on p.order_id = o.id
where o.created_at > now() - interval '120 days'
  and ((p.status = 'REFUNDED' and o.status not in ('REFUNDED', 'RETURNED', 'CANCELLED'))
    or (o.status = 'REFUNDED' and p.status <> 'REFUNDED'))
union all
select o.id, p.id, 'DISPUTE_OPEN', o.status, p.status, d.opened_at
from payment_disputes d
         join payments p on p.id = d.payment_id
         join orders o on o.id = p.order_id
where d.closed_at is null;
