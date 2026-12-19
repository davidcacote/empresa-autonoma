// Acesso ao armazenamento local partilhado pelas páginas. Sem acesso, devolve null.
import { lerPedidos, gravarPedidos } from './dados.js';
import { novoCodigo, purgar } from './gestao.js';
import { hojeEmPortugal } from './janelas.js';

export function armazenamentoLocal() {
  try { return window.localStorage; } catch { return null; }
}

/** Lê os pedidos e apaga os que passaram o prazo de conservação (secção 5). */
export function lerEPurgar(armazenamento, agora = new Date()) {
  const todos = lerPedidos(armazenamento);
  const purgados = purgar(todos, hojeEmPortugal(agora));
  // Pedidos da fatia 1 não têm código: ganham um, para poderem ser geridos.
  const ficam = purgados.map((p) => (p.id ? p : { ...p, id: novoCodigo() }));
  if (ficam.length !== todos.length || ficam.some((p, i) => p !== purgados[i])) gravarPedidos(armazenamento, ficam);
  return ficam;
}
