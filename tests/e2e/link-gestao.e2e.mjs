// B-064: guardar o link de gestão logo após criar a festa (390px, API simulada, sem rede).
import { chromium, iniciarServidor, simularApi, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };

const CHAVE = 'chave-secreta-de-teste_0123456789';
const GESTAO = `${base}/barraca/gerir.html?f=festa-de-teste-a1b2c3#${CHAVE}`;

const contexto = await browser.newContext({ viewport: { width: 390, height: 844 } });
await contexto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
// Todos os pedidos, incluindo os de janelas novas
const todos = [];
contexto.on('request', (r) => todos.push(r));
await contexto.route(/^https:\/\/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
const page = await contexto.newPage();
const erros = vigiarErros(page);
const consola = [];
page.on('console', (m) => consola.push(m.text()));
await simularApi(page);
let janelas = 0;
contexto.on('page', () => { janelas += 1; });

await page.goto(`${base}/barraca/criar.html`);
await page.waitForSelector('[data-pronto="sim"]');
await page.fill('[data-campo="nome"]', 'Festa de Teste');
await page.fill('[data-campo="localidade"]', 'Ribeira');
await page.fill('[data-campo="data_inicio"]', '2031-06-22');
await page.fill('[data-campo="data_fim"]', '2031-06-22');
await page.getByLabel('Começar de um modelo').selectOption({ index: 1 });
await page.click('#usar-modelo');
await page.click('#criar');
await page.locator('#sucesso').waitFor({ state: 'visible' });

// Aviso visível sem deslocar o ecrã
const aviso = page.locator('#aviso-gestao');
afirmar((await aviso.innerText()).includes('não pode ser recuperado'), 'falta o aviso de que não se recupera');
const caixa = await aviso.boundingBox();
afirmar(caixa && caixa.y >= 0 && caixa.y + caixa.height <= 844, `aviso fora do primeiro ecrã: ${JSON.stringify(caixa)}`);
afirmar((await page.locator('#nota-whatsapp').innerText()).includes('o link segue pelo WhatsApp'), 'falta dizer que o link segue pelo WhatsApp');
afirmar(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'scroll horizontal');

const copiar = page.getByRole('button', { name: 'Copiar link de gestão' });
const enviar = page.getByRole('button', { name: 'Enviar para o meu WhatsApp' });
for (const botao of [copiar, enviar]) {
  const c = await botao.boundingBox();
  afirmar(c && c.height >= 44 && c.width >= 44, 'alvo de toque pequeno');
}

// Cópia com sucesso
await copiar.click();
await page.waitForFunction(() => document.querySelector('#copiado-gestao').textContent !== '');
afirmar(await page.evaluate(() => navigator.clipboard.readText()) === GESTAO, 'não copiou o URL completo com a chave');
afirmar((await page.getByRole('status').filter({ hasText: 'Copiado' }).getAttribute('id')) === 'copiado-gestao', '"Copiado" não é anunciado junto do link de gestão');

// O link dos voluntários é outro
await page.getByRole('button', { name: 'Copiar link dos voluntários' }).click();
await page.waitForFunction(() => document.querySelector('#copiado').textContent !== '');
const voluntarios = await page.evaluate(() => navigator.clipboard.readText());
afirmar(voluntarios.includes('festa.html') && !voluntarios.includes(CHAVE), `link de voluntários errado: ${voluntarios}`);
afirmar(await page.locator('#copiado-gestao').innerText() === '', 'ficou a confirmação antiga da gestão');

// Cópia falhada (recusada e sem API): link visível e selecionado
for (const preparar of [
  () => { navigator.clipboard.writeText = () => Promise.reject(new Error('negado')); },
  () => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); },
]) {
  await page.evaluate(() => { getSelection().removeAllRanges(); document.querySelector('#copiado-gestao').textContent = ''; });
  await page.evaluate(preparar);
  await copiar.click();
  await page.waitForFunction(() => document.querySelector('#copiado-gestao').textContent !== '');
  afirmar((await page.locator('#copiado-gestao').innerText()).startsWith('Não foi possível copiar'), 'falha de cópia sem mensagem');
  afirmar(await page.locator('#link-gestao').isVisible() && await page.locator('#link-gestao').innerText() === GESTAO, 'link de gestão não está visível');
  afirmar(await page.evaluate(() => getSelection().toString()) === GESTAO, 'o link não ficou selecionado');
}

// Até aqui, nada saiu com a chave e nada no DOM a pode pré-carregar
const levaChave = (r) => [r.url(), r.postData() ?? '', JSON.stringify(r.headers())].some((t) => t.includes(CHAVE));
afirmar(janelas === 0, 'abriu uma janela sem toque');
afirmar(!todos.some(levaChave), 'a chave foi enviada automaticamente');
afirmar(!todos.some((r) => r.url().includes('wa.me')), 'contactou o WhatsApp sem toque');
const externos = await page.$$eval('[href], [src], [action]', (els) => els.map((e) => e.href || e.src || e.action));
afirmar(!externos.some((u) => u.includes(CHAVE) && !u.startsWith(`${base}/barraca/gerir.html?`)), 'há um endereço externo com a chave no DOM');
afirmar(!consola.some((t) => t.includes(CHAVE)), 'a chave apareceu na consola');

// WhatsApp: só ao tocar, sem número, sem referrer
const [janela] = await Promise.all([contexto.waitForEvent('page'), enviar.click()]);
await janela.waitForLoadState();
const wa = new URL(janela.url());
afirmar(wa.origin === 'https://wa.me' && wa.pathname === '/', `há número ou outro destino: ${wa.origin}${wa.pathname}`);
afirmar([...wa.searchParams.keys()].join() === 'text', `parâmetros inesperados: ${wa.search}`);
const texto = wa.searchParams.get('text') ?? '';
afirmar(texto.includes(GESTAO) && texto.includes('não reencaminhar para grupos'), `texto inesperado: ${texto}`);
afirmar(!texto.includes('festa.html'), 'a mensagem de gestão mistura o link de voluntários');
const comChave = todos.filter(levaChave);
afirmar(comChave.length === 1 && comChave[0].url().startsWith('https://wa.me/?text='), 'a chave saiu por mais do que o toque no WhatsApp');
afirmar(!comChave[0]?.headers().referer, 'o pedido ao WhatsApp leva referrer');
afirmar(await janela.evaluate(() => window.opener === null), 'a janela nova tem acesso à página');
afirmar(erros().length === 0, `erros na consola: ${erros().join(' | ')}`);

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E link de gestão falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E link de gestão OK');
