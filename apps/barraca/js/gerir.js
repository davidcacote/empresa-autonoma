// Gestão pela organização: lista de inscritos por turno, com "Remover" (link secreto em #chave).
import { carregarFesta, carregarDados, verificarChave, removerInscricao } from './api.js';
import { h, $, preencher, marcarPronta } from './dom.js';
import { desenharFolha, ligarImpressao } from './folha.js';
import { criarIndicador } from './indicador.js';
import { iniciarAtualizacao } from './tempo-real.js';
import { confirmar } from './dialogos.js';
import { buracosPorPreencher, nomeComJovens, agruparPorDiaEPosto, intervaloDatas, mensagemErro, slugValido, chaveDia, chaveDoFragmento } from './logica.js';

const estado = { slug: null, chave: null, festa: null, dados: null, dia: null, diaEscolhido: false, assinatura: '', aCarregar: false };
const indicador = criarIndicador($('ligacao'));

async function arrancar() {
  estado.slug = new URLSearchParams(location.search).get('f');
  estado.chave = chaveDoFragmento(location.hash);
  if (!slugValido(estado.slug) || !estado.chave) return mostrarProblema('chave_invalida');

  try {
    if (!(await verificarChave(estado.slug, estado.chave))) return mostrarProblema('chave_invalida');
    estado.festa = await carregarFesta(estado.slug);
    if (!estado.festa) return mostrarProblema('chave_invalida');
    estado.dados = await carregarDados(estado.festa.id);
  } catch (erro) {
    return mostrarProblema(erro.codigo ?? 'outro', true);
  }

  document.title = `Gerir ${estado.festa.nome} · Barraca`;
  $('titulo').textContent = `Gerir: ${estado.festa.nome}`;
  $('detalhes').textContent = `${estado.festa.localidade} · ${intervaloDatas(estado.festa.data_inicio, estado.festa.data_fim)}`;
  $('link-publica').href = `festa.html?f=${encodeURIComponent(estado.slug)}`;
  $('publica').hidden = false;
  // Só o slug público segue para o formulário: a chave de gestão nunca
  $('link-duplicar').href = `criar.html?de=${encodeURIComponent(estado.slug)}`;
  $('duplicar').hidden = false;
  $('ligacao').hidden = false;
  $('controlos').hidden = false;
  indicador.sucesso();
  ligarImpressao();
  renderizar(true);
  marcarPronta();
  iniciarAtualizacao({ festaId: estado.festa.id, recarregar, aMudarModo: (m) => indicador.modo(m) });
}

function mostrarProblema(codigo, podeRepetir = false) {
  $('titulo').textContent = 'Não foi possível abrir a gestão';
  preencher($('conteudo'),
    h('div', { class: 'vazio' },
      h('p', {}, mensagemErro(codigo)),
      podeRepetir
        ? h('button', { type: 'button', class: 'botao botao--primario', onclick: () => location.reload() }, 'Tentar outra vez')
        : h('a', { class: 'botao botao--primario', href: 'index.html' }, 'Voltar ao início')));
  marcarPronta();
}

async function recarregar() {
  if (estado.aCarregar) return;
  estado.aCarregar = true;
  indicador.carregando();
  try {
    estado.dados = await carregarDados(estado.festa.id);
    indicador.sucesso();
    renderizar();
  } catch { indicador.falha(); } finally { estado.aCarregar = false; }
}

function renderizar(forcar = false) {
  const { postos, turnos, inscricoes } = estado.dados;
  const dias = agruparPorDiaEPosto(turnos, postos, new Date(), inscricoes);
  if (!dias.some((d) => d.chave === estado.dia)) estado.diaEscolhido = false;
  if (!estado.diaEscolhido) estado.dia = (dias.find((d) => d.chave >= chaveDia(new Date())) ?? dias[0])?.chave ?? null;

  const buracos = buracosPorPreencher(turnos, postos, new Date());
  const assinatura = JSON.stringify([dias, estado.dia, inscricoes.map((i) => i.id), buracos.map((b) => [b.turno.id, b.livres, b.urgente])]);
  if (!forcar && assinatura === estado.assinatura) return;
  estado.assinatura = assinatura;

  const foco = document.activeElement?.dataset?.foco;
  desenharFolha({ nome: estado.festa.nome, localidade: estado.festa.localidade, intervalo: intervaloDatas(estado.festa.data_inicio, estado.festa.data_fim) }, dias);
  renderizarBuracos(buracos);
  const nav = $('dias');
  nav.hidden = dias.length < 2;
  preencher(nav, dias.map((d) => h('button', {
    type: 'button', class: 'dia', 'aria-pressed': String(d.chave === estado.dia), 'aria-label': d.longo, dataset: { foco: `dia-${d.chave}` },
    onclick: () => { estado.dia = d.chave; estado.diaEscolhido = true; renderizar(); },
  }, d.curto)));

  const dia = dias.find((d) => d.chave === estado.dia);
  preencher($('conteudo'), dia
    ? dia.postos.map(({ posto, turnos: ts }) => h('section', { class: 'posto', 'aria-labelledby': `posto-${posto.id}` },
      h('h2', { class: 'posto__titulo', id: `posto-${posto.id}` }, posto.nome),
      h('ul', { class: 'turnos' }, ts.map(cartaoTurno))))
    : h('div', { class: 'vazio' }, h('p', {}, 'Esta festa ainda não tem turnos.')));
  if (foco) document.querySelector(`[data-foco="${CSS.escape(foco)}"]`)?.focus();
}

