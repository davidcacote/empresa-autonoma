// B-023: duplicar uma festa a partir da gestão (API simulada, sem rede).
import { chromium, iniciarServidor, simularApi, vigiarErros } from '../../scripts/servidor-teste.mjs';

const { base, fechar } = await iniciarServidor();
const browser = await chromium.launch();
const falhas = [];
const afirmar = (c, m) => { if (!c) falhas.push(m); };

const FESTA = { id: 'f-copia', slug: 'arraial-abc123', nome: 'Arraial da Ribeira', localidade: 'Ribeira', descricao: 'Sardinhas e bailarico.', aceita_jovens: true, data_inicio: '2030-06-22', data_fim: '2030-06-24' };
const POSTOS = [{ id: 'p2', festa_id: 'f-copia', nome: 'Grelhados', ordem: 1 }, { id: 'p1', festa_id: 'f-copia', nome: 'Bar', ordem: 0 }];
const T = (posto_id, inicio, fim, vagas) => ({ festa_id: 'f-copia', posto_id, inicio, fim, vagas, ocupadas: 1 });
const TURNOS = [
  T('p1', '2030-06-22T21:00:00Z', '2030-06-23T00:00:00Z', 4), // 22h–01h, 1.º dia
  T('p2', '2030-06-23T11:00:00Z', '2030-06-23T13:00:00Z', 5), // 12h–14h, 2.º dia
  T('p2', '2030-06-24T17:30:00Z', '2030-06-24T19:00:00Z', 2), // 18h30–20h, 3.º dia
];
const apiCopia = (url, metodo) => {
  if (metodo !== 'GET') return null;
  const tabela = url.pathname.split('/').pop();
  const linhas = { festas: [FESTA], postos: POSTOS, turnos: TURNOS }[tabela];
  return linhas ? { body: JSON.stringify(linhas) } : null;
};

async function abrir(caminho, extra) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const erros = vigiarErros(page);
  const pedidos = await simularApi(page, extra);
  await page.goto(`${base}/barraca/${caminho}`);
  await page.waitForSelector('[data-pronto="sim"]');
  return { page, erros, pedidos };
}
const valor = (page, campo) => page.locator(`[data-campo="${campo}"]`).inputValue();
const valores = (page, parte) => page.locator(`[data-parte="${parte}"]`).evaluateAll((els) => els.map((e) => e.value));
const semScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

// 1. Da gestão para o formulário, sem a chave e sem ler inscrições
{
  const { page, erros, pedidos } = await abrir('gerir.html?f=demonstracao#chave-de-teste-123456');
  const link = page.getByRole('link', { name: 'Duplicar esta festa' });
  afirmar(await link.getAttribute('href') === 'criar.html?de=demonstracao', 'ligação de duplicar inesperada');
  const antes = pedidos.length;
  await link.click();
  await page.waitForURL(/criar\.html/);
  await page.waitForSelector('[data-pronto="sim"]');
  afirmar(page.url() === `${base}/barraca/criar.html?de=demonstracao`, `URL com mais do que o slug: ${page.url()}`);
  const daCopia = pedidos.slice(antes);
  afirmar(daCopia.every((p) => p.metodo === 'GET' && /\/rest\/v1\/(festas|postos|turnos)\?/.test(p.url) || !p.url.includes('/rest/')),
    `duplicar só pode ler festas, postos e turnos: ${daCopia.map((p) => p.url).join(' ')}`);
  afirmar(!daCopia.some((p) => p.url.includes('inscricoes')), 'duplicar não pode pedir inscrições');
  afirmar(!daCopia.some((p) => `${p.url}${p.corpo}`.includes('chave-de-teste')), 'a chave não pode seguir para o formulário');
  afirmar(await valor(page, 'nome') === 'Festas de Verão da Ribeira', 'nome da demonstração em falta');
  afirmar(erros().length === 0, `erros (gerir): ${erros().join(' | ')}`);
  await page.close();
}

