import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {randomBytes,webcrypto} from 'node:crypto';

const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
// Execute the ZIP + DOCX implementation shipped in the app, without loading the UI or any Google account.
const zipSource=html.slice(html.indexOf('function abrirZip('),html.indexOf('/* ---- escrever um capítulo novo'));
const helperSource=html.slice(html.indexOf('const RX_HSTY'),html.indexOf('function inserirCapitulo'));
const splitSource=html.slice(html.indexOf('function resumirTrechoXml'),html.indexOf('function abrirPreAnaliseDivisaoModal'));
const context=vm.createContext({Blob,Response,TextEncoder,TextDecoder,CompressionStream,DecompressionStream,Uint8Array,DataView,ArrayBuffer,console,crypto:webcrypto});
vm.runInContext(zipSource+'\n'+helperSource+'\n'+splitSource,context);
const enc=new TextEncoder();

// Documento com uma quebra de seção no MEIO do texto (sectPr dentro de um w:pPr),
// que é o caso real de livros diagramados no Google Docs. O sectPr do fim do
// corpo não pode ser confundido com essa quebra: se for, cada capítulo leva o
// livro inteiro e o XML fica inválido (o Drive recusa a conversão).
const xml='<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'
 +'<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Capítulo 1</w:t></w:r></w:p>'
 +'<w:p><w:r><w:t>Primeiro texto.</w:t></w:r></w:p>'
 +'<w:p><w:r><w:drawing><a:blip r:embed="rId9"/></w:drawing></w:r></w:p>'
 +'<w:p><w:pPr><w:sectPr><w:pgSz w:w="8391" w:h="11906"/></w:sectPr></w:pPr><w:r><w:t>Fim da primeira seção.</w:t></w:r></w:p>'
 +'<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Capítulo 2</w:t></w:r></w:p>'
 +'<w:p><w:r><w:t>Segundo texto.</w:t></w:r></w:p>'
 +'<w:sectPr><w:pgSz w:w="8391" w:h="11906"/></w:sectPr>'
 +'</w:body></w:document>';
const image=randomBytes(11*1024*1024);
const rels='<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
 +'<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>'
 +'<Relationship Id="rId10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/unused.png"/>'
 +'</Relationships>';
const assets={'word/document.xml':enc.encode(xml),'[Content_Types].xml':enc.encode('<Types/>'),'word/_rels/document.xml.rels':enc.encode(rels),'word/header1.xml':enc.encode('<header/>'),'word/media/image1.png':image,'word/media/unused.png':randomBytes(1024)};
const entries=Object.entries(assets).map(([nome,dados])=>({nome,nomeBytes:enc.encode(nome),dados,metodo:0,flags:0,crc:context.crc32(dados),usize:dados.length,csize:dados.length,verMade:20,verNeed:20,hora:0,data:0,intAttr:0,extAttr:0}));
const original=await context.montarZip(entries,{});
assert.ok(original.size>10*1024*1024);
const ents=context.abrirZip(new Uint8Array(await original.arrayBuffer()));

// 1) O rabo do documento tem só o sectPr final, não o livro inteiro.
const parsed=context.parseDocxForSplit(xml,'Teste');
assert.ok(parsed.xmlTail.length<600,'xmlTail não pode engolir o corpo: '+parsed.xmlTail.length);
assert.ok(!/Segundo texto/.test(parsed.xmlTail));
assert.equal(parsed.cuts.length,2);
assert.ok(parsed.cuts[1].ini<xml.indexOf('Capítulo 2'));

// 2) Cada capítulo tem só o seu texto e o sectPr final fecha certo.
function conferirEstrutura(doc){
  assert.equal((doc.match(/<w:body[ >]/g)||[]).length,1);
  assert.equal((doc.match(/<\/w:body>/g)||[]).length,1);
  assert.equal((doc.match(/<w:p[ >]/g)||[]).length,(doc.match(/<\/w:p>/g)||[]).length,'parágrafos desbalanceados');
  assert.equal((doc.match(/<w:pPr>/g)||[]).length,(doc.match(/<\/w:pPr>/g)||[]).length,'pPr desbalanceado');
  assert.ok(doc.lastIndexOf('<w:sectPr')>doc.lastIndexOf('</w:p>'),'sectPr final deve vir depois do último parágrafo');
}
for(const [i,ch] of parsed.cuts.entries()){
  const chapterXml=parsed.xmlHead+context.limparQuebraInicialXml(xml.slice(ch.ini,ch.fim))+parsed.xmlTail;
  const blob=await context.docxDoCapitulo(ents,chapterXml);
  assert.equal(blob.type,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  const result=context.abrirZip(new Uint8Array(await blob.arrayBuffer()));
  const doc=new TextDecoder().decode(await context.lerEntrada(result.find(e=>e.nome==='word/document.xml')));
  conferirEstrutura(doc);
  if(i===0){
    assert.match(doc,/Primeiro texto/);
    assert.doesNotMatch(doc,/Segundo texto/);
    assert.match(doc,/Fim da primeira seção/);
  }else{
    assert.match(doc,/Segundo texto/);
    assert.doesNotMatch(doc,/Primeiro texto/);
  }
  // a imagem citada fica; a não citada e as partes pesadas saem
  const nomes=Array.from(result,e=>e.nome);
  assert.ok(!nomes.includes('word/media/unused.png'));
  assert.ok(nomes.includes('word/header1.xml'));
  if(i===0){
    assert.ok(nomes.includes('word/media/image1.png'));
    assert.deepEqual(Buffer.from(await context.lerEntrada(result.find(e=>e.nome==='word/media/image1.png'))),image);
  }else{
    assert.ok(!nomes.includes('word/media/image1.png'));
  }
}

// 3) Todo script inline continua JavaScript válido.
for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(match[1].trim())new vm.Script(match[1]);}
console.log('PASS: divisão com quebra de seção no meio, DOCX >10 MB, corte por capítulo, mídia extra removida, MIME e sintaxe.');
