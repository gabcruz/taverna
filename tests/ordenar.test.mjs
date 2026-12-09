import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const src=html.slice(html.indexOf('function normalizarParaOrdem'),html.indexOf('function abrirPreAnaliseDivisaoModal'));
const context=vm.createContext({console});
vm.runInContext(src,context);
const cap=(titulo,extra={})=>({titulo,...extra});

// Dados no estilo do livro da autora: títulos quebrados em duas linhas ("1" + "PILOTO")
// e interlúdios no meio. A referência é a ordem real do arquivo completo.
const refs=['PRÓLOGO','1PILOTO AUTOMÁTICO','2Silêncio','Interlúdio Solitude','10Forja','11Faca','EpílogO'];
const fora=[cap('EpílogO'),cap('10Forja'),cap('Interlúdio Solitude'),cap('PRÓLOGO'),cap('11Faca'),cap('1PILOTO AUTOMÁTICO'),cap('2Silêncio')];
const r=context.ordenarCapitulosPelaReferencia(fora,refs);
assert.equal(r.encontrados,7);
assert.equal(r.referencias,7);
assert.deepEqual(Array.from(r.ordem,i=>fora[i].titulo),refs);
// ids preservados: reordenar não recria os capítulos
assert.deepEqual(new Set(r.ordem),new Set([0,1,2,3,4,5,6]));

// Títulos editados pela autora ("Capítulo 3 — Vazio") casam pelo número
const editados=[cap('Capítulo 2 — Silêncio',{driveId:'b'}),cap('Capítulo 1 — Piloto',{driveId:'a'})];
const r2=context.ordenarCapitulosPelaReferencia(editados,['1PILOTO AUTOMÁTICO','2Silêncio']);
assert.deepEqual(Array.from(r2.ordem,i=>editados[i].driveId),['a','b']);
assert.equal(r2.encontrados,2);

// Capítulo que não existe no arquivo fica no fim, sem perder a ordem relativa
const extras=[cap('Apêndice B'),cap('10Forja'),cap('Apêndice A'),cap('PRÓLOGO')];
const r3=context.ordenarCapitulosPelaReferencia(extras,['PRÓLOGO','10Forja']);
assert.deepEqual(Array.from(r3.ordem,i=>extras[i].titulo),['PRÓLOGO','10Forja','Apêndice B','Apêndice A']);
assert.equal(r3.encontrados,2);

// Pré-texto/capa ficam antes de todos, mesmo sem constar no arquivo como título
const comPre=[cap('EpílogO'),cap('Pré-texto (antes do 1º capítulo)'),cap('PRÓLOGO')];
const r4=context.ordenarCapitulosPelaReferencia(comPre,['PRÓLOGO','EpílogO']);
assert.deepEqual(Array.from(r4.ordem,i=>comPre[i].titulo),['Pré-texto (antes do 1º capítulo)','PRÓLOGO','EpílogO']);
assert.equal(r4.encontrados,2);

// Números e normalização
assert.equal(context.numeroDoTitulo('Capítulo 12 — X'),12);
assert.equal(context.numeroDoTitulo('Cap. 3'),3);
assert.equal(context.numeroDoTitulo('10Forja'),10);
assert.equal(context.numeroDoTitulo('1PILOTO AUTOMÁTICO'),1);
assert.equal(context.numeroDoTitulo('Interlúdio Chá'),null);
assert.equal(context.numeroDoTitulo('PRÓLOGO'),null);
assert.equal(context.normalizarParaOrdem('  EpílogO ✓ '),'epilogo');

// Plano B: quando o arquivo completo só exporta texto puro
const plano=context.titulosDoTextoPlano('capa\n\nPRÓLOGO\nEra uma vez…\n1\nPILOTO AUTOMÁTICO\nO impossível sussurra.\nCapítulo 2\nTexto.\nEpílogo\nFim.');
assert.deepEqual(Array.from(plano),['PRÓLOGO','1','Capítulo 2','Epílogo']);

// Sem referências não quebra e não muda nada
const vazio=context.ordenarCapitulosPelaReferencia([cap('A'),cap('B')],[]);
assert.deepEqual(Array.from(vazio.ordem),[0,1]);
assert.equal(vazio.encontrados,0);

for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(match[1].trim())new vm.Script(match[1]);}
console.log('PASS: reordenação pelo arquivo completo (título exato, título editado, número, não encontrados no fim, plano B em texto) e sintaxe.');
