'use strict';
// Gering Digital portfolio: real PHP render and responsive category navigation.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'gd-home-v3-'));
const env={...process.env,GD_ROOT:root,GD_DB_PATH:path.join(scratch,'site.sqlite')};
const port=24000+Math.floor(Math.random()*500);
const base='http://127.0.0.1:'+port;
const pause=n=>new Promise(r=>setTimeout(r,n));
let phpServer,browser;
const phpInit=spawnSync('php',['-r',
  'require '+JSON.stringify(path.join(root,'lib.php'))+'; '+
  '$q=db()->prepare("INSERT INTO apps(name,short_description,icon,category,status,published,sort_order) VALUES(?,?,?,?,?,1,1)");'+
  '$q->execute(["Test-App","Beispiel-App für die Layoutprüfung. Dieser zusätzliche Satz prüft, dass auch eine längere Beschreibung vollständig dargestellt wird.","assets/gering-digital-logo-icon.png","apps","entwicklung"]);'+
  '$q=db()->prepare("INSERT INTO html_pages(slug,title,description,category,published,preview_image) VALUES(?,?,?,?,1,?)");'+
  '$q->execute(["perlenwahn","Perlenwahn","Bügelperlen-Motive","sonstiges","assets/dau-to-pro-page-preview.webp"]);'+
  'db()->prepare("UPDATE apps SET icon=? WHERE name=?")->execute(["assets/uploads/convy.png","Convy"]);'+
  'db()->prepare("DELETE FROM settings WHERE key=?")->execute(["catalog_migrate_convy_cover"]);'
],{env,encoding:'utf8'});
assert.equal(phpInit.status,0,phpInit.stderr||phpInit.stdout);
const src=fs.readFileSync(path.join(root,'index.php'),'utf8');
assert.doesNotMatch(src, /class="hero-stage"/);
assert.match(src,/industrial-portfolio/);
assert.match(src,/assets\/home-v3\.css/);
assert.match(src,/foreach\(\$apps as \$app\)/,'All database apps must remain dynamic');
(async()=>{
  phpServer=spawn('php',['-S','127.0.0.1:'+port,'-t',root,path.join(root,'tests/support/router.php')],{env,stdio:'ignore'});
  for(let i=0;i<60;i++){try{if((await fetch(base+'/')).ok)break;}catch{}
    if(i===59)throw Error('Local PHP preview server unavailable');
    await pause(100);
  }
  browser=await chromium.launch({headless:true,executablePath:process.env.GD_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  const screenshots=process.env.DTP_SCREENSHOT_DIR;
  if(screenshots)fs.mkdirSync(screenshots,{recursive:true});
  for(const [width,height] of [[1440,900],[820,920],[390,844],[320,680]]){
    const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base+'/',{waitUntil:'networkidle'});
    assert.equal(await page.locator('header a[href="dau-to-pro/"], .gdv3-scroll-progress').count(),0);
    assert.equal(await page.locator('.dtp-portal-card a[href="dau-to-pro/"]').count(),1);
    assert.equal(await page.locator('.hero-stage, .gdv3-hero-title').count(),0);
    assert.equal(await page.locator('#apps .app-card:visible').count(),0);
    assert.equal(await page.locator('.catalog-filter').count(),6);
    assert.equal(await page.locator('.catalog-filter[data-category="musik"]').count(),1);
    assert.equal(await page.locator('.catalog-filter[data-category="web"]').evaluate(el=>getComputedStyle(el).borderRadius),'0px');
    if(screenshots && [390,1440].includes(width)) {
      await page.screenshot({path:path.join(screenshots,'kategorien-'+width+'.png'),fullPage:true});
    }
    const overview = page.locator('.catalog-filters');
    for (const tile of await overview.locator('a').all()) {
      const slug = await tile.getAttribute('data-category');
      const count = await page.locator('#apps .app-card[data-category="'+slug+'"]').count();
      assert.equal((await tile.locator('.category-count').textContent()).trim(), count+' Projekte');
    }
    await page.locator('.catalog-filter[data-category="musik"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#catalog-empty').waitFor();
    assert.equal(new URL(page.url()).hash,'#kategorie-musik');
    await page.goBack();
    await overview.waitFor();
    await page.locator('.catalog-filter[data-category="web"]').click();
    await page.locator(".dtp-portal-card").waitFor();
    assert.equal(await page.locator('.dtp-portal-card').isVisible(),true);
    assert.equal(await page.locator('#apps .app-card:visible:not([data-category="web"])').count(),0);
    await page.locator('.catalog-switch[data-category="windows"]').click();
    const convyCover = page.locator('.app-card', {has:page.getByRole('heading', {name:'Convy', exact:true})}).locator('img');
    assert.equal(await convyCover.getAttribute('src'),'assets/convy.png');
    await convyCover.scrollIntoViewIfNeeded();
    await convyCover.evaluate(img=>img.decode());
    await page.locator('.catalog-switch[data-category="web"]').click();
    await page.reload();
    await page.locator('.dtp-portal-card').waitFor();
    await page.locator('.catalog-back').click();
    await overview.waitFor();
    await page.locator('.catalog-all').click();
    await page.locator('.dtp-portal-card').waitFor();
    assert.ok(await page.locator('#apps .app-card:visible').count()>=2);
    const details=await page.evaluate(()=>{
      const grid=document.querySelector('.gdv3-project-grid');
      const featured=document.querySelector('.dtp-portal-card');
      const other=document.querySelector('#apps .app-card:not(.dtp-portal-card)');
      const heading=document.querySelector('.gdv3-section-heading h1');
      return {
        overflow:document.documentElement.scrollWidth-innerWidth,
        gridCols:getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
        gridTemplate:getComputedStyle(grid).gridTemplateColumns,
        gridDisplay:getComputedStyle(grid).display,
        gridWidth:grid.getBoundingClientRect().width,
        cssLoaded:[...document.styleSheets].some(t=>t.href?.includes('home-v3.css')),
        cssLink:document.querySelector('link[href*="home-v3.css"]')?.href,
        featuredWidth:featured.getBoundingClientRect().width,otherWidth:other.getBoundingClientRect().width,
        featuredX:featured.getBoundingClientRect().x,otherX:other.getBoundingClientRect().x,
        headingOverflows:heading.scrollWidth-heading.clientWidth,
        world:!!document.querySelector('.gdv3-world'),
        about:!!document.querySelector('.gdv3-timeline'),
        process:document.querySelectorAll('.gdv3-step').length
      };
    });
    console.log('V3 CSS DIAGNOSTIC '+width+': '+JSON.stringify(details));
    assert.ok(details.overflow<=2,'Horizontal overflow '+width+'px: '+JSON.stringify(details));
    assert.ok(Math.abs(details.featuredWidth-details.otherWidth)<1,'DAU TO PRO uses the standard card width');
    assert.ok(details.headingOverflows<=2,'Hero title clipped at '+width);
    assert.equal(details.world,false);
    if(width>=1101){
      assert.equal(details.gridCols,3,'Three-column project layout on desktop');
      assert.ok(details.otherX>details.featuredX,'Project cards side by side desktop');
    }else if(width>=700&&width<=860){
      assert.equal(details.gridCols,3,'Three project cards per row on wider mobile screens');
    }else if(width<=600){
      assert.equal(details.gridCols,2,'Two project cards per row on narrow mobile');
    }
    if(width<=860){
      const visibleCards=page.locator('#apps .app-card:visible');
      const heights=await visibleCards.evaluateAll(cards=>cards.map(card=>card.getBoundingClientRect().height));
      assert.ok(Math.max(...heights)-Math.min(...heights)<1,'Mobile app cards have equal heights');
      const description=visibleCards.filter({has:page.getByRole('heading',{name:'Test-App',exact:true})}).locator('.card-body > p');
      assert.ok(await description.evaluate(p=>p.scrollHeight<=p.clientHeight+1),'Long descriptions remain readable');

      const cards=await page.locator('#apps .app-card:visible').evaluateAll(nodes=>nodes.map(card=>{
        const image=card.querySelector('.icon-wrap').getBoundingClientRect();
        const body=card.querySelector('.card-body').getBoundingClientRect();
        const title=card.querySelector('h3').getBoundingClientRect();
        const icon=card.querySelector('.project-type-icon').getBoundingClientRect();
        const bounds=card.getBoundingClientRect();
        return {gap:title.top-image.bottom, inside:title.right<=body.right+1 && icon.right<=bounds.right && icon.bottom<=bounds.bottom};
      }));
      assert.ok(cards.every(card=>card.gap>=4 && card.inside),'Mobile card text stays below the image and inside the card');
      if(screenshots && width===390)await page.locator('.gdv3-project-grid').screenshot({path:path.join(screenshots,'project-cards-390.png')});
    }
    const landscape=await page.locator('#apps .project-preview-wide').evaluateAll(previews=>previews.map(preview=>{
      const rect=preview.getBoundingClientRect();
      return rect.width/rect.height;
    }));
    assert.equal(landscape.length,8,'The three standalone Lab previews move inside DEV Suite');
    assert.ok(landscape.every(ratio=>Math.abs(ratio-16/9)<.035),'All landscape preview frames are 16:9');
    assert.equal(await page.locator('#apps .sharplab-portal-card, #apps .pythonlab-portal-card, #apps .jslab-portal-card').count(),0,'Labs are bundled under DEV Suite');
    const suite=page.locator('#apps .labsuite-portal-card');
    assert.equal(await suite.count(),1,'One DEV Suite portal');
    assert.equal(await suite.getAttribute('data-category'),'windows');
    assert.equal(await suite.locator('a.html-card-link').getAttribute('href'),'/labsuite/');
    assert.equal(await suite.locator('.project-preview-wide > .html-preview-image').getAttribute('src'),'assets/labsuite-kachel.webp?v=20261206-netlab');
    assert.equal(await suite.locator('h3').innerText(),'DEV Suite');
    const portal=await browser.newPage();
    for(const width of [1440,390]){
      await portal.setViewportSize({width,height:900});
      await portal.goto(base+'/labsuite/',{waitUntil:'networkidle'});
      assert.equal(await portal.locator('.ls-module-card').count(),5,'Portal contains five individual Labs');
      assert.ok(await portal.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Portal fits desktop and mobile');
      for(const [detail,repo] of [['jslab','JSLab'],['pythonlab','PythonLab'],['sharplab','SharpLab'],['sqllab','SQLLab'],['netlab','NetLab']]){
        const card=portal.locator('.ls-module-card').filter({has:portal.locator(`.ls-module-art[href="../${detail}/"]`)});
        assert.equal(await card.count(),1);
        assert.equal(await card.locator('.primary-action').getAttribute('href'),`https://github.com/willigering/${repo}/releases/latest/download/${repo}-Setup.exe`);
        assert.equal(await card.locator('.portable-action').getAttribute('href'),`../${detail}/`);
      }
    }
    await portal.close();
    const desk=page.locator('#apps .desk-control-portal-card');
    assert.equal(await desk.count(),1,'One Desk Control portal');
    assert.equal(await desk.getAttribute('data-category'),'windows');
    assert.equal(await desk.locator('a.html-card-link').getAttribute('href'),'/deskcontrol/');
    assert.equal(await desk.locator('.project-preview-wide > .html-preview-image').getAttribute('src'),'assets/desk-control-preview.webp');
    const perlenwahnFit=await page.locator('a.html-card-link[href="/perlenwahn/"] + .project-preview-wide > .html-preview-image')
      .evaluate(image=>getComputedStyle(image).objectFit);
    assert.equal(perlenwahnFit,'contain','Perlenwahn preview must keep its entire headline, cat and CTA visible');
    const perlenCard=page.locator('#apps .perlenwahn-project-card');
    assert.equal(await perlenCard.count(),1,'Perlenwahn must have exactly one dedicated preview card');
    const perlenCover=await perlenCard.evaluate(card=>{
      const frame=card.querySelector('.project-preview-wide');
      const main=frame.querySelector('.html-preview-image');
      return {
        frameRatio:frame.clientWidth/frame.clientHeight,
        inset:main.getBoundingClientRect().left-frame.getBoundingClientRect().left,
        frameBackground:getComputedStyle(frame).backgroundImage
      };
    });
    assert.ok(Math.abs(perlenCover.frameRatio-16/9)<.035,'Perlenwahn image frame stays at 16:9');
    assert.ok(perlenCover.inset>0,'Perlenwahn remains inset in the browser frame');
    assert.match(perlenCover.frameBackground,/32, 52, 61/,'Website frame uses the dark catalog palette');
    assert.equal(await page.locator('[data-project-type="android"] .icon-wrap').first().evaluate(node=>getComputedStyle(node,'::before').content),'none','Android uses the original icon presentation');
    const emblemColors=await page.locator('[data-project-type] .project-type-icon').evaluateAll(nodes=>[...new Set(nodes.map(node=>getComputedStyle(node).color))]);
    assert.equal(emblemColors.length,4,'The four project types use distinct emblem colors');
    await page.locator('.catalog-switch[data-category="spiele"]').click();
    await page.locator('.catalog-switch[data-category="spiele"][aria-current]').waitFor();
    assert.equal(await page.locator('#apps .app-card[data-category="spiele"]:visible a[href="/speed/"]').count(),1);
    assert.equal(await page.locator('#apps .app-card[data-category="spiele"]:visible a[href="/zombies/"]').count(),1,'Zombie game must have exactly one playable card');
    assert.equal(await page.locator('a.html-card-link[href="/zombies/"] + .project-preview-wide > .html-preview-image').getAttribute('src'),'zombies/menu_bg.webp','Zombie preview must use the actual game artwork');
    assert.equal(await page.locator('#apps .app-card[data-category="spiele"]:visible a[href="/contra/"]').count(),1,'IRON COBRA must have exactly one playable card');
    assert.equal(await page.locator('a.html-card-link[href="/contra/"] + .project-preview-wide > .html-preview-image').getAttribute('src'),'contra/kachel.webp','IRON COBRA preview must use its tile artwork');
    assert.equal(await page.locator('#apps .app-card[data-category="spiele"]:visible a[href="/lastflight/"]').count(),1,'Last Flight appears once under games');
    assert.equal(await page.locator('a.html-card-link[href="/lastflight/"] + .project-preview-wide > .html-preview-image').getAttribute('src'),'lastflight/kachel.webp','Last Flight uses its approved cover');
    await page.locator('.catalog-switch[data-category="apps"]').click();
    await page.locator('.catalog-switch[data-category="apps"][aria-current]').waitFor();
    assert.equal(await page.locator('.dtp-portal-card').isVisible(),false,'Category filter should still work');
    await page.locator('.catalog-switch[data-category="alle"]').click();
    await page.locator('.dtp-portal-card').waitFor();
    assert.equal(await page.locator('.dtp-portal-card').isVisible(),true,'All filter restores featured project');

    if(screenshots)await page.screenshot({path:path.join(screenshots,'homepage-v3-'+width+'.png'),fullPage:true});
    if(width<=800){
      await page.locator('.mobile-menu-btn').click();
      assert.equal(await page.locator('.mobile-menu-btn').getAttribute('aria-expanded'),'true');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.mobile-menu-btn').getAttribute('aria-expanded'),'false');
    }
    await page.goto(base+'/deskrecall/');
    assert.equal(new URL(page.url()).pathname,'/deskcontrol/','Existing DeskRecall URLs redirect');
    assert.equal(await page.locator('h1').textContent(),'Desk Control');
    assert.equal(await page.locator('#download').getAttribute('href'),
      'https://github.com/willigering/DeskRecall/releases/download/v2.0.0/DeskControl-2.0.0-portable-win-x64.zip');
    const logo=page.getByRole('link',{name:'Desk-Control-Logo vergrößern'});
    await logo.click();
    const preview=page.getByRole('dialog',{name:'Desk Control · Logo'});
    assert.ok(await preview.isVisible(),'Logo preview opens');
    assert.equal(await preview.locator('img').evaluate(img=>img.complete && img.naturalWidth),1280);
    await preview.getByRole('button',{name:'Vorschau schließen'}).click();
    assert.equal(await preview.isVisible(),false,'Logo preview closes');
    await page.waitForFunction(()=>!document.documentElement.classList.contains('sl-preview-open'));
    const productWidth=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.ok(productWidth[0]<=productWidth[1],`Product page fits its viewport (${productWidth.join('/')})`);
    if(screenshots && [390,1440].includes(width))await page.screenshot({path:path.join(screenshots,'desk-control-'+width+'.png'),fullPage:true});
    assert.deepEqual(errors,[],'JS errors at '+width+': '+errors.join(' / '));
    await context.close();
  }
  console.log('Gering Digital homepage V3: category-first layout, responsive grid and all filters verified.');
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;}).finally(async()=>{
  if(browser)await browser.close();
  if(phpServer)phpServer.kill();
  fs.rmSync(scratch,{recursive:true,force:true});
});
