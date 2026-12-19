// Brilho à Porta, fatia 1 (B-071; o aviso passou a indicar conservação e apagar na fatia 2, B-072): 360 px, catálogo, avisos, validações, marcação local e recusa do 3.º pedido.
import { chromium, iniciarServidor, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };
const AVISO = 'Demonstração. Não é um serviço real: não introduza dados verdadeiros.';
const LOCAL = 'Lavamos a seco e apenas em local privado. Não lavamos na via pública. Confirme que tem um local privado e autorização para o usar.';

const contexto = await browser.newContext({ viewport: { width: 360, height: 740 } });
await contexto.clock.setFixedTime(new Date('2027-03-10T12:00:00Z'));
const externos = [];
const consolas = [];
async function abrir(ctx = contexto) {
  const page = await ctx.newPage();
  consolas.push(vigiarErros(page));
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) externos.push(r.url()); });
  await page.goto(base + '/brilho-a-porta/');
  await page.waitForSelector('[data-pronto="sim"]');
  return page;
}
const semScroll = async (p, onde) => afirmar(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `scroll horizontal a 360 px (${onde})`);
const horas = (p) => p.locator('#hora option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
async function preencher(p) {
  await p.selectOption('#data', '2027-03-15');
  await p.selectOption('#hora', '11:30');
  await p.click('#exemplo');
  await p.check('#local');
}
const enviar = (p) => p.getByRole('button', { name: 'Enviar pedido' }).click();

const page = await abrir();
await semScroll(page, 'formulário');
const itens = page.locator('#catalogo li');
afirmar(await itens.count() === 3, 'esperados 3 serviços');
for (const t of await itens.allInnerTexts()) {
  afirmar(/Duração: (60|120) minutos/.test(t) && /\d+ €/.test(t) && t.includes('preço fictício'), `cartão incompleto: ${t}`);
}
afirmar(await page.getByText(AVISO).isVisible(), 'aviso de demonstração em falta');
afirmar(await page.getByText(LOCAL).isVisible(), 'texto do local privado em falta');
const aviso = await page.locator('.privacidade').innerText();
afirmar(/30 dias depois do dia do serviço/.test(aviso) && /Apagar os meus dados/.test(aviso), 'o aviso do formulário não indica prazo de conservação e como apagar');

const datas = await page.locator('#data option').evaluateAll((o) => o.map((x) => x.value));
afirmar(datas.length === 12 && datas[0] === '2027-03-11' && datas.at(-1) === '2027-03-24' && !datas.includes('2027-03-14'), `datas erradas: ${datas}`);
await page.selectOption('#servico', 'completa');
afirmar(!(await horas(page)).includes('11:30'), 'Completa às 11:30 ultrapassa o bloco');
await page.selectOption('#servico', 'exterior');

// Vazio: não grava, diz porquê e leva o foco ao resumo.
await enviar(page);
const resumo = await page.locator('#erros').innerText();
for (const parte of [/nome/, /telemóvel/, /morada/, /local privado/, /hora/]) afirmar(parte.test(resumo), `erro em falta: ${parte}`);
afirmar(await page.evaluate(() => document.activeElement.id === 'erros'), 'foco não foi para o resumo de erros');
afirmar(await page.getAttribute('#nome', 'aria-invalid') === 'true', 'nome sem aria-invalid');
afirmar(await page.evaluate(() => localStorage.length) === 0, 'gravou um pedido inválido');
await semScroll(page, 'erros');

// Só falta a confirmação do local privado.
await preencher(page);
await page.uncheck('#local');
await enviar(page);
afirmar((await page.locator('#erros li').allInnerTexts()).join() === 'Confirme que tem um local privado e autorização para o usar.', 'sem a caixa devia falhar só por isso');

const pequenos = await page.locator('form :is(input:not([type="checkbox"]), select, textarea, button, a, label.caixa)').evaluateAll((es) =>
  es.filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).map((e) => e.id || e.textContent.trim()));
afirmar(pequenos.length === 0, `alvos de toque pequenos: ${pequenos}`);

const [privacidade] = await Promise.all([contexto.waitForEvent('page'), page.getByRole('link', { name: /Privacidade/ }).click()]);
await privacidade.waitForLoadState();
afirmar(privacidade.url().endsWith('/brilho-a-porta/privacidade.html'), `privacidade abriu ${privacidade.url()}`);
afirmar(await privacidade.getByText(AVISO).isVisible(), 'privacidade sem aviso de demonstração');
afirmar(/30 dias/.test(await privacidade.locator('body').innerText()), 'privacidade sem prazo de conservação');
await semScroll(privacidade, 'privacidade');
await privacidade.close();

// Três separadores escolhem a mesma hora antes de alguém enviar: o 3.º é recusado.
const segundo = await abrir();
const terceiro = await abrir();
for (const p of [page, segundo, terceiro]) await preencher(p);
for (const p of [page, segundo]) {
  await enviar(p);
  const t = await p.locator('#confirmacao').innerText();
  for (const parte of ['Pedido registado', 'Exterior a seco', '20 €', 'preço fictício', '15 de março', '11:30', 'Pendente']) {
    afirmar(t.includes(parte), `confirmação sem "${parte}"`);
  }
}
afirmar(await page.evaluate(() => document.activeElement.id === 't-confirmacao'), 'foco não foi para a confirmação');
await semScroll(page, 'confirmação');
await enviar(terceiro);
afirmar(await terceiro.locator('#confirmacao').isHidden(), 'o 3.º pedido foi aceite');
afirmar(/não está disponível/.test(await terceiro.locator('#erros').innerText()), 'recusa sem explicação');
afirmar(!(await horas(terceiro)).includes('11:30'), '11:30 continua na lista depois da recusa');
const gravados = await page.evaluate(() => JSON.parse(localStorage.getItem('brilho-a-porta:pedidos')));
afirmar(gravados.length === 2 && gravados.map((p) => p.equipa).join() === 'A,B', `gravados: ${JSON.stringify(gravados)}`);

await page.reload();
await page.waitForSelector('[data-pronto="sim"]');
await page.selectOption('#data', '2027-03-15');
afirmar(!(await horas(page)).includes('11:30'), 'a gravação não sobreviveu ao recarregar');

// Armazenamento bloqueado: marca em memória e avisa.
const bloqueado = await browser.newContext({ viewport: { width: 360, height: 740 } });
await bloqueado.clock.setFixedTime(new Date('2027-03-10T12:00:00Z'));
await bloqueado.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } }));
const memoria = await abrir(bloqueado);
await preencher(memoria);
await enviar(memoria);
afirmar(await memoria.locator('#sem-gravacao').isVisible(), 'sem aviso de que não gravou');

afirmar(externos.length === 0, `pedidos externos: ${externos.join(' | ')}`);
const erros = consolas.flatMap((c) => c());
afirmar(erros.length === 0, `erros na consola: ${erros.join(' | ')}`);

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E Brilho à Porta falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E Brilho à Porta OK');
