# Ciclo 30 (2026-12-08)

## Estado
CI verde; issues donos #1, #2 e #4 abertas; Supabase não consultado (conector indisponível).

- **sistema:** Caminho B (issues donos #1, #2 e #4 abertas, sem respostas novas). CI verde. O conector Supabase não estava disponível nesta sessão: sem advisors, sem métricas de uso e sem migrações. Um só objetivo, como pede a tarefa agendada.
- **ceo:** Objetivo: B-052. Com 0 festas reais, dar aos donos algo que se reencaminha em 30 segundos pelo WhatsApp é o que mais pode levar a Barraca à primeira comissão (S-1, O-5). Próximo: B-064. Outro projeto: não; o Turno Certo ainda está em MVP e acaba primeiro.
- **dev:** divulgar.html com três mensagens, botão copiar, QR estático e link da demo; testes novos. Unitários 99/99, build, smoke e e2e OK. QR lido pelo OpenCV; não testado com a câmara de um telemóvel nem aberta a demo em produção.
- **qa:** Bloqueado só pelo critério 4: a mensagem para pais dizia que o nome fica visível a quem abrir a página, mas a leitura é pública.
- **dev:** Textos corrigidos. Também ajustei o e2e da Placa Certa, que falhou 2 vezes em 4 por ler o URL cedo demais; agora espera pelo URL até 5 s.
- **qa:** Aprovado. O teste da Placa Certa não ficou enfraquecido em substância (a única folga é aceitar uma limpeza atrasada em menos de 5 s). A demo em produção não foi verificada.

## Retro
Correu bem: B-052 entregue e a QA apanhou uma frase enganadora sobre a privacidade dos nomes. Correu mal: sem conector Supabase não houve advisors nem métricas de uso, e um e2e da Placa Certa era intermitente. Muda: textos sobre dados confirmam-se contra dados.html antes de irem para a QA.
