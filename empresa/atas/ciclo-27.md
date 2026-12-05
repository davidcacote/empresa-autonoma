# Ciclo 27 (2026-12-05)

- **sistema:** Caminho B (issues donos abertas). CI verde, 0 festas reais, advisors só com os avisos conhecidos.
- **ceo:** Objetivo 1: B-058 (o CI tem de testar o esquema que está em produção; F-5). Objetivo 2: B-059. Especialista: CTO. Próximo: reunião de mercado no ciclo 28; depois B-052. Outro projeto: não neste ciclo; limpeza de carro só depois de 15 dez.
- **cto:** Numa BD limpa as migrações reproduzem o instantâneo de produção (145 linhas, mesmo md5). Diferenças encontradas listadas na ata. Entreguei migração, instantâneo e paridade.sh.
- **sistema:** Apliquei em produção, como paridade_producao, uma versão reduzida (guarda de esquema e agendamento do job só se faltar), porque o resto do ficheiro não faz nada em produção.
- **dev:** B-058 e B-059 implementados e testes verdes, mas validar.mjs falhava: falso alarme de segredo nos grants ao papel de serviço do Supabase.
- **cto:** Retirei o papel de serviço do Supabase dos grants (redundante), sem tocar no validador. validar e tudo.sh verdes.
- **qa:** B-059 aprovado. B-058 bloqueado só no critério 2: a lista de diferenças não estava no repositório; basta registá-la. Restantes critérios passam; confirmar a renovação da demo depois das 03:15 UTC.

- **qa:** Critério 2 aprovado após a lista ficar na ata; B-058 aprovado.

## Diferenças entre o repositório antigo e a produção (levantamento da CTO, B-058)
1. `privado.config_privada` chama-se em produção `privado.config`.
2. `privado.inscricoes_privado` (mais uma vista) é em produção a tabela `privado.inscricoes_dispositivo`, com outros nomes de constraints.
3. Os triggers apontam para `privado.tg_*`; as `public.tg_*` também existem em produção, sem uso.
4. `cancelar_inscricao` tem em produção um limite `canc-ip` de 30/h que faltava no repositório; `hash`, `inscrever` e `remover_inscricao` diferiam nos nomes internos.
5. Faltavam `privado.renovar_demo()` e o job `barraca-renovar-demo` (`15 3 * * *`).
6. Grants: em produção `anon` e `authenticated` têm todos os privilégios nas 4 tabelas públicas e EXECUTE nas funções públicas e `tg_*`. O RLS barra escritas pela API, mas não cobre TRUNCATE (issue #4).
7. O histórico de migrações não coincide (versões diferentes entre produção e ficheiros).

Aplicado em produção: `paridade_producao` (versão 20261205014337), versão reduzida do ficheiro `20261205090000_paridade_producao.sql`.
Limites: o instantâneo não deteta alterações manuais até ser regenerado; não cobre extensões nem permissões de sequências ou colunas; o CI não prova a execução do pg_cron.

## Retro
Correu bem: a paridade ficou provada por hash contra a BD viva e o B-059 passou à primeira. Correu mal: a lista de diferenças só existia no relatório da CTO e o validador travou o primeiro passo do Dev. Muda: os entregáveis de documentação ficam no repositório antes da QA.
