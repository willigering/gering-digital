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
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 900}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('http://workshop.test/**', route => {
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
    assert.equal(await page.locator('#nodes > g').count(), 3);
    const source = page.locator('#nodes [data-id=source]');
    const target = page.locator('#nodes [data-id=target]');
    assert.match(await source.textContent(), /SchlüsselSpalteDatentypFKKursNr/);
    assert.match(await target.textContent(), /KursNrINT/);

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
      await node.dispatchEvent('dblclick');
      await page.getByRole('button',{name:'Erweitert: Datenansicht und Gruppierung'}).click();
      await page.locator('#tableView').selectOption('data');
      await page.locator('#tableGroup').fill(group);
      await page.locator('#tableRows').fill(rows);
      await page.locator('#tableForm button[type=submit]').click();
      await page.locator('#tableDialog').waitFor({state:'hidden'});
    };
    await showData(source, '', '2 | Müller\n1 | Becker');
    await showData(target, 'Shard 1', '1 | Mathematik\n2 | Deutsch');
    assert.match(await target.textContent(), /Shard 1KursKursNrName1Mathematik2Deutsch/);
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
    assert.deepEqual(errors, []);
    console.log('ER-Werkstatt: Altprojekt, Schema, Kardinalitäten, Zeilenverweise, Sharding und Grafikexporte geprüft.');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
