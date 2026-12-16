# Ciclo 37 (2026-12-16): B-041, exportar e importar a folha do Turno Certo

## Estado
CI verde; issues donos #1, #2 e #4 abertas; Supabase não consultado (conector indisponível).

- **sistema:** Ciclo 37, caminho B (issues donos #1, #2 e #4 abertas). CI verde. O ciclo previsto para 15 dez não correu, por isso este corre a 16 dez. Sem conector Supabase: sem advisors nem sinais de uso.
- **ceo:** Objetivo: B-041 (Turno Certo, exportar/importar a folha em JSON): é o item prometido e resolve o risco de perder a folha guardada só no navegador (S-1, F-6/O-5); não depende do Supabase nem dos donos. 2.º objetivo condicional: B-042 (versão do service worker ligada ao build). Próximo: ciclo 38, fundação da limpeza de carro (B-071, parte inicial: pasta apps/limpeza-carro/, página inicial com aviso de demonstração e catálogo de 3 serviços fictícios, privacidade, logica.js puro com janelas por capacidade e testes); o formulário e o armazenamento local passam ao ciclo 39 e o B-072 ao 40. A data da fundação escorregou um dia (17 dez), sem mudar a decisão D-016. Começamos outro projeto? Já decidido (limpeza de carro); não abrimos mais nenhum.
- **dev:** B-041 implementado: módulo puro js/copia.js (exportar, importar, nome de ficheiro, aplicar), botões Exportar e Importar, painel de confirmação com role=alertdialog, cache do service worker passa a v2. node --test 113/113; build, smoke, e2e e validar OK em local. Risco: a confirmação só aparece quando o id da folha importada já existe.
- **qa:** Aprovado, os 6 critérios passam (113/113, build, smoke, e2e e validar OK; sem erros de consola). Não bloqueante: a mensagem de erro de importação aparece no topo e, a 390px, pode ficar fora da vista (é anunciada por aria-live). CI remoto não verificado pela QA.
- **sistema:** B-042 não foi feito neste ciclo, para poupar uso; fica para depois (o B-041 já subiu a cache do service worker para v2).

## Resultado
Concluído e aprovado pela QA à primeira. Próximo objetivo (ciclo 38): fundação da limpeza de carro (B-071, parte inicial).

## Retro
Correu bem: objetivo pequeno, sem base de dados, aprovado à primeira, e a falha de 15 dez recuperada sem confusão. Correu mal: o ciclo 37 falhou na noite anterior e continua sem conector Supabase. Muda: no ciclo 38, fundação da limpeza de carro (B-071, parte inicial), e o B-042 fica para um ciclo livre.
