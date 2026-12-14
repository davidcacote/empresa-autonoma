import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEXTO_PARTILHA_NATAL, copiar } from '../apps/placa-certa/js/partilha.js';

test('o texto copiado é o de partilha-natal.txt (sem a quebra de linha final)', () => {
  const ficheiro = readFileSync(new URL('../apps/placa-certa/partilha-natal.txt', import.meta.url), 'utf8');
  assert.equal(TEXTO_PARTILHA_NATAL, ficheiro.replace(/\r?\n$/, ''));
});

test('copiar: true só se a área de transferência aceitar; ausente ou rejeitada devolve false', async () => {
  let escrito;
  assert.equal(await copiar('a', { writeText: async (t) => { escrito = t; } }), true);
  assert.equal(escrito, 'a');
  assert.equal(await copiar('a', { writeText: async () => { throw new Error('negado'); } }), false);
  assert.equal(await copiar('a', {}), false);
  assert.equal(await copiar('a', null), false);
});
