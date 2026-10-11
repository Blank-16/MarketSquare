#!/usr/bin/env python3
"""Runs the shipped Stripe reconciliation SQL (backend/src/main/resources/sql/stripe-reconciliation)
against PostgreSQL: the hourly claim, finding upsert and resolution, and the local lookups.

Spring's named parameters are translated to psycopg's. The only construct that cannot run as is
is `in (:sessionIds)`, which Spring expands from a collection and which becomes `= any(...)` here.
Runs inside a transaction that is rolled back.

Usage: verify_stripe_reconciliation.py DSN
"""
import datetime as dt
import pathlib
import re
import sys

import psycopg

SQL_DIR = (
    pathlib.Path(__file__).resolve().parents[2]
    / "backend/src/main/resources/sql/stripe-reconciliation"
)
UTC = dt.timezone.utc
NOW = dt.datetime(2026, 12, 5, 10, 7, tzinfo=UTC)


def load(name):
    text = (SQL_DIR / f"{name}.sql").read_text()
    text = re.sub(r"in \(:(\w+)\)", r"= any(%(\1)s)", text)
    return re.sub(r"(?<!:):(\w+)", r"%(\1)s", text)


failures = []


def check(label, ok, got=None):
    print(f"{'ok  ' if ok else 'FAIL'} {label}" + ("" if ok else f"  got={got!r}"))
    if not ok:
        failures.append(label)


def finding(conn, session, kind, seen, created, order=None):
    conn.execute(
        load("upsert-finding"),
        dict(sessionId=session, type=kind, orderId=order, detail="d", sessionCreatedAt=created, seenAt=seen),
    )


def state(conn, session, kind):
    return conn.execute(
        "select first_seen_at, last_seen_at, resolved_at from stripe_reconciliation_findings"
        " where stripe_session_id = %s and finding_type = %s",
        (session, kind),
    ).fetchone()


