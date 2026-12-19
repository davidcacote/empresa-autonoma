// Auxiliares de apresentação partilhados pelas páginas de gestão.
export function elemento(tag, texto, classe) {
  const e = document.createElement(tag);
  e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

export const porExtenso = (data) => new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  .format(new Date(`${data}T00:00:00Z`));
