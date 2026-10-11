insert into stripe_reconciliation_findings
    (stripe_session_id, finding_type, order_id, detail, session_created_at, first_seen_at, last_seen_at)
values (:sessionId, :type, cast(:orderId as uuid), :detail, :sessionCreatedAt, :seenAt, :seenAt)
on conflict (stripe_session_id, finding_type) do update
    set detail        = excluded.detail,
        order_id      = excluded.order_id,
        last_seen_at  = excluded.last_seen_at,
        first_seen_at = case
                            when stripe_reconciliation_findings.resolved_at is not null then excluded.first_seen_at
                            else stripe_reconciliation_findings.first_seen_at
            end,
        resolved_at   = null
