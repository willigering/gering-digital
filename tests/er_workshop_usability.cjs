'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
(async()=>{
 const raw=await fs.readFile(path.join(root,'dau-to-pro/unterricht/er-diagramme-bauen.php'),'utf8');
 const css=await fs.readFile(path.join(root,'dau-to-pro/unterricht/er-workshop-ux.css'),'utf8');
 const markup=account=>raw.replace(/^<\?php[\s\S]*?\?>\s*/,'').replace('<?=json_encode($account)?>',String(account)).replace('<?=json_encode($projectCsrf)?>','"test"');
 const browser=await chromium.launch(process.env.ER_TEST_BROWSER?{executablePath:process.env.ER_TEST_BROWSER}:{});
 try{
 let page=await browser.newPage({viewport:{width:1366,height:936}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let account=0,gradePayload;
 const accountProjects=new Map();
 const routeWorkshop=async route=>{
  const request=route.request(),url=request.url();
  if(request.isNavigationRequest())return route.fulfill({contentType:'text/html',body:markup(account)});
  if(url.includes('er-project-store.js'))return route.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join(root,'dau-to-pro/er-project-store.js'),'utf8')});
  if(url.includes('er-projects.php')){
   const body=request.postDataJSON();
   assert.equal(body.account,'1');
   assert.equal(request.headers()['x-dtp-csrf'],'test');
   if(body.action==='list')return route.fulfill({json:{ok:true,items:[...accountProjects.values()]}});
   assert.equal(body.action,'save');
   const version=(accountProjects.get(body.id)?.version||0)+1;
   assert.equal(body.version,version-1);
   accountProjects.set(body.id,{id:body.id,version,deleted:false,entry:body.entry});
   return route.fulfill({json:{ok:true,version}});
  }
  if(url.includes('er-workshop-ux.css'))return route.fulfill({contentType:'text/css',body:css});
  if(url.includes('werkstatt-auswertung.php')){
   if(request.method()==='GET')return route.fulfill({json:{ok:true,csrf:'test'}});
   gradePayload=request.postDataJSON();return route.fulfill({json:{ok:true,result:{assessable:true,earned:10,maximum:20,explanation:'Test',correction:'Test',rubric:'10/20'}}});
  }
  return route.fulfill({status:404});
 };
 await page.route('http://workshop.test/**',routeWorkshop);
 await page.addInitScript(()=>localStorage.setItem('erIntroOptions',JSON.stringify({intro:false})));
 await page.goto('http://workshop.test/');
 assert.match(await page.locator('#workspaceResume option:checked').innerText(),/Freies Experimentieren/);
 assert.equal(await page.locator('#undoBtn').isVisible(),true);
 assert.equal(await page.locator('#redoBtn').isVisible(),true);
 // Both palettes work in the SAME free document.
 await page.locator('[data-shape=entity]').click();const board=await page.locator('#canvas').boundingBox();await page.mouse.click(board.x+130,board.y+140);
 assert.equal(await page.locator('#nodes .node').count(),1);
 await page.locator('[data-shape=table]').click();await page.mouse.move(board.x+250,board.y+240);await page.mouse.down();await page.mouse.move(board.x+500,board.y+370,{steps:10});await page.mouse.up();
 await page.locator('#sheetCellEditor').fill('Kontakte');await page.locator('#sheetCellEditor').press('Enter');await page.locator('#sheetCellEditor').fill('PersonNr');await page.locator('#sheetCellEditor').press('Tab');await page.locator('#sheetCellEditor').fill('Telefon');await page.locator('#sheetCellEditor').press('Tab');await page.locator('#sheetCellEditor').press('Escape');
 assert.equal(await page.locator('#nodes .node').count(),2);
 const table=page.locator('#nodes .node').filter({has:page.locator('.sheet-title')});
 await table.locator('.sheet-cell[data-row="0"][data-col="1"] .sheet-key').click();
 await page.locator('#sheetCellMenu button').filter({hasText:'PK · Primärschlüssel'}).click();
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('er-werkstatt-chen-v1:account:0')).state);
 let saved=await state();let n=saved.documents['codd-free'].nodes.find(n=>n.type==='table');assert.match(n.text,/PK \| Telefon/);assert.match(n.text,/\n \| PersonNr/);
 await page.locator('#undoBtn').click();saved=await state();assert.doesNotMatch(saved.documents['codd-free'].nodes.find(n=>n.type==='table').text,/PK \| Telefon/);
 await page.locator('#redoBtn').click();
 // Named save is an accessible page dialog and accurately identifies local-only storage.
 await page.locator('#exportJson').click();await page.locator('#projectNameInput').fill('Bedienungstest');await page.locator('#projectNameCommit').click();assert.equal(await page.locator('#projectNameDialog').isVisible(),false);assert.match(await page.locator('#saveStatus').innerText(),/Browser/);
 await page.locator('#taskPanel .side-task-tab summary').click();await page.locator('#chenTasks').selectOption('bibliothek'); // Selecting a preview must not switch.
 assert.match(await page.locator('#workspaceResume option:checked').innerText(),/Freies Experimentieren/);
 await page.locator('#chenTaskStart').click();
 assert.match(await page.locator('#workspaceResume option:checked').innerText(),/Bibliotheksverwaltung/);if(process.env.ER_SCREENSHOTS)await page.screenshot({path:'/tmp/er-workshop-desktop.png'});
 assert.equal(await page.locator('.grade-button').isEnabled(),false);assert.match(await page.locator('.grade-login-hint').innerText(),/anmelden/);
 const order=await page.locator('#taskBody').evaluate(el=>[...el.children].map(c=>c.className));assert.ok(order.indexOf('assignment')<order.indexOf('task-context'));
 await page.locator('#taskFocus').click();await page.locator('#taskFocusDialog #taskBody').waitFor();await page.keyboard.press('Escape');await page.locator('.tasksScroll #taskBody').waitFor();
 await page.locator('[data-shape=entity]').click();const assignmentBoard=await page.locator('#canvas').boundingBox();await page.mouse.click(assignmentBoard.x+180,assignmentBoard.y+160);await page.getByRole('button',{name:'Text / Notiz',exact:true}).click();assert.match(await page.locator('#workspaceResume option:checked').innerText(),/Bibliotheksverwaltung/,'Text tool must not switch tasks');
 await page.locator('#chenExperiment').click();assert.equal(await page.locator('#nodes .node').count(),2);
 await page.locator('#undoBtn').click();assert.equal((await state()).documents.bibliothek.nodes.length,2,'Undo in one task preserves work in another');await page.locator('#redoBtn').click();assert.equal((await state()).documents.bibliothek.nodes.length,2);
 await page.reload();assert.equal(await page.locator('#nodes .node').count(),2);
 // All 30 graphic solutions render and leave the learner document intact.
 const tasks=JSON.parse(await fs.readFile(path.join(root,'dau-to-pro/unterricht/werkstatt-aufgaben.json'),'utf8'));
 for(const t of tasks){const side=t.rel?'codd':'chen';const details=page.locator('#'+(t.rel?'coddPanel':'taskPanel')+' .side-task-tab');if(!await details.evaluate(e=>e.open))await details.locator('summary').click();await page.locator('#'+side+'Tasks').selectOption(t.id);await page.locator('#'+side+'TaskStart').click();const solution=page.locator('#taskBody details').filter({has:page.getByText('Musterlösung vergleichen',{exact:true})});await solution.locator('summary').click();await solution.getByRole('button',{name:'Grafische Musterlösung öffnen'}).click();assert.ok(await page.locator('#solutionVisualDialog .solution-table').count()>0,t.id);await page.keyboard.press('Escape');}
 // Guest desktop and narrow screens: controls remain in bounds, reading dialog works.
 for(const width of [390,360]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No overflow at '+width);await page.locator('#taskFocus').click();assert.equal(await page.locator('#taskFocusDialog').isVisible(),true);if(process.env.ER_SCREENSHOTS)await page.screenshot({path:'/tmp/er-workshop-mobile-'+width+'.png'});await page.keyboard.press('Escape');}
 // Account: private notes stay local and out of the request body.
 account=1;await page.setViewportSize({width:1366,height:936});await page.goto('http://workshop.test/');await page.getByText('Aktuell nur im Browser · Speichern für Kontosicherung',{exact:true}).waitFor();await page.locator('#taskPanel .side-task-tab summary').click();await page.locator('#chenTaskStart').click();await page.locator('.assignment details summary').first().click();await page.locator('textarea.answer').first().fill('Private Notiz darf nicht übertragen werden');await page.locator('.grade-button').click();await page.getByText('10 / 20 Punkte',{exact:true}).waitFor();assert.deepEqual(gradePayload.answers,{});assert.ok(!JSON.stringify(gradePayload).includes('Private Notiz'));
 // A design-only change creates one account project and keeps subsequent changes in it.
 await page.locator('#chenExperiment').click();
 await page.locator('#canvasSettings').click();
 await page.locator('#workshopBackgroundSelect').selectOption('chen-server');
 await page.getByLabel('Bilddeckkraft (%)').fill('37');
 await page.getByText('Im Benutzerkonto gespeichert',{exact:true}).waitFor();
 assert.equal(accountProjects.size,1);
 const id=accountProjects.keys().next().value;
 const getTheme=()=>accountProjects.get(id).entry.state.documents['codd-free'].theme;
 assert.equal(getTheme().backgroundImage,'chen-server');
 assert.equal(getTheme().backgroundOpacity,.37);
 const snap=page.getByLabel('An Rasterpunkten einrasten');
 assert.equal(await snap.isChecked(),true);
 await snap.uncheck();
 await page.getByText('Im Benutzerkonto gespeichert',{exact:true}).waitFor();
 assert.equal(accountProjects.size,1);
 assert.equal(getTheme().snapGrid,false);
 await page.close();
 page=await browser.newPage({viewport:{width:1366,height:936}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://workshop.test/**',routeWorkshop);
 await page.addInitScript(()=>localStorage.setItem('erIntroOptions',JSON.stringify({intro:false})));
 await page.goto('http://workshop.test/');
 await page.getByText('Aktuell nur im Browser · Speichern für Kontosicherung',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Meine Projekte',exact:true}).click();
 await page.locator('#projectList').getByRole('button',{name:'Öffnen',exact:true}).click();
 assert.equal(await page.locator('#boardwrap').getAttribute('data-background-image'),'chen-server');
 await page.locator('#canvasSettings').click();
 assert.equal(await page.getByLabel('Bilddeckkraft (%)').inputValue(),'37');
 const restoredSnap=page.getByLabel('An Rasterpunkten einrasten');
 assert.equal(await restoredSnap.isChecked(),false);
 await restoredSnap.check();
 await page.locator('#workshopBackgroundSelect').selectOption('');
 await page.getByText('Im Benutzerkonto gespeichert',{exact:true}).waitFor();
 assert.equal(getTheme().snapGrid,true);
 assert.equal(getTheme().backgroundImage,'');
 assert.equal(accountProjects.size,1);
 assert.deepEqual(errors,[]);
 console.log('ER usability: mixed canvas, exact PK column, undo/redo, save, task restoration, all 30 visual solutions, drawing-only grading and 360/390px passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
