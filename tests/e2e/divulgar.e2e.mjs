// B-052: página de divulgação no telemóvel: copiar as 3 mensagens, QR visível e demonstração a abrir.
import { chromium, iniciarServidor, simularApi, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };

const contexto = await browser.newContext({ viewport: { width: 360, height: 740 } });
await contexto.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
const page = await contexto.newPage();
const erros = vigiarErros(page);
const externos = await simularApi(page);
await page.goto(base + '/barraca/divulgar.html');
await page.waitForSelector('[data-pronto="sim"]');

afirmar(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'scroll horizontal');
const botoes = page.locator('[data-copiar]');
afirmar(await botoes.count() === 3, 'faltam botões de copiar');
for (let i = 0; i < await botoes.count(); i++) {
  const botao = botoes.nth(i);
  afirmar((await botao.boundingBox()).height >= 44, `botão ${i}: alvo de toque pequeno`);
  await botao.click();
  const esperado = await page.locator('[data-mensagem]').nth(i).textContent();
  afirmar(await page.evaluate(() => navigator.clipboard.readText()) === esperado, `botão ${i}: não copiou a mensagem`);
  afirmar(/copiada/.test(await page.locator('.mensagem__estado').nth(i).innerText()), `botão ${i}: sem confirmação`);
}
// Sem acesso à área de transferência: a mensagem fica selecionada.
await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('negado')); });
await botoes.first().click();
afirmar((await page.evaluate(() => getSelection().toString())).includes('f=demonstracao'), 'sem alternativa quando copiar falha');

afirmar(await page.locator('.demo__qr').evaluate((img) => img.complete && img.naturalWidth > 0 && img.getBoundingClientRect().width >= 200), 'QR não aparece');
afirmar(externos.every((p) => /fonts\.(googleapis|gstatic)\.com/.test(p.url)), `pedidos externos inesperados: ${externos.map((p) => p.url).join(', ')}`);

// O URL escrito (e codificado no QR) corresponde, no site gerado, à demonstração das fixtures.
const publico = new URL(await page.locator('.demo__url').innerText());
const local = base + publico.pathname.replace('/empresa-autonoma', '') + publico.search;
afirmar(await page.locator('.demo__link').evaluate((a) => a.href) === local, 'o link da demo não corresponde ao URL público');
await page.locator('.demo__link').click();
await page.waitForSelector('[data-pronto="sim"]');
await page.locator('#titulo').filter({ hasText: 'Festas de Verão da Ribeira' }).waitFor({ timeout: 5000 }).catch(() => {});
afirmar(page.url() === local && /Festas de Verão da Ribeira/.test(await page.locator('#titulo').innerText()), 'a demonstração não abriu');
afirmar(erros().length === 0, `erros na consola: ${erros().join(' | ')}`);

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E divulgar falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E divulgar OK (3 mensagens, QR, demonstração)');
