-- Barraca — B-021: grupos com jovens (aditiva)
-- O adulto responsável inscreve-se e indica só QUANTOS jovens leva (0–10). Nenhum nome, idade ou
-- contacto de menores é pedido nem guardado. Cada jovem ocupa uma vaga do turno (ADR-001).
-- Sem DROP/REVOKE/TRUNCATE (ADR-004): só colunas novas, funções substituídas e uma função nova.

alter table public.festas
  add column if not exists aceita_jovens boolean not null default false;

alter table public.inscricoes
  add column if not exists jovens smallint not null default 0
  constraint inscricoes_jovens_0_10 check (jovens between 0 and 10);

-- ── Lotação garantida na BD: cada inscrição ocupa 1 + jovens vagas ───────────
-- O UPDATE condicional bloqueia a linha do turno, por isso inscrições concorrentes são serializadas
-- e a condição é reavaliada com o valor já atualizado (READ COMMITTED). Não há "ultrapassagens".
create or replace function public.tg_inscricao_ocupar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_festa uuid;
  v_n int := 1 + coalesce(new.jovens, 0);
begin
  update public.turnos
     set ocupadas = ocupadas + v_n
   where id = new.turno_id and ocupadas + v_n <= vagas
  returning festa_id into v_festa;
  if v_festa is null then
    -- Sobra pelo menos uma vaga, mas não chega para o grupo: erro próprio, para a UI explicar melhor
    if v_n > 1 and exists (select 1 from public.turnos where id = new.turno_id and ocupadas < vagas) then
      raise exception 'vagas_insuficientes' using errcode = 'P0001';
    end if;
    raise exception 'turno_cheio' using errcode = 'P0001';
  end if;
  -- Defesa em profundidade: jovens só em festas que o permitem (a API já nem escreve direto)
  if new.jovens > 0 and not exists (select 1 from public.festas where id = v_festa and aceita_jovens) then
    raise exception 'festa_sem_jovens' using errcode = 'P0001';
  end if;
  new.festa_id := v_festa;
  return new;
end $$;

create or replace function public.tg_inscricao_libertar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.turnos
     set ocupadas = greatest(ocupadas - (1 + coalesce(old.jovens, 0)), 0)
   where id = old.turno_id;
  return old;
end $$;
-- Os triggers inscricao_ocupar / inscricao_libertar já apontam para estas funções: não se recriam.

-- ── API pública: inscrever_grupo ─────────────────────────────────────────────
create or replace function public.inscrever_grupo(
  p_turno uuid, p_nome text, p_dispositivo text, p_maior_idade boolean, p_jovens integer
) returns json language plpgsql security definer set search_path = '' as $$
declare
  v_nome text;
  v_disp text;
  v_turno public.turnos%rowtype;
  v_aceita boolean;
  v_id uuid;
begin
  if p_maior_idade is not true then
    raise exception 'confirmar_maioridade' using errcode = 'P0001';
  end if;
  if p_jovens is null or p_jovens not between 0 and 10 then
    raise exception 'jovens_invalido' using errcode = 'P0001';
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
  select aceita_jovens into v_aceita from public.festas where id = v_turno.festa_id;
  if p_jovens > 0 and v_aceita is not true then
    raise exception 'festa_sem_jovens' using errcode = 'P0001';
  end if;
  if exists (select 1 from privado.inscricoes_privado where turno_id = p_turno and dispositivo_hash = v_disp) then
    raise exception 'ja_inscrito' using errcode = 'P0001';
  end if;

  insert into public.inscricoes (festa_id, turno_id, primeiro_nome, jovens)
  values (v_turno.festa_id, p_turno, v_nome, p_jovens::smallint)
  returning id into v_id;

  begin
    insert into privado.inscricoes_privado (inscricao_id, turno_id, dispositivo_hash)
    values (v_id, p_turno, v_disp);
  exception when unique_violation then
    raise exception 'ja_inscrito' using errcode = 'P0001';
  end;

  return json_build_object('id', v_id, 'turno_id', p_turno, 'primeiro_nome', v_nome, 'jovens', p_jovens);
end $$;

