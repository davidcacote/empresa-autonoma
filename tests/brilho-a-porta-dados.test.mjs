import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAVE, lerPedidos, gravarPedidos, validar } from '../apps/brilho-a-porta/js/dados.js';

const guarda = (valor) => ({ getItem: () => valor, setItem() {} });
const bom = { data: '2027-03-15', hora: '11:30', servico: 'exterior', equipa: 'A', estado: 'Pendente' };

test('a leitura filtra serviços desconhecidos e entradas estragadas', () => {
  const lista = [bom, { ...bom, servico: 'polimento' }, { ...bom, servico: undefined }, null, 'x',
    { ...bom, hora: '25:00' }, { ...bom, data: 7 }, { ...bom, equipa: 'C' }, { ...bom, estado: 'Outro' }];
  assert.deepEqual(lerPedidos(guarda(JSON.stringify(lista))), [bom]);
  for (const v of [null, 'não é JSON', '{"a":1}']) assert.deepEqual(lerPedidos(guarda(v)), [], String(v));
  assert.deepEqual(lerPedidos(null), []);
});

test('gravar e voltar a ler; sem armazenamento devolve false', () => {
  const m = new Map();
  const a = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(gravarPedidos(a, [bom]), true);
  assert.ok(m.has(CHAVE));
  assert.deepEqual(lerPedidos(a), [bom]);
  assert.equal(gravarPedidos(null, [bom]), false);
});

test('validação: nome, telemóvel, morada e local privado são obrigatórios', () => {
  const cheio = { servico: 'exterior', data: '2027-03-15', hora: '11:30', nome: 'Exemplo', telemovel: '+351 900 000 000', morada: 'Rua Inventada, 1', matricula: '', local: true };
  assert.deepEqual(validar(cheio), []);
  for (const [campo, valor] of [['nome', '  '], ['telemovel', ''], ['telemovel', '1234'], ['telemovel', 'abcdefghi'], ['morada', ''], ['local', false], ['hora', ''], ['data', ''], ['servico', 'x']]) {
    const erros = validar({ ...cheio, [campo]: valor });
    assert.deepEqual(erros.map((e) => e.campo), [campo], `${campo}=${valor}`);
    assert.ok(erros[0].mensagem);
  }
});
