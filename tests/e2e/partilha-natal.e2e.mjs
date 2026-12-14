// Placa Certa: botão "Copiar texto de partilha" (só no horário de Natal): sucesso, falha, teclado e impressão.
import { readFileSync } from 'node:fs';
import { chromium, iniciarServidor, vigiarErros } from '../../scripts/servidor-teste.mjs';

const esperado = readFileSync(new URL('../../apps/placa-certa/partilha-natal.txt', import.meta.url), 'utf8').replace(/\r?\n$/, '');
const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };

async function abrir(query, preparar) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const p = await ctx.newPage();
  const erros = vigiarErros(p);
  if (preparar) await p.addInitScript(preparar);
  await p.goto(base + '/placa-certa/' + query);
  await p.waitForSelector('[data-pronto="sim"]');
  return { ctx, p, erros };
}
const botaoDe = (p) => p.getByRole('button', { name: 'Copiar texto de partilha' });
const semScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

// Visibilidade por modelo, pelo seletor e por link (incluindo o Natal lembrado, sem parâmetro).
{
  const { ctx, p, erros } = await abrir('');
  afirmar(await botaoDe(p).isHidden(), 'modelo inicial: botão visível');
  for (const id of ['horario-natal', 'aberto-fechado', 'horario', 'precos', 'aviso', 'horario-natal']) {
    await p.selectOption('#modelo', id);
    afirmar(await botaoDe(p).isVisible() === (id === 'horario-natal'), `seletor ${id}: visibilidade errada`);
  }
  await p.reload();
  await p.waitForSelector('[data-pronto="sim"]');
  afirmar(await botaoDe(p).isVisible(), 'Natal lembrado: botão em falta');
  await p.goto(base + '/placa-certa/?modelo=aviso');
  await p.waitForSelector('[data-pronto="sim"]');
  afirmar(await botaoDe(p).isHidden(), '?modelo=aviso: botão visível');
  afirmar(erros().length === 0, `visibilidade: erros na consola: ${erros().join(' | ')}`);
  await ctx.close();
}

// Sucesso, só com teclado: copia o ficheiro, anuncia, e não mexe no cartaz, no guardado nem no URL.
{
  const { ctx, p, erros } = await abrir('?modelo=horario-natal');
  const estado = () => p.evaluate(() => [document.getElementById('folha').innerHTML, localStorage.getItem('placa-certa:ultimo:v1'), location.search]);
  const antes = await estado();
  await p.evaluate(() => navigator.clipboard.writeText('outra coisa'));
  await p.focus('#imprimir');
  await p.keyboard.press('Tab');
  afirmar(await botaoDe(p).evaluate((b) => b === document.activeElement && getComputedStyle(b).outlineStyle !== 'none'), 'teclado: botão sem foco visível');
  await p.keyboard.press('Enter');
  await p.getByRole('status').filter({ hasText: 'Texto copiado' }).waitFor({ timeout: 5000 }).catch(() => falhas.push('sucesso: sem confirmação'));
  afirmar(await p.evaluate(() => navigator.clipboard.readText()) === esperado, 'sucesso: área de transferência diferente do ficheiro');
  afirmar(await p.locator('#partilha-manual').isHidden(), 'sucesso: texto manual visível');
  afirmar(JSON.stringify(await estado()) === JSON.stringify(antes), 'sucesso: alterou cartaz, guardado ou URL');
  afirmar(await semScroll(p), 'sucesso: scroll horizontal a 360px');
  await p.selectOption('#modelo', 'aviso');
  await p.selectOption('#modelo', 'horario-natal');
  afirmar(await p.getByRole('status').innerText() === '', 'mudar de modelo devia limpar a confirmação');
  await p.emulateMedia({ media: 'print' });
  afirmar(await botaoDe(p).isHidden(), 'impressão: botão visível');
  afirmar(erros().length === 0, `sucesso: erros na consola: ${erros().join(' | ')}`);
  await ctx.close();
}

// Falha: sem navigator.clipboard ou com a cópia recusada.
const simulacoes = {
  ausente: () => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }); },
  rejeitada: () => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new DOMException('x', 'NotAllowedError')) } }); },
};
for (const [nome, simular] of Object.entries(simulacoes)) {
  const { ctx, p, erros } = await abrir('?modelo=horario-natal', simular);
  const folha = await p.locator('#folha').innerHTML();
  await botaoDe(p).click();
  await p.getByRole('status').filter({ hasText: 'Não foi possível copiar' }).waitFor({ timeout: 5000 }).catch(() => falhas.push(`${nome}: sem mensagem de falha`));
  const manual = p.getByLabel('Texto de partilha', { exact: true });
  afirmar(await manual.isVisible(), `${nome}: texto não aparece`);
  afirmar(await manual.inputValue() === esperado, `${nome}: texto diferente do ficheiro`);
  await manual.selectText();
  afirmar(await manual.evaluate((t) => t.selectionEnd - t.selectionStart === t.value.length), `${nome}: texto não selecionável`);
  afirmar(!(await p.locator('body').innerText()).includes('Texto copiado'), `${nome}: diz "copiado"`);
  afirmar(await p.locator('#folha').innerHTML() === folha && p.url().endsWith('?modelo=horario-natal'), `${nome}: alterou cartaz ou URL`);
  afirmar(await semScroll(p), `${nome}: scroll horizontal a 360px`);
  await p.emulateMedia({ media: 'print' });
  afirmar(await manual.isHidden(), `${nome}: texto aparece na impressão`);
  afirmar(erros().length === 0, `${nome}: erros na consola: ${erros().join(' | ')}`);
  await ctx.close();
}

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E partilha-natal falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E partilha-natal OK');
