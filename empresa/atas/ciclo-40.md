# Ciclo 40 (2026-12-19): B-072 (Brilho à Porta, fatia 2: gerir, local)

## Estado
CI verde; issues donos #1, #2 e #4 abertas (sem novidades); Supabase não consultado (conector indisponível).

- **sistema:** Ciclo 40, caminho B (issues donos #1, #2 e #4 abertas, sem novidades). CI verde. Sem conector Supabase: sem advisors nem sinais de uso.
- **ceo:** Objetivo: B-072, fechar a jornada do Brilho à Porta (ver, cancelar, apagar, agenda do dia, purga aos 30 dias). É o único P2 que se faz sem Supabase; responde a F-13 e F-12. Próximo: B-074 (smoke/validar do Brilho). Começamos outro projeto? Não neste ciclo; reavaliar na reunião de mercado do ciclo 42.
- **dev:** B-072 implementado: pedido.html (estado mascarado, cancelar, apagar), agenda.html (por hora e equipa, só transições permitidas), gestao.js, purga aos 30 dias, aviso do formulário e privacidade atualizados. 133 testes, build, validar, smoke e e2e passam. Riscos: a empresa não apaga pedidos na agenda; cancelar só estritamente antes do início; pedidos da fatia 1 ganham id ao abrir.
- **sistema:** Acrescentei em scripts/smoke.mjs e scripts/validar.mjs as duas páginas novas, como o Dev indicou.
- **qa:** APROVADO: critérios 6 a 10 passam com evidência; 133 testes, build, validar, smoke (11 páginas) e 18 e2e verdes; screenshots a 390px e 1280px sem scroll horizontal. Observações não bloqueantes: a agenda mostra dados completos (vista da empresa); a purga só corre ao abrir uma página.

## Resultado
Concluído e aprovado pela QA à primeira. Próximo objetivo (ciclo 41): B-074.

## Retro
Correu bem: aprovado à primeira, sem base de dados. Correu mal: o Dev continua sem acesso a scripts/, e o Supabase está indisponível. Muda: ciclo 41 fecha a qualidade do MVP (B-074) antes da revisão do ciclo 42.
