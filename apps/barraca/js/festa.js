// Página pública da festa: turnos por dia e posto, inscrição, "as minhas inscrições".
import { carregarFesta, carregarDados, inscrever, inscreverGrupo, cancelarInscricao } from './api.js';
import { h, $, preencher, marcarPronta } from './dom.js';
import { desenharFolha, ligarImpressao } from './folha.js';
import { idDispositivo, minhasInscricoes } from './armazem.js';
import { criarIndicador } from './indicador.js';
import { iniciarAtualizacao } from './tempo-real.js';
import { confirmar } from './dialogos.js';
import { criarIcs, uidInscricao, nomeFicheiroIcs } from './ics.js';
import {
  agruparPorDiaEPosto, intervaloDatas, mensagemErro, resumoNomes, textoJovens, slugValido, validarNome, chaveDia, textoPartilha, ligacaoWhatsApp,
} from './logica.js';

const estado = {
  slug: null, festa: null, dados: null,
  dia: null, diaEscolhido: false, soLivres: false,
  assinatura: '', aCarregar: false, turnoAtivo: null, aEnviar: false,
};
const indicador = criarIndicador($('ligacao'));

// ── Arranque ────────────────────────────────────────────────────────────────
// (arrancar() é chamado no fim do ficheiro, depois de tudo estar definido)

async function arrancar() {
  estado.slug = new URLSearchParams(location.search).get('f');
  if (!slugValido(estado.slug)) return mostrarVazio('Não encontrámos esta festa', 'O endereço parece estar incompleto. Confirme que copiou o link inteiro.');
  indicador.carregando();
  try {
    estado.festa = await carregarFesta(estado.slug);
    if (!estado.festa) return mostrarVazio('Não encontrámos esta festa', 'Talvez o link esteja errado, ou a festa já tenha sido apagada.');
    estado.dados = await carregarDados(estado.festa.id);
  } catch (erro) {
    indicador.falha();
    return mostrarErroInicial(erro);
  }
  indicador.sucesso();
  desenharCabecalho();
  preparar();
  renderizar(true);
  marcarPronta();
  iniciarAtualizacao({ festaId: estado.festa.id, recarregar, aMudarModo: (m) => indicador.modo(m) });
}

/** Volta a ler os dados (sondagem, evento em tempo real ou ao voltar ao separador). */
async function recarregar() {
  if (estado.aCarregar || !estado.festa) return;
  estado.aCarregar = true;
  indicador.carregando();
  try {
    estado.dados = await carregarDados(estado.festa.id);
    indicador.sucesso();
    renderizar();
  } catch {
    indicador.falha();
  } finally {
    estado.aCarregar = false;
  }
}

function mostrarVazio(titulo, texto) {
  $('titulo').textContent = titulo;
  $('ligacao').hidden = true;
  preencher($('conteudo'),
    h('div', { class: 'vazio' },
      h('p', { class: 'vazio__bandeira', 'aria-hidden': 'true' }, '⚑'),
      h('p', {}, texto),
      h('a', { class: 'botao botao--primario', href: 'index.html' }, 'Voltar ao início')));
  document.title = `${titulo} · Barraca`;
  marcarPronta();
}

function mostrarErroInicial(erro) {
  $('titulo').textContent = 'Não foi possível abrir a festa';
  preencher($('conteudo'),
    h('div', { class: 'vazio' },
      h('p', {}, mensagemErro(erro)),
      h('button', { type: 'button', class: 'botao botao--primario', onclick: () => location.reload() }, 'Tentar outra vez')));
  marcarPronta();
}

function desenharCabecalho() {
  const { nome, localidade, data_inicio: ini, data_fim: fim, descricao } = estado.festa;
  document.title = `${nome} · Barraca`;
  $('titulo').textContent = nome;
  $('detalhes').textContent = `${localidade} · ${intervaloDatas(ini, fim)}`;
  if (descricao) { $('descricao').textContent = descricao; $('descricao').hidden = false; }
  const link = new URL(`festa.html?f=${encodeURIComponent(estado.slug)}`, location.href).href;
  $('partilhar').href = ligacaoWhatsApp(textoPartilha({ nome, localidade, ini, fim }, link));
  $('partilhar').hidden = false;
  $('controlos').hidden = false;
}

// ── Desenho da lista ────────────────────────────────────────────────────────

