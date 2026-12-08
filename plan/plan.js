'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let projects=[],selected=null;
let activeCategory='';
const taskStatuses=['Offen','In Bearbeitung','Erledigt'];
const tasksOf=p=>p.tasks||[];
const openTasksOf=p=>tasksOf(p).filter(t=>t.status==='Offen');
const hasVisiblePlan=p=>isAdmin&&(openTasksOf(p).length>0||Boolean(p.next_step?.trim()));
const detailPanel=$('#detail');
const isAdmin=document.body.dataset.admin==='1';
let suiteExpanded=false;
const isSuite=p=>/^(?:dev[\s-]*suite|lab[\s-]*suite)(?:\b|$)/i.test(p.title.trim())&&!isLab(p);
const isLab=p=>/^(?:c\s*#\s*lab|csharp\s*lab|sharp\s*lab|python\s*lab|js\s*lab|javascript\s*lab|sql\s*lab|net\s*lab)(?:\b|$|\/)/i.test(p.title.trim());
const projectFields=$('#project-form').elements;
const statusNames=[...projectFields.status.options].map(option=>option.value);
let completedExpanded=false;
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
    button.lastElementChild.textContent=String(count);
    button.setAttribute('aria-label',`${category||'Alle Kategorien'}: ${count} Projekte`);
  }
}

function render() {
  const query=$('#search').value.trim().toLocaleLowerCase('de');
  const status=$('#status').value;
  const grouped=new Map(categoryNames.map(category=>[category,[]]));
  const items=[];
  for(const project of projects) {
    const category=grouped.has(project.category)?project.category:'Sonstiges';
    grouped.get(category).push(project);
    if(activeCategory && category!==activeCategory) continue;
    if(status && project.status!==status) continue;
    const text=[project.title,project.description,project.next_step,...project.notes.map(note=>note.body),...tasksOf(project).map(task=>task.title),...(project.logs||[]).map(log=>log.body)].join(' ');
    if(text.toLocaleLowerCase('de').includes(query)) items.push(project);
  }
  renderCategories(grouped);
  $('#stats').innerHTML=[[projects.length,'PROJEKTE GESAMT'],[projects.filter(p=>['Idee','Geplant'].includes(p.status)).length,'IDEEN & PLÄNE'],[projects.filter(p=>['In Arbeit','Prüfen'].includes(p.status)).length,'IN BEWEGUNG'],[projects.filter(p=>p.status==='Abgeschlossen').length,'ABGESCHLOSSEN']].map(([n,t])=>`<div class="stat"><strong>${n}</strong><span>${t}</span></div>`).join('');
  const sort=$('#sort').value;
  const sortValue=project=>sort==='started_on' && project.date_kind!=='Beginn'?'':project[sort]||'';
  items.sort((a,b)=>sortValue(b).localeCompare(sortValue(a))||a.title.localeCompare(b.title,'de'));
  const showCompletedSeparately=!query && !status;
  const family=items.filter(p=>isSuite(p)||isLab(p));
  const other=items.filter(p=>!isSuite(p)&&!isLab(p));
  const completed=showCompletedSeparately?other.filter(p=>p.status==='Abgeschlossen'&&!hasVisiblePlan(p)):[];
  const visible=showCompletedSeparately?other.filter(p=>p.status!=='Abgeschlossen'||hasVisiblePlan(p)):other;
  const parent=family.filter(isSuite), labs=family.filter(isLab);
  // Keep the suite project and every lab with open work outside the optional module list.
  const pinned=isAdmin?[...parent,...labs.filter(hasVisiblePlan)]:[];
  const more=isAdmin?labs.filter(p=>!hasVisiblePlan(p)):[...parent,...labs];
  const familyHtml=renderRows(pinned)+(more.length?`<details class="suite-group"${suiteExpanded||query?' open':''}><summary><span><strong>${isAdmin?'Weitere DEV-Suite-Module':'DEV Suite'}</strong><small>${labs.length} Lab-Module · ${parent.length?'Suite-Projekt vorhanden':'Modulübersicht'}</small></span><span class="suite-chevron" aria-hidden="true">⌄</span></summary><div class="suite-children">${renderRows(more)}</div></details>`:'');
  const insertAt=family.length?visible.filter(p=>items.indexOf(p)<items.indexOf(family[0])).length:visible.length;
  const activeHtml=renderRows(visible.slice(0,insertAt))+familyHtml+renderRows(visible.slice(insertAt));
  $('#count').textContent=items.length;
  $('#projects').innerHTML=items.length
    ? activeHtml + (completed.length
      ? `<details class="completed-projects"${completedExpanded?' open':''}><summary>Abgeschlossen · ${completed.length}</summary>${renderRows(completed)}</details>`
      : '')
    : '<p class="empty">Keine Projekte für diese Auswahl.</p>';
  const suiteGroup=$('.suite-group');
  if(suiteGroup) suiteGroup.addEventListener('toggle',()=>{if(!query)suiteExpanded=suiteGroup.open});
  const completedGroup=$('.completed-projects');
  if(completedGroup) completedGroup.addEventListener('toggle',()=>{completedExpanded=completedGroup.open});
}

