# Ciclo 25 (2026-12-03)

## Estado
- CI da main verde, 0 festas reais. Supabase com escrita; âmbito do Dev alargado a site/ e .github/workflows/.

## Objetivos (CEO)
B-021 (grupos com jovens) e B-049/B-017. Próximo: B-028. Outro projeto: ainda não (Turno Certo por fechar; limpeza de carro no ciclo 28).

## Resultado
- B-021 feito: migração aditiva 20261203100000 aplicada, RPC inscrever_grupo, UI e testes (92 unitários, e2e, segurança 35/35, concorrência). QA aprovou.
- B-049 feito.
- B-017 não feito: sem acesso a gh api de actions/* para confirmar versões Node 24.
- Advisors: avisos novos por inscrever_grupo e tg_inscricao_*; sem revoke (ADR-004).

## Retro
Correu bem: B-021 à primeira volta. Correu mal: B-017 por falta de confirmação das versões. Muda: ciclo 26 faz o B-028.
