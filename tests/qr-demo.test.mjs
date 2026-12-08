// B-052: descodifica o QR publicado (módulos -> formato -> máscara -> Reed-Solomon -> texto).
// Descodificador mínimo, só para a versão 5-M (37x37; 2 blocos de 43 dados + 24 de correção).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const URL_DEMO = 'https://davidcacote.github.io/empresa-autonoma/barraca/festa.html?f=demonstracao';
const ler = (f) => readFileSync(new URL(`../apps/barraca/${f}`, import.meta.url), 'utf8');
const N = 37;

const MASCARAS = [
  (y, x) => (y + x) % 2 === 0, (y) => y % 2 === 0, (y, x) => x % 3 === 0, (y, x) => (y + x) % 3 === 0,
  (y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (y, x) => ((y * x) % 2) + ((y * x) % 3) === 0,
  (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2 === 0, (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2 === 0,
];

function matriz(svg) {
  assert.equal(Number(svg.match(/viewBox="0 0 (\d+) /)[1]), N + 8, 'versão 5 com margem de 4 módulos');
  const m = Array.from({ length: N }, () => Array(N).fill(0));
  for (const [, x, y] of svg.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    assert.ok(x >= 4 && y >= 4 && x < N + 4 && y < N + 4, 'módulo dentro da margem branca');
    m[y - 4][x - 4] = 1;
  }
  return m;
}

/** Os 15 bits de formato válidos para um valor de 5 bits (BCH 15,5 com a máscara da norma). */
function formato(v) {
  let r = v << 10;
  for (let i = 14; i >= 10; i--) if (r & (1 << i)) r ^= 0x537 << (i - 10);
  return ((v << 10) | r) ^ 0x5412;
}

const reservado = (y, x) => (y < 9 && (x < 9 || x >= N - 8)) || (y >= N - 8 && x < 9)
  || y === 6 || x === 6 || (y >= 28 && y <= 32 && x >= 28 && x <= 32);

function descodificar(m) {
  for (const [oy, ox] of [[0, 0], [0, N - 7], [N - 7, 0]]) {
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      const anel = Math.max(Math.abs(y - 3), Math.abs(x - 3));
      assert.equal(m[oy + y][ox + x], anel === 2 ? 0 : 1, 'padrão de localização');
    }
  }
  for (let i = 8; i < N - 8; i++) assert.deepEqual([m[6][i], m[i][6]], [1 - (i % 2), 1 - (i % 2)], 'padrão de temporização');

  const bit = (i) => (i < 6 ? m[i][8] : i < 8 ? m[i + 1][8] : m[N - 15 + i][8]);
  let lido = 0;
  for (let i = 0; i < 15; i++) lido |= bit(i) << i;
  const v = [...Array(32).keys()].find((c) => formato(c) === lido);
  assert.notEqual(v, undefined, 'informação de formato válida');
  assert.equal(v >> 3, 0, 'nível de correção M');

  const bits = [];
  let sobe = true;
  for (let col = N - 1; col > 0; col -= 2, sobe = !sobe) {
    if (col === 6) col--;
    for (let i = 0; i < N; i++) {
      const y = sobe ? N - 1 - i : i;
      for (const x of [col, col - 1]) if (!reservado(y, x)) bits.push(m[y][x] ^ Number(MASCARAS[v & 7](y, x)));
    }
  }
  const palavras = Array.from({ length: 134 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  const blocos = [0, 1].map((b) => palavras.filter((_, i) => i % 2 === b));

  // Síndromas Reed-Solomon a zero: os leitores reais aceitam os blocos sem correções.
  const vezes = (a, b) => { let r = 0; for (; b; b >>= 1, a = (a << 1) ^ (a & 0x80 ? 0x11d : 0)) if (b & 1) r ^= a; return r; };
  for (const bloco of blocos) {
    for (let i = 0, alfa = 1; i < 24; i++, alfa = vezes(alfa, 2)) {
      assert.equal(bloco.reduce((s, c) => vezes(s, alfa) ^ c, 0), 0, 'Reed-Solomon');
    }
  }

  const dados = blocos.flatMap((b) => b.slice(0, 43)).map((c) => c.toString(2).padStart(8, '0')).join('');
  assert.equal(dados.slice(0, 4), '0100', 'modo byte');
  const n = parseInt(dados.slice(4, 12), 2);
  return Buffer.from(Array.from({ length: n }, (_, i) => parseInt(dados.slice(12 + i * 8, 20 + i * 8), 2))).toString('utf8');
}

test('o QR publicado descodifica para o link da demonstração', () => {
  assert.equal(descodificar(matriz(ler('qr-demo.svg'))), URL_DEMO);
});

test('as três mensagens e o link escrito usam o mesmo URL, sem serviços externos para o QR', () => {
  const html = ler('divulgar.html');
  const mensagens = [...html.matchAll(/<pre [^>]*data-mensagem>([\s\S]*?)<\/pre>/g)].map((m) => m[1]);
  assert.equal(mensagens.length, 3);
  for (const m of mensagens) assert.ok(m.endsWith(`\n${URL_DEMO}`));
  assert.ok(html.includes(`<p class="demo__url">${URL_DEMO}</p>`));
  assert.match(html, /<img [^>]*src="qr-demo\.svg"/);
});