function renderCardPlan(project) {
  if(!isAdmin) return '';
  const todos=openTasksOf(project);
  const next=project.next_step?.trim()||'';
  const showNext=next&&!todos.some(t=>t.title.trim().toLocaleLowerCase('de')===next.toLocaleLowerCase('de'));
  if(!todos.length&&!showNext) return '';
  return `<div class="project-card-plan">
    ${todos.length?`<div><strong class="project-card-label">To-do <span>${todos.length}</span></strong>
      <ul class="project-card-todos" aria-label="Offene Aufgaben">${todos.map(t=>`<li>${esc(t.title)}</li>`).join('')}</ul></div>`:''}
    ${showNext?`<div><strong class="project-card-label">Geplant</strong><p class="project-card-next">${esc(next)}</p></div>`:''}
  </div>`;
}

function renderRows(items) {
  if(!items.length) return '';
  return `<ul class="project-rows">${items.map(project=>`
    <li${hasVisiblePlan(project)?' class="project-row-with-plan"':''}><button type="button" class="project-row" data-open="${esc(project.id)}" aria-controls="detail" aria-expanded="${project.id===selected}">
      <span class="project-name"><strong>${esc(project.title)}</strong><small>${esc(project.category)}</small></span>
      <span class="badge ${project.status==='Abgeschlossen'?'done':''}">${esc(project.status)}</span>
      <span class="project-date"><small>Projektbeginn</small>${project.date_kind==='Beginn'?date(project.started_on):'Offen'}</span>
      <span class="project-date"><small>Zuletzt bearbeitet</small>${stamp(project.updated_at)}</span>
    </button>${renderCardPlan(project)}</li>`).join('')}</ul>`;
}

$('#categories').addEventListener('click',event=>{
  const button=event.target.closest('button[data-category]');
  if(!button) return;
  activeCategory=button.dataset.category;
  render();
});
function details(id) {
  const project=projects.find(item=>item.id===id);
  if(!project) return;
  const alreadyOpen=detailPanel.open;
  const sameProject=alreadyOpen && selected===id;
  selected=id;
  for(const row of document.querySelectorAll('[data-open]')) {
    row.setAttribute('aria-expanded',String(row.dataset.open===id));
  }
  $('#task-message').textContent='';
  $('#art-message').textContent='';
  $('#log-message').textContent='';
  $('#detail-content').innerHTML=`
    <h2 id="detail-title" tabindex="-1">${esc(project.title)}</h2>
    <p>${esc(project.category)} · ${esc(project.date_kind)}: ${date(project.started_on)}</p>
    ${isAdmin?`<label>Projektstatus <select id="detail-status">${statusNames.map(status=>`<option${status===project.status?' selected':''}>${esc(status)}</option>`).join('')}</select></label>
    <p id="detail-status-message" role="status"></p>
    <p class="detail-text">${esc(project.description)}</p>
    <h3>Nächster Schritt</h3><p class="detail-text">${esc(project.next_step||'Noch offen.')}</p>
    ${project.url?`<p><a class="quiet" href="${esc(project.url)}" target="_blank" rel="noopener noreferrer">Projekt öffnen ↗</a></p>`:''}
    <button class="quiet" id="edit-project">Projekt bearbeiten</button>`:`<p><span class="badge">${esc(project.status)}</span> · Zuletzt bearbeitet: ${stamp(project.updated_at)}</p><p class="activity-hint">Private Aufgaben, Notizen und Konzeptbilder sind in der Verwaltung verfügbar.</p>`}`;
  $('#notes').innerHTML=project.notes.map(note=>`<article class="note"><time datetime="${esc(note.created_at)}">${stamp(note.created_at)}</time><p>${esc(note.body)}</p></article>`).join('')||'<p>Noch keine Notizen.</p>';
  $('#art-gallery').innerHTML=(project.images||[]).map(image=>{
    const url='/plan/image.php?id='+encodeURIComponent(image.id);
    return `<figure><a href="${url}" target="_blank" rel="noopener" aria-label="Konzeptbild öffnen: ${esc(image.caption)}"><img src="${url}" loading="lazy" alt="${esc(image.caption||'Konzeptbild')}"></a>${image.caption?`<figcaption>${esc(image.caption)}</figcaption>`:''}</figure>`;
  }).join('')||'<p>Noch keine Konzeptbilder.</p>';
  renderTasks(project);
  renderLogs(project);
  if(!sameProject) {
    $('#log-form').reset();
    $('#log-form .form-error').textContent='';
    for(const selector of ['#note-form','#art-form']) {
      const form=$(selector);
      form.hidden=true;
      form.reset();
      form.querySelector('.form-error').textContent='';
    }
    $('#task-form').reset();
    $('#task-form .form-error').textContent='';
  }
  if(!alreadyOpen) {
    detailPanel.showModal();
  }
  if(!alreadyOpen) {
    detailPanel.querySelector('.detail-scroll').scrollTop=0;
    $('#detail-title').focus({preventScroll:true});
  }
  if(!isAdmin) return;
  $('#edit-project').onclick=()=>edit(project);
  $('#detail-status').onchange=async event=>{
    const field=event.currentTarget;
    field.disabled=true;
    try {
      await api({action:'save',...Object.fromEntries(['id','version','title','category','status','started_on','date_kind','description','next_step','url'].map(key=>[key,project[key]])),status:field.value});
      await load();
      if(selected===id && detailPanel.open) {
        details(id);
        $('#detail-status-message').textContent='Status gespeichert.';
        $('#detail-status').focus();
      }
    } catch(error) {
      field.value=project.status;
      if(field.isConnected) $('#detail-status-message').textContent=error.message;
    } finally { field.disabled=false; }
  };
}

