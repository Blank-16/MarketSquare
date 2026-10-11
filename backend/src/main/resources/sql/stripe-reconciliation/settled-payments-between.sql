select stripe_session_id, order_id, created_at
from payments
where status in ('CAPTURED', 'REFUNDED')
  and created_at >= :from
  and created_at < :to
