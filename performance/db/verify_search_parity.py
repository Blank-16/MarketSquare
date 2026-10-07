#!/usr/bin/env python3
"""Checks that the V31 search column returns the same products as the pre-V31 predicate and stays in
sync through inserts, updates and category renames. Runs inside a transaction that is rolled back.

Usage: verify_search_parity.py DSN
"""
import sys

import psycopg

OLD = """
select p.id from products p join categories c on c.id = p.category_id
where p.status = 'PUBLISHED'
  and (lower(p.title) like lower('%%' || %(kw)s || '%%')
    or lower(p.brand) like lower('%%' || %(kw)s || '%%')
    or lower(p.description) like lower('%%' || %(kw)s || '%%')
    or lower(c.name) like lower('%%' || %(kw)s || '%%'))
"""
NEW = "select p.id from products p where p.status = 'PUBLISHED' and p.search_text like lower('%%' || %(kw)s || '%%')"
KEYWORDS = ["ceramic", "OBSIDIAN", "Solenne", "walnut lamp", "zzzqq", "home", "art", "made in small", "a & b", "100%", "x_y"]


def ids(conn, sql, kw):
    return {row[0] for row in conn.execute(sql, {"kw": kw})}


def main(dsn):
    failures = 0
    with psycopg.connect(dsn) as conn:
        for kw in KEYWORDS:
            old, new = ids(conn, OLD, kw), ids(conn, NEW, kw)
            status = "ok" if old == new else "MISMATCH"
            failures += old != new
            print(f"parity {kw!r:18} old={len(old):6} new={len(new):6} {status}")

        seller = conn.execute("select id from sellers limit 1").fetchone()[0]
        category = conn.execute("select id, name from categories order by name limit 1").fetchone()
        product = conn.execute(
            """insert into products (id, seller_id, category_id, title, description, price, stock_quantity, status, brand)
               values (gen_random_uuid(), %s, %s, 'Moonlit Teapot', 'Glazed by hand', 10, 1, 'PUBLISHED', 'Kiln Co')
               returning id, search_text""",
            (seller, category[0]),
        ).fetchone()
        checks = [
            ("insert populates search_text", all(t in product[1] for t in ("moonlit teapot", "kiln co", category[1].lower()))),
        ]
        conn.execute("update products set title = 'Starlit Teapot' where id = %s", (product[0],))
        text = conn.execute("select search_text from products where id = %s", (product[0],)).fetchone()[0]
        checks.append(("title update refreshes", "starlit teapot" in text and "moonlit" not in text))
        conn.execute("update categories set name = name || ' Renamed' where id = %s", (category[0],))
        text = conn.execute("select search_text from products where id = %s", (product[0],)).fetchone()[0]
        checks.append(("category rename refreshes", "renamed" in text))
        conn.execute("update products set price = 11 where id = %s", (product[0],))
        checks.append(("unrelated update leaves text intact", conn.execute(
            "select search_text = %s from products where id = %s", (text, product[0])).fetchone()[0]))
        for label, passed in checks:
            print(f"trigger {label:40} {'ok' if passed else 'FAILED'}")
            failures += not passed
        conn.rollback()
    print("FAILED" if failures else "all checks passed")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main(sys.argv[1])
