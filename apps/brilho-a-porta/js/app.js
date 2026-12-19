import { SERVICOS, AVISO_PRECO, servicoPorId } from './catalogo.js';
import { datasDisponiveis, hojeEmPortugal, horasLivres, marcar } from './janelas.js';
import { gravarPedidos, validar } from './dados.js';
import { novoCodigo } from './gestao.js';
import { armazenamentoLocal, lerEPurgar } from './local.js';

const EXEMPLO = { nome: 'Exemplo', telemovel: '900 000 000', morada: 'Rua Inventada, 1, garagem do prédio, lugar 3', matricula: 'AA-00-AA' };
const $ = (id) => document.getElementById(id);

function elemento(tag, texto, classe) {
  const e = document.createElement(tag);
  e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

const porExtenso = (data) => new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  .format(new Date(`${data}T00:00:00Z`));

$('catalogo').replaceChildren(...SERVICOS.map((s) => {
  const li = document.createElement('li');
  const preco = elemento('p', `${s.preco} € `, 'preco');
  preco.append(elemento('span', `(${AVISO_PRECO})`, 'ficticio'));
  li.append(elemento('h3', s.nome), elemento('p', s.inclui), elemento('p', `Duração: ${s.duracao} minutos`), preco);
  return li;
}));

// Sem acesso ao armazenamento, os pedidos ficam só em memória.
const armazenamento = armazenamentoLocal();
let emMemoria = null;
const pedidos = () => emMemoria ?? lerEPurgar(armazenamento);

const form = $('marcar');
const campo = (nome) => form.elements[nome];

$('servico').append(...SERVICOS.map((s) => new Option(`${s.nome} · ${s.duracao} min · ${s.preco} € (fictício)`, s.id)));

function atualizarDatas() {
  const escolhida = campo('data').value;
  const datas = datasDisponiveis(hojeEmPortugal());
  campo('data').replaceChildren(...datas.map((d) => new Option(porExtenso(d), d)));
  if (datas.includes(escolhida)) campo('data').value = escolhida;
}

function atualizarHoras() {
  const escolhida = campo('hora').value;
  const horas = horasLivres(pedidos(), { data: campo('data').value, servico: campo('servico').value }, hojeEmPortugal());
  campo('hora').replaceChildren(new Option(horas.length ? 'Escolha a hora' : 'Sem horas livres neste dia', ''), ...horas.map((h) => new Option(h, h)));
  if (horas.includes(escolhida)) campo('hora').value = escolhida;
}

function mostrarErros(erros) {
  for (const e of form.querySelectorAll('[aria-invalid]')) e.removeAttribute('aria-invalid');
  for (const p of form.querySelectorAll('.erro')) p.textContent = '';
  for (const { campo: nome, mensagem } of erros) {
    campo(nome).setAttribute('aria-invalid', 'true');
    $(`erro-${nome}`).textContent = mensagem;
  }
  const resumo = $('erros');
  resumo.hidden = erros.length === 0;
  resumo.querySelector('ul').replaceChildren(...erros.map(({ campo: nome, mensagem }) => {
    const li = document.createElement('li');
    const a = elemento('a', mensagem);
    a.href = `#${nome}`;
    a.addEventListener('click', (ev) => { ev.preventDefault(); campo(nome).focus(); });
    li.append(a);
    return li;
  }));
  if (erros.length) resumo.focus();
}

function confirmar(pedido, gravado) {
  const ligacao = new URL(`pedido.html#${pedido.id}`, window.location.href).href;
  const s = servicoPorId(pedido.servico);
  const linhas = [['Serviço', s.nome], ['Preço', `${s.preco} € (${AVISO_PRECO})`], ['Dia', porExtenso(pedido.data)], ['Hora', pedido.hora], ['Estado', pedido.estado]];
  $('resumo').replaceChildren(...linhas.flatMap(([t, v]) => [elemento('dt', t), elemento('dd', v)]));
  const a = $('ligacao-pedido');
  a.href = ligacao;
  a.textContent = ligacao;
  $('sem-gravacao').hidden = gravado;
  form.reset();
  form.hidden = true;
  $('confirmacao').hidden = false;
  $('t-confirmacao').focus();
}

form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const dados = Object.fromEntries(['servico', 'data', 'hora', 'nome', 'telemovel', 'morada', 'matricula'].map((n) => [n, campo(n).value]));
  const erros = validar({ ...dados, local: campo('local').checked });
  if (erros.length) return mostrarErros(erros);
  // Volta a ler ao gravar: outro separador pode ter ocupado a vaga entretanto.
  const r = marcar(pedidos(), dados, hojeEmPortugal());
  if (!r.ok) {
    atualizarDatas();
    atualizarHoras();
    return mostrarErros([{ campo: 'hora', mensagem: `${r.erro} Escolha outra hora ou outro dia.` }]);
  }
  mostrarErros([]);
  const contacto = Object.fromEntries(['nome', 'telemovel', 'morada', 'matricula'].map((n) => [n, dados[n].trim()]));
  const novos = [...r.pedidos.slice(0, -1), { ...r.pedido, id: novoCodigo(), ...contacto }];
  const gravado = gravarPedidos(armazenamento, novos);
  if (!gravado) emMemoria = novos;
  confirmar(novos.at(-1), gravado);
});

campo('servico').addEventListener('change', atualizarHoras);
campo('data').addEventListener('change', atualizarHoras);
$('exemplo').addEventListener('click', () => {
  for (const [nome, valor] of Object.entries(EXEMPLO)) campo(nome).value = valor;
});
$('outro').addEventListener('click', () => {
  $('confirmacao').hidden = true;
  form.hidden = false;
  atualizarDatas();
  atualizarHoras();
  campo('servico').focus();
});

atualizarDatas();
atualizarHoras();
form.hidden = false;
document.body.dataset.pronto = 'sim';
