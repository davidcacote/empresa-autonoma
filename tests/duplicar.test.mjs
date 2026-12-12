// Duplicar uma festa (B-023): conversão pura da festa lida para os valores do formulário.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { festaParaFormulario, somarDias, montarPayloadFesta, validarFesta } from '../apps/barraca/js/logica.js';

const FESTA = { nome: 'Arraial', localidade: 'Ribeira', descricao: null, aceita_jovens: true, data_inicio: '2030-06-22', data_fim: '2030-06-24', slug: 'arraial-abc123', id: 'f1' };
const POSTOS = [{ id: 'p2', nome: 'Grelhados', ordem: 1 }, { id: 'p1', nome: 'Bar', ordem: 0 }];
const T = (posto_id, inicio, fim, vagas = 3) => ({ posto_id, inicio, fim, vagas, ocupadas: 2 });

test('copia os campos, os postos pela ordem e nada de datas, slug ou inscrições', () => {
  const r = festaParaFormulario(FESTA, POSTOS, [T('p2', '2030-06-24T11:00:00Z', '2030-06-24T13:00:00Z', 5), T('p1', '2030-06-22T17:00:00Z', '2030-06-22T19:00:00Z')]);
  assert.deepEqual(r, {
    nome: 'Arraial', localidade: 'Ribeira', descricao: '', aceitaJovens: true, duracaoDias: 3,
    postos: [
      { nome: 'Bar', turnos: [{ diaRel: 0, inicio: '18:00', fim: '20:00', vagas: 3 }] },
      { nome: 'Grelhados', turnos: [{ diaRel: 2, inicio: '12:00', fim: '14:00', vagas: 5 }] },
    ],
  });
});

test('turnos que passam a meia-noite e que começam depois dela: dia e horas de Lisboa', () => {
  const [{ turnos }] = festaParaFormulario(FESTA, [POSTOS[1]], [
    T('p1', '2030-06-22T23:30:00Z', '2030-06-23T01:00:00Z'), // 00h30 do dia 23 em Lisboa
    T('p1', '2030-06-22T21:00:00Z', '2030-06-23T00:00:00Z'), // 22h de dia 22 até à 01h
  ]).postos;
  assert.deepEqual(turnos.map((t) => [t.diaRel, t.inicio, t.fim]), [[0, '22:00', '01:00'], [1, '00:30', '02:00']]);
});

test('mudança de hora: a festa de verão copiada para o inverno mantém as horas locais', () => {
  const festa = { ...FESTA, data_inicio: '2030-10-26', data_fim: '2030-10-27' }; // a hora muda a 27 de outubro
  const [{ turnos }] = festaParaFormulario(festa, [POSTOS[1]], [
    T('p1', '2030-10-26T17:00:00Z', '2030-10-26T19:00:00Z'), // ainda UTC+1
    T('p1', '2030-10-27T18:00:00Z', '2030-10-27T20:00:00Z'), // já UTC+0
  ]).postos;
  assert.deepEqual(turnos.map((t) => [t.diaRel, t.inicio, t.fim]), [[0, '18:00', '20:00'], [1, '18:00', '20:00']]);
});

test('somar dias atravessa meses, anos e a mudança de hora', () => {
  assert.equal(somarDias('2030-03-30', 2), '2030-04-01');
  assert.equal(somarDias('2030-12-31', 1), '2031-01-01');
  assert.equal(somarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(somarDias('2030-06-22', 0), '2030-06-22');
});

test('o resultado, com datas novas, passa na validação e gera o payload completo de criar_festa', () => {
  const r = festaParaFormulario(FESTA, [POSTOS[1]], [T('p1', '2030-06-23T17:00:00Z', '2030-06-23T19:00:00Z')]);
  const f = {
    ...r, dataInicio: '2031-07-04', dataFim: somarDias('2031-07-04', r.duracaoDias - 1),
    postos: r.postos.map((p) => ({ nome: p.nome, turnos: p.turnos.map((t) => ({ ...t, dia: somarDias('2031-07-04', t.diaRel), vagas: String(t.vagas) })) })),
  };
  assert.deepEqual(validarFesta(f, '2031-01-01'), []);
  const { p_festa } = montarPayloadFesta(f);
  assert.deepEqual(p_festa.postos, [{ nome: 'Bar', turnos: [{ dia: '2031-07-05', inicio: '18:00', fim: '20:00', vagas: 3 }] }]);
  assert.equal(p_festa.aceita_jovens, true);
  assert.equal(p_festa.data_fim, '2031-07-06');
});
