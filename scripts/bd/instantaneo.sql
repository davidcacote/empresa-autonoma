-- Instantâneo do esquema da Barraca (só catálogos, sem dados). Uma linha por objeto.
-- Corre igual na produção (para atualizar supabase/instantaneo/producao.txt) e na BD do CI.
with ns as (select oid, nspname from pg_namespace where nspname in ('public', 'privado')),
papeis(r) as (values ('anon'), ('authenticated'), ('service_role')),
rel as (
  select c.oid, n.nspname || '.' || c.relname as nome, c.relkind, c.relrowsecurity
  from pg_class c join ns n on n.oid = c.relnamespace
  where c.relkind in ('r', 'v', 'm', 'p', 'S')
    and not (n.nspname = 'privado' and c.relname = 'inscricoes_dispositivo_compat')
),
linhas(l) as (
  select format('rel|%s|%s|rls=%s', nome, relkind, relrowsecurity) from rel
  union all
  select format('acl|%s|%s|%s', rel.nome, p.r, coalesce((select string_agg(v, ',' order by v)
    from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) v
    where has_table_privilege(p.r, rel.oid, v)), '-'))
  from rel, papeis p where rel.relkind <> 'S'
  union all
  select format('col|%s|%s|%s|nn=%s|def=%s', rel.nome, a.attname, format_type(a.atttypid, a.atttypmod),
    a.attnotnull, coalesce(pg_get_expr(d.adbin, d.adrelid), ''))
  from rel join pg_attribute a on a.attrelid = rel.oid and a.attnum > 0 and not a.attisdropped
  left join pg_attrdef d on d.adrelid = rel.oid and d.adnum = a.attnum
  union all
  select format('con|%s|%s|%s', rel.nome, k.conname, pg_get_constraintdef(k.oid))
  from rel join pg_constraint k on k.conrelid = rel.oid and k.contype in ('p', 'f', 'u', 'c')
  union all
  select format('idx|%s', indexdef) from pg_indexes where schemaname in ('public', 'privado')
  union all
  select format('pol|%s.%s|%s|%s|%s|%s|%s', schemaname, tablename, policyname, cmd, roles, qual, with_check)
  from pg_policies where schemaname in ('public', 'privado')
  union all
  select format('trg|%s|%s', pg_get_triggerdef(t.oid), t.tgenabled)
  from pg_trigger t join rel on rel.oid = t.tgrelid where not t.tgisinternal
  union all
  select format('fun|%s.%s(%s)|%s|%s|secdef=%s|vol=%s|%s|corpo=%s|exec=%s', n.nspname, p.proname,
    pg_get_function_arguments(p.oid), pg_get_function_result(p.oid), g.lanname, p.prosecdef, p.provolatile,
    array_to_string(p.proconfig, ','),
    md5(regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '\s+', '', 'g')),
    (select string_agg(r, ',' order by r) from papeis where has_function_privilege(r, p.oid, 'EXECUTE')))
  from pg_proc p join ns n on n.oid = p.pronamespace join pg_language g on g.oid = p.prolang
  union all
  select format('nsp|%s|%s|usage=%s|create=%s', n.nspname, p.r,
    has_schema_privilege(p.r, n.oid, 'USAGE'), has_schema_privilege(p.r, n.oid, 'CREATE'))
  from ns n, papeis p
  union all
  select format('pub|supabase_realtime|%s.%s', schemaname, tablename)
  from pg_publication_tables where pubname = 'supabase_realtime'
  union all
  select format('cron|%s|%s|%s|ativo=%s', jobname, schedule, command, active)
  from cron.job where jobname = 'barraca-renovar-demo'
)
select l from linhas order by l collate "C"
