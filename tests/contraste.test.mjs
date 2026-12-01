import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// B-016: contraste WCAG >= 7:1 (AAA) no texto da Barraca; 3:1 em elementos gráficos.
const CSS = new URL('../apps/barraca/styles/', import.meta.url);
const tokensCss = readFileSync(new URL('tokens.css', CSS), 'utf8');
const tokens = Object.fromEntries([...tokensCss.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2]]));

const canal = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminancia = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => canal(parseInt(hex.slice(i, i + 2), 16))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const racio = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [texto, fundo, onde se usa]
const TEXTO = [
  ['tinta', 'creme', 'corpo, rótulos, botão secundário/dia selecionado (invertido)'],
  ['tinta', 'papel', 'cartões, campos, botões, folha'],
  ['tinta', 'creme-2', 'cabeçalho de posto, buraco urgente, bilhetes'],
  ['creme', 'tinta', 'dia selecionado, link "saltar"'],
  ['tinta-suave', 'creme', 'descrição, rodapé, "Só vagas livres"'],
  ['tinta-suave', 'papel', 'dicas, nomes vazios, vagas'],
  ['tinta-suave', 'creme-2', 'texto secundário em faixas'],
  ['vermelho-escuro', 'creme', 'ligações, marca, botão texto'],
  ['vermelho-escuro', 'papel', 'botão perigo suave, erros'],
  ['vermelho-escuro', 'creme-2', 'buraco urgente'],
  ['papel', 'vermelho', 'botão primário (par fraco: 5,34:1 antes)'],
  ['papel', 'vermelho-escuro', 'botão perigo, ícone de erro, hover/ativo'],
  ['pinho', 'papel', 'ponto direto, "copiado", estado livre'],
  ['pinho', 'creme', 'ponto direto, "copiado" no fundo da página'],
  ['papel', 'pinho', 'ícone de sucesso'],
  ['tinta', 'ambar', 'cartão "quase cheio" (par fraco: 6,29:1 antes)'],
  ['cinza-texto', 'cinza', 'botão desativado, cartão "cheio"/terminado'],
  ['cinza-texto', 'papel', 'hora de turno cheio/terminado'],
];
// Elementos gráficos / bordas (WCAG 1.4.11): 3:1. (A faixa âmbar do bilhete é decorativa e não transmite informação: o bilhete tem borda de tinta.)
const GRAFICO = [
  ['tinta', 'creme', 'bordas e foco'],
  ['tinta', 'papel', 'bordas de campos e cartões'],
  ['tinta-suave', 'papel', 'bordas tracejadas'],
  ['pinho', 'papel', 'bandeira de livre, pista do interruptor'],
  ['vermelho', 'papel', 'bandeira do estado vazio'],
  ['tinta', 'ambar', 'meio-círculo de "quase cheio"'],
];

const cor = (n) => { assert.ok(tokens[n], `token --${n} em falta`); return tokens[n]; };

for (const [t, f, uso] of TEXTO) {
  test(`texto --${t} sobre --${f} >= 7:1 (${uso})`, () => {
    const r = racio(cor(t), cor(f));
    assert.ok(r >= 7, `${t} sobre ${f}: ${r.toFixed(2)}:1 < 7:1`);
  });
}
for (const [t, f, uso] of GRAFICO) {
  test(`gráfico --${t} sobre --${f} >= 3:1 (${uso})`, () => {
    const r = racio(cor(t), cor(f));
    assert.ok(r >= 3, `${t} sobre ${f}: ${r.toFixed(2)}:1 < 3:1`);
  });
}

test('texto em botões usa tokens (sem #fff solto) no CSS da Barraca', () => {
  const base = readFileSync(new URL('base.css', CSS), 'utf8');
  assert.doesNotMatch(base, /color:\s*#[0-9a-fA-F]{3,6}/);
});
