// Catálogo: serviços, durações e preços FICTÍCIOS (secção 3 dos requisitos).
export const AVISO_PRECO = 'preço fictício, demonstração';

export const SERVICOS = Object.freeze([
  { id: 'exterior', nome: 'Exterior a seco', inclui: 'Carroçaria, vidros, jantes', duracao: 60, preco: 20 },
  { id: 'interior', nome: 'Interior', inclui: 'Aspiração, tablier, vidros interiores', duracao: 60, preco: 25 },
  { id: 'completa', nome: 'Completa a seco', inclui: 'Exterior e interior', duracao: 120, preco: 40 },
].map((s) => Object.freeze(s)));

export const servicoPorId = (id) => SERVICOS.find((s) => s.id === id) ?? null;