function edit(project) {
  detailPanel.close();
  const form=$('#project-form');
  form.reset();
  if(!project && activeCategory) form.elements.category.value=activeCategory;
  if(project) {
    for(const key of ['id','version','title','category','status','started_on','date_kind','description','next_step','url']) {
      form.elements[key].value=project[key]??'';
    }
  }
  $('#editor-title').textContent=project?'Projekt bearbeiten':'Neues Projekt';
  form.querySelector('.form-error').textContent='';
  $('#editor').showModal();
}

detailPanel.addEventListener('close',()=>{
  const row=[...document.querySelectorAll('[data-open]')].find(button=>button.dataset.open===selected);
  row?.setAttribute('aria-expanded','false');
  if(!$('#editor').open) row?.focus();
  selected=null;
});
detailPanel.addEventListener('click',event=>{
  if(event.target!==detailPanel)return;
  const r=detailPanel.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) detailPanel.close();
});

$('#add-art').onclick=()=>{
  $('#art-form').hidden=!$('#art-form').hidden;
  if(!$('#art-form').hidden) $('#art-form input[type="file"]').focus();
};
$('#art-form').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const id=selected;
  const button=form.querySelector('button');
  const error=form.querySelector('.form-error');
  button.disabled=true;
  error.textContent='';
  try {
    const data=new FormData(form);
    data.set('project_id',id);
    const response=await fetch('/plan/image.php',{
      method:'POST',
      headers:{'X-CSRF-Token':$('meta[name="csrf-token"]').content},
      body:data
    });
    const result=await response.json();
    if(!response.ok) throw Error(result.error||'Das Bild konnte nicht gespeichert werden.');
    await load();
    if(selected===id && detailPanel.open) {
      form.reset();
      form.hidden=true;
      details(id);
      $('#art-message').textContent='Konzeptbild gespeichert.';
    }
  } catch(err) {
    if(selected===id) error.textContent=err.message;
  } finally { button.disabled=false; }
};

