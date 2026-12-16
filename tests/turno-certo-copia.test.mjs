import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../apps/turno-certo/js/logica.js';
import { exportarFolha, importarFolha, nomeFicheiro, aplicarImportacao, FORMATO, VERSAO } from '../apps/turno-certo/js/copia.js';

const exemplo = () => L.festaExemplo();

test('exportar: JSON com formato, versão, festa, turnos, estados e substitutos', () => {
  const d = JSON.parse(exportarFolha(exemplo(), new Date('2027-01-02T03:04:05Z')));
  assert.equal(d.formato, FORMATO); assert.equal(d.versao, VERSAO);
  assert.equal(d.exportadoEm, '2027-01-02T03:04:05.000Z');
  assert.equal(d.folha.nome, 'Festa da Aldeia de Exemplo');
  assert.equal(d.folha.postos.length, 3);
  const i = d.folha.postos[0].inscricoes.find((x) => x.ficha === '27');
  assert.deepEqual(i, { ficha: '27', faltou: true, substituto: { ficha: '44', validada: false } });
});

test('ida e volta sem perdas (exemplo, folha vazia, substituto validado)', () => {
  let validada = exemplo();
  validada = L.validarSubstituto(validada, validada.postos[0].id, '27').folha;
  const vazia = L.criarFolha({ nome: 'Só nome', data: '2027-01-01', postos: [{ horario: '9', vagas: 30 }] }).folha;
  for (const f of [exemplo(), validada, vazia]) {
    const r = importarFolha(exportarFolha(f));
    assert.equal(r.ok, true, r.erro);
    assert.deepEqual(r.folha, f);
    assert.deepEqual(L.resumo(r.folha), L.resumo(f));
    assert.deepEqual(L.pendencias(r.folha), L.pendencias(f));
  }
});

test('ficheiro inválido: erro em PT-PT, nunca lança', () => {
  const bom = JSON.parse(exportarFolha(exemplo()));
  const com = (fn) => { const c = structuredClone(bom); fn(c); return JSON.stringify(c); };
  const casos = {
    'não é JSON': 'isto não é json',
    vazio: '',
    'null': 'null', 'lista': '[]', 'número': '3',
    'formato errado': com((c) => { c.formato = 'outro'; }),
    'sem versão': com((c) => { delete c.versao; }),
    'versão texto': com((c) => { c.versao = '1'; }),
    'sem folha': com((c) => { delete c.folha; }),
    'data inválida': com((c) => { c.folha.data = '2027-02-30'; }),
    'vagas 31': com((c) => { c.folha.postos[0].vagas = 31; }),
    'ficha com nome': com((c) => { c.folha.postos[0].inscricoes[0].ficha = 'Maria'; }),
    'ficha repetida': com((c) => { c.folha.postos[0].inscricoes[1].ficha = c.folha.postos[0].inscricoes[0].ficha; }),
    'substituto sem falta': com((c) => { c.folha.postos[0].inscricoes[0].substituto = { ficha: '99', validada: true }; }),
    'ids repetidos': com((c) => { c.folha.postos[1].id = c.folha.postos[0].id; }),
    'sem postos': com((c) => { c.folha.postos = []; }),
    'demasiado grande': ' '.repeat(1024 * 1024 + 1),
  };
  for (const [nome, t] of Object.entries(casos)) {
    const r = importarFolha(t);
    assert.equal(r.ok, false, nome);
    assert.match(r.erro, /dados não foram alterados/, nome);
  }
  assert.equal(importarFolha(undefined).ok, false);
  const v = importarFolha(com((c) => { c.versao = 2; }));
  assert.match(v.erro, /Versão do ficheiro desconhecida \(2\)/);
});

test('campos desconhecidos são descartados na importação', () => {
  const d = JSON.parse(exportarFolha(exemplo()));
  d.folha.extra = 'x'; d.folha.postos[0].segredo = 1;
  const r = importarFolha(JSON.stringify(d));
  assert.equal(r.ok, true);
  assert.equal('extra' in r.folha, false);
  assert.equal('segredo' in r.folha.postos[0], false);
});

test('aplicar importação: substitui a de mesmo id, senão acrescenta; não altera a lista original', () => {
  const a = exemplo(); const b = L.criarFolha({ nome: 'B', data: '2027-01-01', postos: [{ horario: '1', vagas: 1 }] }).folha;
  const lista = [a, b];
  const nova = { ...a, nome: 'Nova' };
  const r = aplicarImportacao(lista, nova);
  assert.equal(r.substituiu, true); assert.equal(r.folhas.length, 2); assert.equal(r.folhas[0].nome, 'Nova');
  assert.equal(lista[0].nome, 'Festa da Aldeia de Exemplo');
  const r2 = aplicarImportacao([b], a);
  assert.equal(r2.substituiu, false); assert.equal(r2.folhas.length, 2);
});

test('nome do ficheiro: ASCII, sem acentos', () => {
  assert.equal(nomeFicheiro({ nome: 'Festa de São João!', data: '2027-06-23' }), 'turno-certo-festa-de-sao-joao-2027-06-23.json');
  assert.equal(nomeFicheiro({ nome: '???', data: '2027-06-23' }), 'turno-certo-folha-2027-06-23.json');
});
