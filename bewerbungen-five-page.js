/* Update the original application using the Calibri glyphs already embedded in it. */
(function(){
"use strict";

// The user approved this exact private file; never substitute CV/blank/old exports.
const ORIGINAL_SHA256="197a2acc7369d74ac572bff544236917aa76d94ba2bb1f93b9eaaede089a2b22";
async function validateOriginal(bytes){
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
  if(hash!==ORIGINAL_SHA256)throw new Error('Die gespeicherte PDF ist nicht die freigegebene Vorlage „Stadt Lage(2).pdf“. Bitte genau diese Originaldatei unter Meine Unterlagen → Original-PDF hochladen. Es wurde keine Bewerbung erstellt.');
}
const SALUTATION="Sehr geehrte Damen und Herren,";
const ADDRESS_ROWS=[224.320007,243.679993,263.040009,282.399994];
const DATE_ROW=378.880005;
const SALUTATION_ROW=475.519989;
const LEFT=94.559998;
const RIGHT=740.266667;
const FONT_SIZE=14.720600;
const LAYOUT_ERROR="Diese PDF entspricht nicht der fünfseitigen Originalbewerbung. Bitte die vollständige Original-PDF hochladen.";

// Native Word-export layout of the user's Stadtwerke original. Only address
// text operators are replaced; the original body, date and signature are untouched.
async function nativeAddress(doc,page,ref,source,input){
  const {PDFName,StandardFonts}=window.PDFLib;
  const font=page.node.Resources()?.lookup(PDFName.of("Font"))?.lookup(PDFName.of("F1"));
  if(String(font?.get(PDFName.of("Encoding")))!=="/WinAnsiEncoding"||
      !/Calibri/.test(String(font?.get(PDFName.of("BaseFont")))))return null;
  const baselines=[673.66,659.14,644.62,630.1,615.7];
  const clean=value=>String(value??"").normalize("NFC").replace(/\s+/g," ").trim();
  if(![input.company,input.street,input.postal,input.city].every(clean))throw new Error("Die Firmenanschrift ist unvollständig.");
  const fields=[clean(input.company),clean(input.recipient),clean(input.street),clean(input.postal)+" "+clean(input.city)].filter(Boolean);
  const matches=[...source.matchAll(/BT\b[\s\S]*?\bET/g)].map(m=>{
    const tm=m[0].match(/1\s+0\s+0\s+1\s+([\d.]+)\s+([\d.]+)\s+Tm/);
    const y=tm?Number(tm[2]):NaN;
    return {offset:m.index,block:m[0],x:tm?Number(tm[1]):NaN,index:baselines.findIndex(b=>Math.abs(b-y)<0.02)};
  }).filter(m=>m.index>=0);
  if(!matches.length)return null;
  // Require the complete known address block and refuse unexpected geometry.
  const seen=new Set();
  for(const m of matches){
    if(m.x<70.94||m.x>553||!/\/F1\s+11\.04\s+Tf/.test(m.block))return null;
    if(Math.abs(m.x-70.944)<0.02)seen.add(m.index);
  }
  if(seen.size!==baselines.length)return null;
  const addressFont=await doc.embedFont(StandardFonts.Helvetica);
  const width=text=>{
    try{return addressFont.widthOfTextAtSize(text,11.04)}catch{
      throw new Error("Die Firmenanschrift enthält ein nicht unterstütztes Zeichen. Bitte die Schreibweise anpassen.");
    }
  };
  const rows=[];
  for(const field of fields){
    let line="";
    for(const word of field.split(" ")){
      if(width(word)>484)throw new Error("Ein Wort der Firmenanschrift ist zu lang. Bitte die Schreibweise kürzen.");
      const next=line?line+" "+word:word;
      if(width(next)>484){rows.push(line);line=word}else line=next;
    }
    rows.push(line);
  }
  if(rows.length>baselines.length)throw new Error("Die Firmenanschrift braucht mehr als fünf Zeilen. Bitte Firma oder Abteilung kürzen.");
  while(rows.length<baselines.length)rows.push("");
  const encoded=rows.map(text=>addressFont.encodeText(text).toString());
  // Give page 2 its own resource dictionaries before adding the address font.
  const resources=page.node.Resources().clone();
  const fonts=resources.lookup(PDFName.of("Font")).clone();
  fonts.set(PDFName.of("GDMAddress"),addressFont.ref);
  resources.set(PDFName.of("Font"),fonts);page.node.set(PDFName.of("Resources"),resources);
  const offsets=new Map(matches.map(m=>[m.offset,m.index]));
  const inserted=new Set();
  const updated=source.replace(/BT\b[\s\S]*?\bET/g,(block,offset)=>{
    if(!offsets.has(offset))return block;
    const index=offsets.get(offset);
    if(inserted.has(index))return "";
    inserted.add(index);
    return `BT\n/GDMAddress 11.04 Tf\n1 0 0 1 70.944 ${baselines[index]} Tm\n0.349 g\n${encoded[index]} Tj\nET`;
  });
  // Binary-safe encoding also preserves accented characters in untouched literals.
  doc.context.assign(ref,doc.context.flateStream(updated));
  return new Blob([await doc.save({useObjectStreams:false,updateFieldAppearances:false})],{type:"application/pdf"});
}

async function make(originalBytes,{company,recipient,street,postal,city,date}){
  if(!window.PDFLib)throw new Error("Der lokale PDF-Editor konnte nicht geladen werden. Bitte die Seite neu laden.");
  const {PDFDocument,PDFName,PDFRawStream,PDFRef,PDFArray,decodePDFRawStream}=window.PDFLib;
  const key=PDFName.of;
  const doc=await PDFDocument.load(originalBytes,{updateMetadata:false});
  if(doc.getPageCount()!==5)throw new Error(LAYOUT_ERROR);
  const pages=doc.getPages();
  const page=pages[1];
  const contentRefs=target=>{
    const content=target.node.get(key("Contents"));
    return content instanceof PDFArray?content.asArray():[content];
  };
  const [ref,...additionalStreams]=contentRefs(page);
  if(!(ref instanceof PDFRef)||additionalStreams.length||
      pages.some((other,i)=>i!==1&&contentRefs(other).includes(ref))){
    throw new Error(LAYOUT_ERROR);
  }
  const decode=stream=>{
    const bytes=decodePDFRawStream(stream).decode();let text="";
    for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return text;
  };
  const stream=doc.context.lookup(ref);
  if(!(stream instanceof PDFRawStream))throw new Error(LAYOUT_ERROR);
  const source=decode(stream);
  const native=await nativeAddress(doc,page,ref,source,{company,recipient,street,postal,city});
  if(native)return native;
  if(!/^[\x09\x0a\x0d\x20-\x7e]*$/.test(source))throw new Error(LAYOUT_ERROR);
  const font=page.node.Resources()?.lookup(key("Font"))?.lookup(key("F1"));
  const unicode=font?.lookup(key("ToUnicode"));
  const widths=font?.lookup(key("DescendantFonts"))?.lookup(0)?.lookup(key("W"));
  if(!(unicode instanceof PDFRawStream)||!(widths instanceof PDFArray)||String(font.get(key("BaseFont")))!=="/CIDFont+F1"){
    throw new Error(LAYOUT_ERROR);
  }
  const glyphs=new Map();
  for(const block of decode(unicode).matchAll(/beginbfchar([\s\S]*?)endbfchar/g)){
    for(const [,cid,value] of block[1].matchAll(/<([0-9a-f]{4})>\s*<([0-9a-f]{4})>/gi)){
      glyphs.set(String.fromCharCode(parseInt(value,16)),cid);
    }
  }
  const advances=new Map();
  for(let i=0;i<widths.size();i++){
    const first=widths.lookup(i).asNumber();
    const range=widths.lookup(++i);
    if(range instanceof PDFArray){
      for(let j=0;j<range.size();j++)advances.set(first+j,range.lookup(j).asNumber());
    }else{
      const advance=widths.lookup(++i).asNumber();
      for(let cid=first;cid<=range.asNumber();cid++)advances.set(cid,advance);
    }
  }

  const clean=value=>String(value??"").normalize("NFC").replace(/\s+/g," ").trim();
  const address=[clean(company),clean(recipient),clean(street),[clean(postal),clean(city)].join(" ")].filter(Boolean);
  if(![company,street,postal,city].every(value=>clean(value)))throw new Error("Die Firmenanschrift ist unvollständig.");
  if(!/^\d{2}\.\d{2}\.\d{4}$/.test(date))throw new Error("Das Datum muss im Format TT.MM.JJJJ vorliegen.");
  const hasFifthAddressRow=/1 0 0\.000000 -1 94\.559998 301\.600006 Tm/.test(source);
  // In the approved original 301.600006 is an EMPTY fifth address row.
  // Its presence says nothing about the date, which remains at DATE_ROW.
  const dateRow=DATE_ROW;
  const rows=new Map(ADDRESS_ROWS.map((y,i)=>[y,address[i]||""]));
  if(hasFifthAddressRow)rows.set(301.600006,"");
  rows.set(dateRow,date);
  rows.set(SALUTATION_ROW,SALUTATION);

  // Keep the original embedded Calibri. Never silently substitute Helvetica.
  const missing=[...new Set([...rows.values()].flatMap(text=>[...text].filter(char=>!glyphs.has(char))))];
  if(missing.length)throw new Error('Die Originalschrift enthält diese Zeichen nicht: '+missing.join(' ')+'. Bitte die Anschrift anpassen; ein automatischer Schriftwechsel ist gesperrt.');
  const replaced=new Set();
  const pattern=/(\/F1 14\.720600 Tf\s+1 0 0\.000000 -1 )([\d.]+) ([\d.]+) Tm\s*\[[^\]]*\] TJ/g;
  const updated=source.replace(pattern,(match,prefix,x,y)=>{
    const baseline=Number(y);
    if(!rows.has(baseline))return match;
    if(replaced.has(baseline)||(baseline!==dateRow&&Number(x)!==LEFT))throw new Error(LAYOUT_ERROR);
    replaced.add(baseline);
    const text=rows.get(baseline);
    let hex="",width=0;
    for(const char of text){
      const cid=glyphs.get(char);
      if(!cid)throw new Error("Das Zeichen „"+char+"“ fehlt in der eingebetteten Originalschrift. Die Vorschau wurde nicht erstellt.");
      hex+=cid;
      width+=(advances.get(parseInt(cid,16))??1000)*FONT_SIZE/1000;
    }
    if(width>RIGHT-LEFT)throw new Error("Eine Zeile der Firmenanschrift ist zu lang für das Originalanschreiben.");
    const start=baseline===dateRow?(RIGHT-width).toFixed(6):x;
    return prefix+start+" "+y+" Tm\n<"+hex+"> Tj";
  });
  if(replaced.size!==rows.size)throw new Error(LAYOUT_ERROR);

  // Add the missing third attachment in the existing cover font and list column.
  // Legacy/synthetic PDFs without this cover layout retain their own first page.
  const cover=pages[0];
  const [coverRef,...coverExtra]=contentRefs(cover);
  const coverStream=doc.context.lookup(coverRef);
  if(coverStream instanceof PDFRawStream&&!coverExtra.length){
    const coverSource=decode(coverStream);
    const previous=coverSource.match(/\/F1 16\.000601 Tf\s+1 0 0\.000000 -1 94\.559998 907\.840027 Tm\s*\[([^\]]*)\] TJ/);
    if(previous&&previous[1].includes("<037B>")){
      const coverFont=cover.node.Resources()?.lookup(key("Font"))?.get(key("F1"));
      if(String(coverFont)!==String(page.node.Resources().lookup(key("Font")).get(key("F1"))))throw new Error(LAYOUT_ERROR);
      const label="• Arbeitszeugnis";
      const absent=[...label].filter(char=>!glyphs.has(char));
      if(absent.length)throw new Error("Der Anlagenhinweis kann nicht in der Originalschrift ergänzt werden.");
      // Position in the existing Anlagen column, below Lebenslauf.
      const hex=[...label].map(char=>glyphs.get(char)).join("");
      const blank=/(\/F1 16\.000601 Tf\s+1 0 0\.000000 -1 94\.559998 928\.960022 Tm\s*)\[[^\]]*\] TJ/;
      if(!blank.test(coverSource))throw new Error(LAYOUT_ERROR);
      doc.context.assign(coverRef,doc.context.flateStream(coverSource.replace(blank,(_,start)=>start.replace("94.559998 928.960022", "472.121419 928.960022")+"[<"+hex+">] TJ")));
    }
  }

  // Replace the stream itself so the former address is absent from the export.
  doc.context.assign(ref,doc.context.flateStream(updated));
  const output=await doc.save({useObjectStreams:false,updateFieldAppearances:false});
  return new Blob([output],{type:"application/pdf"});
}
window.GDMFivePage={make,validateOriginal};
})();