-- ── criar_festa: passa a aceitar p_festa.aceita_jovens (omisso = false) ──────
-- (Corpo igual ao da migração 20261107120000, mais a coluna aceita_jovens no insert.)
create or replace function public.criar_festa(p_festa json)
returns json language plpgsql security definer set search_path = '' as $$
declare
  v_festa_id uuid;
  v_slug text;
  v_chave text;
  v_base text;
  v_posto json;
  v_turno json;
  v_posto_id uuid;
  v_ordem int := 0;
  v_total_turnos int := 0;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_dia date;
  v_inicio_f date := (p_festa ->> 'data_inicio')::date;
  v_fim_f date := (p_festa ->> 'data_fim')::date;
  v_jovens boolean := coalesce((p_festa ->> 'aceita_jovens')::boolean, false);
begin
  perform privado.limitar('festa-ip:' || privado.ip_hash(), 6);

  if json_array_length(coalesce(p_festa -> 'postos', '[]'::json)) not between 1 and 12 then
    raise exception 'postos_invalidos' using errcode = 'P0001';
  end if;
  if v_fim_f < current_date then
    raise exception 'festa_no_passado' using errcode = 'P0001';
  end if;

  v_base := lower(regexp_replace(coalesce(p_festa ->> 'slug_base', 'festa'), '[^a-zA-Z0-9]+', '-', 'g'));
  v_base := btrim(left(v_base, 60), '-');
  if char_length(v_base) < 3 then v_base := 'festa'; end if;
  v_slug := v_base || '-' || encode(extensions.gen_random_bytes(3), 'hex');
  v_chave := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/=', '-_');

  insert into public.festas (slug, nome, localidade, data_inicio, data_fim, descricao, aceita_jovens)
  values (v_slug, btrim(p_festa ->> 'nome'), btrim(p_festa ->> 'localidade'),
          v_inicio_f, v_fim_f, nullif(btrim(coalesce(p_festa ->> 'descricao', '')), ''), v_jovens)
  returning id into v_festa_id;

  insert into privado.festas_chaves (festa_id, chave_hash) values (v_festa_id, privado.hash('chave:' || v_chave));

  for v_posto in select * from json_array_elements(p_festa -> 'postos') loop
    insert into public.postos (festa_id, nome, ordem)
    values (v_festa_id, btrim(v_posto ->> 'nome'), v_ordem)
    returning id into v_posto_id;
    v_ordem := v_ordem + 1;

    for v_turno in select * from json_array_elements(coalesce(v_posto -> 'turnos', '[]'::json)) loop
      v_total_turnos := v_total_turnos + 1;
      if v_total_turnos > 80 then
        raise exception 'turnos_a_mais' using errcode = 'P0001';
      end if;
      v_dia := (v_turno ->> 'dia')::date;
      if v_dia < v_inicio_f or v_dia > v_fim_f then
        raise exception 'turno_fora_das_datas' using errcode = 'P0001';
      end if;
      -- Horas locais de Portugal continental, convertidas com as regras de mudança de hora
      v_inicio := ((v_dia::text || ' ' || (v_turno ->> 'inicio'))::timestamp) at time zone 'Europe/Lisbon';
      v_fim := ((v_dia::text || ' ' || (v_turno ->> 'fim'))::timestamp) at time zone 'Europe/Lisbon';
      if v_fim <= v_inicio then
        v_fim := (((v_dia + 1)::text || ' ' || (v_turno ->> 'fim'))::timestamp) at time zone 'Europe/Lisbon';
      end if;
      insert into public.turnos (festa_id, posto_id, inicio, fim, vagas)
      values (v_festa_id, v_posto_id, v_inicio, v_fim, (v_turno ->> 'vagas')::int);
    end loop;
  end loop;

  if v_total_turnos = 0 then
    raise exception 'sem_turnos' using errcode = 'P0001';
  end if;

  return json_build_object('slug', v_slug, 'chave', v_chave);
end $$;

-- ── Permissões: iguais às das RPC existentes ─────────────────────────────────
-- Funções novas não herdam o revoke da migração anterior (que só apanhou as que existiam então),
-- por isso o grant é explícito. As substituídas (criar_festa, tg_*) mantêm os seus privilégios.
grant execute on function public.inscrever_grupo(uuid, text, text, boolean, integer) to anon, authenticated;

-- A API (PostgREST) passa a ver a função e as colunas novas
notify pgrst, 'reload schema';
