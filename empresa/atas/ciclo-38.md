# Ciclo 38 (2026-12-17): B-071 (fundação da limpeza de carro: Brilho à Porta)

## Estado
CI verde; issues donos #1, #2 e #4 abertas; Supabase não consultado (conector indisponível).

- **sistema:** Ciclo 38, caminho B (issues donos #1, #2 e #4 abertas). CI verde. Sem conector Supabase: sem advisors nem sinais de uso.
- **ceo:** Objetivo: B-071, só a fundação (scaffold, catálogo de 3 serviços, lógica das janelas com testes, aviso de demonstração); responde à issue #2 e põe um segundo mercado (O-10, S-7) visível no portfólio. Sem 2.º objetivo. Próximo (ciclo 39): fechar o B-071 (formulário, critérios 3 a 5, privacidade); o B-072 passa para o 40. Começamos outro projeto? Sim, é este, já decidido (D-015/D-016), e não abrimos mais nenhum. Turno Certo: não declaro v1.0; MVP fechado, sem pedir os 3 ciclos extra, continua até ao limite de 10 da v1.0, com o B-042 em fila.
- **dev:** Fundação feita em apps/brilho-a-porta/ (catálogo, janelas.js puro, aviso, testes unitário e e2e). Nome provisório 'Brilho à Porta', não verificado contra marcas reais. 120/120 testes, validar, build, smoke e e2e passam. Riscos: a página nova não está na lista do smoke; janelas.js falha com um serviço desconhecido num pedido guardado; horários ainda não aparecem na página. A montra passou a respeitar um campo 'artigo' no botão.
- **qa:** APROVADO, os 7 critérios passam (contraste revisto à mão, sem auditoria automática WCAG). Não bloqueante: a app nova não está em smoke.mjs, na lista HTML de validar.mjs nem em alvos-toque; a montra diz 'Abrir a Turno Certo' (já era assim); falta ligação da app à montra; o aviso de demonstração está fora de landmark; a confirmação de 'local privado' entra com o formulário.

## Resultado
Concluído e aprovado pela QA à primeira. Próximo objetivo (ciclo 39): Fechar o B-071 (formulário, validações, gravação local, confirmação e privacidade).

## Retro
Correu bem: a fundação passou à primeira na QA e sem base de dados. Correu mal: continua sem conector Supabase e a app nova ficou fora do smoke e do validar. Muda: no ciclo 39, fechar o B-071 com formulário e privacidade.