$('#new-project').onclick=()=>edit();document.addEventListener('click',e=>{const c=e.target.closest('[data-close]');if(c)$('#'+c.dataset.close).close();const o=e.target.closest('[data-open]');if(o)details(o.dataset.open)});for(const s of ['#search','#status','#sort'])$(s).addEventListener('input',render);
$('#project-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button.gold');b.disabled=true;try{await api({action:'save',...Object.fromEntries(new FormData(f))});await load();$('#editor').close();$('#message').textContent='Projekt gespeichert.'}catch(err){f.querySelector('.form-error').textContent=err.message}finally{b.disabled=false}};
$('#add-note').onclick=()=>{$('#note-form').hidden=false;$('#note-form textarea').focus()};$('#cancel-note').onclick=()=>{$('#note-form').hidden=true};
$('#note-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button.gold'),id=selected;b.disabled=true;try{await api({action:'note',project_id:id,body:f.elements.body.value});await load();if(selected===id&&detailPanel.open){f.reset();f.hidden=true;details(id)}}catch(err){f.querySelector('.form-error').textContent=err.message}finally{b.disabled=false}};
if($('#logout')) $('#logout').onclick=async()=>{try{await api({action:'logout'});location.reload()}catch(err){$('#message').textContent=err.message}};
$('#export').onclick=async()=>{try{const data=await api();for(const project of data.projects) delete project.images;const url=URL.createObjectURL(new Blob([JSON.stringify({exported_at:new Date().toISOString(),...data},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='DG-Projektplan-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(err){$('#message').textContent=err.message}};
$('#import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>2000000)throw Error('Datei ist zu groß.');const data=JSON.parse(await file.text());const r=await api({action:'import',projects:data.projects});await load();$('#message').textContent=`${r.added} Projekte importiert. Vorhandene Projektnamen wurden übersprungen.`}catch(err){$('#message').textContent=err.message}finally{e.target.value=''}};
load().catch(err=>{$('#message').textContent=err.message});

if($('#account')) $('#account').onclick=()=>{$('#password-form').reset();$('#password-form .form-error').textContent='';$('#account-dialog').showModal()};
$('#password-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button.gold');if(f.elements.new_password.value!==f.elements.confirm_password.value){f.querySelector('.form-error').textContent='Die neuen Passwörter stimmen nicht überein.';return}b.disabled=true;try{await api({action:'password',current_password:f.elements.current_password.value,new_password:f.elements.new_password.value});f.reset();$('#account-dialog').close();$('#message').textContent='Dein Passwort wurde geändert.'}catch(err){f.querySelector('.form-error').textContent=err.message}finally{b.disabled=false}};

function renderTasks(p){
  $('#task-board').innerHTML=taskStatuses.map((status,i)=>`<section class="task-column task-${i}"><h4>${esc(status)} <span>${tasksOf(p).filter(t=>t.status===status).length}</span></h4>${tasksOf(p).filter(t=>t.status===status).map(t=>`<article class="task-row"><p>${esc(t.title)}</p><label><span class="sr">Status für ${esc(t.title)}</span><select data-task="${esc(t.id)}">${taskStatuses.map(s=>`<option${s===t.status?' selected':''}>${s}</option>`).join('')}</select></label></article>`).join('')||'<p class="no-tasks">Keine Aufgaben</p>'}</section>`).join('');
}
$('#task-form').onsubmit=async event=>{event.preventDefault();const f=event.currentTarget,b=f.querySelector('button'),id=selected;b.disabled=true;f.querySelector('.form-error').textContent='';try{await api({action:'task',project_id:id,title:f.elements.title.value,status:f.elements.status.value});await load();if(selected===id&&detailPanel.open){f.reset();details(id);$('#task-message').textContent='Aufgabe gespeichert.'}}catch(err){f.querySelector('.form-error').textContent=err.message}finally{b.disabled=false}};
$('#task-board').onchange=async event=>{const select=event.target.closest('[data-task]');if(!select)return;const id=selected,p=projects.find(p=>p.id===id),task=tasksOf(p).find(t=>t.id===select.dataset.task);select.disabled=true;try{await api({action:'task',...task,status:select.value});await load();if(selected===id&&detailPanel.open){details(id);$('#task-message').textContent='Status gespeichert.'}}catch(err){select.value=task.status;$('#task-message').textContent=err.message}finally{select.disabled=false}};

function renderLogs(p){
  const labels={system:'Automatisch',owner:'Verwaltung',public:'Öffentlicher Eintrag'};
  $('#activity-log').innerHTML=(p.logs||[]).map(log=>`<article class="note log-entry"><div><time datetime="${esc(log.created_at)}">${stamp(log.created_at)}</time> <small>${esc(labels[log.source]||'Eintrag')}</small></div><p>${esc(log.body)}</p></article>`).join('')||'<p class="empty">Noch keine Log-Einträge.</p>';
}
$('#log-form').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget, id=selected, button=form.querySelector('button'), error=form.querySelector('.form-error');
  button.disabled=true;error.textContent='';
  try{
    await api({action:'log',project_id:id,body:form.elements.body.value});
    await load();
    if(selected===id&&detailPanel.open){form.reset();details(id);$('#log-message').textContent='Log-Eintrag gespeichert.';}
  }catch(err){if(selected===id)error.textContent=err.message;}finally{button.disabled=false;}
};
