// Turno Certo: exportar/importar a folha em JSON (B-041).
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, iniciarServidor, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };
const dir = mkdtempSync(join(tmpdir(), 'tc-'));
const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, acceptDownloads: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const erros = vigiarErros(page);
await page.goto(base + '/turno-certo/');
await page.waitForSelector('[data-pronto="sim"]');
const estado = async () => (await page.locator('#estado').innerText());
const importar = async (nome, conteudo) => { const f = join(dir, nome); writeFileSync(f, conteudo); await page.setInputFiles('#ficheiro-importar', f); };
const guardado = () => page.evaluate(() => localStorage.getItem('turno-certo:v1'));

await page.click('#exemplo');
const antes = await guardado();

// 1. Exportar por teclado
await page.focus('#exportar');
const [dl] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
afirmar(/^turno-certo-.*\.json$/.test(dl.suggestedFilename()), `nome do ficheiro: ${dl.suggestedFilename()}`);
const caminho = join(dir, 'export.json');
await dl.saveAs(caminho);
const exp = JSON.parse(readFileSync(caminho, 'utf8'));
afirmar(exp.versao === 1 && exp.formato === 'turno-certo-folha' && exp.folha.postos.length === 3, 'conteúdo do export');
afirmar((await estado()).includes('exportada'), 'mensagem de exportação');

// 3. Inválidos: não alteram dados
for (const [nome, c, re] of [['a.json', 'não é json', /JSON válido/], ['b.json', JSON.stringify({ formato: 'x' }), /não é uma folha/], ['c.json', JSON.stringify({ ...exp, versao: 9 }), /Versão do ficheiro desconhecida/]]) {
  await importar(nome, c);
  await page.waitForFunction(() => document.getElementById('estado').classList.contains('erro'));
  afirmar(re.test(await estado()), `erro de ${nome}: ${await estado()}`);
  afirmar(await page.locator('#confirmar-importar').isHidden(), `${nome}: não devia pedir confirmação`);
  afirmar(await guardado() === antes, `${nome}: dados alterados`);
}

// 4. Importar sobre existente pede confirmação; cancelar não altera
const ficha = page.locator('.posto').nth(2).locator('input[id^="ficha-"]');
await ficha.fill('77'); await ficha.press('Enter');
const alterado = await guardado();
afirmar(alterado !== antes, 'preparação: dados deviam ter mudado');
await importar('export.json', readFileSync(caminho, 'utf8'));
await page.waitForSelector('#confirmar-importar:not([hidden])');
afirmar(await page.evaluate(() => document.activeElement.id) === 'confirmar-nao', 'foco devia ir para Cancelar');
afirmar(await guardado() === alterado, 'dados mudaram antes de confirmar');
await page.keyboard.press('Escape');
afirmar(await page.locator('#confirmar-importar').isHidden(), 'Escape devia fechar a confirmação');
afirmar(await guardado() === alterado, 'cancelar alterou dados');
afirmar(await page.evaluate(() => document.activeElement.id) === 'importar', 'foco devia voltar a Importar');

// 2. Confirmar: volta exatamente ao exportado
await importar('export.json', readFileSync(caminho, 'utf8'));
await page.waitForSelector('#confirmar-importar:not([hidden])');
await page.focus('#confirmar-sim'); await page.keyboard.press('Enter');
afirmar((await estado()).includes('substituída'), 'mensagem de substituição');
const dados = JSON.parse(await guardado());
afirmar(dados.folhas.length === 1 && JSON.stringify(dados.folhas[0]) === JSON.stringify(exp.folha), 'ida e volta com perdas');
afirmar(JSON.stringify(dados.folhas[0].postos[2].inscricoes.map((i) => i.ficha)) === JSON.stringify(exp.folha.postos[2].inscricoes.map((i) => i.ficha)), 'inscrições');

// Importar folha nova (outro id) acrescenta sem confirmar
const outra = structuredClone(exp); outra.folha.id = 'foutra'; outra.folha.nome = 'Outra festa';
await importar('outra.json', JSON.stringify(outra));
await page.waitForFunction(() => document.getElementById('folhas').options.length === 2);
afirmar(await page.locator('#confirmar-importar').isHidden(), 'folha nova não devia pedir confirmação');
afirmar((await page.locator('#t-folha').innerText()) === 'Outra festa', 'folha importada devia ficar ativa');

// 5. Alvos e rótulos
for (const id of ['exportar', 'importar']) {
  const c = await page.locator('#' + id).boundingBox();
  afirmar(c && c.height >= 44 && c.width >= 44, `${id} menor que 44px: ${JSON.stringify(c)}`);
}
afirmar(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'scroll horizontal');
afirmar(erros().length === 0, `erros na consola: ${erros().join(' | ')}`);

await browser.close(); fechar();
if (falhas.length) { console.error('✗ E2E turno-certo-copia falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E turno-certo-copia OK');