// 2. Jornada completa: datas, dias relativos, festa encurtada, criar
{
  const { page, erros, pedidos } = await abrir('criar.html?de=arraial-abc123', apiCopia);
  const posts = () => pedidos.filter((p) => p.metodo !== 'GET');
  afirmar(pedidos.filter((p) => p.url.includes('/rest/')).length === 3, 'esperava 3 leituras (festa, postos, turnos)');
  afirmar(!pedidos.some((p) => p.url.includes('inscricoes')), 'não pode pedir inscrições');
  afirmar(await valor(page, 'nome') === FESTA.nome && await valor(page, 'localidade') === 'Ribeira' && await valor(page, 'descricao') === FESTA.descricao, 'textos não copiados');
  afirmar(await page.locator('[name="aceita_jovens"]').isChecked(), 'aceita_jovens não copiado');
  afirmar(await valor(page, 'data_inicio') === '' && await valor(page, 'data_fim') === '', 'as datas deviam vir vazias');
  afirmar((await valores(page, 'nome')).join('|') === 'Bar|Grelhados', 'ordem dos postos');
  afirmar((await valores(page, 'inicio')).join('|') === '22:00|12:00|18:30', `inícios: ${await valores(page, 'inicio')}`);
  afirmar((await valores(page, 'fim')).join('|') === '01:00|14:00|20:00', 'fins');
  afirmar((await valores(page, 'vagas')).join('|') === '4|5|2', 'vagas');
  afirmar((await page.locator('#copia-estado').innerText()).includes('nada é gravado'), 'mensagem da cópia em falta');

  // Novo início no inverno: mesma duração e mesmo dia relativo
  await page.fill('[data-campo="data_inicio"]', '2031-03-29');
  afirmar(await valor(page, 'data_fim') === '2031-03-31', 'o fim devia manter a duração');
  afirmar((await valores(page, 'dia')).join('|') === '2031-03-29|2031-03-30|2031-03-31', `dias relativos: ${await valores(page, 'dia')}`);
  await page.fill('[data-campo="data_inicio"]', '2031-07-04');
  afirmar((await valores(page, 'dia')).join('|') === '2031-07-04|2031-07-05|2031-07-06', 'mudar o início mantém os dias relativos');
  afirmar(!(await page.locator('#aviso-dias').isVisible()), 'não devia avisar sem encurtar');

  // Encurtar: avisa, o turno que não cabe fica sem dia e não se grava
  await page.fill('[data-campo="data_fim"]', '2031-07-05');
  afirmar((await page.locator('#aviso-dias').innerText()).includes('1 turno ficou sem dia (Grelhados)'), 'aviso de festa encurtada em falta');
  afirmar((await valores(page, 'dia')).join('|') === '2031-07-04|2031-07-05|', `turno mudado sem aviso: ${await valores(page, 'dia')}`);
  afirmar(await semScroll(page), 'scroll horizontal no telemóvel');
  await page.click('#criar');
  afirmar((await page.locator('#erros').innerText()).includes('Escolha o dia no turno 2 do posto Grelhados'), 'devia exigir o dia');
  afirmar(posts().length === 0, 'nada pode ser gravado');

  // Alongar de novo repõe o dia; encurtar e escolher à mão resolve
  await page.fill('[data-campo="data_fim"]', '2031-07-06');
  afirmar((await valores(page, 'dia'))[2] === '2031-07-06', 'alongar devia repor o dia');
  await page.fill('[data-campo="data_fim"]', '2031-07-05');
  await page.selectOption('[data-campo="postos.1.turnos.1.dia"]', '2031-07-05');
  afirmar((await page.locator('#aviso-dias').innerText()).includes('Confirme o dia'), 'aviso depois de escolher o dia');
  await page.fill('[data-campo="postos.0.turnos.0.vagas"]', '6');
  afirmar(posts().length === 0, 'editar não pode gravar');
  await page.click('#criar');
  await page.locator('#sucesso').waitFor({ state: 'visible' });
  afirmar(posts().length === 1 && posts()[0].url.endsWith('/rpc/criar_festa'), 'só devia haver um criar_festa');
  const p = JSON.parse(posts()[0]?.corpo ?? '{}').p_festa;
  afirmar(p?.data_inicio === '2031-07-04' && p?.data_fim === '2031-07-05' && p?.aceita_jovens === true, 'payload: datas/jovens');
  afirmar(JSON.stringify(p?.postos) === JSON.stringify([
    { nome: 'Bar', turnos: [{ dia: '2031-07-04', inicio: '22:00', fim: '01:00', vagas: 6 }] },
    { nome: 'Grelhados', turnos: [{ dia: '2031-07-05', inicio: '12:00', fim: '14:00', vagas: 5 }, { dia: '2031-07-05', inicio: '18:30', fim: '20:00', vagas: 2 }] },
  ]), `payload: ${JSON.stringify(p?.postos)}`);
  afirmar(!(await page.locator('#link-voluntarios').getAttribute('href')).includes('arraial-abc123'), 'a nova festa tem de ter outro slug');
  afirmar(erros().length === 0, `erros (jornada): ${erros().join(' | ')}`);
  await page.close();
}

