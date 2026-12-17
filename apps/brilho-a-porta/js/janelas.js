// Janelas por capacidade (secção 4 dos requisitos): lógica pura, sem DOM nem armazenamento.
// Datas em "AAAA-MM-DD" e horas em "HH:MM", sempre na hora de Portugal continental.
// Um pedido é { data, hora, servico, equipa, estado }.
import { servicoPorId } from './catalogo.js';

export const PARAMETROS = Object.freeze({
  equipas: ['A', 'B'],
  blocos: [['09:00', '13:00'], ['14:00', '18:00']],
  passo: 30,
  margem: 30,
  diasAFrente: 14,
});

const minutos = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const hora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Data de hoje em Portugal continental, seja qual for o fuso do aparelho. */
export function hojeEmPortugal(agora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(agora).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Datas marcáveis: de amanhã a 14 dias, sem domingos. */
export function datasDisponiveis(hoje) {
  const datas = [];
  for (let i = 1; i <= PARAMETROS.diasAFrente; i++) {
    const d = new Date(`${hoje}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    if (d.getUTCDay() !== 0) datas.push(d.toISOString().slice(0, 10));
  }
  return datas;
}

/** Inícios em que o serviço (sem a margem) cabe inteiro num bloco. */
function inicios(duracao) {
  return PARAMETROS.blocos.flatMap(([de, ate]) => {
    const lista = [];
    for (let m = minutos(de); m + duracao <= minutos(ate); m += PARAMETROS.passo) lista.push(m);
    return lista;
  });
}

/** Primeira equipa sem sobreposição (margem incluída), ou null. Cancelados não ocupam. */
function equipaLivre(pedidos, data, inicio, duracao) {
  const fim = inicio + duracao + PARAMETROS.margem;
  return PARAMETROS.equipas.find((equipa) => !pedidos.some((p) => {
    if (p.equipa !== equipa || p.data !== data || p.estado === 'Cancelado') return false;
    const de = minutos(p.hora);
    return inicio < de + servicoPorId(p.servico).duracao + PARAMETROS.margem && de < fim;
  })) ?? null;
}

export function horasLivres(pedidos, { data, servico }, hoje) {
  const s = servicoPorId(servico);
  if (!s || !datasDisponiveis(hoje).includes(data)) return [];
  return inicios(s.duracao).filter((m) => equipaLivre(pedidos, data, m, s.duracao)).map(hora);
}

/** Revalida a disponibilidade e devolve uma lista nova; não altera a recebida. */
export function marcar(pedidos, { data, hora: h, servico }, hoje) {
  if (!horasLivres(pedidos, { data, servico }, hoje).includes(h)) return { ok: false, erro: 'Essa hora não está disponível.' };
  const equipa = equipaLivre(pedidos, data, minutos(h), servicoPorId(servico).duracao);
  const pedido = { data, hora: h, servico, equipa, estado: 'Pendente' };
  return { ok: true, pedido, pedidos: [...pedidos, pedido] };
}
