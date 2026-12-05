-- Imita o mínimo do Supabase que as migrações assumem: roles, schema extensions,
-- publication supabase_realtime e privilégios por omissão do schema public.
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator noinherit login;
grant anon, authenticated, service_role to authenticator;

create schema extensions;
grant usage on schema public, extensions to anon, authenticated, service_role;

-- No Supabase, os objetos novos do schema public ficam acessíveis a anon/authenticated;
-- as migrações é que retiram o que não deve ser acessível.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- Vazia, como no Supabase; a migração acrescenta as tabelas.
create publication supabase_realtime;

-- pg_cron não existe no Postgres do CI. Isto é um substituto que só REGISTA o agendamento, para o
-- teste de paridade o verificar. Limitação: não prova que o job corre à hora marcada (isso só se vê
-- na produção, em cron.job_run_details).
create schema cron;
create table cron.job (
  jobid bigserial primary key, jobname text unique, schedule text, command text,
  active boolean not null default true
);
create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as $$
  insert into cron.job (jobname, schedule, command) values ($1, $2, $3) returning jobid;
$$;