function renderizarBuracos(buracos) {
  const urgentes = buracos.filter((b) => b.urgente).length;
  $('buracos').hidden = false;
  preencher($('buracos'),
    h('h2', { class: 'buracos__titulo', id: 'buracos-titulo' }, 'Buracos por preencher'),
    h('p', { class: 'buracos__resumo' }, buracos.length === 0
      ? 'Não há turnos com vagas. Está tudo preenchido.'
      : `${buracos.length === 1 ? '1 turno com vagas' : `${buracos.length} turnos com vagas`}, do mais próximo para o mais distante.`
        + (urgentes ? ` ${urgentes === 1 ? '1 começa' : `${urgentes} começam`} nas próximas 48 horas.` : '')),
    buracos.length ? h('ul', { class: 'buracos__lista' }, buracos.map(itemBuraco)) : null);
}

function itemBuraco({ turno, estado: e, urgente, resumo }) {
  return h('li', { class: 'buraco-item' },
    h('button', {
      type: 'button', class: `buraco${urgente ? ' buraco--urgente' : ''}`, dataset: { foco: `buraco-${turno.id}` },
      'aria-label': `${urgente ? 'Urgente, nas próximas 48 horas. ' : ''}${resumo}. ${e.texto}. Ver o turno`,
      onclick: () => irParaTurno(turno),
    },
      urgente ? h('span', { class: 'buraco__urgente' }, h('span', { 'aria-hidden': 'true' }, '▲ '), 'Urgente · próximas 48 h') : null,
      h('span', { class: 'buraco__resumo' }, resumo),
      h('span', { class: 'buraco__vagas' }, `${e.texto} (${turno.ocupadas} de ${turno.vagas})`)));
}

function irParaTurno(turno) {
  estado.dia = chaveDia(turno.inicio);
  estado.diaEscolhido = true;
  renderizar(true);
  const alvo = document.getElementById(`turno-${turno.id}`);
  alvo?.scrollIntoView({ block: 'center' });
  alvo?.focus();
}

function cartaoTurno({ turno, estado: e, intervalo, resumo }) {
  const inscritos = estado.dados.inscricoes.filter((i) => i.turno_id === turno.id);
  return h('li', { class: `turno turno--${e.tipo}`, id: `turno-${turno.id}`, tabindex: '-1' },
    h('div', { class: 'turno__topo' },
      h('p', { class: 'turno__hora' }, intervalo),
      h('p', { class: 'estado' }, h('span', { class: 'estado__forma', 'aria-hidden': 'true' }, e.simbolo), `${turno.ocupadas} de ${turno.vagas} · ${e.texto}`)),
    inscritos.length
      ? h('ul', { class: 'turno__nomes inscritos' }, inscritos.map((i) => h('li', { class: 'inscritos__item' },
        h('span', { class: 'inscritos__nome' }, nomeComJovens(i.primeiro_nome, i.jovens)),
        h('button', {
          type: 'button', class: 'botao botao--perigo-suave', dataset: { foco: `rem-${i.id}` },
          'aria-label': `Remover ${nomeComJovens(i.primeiro_nome, i.jovens)} de ${resumo}`, onclick: () => remover(i, resumo),
        }, 'Remover'))))
      : h('p', { class: 'turno__nomes turno__nomes--vazio' }, 'Ainda ninguém inscrito'));
}

async function remover(inscricao, resumo) {
  const sim = await confirmar({
    titulo: 'Remover esta inscrição?', texto: `${nomeComJovens(inscricao.primeiro_nome, inscricao.jovens)} · ${resumo}. ${inscricao.jovens > 0 ? 'As vagas ficam livres outra vez.' : 'A vaga fica livre outra vez.'}`,
    rotulo: 'Sim, remover', perigo: true,
  });
  if (!sim) return;
  $('confirmacao').hidden = true; // uma confirmação anterior não pode passar por resposta a este pedido
  try {
    if ((await removerInscricao(estado.slug, estado.chave, inscricao.id)) !== true) return await tratarNaoRemovida(inscricao);
    $('aviso').hidden = true;
    const c = $('confirmacao');
    preencher(c, h('span', { class: 'aviso__forma', 'aria-hidden': 'true' }, '✓'), h('p', {}, `Inscrição removida: ${nomeComJovens(inscricao.primeiro_nome, inscricao.jovens)}.`));
    c.hidden = false;
    await recarregar();
    renderizar(true);
  } catch (erro) {
    mostrarAviso(`Não foi possível confirmar a remoção. ${mensagemErro(erro)}`);
  }
}

function mostrarAviso(texto) {
  const a = $('aviso');
  a.textContent = texto;
  a.hidden = false;
  a.scrollIntoView({ block: 'nearest' });
}

/** O servidor não removeu nada: volta a ler a festa e diz se a inscrição ainda lá está. */
async function tratarNaoRemovida(inscricao) {
  try {
    estado.dados = await carregarDados(estado.festa.id);
  } catch {
    return mostrarAviso('Não foi possível remover a inscrição nem atualizar a lista. Verifique a ligação, atualize a página e tente outra vez.');
  }
  renderizar(true);
  mostrarAviso(estado.dados.inscricoes.some((i) => i.id === inscricao.id)
    ? 'Não foi possível remover a inscrição. Ela continua na lista: atualize a página e tente outra vez.'
    : 'Não removemos nada: esta inscrição já tinha sido retirada. Atualizámos a lista, não precisa de fazer mais nada.');
}

arrancar();
