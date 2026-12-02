'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const PDFLib=require('pdf-lib');
const {PDFDocument,PDFName,decodePDFRawStream}=PDFLib;
const fixture=fs.readFileSync('tests/bewerbungen_browser.cjs','utf8').split('async function makeSyntheticOriginal(){')[1].split('\nasync function run(){')[0];
const makeOriginal=new Function('PDFDocument','PDFName','return async function(){'+fixture)(PDFDocument,PDFName);
const window={PDFLib};
vm.runInNewContext(fs.readFileSync('bewerbungen-five-page.js','utf8'),{window,TextDecoder,Blob,crypto:require('node:crypto').webcrypto,Uint8Array});
(async()=>{
 const original=await makeOriginal();
 const input={company:'Musterfirma',recipient:'Personal',street:'Neuer Weg 12',postal:'32791',city:'Lage',date:'22.11.2026'};
 const decode=doc=>Buffer.from(decodePDFRawStream(doc.getPage(1).node.lookup(PDFName.of('Contents'))).decode()).toString('ascii');
 for(const company of ['Musterfirma']){
  const blob=await window.GDMFivePage.make(original,{...input,company});
  const doc=await PDFDocument.load(await blob.arrayBuffer());
  assert.equal(doc.getPageCount(),5);
  const stream=decode(doc);
  assert(stream.toLowerCase().includes(company==='Musterfirma'?'004e00650075006500720020005700650067002000310032':'/gdmaddress '));
  const untouched=await PDFDocument.load(original);
  for(const i of [0,2,3,4])assert.equal(String(doc.getPage(i).node.get(PDFName.of('Contents'))),String(untouched.getPage(i).node.get(PDFName.of('Contents'))));
 }
 await assert.rejects(()=>window.GDMFivePage.make(original,{...input,street:''}),/unvollständig/);
 await assert.rejects(()=>window.GDMFivePage.make(original,{...input,company:'Müller & Söhne'}),/Schriftwechsel ist gesperrt/);
 // A fifth empty address row must never move the date into the preceding blank line.
 const fiveRowDoc=await PDFDocument.load(original);const page2=fiveRowDoc.getPage(1),contentRef=page2.node.get(PDFName.of('Contents'));
 const fiveRowSource=decode(fiveRowDoc)+'\n/F1 14.720600 Tf\n1 0 0.000000 -1 94.559998 301.600006 Tm\n[<0020>] TJ';
 fiveRowDoc.context.assign(contentRef,fiveRowDoc.context.flateStream(fiveRowSource));
 const fiveRowResult=await PDFDocument.load(await (await window.GDMFivePage.make(await fiveRowDoc.save(),input)).arrayBuffer());
 const fiveRowChanged=decode(fiveRowResult);
 assert(fiveRowChanged.toLowerCase().includes('378.880005 tm\n<00320032002e00310031002e0032003000320036> tj'),'Date stays on its original baseline');
 assert(!fiveRowChanged.includes('359.679993 Tm'),'No date inserted into a blank line');
 // Native Word PDFs use literal text, upright matrices and WinAnsi Calibri.
 const nativeDoc=await PDFDocument.create();
 for(let i=0;i<5;i++)nativeDoc.addPage([595.32,841.92]);
 const nativePage=nativeDoc.getPage(1),key=PDFName.of;
 nativePage.node.set(key('Resources'),nativeDoc.context.obj({Font:{F1:{Type:'Font',Subtype:'TrueType',BaseFont:'BCDEEE+Calibri',Encoding:'WinAnsiEncoding'}}}));
 const nativeRows=[673.66,659.14,644.62,630.1,615.7];
 const addressBlock=(x,y,text)=>`BT\n/F1 11.04 Tf\n1 0 0 1 ${x} ${y} Tm\n0.349 g\n[(${text})] TJ\nET`;
 const nativeSource=nativeRows.map((y,i)=>addressBlock(70.944,y,'OLD_ADDRESS_'+i)+addressBlock(260,y,' ')).join('\n')+
 '\n'+addressBlock(70.944,470,'ORIGINAL_BODY_AND_SIGNATURE')+'\n'+addressBlock(500,572,'12.11.2026');
 nativePage.node.set(key('Contents'),nativeDoc.context.register(nativeDoc.context.flateStream(nativeSource)));
 const nativeBytes=await nativeDoc.save({useObjectStreams:false});
 const nativeBlob=await window.GDMFivePage.make(nativeBytes,{...input,company:'Müller & Söhne'});
 const nativeResult=await PDFDocument.load(await nativeBlob.arrayBuffer());
 const changed=decode(nativeResult);
 assert(!changed.includes('OLD_ADDRESS_'),'Old address operators are removed, including trailing text fragments');
 assert(changed.includes('/GDMAddress 11.04 Tf'));
 assert(changed.includes('4E6575657220576567203132'),'New street is written into the native PDF');
 assert(changed.includes(addressBlock(70.944,470,'ORIGINAL_BODY_AND_SIGNATURE')),'Original body/signature text operators are unchanged');
 assert(changed.includes(addressBlock(500,572,'12.11.2026')),'Original date is unchanged');
 for(const i of [0,2,3,4])assert.equal(String(nativeResult.getPage(i).node.get(key('Contents'))),String(nativeDoc.getPage(i).node.get(key('Contents'))));
 await assert.rejects(()=>window.GDMFivePage.make(nativeBytes,{...input,street:''}),/unvollständig/);
 await assert.rejects(()=>window.GDMFivePage.make(nativeBytes,{...input,company:'X'.repeat(300)}),/zu lang/);
 const addressRows=text=>[...text.matchAll(/1 0 0 1 70\.944 ([\d.]+) Tm\n0\.349 g\n<([A-F0-9]*)> Tj/g)].filter(m=>m[2]).map(m=>({y:Number(m[1]),text:Buffer.from(m[2],'hex').toString('latin1')}));
 assert.deepEqual(addressRows(changed).map(r=>r.y),[673.66,659.14,644.62,630.1],"Four compact address lines, no gap before postal city");
 const noContact=await PDFDocument.load(await (await window.GDMFivePage.make(nativeBytes,{...input,recipient:''})).arrayBuffer());
 assert.deepEqual(addressRows(decode(noContact)).map(r=>r.y),[673.66,659.14,644.62],"Empty contact consumes no address line");
 const wrapped=await PDFDocument.load(await (await window.GDMFivePage.make(nativeBytes,{...input,company:Array(15).fill('Beispiel').join(' ')})).arrayBuffer());
 const wrappedRows=addressRows(decode(wrapped));assert.equal(wrappedRows.length,5,'Long company name wraps within five address lines');
 assert.equal(wrappedRows.slice(0,2).map(r=>r.text).join(' '),Array(15).fill('Beispiel').join(' '));
 await assert.rejects(()=>window.GDMFivePage.make(nativeBytes,{...input,company:Array(200).fill('Beispiel').join(' ')}),/mehr als fünf/);
 const corrected=await PDFDocument.load(await (await window.GDMFivePage.make(nativeBytes,{...input,street:'Korrigierter Weg 42'})).arrayBuffer());
 assert(addressRows(decode(corrected)).some(r=>r.text==='Korrigierter Weg 42'),'Subsequent correction reaches regenerated PDF');
 console.log('Native Word original: address-only replacement, unchanged date/body/signature and five pages OK');
 // The UI must never recover a different original from CV/template slots.
 const ui=fs.readFileSync('bewerbungen-mail-ui.js','utf8');
 const loader=ui.slice(ui.indexOf('async function storedMap('),ui.indexOf('async function preview(){'));
 const requests=[];let validationCalls=0;
 const context={window:{GDMFivePage:{validateOriginal:async bytes=>{validationCalls++;assert.equal(bytes,original);},make:window.GDMFivePage.make}},API:'private-mail',fetch:async url=>{
  requests.push(url);return {ok:true,arrayBuffer:async()=>original};
 }};
 vm.createContext(context);vm.runInContext(loader,context);
 await context.storedMap(input);assert.equal(validationCalls,1);
 assert.deepEqual(requests,['private-mail?action=original']);
 context.fetch=async()=>({ok:false,status:404});
 await assert.rejects(()=>context.storedMap(input),/Stadt Lage/);
 context.fetch=async()=>({ok:false,status:401});
 await assert.rejects(()=>context.storedMap(input),/Sitzung/);
 console.log('Stored-map: approved original only, checksum validation, no CV/template fallback');
 console.log('PDF: edited address, original-font protection, five pages and validation OK');
})().catch(e=>{console.error(e);process.exit(1)});

