'use strict';
const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
const code=fs.readFileSync('dau-to-pro/er-project-store.js','utf8');
const p=(id,name)=>({id,name,state:{documents:{bibliothek:{nodes:[],edges:[]}}}});
const db=new Map();let calls=0;
function browser(initial=[],quota=false){const storage=new Map([['projects',JSON.stringify(initial)]]),timers=[];let message;
 const window={addEventListener(){}};
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>{if(quota)throw Error('QuotaExceeded');storage.set(k,v)}};
 const fetch=async(u,o)=>{const a=JSON.parse(o.body);assert.equal(a.account,'1');calls++;if(a.action==='list')return {ok:true,json:async()=>({ok:true,items:[...db.values()]})};const old=db.get(a.id);if((old?.version||0)!==a.version)return {ok:false,json:async()=>({error:'Konflikt'})};const row={id:a.id,version:a.version+1,deleted:a.action==='delete',entry:a.entry||null};db.set(a.id,row);return {ok:true,json:async()=>({ok:true,version:row.version})}};
 vm.runInNewContext(code,{window,localStorage,fetch,Map,Set,JSON,Error,Math,setTimeout:f=>(timers.push(f),timers.length),clearTimeout(){}});
 const read=()=>JSON.parse(storage.get('projects'));
 const store=window.GDMErProjectStore({key:'projects',account:'1',csrf:'test',read,replace:list=>storage.set('projects',JSON.stringify(list)),validate:p=>assert(p.state.documents),status:s=>message=s,refreshed(){}});
 return {store,read,storage,set:list=>{storage.set('projects',JSON.stringify(list));store.changed()},status:()=>message};
}
(async()=>{
 const a=browser([p('one','Altprojekt')]);await a.store.start();assert.equal(db.size,1);assert(a.storage.has('projects:before-database'));assert.match(a.status(),/Benutzerkonto gespeichert/);
 const b=browser();await b.store.start();assert.equal(b.read()[0].name,'Altprojekt'); // new device
 a.set([p('one','Neue Fassung')]);await a.store.flush();
 b.set([p('one','Parallele Änderung')]);await b.store.flush();assert.match(b.status(),/Konflikt/);assert.equal(db.get('one').entry.name,'Neue Fassung');assert.equal(b.read()[0].name,'Parallele Änderung');
 const c=browser(b.read());await c.store.start();assert.equal(c.read().length,2);assert(c.read().some(p=>p.name.includes('Browser-Sicherung')));
 a.set([]);await a.store.flush();assert(db.get('one').deleted);
 const d=browser();await d.store.start();assert(!d.read().some(p=>p.id==='one'));
 const full=browser([p('quota','Browser voll')],true);await full.store.start();assert.equal(db.get('quota').entry.name,'Browser voll');assert.match(full.status(),/Benutzerkonto gespeichert/);
 assert(calls>0);console.log('ER store: migration, second device, conflict recovery, acknowledged saves and tombstones OK');
})().catch(e=>{console.error(e);process.exit(1)});
