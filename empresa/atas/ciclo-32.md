# Ciclo 32 (2026-12-10)

## Estado
CI verde; issues donos #1, #2 e #4 abertas; Supabase não consultado (conector indisponível).

- **sistema:** Caminho B (issues donos #1, #2 e #4 abertas). CI verde. Sem conector Supabase: sem advisors, métricas de uso nem migrações. B-054 é um documento fora das pastas do Dev, por isso a ficha foi escrita pelo Produto no lugar do Dev, como indicou a CEO.
- **ceo:** Objetivo: B-054. Fecha o pedido dos donos (#2), não precisa de Supabase e tem prazo a 15 dez (D-015); o B-065 está bloqueado pela migração. Sem 2.º objetivo: os donos querem gastar pouco. Ciclo 33: B-017. Outro projeto: sim, mas já está decidido (limpeza de carro); hoje é só preparação, confirmação no ciclo 35 e fundação no 38.
- **produto:** Ficha escrita em docs/limpeza-carro/requisitos.md: 3 serviços com preços fictícios, 2 equipas com blocos de manhã e tarde e margem, cliente sem conta com link secreto, apagar 30 dias após o serviço, só a seco e em local privado, MVP em 3 fatias (só a 3 precisa de base de dados). Em aberto: antecedência para cancelar, expiração de pendentes, acesso à chave, condições legais, prazo de conservação e preços.
- **qa:** Bloqueado por uma linha: a ficha citava D-007 para o schema próprio, mas essa regra está na Constituição. Os 8 critérios passam; testes 99/99, validação e build OK.
- **produto:** Referência corrigida para a Constituição, e ficaram escritas as duas ressalvas (aviso da fatia 1; link secreto só no mesmo navegador nas fatias 1 e 2).
- **qa:** Aprovado: a referência a D-007 saiu e as duas ressalvas ficaram escritas.

## Retro
Correu bem: ficha entregue antes do prazo, sem base de dados, e a QA apanhou uma referência errada a uma decisão. Correu mal: continua sem conector Supabase, e o mercado.json chama D-007 a um candidato quando D-007 é outra decisão. Muda: confirmar os ids de decisões em decisoes.json antes de os citar.
