const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'hw-book-browser-'));let server,browser;
 try{
  for(const name of ['HA.html','homework-api.php','homework-module.php','homework-storage.php','homework-workbook.php','homework-export.php','homework-grade.php','homework-lessons.php','homework-lessons/it-v-lernbook.php','assets/homework-workbook.js','assets/homework-workbook.css']){const dest=path.join(dir,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,name),dest);}
  fs.mkdirSync(path.join(dir,'data'));
  execFileSync('php',['-r',`$db=new PDO('sqlite:'.$argv[1]);$db->exec('CREATE TABLE account(id INTEGER PRIMARY KEY,password_hash TEXT,created_at TEXT)');$q=$db->prepare('INSERT INTO account VALUES(1,?,?)');$q->execute([password_hash('book-test-password',PASSWORD_DEFAULT),gmdate('c')]);`,path.join(dir,'data/bewerbungen-private.sqlite')]);
  server=spawn('php',['-S','127.0.0.1:0','-t',dir],{stdio:['ignore','ignore','pipe']});
  // PHP reports the allocated ephemeral port in its startup message.
  const base=await new Promise((resolve,reject)=>{let text='';server.stderr.on('data',d=>{text+=d;const m=text.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(m)resolve(m[0])});server.on('error',reject);setTimeout(()=>reject(Error('PHP startup timeout')),8000).unref()});
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
  let response=await context.request.get(base+'/homework-api.php?action=state');let state=await response.json();
  response=await context.request.post(base+'/homework-api.php?action=login',{data:{csrf:state.csrf,password:'book-test-password'}});assert.equal(response.status(),200);
  state=await (await context.request.get(base+'/homework-api.php?action=state')).json();assert(state.modules.some(m=>m.id==='it-v-lernbook'&&m.category_id==='it-5'));
  const url=base+'/homework-module.php?id=it-v-lernbook';const initialLoad=page.waitForResponse(r=>r.url().includes('action=workbook'));await page.goto(url);await initialLoad;await page.waitForSelector('#hw-workbook-toolbar');
  assert.equal(await page.locator('.chapter:visible').count(),1);assert.equal(await page.locator('.gap').count(),236);assert.equal(await page.locator('.book-tabs').count(),1);
  await page.locator('nav>ul>li>a[href="#t10"]').click();await page.getByRole('button',{name:'Lückentexte',exact:true}).click();
  const exercise=page.locator('#t10-luecken .cloze').first();const gap=exercise.locator('.gap').first();const answer=await gap.evaluate(el=>JSON.parse(el.dataset.a)[0]);
  const saved=page.waitForResponse(r=>r.url().includes('action=save-workbook')&&r.request().method()==='POST');
  await gap.focus();const chip=exercise.locator('.chip').filter({hasText:answer}).first();await chip.click();assert.equal(await gap.inputValue(),await chip.innerText());
  // Use exact solution for deterministic validation, then verify private autosave.
  await gap.fill(answer);await exercise.locator('.check').click();assert(await gap.evaluate(el=>el.classList.contains('ok')));
  assert.equal((await saved).status(),200);
  const persisted=await (await context.request.get(base+'/homework-api.php?action=workbook&id=it-v-lernbook')).json();assert(Object.values(persisted.fields).some(f=>f.value===answer));
  const restored=page.waitForResponse(r=>r.url().includes('action=workbook'));await page.reload();await restored;await page.waitForSelector('#hw-workbook-toolbar');await page.getByRole('button',{name:'Lückentexte',exact:true}).click();await page.waitForFunction(expected=>document.querySelector('#t10-luecken .gap').value===expected,answer);
  await page.locator('#q').fill('qwertynotfoundxyz');assert.equal(await page.locator('.chapter:visible').count(),0);assert(await page.locator('.book-empty').isVisible());await page.locator('#q').fill('');assert.equal(await page.locator('.chapter:visible').count(),1);
  await page.locator('.export-menu>summary').click();await page.locator('#scope').selectOption('t10');
  const dl=page.waitForEvent('download');await page.locator('#xhtml').click();const download=await dl;const exported=path.join(dir,'export.html');await download.saveAs(exported);
  const offline=await context.newPage();await offline.goto('file://'+exported);assert.equal(await offline.locator('.chapter').count(),1);assert.equal(await offline.locator('.book-tabs').count(),1);assert((await offline.locator('nav>ul>li>a').innerText()).includes('Methoden'));await offline.close();
  await page.locator('#scope').selectOption('');await page.locator('.export-menu>summary').click();
  await page.emulateMedia({media:'print'});const pdf=await page.pdf();assert(pdf.length>10000);await page.emulateMedia({media:'screen'});
  for(const width of [390,360]){await page.setViewportSize({width,height:844});await page.locator('#menu').click();await page.locator('nav>ul>li>a[href="#t08"]').click();assert.equal(await page.locator('#menu').getAttribute('aria-expanded'),'false');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.getByRole('button',{name:'Lückentexte',exact:true}).click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
  await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>scrollTo(0,700));await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>document.body.style.getPropertyValue('--parallax')),'0px');
  const anonymous=await browser.newContext();assert.equal((await anonymous.request.get(url)).status(),401);assert.equal((await anonymous.request.get(base+'/homework-lessons/it-v-lernbook.php')).status(),404);await anonymous.close();
  assert.deepEqual(errors,[]);console.log('Book browser checks passed: navigation, 236 gaps, validation, autosave, reload, search, offline chapter export, PDF, 390/360px, reduced motion and privacy.');
 }finally{if(browser)await browser.close();if(server)server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1)});
