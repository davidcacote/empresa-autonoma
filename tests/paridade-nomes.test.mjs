// Paridade de nomes (B-058): o que o código usa existe no instantâneo da produção. Sem rede nem BD.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { montarPayloadFesta } from '../apps/barraca/js/logica.js';

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const linhas = ler('supabase/instantaneo/producao.txt').split('\n').filter((l) => l && !l.startsWith('#'));
const api = ler('apps/barraca/js/api.js');

const RPC = {
  cancelar_inscricao: ['p_inscricao uuid, p_dispositivo text', 'boolean'],
  criar_festa: ['p_festa json', 'json'],
  inscrever: ['p_turno uuid, p_nome text, p_dispositivo text, p_maior_idade boolean', 'json'],
  inscrever_grupo: ['p_turno uuid, p_nome text, p_dispositivo text, p_maior_idade boolean, p_jovens integer', 'json'],
  remover_inscricao: ['p_slug text, p_chave text, p_inscricao uuid', 'boolean'],
  verificar_chave: ['p_slug text, p_chave text', 'boolean'],
};

const temRelacao = (nome) => linhas.some((l) => l.startsWith(`rel|${nome}|`));
const temFuncao = (nome) => linhas.some((l) => l.startsWith(`fun|${nome}(`));

test('as RPC de api.js existem na produção, com os mesmos argumentos e anon pode executá-las', () => {
  const chamadas = [...api.matchAll(/\brpc\('(\w+)',\s*(\{[^}]*\}|\w+)\)/g)];
  assert.ok(chamadas.length, 'o parser não encontrou nenhuma RPC');
  assert.deepEqual(chamadas.map((c) => c[1]).sort(), Object.keys(RPC).sort());
  for (const [, nome, argumentos] of chamadas) {
    const [assinatura, retorno] = RPC[nome];
    const linha = linhas.find((l) => l.startsWith(`fun|public.${nome}(`));
    assert.ok(linha, `falta public.${nome}`);
    assert.ok(linha.startsWith(`fun|public.${nome}(${assinatura})|${retorno}|`), `assinatura de ${nome}: ${linha}`);
    assert.match(linha, /\|exec=(?:[^|]*,)?anon(?:,|\||$)/, `anon não executa ${nome}`);
    // criar_festa recebe o payload já montado: os nomes confirmam-se no chamador.
    const usados = argumentos.startsWith('{')
      ? [...argumentos.matchAll(/\b(p_\w+)\s*:/g)].map((m) => m[1])
      : Object.keys(montarPayloadFesta({ nome: 'Festa', localidade: 'Aldeia', postos: [] }));
    assert.deepEqual(usados.sort(), assinatura.split(', ').map((a) => a.split(' ')[0]).sort(), `argumentos de ${nome}`);
  }
  assert.match(ler('apps/barraca/js/criar.js'), /criarFesta\(montarPayloadFesta\(/);
});

test('as tabelas e colunas lidas por api.js existem e anon tem SELECT', () => {
  const leituras = [...api.matchAll(/\bler\('(\w+)',\s*`([^`]*)`\)/g)];
  assert.ok(leituras.length, 'o parser não encontrou nenhuma leitura');
  for (const [, tabela, consulta] of leituras) {
    assert.ok(temRelacao(`public.${tabela}`), `falta public.${tabela}`);
    assert.ok(linhas.some((l) => l.startsWith(`acl|public.${tabela}|anon|`) && l.split('|')[3].split(',').includes('SELECT')), `anon sem SELECT em ${tabela}`);
    const colunas = consulta.split('&').flatMap((parte) => {
      const [chave, valor] = parte.split('=');
      if (chave === 'select') return valor === '*' ? [] : valor.split(',');
      if (chave === 'order') return valor.split(',').map((v) => v.split('.')[0]);
      return [chave];
    });
    assert.ok(colunas.length, `sem colunas a confirmar em ${tabela}`);
    for (const coluna of colunas) assert.ok(linhas.some((l) => l.startsWith(`col|public.${tabela}|${coluna}|`)), `falta ${tabela}.${coluna}`);
  }
});

test('as tabelas de tempo-real.js estão na publication supabase_realtime', () => {
  const tabelas = [...ler('apps/barraca/js/tempo-real.js').matchAll(/\btable:\s*'(\w+)'/g)].map((m) => m[1]);
  assert.ok(tabelas.length, 'o parser não encontrou nenhuma tabela');
  for (const t of tabelas) assert.ok(linhas.includes(`pub|supabase_realtime|public.${t}`), `${t} fora da publication`);
});

test('os objetos usados em scripts/bd existem na produção', () => {
  const nomes = new Set();
  for (const f of readdirSync(new URL('../scripts/bd/', import.meta.url)).filter((n) => /\.(sh|sql)$/.test(n))) {
    const comentario = f.endsWith('.sql') ? /--.*$/gm : /(^|\s)#.*$/gm;
    for (const m of ler(`scripts/bd/${f}`).replace(comentario, '').matchAll(/\b(?:public|privado)\.[a-z_]\w*/g)) nomes.add(m[0]);
  }
  assert.ok(nomes.size, 'o parser não encontrou nenhum nome');
  assert.ok(nomes.has('privado.renovar_demo'), 'esperava privado.renovar_demo nos scripts');
  for (const nome of nomes) assert.ok(temRelacao(nome) || temFuncao(nome), `${nome} não existe no instantâneo`);
});

test('a renovação da demonstração está agendada', () => {
  assert.ok(linhas.includes('cron|barraca-renovar-demo|15 3 * * *|select privado.renovar_demo()|ativo=t'));
});