def main(dsn):
    with psycopg.connect(dsn, autocommit=False) as conn:
        hour = NOW.replace(minute=0)
        won = conn.execute(load("start-run"), dict(bucket=hour, startedAt=NOW)).rowcount
        lost = conn.execute(load("start-run"), dict(bucket=hour, startedAt=NOW)).rowcount
        nxt = conn.execute(
            load("start-run"), dict(bucket=hour + dt.timedelta(hours=1), startedAt=NOW)
        ).rowcount
        check("first claim of an hour wins, second loses, next hour wins", (won, lost, nxt) == (1, 0, 1), (won, lost, nxt))

        check("no successful run yet", conn.execute(load("last-success")).fetchone()[0] is None)
        conn.execute(
            load("finish-run"),
            dict(bucket=hour, finishedAt=NOW, status="OK", sessionsChecked=10, findings=1, error=None),
        )
        check("last success is the finished run", conn.execute(load("last-success")).fetchone()[0] == NOW)

        window_start = NOW - dt.timedelta(hours=48)
        window_end = NOW - dt.timedelta(minutes=15)
        inside = NOW - dt.timedelta(hours=5)
        outside = window_start - dt.timedelta(hours=2)
        first = NOW - dt.timedelta(hours=2)

        finding(conn, "cs_open", "STRIPE_PAID_UNKNOWN_LOCALLY", first, inside)
        finding(conn, "cs_gone", "REFUND_AMOUNT_MISMATCH", first, inside)
        finding(conn, "cs_old", "REFUND_AMOUNT_MISMATCH", first, outside)
        later = NOW
        finding(conn, "cs_open", "STRIPE_PAID_UNKNOWN_LOCALLY", later, inside)
        opened = state(conn, "cs_open", "STRIPE_PAID_UNKNOWN_LOCALLY")
        check("a repeat sighting keeps first_seen and moves last_seen", opened[0] == first and opened[1] == later, opened)

        resolved = conn.execute(
            load("resolve-stale"),
            dict(now=later, runStart=later, windowStart=window_start, windowEnd=window_end),
        ).rowcount
        check("one finding resolved: unseen this run and inside the window", resolved == 1, resolved)
        check("the finding seen this run stays open", state(conn, "cs_open", "STRIPE_PAID_UNKNOWN_LOCALLY")[2] is None)
        check("the unseen finding is resolved", state(conn, "cs_gone", "REFUND_AMOUNT_MISMATCH")[2] == later)
        check("a finding older than the window is left alone", state(conn, "cs_old", "REFUND_AMOUNT_MISMATCH")[2] is None)

        reappeared = NOW + dt.timedelta(hours=1)
        finding(conn, "cs_gone", "REFUND_AMOUNT_MISMATCH", reappeared, inside)
        again = state(conn, "cs_gone", "REFUND_AMOUNT_MISMATCH")
        check("a resolved finding that returns reopens with a new first_seen", again == (reappeared, reappeared, None), again)

        finding(conn, "cs_nullorder", "PAYMENT_INTENT_MISMATCH", NOW, inside, order=None)
        check("a finding without an order id is accepted", state(conn, "cs_nullorder", "PAYMENT_INTENT_MISMATCH") is not None)

        confirmed = conn.execute(
            load("confirmed-open-count"), dict(confirmedBefore=NOW - dt.timedelta(minutes=30))
        ).fetchone()[0]
        # open: cs_open (first seen 2h ago), cs_old (2h ago); cs_gone reopened later; cs_nullorder just now
        check("only open findings older than the confirmation delay count", confirmed == 2, confirmed)

        buyer = conn.execute(
            "insert into users (id, email, password_hash, role)"
            " values (gen_random_uuid(), 'stripe-recon@example.test', 'x', 'BUYER') returning id"
        ).fetchone()[0]

        def payment(session, status, created, refunded=None, intent=None, dispute=False):
            order = conn.execute(
                "insert into orders (id, buyer_id, status, total) values (gen_random_uuid(), %s, 'CONFIRMED', 10) returning id",
                (buyer,),
            ).fetchone()[0]
            pid = conn.execute(
                "insert into payments (id, order_id, stripe_session_id, status, amount, created_at,"
                " payment_intent_id, refunded_minor) values (gen_random_uuid(), %s, %s, %s, 10, %s, %s, %s)"
                " returning id",
                (order, session, status, created, intent, refunded),
            ).fetchone()[0]
            if dispute:
                conn.execute(
                    "insert into payment_disputes (payment_id, stripe_dispute_id, status, amount_minor, currency)"
                    " values (%s, %s, 'needs_response', 1000, 'USD')",
                    (pid, f"dp_{session}"),
                )
            return order

        payment("cs_a", "CAPTURED", inside, refunded=1500, intent="pi_a", dispute=True)
        payment("cs_b", "REFUNDED", inside)
        payment("cs_c", "CREATED", inside)
        payment("cs_d", "FAILED", inside)
        payment("cs_e", "CAPTURED", outside)

        rows = {
            r[0]: r
            for r in conn.execute(load("local-payments"), dict(sessionIds=["cs_a", "cs_b", "cs_zzz"])).fetchall()
        }
        check("lookup returns only the requested sessions that exist", set(rows) == {"cs_a", "cs_b"}, set(rows))
        a, b = rows["cs_a"], rows["cs_b"]
        check("lookup carries status, intent, refund total and dispute flag",
              (a[3], a[4], a[5], a[6]) == ("CAPTURED", "pi_a", 1500, True), a)
        check("a payment with no refund total and no dispute reads as null and false",
              (b[3], b[4], b[5], b[6]) == ("REFUNDED", None, None, False), b)

        settled = conn.execute(
            load("settled-payments-between"), dict(**{"from": window_start}, to=window_end)
        ).fetchall()
        check("only captured and refunded payments inside the window are listed",
              {r[0] for r in settled} == {"cs_a", "cs_b"}, {r[0] for r in settled})

        conn.rollback()

    if failures:
        print(f"{len(failures)} check(s) failed")
        sys.exit(1)
    print("all stripe reconciliation SQL checks passed")


if __name__ == "__main__":
    main(sys.argv[1])
