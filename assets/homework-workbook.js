(()=>{
 'use strict';
 const configElement=document.getElementById('hw-workbook-config');
 if(!configElement)return;
 const config=JSON.parse(configElement.textContent);
 let revision=config.revision||0,csrf='',timer=0,saving=false,dirty=false,blocked=false;
 let stored=config.fields||{},loaded=false;
 const selector='input:not([type="hidden"]):not([type="password"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="reset"]),textarea,select,[contenteditable="true"]';
 const eligible=()=>[...document.querySelectorAll(selector)].filter(el=>!el.closest('[data-hw-ui],[data-hw-transient]')&&!el.disabled&&!el.readOnly);
 function fields(){
  const seen=new Map();
  return eligible().map((el,index)=>{
   const base=el.id?'id:'+el.id:el.name?'name:'+el.name:'index:'+index;
   const count=seen.get(base)||0;seen.set(base,count+1);
   return {el,key:base+':'+count};
  });
 }
 // Convert the imported cloze worksheets before restoring any saved fields.
 // Keep legacy answer IDs so existing notes remain recoverable.
 function prepareCloze(){
  if(!/Lückentext/i.test(document.querySelector('h1')?.textContent||''))return;
  const intro=document.querySelector('.intro');
  if(intro)intro.textContent='Trage die fehlenden Begriffe direkt in die Lücken ein.';
  for(const section of document.querySelectorAll('section.question')){
   if(section.dataset.hwCloze)continue;
   const heading=section.querySelector('h2'),text=section.querySelector('.question-text'),old=section.querySelector('textarea');
   if(!heading||!text||!old)continue;
   const start=heading.textContent.trim(),rest=text.textContent.trim();
   const source=rest===start?start:start+'\n'+rest;
   if(!/_{3,}/.test(source))continue;
   section.dataset.hwCloze='true';
   heading.textContent='Aufgabe '+(start.match(/^\d+/)?.[0]||'');
   text.replaceChildren();text.classList.add('hw-cloze-text');
   let gap=0;
   // PDF imports contain line breaks inside sentences. Only actual item numbers,
   // part headings and word lists start a new paragraph.
   const blocks=source.split(/\n(?=\d+\s*[A-ZÄÖÜ]|Teil\s+\d|Wortliste:|\([1-3]\))/u);
   for(const block of blocks){
    const paragraph=node('p');
    const chunks=block.split(/(_{3,})/);
    for(const chunk of chunks){
     if(/^_{3,}$/.test(chunk)){
      const input=node('input');input.type='text';input.id='hw-gap-'+old.id+'-'+(++gap);
      input.className='hw-cloze-gap';input.autocomplete='off';input.spellcheck=false;
      input.setAttribute('aria-label',heading.textContent+', Lücke '+gap);
      input.size=chunk.length<=4?8:18;paragraph.append(input);
     }else paragraph.append(document.createTextNode(chunk.replace(/\n/g,' ')));
    }
    text.append(paragraph);
   }
   const label=section.querySelector('label[for="'+old.id+'"]');
   const legacy=node('details');legacy.className='hw-cloze-legacy';legacy.hidden=true;
   legacy.append(node('summary','Bisherige Antwort (vor der Umstellung)'));
   if(label)legacy.append(label);legacy.append(old);section.append(legacy);
  }
 }
 prepareCloze();
 function capture(){
  const result={};
  for(const {el,key} of fields()){
   if(el.matches('[type="checkbox"],[type="radio"]'))result[key]={kind:'check',checked:el.checked};
   else if(el.tagName==='SELECT')result[key]={kind:'select',values:[...el.selectedOptions].map(o=>o.value)};
   else if(el.isContentEditable)result[key]={kind:'editable',value:el.textContent};
   else result[key]={kind:'text',value:el.value};
  }
  return result;
 }
 function restore(values,blank=false){
  for(const {el,key} of fields()){
   const value=values[key];
   if(blank){
    if(el.matches('[type="checkbox"],[type="radio"]'))el.checked=false;
    else if(el.tagName==='SELECT'){for(const option of el.options)option.selected=false;el.selectedIndex=-1;}
    else if(el.isContentEditable)el.textContent='';else el.value='';
   }else if(value){
    if(value.kind==='check')el.checked=!!value.checked;
    else if(value.kind==='select'&&el.tagName==='SELECT')for(const option of el.options)option.selected=value.values.includes(option.value);
    else if(value.kind==='editable'&&el.isContentEditable)el.textContent=value.value;
    else if(value.kind==='text'&&'value' in el)el.value=value.value;
   }
   const legacy=el.closest('.hw-cloze-legacy');if(legacy)legacy.hidden=!el.value;
  }
 }
 function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
 const toolbar=node('div');toolbar.id='hw-workbook-toolbar';toolbar.dataset.hwUi='';
 const back=node('a','Zu den Hausaufgaben');back.href='/HA.html';
 const status=node('span',config.standalone?'HTML-Export':'Gespeichert');status.id='hw-save-state';status.setAttribute('role','status');
 const save=node('button','Jetzt speichern');save.type='button';
 const variant=node('select');variant.setAttribute('aria-label','Exportfassung');
 for(const [value,label] of [['edited','Bearbeitet'],['blank','Unbearbeitet']]){const option=node('option',label);option.value=value;variant.append(option);}
 const html=node('button','HTML exportieren');html.type='button';const pdf=node('button','PDF exportieren');pdf.type='button';
 toolbar.append(back,status,...(config.standalone?[]:[save]),variant,html,pdf);document.body.append(toolbar);
 async function request(action,data){
  const response=await fetch('/homework-api.php?action='+action,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({csrf,...data})});
  const result=await response.json();if(!response.ok||result.error){if(response.status===409)blocked=true;const error=Error(result.error||'Anfrage fehlgeschlagen.');error.status=response.status;throw error;}
  if(result.csrf)csrf=result.csrf;return result;
 }
 async function flush(){
  clearTimeout(timer);if(!loaded)throw Error('Arbeitsblatt wird noch geladen.');
  if(blocked)throw Error('Zwischenzeitliche Änderung in anderem Fenster. Bitte neu laden.');
  if(saving){await new Promise(resolve=>{const poll=()=>saving?setTimeout(poll,40):resolve();poll();});if(dirty)return flush();return;}
  if(!dirty)return;
  saving=true;dirty=false;const snapshot=capture();status.textContent='Speichert …';
  try{
   if(config.standalone){localStorage.setItem('homework-export:'+config.id+':'+config.exportToken,JSON.stringify(snapshot));stored=snapshot;}
   else{const result=await request('save-workbook',{id:config.id,revision,fields:snapshot});revision=result.revision;stored=snapshot;}
   status.textContent=config.standalone?'Lokal gespeichert':'Gespeichert';
  }catch(error){dirty=true;status.textContent=error.message;throw error;}
  finally{saving=false;}
  if(dirty&&!blocked)return flush();
 }
 function changed(event){
  if(!loaded||event.target.closest('[data-hw-ui],[data-hw-transient]')||!event.target.matches(selector))return;
  dirty=true;status.textContent='Ungespeicherte Eingaben';clearTimeout(timer);timer=setTimeout(()=>flush().catch(()=>{}),650);
 }
 document.addEventListener('input',changed);document.addEventListener('change',changed);
 save.addEventListener('click',()=>flush().catch(error=>status.textContent=error.message));
 window.addEventListener('beforeunload',event=>{if(dirty||saving){event.preventDefault();event.returnValue='';}});
 back.addEventListener('click',async event=>{
  if(config.standalone||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();try{await flush();window.location.assign(back.href);}catch(error){status.textContent=error.message;}
 });
 function snapshotHtml(blank){
  const clone=document.documentElement.cloneNode(true);
  clone.querySelectorAll('[data-hw-ui],#hw-return,#hw-workbook-config,#hw-workbook-runtime,.hw-answer-print').forEach(el=>el.remove());
  const script=node('script');script.id='hw-workbook-config';script.type='application/json';
  script.textContent=JSON.stringify({...config,fields:blank?{}:capture(),standalone:true,blank,exportToken:crypto.randomUUID()}).replace(/</g,'\\u003c');
  clone.querySelector('body').append(script);
  const runtime=node('script');runtime.id='hw-workbook-runtime';runtime.textContent=document.getElementById('hw-workbook-runtime').textContent;clone.querySelector('body').append(runtime);
  return '<!doctype html>\n'+clone.outerHTML;
 }
 function download(text){const a=node('a');const url=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'}));a.href=url;a.download=(document.title.replace(/[<>:"/\\|?*]/g,'').slice(0,100)||'Arbeitsblatt')+'-'+(variant.value==='blank'?'unbearbeitet':'bearbeitet')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
 html.addEventListener('click',async()=>{
  try{await flush();if(config.standalone)download(snapshotHtml(variant.value==='blank'));else window.location.assign('/homework-export.php?id='+encodeURIComponent(config.id)+'&variant='+variant.value+'&format=html');}
  catch(error){status.textContent=error.message;}
 });
 pdf.addEventListener('click',async()=>{
  try{await flush();if(config.standalone){
    if(variant.value==='blank'){const before=capture();restore({},true);window.print();restore(before);}else window.print();
   }else window.location.assign('/homework-export.php?id='+encodeURIComponent(config.id)+'&variant='+variant.value+'&format=print');
  }catch(error){status.textContent=error.message;}
 });
 function printAnswers(){
  document.querySelectorAll('.hw-answer-print').forEach(el=>el.remove());
  for(const {el} of fields()){
   if(el.matches('[type="checkbox"],[type="radio"]'))continue;
   const answer=node('div',el.tagName==='SELECT'?[...el.selectedOptions].map(o=>o.textContent).join(', '):el.isContentEditable?el.textContent:el.value);
   answer.className='hw-answer-print'+(el.classList.contains('hw-cloze-gap')?' hw-cloze-print':'');el.dataset.hwPrint='';el.after(answer);
  }
 }
 window.addEventListener('beforeprint',printAnswers);
 window.addEventListener('afterprint',()=>{document.querySelectorAll('.hw-answer-print').forEach(el=>el.remove());document.querySelectorAll('[data-hw-print]').forEach(el=>delete el.dataset.hwPrint);});
 // Shared grading UI: originals and stored answer IDs remain untouched.
 const grading=new Map();let gradingBusy=false;
 const gradeFooter=node('section');gradeFooter.dataset.hwUi='';gradeFooter.className='hw-grading-footer';
 const gradeAll=node('button','Gesamtauswertung');gradeAll.type='button';
 const gradeSummary=node('p','KI-Übungsbewertung nach IHK-Notenschlüssel. Aufgaben und Antworten werden zur Auswertung an OpenAI gesendet.');gradeSummary.setAttribute('role','status');
 gradeFooter.append(gradeAll,gradeSummary);
 const taskSelector='[data-task],[data-question],.question,.task,.exercise,.aufgabe,.q,.task-card,.question-card';
 const metadataLabel=/^(?:name(?: des teilnehmers| der teilnehmerin)?|vorname|nachname|(?:vor- und |vollständiger )?name|datum|date|prüfungsdatum|abgabedatum|klasse|kurs|gruppe|schülername|student.?name|first.?name|last.?name|full.?name|participant.?name|exam.?date|tt[.]mm[.]jjjj)$/iu;
 function isMetadata(el){
  return el.matches('input[type="date"],input[autocomplete~="name"],input[autocomplete~="given-name"],input[autocomplete~="family-name"],[data-hw-metadata]')
   || [el.id,el.name,el.placeholder,fieldLabel(el),el.closest('label')?.textContent].some(value=>metadataLabel.test((value||'').trim().replace(/[:*]+$/,'').trim()));
 }
 function taskGroups(){
  const groups=new Map();
  for(const field of fields()){
   const {el}=field;
   if(el.closest('.hw-cloze-legacy,header,[data-hw-metadata]')||isMetadata(el))continue;
   const container=el.closest(taskSelector)||el.closest('.card,fieldset,article,section');
   if(!container||!container.matches(taskSelector)&&!container.querySelector('h2,h3,h4,legend,.question-text,[data-points]'))continue;
   if(!groups.has(container))groups.set(container,[]);
   groups.get(container).push(field);
  }
  return groups;
 }
 function maximumPoints(container,firstField){
  const valid=value=>Number.isFinite(value)&&value>0&&value<=1000;
  const declared=Number(container.dataset.maxPoints||container.dataset.points);
  if(valid(declared))return declared;
  const pointsPattern=/^(?:\(\s*)?(\d+(?:[.,]\d+)?)\s*(?:Punkte?|P(?:kt)?\.?)(?:\s*\))?$/iu;
  for(const badge of container.querySelectorAll('header,h2,h3,h4,span,div,small,strong,b,[data-points],[data-max-points]')){
   if(!(badge.compareDocumentPosition(firstField)&Node.DOCUMENT_POSITION_FOLLOWING)||badge.contains(firstField)||badge.closest('[data-hw-ui],details'))continue;
   const explicit=Number(badge.dataset.maxPoints||badge.dataset.points);
   if(valid(explicit))return explicit;
   const label=badge.textContent.trim();
   const match=label.match(pointsPattern)||label.match(/\((\d+(?:[.,]\d+)?)\s*(?:Punkte?|P(?:kt)?\.?)\)\s*$/iu);
   const points=Number(match?.[1].replace(',','.'));
   if(valid(points))return points;
  }
  const shared=Number(document.body.textContent.match(/Jede Aufgabe (?:zählt|bringt|ergibt)\s+(\d+(?:[.,]\d+)?)\s+Punkte/iu)?.[1].replace(',','.'));
  return valid(shared)?shared:null;
 }
 function fieldLabel(el){
  const label=el.labels?.[0];if(!label)return el.getAttribute('aria-label')||el.name||'';
  const clone=label.cloneNode(true);clone.querySelectorAll('[data-hw-ui],script,style').forEach(n=>n.remove());return el.getAttribute('aria-label')||clone.textContent.trim();
 }
 function taskPayload(container,items){
  const clone=container.cloneNode(true);clone.querySelectorAll('[data-hw-ui],script,style,.hw-cloze-legacy').forEach(el=>el.remove());
  // Include input positions for cloze sentences and omit editable answer text from context.
  clone.querySelectorAll(selector).forEach((el,i)=>el.replaceWith(document.createTextNode(' [Antwortfeld '+(i+1)+'] ')));
  const maximum=maximumPoints(container,items[0].el);
  const multipleChoice=items.every(({el})=>el.matches('[type="checkbox"],[type="radio"]'));
  const rules=multipleChoice?document.body.textContent.match(/Je richtiges Kreuz\s*\+2 Punkte,\s*je falsches Kreuz\s*[−–-]2 Punkte\s*\(mindestens 0\)/iu)?.[0]:undefined;
  return {maximum,rules,title:document.title,heading:document.querySelector('h1')?.textContent||'',context:clone.textContent.trim(),answers:items.map(({el,key},i)=>({key,position:i+1,label:fieldLabel(el),type:el.type||el.tagName,options:el.tagName==='SELECT'?[...el.options].map(o=>({value:o.value,label:o.textContent})):undefined,value:el.matches('[type="checkbox"],[type="radio"]')?{option:el.value,checked:el.checked}:el.tagName==='SELECT'?[...el.selectedOptions].map(o=>o.textContent):el.isContentEditable?el.textContent:el.value}))};
 }
 function summary(){
  let earned=0,maximum=0,count=0,unclear=0;
  for(const entry of grading.values())if(entry.result){if(entry.result.assessable){earned+=Number(entry.result.earned);maximum+=Number(entry.result.maximum);count++;}else unclear++;}
  if(!maximum){gradeSummary.textContent='Noch keine bewertbaren Ergebnisse.'+(unclear?' '+unclear+' Aufgaben benötigen Klärung.':'');return;}
  const percent=earned/maximum*100;
  const note=percent>=92?'1 – sehr gut':percent>=81?'2 – gut':percent>=67?'3 – befriedigend':percent>=50?'4 – ausreichend':percent>=30?'5 – mangelhaft':'6 – ungenügend';
  gradeSummary.textContent=`${count} von ${grading.size} Aufgaben bewertet: ${earned} / ${maximum} Punkte (${percent.toFixed(1)} %), ${count===grading.size?'Note '+note+'.':'Teilbewertung. Eine Gesamtnote erscheint, sobald alle Aufgaben bewertet sind.'}`+' KI-Übungsbewertung.';
 }
 async function gradeTask(container,entry){
  const items=taskGroups().get(container);if(!items?.length)return;
  const payload=taskPayload(container,items),snapshot=JSON.stringify(payload);
  entry.output.textContent='Wird ausgewertet …';entry.result=null;
  try{
   if(payload.context.length>24000||snapshot.length>60000)throw Error('Aufgabe zu umfangreich. Bitte in kleinere Aufgaben unterteilen.');
   const response=await request('grade',{id:config.id,task:payload});
   if(JSON.stringify(taskPayload(container,taskGroups().get(container)||[]))!==snapshot)throw Error('Antwort wurde geändert. Bitte erneut auswerten.');
   const result=response.result;if(!result)throw Error('Keine Bewertung erhalten.');
   if(result.assessable&&payload.maximum!==null&&Number(result.maximum)!==payload.maximum)throw Error('Die Bewertung passt nicht zur angegebenen Punktzahl. Bitte erneut auswerten.');
   entry.result=result;entry.output.replaceChildren();
   entry.output.append(node('h3',result.assessable?`${result.earned} / ${result.maximum} Punkte`:'Klärung erforderlich'));
   for(const [label,key] of [['Erklärung','explanation'],['Musterlösung','correction'],['Punkteverteilung','rubric']]){entry.output.append(node('h4',label),node('p',result[key]));}
  }catch(error){entry.result=null;entry.output.textContent=error.message;throw error;}
  finally{summary();}
 }
 async function runGrades(entries){
  if(gradingBusy)return;if(!loaded||blocked){gradeSummary.textContent='Bitte Arbeitsblatt vollständig laden bzw. neu anmelden.';return;}
  gradingBusy=true;gradeAll.disabled=true;for(const entry of grading.values())entry.button.disabled=true;
  try{
   await flush();
   let failures=0,stopped='';
   for(const [container,entry] of entries){
    try{await gradeTask(container,entry);}catch(error){failures++;gradeSummary.textContent=error.message;if(blocked||[401,403,429,503].includes(error.status)){stopped=error.message;break;}}
   }
   if(entries.length>1&&failures){summary();gradeSummary.textContent+=' Fehlgeschlagene Bewertungen: '+failures+'. '+(stopped||'Details stehen bei den Aufgaben.');}
  }
  catch(error){gradeSummary.textContent=error.message;}
  finally{gradingBusy=false;gradeAll.disabled=false;for(const entry of grading.values())entry.button.disabled=false;}
 }
 function addGrading(){
  if(config.standalone)return;
  for(const [container] of taskGroups()){
   if(grading.has(container))continue;
   const panel=node('div');panel.dataset.hwUi='';panel.className='hw-grading';
   const button=node('button','Auswerten');button.type='button';button.disabled=gradingBusy;
   const output=node('div');output.className='hw-grade-result';output.setAttribute('aria-live','polite');
   const entry={button,output,result:null};grading.set(container,entry);panel.append(button,output);container.append(panel);
   button.addEventListener('click',()=>runGrades([[container,entry]]));
  }
  for(const [container] of grading)if(!container.isConnected)grading.delete(container);
  if(grading.size&&document.body.lastElementChild!==gradeFooter)document.body.append(gradeFooter);
  else if(!grading.size)gradeFooter.remove();
 }
 gradeAll.addEventListener('click',()=>{
  const pending=[...grading].filter(([,entry])=>!entry.result?.assessable);
  if(pending.length)runGrades(pending);else summary();
 });
 document.addEventListener('input',invalidateGrade);document.addEventListener('change',invalidateGrade);
 function invalidateGrade(event){
  const field=event.target;
  if(!field.matches(selector)||field.closest('[data-hw-ui],.hw-cloze-legacy')||isMetadata(field))return;
  const container=field.closest(taskSelector)||field.closest('.card,fieldset,article,section');
  const entry=grading.get(container);
  if(entry?.result){entry.result=null;entry.output.textContent='Antwort geändert – bitte erneut auswerten.';summary();}
 }
 addGrading();
 const gradeObserver=new MutationObserver(records=>{
  if(records.some(r=>!r.target.closest?.('[data-hw-ui]')&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('[data-hw-ui]'))))addGrading();
 });
 if(!config.standalone)gradeObserver.observe(document.body,{childList:true,subtree:true});

 async function init(){
  if(config.standalone&&!config.blank){try{const cached=localStorage.getItem('homework-export:'+config.id+':'+config.exportToken);if(cached)stored=JSON.parse(cached);}catch(_){}}
  restore(stored,!!config.blank);
  if(!config.standalone){
   try{const response=await fetch('/homework-api.php?action=workbook&id='+encodeURIComponent(config.id),{credentials:'same-origin',cache:'no-store'});const result=await response.json();if(!response.ok||result.error)throw Error(result.error||'Laden fehlgeschlagen.');csrf=result.csrf;revision=result.revision;stored=result.fields||{};restore(stored);}
   catch(error){blocked=true;status.textContent=error.message;}
  }
  loaded=true;
 }
 if(document.readyState==='complete')setTimeout(init,200);else window.addEventListener('load',()=>setTimeout(init,200),{once:true});
})();
