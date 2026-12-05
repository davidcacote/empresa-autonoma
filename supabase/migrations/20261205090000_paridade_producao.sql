-- B-058: paridade entre supabase/migrations e produção.
-- Na produção este ficheiro não altera nada: o primeiro bloco só corre numa BD criada pelas
-- migrações antigas do repositório (reconhecida por privado.inscricoes_privado) e o segundo só
-- agenda o job se ele ainda não existir. Pode ser aplicado várias vezes.

do $do$
begin
  if to_regclass('privado.inscricoes_privado') is null then
    return;
  end if;

  -- Nomes de produção. A vista de compatibilidade da migração anterior fica com outro nome.
  alter view privado.inscricoes_dispositivo rename to inscricoes_dispositivo_compat;
  alter table privado.inscricoes_privado rename to inscricoes_dispositivo;
  alter table privado.inscricoes_dispositivo rename constraint inscricoes_privado_pkey to inscricoes_dispositivo_pkey;
  alter table privado.inscricoes_dispositivo rename constraint inscricoes_privado_turno_id_dispositivo_hash_key to inscricoes_dispositivo_turno_id_dispositivo_hash_key;
  alter table privado.inscricoes_dispositivo rename constraint inscricoes_privado_inscricao_id_fkey to inscricoes_dispositivo_inscricao_id_fkey;
  alter table privado.inscricoes_dispositivo rename constraint inscricoes_privado_turno_id_fkey to inscricoes_dispositivo_turno_id_fkey;
  alter table privado.config_privada rename to config;
  alter table privado.config rename constraint config_privada_pkey to config_pkey;

  create or replace function privado.hash(p text)
  returns text language sql stable security definer set search_path = '' as $$
    select encode(extensions.digest(
      p || (select valor from privado.config where chave = 'sal_hash'), 'sha256'), 'hex');
  $$;

  create or replace function public.inscrever(
    p_turno uuid, p_nome text, p_dispositivo text, p_maior_idade boolean
  ) returns json language plpgsql security definer set search_path = '' as $$
  declare
    v_nome text;
    v_disp text;
    v_turno public.turnos%rowtype;
    v_id uuid;
  begin
    if p_maior_idade is not true then
      raise exception 'confirmar_maioridade' using errcode = 'P0001';
    end if;
    if p_dispositivo is null or char_length(p_dispositivo) not between 16 and 100 then
      raise exception 'dispositivo_invalido' using errcode = 'P0001';
    end if;
    v_nome := privado.nome_valido(p_nome);
    v_disp := privado.hash('disp:' || p_dispositivo);

    perform privado.limitar('ins-ip:' || privado.ip_hash(), 30);
    perform privado.limitar('ins-disp:' || v_disp, 12);

    select * into v_turno from public.turnos where id = p_turno;
    if not found then
      raise exception 'turno_inexistente' using errcode = 'P0001';
    end if;
    if v_turno.fim < now() then
      raise exception 'turno_terminado' using errcode = 'P0001';
    end if;
    if exists (select 1 from privado.inscricoes_dispositivo where turno_id = p_turno and dispositivo_hash = v_disp) then
      raise exception 'ja_inscrito' using errcode = 'P0001';
    end if;

    insert into public.inscricoes (festa_id, turno_id, primeiro_nome)
    values (v_turno.festa_id, p_turno, v_nome)
    returning id into v_id;

    begin
      insert into privado.inscricoes_dispositivo (inscricao_id, turno_id, dispositivo_hash)
      values (v_id, p_turno, v_disp);
    exception when unique_violation then
      raise exception 'ja_inscrito' using errcode = 'P0001';
    end;

    return json_build_object('id', v_id, 'turno_id', p_turno, 'primeiro_nome', v_nome);
  end $$;

  create or replace function public.cancelar_inscricao(p_inscricao uuid, p_dispositivo text)
  returns boolean language plpgsql security definer set search_path = '' as $$
  declare v_n int;
  begin
    perform privado.limitar('canc-ip:' || privado.ip_hash(), 30);
    delete from public.inscricoes i
     using privado.inscricoes_dispositivo d
     where i.id = p_inscricao and d.inscricao_id = i.id
       and d.dispositivo_hash = privado.hash('disp:' || coalesce(p_dispositivo, ''));
    get diagnostics v_n = row_count;
    return v_n > 0;
  end $$;

  create or replace function public.remover_inscricao(p_slug text, p_chave text, p_inscricao uuid)
  returns boolean language plpgsql security definer set search_path = '' as $$
  declare v_festa uuid; v_n int;
  begin
    perform privado.limitar('chave-ip:' || privado.ip_hash(), 30);
    v_festa := privado.festa_por_chave(p_slug, p_chave);
    if v_festa is null then
      raise exception 'chave_invalida' using errcode = 'P0001';
    end if;
    delete from public.inscricoes where id = p_inscricao and festa_id = v_festa;
    get diagnostics v_n = row_count;
    return v_n > 0;
  end $$;

  create or replace function privado.renovar_demo()
  returns text language plpgsql security definer set search_path = '' as $$
  declare
    v_sab date;
    v_dom date;
    v_atual public.festas%rowtype;
    v_festa uuid;
    v_bar uuid; v_bif uuid; v_mont uuid; v_limp uuid;
    v_t uuid;
    function_result text;
  begin
    -- limpeza de contadores antigos
    delete from privado.limites where janela < now() - interval '2 days';

    select * into v_atual from public.festas where demo = true order by criado_em desc limit 1;
    if found and v_atual.data_inicio > current_date then
      return 'demo ainda válida (' || v_atual.slug || ')';
    end if;

    -- próximo sábado estritamente depois de amanhã
    v_sab := current_date + ((6 - extract(isodow from current_date)::int + 7) % 7);
    if v_sab <= current_date + 1 then v_sab := v_sab + 7; end if;
    v_dom := v_sab + 1;

    delete from public.festas where demo = true;

    insert into public.festas (slug, nome, localidade, data_inicio, data_fim, descricao, demo)
    values ('demonstracao', 'Festa da Aldeia', 'Aldeia de Exemplo', v_sab, v_dom,
            'Festa fictícia para experimentar a Barraca. As inscrições aqui são apagadas todas as semanas.', true)
    returning id into v_festa;

    insert into public.postos (festa_id, nome, ordem) values (v_festa, 'Bar', 0) returning id into v_bar;
    insert into public.postos (festa_id, nome, ordem) values (v_festa, 'Bifanas e castanhas', 1) returning id into v_bif;
    insert into public.postos (festa_id, nome, ordem) values (v_festa, 'Montagem do arraial', 2) returning id into v_mont;
    insert into public.postos (festa_id, nome, ordem) values (v_festa, 'Limpeza', 3) returning id into v_limp;

    -- sábado
    insert into public.turnos (festa_id, posto_id, inicio, fim, vagas) values
      (v_festa, v_mont, (v_sab + time '10:00') at time zone 'Europe/Lisbon', (v_sab + time '13:00') at time zone 'Europe/Lisbon', 6),
      (v_festa, v_bif,  (v_sab + time '17:00') at time zone 'Europe/Lisbon', (v_sab + time '19:00') at time zone 'Europe/Lisbon', 3),
      (v_festa, v_bif,  (v_sab + time '19:00') at time zone 'Europe/Lisbon', (v_sab + time '21:00') at time zone 'Europe/Lisbon', 3),
      (v_festa, v_bar,  (v_sab + time '18:00') at time zone 'Europe/Lisbon', (v_sab + time '20:00') at time zone 'Europe/Lisbon', 4),
      (v_festa, v_bar,  (v_sab + time '20:00') at time zone 'Europe/Lisbon', (v_sab + time '22:00') at time zone 'Europe/Lisbon', 4),
      (v_festa, v_bar,  (v_sab + time '22:00') at time zone 'Europe/Lisbon', (v_dom + time '00:00') at time zone 'Europe/Lisbon', 3);
    -- domingo
    insert into public.turnos (festa_id, posto_id, inicio, fim, vagas) values
      (v_festa, v_bif,  (v_dom + time '13:00') at time zone 'Europe/Lisbon', (v_dom + time '15:00') at time zone 'Europe/Lisbon', 3),
      (v_festa, v_bar,  (v_dom + time '16:00') at time zone 'Europe/Lisbon', (v_dom + time '18:00') at time zone 'Europe/Lisbon', 3),
      (v_festa, v_bar,  (v_dom + time '18:00') at time zone 'Europe/Lisbon', (v_dom + time '20:00') at time zone 'Europe/Lisbon', 3),
      (v_festa, v_limp, (v_dom + time '20:00') at time zone 'Europe/Lisbon', (v_dom + time '22:00') at time zone 'Europe/Lisbon', 5);

    -- algumas inscrições fictícias para a grelha não estar vazia
    select id into v_t from public.turnos where festa_id = v_festa and posto_id = v_bar
       and inicio = (v_sab + time '22:00') at time zone 'Europe/Lisbon';
    insert into public.inscricoes (festa_id, turno_id, primeiro_nome) values
      (v_festa, v_t, 'Zé'), (v_festa, v_t, 'Fátima'), (v_festa, v_t, 'Rui');
    select id into v_t from public.turnos where festa_id = v_festa and posto_id = v_bif
       and inicio = (v_sab + time '19:00') at time zone 'Europe/Lisbon';
    insert into public.inscricoes (festa_id, turno_id, primeiro_nome) values
      (v_festa, v_t, 'Conceição'), (v_festa, v_t, 'Tó');
    select id into v_t from public.turnos where festa_id = v_festa and posto_id = v_mont;
    insert into public.inscricoes (festa_id, turno_id, primeiro_nome) values
      (v_festa, v_t, 'Manel'), (v_festa, v_t, 'Ana');
    select id into v_t from public.turnos where festa_id = v_festa and posto_id = v_bar
       and inicio = (v_dom + time '16:00') at time zone 'Europe/Lisbon';
    insert into public.inscricoes (festa_id, turno_id, primeiro_nome) values (v_festa, v_t, 'Lurdes');

    return 'demo renovada para ' || v_sab;
  end $$;

  create or replace trigger inscricao_ocupar before insert on public.inscricoes
    for each row execute function privado.tg_inscricao_ocupar();
  create or replace trigger inscricao_libertar after delete on public.inscricoes
    for each row execute function privado.tg_inscricao_libertar();

  -- Permissões tal como estão em produção (mais largas do que as da primeira migração; a escrita
  -- continua barrada pelo RLS, que não tem políticas de escrita). Apertá-las é decisão dos donos (issue #4).
  grant all on table public.festas, public.postos, public.turnos, public.inscricoes to anon, authenticated;
  grant execute on function
    public.inscrever(uuid, text, text, boolean), public.inscrever_grupo(uuid, text, text, boolean, integer),
    public.cancelar_inscricao(uuid, text), public.criar_festa(json), public.verificar_chave(text, text),
    public.remover_inscricao(text, text, uuid)
    to public, anon, authenticated;
  grant execute on function public.tg_inscricao_ocupar(), public.tg_inscricao_libertar()
    to public, anon, authenticated;

  notify pgrst, 'reload schema';
end $do$;

-- Renovação diária da demonstração (pg_cron). Sem pg_cron disponível fica um aviso explícito.
do $do$
begin
  if to_regnamespace('cron') is null
     and exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
  end if;
  if to_regprocedure('cron.schedule(text,text,text)') is null then
    raise warning 'pg_cron indisponível: o job barraca-renovar-demo NÃO foi agendado';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'barraca-renovar-demo') then
    perform cron.schedule('barraca-renovar-demo', '15 3 * * *', 'select privado.renovar_demo()');
  end if;
end $do$;
