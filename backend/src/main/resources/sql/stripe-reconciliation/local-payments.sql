select p.stripe_session_id,
       p.id as payment_id,
       p.order_id,
       p.status,
       p.payment_intent_id,
       p.refunded_minor,
       exists(select 1 from payment_disputes d where d.payment_id = p.id) as has_dispute
from payments p
where p.stripe_session_id in (:sessionIds)
