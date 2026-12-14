// Placa Certa: formulário + pré-visualização A4 em direto. Tudo como texto (textContent), sem backend.
import { carregar, estadoDoLink, guardar } from './memoria.js';
import { MODELOS, VARIANTES, modeloBase, modeloPorId, valoresPorDefeito, limitar, montarFolha } from './modelos.js';
import { TEXTO_PARTILHA_NATAL, copiar } from './partilha.js';

const $ = (id) => document.getElementById(id);
function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, v === true ? '' : String(v));
  el.append(...filhos.filter((f) => f != null));
  return el;
}

let modeloId = MODELOS[0].id;
let valores = valoresPorDefeito(modeloId);

function desenharFolha() {
  const folha = $('folha');
  folha.dataset.modelo = modeloId;
  folha.replaceChildren(...montarFolha(modeloId, valores).map((b) => {
    if (b.tipo === 'item') return h('div', { class: 'folha__item' }, h('span', { class: 'folha__nome' }, b.nome), b.preco ? h('span', { class: 'folha__preco' }, b.preco) : null);
    return h('p', { class: `folha__${b.tipo}` }, b.texto);
  }));
}

// Depois da primeira ação da pessoa o link já cumpriu: recarregar deve mostrar o que ficou guardado.
function limparLink() {
  const url = new URL(location.href);
  if (!url.searchParams.has('modelo')) return;
  url.searchParams.delete('modelo');
  history.replaceState(history.state, '', url);
}

function desenharCampos() {
  const m = modeloPorId(modeloBase(modeloId));
  $('campos').replaceChildren(...m.campos.map((c) => {
    const id = `campo-${c.id}`;
    let el;
    if (c.tipo === 'escolha') {
      el = h('select', { id, name: c.id }, ...c.opcoes.map((o) => h('option', { value: o }, o)));
    } else if (c.tipo === 'hora') {
      el = h('input', { id, name: c.id, type: 'time' });
    } else if (c.tipo === 'area') {
      el = h('textarea', { id, name: c.id, rows: 6, maxlength: c.max });
    } else {
      el = h('input', { id, name: c.id, type: 'text', maxlength: c.max });
    }
    el.value = valores[c.id] ?? '';
    el.addEventListener('input', () => { valores[c.id] = limitar(el.value, c.max); limparLink(); guardar(modeloId, valores); desenharFolha(); });
    return h('div', { class: 'campo' }, h('label', { for: id }, c.rotulo), el);
  }));
}

// O texto de partilha é só de Natal; ao mudar de modelo, a mensagem anterior desaparece.
function mostrarPartilha() {
  $('partilha').hidden = modeloId !== 'horario-natal';
  $('partilha-estado').textContent = '';
  $('partilha-manual').hidden = true;
}

async function copiarPartilha() {
  $('partilha-estado').textContent = '';
  const copiou = await copiar(TEXTO_PARTILHA_NATAL);
  $('partilha-manual').hidden = copiou;
  $('partilha-estado').textContent = copiou ? 'Texto copiado.' : 'Não foi possível copiar. Selecione o texto abaixo e copie-o à mão.';
}

function escolherModelo(id) {
  modeloId = id;
  valores = valoresPorDefeito(id);
  desenharCampos();
  desenharFolha();
  mostrarPartilha();
  guardar(modeloId, valores);
}

function iniciar() {
  const sel = $('modelo');
  sel.replaceChildren(...[...MODELOS, ...VARIANTES].map((m) => h('option', { value: m.id }, m.nome)));
  sel.addEventListener('change', () => { limparLink(); escolherModelo(sel.value); });
  $('imprimir').addEventListener('click', () => window.print());
  $('copiar-partilha').addEventListener('click', copiarPartilha);
  $('partilha-texto').value = TEXTO_PARTILHA_NATAL;
  const anterior = carregar();
  // Abrir por link não grava: o texto guardado só é substituído quando a pessoa editar ou mudar de modelo.
  const inicial = estadoDoLink(new URLSearchParams(location.search).get('modelo'), anterior) ?? anterior;
  if (inicial) { modeloId = inicial.modelo; valores = inicial.valores; desenharCampos(); desenharFolha(); mostrarPartilha(); } else escolherModelo(modeloId);
  sel.value = modeloId;
  document.body.dataset.pronto = 'sim';
}
iniciar();