function renderizar(forcar = false) {
  const agora = new Date();
  const { postos, turnos, inscricoes } = estado.dados;
  const dias = agruparPorDiaEPosto(turnos, postos, agora, inscricoes);
  const minhas = minhasInscricoes.listar(estado.slug);

  // Dia mostrado: o escolhido; senão o primeiro com turnos ainda por acabar (ou o primeiro)
  if (!dias.some((d) => d.chave === estado.dia)) estado.diaEscolhido = false;
  if (!estado.diaEscolhido) {
    const hoje = chaveDia(agora);
    estado.dia = (dias.find((d) => d.chave >= hoje) ?? dias[0])?.chave ?? null;
  }

  // Só mexe no DOM se algo mudou (não rouba o foco a quem está a navegar)
  const assinatura = JSON.stringify([dias, estado.dia, estado.soLivres, minhas.map((m) => m.id)]);
  if (!forcar && assinatura === estado.assinatura) return;
  estado.assinatura = assinatura;

  const focoAnterior = document.activeElement?.dataset?.foco;
  const jaInscritos = new Set(minhas.map((m) => m.turnoId));
  desenharFolha(dadosFolha(), dias);
  desenharDias(dias);
  desenharPostos(dias.find((d) => d.chave === estado.dia), jaInscritos);
  desenharMinhas(minhas);
  if (focoAnterior) document.querySelector(`[data-foco="${CSS.escape(focoAnterior)}"]`)?.focus();
}

function dadosFolha() {
  const { nome, localidade, data_inicio: ini, data_fim: fim } = estado.festa;
  return { nome, localidade, intervalo: intervaloDatas(ini, fim) };
}

function desenharDias(dias) {
  const nav = $('dias');
  nav.hidden = dias.length < 2;
  preencher(nav, dias.map((d) => h('button', {
    type: 'button', class: 'dia', 'aria-pressed': String(d.chave === estado.dia), 'aria-label': d.longo,
    dataset: { foco: `dia-${d.chave}` },
    onclick: () => { estado.dia = d.chave; estado.diaEscolhido = true; renderizar(); },
  }, d.curto)));
}

function desenharPostos(dia, jaInscritos) {
  const raiz = $('conteudo');
  if (!dia) {
    return preencher(raiz, h('div', { class: 'vazio' }, h('p', {}, 'Esta festa ainda não tem turnos.')));
  }
  const postos = dia.postos
    .map(({ posto, turnos }) => ({ posto, turnos: turnos.filter((t) => !estado.soLivres || t.estado.reservavel) }))
    .filter((p) => p.turnos.length);
  if (!postos.length) {
    return preencher(raiz, h('div', { class: 'vazio' }, h('p', {}, 'Não há vagas livres neste dia. Experimente outro dia ou desligue o filtro.')));
  }
  preencher(raiz, postos.map(({ posto, turnos }) =>
    h('section', { class: 'posto', 'aria-labelledby': `posto-${posto.id}` },
      h('h2', { class: 'posto__titulo', id: `posto-${posto.id}` }, posto.nome),
      h('ul', { class: 'turnos' }, turnos.map((t) => cartaoTurno(t, jaInscritos.has(t.turno.id)))))));
}

function cartaoTurno({ turno, estado: e, intervalo, nomes, resumo }, jaInscrito) {
  const podeInscrever = e.reservavel && !jaInscrito;
  return h('li', { class: `turno turno--${e.tipo}` },
    h('div', { class: 'turno__topo' },
      h('p', { class: 'turno__hora' }, intervalo),
      h('p', { class: 'estado' }, h('span', { class: 'estado__forma', 'aria-hidden': 'true' }, e.simbolo), e.texto)),
    h('p', { class: `turno__nomes${nomes.length ? '' : ' turno__nomes--vazio'}` },
      nomes.length ? [h('span', { class: 'so-leitor' }, 'Inscritos: '), resumoNomes(nomes)] : 'Ainda ninguém inscrito'),
    h('button', {
      type: 'button', class: 'botao botao--primario botao--bloco', disabled: !podeInscrever,
      'aria-label': `${jaInscrito ? 'Já inscrito(a)' : 'Inscrever-me'}: ${resumo}`,
      dataset: { foco: `turno-${turno.id}`, turno: turno.id },
      onclick: (ev) => abrirInscricao(turno.id, resumo, ev.currentTarget),
    }, jaInscrito ? 'Já está inscrito(a)' : 'Inscrever-me'));
}

// ── Inscrição ───────────────────────────────────────────────────────────────

