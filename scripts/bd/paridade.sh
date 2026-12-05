#!/usr/bin/env bash
# Paridade com a produção (B-058): compara a BD criada pelas migrações com o instantâneo versionado
# supabase/instantaneo/producao.txt. Não usa segredos nem liga à produção.
# pg_cron: no CI o agendamento é registado por um substituto (scripts/bd/preparar.sql); a linha
# cron| prova nome, horário e comando, não a execução.
source "$(dirname "$0")/lib.sh"

ref="$BD_RAIZ/supabase/instantaneo/producao.txt"
atual="$(mktemp)"; esperado="$(mktemp)"
trap 'rm -f "$atual" "$esperado"' EXIT
grep -v -e '^#' -e '^$' "$ref" | LC_ALL=C sort >"$esperado"
sql -At -f "$BD_RAIZ/scripts/bd/instantaneo.sql" | LC_ALL=C sort >"$atual"
diff -u "$esperado" "$atual" || falhar "a BD das migrações difere do instantâneo da produção (- produção, + migrações)"
echo "✓ paridade: $(wc -l <"$atual") objetos iguais ao instantâneo"

# A renovação da demonstração corre de facto (em transação desfeita no fim).
r="$(sql -At -c "begin; select privado.renovar_demo(); select 'demos=' || count(*) from public.festas where demo and data_inicio > current_date; rollback;")"
echo "$r" | grep -q 'demo renovada' && echo "$r" | grep -qx 'demos=1' || falhar "renovar_demo não criou a demonstração: $r"
echo "✓ renovar_demo cria uma demonstração futura"

# A migração de paridade pode ser repetida.
sql --single-transaction -f "$BD_RAIZ/supabase/migrations/20261205090000_paridade_producao.sql"
sql -At -f "$BD_RAIZ/scripts/bd/instantaneo.sql" | LC_ALL=C sort | diff -q "$esperado" - >/dev/null \
  || falhar "repetir a migração de paridade alterou o esquema"
echo "✓ migração de paridade idempotente"
