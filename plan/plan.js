'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let projects=[],selected=null;
let activeCategory='';
const categoryNames=[...$('#project-form select[name="category"]').options].map(option=>option.value);
const date=s=>s?new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeZone:'Europe/Berlin'}).format(new Date(s.length===10?s+'T12:00:00Z':s)):'Datum offen';
const stamp=s=>new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Berlin'}).format(new Date(s))+' Uhr';
async function api(data){const r=await fetch('/plan/api.php',data?{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':$('meta[name="csrf-token"]').content},body:JSON.stringify(data)}:{cache:'no-store'});let j;try{j=await r.json()}catch{throw Error('Serverantwort konnte nicht gelesen werden.')}if(!r.ok)throw Error(j.error||'Anfrage fehlgeschlagen.');return j;}
async function load(){projects=(await api()).projects;render()}
function renderCategories(grouped) {
  const nav=$('#categories');
  if(!nav.children.length) {
    for(const category of ['',...categoryNames]) {
      const button=document.createElement('button');
      button.type='button';
      button.className='category-tile';
      button.dataset.category=category;
      button.append(document.createElement('strong'),document.createElement('span'));
      button.firstElementChild.textContent=category||'Alle Kategorien';
      nav.append(button);
    }
  }
  for(const button of nav.children) {
    const category=button.dataset.category;
    const count=category?grouped.get(category).length:projects.length;
    button.setAttribute('aria-pressed',String(category===activeCategory));
    button.lastElementChild.textContent=count===1?'1 Projekt':`${count} Projekte`;
  }
}

function render() {
  const query=$('#search').value.trim().toLocaleLowerCase('de');
  const status=$('#status').value;
  const grouped=new Map(categoryNames.map(category=>[category,[]]));
  const matches=new Map(categoryNames.map(category=>[category,[]]));
  for(const project of projects) {
    const category=grouped.has(project.category)?project.category:'Sonstiges';
    grouped.get(category).push(project);
    if(activeCategory && category!==activeCategory) continue;
    if(status && project.status!==status) continue;
    const text=[project.title,project.description,project.next_step,...project.notes.map(note=>note.body)].join(' ');
    if(text.toLocaleLowerCase('de').includes(query)) matches.get(category).push(project);
  }
  renderCategories(grouped);
  $('#stats').innerHTML=[[projects.length,'PROJEKTE GESAMT'],[projects.filter(p=>['Idee','Geplant'].includes(p.status)).length,'IDEEN & PLÄNE'],[projects.filter(p=>['In Arbeit','Prüfen'].includes(p.status)).length,'IN BEWEGUNG'],[projects.filter(p=>p.status==='Abgeschlossen').length,'ABGESCHLOSSEN']].map(([n,t])=>`<div class="stat"><strong>${n}</strong><span>${t}</span></div>`).join('');
  const visibleGroups=[...matches].filter(([,items])=>items.length);
  $('#count').textContent=visibleGroups.reduce((total,[,items])=>total+items.length,0);
  $('#projects').innerHTML=visibleGroups.map(([category,items])=>`
    <section class="project-group">
      <h3 class="group-title">${esc(category)} <span>${items.length}</span></h3>
      <div class="projects">${items.map(renderCard).join('')}</div>
    </section>`).join('')||'<p class="empty">Keine Projekte für diese Auswahl.</p>';
}

function renderCard(p) {
  return `<article class="card"><div class="card-top"><span class="category">${esc(p.category)}</span><span class="badge ${p.status==='Abgeschlossen'?'done':''}">${esc(p.status)}</span></div><h4>${esc(p.title)}</h4><p>${esc(p.description.slice(0,160))}${p.description.length>160?'…':''}</p><div class="next"><small>NÄCHSTER SCHRITT</small><p>${esc(p.next_step||'Noch offen – ergänze deinen nächsten Schritt.')}</p></div><div class="card-bottom"><span>${esc(p.date_kind)} · ${date(p.started_on)}<br>${p.notes.length} Notizen</span><button class="quiet" data-open="${esc(p.id)}">Öffnen ↗</button></div></article>`;
}

$('#categories').addEventListener('click',event=>{
  const button=event.target.closest('button[data-category]');
  if(!button) return;
  activeCategory=button.dataset.category;
  render();
});
function details(id){selected=id;const p=projects.find(x=>x.id===id);if(!p)return;$('#detail-content').innerHTML=`<span class="badge">${esc(p.status)}</span><h2>${esc(p.title)}</h2><p>${esc(p.category)} · ${esc(p.date_kind)}: ${date(p.started_on)}</p><p class="detail-text">${esc(p.description)}</p><h3>Nächster Schritt</h3><p class="detail-text">${esc(p.next_step||'Noch offen.')}</p>${p.url?`<p><a class="quiet" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Projekt öffnen ↗</a></p>`:''}<button class="quiet" id="edit-project">Projekt bearbeiten</button>`;$('#notes').innerHTML=p.notes.map(n=>`<article class="note"><time datetime="${esc(n.created_at)}">${stamp(n.created_at)}</time><p>${esc(n.body)}</p></article>`).join('')||'<p>Noch keine Notizen. Halte den ersten Gedanken fest.</p>';$('#note-form').hidden=true;if(!$('#detail').open)$('#detail').showModal();$('#edit-project').onclick=()=>edit(p)}
function edit(p){$('#detail').close();const f=$('#project-form');f.reset();for(const key of ['id','version','title','category','status','started_on','date_kind','description','next_step','url'])if(p&&f.elements[key])f.elements[key].value=p[key]??'';$('#editor-title').textContent=p?'Projekt bearbeiten':'Neues Projekt';f.querySelector('.form-error').textContent='';$('#editor').showModal()}
$('#new-project').onclick=()=>edit();document.addEventListener('click',e=>{const c=e.target.closest('[data-close]');if(c)$('#'+c.dataset.close).close();const o=e.target.closest('[data-open]');if(o)details(o.dataset.open)});for(const s of ['#search','#status'])$(s).addEventListener('input',render);
$('#project-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button.gold');b.disabled=true;try{await api({action:'save',...Object.fromEntries(new FormData(f))});await load();$('#editor').close();$('#message').textContent='Projekt gespeichert.'}catch(err){f.querySelector('.form-error').textContent=err.message}finally{b.disabled=false}};
$('#add-note').onclick=()=>{$('#note-form').hidden=false;$('#note-form textarea').focus()};$('#cancel-note').onclick=()=>{$('#note-form').hidden=true};
$('#note-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button.gold');b.disabled=true;try{await api({action:'note',project_id:selected,body:f.elements.body.value});f.reset();await load();details(selected)}catch(err){f.querySelector('.form-error').textContent=err.message}finally{b.disabled=false}};
$('#logout').onclick=async()=>{try{await api({action:'logout'});location.reload()}catch(err){$('#message').textContent=err.message}};
$('#export').onclick=async()=>{try{const data=await api();const url=URL.createObjectURL(new Blob([JSON.stringify({exported_at:new Date().toISOString(),...data},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='DG-Projektplan-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(err){$('#message').textContent=err.message}};
$('#import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Datei ist zu groß.');const data=JSON.parse(await file.text());const r=await api({action:'import',projects:data.projects});await load();$('#message').textContent=`${r.added} Projekte importiert. Vorhandene Projektnamen wurden übersprungen.`}catch(err){$('#message').textContent=err.message}finally{e.target.value=''}};
load().catch(err=>{$('#message').textContent=err.message});

$('#account').onclick=()=>{$('#password-form').reset();$('#password-form .form-error').textContent='';$('#account-dialog').showModal()};
$('#password-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button.gold');if(f.elements.new_password.value!==f.elements.confirm_password.value){f.querySelector('.form-error').textContent='Die neuen Passwörter stimmen nicht überein.';return}b.disabled=true;try{await api({action:'password',current_password:f.elements.current_password.value,new_password:f.elements.new_password.value});f.reset();$('#account-dialog').close();$('#message').textContent='Dein Passwort wurde geändert.'}catch(err){f.querySelector('.form-error').textContent=err.message}finally{b.disabled=false}};
