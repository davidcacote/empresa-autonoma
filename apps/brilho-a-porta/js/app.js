import { SERVICOS, AVISO_PRECO } from './catalogo.js';

function elemento(tag, texto, classe) {
  const e = document.createElement(tag);
  e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

document.getElementById('catalogo').replaceChildren(...SERVICOS.map((s) => {
  const li = document.createElement('li');
  const preco = elemento('p', `${s.preco} € `, 'preco');
  preco.append(elemento('span', `(${AVISO_PRECO})`, 'ficticio'));
  li.append(elemento('h3', s.nome), elemento('p', s.inclui), elemento('p', `Duração: ${s.duracao} minutos`), preco);
  return li;
}));
document.body.dataset.pronto = 'sim';
