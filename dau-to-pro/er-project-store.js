/* Account project storage. Local data stays available until acknowledged by the server. */
(function(){
'use strict';
window.GDMErProjectStore=function({key,account,csrf,read,replace,validate,status,refreshed}){
 const known=new Map();let ready=false,running=false,timer=null,revision=0;
 const content=p=>JSON.stringify([p.name,p.state]);
 const api=async body=>{
  const r=await fetch('../api/er-projects.php',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-DTP-CSRF':csrf},body:JSON.stringify({...body,account})});
  const data=await r.json();if(!r.ok||!data.ok)throw Error(data.error||'Kontospeicherung fehlgeschlagen');return data;
 };
 function changed(){revision++;status('Kontospeicherung ausstehend');clearTimeout(timer);timer=setTimeout(flush,900)}
 async function flush(){
  if(!ready||running)return;running=true;const snapshot=revision;
  try{
   const list=read(),ids=new Set(list.map(p=>p.id));
   for(const p of list){validate(p);const old=known.get(p.id);if(old?.content===content(p))continue;
    const r=await api({action:'save',id:p.id,version:old?.version||0,entry:p});known.set(p.id,{version:r.version,content:content(p)});
   }
   for(const [id,old] of known){if(ids.has(id)||old.deleted)continue;const r=await api({action:'delete',id,version:old.version});known.set(id,{version:r.version,deleted:true});}
   status(snapshot===revision?'Im Benutzerkonto gespeichert':'Weitere Änderungen werden gespeichert');
  }catch(e){status(e.message+' · bitte JSON sichern');}
  finally{running=false;if(snapshot!==revision){clearTimeout(timer);timer=setTimeout(flush,900)}}
 }
 async function start(){
  status('Projekte aus dem Benutzerkonto laden …');
  try{
   const remote=await api({action:'list'}),local=read();
   // Retain a separate pre-migration copy; never clear old browser keys.
   try{if(!localStorage.getItem(key+':before-database'))localStorage.setItem(key+':before-database',JSON.stringify(local))}catch{/* Existing browser originals remain untouched if the extra backup exceeds quota. */}
   const merged=new Map(),recovered=new Map();
   for(const row of remote.items){known.set(row.id,{version:row.version,deleted:row.deleted,content:row.entry?content(row.entry):null});if(!row.deleted){validate(row.entry);merged.set(row.id,row.entry)}}
   for(const p of local){validate(p);const row=known.get(p.id);
    if(!row){merged.set(p.id,p);continue}
    if(row.content===content(p))continue;
    // Never overwrite another device's changes or resurrect a deleted original.
    // Preserve a differing local revision as a separate recovery copy.
    let hash=2166136261;for(const c of content(p))hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
    const id='recovered-'+p.id.slice(0,65)+'-'+hash.toString(16);
    recovered.set(p.id,id);
    if(!known.has(id))merged.set(id,{...p,id,name:(p.name+' (Browser-Sicherung)').slice(0,120)});
   }
   // Read local again if the user saved while the list request was running.
   if(revision)for(const p of read())if(!known.has(p.id))merged.set(p.id,p);
   replace([...merged.values()]);ready=true;refreshed(recovered);await flush();
  }catch(e){status(e.message+' · Browserprojekte erhalten');}
 }
 window.addEventListener('online',()=>{if(ready)flush();else start()});
 return {start,changed,flush};
};
})();
