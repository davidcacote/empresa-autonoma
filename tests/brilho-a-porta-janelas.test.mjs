import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SERVICOS } from '../apps/brilho-a-porta/js/catalogo.js';
import { datasDisponiveis, hojeEmPortugal, horasLivres, marcar } from '../apps/brilho-a-porta/js/janelas.js';

const HOJE = '2027-03-10';
const DATA = '2027-03-15'; // segunda-feira
const INICIAL = Object.freeze([
  { data: DATA, hora: '09:00', servico: 'completa', equipa: 'A', estado: 'Pendente' },
  { data: DATA, hora: '10:00', servico: 'exterior', equipa: 'B', estado: 'Confirmado' },
]);
const TARDE = ['14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'];
const livres = (pedidos, servico = 'exterior', data = DATA) => horasLivres(pedidos, { data, servico }, HOJE);
const as1130 = { data: DATA, hora: '11:30', servico: 'exterior' };

test('catálogo: 3 serviços com as durações e preços da secção 3', () => {
  assert.deepEqual(SERVICOS.map((s) => [s.id, s.duracao, s.preco]), [['exterior', 60, 20], ['interior', 60, 25], ['completa', 120, 40]]);
});

test('secção 4: horas livres no estado inicial', () => {
  assert.deepEqual(livres(INICIAL), ['11:30', '12:00', ...TARDE]);
  assert.deepEqual(livres(INICIAL, 'completa'), TARDE.slice(0, 5));
});

test('secção 4: equipa A, depois B, e o 3.º pedido é recusado', () => {
  const um = marcar(INICIAL, as1130, HOJE);
  assert.equal(um.pedido.equipa, 'A');
  const dois = marcar(um.pedidos, as1130, HOJE);
  assert.equal(dois.pedido.equipa, 'B');
  const tres = marcar(dois.pedidos, as1130, HOJE);
  assert.equal(tres.ok, false);
  assert.ok(tres.erro);
  assert.deepEqual(livres(dois.pedidos), TARDE);
  assert.equal(INICIAL.length, 2);
});

test('secção 4: cancelar o das 10:00 liberta a manhã da equipa B', () => {
  const p = [INICIAL[0], { ...INICIAL[1], estado: 'Cancelado' }];
  assert.deepEqual(livres(p), ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', ...TARDE]);
});

test('datas: de amanhã a 14 dias, sem domingos nem o próprio dia', () => {
  const datas = datasDisponiveis(HOJE);
  assert.equal(datas[0], '2027-03-11');
  assert.equal(datas.at(-1), '2027-03-24');
  assert.equal(datas.length, 12);
  for (const d of datas) assert.notEqual(new Date(`${d}T00:00:00Z`).getUTCDay(), 0, d);
  // domingo, o próprio dia, o passado, 15 dias (dia útil) e lixo
  for (const data of ['2027-03-14', HOJE, '2027-03-09', '2027-03-25', 'x']) {
    assert.deepEqual(livres([], 'exterior', data), [], data);
    assert.equal(marcar([], { ...as1130, data }, HOJE).ok, false, data);
  }
});

test('blocos: nenhum serviço ultrapassa o fim do bloco', () => {
  for (const s of SERVICOS) {
    for (const h of livres([], s.id)) {
      const [a, b] = h.split(':').map(Number);
      const inicio = a * 60 + b;
      const [de, ate] = inicio < 13 * 60 ? [540, 780] : [840, 1080];
      assert.ok(inicio >= de && inicio + s.duracao <= ate, `${s.id} ${h}`);
    }
  }
  for (const [servico, hora] of [['exterior', '12:30'], ['completa', '11:30'], ['completa', '16:30'], ['exterior', '13:00'], ['exterior', '11:15']]) {
    assert.equal(marcar([], { data: DATA, hora, servico }, HOJE).ok, false, `${servico} ${hora}`);
  }
  assert.equal(marcar([], { data: DATA, hora: '09:00', servico: 'nenhum' }, HOJE).ok, false);
});

test('hoje é calculado na hora de Portugal continental', () => {
  assert.equal(hojeEmPortugal(new Date('2027-06-30T23:30:00Z')), '2027-07-01');
  assert.equal(hojeEmPortugal(new Date('2027-01-31T23:30:00Z')), '2027-01-31');
});
