# Limpeza de carro ao domicílio — requisitos do MVP

Item B-054 · segmento S-7 · mercado F-12, F-13, F-14, O-10 · decisão D-015 · issue #2.
Autor: Tiago Sousa (Produto). Só documento: não há código. Nome do produto por decidir.

Tudo o que aqui são preços, durações, horários, equipas e prazos é **fictício** ou **proposta** para o MVP.

## 1. Utilizadores e problema

- **Cliente:** condutor urbano que quer o carro limpo à porta de casa ou do trabalho, em hora marcada.
  Dor (estimativa, S-7): perde tempo, não sabe o preço nem quando vêm, desconfia de quem mexe no carro.
- **Empresa:** uma só empresa de limpezas com equipa própria (não é marketplace). Precisa de receber
  pedidos que consegue cumprir e de ver a agenda do dia. É hipotética: ninguém é contactado.
- **Promessa:** preço visível, hora que a equipa cumpre, estado do pedido à vista.
- **Como sabemos que resultou:** os critérios da secção 8 passam e não é possível sobremarcar.

## 2. Jornadas

### Cliente (sem conta)

1. **Pedir:** escolhe serviço, dia e hora livre; indica nome próprio, telemóvel, morada, matrícula (opcional);
   confirma o local privado; envia.
2. **Receber:** vê o resumo (serviço, preço, dia, hora), o estado **Pendente** e um link secreto para o pedido.
   Não há SMS nem email: o cliente guarda o link.
3. **Ver estado:** abre o link e vê Pendente, Confirmado, Concluído ou Cancelado.
4. **Cancelar:** no mesmo link, antes da hora de início; a janela volta a ficar livre.
5. **Apagar:** no mesmo link, "Apagar os meus dados" (secção 5).

### Empresa (acesso reservado)

1. **Ver a agenda do dia:** pedidos por hora e equipa, com serviço, nome, telemóvel, morada, matrícula e estado.
2. **Confirmar** um pedido Pendente.
3. **Concluir** um pedido Confirmado.
4. **Cancelar** um pedido (recusa incluída). Avisar o cliente fica fora da app; este vê o estado no link.

Estados: `Pendente → Confirmado → Concluído`; `Pendente` ou `Confirmado → Cancelado`.
Concluído e Cancelado são finais.

## 3. Catálogo (preços e durações FICTÍCIOS)

| Serviço | O que inclui | Duração | Preço fictício |
|---|---|---|---|
| Exterior a seco | Carroçaria, vidros, jantes | 60 min | 20 € |
| Interior | Aspiração, tablier, vidros interiores | 60 min | 25 € |
| Completa a seco | Exterior e interior | 120 min | 40 € |

Um carro e um serviço por pedido. O preço mostrado é o total (sem taxa de deslocação) e leva a indicação
"preço fictício, demonstração". Nada se paga na app.

## 4. Janelas por capacidade

Parâmetros da demo (constantes num só sítio): 2 equipas (A e B); segunda a sábado; blocos 09:00–13:00 e
14:00–18:00; inícios de 30 em 30 min; 30 min de margem para deslocação depois de cada serviço;
marcação do dia seguinte até 14 dias à frente; uma só zona de serviço fictícia; hora de Portugal continental.

Regras:

1. O serviço (sem a margem) cabe inteiro num bloco. A margem pode passar para o almoço ou o fim do dia.
2. Cada pedido ocupa, na sua equipa, `[início, início + duração + 30 min[`.
3. Uma hora está livre se pelo menos uma equipa não tiver sobreposição. Atribui-se a primeira livre (A, depois B).
4. Pedidos Pendentes, Confirmados e Concluídos ocupam; Cancelados e apagados não.
5. A disponibilidade é revalidada ao gravar. Com dados partilhados, a validação é feita no servidor,
   de forma atómica: dois pedidos simultâneos para a última vaga dão um aceite e um recusado.
6. A app nunca promete "chegamos em X minutos" (F-12).

### Exemplo testável — segunda-feira, 15 de março de 2027

Já marcados: equipa A, Completa às 09:00 (ocupa 09:00–11:30); equipa B, Exterior às 10:00 (ocupa 10:00–11:30).

| Passo | Resultado esperado |
|---|---|
| Horas para Exterior (60 min) | Manhã: 11:30 e 12:00. Tarde: de 14:00 a 17:00 |
| Horas para Completa (120 min) | Manhã: nenhuma. Tarde: de 14:00 a 16:00 |
| Marcar Exterior às 11:30 | Aceite, equipa A |
| Marcar outro Exterior às 11:30 | Aceite, equipa B |
| Terceiro Exterior às 11:30 | Recusado; 11:30 e 12:00 deixam de aparecer |
| Cancelar o das 10:00 (equipa B), partindo do estado inicial | Exterior passa a ter também 09:00 a 11:00 |

## 5. Privacidade

Morada e telemóvel são dados pessoais (F-13). Proposta do MVP:

| Dado | Obrigatório | Para quê |
|---|---|---|
| Nome próprio | sim | identificar o cliente à chegada |
| Telemóvel | sim | contacto sobre o serviço |
| Morada (com indicação do lugar) | sim | onde fazer o serviço |
| Matrícula | não | reconhecer o carro |

- **Não se pede:** apelido, email, NIF, pagamentos, fotografias, localização GPS, códigos de acesso.
- **Quem vê:** a empresa (conta autenticada) vê os dados dos pedidos; o cliente vê o seu pelo link secreto.
  O público vê apenas horas livres ou ocupadas, sem saber de quem.