const dlg = $('dlg');
const campoNome = $('dlg-nome');
const campoMaior = $('dlg-maior');
const campoJovens = $('dlg-jovens');
const blocoJovens = $('dlg-jovens-campo');
const textoErro = $('dlg-erro');
let botaoOrigem = null;

function preparar() {
  ligarImpressao();
  $('so-livres').addEventListener('change', (ev) => { estado.soLivres = ev.target.checked; renderizar(); });
  $('form-inscricao').addEventListener('submit', enviarInscricao);
  $('dlg-cancelar').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });
  // Ao fechar sem inscrever, o foco volta ao botão de origem (com sucesso, vai para a confirmação)
  dlg.addEventListener('close', () => { if (dlg.returnValue !== 'ok' && botaoOrigem?.isConnected) botaoOrigem.focus(); });
}

function abrirInscricao(turnoId, resumo, botao) {
  estado.turnoAtivo = { id: turnoId, resumo };
  dlg.returnValue = '';
  botaoOrigem = botao;
  $('dlg-resumo').textContent = resumo;
  campoNome.value = '';
  campoMaior.checked = false;
  const comJovens = estado.festa.aceita_jovens === true;
  blocoJovens.hidden = !comJovens;
  campoJovens.value = '0';
  $('dlg-titulo').textContent = comJovens ? 'Inscrever o meu grupo' : 'Inscrever-me';
  mostrarErroCampo(null);
  dlg.showModal();
  campoNome.focus();
}

