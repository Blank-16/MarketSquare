#!/usr/bin/env python3
"""Fails when a foreign key has no supporting index, except for the reviewed allowlist below.

An unindexed foreign key makes every parent delete and every join through it scan the child table.
The allowlist holds keys on tables that stay small or are never joined through; adding to it needs a
reason in review.

Usage: check_foreign_key_indexes.py DSN
"""
import pathlib
import sys

import psycopg

ALLOWED = {
    "categories_parent_id_fkey",  # a few dozen categories
    "wishlists_product_id_fkey",  # products are archived, not deleted; wishlists are read by buyer
    "support_tickets_order_id_fkey",  # tickets are read by buyer or status
    "admin_invitations_invited_by_fkey",  # staff-only, tiny
    "fraud_reviews_reviewed_by_fkey",  # staff-only, written once per review
}

SQL = (pathlib.Path(__file__).with_name("unindexed_foreign_keys.sql")).read_text()


def main(dsn):
    with psycopg.connect(dsn) as conn:
        found = {row[1]: row for row in conn.execute(SQL)}
    unexpected = sorted(set(found) - ALLOWED)
    stale = sorted(ALLOWED - set(found))
    for name in unexpected:
        table, _, definition = found[name]
        print(f"UNINDEXED  {table}.{name}: {definition}")
    for name in stale:
        print(f"note: {name} is allowlisted but now indexed or gone; remove it from ALLOWED")
    print("FAILED" if unexpected else f"all foreign keys indexed ({len(ALLOWED) - len(stale)} allowlisted)")
    sys.exit(1 if unexpected else 0)


if __name__ == "__main__":
    main(sys.argv[1])
