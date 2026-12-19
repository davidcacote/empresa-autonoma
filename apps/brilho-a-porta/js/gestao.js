// Gestão dos pedidos (secções 2 e 5 dos requisitos): lógica pura, sem DOM nem armazenamento.
// Um pedido gravado é { id, data, hora, servico, equipa, estado, nome, telemovel, morada, matricula }.
import { hojeEmPortugal } from './janelas.js';

export const DIAS_CONSERVACAO = 30;
export const TRANSICOES = Object.freeze({
  Pendente: ['Confirmado', 'Cancelado'],
  Confirmado: ['Concluído', 'Cancelado'],
  'Concluído': [],
  Cancelado: [],
});
export const FORMATO_CODIGO = /^[0-9a-f]{32}$/;

/** Código aleatório de 128 bits em hexadecimal; sem dados pessoais. */
export function novoCodigo(preencher = (b) => crypto.getRandomValues(b)) {
  return [...preencher(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Dia e hora de agora em Portugal continental, como { data, hora }. */
export function agoraEmPortugal(agora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(agora).map((x) => [x.type, x.value]));
  return { data: hojeEmPortugal(agora), hora: `${p.hour}:${p.minute}` };
}

const somarDias = (data, n) => {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Remove os pedidos com mais de 30 dias sobre o dia do serviço, seja qual for o estado. */
export const purgar = (pedidos, hoje) => pedidos.filter((p) => hoje <= somarDias(p.data, DIAS_CONSERVACAO));

export const procurar = (pedidos, codigo) => (FORMATO_CODIGO.test(String(codigo)) ? pedidos.find((p) => p.id === codigo) ?? null : null);

/** O cliente só cancela pedidos ativos e só antes da hora de início. */
export function podeCancelar(pedido, agora = new Date()) {
  if (!TRANSICOES[pedido.estado]?.includes('Cancelado')) return false;
  const { data, hora } = agoraEmPortugal(agora);
  return `${data}T${hora}` < `${pedido.data}T${pedido.hora}`;
}

/** Muda o estado só se a transição existir. Devolve lista nova. */
export function mudarEstado(pedidos, codigo, novo) {
  const p = procurar(pedidos, codigo);
  if (!p) return { ok: false, erro: 'Pedido não encontrado.' };
  if (!TRANSICOES[p.estado]?.includes(novo)) return { ok: false, erro: `Um pedido ${p.estado.toLowerCase()} não passa a ${novo.toLowerCase()}.` };
  return { ok: true, pedidos: pedidos.map((x) => (x === p ? { ...x, estado: novo } : x)) };
}

export function cancelarPeloCliente(pedidos, codigo, agora = new Date()) {
  const p = procurar(pedidos, codigo);
  if (!p) return { ok: false, erro: 'Pedido não encontrado.' };
  if (!podeCancelar(p, agora)) return { ok: false, erro: 'Já não é possível cancelar este pedido.' };
  return mudarEstado(pedidos, codigo, 'Cancelado');
}

/** Apaga o pedido (e com ele os dados pessoais); a janela fica livre. */
export function apagar(pedidos, codigo) {
  const p = procurar(pedidos, codigo);
  return p ? { ok: true, pedidos: pedidos.filter((x) => x !== p) } : { ok: false, erro: 'Pedido não encontrado.' };
}

/** Pedidos de um dia por hora e, à mesma hora, por equipa. */
export const agendaDoDia = (pedidos, data) => pedidos.filter((p) => p.data === data)
  .sort((a, b) => a.hora.localeCompare(b.hora) || a.equipa.localeCompare(b.equipa));

const ultimos = (valor, n) => String(valor ?? '').replace(/[^0-9A-Za-z]/g, '').slice(-n);

/** O que a página do link pode mostrar: sem morada e só o fim do telemóvel e da matrícula. */
export function vistaPublica(p) {
  const matricula = ultimos(p.matricula, 2);
  return {
    estado: p.estado, servico: p.servico, data: p.data, hora: p.hora,
    nome: String(p.nome ?? ''),
    telemovel: ultimos(p.telemovel, 3) ? `…${ultimos(p.telemovel, 3)}` : '',
    matricula: matricula ? `…${matricula}` : '',
  };
}
