-- Read-only reconciliation view. Each row is an order or payment whose states disagree in a way that
-- needs a person or a repair job: money taken without a progressed order, goods released without
-- captured funds, sessions that should have expired, or refund state that differs between tables.
-- It compares local tables only; comparing against Stripe itself needs the API and belongs in a job.
-- Only orders created in the last 120 days are inspected so the view stays cheap as history grows;
-- older discrepancies need a manual query.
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
    or (o.status = 'REFUNDED' and p.status <> 'REFUNDED'));
