insert into stripe_reconciliation_runs (bucket, started_at)
values (:bucket, :startedAt)
on conflict (bucket) do nothing
