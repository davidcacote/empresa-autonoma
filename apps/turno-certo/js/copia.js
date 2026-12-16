// Turno Certo: cópia de segurança em JSON. Módulo puro (sem DOM, sem armazenamento, sem rede).
// Formato: { formato: 'turno-certo-folha', versao: 1, exportadoEm, folha }.
import { folhaValida, normalizarFicha, MAX_POSTOS, MAX_NOME, MAX_HORARIO } from './logica.js';

export const FORMATO = 'turno-certo-folha';
export const VERSAO = 1;
export const MAX_BYTES = 1024 * 1024;

const falha = (erro) => ({ ok: false, erro });
const ERRO_ESQUEMA = 'O ficheiro não é uma folha do Turno Certo válida. Os seus dados não foram alterados.';

/** Cópia profunda só com os campos conhecidos (descarta o resto, sem perder nada do que a app usa). */
function copiarFolha(f) {
  return {
    id: f.id, nome: f.nome, data: f.data,
    postos: f.postos.map((p) => ({
      id: p.id, horario: p.horario, vagas: p.vagas,
      inscricoes: p.inscricoes.map((i) => ({
        ficha: i.ficha, faltou: i.faltou,
        substituto: i.substituto ? { ficha: i.substituto.ficha, validada: i.substituto.validada } : null,
      })),
    })),
  };
}

/** Verificações extra à folhaValida: limites, ids únicos, fichas sem repetição por posto. */
function consistente(f) {
  if (!folhaValida(f)) return false;
  if (f.nome.length > MAX_NOME || f.postos.length === 0 || f.postos.length > MAX_POSTOS) return false;
  if (new Set(f.postos.map((p) => p.id)).size !== f.postos.length) return false;
  return f.postos.every((p) => {
    if (!p.horario.trim() || p.horario.length > MAX_HORARIO) return false;
    const fichas = [];
    for (const i of p.inscricoes) { fichas.push(i.ficha); if (i.substituto) fichas.push(i.substituto.ficha); }
    if (new Set(fichas).size !== fichas.length) return false;
    return p.inscricoes.every((i) => !(i.substituto && !i.faltou) && normalizarFicha(i.ficha) === i.ficha);
  });
}

/** Texto JSON da cópia de segurança de uma folha. */
export function exportarFolha(folha, agora = new Date()) {
  return JSON.stringify({ formato: FORMATO, versao: VERSAO, exportadoEm: agora.toISOString(), folha: copiarFolha(folha) }, null, 2);
}

/** Nome do ficheiro: turno-certo-<festa>-<data>.json (só ASCII). */
export function nomeFicheiro(folha) {
  const slug = String(folha.nome).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `turno-certo-${slug || 'folha'}-${folha.data}.json`;
}

/** Lê e valida um texto exportado. Devolve {ok, folha} ou {ok:false, erro} em PT-PT; nunca lança. */
export function importarFolha(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_BYTES) return falha('O ficheiro é demasiado grande para ser uma folha do Turno Certo. Os seus dados não foram alterados.');
  let d;
  try { d = JSON.parse(texto); } catch { return falha('O ficheiro não é um JSON válido. Os seus dados não foram alterados.'); }
  if (!d || typeof d !== 'object' || Array.isArray(d) || d.formato !== FORMATO) return falha(ERRO_ESQUEMA);
  if (!Number.isInteger(d.versao)) return falha(ERRO_ESQUEMA);
  if (d.versao !== VERSAO) return falha(`Versão do ficheiro desconhecida (${d.versao}). Esta app só lê a versão ${VERSAO}. Os seus dados não foram alterados.`);
  if (!consistente(d.folha)) return falha(ERRO_ESQUEMA);
  return { ok: true, folha: copiarFolha(d.folha) };
}

/** Aplica a folha importada a uma lista de folhas, sem alterar a original: substitui a de mesmo id ou acrescenta. */
export function aplicarImportacao(folhas, folha) {
  const existe = folhas.some((f) => f.id === folha.id);
  return { folhas: existe ? folhas.map((f) => (f.id === folha.id ? folha : f)) : [...folhas, folha], substituiu: existe };
}
