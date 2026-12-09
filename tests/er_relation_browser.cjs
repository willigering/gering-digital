'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');

async function run() {
  const file = path.join(__dirname, '../dau-to-pro/unterricht/er-diagramme-bauen.php');
  const html = (await fs.readFile(file, 'utf8'))
    .replace(/^<\?php[\s\S]*?\?>\s*/, '')
    .replace('<?=json_encode($account)?>', '0')
    .replace('<?=json_encode($projectCsrf)?>', '"test-csrf"');
  const browser = await chromium.launch(process.env.ER_TEST_BROWSER ? {executablePath:process.env.ER_TEST_BROWSER} : {});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 900}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('http://workshop.test/**', async route => {
      if(route.request().url().includes('er-workshop-ux.css'))return route.fulfill({contentType:'text/css',body:await fs.readFile(path.join(__dirname,'../dau-to-pro/unterricht/er-workshop-ux.css'),'utf8')});
      if(route.request().url().endsWith('/er-backgrounds/codd-server.webp'))return route.fulfill({
        path:path.join(__dirname,'../dau-to-pro/unterricht/er-backgrounds/codd-server.webp'),contentType:'image/webp'
      });
      if (route.request().isNavigationRequest()) return route.fulfill({contentType: 'text/html', body: html});
      return route.fulfill({status: 404});
    });
    const project = {
      exercise: 'nf1',
      documents: {nf1: {
        nodes: [
          {id: 'chen', type: 'entity', text: 'Kurs', x: 220, y: 460, w: 150, h: 76},
          {id: 'source', type: 'table', text: 'Teilnahme\nFK KursNr\nName', x: 210, y: 240, w: 320, h: 125},
          {id: 'target', type: 'table', text: 'Kurs\nPK | KursNr | INT\n | Name | VARCHAR(60)', x: 710, y: 250, w: 320, h: 128}
        ],
        edges: [{id: 'fk', from: 'source', to: 'target', left: '', right: '', label: ''}]
      }}
    };
    await page.addInitScript(project => {
      localStorage.setItem('erIntroOptions',JSON.stringify({intro:false}));
      const key = 'er-werkstatt-chen-v1:account:0';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        state: project, viewport: {x: 0, y: 0, z: 1}, grid: true
      }));
    }, project);
    await page.goto('http://workshop.test/');
    await page.getByRole('button',{name:'Codd – Relationsmodell aktivieren'}).click();
    assert.equal(await page.locator('#chenTasks option').count(),12);
    assert.equal(await page.locator('#coddTasks option').count(),18);
    assert.equal(await page.locator('[data-shape=table]').isVisible(), true);
    assert.equal(await page.locator('#nodes > g').count(), 4);
    await page.locator('#fitBtn').click();
    const source = page.locator('#nodes [data-id=source]');
    const target = page.locator('#nodes [data-id=target]');
    assert.match(await source.textContent(), /KursNr/);
    assert.match(await target.textContent(), /KursNr/);

    const edit = async () => {
      await page.locator('#lines [data-id=fk] .hit').dispatchEvent('dblclick');
      await page.locator('#edgeNotation').waitFor();
    };
    await edit();
    await page.locator('#edgeNotation').selectOption('crow');
    await page.locator('#edgeLeft').selectOption('0..n');
    await page.locator('#edgeRight').selectOption('1');
    await page.locator('#edgeFromPort').selectOption('column:KursNr');
    await page.locator('#edgeToPort').selectOption('column:KursNr');
    await page.locator('#edgeDone').click();
    const edge = page.locator('#lines [data-id=fk]');
    assert.equal(await edge.locator('g circle').count(), 1);
    assert.match(await edge.locator('path[style*="stroke-dasharray"]').getAttribute('style'), /stroke-dasharray/);
    await edit();
    await page.locator('#edgeNotation').selectOption('uml');
    await page.locator('#edgeDone').click();
    assert.match(await edge.textContent(), /0\.\.\*/);

    const showData = async (node, group, rows) => {
      await node.getByRole('button',{name:'Erweiterte Tabellenoptionen'}).click();
      await page.locator('#tableView').selectOption('data');
      await page.locator('#tableGroup').fill(group);
      await page.locator('#tableRows').fill(rows);
      await page.locator('#tableForm button[type=submit]').click();
      await page.locator('#tableDialog').waitFor({state:'hidden'});
    };
    await showData(source, '', '2 | Müller\n1 | Becker');
    await showData(target, 'Shard 1', '1 | Mathematik\n2 | Deutsch');
    assert.match(await target.textContent(), /Shard 1 · Kurs[\s\S]*KursNr[\s\S]*Mathematik[\s\S]*Deutsch/);
    await edit();
    await page.locator('#edgeNotation').selectOption('reference');
    await page.locator('#edgeFromPort').selectOption('row:0');
    await page.locator('#edgeToPort').selectOption('row:1');
    await page.locator('#edgeDone').click();
    assert.equal(await edge.locator('g path').count(), 1);
    const route = () => edge.locator('.hit').getAttribute('d');
    const before = await route();
    await showData(target, 'Shard 1', '2 | Deutsch\n1 | Mathematik');
    assert.notEqual(await route(), before);
    await page.reload();
    await edit();
    assert.equal(await page.locator('#edgeToPort').inputValue(), 'row:0');
    await page.locator('#edgeNotation').selectOption('distribution');
    await page.locator('#edgeLabel').fill('Sharding');
    await page.locator('#edgeDone').click();
    await page.getByText('Import & Export',{exact:true}).click();
    for (const [id, check] of [
      ['exportSvg', content => assert.match(content.toString(), /Shard 1[\s\S]*Deutsch/)],
      ['exportPngSide', content => assert.equal(content.subarray(1, 4).toString(), 'PNG')],
      ['exportPdf', content => assert.equal(content.subarray(0, 4).toString(), '%PDF')]
    ]) {
      const pending = page.waitForEvent('download');
      await page.locator('#'+id).click();
      const download = await pending;
      check(await fs.readFile(await download.path()));
    }

    // Given table can move, but cannot be edited or deleted; solution cells persist.
    const given = page.locator('#nodes [data-id=given-table-nf1]');
    const immutable = await given.textContent();
    const givenBox = await given.locator('.sheet-title').boundingBox();
    await page.mouse.move(givenBox.x+30,givenBox.y+15);
    await page.mouse.down();await page.mouse.move(givenBox.x+142,givenBox.y+47,{steps:8});await page.mouse.up();
    assert.equal(await given.textContent(), immutable);
    await page.locator('#delete').click();
    assert.equal(await given.count(),1);
    await given.locator('.sheet-title').dblclick();
    assert.equal(await page.locator('#sheetCellEditor').isVisible(),false);
    await source.locator('.sheet-cell[data-row="1"][data-col="1"]').click();
    await page.locator('#sheetCellEditor').fill('Neuer Name');
    await page.locator('#sheetCellEditor').press('Tab');
    await page.locator('#sheetCellEditor').press('Escape');
    await page.reload();
    assert.match(await source.textContent(),/Neuer Name/);
    assert.equal(await given.textContent(),immutable);
    // Draw a new table in a free visible area and persist a cell-level edge.
    await page.locator('#fitBtn').click();
    const fromCell = await source.locator('.sheet-cell[data-row="1"][data-col="0"] .sheet-port').boundingBox();
    const toCell = await target.locator('.sheet-cell[data-row="0"][data-col="0"]').boundingBox();
    await page.mouse.move(fromCell.x+fromCell.width/2,fromCell.y+fromCell.height/2);
    await page.mouse.down();await page.mouse.move(toCell.x+toCell.width/2,toCell.y+toCell.height/2,{steps:10});await page.mouse.up();
    const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('er-werkstatt-chen-v1:account:0')));
    assert.ok(persisted.state.documents.nf1.edges.some(e=>e.from==='source'&&e.fromPort==='cell:1:0'&&e.to==='target'&&e.toPort==='cell:0:0'));
    await page.getByRole('button',{name:'Tabelle',exact:true}).click();
    const board=await page.locator('#canvas').boundingBox();
    await page.mouse.move(board.x+80,board.y+board.height-210);await page.mouse.down();await page.mouse.move(board.x+300,board.y+board.height-80,{steps:10});await page.mouse.up();
    assert.equal(await page.locator('#sheetCellEditor').isVisible(),true);
    await page.locator('#sheetCellEditor').fill('Rastertest');await page.locator('#sheetCellEditor').press('Tab');await page.locator('#sheetCellEditor').press('Escape');
    assert.equal(await page.locator('#nodes > g').count(),5);
    const coddTasks = page.locator('#coddTasks');
    assert.equal(await coddTasks.isVisible(), false);
    await page.locator('#chenExperiment').click();
    assert.equal(await page.locator('#nodes > g').count(), 0);
    assert.equal(await page.locator('#shapeButtons').getAttribute('data-model'), 'mixed');
    assert.equal(await page.getByRole('button', {name:'Mit KI auswerten'}).count(), 0);
    await page.locator('#coddExperiment').click();
    assert.equal(await page.locator('#chenExperiment').getAttribute('aria-pressed'),'true');
    await page.reload();
    assert.equal(await page.locator('#coddExperiment').getAttribute('aria-pressed'),'true');
    await page.locator('#coddPanel .side-task-tab summary').click();
    await coddTasks.selectOption('nf1');
    assert.equal(await given.count(), 0);
    await page.locator('#coddTaskStart').click();
    assert.equal(await given.count(), 1);
    assert.equal(await page.locator('#nodes > g').count(), 5);
    // Chen palette, pointer tracking, independent panels and explicit edge editing.
    await page.locator('#chenExperiment').click();
    const canvas=page.locator('#canvas');
    const left=page.locator('[aria-controls=taskPanel]');
    const right=page.locator('[aria-controls=coddPanel]');
    const initial=await canvas.boundingBox();
    assert.ok((await page.locator('.center .toolbar').boundingBox()).height<=80);
    assert.equal(await page.locator('.center .toolbar #convertChen').isVisible(),true);
    const hint=await page.locator('#hint').boundingBox();
    assert.ok(hint.y>=initial.y+initial.height-1);
    const leftBox=await left.boundingBox(),rightBox=await right.boundingBox();
    assert.ok(Math.abs(leftBox.x-initial.x)<2);
    assert.ok(Math.abs(rightBox.x+rightBox.width-initial.x-initial.width)<2);
    assert.ok(Math.abs(leftBox.y+leftBox.height/2-initial.y-initial.height/2)<2);
    await right.click();
    assert.equal(await right.getAttribute('aria-expanded'),'false');
    assert.ok((await canvas.boundingBox()).width>initial.width);
    await left.click();
    assert.ok((await canvas.boundingBox()).width>initial.width+300);
    await left.press('Enter');
    assert.equal(await page.locator('#taskPanel').isVisible(),true);

    const shape=await page.locator('[data-shape=entity]').boundingBox();
    const area=await canvas.boundingBox();
    const x=area.x+area.width*.32,y=area.y+area.height*.5;
    await page.mouse.move(shape.x+shape.width/2,shape.y+shape.height/2);
    await page.mouse.down();
    await page.mouse.move(x,y,{steps:10});
    const ghost=await page.locator('#placementGhost').boundingBox();
    assert.ok(Math.abs(ghost.x+ghost.width/2-x)<1);
    assert.ok(Math.abs(ghost.y+ghost.height/2-y)<1);
    await page.mouse.up();
    assert.equal(await page.locator('#placementGhost').isVisible(),false);
    assert.equal(await page.locator('#edgeEditor').isVisible(),false);

    const first=page.locator('#nodes > g').first();
    const body=await first.locator('.body').boundingBox();
    const cx=body.x+body.width/2,cy=body.y+body.height/2;
    await page.mouse.move(cx,cy);
    await page.mouse.down();
    await first.evaluate(el=>{window.draggedElement=el;});
    await page.mouse.move(cx+61,cy-33,{steps:8});
    await page.waitForFunction(({cx,cy})=>{
      const r=window.draggedElement.querySelector('.body').getBoundingClientRect();
      return Math.abs(r.x+r.width/2-cx-61)<2 && Math.abs(r.y+r.height/2-cy+33)<2;
    },{cx,cy});
    assert.ok(await page.evaluate(()=>window.draggedElement.isConnected));
    await page.mouse.up();

    const snapped=await first.evaluate(el=>[el.transform.baseVal.getItem(0).matrix.e,el.transform.baseVal.getItem(0).matrix.f]);
    assert.deepEqual(snapped.map(n=>n%24),[0,0],'the moved shape snaps to the default grid on release');

    const x2=area.x+area.width*.75,y2=area.y+area.height*.55;
    await page.locator('[data-shape=relation]').press('Enter');
    await page.mouse.click(x2,y2);
    const second=page.locator('#nodes > g').nth(1);
    const end=await second.locator('.body').boundingBox();
    await first.locator('.body').hover();
    const port=await first.getByLabel('Verbinden: rechts').locator('.portHit').boundingBox();
    await page.mouse.move(port.x+port.width/2,port.y+port.height/2);
    await page.mouse.down();
    await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:8});
    await page.mouse.up();
    assert.equal(await page.locator('#lines .connection').count(),1);
    assert.equal(await page.locator('#edgeEditor').isVisible(),false);
    await page.locator('#lines .connection').dispatchEvent('pointerdown',{button:0});
    assert.equal(await page.locator('#edgeEditor').isVisible(),false);
    await page.locator('#lines .connection').dispatchEvent('dblclick');
    assert.equal(await page.locator('#edgeEditor').isVisible(),true);
    await page.locator('#edgeDone').click();

    await page.setViewportSize({width:390,height:844});
    await right.click();
    assert.equal(await page.locator('#coddPanel').isVisible(),true);
    await left.click();
    await right.click();
    assert.equal(await page.locator('#taskPanel').isVisible(),false);
    assert.equal(await page.locator('#coddPanel').isVisible(),false);
    assert.ok((await canvas.boundingBox()).width>=370);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);

    await page.setViewportSize({width:1440,height:900});
    const boardWrap=page.locator('#boardwrap');
    const background=page.locator('#workshopBackgroundSelect');
    assert.equal(await boardWrap.getAttribute('data-background-image'),null);
    await page.locator('#canvasSettings').click();
    assert.equal(await background.inputValue(),'');
    assert.equal(await background.locator('option').count(),5);
    await background.selectOption('codd-server');
    assert.equal(await boardWrap.getAttribute('data-background-image'),'codd-server');
    assert.match(await boardWrap.evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/codd-server\.webp/);
    const opacity=page.getByLabel('Bilddeckkraft (%)');
    await opacity.fill('41');
    assert.equal(await boardWrap.evaluate(el=>getComputedStyle(el,'::before').opacity),'0.41');
    await page.reload();
    assert.equal(await boardWrap.getAttribute('data-background-image'),'codd-server');
    assert.equal(await boardWrap.evaluate(el=>getComputedStyle(el,'::before').opacity),'0.41');
    await page.locator('summary').filter({hasText:'Import & Export'}).click();
    const include=page.getByLabel('Hintergrundbild mit exportieren');
    assert.equal(await include.isChecked(),false);
    async function downloadDiagram(id){
      const pending=page.waitForEvent('download');
      await page.locator('#'+id).click();
      return fs.readFile(await (await pending).path());
    }
    const without=await downloadDiagram('exportSvg');
    assert.doesNotMatch(without.toString(),/<image\b/);
    const pngWithout=await downloadDiagram('exportPngSide');
    const pdfWithout=await downloadDiagram('exportPdf');
    await include.check();
    const withImage=await downloadDiagram('exportSvg');
    assert.match(withImage.toString(),/<image[^>]*opacity="0.41"[^>]*href="data:image\/webp;base64,[A-Za-z0-9+/=]+"/);
    const png=await downloadDiagram('exportPngSide');
    const pdf=await downloadDiagram('exportPdf');
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(pdf.subarray(0,4).toString(),'%PDF');
    assert.notDeepEqual(png,pngWithout);
    assert.notDeepEqual(pdf,pdfWithout);
    await page.locator('#canvasSettings').click();
    await opacity.fill('0');
    assert.equal(await boardWrap.evaluate(el=>getComputedStyle(el,'::before').opacity),'0');
    await background.selectOption('');
    assert.equal(await boardWrap.getAttribute('data-background-image'),null);
    assert.deepEqual(errors, []);
    console.log('ER-Werkstatt: Altprojekt, Schema, Kardinalitäten, Zeilenverweise, Sharding und Grafikexporte geprüft.');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
