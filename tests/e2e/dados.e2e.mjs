// B-028: página "Como tratamos os dados": carregamento, ligações e acessibilidade.
// Uso: node scripts/build.mjs && node tests/e2e/dados.e2e.mjs
import { chromium, iniciarServidor, simularApi, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };
const alvoOk = (c) => c && c.width >= 44 && c.height >= 44;

async function abrir(caminho, largura = 390) {
  const page = await browser.newPage({ viewport: { width: largura, height: 844 } });
  const erros = vigiarErros(page);
  const pedidos = await simularApi(page);
  await page.goto(base + caminho);
  await page.waitForSelector('[data-pronto="sim"]');
  return { page, erros, pedidos };
}

for (const largura of [320, 390, 1280]) {
  const { page, erros, pedidos } = await abrir('/barraca/dados.html', largura);
  afirmar(await page.locator('html').getAttribute('lang') === 'pt-PT', 'falta lang pt-PT');
  afirmar(await page.locator('h1').count() === 1, 'esperava um único h1');
  afirmar(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `scroll horizontal a ${largura}px`);
  afirmar(erros().length === 0, `erros na consola: ${erros().join(' | ')}`);
  afirmar(pedidos.every((p) => /fonts\.(googleapis|gstatic)\.com/.test(p.url)), 'a página contacta mais do que as fontes');
  const partidas = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute('href')).filter((h) => !document.querySelector(h)));
  afirmar(partidas.length === 0, `âncoras partidas: ${partidas}`);
  for (const a of await page.locator('a[href]:not(.saltar)').all()) afirmar(alvoOk(await a.boundingBox()), `alvo pequeno: ${await a.innerText()}`);
  await page.keyboard.press('Tab');
  afirmar(await page.evaluate(() => document.activeElement?.classList.contains('saltar')), 'o primeiro Tab não vai para "Saltar"');
  const texto = await page.locator('main').innerText();
  for (const t of ['público', 'localStorage', 'barraca:dispositivo', 'barraca:festas', 'jovens', 'hash', 'apagamento automático', 'Supabase', 'GitHub Pages', 'Google Fonts', 'jsDelivr', 'WhatsApp'])
    afirmar(texto.includes(t), `o texto não menciona "${t}"`);
  afirmar(!/anónim|RGPD/i.test(texto), 'o texto não deve prometer anonimato nem RGPD');
  await page.close();
}

// Ligações a partir da montra e das páginas da Barraca; nas que pedem dados, também junto do formulário.
for (const [caminho, seletor] of [
  ['/', 'footer a[href$="dados.html"]'],
  ['/barraca/', 'footer a[href="dados.html"]'],
  ['/barraca/criar.html', 'footer a[href="dados.html"]'],
  ['/barraca/criar.html', '#form-festa a[href="dados.html"]'],
  ['/barraca/festa.html?f=demonstracao', 'footer a[href="dados.html"]'],
  ['/barraca/festa.html?f=demonstracao', '#dlg a[href="dados.html"]'],
  ['/barraca/gerir.html?f=demonstracao#chave-de-teste-123456', 'footer a[href="dados.html"]'],
]) {
  const { page } = await abrir(caminho);
  if (seletor.startsWith('#dlg')) await page.locator('button[data-turno]:not([disabled])').first().click();
  const link = page.locator(seletor);
  if (await link.count() !== 1) falhas.push(`${caminho}: falta ${seletor}`);
  else {
    afirmar(alvoOk(await link.boundingBox()), `${caminho}: alvo pequeno em ${seletor}`);
    const r = await page.request.get(await link.evaluate((a) => a.href));
    afirmar(r.status() === 200, `${caminho}: a ligação responde ${r.status()}`);
  }
  await page.close();
}

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E dados falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E dados OK');
