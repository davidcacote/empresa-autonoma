// Brilho à Porta, fatia 2 (B-072), critérios 6 a 10: link do pedido, cancelar, apagar, agenda e purga.
import { chromium, iniciarServidor, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };
const consolas = [];
const externos = [];
const MORADA = 'Rua Inventada, 1, garagem do prédio, lugar 3';

async function contextoEm(instante) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  await ctx.clock.setFixedTime(new Date(instante));
  return ctx;
}
async function abrir(ctx, url) {
  const page = await ctx.newPage();
  consolas.push(vigiarErros(page));
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) externos.push(r.url()); });
  await page.goto(base + url);
  await page.waitForSelector('[data-pronto="sim"]');
  return page;
}
const semScroll = async (p, onde) => afirmar(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `scroll horizontal a 360 px (${onde})`);
const horas = (p) => p.locator('#hora option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
async function marcar(p, data, hora, servico = 'exterior') {
  await p.selectOption('#servico', servico);
  await p.selectOption('#data', data);
  await p.selectOption('#hora', hora);
  await p.click('#exemplo');
  await p.check('#local');
  await p.getByRole('button', { name: 'Enviar pedido' }).click();
  await p.waitForSelector('#confirmacao:not([hidden])');
  return p.locator('#ligacao-pedido').getAttribute('href');
}
const hash = (url) => url.slice(url.indexOf('#'));

// Dia 10 de março de 2027: marcam-se 3 pedidos (A 09:00 e B 09:00, mais um à tarde).
const ctx = await contextoEm('2027-03-10T12:00:00Z');
const form = await abrir(ctx, '/brilho-a-porta/');
const l1 = await marcar(form, '2027-03-15', '11:30');
await form.click('#outro');
const l2 = await marcar(form, '2027-03-15', '09:00', 'completa');
await form.click('#outro');
const l3 = await marcar(form, '2027-03-15', '11:30');
afirmar(/\/brilho-a-porta\/pedido\.html#[0-9a-f]{32}$/.test(l1) && l1 !== l2, `link inesperado: ${l1}`);
afirmar(await form.locator('#confirmacao').innerText().then((t) => /só abre neste navegador/i.test(t)), 'confirmação sem aviso de que o link só abre neste navegador');

// Critério 6: o link mostra o estado e não revela dados completos.
const ped = await abrir(ctx, l1.replace(base, ''));
const texto = await ped.locator('body').innerText();
afirmar(await ped.locator('#estado').innerText() === 'Pendente', 'estado do pedido em falta');
for (const [nome, valor] of [['morada', MORADA], ['morada (parte)', 'Rua Inventada'], ['telemóvel', '900 000 000'], ['telemóvel (junto)', '900000000'], ['matrícula', 'AA-00-AA']]) {
  afirmar(!texto.includes(valor), `a página do link revela ${nome}`);
}
afirmar(/Exterior a seco/.test(texto) && /15 de março/.test(texto) && /11:30/.test(texto), 'resumo do pedido incompleto');
await semScroll(ped, 'pedido');

// Só abre no mesmo navegador.
const outro = await contextoEm('2027-03-10T12:00:00Z');
const estranho = await abrir(outro, l1.replace(base, ''));
afirmar(await estranho.getByRole('heading', { name: 'Pedido não encontrado' }).isVisible(), 'o link abriu noutro navegador');
afirmar(!(await estranho.locator('body').innerText()).includes('Exterior a seco'), 'o outro navegador viu o pedido');
afirmar(await outro.newPage().then(async (p) => { await p.goto(base + '/brilho-a-porta/pedido.html#'); return p.getByRole('heading', { name: 'Pedido não encontrado' }).isVisible(); }), 'link vazio não dá "não encontrado"');

// Critério 9: a agenda, por hora e equipa, e só as transições permitidas.
const ag = await abrir(ctx, '/brilho-a-porta/agenda.html');
await ag.selectOption('#dia', '2027-03-15');
const titulos = await ag.locator('#agenda li h2').allInnerTexts();
afirmar(titulos.join('|') === '09:00 · Equipa A · Completa a seco|11:30 · Equipa A · Exterior a seco|11:30 · Equipa B · Exterior a seco', `ordem da agenda: ${titulos.join('|')}`);
const primeiro = ag.locator('#agenda li').first();
afirmar(/Rua Inventada/.test(await primeiro.innerText()) && /900 000 000/.test(await primeiro.innerText()), 'a agenda não mostra os dados do pedido');
const nomesBotoes = async (li) => li.getByRole('button').allInnerTexts();
afirmar((await nomesBotoes(primeiro)).join() === 'Confirmar,Cancelar', 'Pendente devia oferecer Confirmar e Cancelar');
await primeiro.getByRole('button', { name: /^Confirmar/ }).click();
afirmar(/Confirmado/.test(await ag.locator('#agenda li').first().innerText()), 'não passou a Confirmado');
afirmar((await nomesBotoes(ag.locator('#agenda li').first())).join() === 'Concluir,Cancelar', 'Confirmado devia oferecer Concluir e Cancelar');
await ag.locator('#agenda li').first().getByRole('button', { name: /^Concluir/ }).click();
afirmar(/Concluído/.test(await ag.locator('#agenda li').first().innerText()), 'não passou a Concluído');
afirmar((await nomesBotoes(ag.locator('#agenda li').first())).length === 0, 'Concluído é final: não devia ter botões');
await semScroll(ag, 'agenda');
const pequenos = await ag.locator('button, a, select').evaluateAll((es) => es.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim()));
afirmar(pequenos.length === 0, `alvos de toque pequenos na agenda: ${pequenos}`);

// Critério 7: cancelar liberta a janela (o pedido l3 está na equipa B, às 11:30).
await ped.goto(base + l3.replace(base, ''));
await ped.reload();
await ped.getByRole('button', { name: 'Cancelar pedido' }).click();
afirmar(await ped.locator('#estado').innerText() === 'Cancelado', 'não ficou Cancelado');
afirmar(await ped.getByRole('button', { name: 'Cancelar pedido' }).isHidden(), 'Cancelado ainda oferece cancelar');
await form.reload();
await form.waitForSelector('[data-pronto="sim"]');
await form.selectOption('#data', '2027-03-15');
afirmar((await horas(form)).includes('11:30'), 'a janela das 11:30 não foi libertada');

// Critério 7: depois da hora de início já não se cancela (11:30 de 15 de março).
await ctx.clock.setFixedTime(new Date('2027-03-15T11:30:00Z'));
await ped.goto(base + l1.replace(base, ''));
await ped.reload();
afirmar(await ped.getByRole('button', { name: 'Cancelar pedido' }).isHidden(), 'ofereceu cancelar depois do início');
afirmar(/Já não é possível cancelar/.test(await ped.locator('#aviso-cancelar').innerText()), 'sem explicação de que já não se cancela');

// Critério 8: apagar remove os dados e o link passa a "não encontrado".
await ctx.clock.setFixedTime(new Date('2027-03-10T12:00:00Z'));
await ped.goto(base + l1.replace(base, ''));
await ped.reload();
await ped.getByRole('button', { name: 'Apagar os meus dados' }).click();
afirmar(await ped.getByRole('button', { name: 'Sim, apagar' }).isVisible(), 'sem confirmação antes de apagar');
await ped.getByRole('button', { name: 'Sim, apagar' }).click();
afirmar(await ped.getByRole('heading', { name: 'Pedido não encontrado' }).isVisible(), 'depois de apagar não diz "não encontrado"');
await ped.reload();
afirmar(await ped.getByRole('heading', { name: 'Pedido não encontrado' }).isVisible(), 'depois de recarregar o link volta a existir');
afirmar(!(await ped.evaluate(() => localStorage.getItem('brilho-a-porta:pedidos'))).includes(hash(l1).slice(1)), 'código apagado ainda gravado');
await form.reload();
await form.waitForSelector('[data-pronto="sim"]');
await form.selectOption('#data', '2027-03-15');
afirmar((await horas(form)).includes('11:30'), 'depois de apagar, a janela não ficou livre');

// Critério 10: mais de 30 dias sobre o serviço, o pedido é purgado ao abrir.
await ctx.clock.setFixedTime(new Date('2027-04-14T12:00:00Z'));
await ped.goto(base + l2.replace(base, ''));
await ped.reload();
afirmar(await ped.locator('#estado').innerText() === 'Concluído', 'no 30.º dia o pedido ainda devia existir');
await ctx.clock.setFixedTime(new Date('2027-04-15T12:00:00Z'));
await ped.reload();
afirmar(await ped.getByRole('heading', { name: 'Pedido não encontrado' }).isVisible(), 'pedido com mais de 30 dias não foi purgado');
afirmar(await ped.evaluate(() => localStorage.getItem('brilho-a-porta:pedidos')) === '[]', 'a purga não limpou o armazenamento');

afirmar(externos.length === 0, `pedidos externos: ${externos.join(' | ')}`);
const erros = consolas.flatMap((c) => c());
afirmar(erros.length === 0, `erros na consola: ${erros.join(' | ')}`);

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E Brilho à Porta (gerir) falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E Brilho à Porta (gerir) OK');
