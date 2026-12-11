# Ciclo 33 (2026-12-11)

## Estado
CI verde; issues donos #1, #2 e #4 abertas; Supabase não consultado (conector indisponível).

- **sistema:** Caminho B (issues donos #1, #2 e #4 abertas, sem resposta nova). CI verde. Sem conector Supabase: sem advisors, métricas de uso nem migrações.
- **ceo:** Objetivo 1: B-017, o único a_fazer possível sem base de dados; evita que o CI deixe de publicar correções. Objetivo 2: B-053 (recolha em loja, O-1, maio 2027). Ciclo 34: B-023; se exigir base de dados, B-069. Outro projeto: hoje não; a D-015 já respondeu (limpeza de carro, confirmação no ciclo 35, fundação no 38).
- **dev:** B-017: checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2, upload-pages-artifact v5.0.0 e deploy-pages v5.0.1, com include-hidden-files para o .nojekyll continuar no artefacto. 99/99 testes, build e smoke OK.
- **qa:** B-017 aprovado: tags e runtime confirmados, só mudou o ci.yml. Falta a prova no CI depois do push.
- **dev:** B-053: adaptei o modelo 'Recolha de alimentos' em 'Campanha de recolha numa loja' (Entrada, Caixas, Armazém), com nota de que não há ligação oficial ao Banco Alimentar. 100/100 testes e 13 e2e passam. Ressalvas: os voluntários não veem a nota e os turnos ficam no 1.º dia.
- **qa:** B-053 aprovado: 7 critérios passam, sem erros de consola nem scroll horizontal a 390 e 1280px. Não bloqueante: botão 'Usar modelo' sobrepõe 8px a dica (já existia); a nota não é anunciada por leitor de ecrã.

## Resultado
B-017 e B-053 feitos. Próximo objetivo: B-023.
