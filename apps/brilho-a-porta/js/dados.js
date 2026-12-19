// Validação do formulário e gravação local. Sem DOM; o armazenamento é recebido por parâmetro.
import { servicoPorId } from './catalogo.js';
import { PARAMETROS } from './janelas.js';

export const CHAVE = 'brilho-a-porta:pedidos';
const ESTADOS = ['Pendente', 'Confirmado', 'Concluído', 'Cancelado'];

const texto = (v) => (typeof v === 'string' ? v.trim() : '');

const valido = (p) => Boolean(p)
  && (p.id === undefined || /^[0-9a-f]{32}$/.test(p.id))
  && servicoPorId(p.servico) !== null
  && /^\d{4}-\d{2}-\d{2}$/.test(p.data)
  && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.hora)
  && PARAMETROS.equipas.includes(p.equipa)
  && ESTADOS.includes(p.estado);

/** Lê os pedidos e ignora o que não reconhece (serviços desconhecidos, entradas estragadas). */
export function lerPedidos(armazenamento) {
  try {
    const lista = JSON.parse(armazenamento.getItem(CHAVE) ?? '[]');
    return Array.isArray(lista) ? lista.filter(valido) : [];
  } catch { return []; }
}

export function gravarPedidos(armazenamento, pedidos) {
  try {
    armazenamento.setItem(CHAVE, JSON.stringify(pedidos));
    return true;
  } catch { return false; }
}

/** Devolve os erros pela ordem dos campos no formulário: [{ campo, mensagem }]. */
export function validar(f) {
  const erros = [];
  const erro = (campo, mensagem) => erros.push({ campo, mensagem });
  if (!servicoPorId(f.servico)) erro('servico', 'Escolha um serviço.');
  if (!texto(f.data)) erro('data', 'Escolha um dia.');
  if (!texto(f.hora)) erro('hora', 'Escolha uma hora.');
  if (!texto(f.nome)) erro('nome', 'Indique o seu nome próprio, para o identificarmos à chegada.');
  const telemovel = texto(f.telemovel);
  if (!telemovel) erro('telemovel', 'Indique um telemóvel, para o contacto sobre o serviço.');
  else if (!/^\+?[\d ]+$/.test(telemovel) || telemovel.replace(/\D/g, '').length < 9) {
    erro('telemovel', 'O telemóvel tem de ter pelo menos 9 algarismos (só algarismos, espaços e +).');
  }
  if (!texto(f.morada)) erro('morada', 'Indique a morada e o lugar onde está o carro.');
  if (f.local !== true) erro('local', 'Confirme que tem um local privado e autorização para o usar.');
  return erros;
}
