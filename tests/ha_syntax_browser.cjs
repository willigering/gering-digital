'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'homework-lessons/klausur-syntax.html'),'utf8');let saved={},revision=0;
const server=http.createServer((req,res)=>{
 if(req.url.startsWith('/homework-api.php')){
  if(req.method==='POST'){let body='';req.on('data',d=>body+=d);req.on('end',()=>{const v=JSON.parse(body);assert.equal(v.revision,revision);saved=v.fields;revision++;res.setHeader('content-type','application/json');res.end(JSON.stringify({ok:true,csrf:'test',revision}))});return}
  res.setHeader('content-type','application/json');res.end(JSON.stringify({fields:saved,revision,csrf:'test'}));return;
 }
 let html=source;
 if(req.url==='/online'){
  const config={id:'csharp-klausur-syntax',fields:saved,revision,standalone:false,blank:false},runtime=fs.readFileSync(path.join(root,'assets/homework-workbook.js'),'utf8');
  html=html.replace('</body>','<script id="hw-workbook-config" type="application/json">'+JSON.stringify(config)+'</script><script id="hw-workbook-runtime">'+runtime+'</script></body>');
 }
 res.setHeader('content-type','text/html;charset=utf-8');res.end(html);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.HA_CHROMIUM?{executablePath:process.env.HA_CHROMIUM}:{})});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base);
 const data=await page.evaluate(()=>SYNTAX_TEST.tasks);assert.equal(data.length,180);assert.equal(new Set(data.map(t=>t.id)).size,180);
 assert.deepEqual(Object.fromEntries([...new Set(data.map(t=>t.cat))].map(c=>[c,data.filter(t=>t.cat===c).length])),{Syntax:25,Methoden:35,Klassen:25,Schleifen:35,Schreibtischtests:30,Probeklausuren:30});
 assert(data.every(t=>t.question&&t.code&&t.answer&&t.explanation&&t.hint));
 assert.equal(data.find(t=>t.title==='Arrayindex').answer,'9');assert.equal(data.find(t=>t.title==='Rückgabe ignorieren').answer,'4');assert.equal(data.find(t=>t.title==='Gleiche Referenz').answer,'3');assert.equal(data.find(t=>t.title==='Letzte Prüfung').answer,'4');
 assert.equal(await page.evaluate(()=>SYNTAX_TEST.normalize('intanzahl','code')===SYNTAX_TEST.normalize('int anzahl','code')),false);
 assert.equal(await page.evaluate(()=>SYNTAX_TEST.normalize('Addieren (4,5);','code')===SYNTAX_TEST.normalize('Addieren(4, 5);','code')),true);
 await page.click('#practiceTab');await page.locator('.task-link').first().click();await page.click('#check');assert.match(await page.locator('#feedback').textContent(),/Trage zuerst/);
 await page.fill('#answer-syntax-001','class');await page.click('#check');assert(await page.locator('#done-syntax-001').isChecked());await page.locator('#traceBody input').first().fill('Schritt 1');await page.click('#close');await page.reload();await page.click('#practiceTab');await page.locator('.task-link').first().click();
 assert.equal(await page.locator('#answer-syntax-001').inputValue(),'class');assert.equal(await page.locator('#traceBody input').first().inputValue(),'Schritt 1');await page.fill('#answer-syntax-001','falsch');assert.equal(await page.locator('#done-syntax-001').isChecked(),false);await page.click('#check');assert.match(await page.locator('#feedback').textContent(),/Noch nicht richtig/);await page.click('#showSolution');assert(await page.locator('#solution').isVisible());await page.keyboard.press('Escape');
 const self=data.find(t=>t.kind==='self');await page.evaluate(id=>SYNTAX_TEST.open(id),self.id);await page.fill('#answer-'+self.id,'eigene Lösung');await page.click('#check');assert.match(await page.locator('#feedback').textContent(),/Andere korrekte Lösungen/);assert.equal(await page.locator('#done-'+self.id).isChecked(),false);await page.keyboard.press('Escape');
 for(const width of [390,360]){await page.setViewportSize({width,height:844});await page.reload();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.click('#practiceTab');await page.locator('.task-link').nth(60).click();assert.equal(await page.evaluate(()=>document.querySelector('dialog').scrollWidth>document.querySelector('dialog').clientWidth),false);await page.keyboard.press('Escape')}
 await page.setViewportSize({width:1440,height:1000});await page.goto(base+'/online');await page.waitForTimeout(500);await page.click('#practiceTab');await page.locator('.task-link').first().click();await page.fill('#answer-syntax-001','class');await page.click('#check');await page.locator('#traceBody input').first().fill('Online');await page.waitForFunction(()=>document.querySelector('#hw-save-state').textContent==='Gespeichert');
 assert.equal(saved['id:answer-syntax-001:0'].value,'class');assert.equal(saved['id:done-syntax-001:0'].checked,true);assert.match(saved['id:trace-syntax-001:0'].value,/Online/);assert(!Object.keys(saved).some(k=>k.includes('category')));assert.equal(Object.keys(saved).length,720);
 await page.reload();await page.waitForTimeout(500);await page.click('#practiceTab');await page.locator('.task-link').first().click();assert.equal(await page.locator('#answer-syntax-001').inputValue(),'class');assert.equal(await page.locator('#traceBody input').first().inputValue(),'Online');await page.keyboard.press('Escape');assert.match(await page.locator('#progressText').textContent(),/1 \/ 180/);
 assert.deepEqual(errors,[]);console.log('HA Syntax: 180 tasks, grading, code tokens, self-review, local/native restore, trace persistence, desktop/mobile passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
