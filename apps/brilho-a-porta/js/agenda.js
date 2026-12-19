import { servicoPorId } from './catalogo.js';
import { gravarPedidos } from './dados.js';
import { agendaDoDia, mudarEstado, TRANSICOES } from './gestao.js';
import { hojeEmPortugal } from './janelas.js';
import { armazenamentoLocal, lerEPurgar } from './local.js';
import { elemento, porExtenso } from './formato.js';

const $ = (id) => document.getElementById(id);
const armazenamento = armazenamentoLocal();
const ACOES = { Confirmado: 'Confirmar', 'Concluído': 'Concluir', Cancelado: 'Cancelar' };

function desenharDias(pedidos, escolhido) {
  const hoje = hojeEmPortugal();
  const dias = [...new Set([hoje, ...pedidos.map((p) => p.data)])].sort();
  $('dia').replaceChildren(...dias.map((d) => new Option(`${porExtenso(d)}${d === hoje ? ' (hoje)' : ''}`, d)));
  const futuro = dias.find((d) => d >= hoje && pedidos.some((p) => p.data === d));
  $('dia').value = dias.includes(escolhido) ? escolhido : (futuro ?? hoje);
}

function cartao(p) {
  const s = servicoPorId(p.servico);
  const li = document.createElement('li');
  li.dataset.id = p.id ?? '';
  const t = elemento('h2', `${p.hora} · Equipa ${p.equipa} · ${s.nome}`);
  const dl = document.createElement('dl');
  dl.append(...[['Estado', p.estado], ['Nome', p.nome], ['Telemóvel', p.telemovel], ['Morada', p.morada], ['Matrícula', p.matricula || 'não indicada']]
    .flatMap(([k, v]) => [elemento('dt', k), elemento('dd', String(v ?? ''))]));
  li.append(t, dl);
  for (const novo of TRANSICOES[p.estado] ?? []) {
    const b = elemento('button', ACOES[novo]);
    b.type = 'button';
    b.setAttribute('aria-label', `${ACOES[novo]} o pedido das ${p.hora}, equipa ${p.equipa}`);
    b.addEventListener('click', () => mudar(p.id, novo));
    li.append(b);
  }
  return li;
}

function desenhar(mensagem = '') {
  const pedidos = lerEPurgar(armazenamento);
  desenharDias(pedidos, $('dia').value);
  const lista = agendaDoDia(pedidos, $('dia').value);
  $('agenda').replaceChildren(...lista.map(cartao));
  $('vazio').hidden = lista.length > 0;
  $('mensagem').textContent = mensagem;
}

function mudar(id, novo) {
  const r = mudarEstado(lerEPurgar(armazenamento), id, novo);
  if (!r.ok) return desenhar(r.erro);
  if (!gravarPedidos(armazenamento, r.pedidos)) return desenhar('Não foi possível guardar a alteração neste navegador.');
  desenhar(`Pedido ${novo === 'Cancelado' ? 'cancelado' : novo.toLowerCase()}.`);
}

$('dia').addEventListener('change', () => desenhar());
desenhar();
document.body.dataset.pronto = 'sim';
