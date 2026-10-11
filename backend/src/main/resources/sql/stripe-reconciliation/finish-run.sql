update stripe_reconciliation_runs
set finished_at      = :finishedAt,
    status           = :status,
    sessions_checked = :sessionsChecked,
    findings         = :findings,
    error            = :error
where bucket = :bucket
