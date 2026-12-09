import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(script[1]);
const between=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const zipSource=between('function abrirZip(buf)', '/* ---- escrever um capítulo novo');
const uploadSource=between('async function lerErroDriveResposta', 'function pedirDocxLocalGrande');
const splitSource=between('async function lerManuscritoDrivePorId', 'async function abrirSeletorDrive');
const context=vm.createContext({Blob,Response,TextEncoder,TextDecoder,CompressionStream,DecompressionStream,Uint8Array,ArrayBuffer,DataView,console});
vm.runInContext(zipSource,context);
const encoder=new TextEncoder();
// Uma imagem referenciada no texto e outra órfã: só a referenciada deve ser enviada.
const xml='<w:document><w:body>'
 +'<w:p><w:r><w:t>Capítulo 1</w:t></w:r></w:p>'
 +'<w:p><w:r><w:drawing><a:blip r:embed="rId9"/></w:drawing></w:r></w:p>'
 +'<w:p><w:r><w:t>Capítulo 2</w:t></w:r></w:p>'
 +'<w:p><w:r><w:drawing><a:blip r:embed="rId9"/></w:drawing></w:r></w:p>'
 +'</w:body></w:document>';
const rels='<Relationships><Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image.bin"/><Relationship Id="rId10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/orfa.bin"/></Relationships>';
const cut1=xml.indexOf('<w:p>'),cut2=xml.lastIndexOf('<w:p>',xml.indexOf('Capítulo 2')),end=xml.indexOf('</w:body>');
const entry=(nome,data)=>({nome,nomeBytes:encoder.encode(nome),dados:data,metodo:0,flags:0,verMade:20,verNeed:20,hora:0,data:0,crc:context.crc32(data),csize:data.length,usize:data.length,intAttr:0,extAttr:0});
const image=new Uint8Array(2*1024*1024);image[0]=17;image[image.length-1]=23;
const fixture=await context.montarZip([entry('word/document.xml',encoder.encode(xml)),entry('word/_rels/document.xml.rels',encoder.encode(rels)),entry('word/media/image.bin',image),entry('word/media/orfa.bin',new Uint8Array(64))],{});
assert.ok(fixture.size>1024*1024);
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json',...headers}});
async function scenario({failAt=0,exportStatus=403,reason='exportSizeLimitExceeded',missingId=false,cancel=false,convertida=false}={}){
 let picked=0,saves=0,puts=0,starts=0;const messages=[],uploads=[],metadados=[];
 const prog={style:{},dataset:{},remove(){}};
 const c=vm.createContext({Blob,Response,TextEncoder,TextDecoder,CompressionStream,DecompressionStream,Uint8Array,ArrayBuffer,DataView,console,
 DRIVE_TOKEN:'token',document:{createElement:()=>prog,body:{appendChild(){}}},$:()=>({style:{},textContent:''}),getDriveToken:async()=> 'token',
 getDriveRootFolderId:()=> 'root',ensureDriveFolder:async name=>name==='Capítulos'?'chapters':'folder',
 save(){saves++},render(){},toast:(msg,error)=>messages.push({msg,error}),
 pedirDocxLocalGrande:async()=>{picked++;return fixture},
 parseDocxForSplit:()=>({xmlHead:xml.slice(0,cut1),xmlTail:xml.slice(end),cuts:[{titulo:'Capítulo 1',ini:cut1,fim:cut2,palavras:2},{titulo:'Capítulo 2',ini:cut2,fim:end,palavras:2}]}),
 abrirPreAnaliseDivisaoModal:async(_v,cuts)=>cancel?null:cuts,limparQuebraInicialXml:x=>x,
 fetch:async(url,options={})=>{
   if(url.includes('?fields=id,name,mimeType'))return json({id:'source',name:'Volume grande',mimeType:'application/vnd.google-apps.document'});
   if(url.includes('/export?'))return json({error:{message:reason,errors:[{reason}]}},exportStatus);
   if(url.includes('uploadType=resumable')){starts++;const meta=JSON.parse(options.body);metadados.push(meta);
     assert.equal(options.method,'POST');assert.equal(meta.parents[0],'chapters');
     assert.equal(meta.mimeType,'application/vnd.google-apps.document','o upload precisa pedir conversão para Google Docs');
     assert.equal(options.headers['X-Upload-Content-Type'],'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
     return new Response(null,{status:200,headers:{Location:'https://www.googleapis.com/upload/session/'+starts}})}
   if(url.includes('/upload/session/')){puts++;uploads.push(options.body);assert.equal(options.method,'PUT');
     if(puts===failAt)return json({error:{message:'Quota indisponível',errors:[{reason:'storageQuotaExceeded'}]}},403);
     return json(missingId?{}:{id:'created-'+puts,webViewLink:'https://docs.google.com/document/d/created-'+puts+'/edit',mimeType:convertida?'application/vnd.google-apps.document':'application/vnd.google-apps.document'})}
   throw new Error('Requisição inesperada: '+url);
 }
 });
 vm.runInContext(zipSource+uploadSource+splitSource,c);
 const volume={nome:'Volume',capitulos:[]};
 await c.lerManuscritoDrivePorId(volume,'source',true);
 return {c,volume,picked,saves,puts,starts,messages,uploads,metadados};
}
const good=await scenario();assert.equal(good.volume.capitulos.length,2);assert.equal(good.picked,1);assert.ok(good.saves>=2);assert.match(good.messages.at(-1).msg,/2 capítulo\(s\) criado\(s\) e confirmado/);assert.ok(!good.messages.at(-1).error);
assert.deepEqual(good.metadados.map(m=>m.mimeType),['application/vnd.google-apps.document','application/vnd.google-apps.document']);
const chapters=await Promise.all(good.uploads.map(async b=>context.abrirZip(new Uint8Array(await b.arrayBuffer()))));
for(const [i,entries] of chapters.entries()){
  const text=new TextDecoder().decode(await context.lerEntrada(entries.find(e=>e.nome==='word/document.xml')));
  assert.ok(text.includes('Capítulo '+(i+1)));assert.ok(!text.includes('Capítulo '+(i===0?2:1)));
  const media=entries.find(e=>e.nome==='word/media/image.bin');assert.equal(media.dados.length,image.length);assert.equal(media.dados[0],17);assert.equal(media.dados.at(-1),23);
  assert.ok(!entries.some(e=>e.nome==='word/media/orfa.bin'),'mídia não citada não pode ir para o capítulo');
}
const partial=await scenario({failAt:2});assert.equal(partial.volume.capitulos.length,1);assert.equal(partial.saves,1);assert.ok(partial.messages.at(-1).error);assert.match(partial.messages.at(-1).msg,/1 capítulo\(s\) já criado\(s\) e registrado\(s\)/);assert.match(partial.messages.at(-1).msg,/Quota indisponível/);
const failed=await scenario({failAt:1});assert.equal(failed.volume.capitulos.length,0);assert.equal(failed.starts,1);assert.match(failed.messages.at(-1).msg,/Nenhum capítulo confirmado/);
const noId=await scenario({missingId:true});assert.equal(noId.volume.capitulos.length,0);assert.match(noId.messages.at(-1).msg,/não confirmou o ID/);
const denied=await scenario({exportStatus:401,reason:'authError'});assert.equal(denied.picked,0);assert.equal(denied.starts,0);assert.equal(denied.c.DRIVE_TOKEN,'');assert.match(denied.messages.at(-1).msg,/HTTP 401/);
const canceled=await scenario({cancel:true});assert.equal(canceled.starts,0);assert.equal(canceled.messages.length,0);
await assert.rejects(()=>good.c.criarCapituloDrive(fixture,'Teste',undefined,'token'),/sem destino/);
console.log('PASS: sintaxe, DOCX >10 MB, dois capítulos com mídia íntegra e órfã removida, upload resumable, falha total/parcial, ID ausente, 401 e cancelamento. Nenhuma chamada real ao Drive.');