// 3. Um modelo não substitui os postos copiados sem confirmação
{
  const { page, erros } = await abrir('criar.html?de=arraial-abc123', apiCopia);
  await page.selectOption('#modelo', 'festa-de-aldeia');
  await page.click('#usar-modelo');
  await page.getByRole('dialog').getByRole('button', { name: 'Voltar' }).click();
  afirmar((await valores(page, 'nome')).join('|') === 'Bar|Grelhados', 'cancelar devia manter os postos copiados');
  await page.click('#usar-modelo');
  await page.getByRole('dialog').getByRole('button', { name: 'Sim, substituir' }).click();
  afirmar((await valores(page, 'nome'))[1] === 'Comes e bebes', 'confirmar devia aplicar o modelo');
  afirmar(erros().length === 0, `erros (modelo): ${erros().join(' | ')}`);
  await page.close();
}

// 4. Falhas: mensagem clara e formulário vazio utilizável
for (const [nome, slug, extra, texto] of [
  ['slug inválido', '../x', undefined, 'não é válido'],
  ['slug vazio', '', undefined, 'não é válido'],
  ['inexistente', 'nao-existe', (url) => (url.pathname.endsWith('/festas') ? { body: '[]' } : null), 'Não encontrámos'],
  ['erro do servidor', 'arraial-abc123', (url) => (url.pathname.endsWith('/turnos') ? { status: 500, body: '{}' } : apiCopia(url, 'GET')), 'Não foi possível copiar'],
  ['sem rede', 'arraial-abc123', null, 'Sem ligação'],
]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const erros = vigiarErros(page);
  await simularApi(page, extra ?? undefined);
  if (extra === null) await page.route('**/rest/v1/**', (r) => r.abort());
  await page.goto(`${base}/barraca/criar.html?de=${encodeURIComponent(slug)}`);
  await page.waitForSelector('[data-pronto="sim"]');
  afirmar((await page.locator('#copia-estado').innerText()).includes(texto), `${nome}: mensagem em falta`);
  afirmar(await valor(page, 'nome') === '' && await page.locator('.turno-form').count() === 1, `${nome}: o formulário devia estar vazio`);
  // O botão de repetir não pode ficar esmagado ao lado do texto (uma linha só, nos dois tamanhos)
  const repetir = page.getByRole('button', { name: 'Tentar outra vez' });
  if (await repetir.count()) {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const caixa = await repetir.boundingBox();
      afirmar(caixa.width >= 140 && caixa.height <= 60, `${nome} (${width}px): botão esmagado ${caixa.width}×${caixa.height}`);
    }
  }
  await page.fill('[data-campo="nome"]', 'Escrevo à mão');
  await page.fill('[data-campo="data_inicio"]', '2031-07-04');
  afirmar(await valor(page, 'data_fim') === '2031-07-04', `${nome}: o formulário devia funcionar normalmente`);
  afirmar(erros().length === 0, `${nome}: ${erros().join(' | ')}`);
  await page.close();
}

await browser.close();
fechar();
if (falhas.length) { console.error('✗ E2E duplicar falhou:\n- ' + falhas.join('\n- ')); process.exit(1); }
console.log('✓ E2E duplicar OK');
