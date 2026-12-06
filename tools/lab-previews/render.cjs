// Rebuild the code illustrations from their HTML sources; no generated text.
// Requires playwright, sharp and a local Chromium executable.
// LAB_CHROMIUM_PATH=/path/to/chrome node tools/lab-previews/render.cjs
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '../..');
(async () => {
  const browser = await chromium.launch({executablePath: process.env.LAB_CHROMIUM_PATH, args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
    for (const [source, target] of [['csharplab','sharplab'],['sqllab','sqllab']]) {
      await page.goto(pathToFileURL(path.join(root, `tools/${source}-kachel/kachel.html`)).href);
      await page.evaluate(() => document.fonts.ready);
      await sharp(await page.screenshot()).webp({quality:94}).toFile(path.join(root,`assets/${target}-kachel.webp`));
    }
    await page.setViewportSize({width:1480,height:980});
    await page.goto(pathToFileURL(path.join(__dirname,'suite.html')).href);
    await page.evaluate(async () => {await document.fonts.ready; await Promise.all([...document.images].map(i=>i.decode()));});
    await sharp(await page.screenshot()).webp({quality:94}).toFile(path.join(root,'assets/labsuite-screenshot.webp'));
    await page.setViewportSize({width:1280,height:720});
    await page.goto(pathToFileURL(path.join(__dirname,'cover.html')).href);
    await page.evaluate(async () => {await document.fonts.ready; await Promise.all([...document.images].map(i=>i.decode()));});
    await sharp(await page.screenshot()).webp({quality:94}).toFile(path.join(root,'assets/labsuite-kachel.webp'));
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exit(1);});
