# Ciclo 26 (2026-12-04)

- **sistema:** Caminho B (há issues donos abertas). CI verde, 0 festas reais, advisors sem novidades face ao ciclo 25.
- **ceo:** Objetivos: B-028 (confiança, F-5) e, se couber, B-017. Validação do texto pela CTO. Próximo: B-052. Outro projeto: não, agora não; limpeza de carro só depois de 15 de dezembro.
- **dev:** B-028 feito com e2e novo; todos os testes locais a verde. Lacunas listadas: contacto, conservação, apagar festa, cancelar que ignora false.
- **cto:** Não aprovado: texto errado sobre apagamento (há um cron diário em produção) e P1: inscrever_grupo viva refere uma tabela inexistente e os triggers contam sempre 1 vaga. O B-021 não devia estar como feito.
- **cto:** Entreguei a migração aditiva, provada em Postgres local. A prova na BD real em transação com rollback foi recusada pelo classificador de permissões; não repeti.
- **dev:** Correções de texto aplicadas e testes novos: segurança 38/38, e2e ok.
- **qa:** A e B aprovados. Defeito confirmado ao vivo. Observação: grants de escrita e TRUNCATE para anon/authenticated em produção.
- **cto:** APROVADO, pressupondo que a migração é aplicada antes do push.
- **sistema:** Migração aplicada; confirmado por SELECT que as três funções já não referem a tabela inexistente e contam os jovens.

## Retro
Correu bem: a revisão da CTO apanhou uma avaria em produção e corrigiu-a no mesmo ciclo. Correu mal: o B-021 foi dado como feito sem o esquema de produção coincidir com o do repositório. Muda: tratar a paridade (B-058, P1) com prioridade e confirmar migrações na BD viva.
