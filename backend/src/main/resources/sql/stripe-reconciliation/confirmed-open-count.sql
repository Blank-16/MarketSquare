select count(*)
from stripe_reconciliation_findings
where resolved_at is null
  and first_seen_at < :confirmedBefore
