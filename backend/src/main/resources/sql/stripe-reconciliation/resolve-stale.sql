update stripe_reconciliation_findings
set resolved_at = :now
where resolved_at is null
  and last_seen_at < :runStart
  and session_created_at >= :windowStart
  and session_created_at < :windowEnd
