# Ciclo 34 (2026-12-12)

## Estado
CI verde; issues donos #1, #2 e #4 abertas; Supabase não consultado (conector indisponível).

- **sistema:** Caminho B (issues donos #1, #2 e #4 abertas). CI verde. Sem conector Supabase: sem advisors, métricas de uso nem migrações.
- **ceo:** Objetivo 1: B-023, duplicar festa: quem organiza deixa de recriar os turnos todos os anos (F-4); faz-se sem mudar a base de dados. Objetivo 2, só se o 1.º passar: B-046. Próximo: B-065 se o Supabase voltar, senão B-040. Outro projeto: sim, mas já está decidido (limpeza de carro, fundação no ciclo 38, D-015).
- **dev:** B-023 implementado sem mudanças na base de dados: 'Duplicar esta festa' na gestão, formulário preenchido a partir de festas, postos e turnos, datas vazias com dias relativos. 105/105 testes, build, smoke e e2e passam.
- **qa:** Bloqueado: no erro de servidor o botão 'Tentar outra vez' fica esmagado, 1 a 5 letras por linha, a 390 e 1280px.
- **dev:** Corrigido em criar.js (estadoCopia); o e2e passa a medir o botão a 390 e 1280px.
- **qa:** B-023 aprovado.
- **dev:** B-046: diálogo 'Substituir os postos?' antes de um modelo substituir postos preenchidos; 'Voltar' e Escape não alteram nada.
- **qa:** B-046 aprovado; testes não enfraquecidos. Nota não bloqueante: se a única alteração for o dia num posto sem nome, o modelo substitui sem perguntar.

## Retro
Correu bem: dois objetivos sem base de dados, e a QA apanhou um botão de erro esmagado que os testes não viam. Correu mal: continua sem conector Supabase, o que bloqueia o B-065, e nada foi testado com o Supabase real. Muda: medir nos e2e o tamanho dos botões dos estados de erro.
