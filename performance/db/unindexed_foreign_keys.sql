-- Lists foreign keys whose referencing columns are not the leading columns of any index.
-- Such a key forces a table scan on every parent delete or update and on every join through it.
-- Returns no rows when every foreign key is covered.
select c.conrelid::regclass            as table_name,
       c.conname                       as constraint_name,
       pg_get_constraintdef(c.oid)     as definition
from pg_constraint c
where c.contype = 'f'
  and c.connamespace = 'public'::regnamespace
  and not exists (
      select 1
      from pg_index i
      where i.indrelid = c.conrelid
        and i.indisvalid
        and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] = c.conkey
  )
order by 1, 2;
