#!/usr/bin/env python3
"""Checks v_payment_order_drift (V33, extended in V35) against synthetic order and payment states.

Healthy lifecycle states must produce no rows; each drift type must be reported exactly once for its
own order. Runs inside a transaction that is rolled back.

Usage: verify_reconciliation.py DSN
"""
import pathlib
import re
import sys

import psycopg

SERVICE = (
    pathlib.Path(__file__).resolve().parents[2]
    / "backend/src/main/java/com/marketplace/payment/service/PaymentDriftService.java"
)


def java_sql(constant):
    """Reads a concatenated string constant from the service so the check runs the shipped SQL."""
    source = SERVICE.read_text()
    block = re.search(constant + r"\s*=\s*(.*?);", source, re.S).group(1)
    return "".join(re.findall(r'"((?:[^"\\\\]|\\\\.)*)"', block)).replace(":limit", "%(limit)s")

OLD = "now() - interval '3 hours'"
VERY_OLD = "now() - interval '30 hours'"

# name: (order status, payment status or None, payment age expression, expected drift type or None)
CASES = {
    "pending, session open":          ("PENDING", "CREATED", "now()", None),
    "paid and confirmed":             ("CONFIRMED", "CAPTURED", OLD, None),
    "shipped":                        ("SHIPPED", "CAPTURED", OLD, None),
    "cancelled before payment":       ("CANCELLED", "FAILED", OLD, None),
    "cancelled and refunded":         ("CANCELLED", "REFUNDED", OLD, None),
    "refunded":                       ("REFUNDED", "REFUNDED", OLD, None),
    "returned and refunded":          ("RETURNED", "REFUNDED", OLD, None),
    "just captured, saga in flight":  ("PENDING", "CAPTURED", "now()", None),
    "released without payment row":   ("PROCESSING", None, OLD, "ORDER_RELEASED_WITHOUT_CAPTURE"),
    "released with unpaid payment":   ("CONFIRMED", "CREATED", OLD, "ORDER_RELEASED_WITHOUT_CAPTURE"),
    "released after failed payment":  ("SHIPPED", "FAILED", OLD, "ORDER_RELEASED_WITHOUT_CAPTURE"),
    "captured but order pending":     ("PENDING", "CAPTURED", OLD, "CAPTURED_ORDER_NOT_PROGRESSED"),
    "captured but order cancelled":   ("CANCELLED", "CAPTURED", OLD, "CAPTURED_ORDER_NOT_PROGRESSED"),
    "session never resolved":         ("PENDING", "CREATED", VERY_OLD, "SESSION_NOT_RESOLVED"),
    "refunded payment, live order":   ("DELIVERED", "REFUNDED", OLD, "REFUND_STATE_MISMATCH"),
    "refunded order, captured pay":   ("REFUNDED", "CAPTURED", OLD, "REFUND_STATE_MISMATCH"),
}

# name: (order age, dispute closed, expected drift type or None). An open dispute has a response
# deadline, so it is reported even when the order is older than the view's 120-day window.
DISPUTE_CASES = {
    "open dispute":                  ("now()", False, "DISPUTE_OPEN"),
    "closed dispute":                ("now()", True, None),
    "open dispute, old order":       ("now() - interval '200 days'", False, "DISPUTE_OPEN"),
}


def main(dsn):
    failures = 0
    with psycopg.connect(dsn) as conn:
        conn.execute(
            "insert into users (id, email, password_hash, role) values (gen_random_uuid(), 'recon@example.test', 'x', 'BUYER') "
            "on conflict do nothing"
        )
        buyer = conn.execute("select id from users where email = 'recon@example.test'").fetchone()[0]
        baseline = dict(conn.execute(java_sql("COUNTS_SQL")).fetchall())
        order_ids = {}
        for name, (order_status, payment_status, age, _) in CASES.items():
            order_id = conn.execute(
                "insert into orders (id, buyer_id, status, total, created_at, updated_at) "
                "values (gen_random_uuid(), %s, %s, 10, now(), now()) returning id",
                (buyer, order_status),
            ).fetchone()[0]
            order_ids[name] = order_id
            if payment_status:
                conn.execute(
                    f"insert into payments (id, order_id, stripe_session_id, status, amount, created_at) "
                    f"values (gen_random_uuid(), %s, %s, %s, 10, {age})",
                    (order_id, f"cs_{order_id}", payment_status),
                )
        # Orders older than the view's 120-day window are deliberately not inspected.
        old_order = conn.execute(
            "insert into orders (id, buyer_id, status, total, created_at, updated_at) "
            "values (gen_random_uuid(), %s, 'SHIPPED', 10, now() - interval '200 days', now()) returning id",
            (buyer,),
        ).fetchone()[0]
        order_ids["outside the 120-day window"] = old_order
        CASES["outside the 120-day window"] = ("SHIPPED", None, None, None)
        for name, (order_age, closed, expected) in DISPUTE_CASES.items():
            order_id = conn.execute(
                f"insert into orders (id, buyer_id, status, total, created_at, updated_at) "
                f"values (gen_random_uuid(), %s, 'CONFIRMED', 10, {order_age}, now()) returning id",
                (buyer,),
            ).fetchone()[0]
            payment_id = conn.execute(
                f"insert into payments (id, order_id, stripe_session_id, status, amount, created_at) "
                f"values (gen_random_uuid(), %s, %s, 'CAPTURED', 10, {OLD}) returning id",
                (order_id, f"cs_{order_id}"),
            ).fetchone()[0]
            conn.execute(
                "insert into payment_disputes (payment_id, stripe_dispute_id, status, amount_minor, currency, closed_at) "
                f"values (%s, %s, %s, 1000, 'USD', {'now()' if closed else 'null'})",
                (payment_id, f"dp_{order_id}", "lost" if closed else "needs_response"),
            )
            order_ids[name] = order_id
            CASES[name] = ("CONFIRMED", "CAPTURED", OLD, expected)
        rows = conn.execute(
            "select order_id, drift_type from v_payment_order_drift where order_id = any(%s)", (list(order_ids.values()),)
        ).fetchall()
        reported = {}
        for order_id, drift in rows:
            reported.setdefault(order_id, []).append(drift)
        for name, (_, _, _, expected) in CASES.items():
            got = reported.get(order_ids[name], [])
            ok = got == ([expected] if expected else [])
            failures += not ok
            print(f"{'ok  ' if ok else 'FAIL'} {name:32} expected={expected or '-':34} got={','.join(got) or '-'}")
        counts = dict(conn.execute(java_sql("COUNTS_SQL")).fetchall())
        expected = {}
        for _, _, _, kind in CASES.values():
            if kind:
                expected[kind] = expected.get(kind, 0) + 1
        for kind, number in expected.items():
            delta = counts.get(kind, 0) - baseline.get(kind, 0)
            ok = delta == number
            failures += not ok
            print(f"{'ok  ' if ok else 'FAIL'} service count {kind:34} expected +{number} got +{delta}")
        items = conn.execute(java_sql("ITEMS_SQL"), {"limit": 3}).fetchall()
        ok = len(items) == 3 and [row[5] for row in items] == sorted(row[5] for row in items)
        failures += not ok
        print(f"{'ok  ' if ok else 'FAIL'} service item query honours limit and orders oldest first")
        conn.rollback()
    print("FAILED" if failures else "all reconciliation checks passed")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main(sys.argv[1])
