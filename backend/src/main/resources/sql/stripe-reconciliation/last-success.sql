select max(finished_at)
from stripe_reconciliation_runs
where status = 'OK'
