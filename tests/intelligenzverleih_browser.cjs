// Browsertest für /ai/ (Desktop, Tablet, Smartphone, reduzierte Bewegung).
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const url = pathToFileURL(path.resolve(__dirname, '../ai/index.html')).href;
const shots = process.env.DTP_SCREENSHOT_DIR;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const errors = [];
  async function open(opts) {
    const context = await browser.newContext(opts);
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    // externe Ziele nie wirklich laden
    await context.route(/^https?:/, r => r.fulfill({ body: 'ok', contentType: 'text/html' }));
    await page.goto(url);
    await page.waitForSelector('.loader', { state: 'detached' });
    // Sanftes Scrollen würde sich mit den Testklicks überschneiden
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    return { context, page };
  }
  // Auf schmalen Bildschirmen liegen Kategorien und Preise in je einem Auswahlblatt
  async function choose(page, selector) {
    const target = page.locator(selector);
    if (!(await target.isVisible())) await page.locator(`.pick[data-sheet="${selector.includes('.drawers') ? 'sheet-side' : 'sheet-prices'}"]`).click();
    await target.click();
    assert.equal(await page.locator('.sheet.open').count(), 0, 'Auswahlblatt bleibt offen');
  }
  const visible = page => page.locator('.card:not([hidden])').count();
  const unlocked = page => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('intelligenzverleih-v1') || '{"ach":{}}').ach));

  for (const [name, w, h] of [['desktop', 1536, 1024], ['tablet', 820, 1180], ['handy', 375, 740]]) {
    const { context, page } = await open({ viewport: { width: w, height: h } });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(await overflow() <= 0, name + ': horizontaler Überlauf');
    assert.equal(await visible(page), 10, 'Start zeigt nur eine Schublade');
    assert.equal(await page.locator('.drawer').count(), 14);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) < (w > 1100 ? 2.4 : 4.5) * h, name + ': Seite zu lang');
    assert.deepEqual(await page.locator('.stats b').allTextContents(), ['113', '14', '88']);
    if (shots) await page.screenshot({ path: `${shots}/${name}-start.png` });

    // Suche: sachliche und humorvolle Kategorienamen
    // Titelbild: Hochformat bekommt das eigene Motiv, Querformat das breite
    assert.match(await page.locator('.shot img').evaluate(i => i.currentSrc), w < h ? /labor-hoch\.webp/ : /labor\.webp/);
    const cta = await page.locator('.hero .enter').boundingBox();
    assert.ok(cta.y + cta.height <= h, name + ': Hauptknopf nicht im ersten Bildschirm');

    const q = page.locator('.bar .q');
    for (const term of ['Betreutes Coden', 'Agenten & Coding', 'programmierung', 'Hollywood', 'videogenerierung', 'blender']) {
      await q.fill(term);
      if (term !== 'blender') assert.ok(await visible(page) > 0, 'keine Treffer für ' + term);
    }
    await q.fill('xyzzy-gibt-es-nicht');
    assert.equal(await visible(page), 0);
    assert.equal(await page.locator('.empty').isVisible(), true);
    await page.locator('.overview .reset').click();
    assert.equal(await visible(page), 10);
    await choose(page, '.drawers a[href="#alle"]');
    assert.equal(await visible(page), 113);

    // Details-Dialog
    await page.locator('.card:not([hidden]) .info').first().click();
    assert.equal(await page.locator('#toolbox').isVisible(), true);
    assert.ok(await page.locator('#toolbox .go').getAttribute('href'));
    await page.locator('#toolbox .close').click();

    // Preisfilter
    await choose(page, '.bar [data-f="0"]');
    assert.equal(await page.locator('.card:not([hidden]):not([data-tier="0"])').count(), 0);
    const counts = [];
    for (const f of ['0', '1', '2', '3']) {
      await choose(page, `.bar [data-f="${f}"]`);
      counts.push(await visible(page));
    }
    assert.equal(counts.reduce((a, b) => a + b), 113);
    assert.equal(counts[0] + counts[1], 88);
    await choose(page, '.bar [data-f="all"]');
    assert.equal(await visible(page), 113);
    assert.ok((await unlocked(page)).includes('sparfuchs'));

    // Merkliste bleibt nach Neuladen
    await page.locator('.fav').first().click();
    await page.reload();
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    assert.equal(await page.locator('.fav[aria-pressed="true"]').count(), 1);
    await page.evaluate(() => document.getElementById('werkzeuge').scrollIntoView());
    await choose(page, '.bar [data-f="fav"]');
    assert.equal(await visible(page), 1);
    await choose(page, '.bar [data-f="all"]');
    await choose(page, '.drawers a[href="#alle"]');

    // Werkzeuge öffnen -> Erfolge
    for (let i = 0; i < 25; i++) {
      await page.evaluate(i => {
        const a = document.querySelectorAll('.card h3 a')[i];
        a.addEventListener('click', e => e.preventDefault(), { once: true });
        a.click();
      }, i);
    }
    await page.evaluate(() => { const a = document.querySelector('[data-ki="1"]'); a.addEventListener('click', e => e.preventDefault(), { once: true }); a.click(); });
    assert.equal(await page.locator('#lent').textContent(), '8.767');
    assert.equal(await page.evaluate(() => Promise.all([...document.querySelectorAll('.shot img')].map(i => new Promise(done => {
      const img = new Image(); img.onload = () => done(true); img.onerror = () => done(false); img.src = i.src;
    }))).then(all => all.length === 1 && all.every(Boolean))), true, 'Titelbild fehlt');
    for (const id of ['zehn', 'darsteller', 'betreut', 'merken']) assert.ok((await unlocked(page)).includes(id), id);

    // Selbst denken (die Leiste unten erscheint, sobald das Titelbild aus dem Blick ist)
    await page.evaluate(() => document.getElementById('werkzeuge').scrollIntoView());
    await page.locator('.dock .think').click();
    assert.equal(await page.locator('#thinkbox').isVisible(), true);
    assert.match(await page.locator('#thinktitle').textContent(), /Ungewohnte Tätigkeit/);
    await page.locator('[data-think="ai"]').click();
    assert.equal(await page.locator('#thinkbox').isVisible(), false);
    await page.locator('.dock .think').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#thinkbox').isVisible(), false);

    // 5 Kategorien besuchen
    for (const id of ['animation', 'video', 'audio', 'engine', 'art']) {
      await choose(page, `.drawers a[href="#${id}"]`);
      await page.waitForTimeout(1000);
    }
    assert.ok((await unlocked(page)).includes('faecher'), 'faecher');
    assert.ok(await overflow() <= 0);
    if (shots) await page.screenshot({ path: `${shots}/${name}-karten.png` });

    // Seitenende und Restintelligenz
    for (let i = 0; i < 4; i++) { await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(500); }
    assert.equal(await page.locator('.meterhead b').textContent(), '0 %');
    assert.ok((await unlocked(page)).includes('ende'), 'ende');
    await page.locator('.runner').scrollIntoViewIfNeeded();
    for (let i = 0; i < 6; i++) { await page.locator('.runner').hover({ force: true }); await page.waitForTimeout(350); }
    await page.locator('.runner').click();
    assert.ok(await page.locator('.toast').count() > 0);
    if (shots) await page.screenshot({ path: `${shots}/${name}-ende.png` });
    await page.locator('footer .trophies').click();
    assert.equal(await page.locator('.achlist li').count(), 16);
    assert.ok(await page.locator('.achlist li.got').count() >= 8);
    if (shots) await page.screenshot({ path: `${shots}/${name}-erfolge.png` });
    await page.locator('#achbox .close').click();
    await page.locator('.totop').click();
    await page.waitForFunction(() => scrollY < 5);
    await context.close();
  }

  // Reduzierte Bewegung: kein Ladebildschirm, Karten sofort sichtbar, Button bleibt stehen
  const { context, page } = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  assert.equal(await page.locator('.card').first().isVisible(), true);
  await page.locator('.runner').hover();
  assert.equal(await page.locator('.runner').evaluate(e => e.style.transform), '');
  await context.close();
  await browser.close();
  assert.deepEqual(errors, []);
  console.log('Intelligenzverleih: alle Browsertests bestanden.');
})().catch(e => { console.error(e); process.exit(1); });
