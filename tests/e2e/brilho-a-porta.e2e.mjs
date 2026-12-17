// Brilho à Porta (fundação): 360 px sem scroll horizontal, catálogo, avisos, sem envio nem rede externa.
import { chromium, iniciarServidor, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };

const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
const erros = vigiarErros(page);
const externos = [];
page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) externos.push(r.url()); });
await page.goto(base + '/brilho-a-porta/');
await page.waitForSelector('[data-pronto="sim"]');

afirmar(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'scroll horizontal a 360 px');
const itens = page.locator('#catalogo li');
afirmar(await itens.count() === 3, 'esperados 3 serviços');
for (const t of await itens.allInnerTexts()) {
  afirmar(/Duração: (60|120) minutos/.test(t) && /\d+ €/.test(t) && t.includes('preço fictício'), `cartão incompleto: ${t}`);
}
for (const texto of ['Demonstração. Não é um serviço real: não introduza dados verdadeiros.',
  'Lavamos a seco e apenas em local privado. Não lavamos na via pública. Confirme que tem um local privado e autorização para o usar.']) {
  afirmar(await page.getByText(texto).isVisible(), `texto em falta: ${texto}`);
}
afirmar(await page.locator('form, button, input').count() === 0, 'não devia haver formulário nem botões nesta fundação');
afirmar(!/apagar|apagad|30 dias|conserva/i.test(await page.locator('body').innerText()), 'promete apagar ou prazo de conservação');
afirmar(externos.length === 0, `pedidos externos: ${externos.join(' | ')}`);
afirmar(erros().length === 0, `erros na consola: ${erros().join(' | ')}`);

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E Brilho à Porta falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E Brilho à Porta OK');
