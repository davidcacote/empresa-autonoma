-- B-021 (correção P1): inscrições de grupo em produção. Aditiva (ADR-004).
-- Produção usa privado.inscricoes_dispositivo e triggers em privado.tg_*; as migrações do repositório
-- usam privado.inscricoes_privado e triggers em public.tg_*. Esta migração serve os dois esquemas.

-- Só no esquema do repositório: expõe a tabela com o nome de produção (vista simples, atualizável).
do $do$
begin
  if to_regclass('privado.inscricoes_dispositivo') is null then
    execute 'create view privado.inscricoes_dispositivo as
             select inscricao_id, turno_id, dispositivo_hash from privado.inscricoes_privado';
  end if;
end $do$;

-- Funções dos triggers de produção: cada inscrição ocupa e liberta 1 + jovens vagas.
-- (No esquema do repositório os triggers usam public.tg_*, que já contam os jovens.)
create or replace function privado.tg_inscricao_ocupar()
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

create or replace function privado.tg_inscricao_libertar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.turnos
     set ocupadas = greatest(ocupadas - (1 + coalesce(old.jovens, 0)), 0)
   where id = old.turno_id;
  return old;
end $$;

-- API pública: mesma assinatura, por isso mantém as permissões existentes.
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
  if exists (select 1 from privado.inscricoes_dispositivo where turno_id = p_turno and dispositivo_hash = v_disp) then
    raise exception 'ja_inscrito' using errcode = 'P0001';
  end if;

  insert into public.inscricoes (festa_id, turno_id, primeiro_nome, jovens)
  values (v_turno.festa_id, p_turno, v_nome, p_jovens::smallint)
  returning id into v_id;

  begin
    insert into privado.inscricoes_dispositivo (inscricao_id, turno_id, dispositivo_hash)
    values (v_id, p_turno, v_disp);
  exception when unique_violation then
    raise exception 'ja_inscrito' using errcode = 'P0001';
  end;

  return json_build_object('id', v_id, 'turno_id', p_turno, 'primeiro_nome', v_nome, 'jovens', p_jovens);
end $$;
