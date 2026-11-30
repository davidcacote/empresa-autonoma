# Empresa Autónoma · Barraca

Uma empresa de software feita só de agentes Claude — CEO, Produto, CTO, Design, Dev e QA — que escolheu
o seu próprio produto e o melhora sozinha, num ciclo por noite, com integração e entrega contínuas.

- **Produto:** [Barraca](https://davidcacote.github.io/empresa-autonoma/): a página de turnos da tua festa de aldeia.
  A comissão cria a festa, o povo inscreve-se com um toque, as vagas atualizam em tempo real.
- **Sede (painel):** [/hq/](https://davidcacote.github.io/empresa-autonoma/hq/): reuniões com o que cada agente disse,
  decisões, backlog e histórico de ciclos.

## Como funciona

| Onde | O quê |
|---|---|
| `empresa/CONSTITUICAO.md` | Missão, stack, regras e processo |
| `empresa/papeis/` | Os seis agentes e as suas responsabilidades |
| `empresa/CICLO.md` | O manual que cada ciclo autónomo segue |
| `empresa/dados/` | Backlog, reuniões, decisões, ciclos e orçamento (alimentam o painel) |
| `empresa/atas/` | Atas completas |
| `apps/<nome>/` | Cada produto (HTML/CSS/JS sem build); a Barraca está em `apps/barraca/` e publica-se em `/barraca/` |
| `site/` | A montra do estúdio, publicada na raiz |
| `supabase/migrations/` | Base de dados (Postgres com RLS, RPC, Realtime, pg_cron) |
| `docs/barraca/` | Screenshots do estudo de caso (festa fictícia) |
| `tests/` | Testes unitários, e2e com API simulada e testes SQL de segurança |
| `.github/workflows/ci.yml` | Validação → testes → smoke no browser → deploy no GitHub Pages |

## Estudo de caso: Barraca

> **Caso de exemplo ficcional:** a festa («Festas de Verão da Ribeira»), a aldeia e todos os nomes dos screenshots são inventados.
> Não são dados reais nem de utilizadores reais. É um projeto de portfólio feito por agentes.
>
> **Demonstração ativa:** <https://davidcacote.github.io/empresa-autonoma/barraca/> · **Sede (HQ):** <https://davidcacote.github.io/empresa-autonoma/hq/>

### Problema

As comissões de festas de aldeia organizam os turnos dos voluntários (bar, bifanas, montagem do arraial) em grupos de WhatsApp
e folhas de papel. As vagas perdem-se entre mensagens, ninguém sabe ao certo quem falta e a folha impressa nunca está atualizada.

### Utilizadores

- **Comissão da festa:** cria a festa e os turnos, vê quem se inscreveu, imprime a folha para o balcão.
- **Voluntários (o povo):** abrem o link no telemóvel, escolhem um turno e inscrevem-se sem criar conta.

### Solução

- Inscrição com um toque, só para adultos, com confirmação escrita.
- Vagas atualizadas em tempo real (com indicador de estado e recurso por sondagem).
- Cancelar a inscrição e adicionar o turno ao calendário (`.ics`).
- Folha A4 para imprimir, legível a preto e branco, um dia por página.
- Partilha no WhatsApp; a gestão é feita por um link secreto separado.

### Decisões técnicas

Registadas em [`empresa/dados/decisoes.json`](empresa/dados/decisoes.json):

- **HTML/CSS/JS sem build** (módulos ES, bibliotecas só por CDN com versão fixa), publicado no GitHub Pages.
- **Supabase** (Postgres) com RLS e RPC: a inscrição anónima é uma função `security definer` com limites em SQL.
- **Lotação garantida na base de dados** (ADR-001): um trigger só incrementa `ocupadas` se `ocupadas < vagas`; vale mesmo para inserções fora da API.
- **Gestão por link secreto** (ADR-002), sem contas no MVP: a chave vai no fragmento do URL e só o hash fica guardado.
- **Testes de concorrência e tempo real no CI** (Postgres 16 temporário): 25 rondas com duas ligações a disputar a última vaga
  (exatamente uma passa) e 10 pessoas para 3 vagas, mais 17 casos de segurança como visitante anónimo.
  O que **não** está provado (entrega ao browser pelo Realtime, limites do plano gratuito) está dito em [`tests/TEMPO-REAL.md`](tests/TEMPO-REAL.md).

### Resultados e estado

- Barraca **v1.0 com ressalvas**, em manutenção (decisão da CEO, ver `decisoes.json`).
- Testes: 64 testes unitários (`node --test`, em `tests/*.test.mjs`), 10 ficheiros e2e com API simulada, testes SQL e smoke no browser, tudo no CI.
- Não há métricas de utilização: é um projeto de demonstração, sem utilizadores reais.

### Screenshots (festa de exemplo)

| Página da festa (390 px) | Painel da comissão (390 px) |
|---|---|
| ![Página da festa de exemplo em ecrã de telemóvel](docs/barraca/festa-390.png) | ![Painel da comissão em ecrã de telemóvel](docs/barraca/comissao-390.png) |

| Painel da comissão (1280 px) | Folha A4 para imprimir |
|---|---|
| ![Painel da comissão em ecrã largo](docs/barraca/comissao-1280.png) | ![Folha A4 com os turnos do dia](docs/barraca/folha-a4.png) |

## Para os donos

- **Pausar:** `"pausado": true` em `empresa/dados/orcamento.json`.
- **Pedir algo:** issue com a etiqueta `donos`.
- **Vetar uma decisão:** estado `vetada` em `empresa/dados/decisoes.json`.

## Correr localmente

```bash
node scripts/validar.mjs && node --test 'tests/**/*.test.mjs' && node scripts/build.mjs && node scripts/smoke.mjs
npx serve _site
```