- **Links:** levam só um código aleatório, sem dados pessoais. A página do link não mostra morada,
  telemóvel nem matrícula completos.
- **Conservação:** o pedido é apagado 30 dias após o dia do serviço, seja qual for o estado.
- **Apagar:** o cliente pode apagar a qualquer momento; se o pedido estiver ativo, é cancelado e a janela liberta-se.
  Depois de apagar, o link responde "pedido não encontrado". A empresa também pode apagar.
- **Aviso no formulário**, junto ao botão de envio: que dados se guardam, para quê, durante quanto tempo e
  como apagar, com ligação à página de privacidade.
- **Demo:** só dados fictícios. Aviso visível em todos os ecrãs: "Demonstração. Não é um serviço real:
  não introduza dados verdadeiros." Há um botão "Preencher com exemplo".
- **Agenda na demo pública:** nunca mostra a visitantes dados escritos por outras pessoas. A vista de empresa
  para portfólio usa só dados fictícios e o que o próprio visitante criou no seu navegador.

## 6. Local e tipo de lavagem

O MVP só oferece **lavagem a seco** (sem escorrimento de água) e **só em local privado** (garagem ou parque
privado, com autorização quando for preciso). Não há serviço na via pública.

Texto a mostrar antes de enviar: "Lavamos a seco e apenas em local privado. Não lavamos na via pública.
Confirme que tem um local privado e autorização para o usar." Caixa de confirmação obrigatória.

Origem: F-14 regista, citando o Postal (1 out 2025), que lavar viaturas na via pública pode ser infração.
Está marcado como estimativa a validar; este documento não é parecer jurídico.

## 7. Âmbito e fatias

**Fora de âmbito:** pagamentos e subscrições; contacto com operadores ou empresas reais; dados reais de clientes;
limpeza de casa; marketplace; SMS, email e notificações; mapas e cálculo de rotas; reagendar (cancela-se e
pede-se de novo); edição do catálogo, equipas e horários na app.

| Fatia (1 ciclo cada) | Entrega | Base de dados |
|---|---|---|
| 1. Marcar | Catálogo, módulo de janelas com testes, formulário, avisos, página de privacidade | Não: dados no navegador |
| 2. Gerir (local) | Link do pedido, cancelar, apagar, agenda do dia, confirmar e concluir; purga aos 30 dias ao abrir | Não |
| 3. Partilhar | Tabelas com RLS, marcação atómica no servidor, login da empresa, purga no servidor | **Sim** (Constituição: schema próprio no projeto `barraca`) |

Na fatia 1, o aviso do formulário não promete o prazo de conservação nem o apagar, que só chegam na fatia 2.
Nas fatias 1 e 2, o link secreto só abre no mesmo navegador onde o pedido foi criado.

Sem o conector Supabase fazem-se as fatias 1 e 2, que dão uma demo completa num só navegador. A fatia 3 espera;
até lá a app diz que os pedidos não saem do aparelho e não há capacidade partilhada entre clientes.
O CTO define o modelo de dados antes da fatia 3. Calendário (D-015): confirmação no ciclo 35, fundação no ciclo 38.

## 8. Critérios de aceitação

Fatia 1:
1. O catálogo mostra os 3 serviços com duração, preço e a indicação de preço fictício.
2. O exemplo da secção 4 passa em testes automáticos, incluindo a recusa do terceiro pedido.
3. Não aparecem domingos, o próprio dia, datas a mais de 14 dias nem serviços que ultrapassem o bloco.
4. Sem nome, telemóvel, morada ou confirmação de local privado, o pedido não é enviado e o erro diz porquê.
5. O aviso de demonstração e o texto da secção 6 estão visíveis; a página de privacidade abre do formulário.

Fatia 2:
6. O link mostra o estado atual e não revela morada, telemóvel nem matrícula completos.
7. Cancelar liberta a janela; depois da hora de início o cliente já não consegue cancelar.
8. Apagar remove os dados do armazenamento e o link passa a "pedido não encontrado".
9. A agenda do dia ordena por hora e equipa e só permite as transições de estado da secção 2.
10. Um pedido com mais de 30 dias sobre o serviço deixa de existir.

Fatia 3:
11. Sem login da empresa não é possível ler nomes, telemóveis, moradas ou matrículas (teste de RLS).
12. Dois pedidos simultâneos para a última vaga: só um é aceite.
13. O cliente só lê, cancela ou apaga o pedido cujo código tem.

Em todas: mobile-first, PT-PT e WCAG 2.1 AA.

## 9. Perguntas em aberto

1. Há antecedência mínima para o cliente cancelar? Proposta atual: até à hora de início.
2. Um pedido Pendente nunca confirmado deve expirar e libertar a janela? Hoje ocupa até ser cancelado.
3. Como se entrega o acesso ao carro e a chave no serviço de interior? A app não regista nada sobre isto.
4. A lavagem a seco em local privado chega, ou há outras condições legais (condomínios, parques de empresa)? Por validar.
5. O prazo de 30 dias e o texto de privacidade são adequados a um caso real? Por validar; não é parecer jurídico.
6. Como se cria a conta da empresa na fatia 3, e exige alguma ação dos donos no Supabase?
7. Numa versão partilhada pública, como travar pedidos falsos que encham a agenda, e dados reais escritos apesar do aviso?
8. Os preços e durações fictícios são plausíveis para o portfólio? (O-10 regista preços públicos de referência.)
