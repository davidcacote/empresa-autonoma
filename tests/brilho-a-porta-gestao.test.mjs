import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agendaDoDia, agoraEmPortugal, apagar, cancelarPeloCliente, mudarEstado, novoCodigo, podeCancelar, purgar, vistaPublica, FORMATO_CODIGO } from '../apps/brilho-a-porta/js/gestao.js';
import { horasLivres } from '../apps/brilho-a-porta/js/janelas.js';
import { lerPedidos } from '../apps/brilho-a-porta/js/dados.js';

const ID = (n) => String(n).padStart(32, 'a');
const base = { data: '2027-03-15', hora: '11:30', servico: 'exterior', equipa: 'A', estado: 'Pendente', nome: 'Exemplo', telemovel: '900 123 456', morada: 'Rua Inventada, 1, garagem do prédio', matricula: 'AB-12-CD' };
const p = (n, extra = {}) => ({ ...base, id: ID(n), ...extra });
const antes = new Date('2027-03-15T11:29:00Z'); // 11:29 em Lisboa (inverno, UTC+0)
const noInicio = new Date('2027-03-15T11:30:00Z');

test('códigos: 32 hexadecimais, aleatórios e aceites pela leitura', () => {
  const a = novoCodigo();
  assert.match(a, FORMATO_CODIGO);
  assert.notEqual(a, novoCodigo());
  assert.equal(lerPedidos({ getItem: () => JSON.stringify([{ ...p(1), id: a }]) }).length, 1);
  assert.equal(lerPedidos({ getItem: () => JSON.stringify([{ ...p(1), id: '../x' }]) }).length, 0);
});

test('critério 6: a vista do link não revela morada, telemóvel nem matrícula completos', () => {
  const v = vistaPublica(p(1));
  const texto = JSON.stringify(v);
  assert.equal(v.estado, 'Pendente');
  assert.ok(!('morada' in v));
  for (const segredo of ['Rua Inventada', '900 123 456', '900123456', '123', 'AB-12-CD', 'AB', '12']) assert.ok(!texto.includes(segredo), segredo);
  assert.equal(v.telemovel, '…456');
  assert.equal(v.matricula, '…CD');
  assert.equal(vistaPublica(p(1, { matricula: '' })).matricula, '');
});

test('critério 6: código desconhecido ou malformado não encontra nada', () => {
  assert.equal(cancelarPeloCliente([p(1)], 'x', antes).ok, false);
  assert.equal(apagar([p(1)], ID(2)).ok, false);
});

test('hora de Portugal: no verão é UTC+1', () => {
  assert.deepEqual(agoraEmPortugal(new Date('2027-07-01T22:30:00Z')), { data: '2027-07-01', hora: '23:30' });
  assert.deepEqual(agoraEmPortugal(new Date('2027-07-01T23:30:00Z')), { data: '2027-07-02', hora: '00:30' });
});

test('critério 7: cancelar liberta a janela', () => {
  const cheio = [p(1, { equipa: 'A' }), p(2, { equipa: 'B' })];
  const livres = (ps) => horasLivres(ps, { data: base.data, servico: 'exterior' }, '2027-03-10');
  assert.ok(!livres(cheio).includes('11:30'));
  const r = cancelarPeloCliente(cheio, ID(2), antes);
  assert.equal(r.ok, true);
  assert.equal(r.pedidos.find((x) => x.id === ID(2)).estado, 'Cancelado');
  assert.ok(livres(r.pedidos).includes('11:30'));
  assert.equal(cheio[1].estado, 'Pendente', 'não altera a lista recebida');
});

test('critério 7: à hora de início e depois já não se cancela', () => {
  assert.equal(podeCancelar(p(1), antes), true);
  assert.equal(podeCancelar(p(1), noInicio), false);
  assert.equal(podeCancelar(p(1), new Date('2027-03-16T09:00:00Z')), false);
  const r = cancelarPeloCliente([p(1)], ID(1), noInicio);
  assert.equal(r.ok, false);
  assert.ok(r.erro);
  assert.equal(podeCancelar(p(1, { estado: 'Confirmado' }), antes), true);
  for (const estado of ['Concluído', 'Cancelado']) assert.equal(podeCancelar(p(1, { estado }), antes), false, estado);
});

test('critério 8: apagar remove o pedido e depois não se encontra', () => {
  const r = apagar([p(1), p(2)], ID(1));
  assert.equal(r.ok, true);
  assert.deepEqual(r.pedidos.map((x) => x.id), [ID(2)]);
  assert.equal(apagar(r.pedidos, ID(1)).ok, false);
  // apagar um pedido ativo também liberta a janela
  assert.ok(horasLivres(apagar([p(1), p(2, { equipa: 'B' })], ID(1)).pedidos, { data: base.data, servico: 'exterior' }, '2027-03-10').includes('11:30'));
});

test('critério 9: a agenda ordena por hora e equipa, só desse dia', () => {
  const ps = [p(1, { hora: '14:00', equipa: 'A' }), p(2, { hora: '09:00', equipa: 'B' }), p(3, { hora: '09:00', equipa: 'A' }), p(4, { data: '2027-03-16', hora: '09:00' })];
  assert.deepEqual(agendaDoDia(ps, base.data).map((x) => x.id), [ID(3), ID(2), ID(1)]);
  assert.deepEqual(ps.map((x) => x.id), [ID(1), ID(2), ID(3), ID(4)], 'não altera a lista recebida');
  assert.deepEqual(agendaDoDia(ps, '2027-03-20'), []);
});

test('critério 9: só as transições da secção 2', () => {
  const todos = ['Pendente', 'Confirmado', 'Concluído', 'Cancelado'];
  const permitidas = new Set(['Pendente>Confirmado', 'Confirmado>Concluído', 'Pendente>Cancelado', 'Confirmado>Cancelado']);
  for (const de of todos) {
    for (const para of todos) {
      const r = mudarEstado([p(1, { estado: de })], ID(1), para);
      assert.equal(r.ok, permitidas.has(`${de}>${para}`), `${de} > ${para}`);
      if (r.ok) assert.equal(r.pedidos[0].estado, para);
    }
  }
  assert.equal(mudarEstado([p(1)], ID(1), 'Inventado').ok, false);
});

test('critério 10: mais de 30 dias sobre o serviço é purgado, seja qual for o estado', () => {
  const ps = ['Pendente', 'Confirmado', 'Concluído', 'Cancelado'].map((estado, i) => p(i + 1, { estado }));
  assert.equal(purgar(ps, '2027-04-14').length, 4, 'no 30.º dia ainda existe');
  assert.equal(purgar(ps, '2027-04-15').length, 0, 'no 31.º dia deixa de existir');
  assert.deepEqual(purgar([p(1), p(2, { data: '2027-04-10' })], '2027-04-15').map((x) => x.id), [ID(2)]);
});