function mostrarErroCampo(mensagem, campo) {
  textoErro.textContent = mensagem ?? '';
  for (const c of [campoNome, campoMaior, campoJovens]) c.removeAttribute('aria-invalid');
  if (mensagem && campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
}

async function enviarInscricao(ev) {
  ev.preventDefault();
  if (estado.aEnviar) return;
  const nome = validarNome(campoNome.value);
  if (!nome.ok) return mostrarErroCampo(nome.mensagem, campoNome);
  if (!campoMaior.checked) return mostrarErroCampo(mensagemErro('confirmar_maioridade'), campoMaior);

  const comJovens = !blocoJovens.hidden;
  let jovens = 0;
  if (comJovens) {
    const bruto = campoJovens.value.trim();
    jovens = /^\d+$/.test(bruto) ? Number(bruto) : NaN;
    if (!(jovens >= 0 && jovens <= 10)) return mostrarErroCampo(mensagemErro('jovens_invalido'), campoJovens);
    const t = estado.dados.turnos.find((x) => x.id === estado.turnoAtivo.id);
    if (t && 1 + jovens > t.vagas - t.ocupadas) return mostrarErroCampo(mensagemErro('vagas_insuficientes'), campoJovens);
  }

  mostrarErroCampo(null);
  estado.aEnviar = true;
  const botao = $('dlg-confirmar');
  botao.disabled = true;
  botao.textContent = 'A inscrever…';
  const { id: turnoId, resumo } = estado.turnoAtivo;
  try {
    const r = jovens > 0
      ? await inscreverGrupo(turnoId, nome.valor, idDispositivo(), true, jovens)
      : await inscrever(turnoId, nome.valor, idDispositivo(), true);
    const comGrupo = jovens > 0 ? `${r.primeiro_nome}, com ${textoJovens(jovens)}` : r.primeiro_nome;
    minhasInscricoes.adicionar({ id: r.id, slug: estado.slug, turnoId, nome: jovens > 0 ? `${r.primeiro_nome} + ${textoJovens(jovens)}` : r.primeiro_nome, resumo });
    dlg.close('ok');
    renderizar(true); // "As minhas inscrições" já pronta quando a confirmação aparece (sem esperar pela rede)
    mostrarConfirmacao(`Está inscrito(a), ${comGrupo}!`, resumo, eventoDoTurno(turnoId, r.id));
    limparAviso();
    await recarregar();
    renderizar(true);
  } catch (erro) {
    const fechaFolha = ['turno_cheio', 'turno_terminado', 'turno_inexistente'].includes(erro.codigo);
    if (fechaFolha) { dlg.close(); mostrarAviso(mensagemErro(erro)); recarregar(); }
    else {
      const campo = { nome_invalido: campoNome, jovens_invalido: campoJovens, vagas_insuficientes: campoJovens }[erro.codigo] ?? null;
      mostrarErroCampo(mensagemErro(erro), campo);
      if (erro.codigo === 'vagas_insuficientes') recarregar();
    }
  } finally {
    estado.aEnviar = false;
    botao.disabled = false;
    botao.textContent = 'Confirmar';
  }
}

// ── Avisos e confirmação ────────────────────────────────────────────────────

function mostrarAviso(texto) {
  const el = $('aviso');
  el.textContent = texto;
  el.hidden = false;
  el.scrollIntoView({ block: 'nearest' });
}
const limparAviso = () => { $('aviso').hidden = true; $('aviso').textContent = ''; };
const limparConfirmacao = () => { $('confirmacao').hidden = true; preencher($('confirmacao')); };

/** Confirmação escrita, sempre visível até haver outra ação. */
function mostrarConfirmacao(titulo, detalhe, evento = null) {
  const el = $('confirmacao');
  preencher(el, h('span', { class: 'aviso__forma', 'aria-hidden': 'true' }, '✓'),
    h('div', {},
      h('p', {}, h('strong', {}, titulo), detalhe ? ` ${detalhe}` : ''),
      evento && h('button', {
        type: 'button', class: 'botao botao--secundario', dataset: { acao: 'calendario' },
        onclick: () => descarregarIcs(evento),
      }, 'Adicionar ao calendário')));
  el.hidden = false;
  el.scrollIntoView({ block: 'nearest' });
  el.focus({ preventScroll: true });
}

// ── Calendário (.ics) ───────────────────────────────────────────────────────

/** Dados do turno para o calendário (a partir do que a página já carregou); null se o turno já não existir. */
function eventoDoTurno(turnoId, inscricaoId) {
  const turno = estado.dados.turnos.find((t) => t.id === turnoId);
  const posto = estado.dados.postos.find((p) => p.id === turno?.posto_id);
  if (!turno || !posto) return null;
  return {
    uid: uidInscricao(inscricaoId), festa: estado.festa.nome, posto: posto.nome,
    localidade: estado.festa.localidade, inicio: turno.inicio, fim: turno.fim,
  };
}

function descarregarIcs(evento) {
  const ficheiro = new Blob([criarIcs(evento)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(ficheiro);
  const a = h('a', { href: url, download: nomeFicheiroIcs(evento.festa) });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ── As minhas inscrições ────────────────────────────────────────────────────

function desenharMinhas(minhas) {
  $('minhas').hidden = minhas.length === 0;
  preencher($('minhas-lista'), minhas.map((m) => h('li', { class: 'minhas__item' },
    h('p', {}, h('strong', {}, m.nome), ' · ', m.resumo),
    h('button', { type: 'button', class: 'botao botao--secundario', onclick: () => cancelar(m) }, 'Cancelar a minha inscrição'))));
}

async function cancelar(m) {
  const sim = await confirmar({
    titulo: 'Cancelar a inscrição?', texto: `${m.resumo}. Se cancelar, a vaga fica livre para outra pessoa.`,
    rotulo: 'Sim, cancelar', perigo: true,
  });
  if (!sim) return;
  limparConfirmacao(); // uma confirmação anterior não pode passar por resposta a este pedido
  try {
    if ((await cancelarInscricao(m.id, idDispositivo())) !== true) return await tratarNaoCancelada(m);
    minhasInscricoes.remover(m.id);
    limparAviso();
    mostrarConfirmacao('A sua inscrição foi cancelada.', m.resumo);
    await recarregar();
    renderizar(true);
  } catch (erro) {
    mostrarAviso(`Não foi possível confirmar o cancelamento. ${mensagemErro(erro)}`);
  }
}

/** O servidor não cancelou nada: volta a ler a festa e só esquece o registo local se a inscrição já não existir. */
async function tratarNaoCancelada(m) {
  try {
    estado.dados = await carregarDados(estado.festa.id);
  } catch {
    return mostrarAviso('Não foi possível cancelar a inscrição nem atualizar a lista. Verifique a ligação, atualize a página e tente outra vez.');
  }
  const existe = estado.dados.inscricoes.some((i) => i.id === m.id);
  if (!existe) minhasInscricoes.remover(m.id);
  renderizar(true);
  mostrarAviso(existe
    ? 'Não foi possível cancelar a inscrição a partir deste dispositivo. Ela continua na lista: peça à organização da festa para a remover.'
    : 'Não cancelámos nada: esta inscrição já não estava na lista. Atualizámos a lista; se ainda conta com este turno, inscreva-se outra vez ou fale com a organização.');
}

arrancar();
