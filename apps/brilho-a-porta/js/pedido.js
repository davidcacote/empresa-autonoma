import { servicoPorId, AVISO_PRECO } from './catalogo.js';
import { gravarPedidos } from './dados.js';
import { apagar, cancelarPeloCliente, podeCancelar, procurar, vistaPublica } from './gestao.js';
import { armazenamentoLocal, lerEPurgar } from './local.js';
import { elemento, porExtenso } from './formato.js';

const $ = (id) => document.getElementById(id);
const armazenamento = armazenamentoLocal();
const codigo = () => decodeURIComponent(window.location.hash.slice(1));

function mostrarNaoEncontrado() {
  $('encontrado').hidden = true;
  $('nao-encontrado').hidden = false;
  $('t-nao').focus();
}

function mostrar(pedido) {
  const v = vistaPublica(pedido);
  const s = servicoPorId(v.servico);
  $('nao-encontrado').hidden = true;
  $('encontrado').hidden = false;
  $('estado').textContent = v.estado;
  const linhas = [['Serviço', s.nome], ['Preço', `${s.preco} € (${AVISO_PRECO})`], ['Dia', porExtenso(v.data)], ['Hora', v.hora],
    ['Nome', v.nome], ['Telemóvel', v.telemovel || 'não indicado'], ['Matrícula', v.matricula || 'não indicada']];
  $('resumo').replaceChildren(...linhas.flatMap(([t, d]) => [elemento('dt', t), elemento('dd', d)]));
  const ativo = podeCancelar(pedido);
  const aindaAtivo = pedido.estado === 'Pendente' || pedido.estado === 'Confirmado';
  $('cancelar').hidden = !ativo;
  $('aviso-cancelar').textContent = aindaAtivo && !ativo ? 'Já não é possível cancelar: a hora de início já passou.' : '';
  $('confirmar-apagar').hidden = true;
  $('apagar').hidden = false;
}

function atualizar() {
  $('mensagem').textContent = '';
  const pedido = procurar(lerEPurgar(armazenamento), codigo());
  if (pedido) mostrar(pedido); else mostrarNaoEncontrado();
}

$('cancelar').addEventListener('click', () => {
  const r = cancelarPeloCliente(lerEPurgar(armazenamento), codigo());
  if (!r.ok) { atualizar(); $('mensagem').textContent = r.erro; return; }
  if (!gravarPedidos(armazenamento, r.pedidos)) { $('mensagem').textContent = 'Não foi possível guardar a alteração neste navegador.'; return; }
  atualizar();
  $('mensagem').textContent = 'Pedido cancelado. A hora ficou livre.';
  $('t-estado').focus();
});

$('apagar').addEventListener('click', () => {
  $('confirmar-apagar').hidden = false;
  $('apagar').hidden = true;
  $('apagar-nao').focus();
});
$('apagar-nao').addEventListener('click', () => {
  $('confirmar-apagar').hidden = true;
  $('apagar').hidden = false;
  $('apagar').focus();
});
$('apagar-sim').addEventListener('click', () => {
  const r = apagar(lerEPurgar(armazenamento), codigo());
  if (r.ok && !gravarPedidos(armazenamento, r.pedidos)) { $('mensagem').textContent = 'Não foi possível apagar neste navegador.'; return; }
  mostrarNaoEncontrado();
});

window.addEventListener('hashchange', atualizar);
atualizar();
document.body.dataset.pronto = 'sim';
