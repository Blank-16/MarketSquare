#!/usr/bin/env python3
"""Compares catalog keyword-search query shapes on a seeded database.

Usage: bench_search.py DSN {baseline|indexed} [--runs N]

Each query is run through EXPLAIN (ANALYZE, FORMAT JSON) so the reported time is server-side
execution time, excluding network and JSON serialization. Requires: pip install "psycopg[binary]".
"""
import argparse
import json
import statistics

import psycopg
from psycopg import sql as sql_lib

# Mirrors the SQL Hibernate generates for ProductRepository.search before V31.
BASELINE = """
select p.id from products p join categories c on c.id = p.category_id
where p.status = 'PUBLISHED'
  and exists (select s.id from sellers s where s.id = p.seller_id and s.status = 'APPROVED')
  and (cast(%(kw)s as varchar) is null
       or lower(p.title) like lower(('%%' || cast(%(kw)s as varchar)) || '%%')
       or lower(p.brand) like lower(('%%' || cast(%(kw)s as varchar)) || '%%')
       or lower(p.description) like lower(('%%' || cast(%(kw)s as varchar)) || '%%')
       or lower(c.name) like lower(('%%' || cast(%(kw)s as varchar)) || '%%'))
order by p.created_at desc
fetch first 20 rows only
"""

BASELINE_COUNT = BASELINE.replace("select p.id", "select count(*)").replace(
    "order by p.created_at desc\nfetch first 20 rows only", ""
)

# Single indexed column maintained by V31.
INDEXED = """
select p.id from products p
where p.status = 'PUBLISHED'
  and exists (select s.id from sellers s where s.id = p.seller_id and s.status = 'APPROVED')
  and (cast(%(kw)s as varchar) is null
       or p.search_text like lower(('%%' || cast(%(kw)s as varchar)) || '%%'))
order by p.created_at desc
fetch first 20 rows only
"""

INDEXED_COUNT = INDEXED.replace("select p.id", "select count(*)").replace(
    "order by p.created_at desc\nfetch first 20 rows only", ""
)

KEYWORDS = [
    ("none", None),
    ("common (ceramic)", "ceramic"),
    ("selective (obsidian)", "obsidian"),
    ("brand (solenne)", "solenne"),
    ("two words", "walnut lamp"),
    ("no match", "zzzqq"),
    ("short (la)", "la"),
]


def node_types(plan):
    found = {plan["Node Type"]}
    for child in plan.get("Plans", []):
        found |= node_types(child)
    return found


def run(conn, sql, kw, runs, generic=False):
    times, nodes = [], set()
    with conn.cursor() as cur:
        if generic:
            # JDBC switches to a parameter-agnostic generic plan after a few executions.
            cur.execute("set plan_cache_mode = force_generic_plan")
            text = sql.replace("%%", "%").replace("%(kw)s", "$1")
            try:
                cur.execute("deallocate q")
            except psycopg.errors.InvalidSqlStatementName:
                pass
            cur.execute("prepare q(text) as " + text)
        for _ in range(runs):
            if generic:
                cur.execute(sql_lib.SQL("explain (analyze, format json) execute q({}::text)").format(sql_lib.Literal(kw)))
            else:
                cur.execute("explain (analyze, format json) " + sql, {"kw": kw})
            doc = cur.fetchone()[0]
            if isinstance(doc, str):
                doc = json.loads(doc)
            times.append(doc[0]["Execution Time"])
            nodes = node_types(doc[0]["Plan"])
    return statistics.median(times), max(times), nodes


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dsn")
    parser.add_argument("variant", choices=["baseline", "indexed"])
    parser.add_argument("--runs", type=int, default=7)
    parser.add_argument("--generic", action="store_true", help="force generic prepared-statement plans")
    args = parser.parse_args()
    list_sql, count_sql = (BASELINE, BASELINE_COUNT) if args.variant == "baseline" else (INDEXED, INDEXED_COUNT)
    with psycopg.connect(args.dsn, autocommit=True, prepare_threshold=None) as conn:
        print(f"variant={args.variant} generic_plans={args.generic} products={conn.execute('select count(*) from products').fetchone()[0]}")
        print(f"{'keyword':24} {'page ms (p50)':>14} {'count ms (p50)':>15}  plan nodes (page query)")
        for label, kw in KEYWORDS:
            page_p50, _, nodes = run(conn, list_sql, kw, args.runs, args.generic)
            count_p50, _, _ = run(conn, count_sql, kw, args.runs, args.generic)
            interesting = ",".join(sorted(n for n in nodes if "Scan" in n or "Bitmap" in n))
            print(f"{label:24} {page_p50:14.1f} {count_p50:15.1f}  {interesting}")


if __name__ == "__main__":
    main()
