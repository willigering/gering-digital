const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const {join,resolve} = require('node:path');
const {spawn,execFileSync} = require('node:child_process');
const net = require('node:net');
const {chromium} = require('playwright');

async function port() {
    return await new Promise(resolve => {
        const server = net.createServer();
        server.listen(0,'127.0.0.1',() => {
            const port = server.address().port;
            server.close(() => resolve(port));
        });
    });
}

async function main() {
    const dir = await fs.mkdtemp(join(os.tmpdir(),'gdai-'));
    const php = process.env.PHP_BIN || 'php';
    const testPassword = 'local-studio-test-password!';
    const env = {...process.env,GDAI_DATA_DIR:dir,KIE_API_KEY:'',GDAI_KEY_FILE:join(dir,'key'),
        GDAI_PASSWORD_HASH:execFileSync(php,['-r','echo password_hash($argv[1], PASSWORD_DEFAULT);',testPassword],{encoding:'utf8'})};
    const root = resolve(__dirname,'..');
    const address = '127.0.0.1:'+await port();
    const url = 'http://'+address+'/gdai/';
    let server, browser;
    let phpLog = '';
    try {
        execFileSync(php,['tests/gdai_fixture.php'],{cwd:root,env,stdio:'inherit'});
        server = spawn(php,['-d','session.save_path='+dir,'-S',address],{cwd:root,env,stdio:['ignore','ignore','pipe']});
        server.stderr.on('data',buffer => { phpLog += buffer.toString(); });
        for (let attempt=0; attempt<80; attempt++) {
            try { if ((await fetch(url)).ok) break; }
            catch { /* Wait for the local server. */ }
            await new Promise(resolve => setTimeout(resolve,100));
        }
        assert.equal((await fetch(url+'api.php')).status,401,'private API without login');
        assert.equal((await fetch(url+'media.php?id=1')).status,401,'private media without login');
        assert.equal((await fetch(url+'callback.php?job=1&token='+('a'.repeat(64)),{method:'POST'})).status,404,'callback requires valid token');
        browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
        const context = await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
        const page = await context.newPage();
        const jsErrors = [];
        page.on('pageerror',error => jsErrors.push(error.message));
        await page.goto(url);
        await page.getByLabel('Studio-Passwort').fill('wrong');
        await page.getByRole('button',{name:'Studio öffnen'}).click();
        await page.getByText('Das Passwort stimmt nicht.').waitFor();
        await page.getByLabel('Studio-Passwort').fill(testPassword);
        await page.getByRole('button',{name:'Studio öffnen'}).click();
        await page.getByRole('heading',{name:'Text / Bild zu Video'}).waitFor();
        await page.locator('.brand img[src="gd-logo.webp"]').waitFor();
        await page.getByRole('button',{name:'Im KIE-Modellkatalog suchen'}).click();
        await page.getByLabel('Modell suchen').fill('Seedance 2.5 Flash');
        await page.getByRole('button',{name:'Auswählen',exact:true}).click();
        assert.equal(await page.locator('#model').inputValue(),'bytedance/seedance-2-5-flash');
        await page.locator('#model').selectOption('bytedance/seedance-2-fast');
        await page.getByRole('button',{name:'Verbrauch',exact:true}).click();
        await page.getByRole('img',{name:'Gemeldete und geschätzte Credits pro Tag'}).waitFor();
        assert.match(await page.locator('#usage-totals dd').first().textContent(), /^8 Credits/);
        await page.locator('#usage-category').selectOption('video');
        await page.locator('#usage-totals dd').nth(1).filter({hasText:'≈ 58,5 Credits'}).waitFor();
        assert(await page.locator('#usage-models').getByText('Seedance 2.0 Fast',{exact:true}).isVisible());
        await page.getByRole('button',{name:'Video',exact:true}).click();
        const csrf = await page.locator('meta[name=gdai-csrf]').getAttribute('content');
        const protectedRequest = await context.request.post(url+'api.php?action=project',{data:{name:'Unauthorized'}});
        assert.equal(protectedRequest.status(),403,'missing CSRF token');
        await page.locator('#target').selectOption({label:'Nachtaufnahmen'});
        await page.getByRole('button',{name:'Bild',exact:true}).click();
        assert.equal(await page.locator('#target').inputValue(),'1','active project survives media tab changes');
        await page.getByLabel('Referenzbilder').setInputFiles(join(root,'gdai','icon-192.png'));
        await page.locator('#stage img[alt="icon-192.png"]').waitFor();
        assert.equal(await page.getByRole('button',{name:'Generieren',exact:true}).isEnabled(),false,'generation disabled without key');
        await page.getByRole('button',{name:'Projekte',exact:true}).click();
        await page.getByRole('button',{name:'Ohne Projekt',exact:true}).click();
        await page.getByRole('button',{name:'Nebel.png'}).dragTo(page.getByRole('button',{name:'Nachtaufnahmen',exact:true}));
        await page.getByText('Datei nach „Nachtaufnahmen“ verschoben.').waitFor();
        assert.equal(await page.getByRole('button',{name:'Nebel.png'}).count(),0);
        await page.getByLabel('Stadt.png auswählen').check();
        await page.getByLabel('Ruhe.png auswählen').check();
        await page.getByRole('button',{name:'Verschieben nach …',exact:true}).click();
        await page.getByLabel('Zielordner').selectOption({label:'Spielgrafiken'});
        await page.getByRole('button',{name:'Verschieben',exact:true}).click();
        await page.getByText('2 Dateien nach „Spielgrafiken“ verschoben.').waitFor();
        await page.getByRole('button',{name:'Nachtaufnahmen',exact:true}).click();
        const [download] = await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Herunterladen'}).click()]);
        assert.equal(download.suggestedFilename(),'Nebel.png');
        const media = await context.request.get(url+'media.php?id=1',{headers:{Range:'bytes=0-7'}});
        assert.equal(media.status(),206);
        assert.equal((await media.body()).length,8);
        await page.getByRole('button',{name:'+ Neues Projekt',exact:true}).click();
        await page.getByLabel('Projektname').fill('Neue Ideen');
        await page.getByRole('button',{name:'Speichern',exact:true}).click();
        await page.getByRole('heading',{name:'Neue Ideen',exact:true}).waitFor();
        await page.getByRole('button',{name:'Zum Generieren aktivieren'}).click();
        await page.getByRole('button',{name:'Video',exact:true}).first().click();
        assert.equal(await page.locator('#target option:checked').innerText(),'Neue Ideen');
        const missingKey = await context.request.post(url+'api.php?action=generate',{
            headers:{'X-GDAI-CSRF':csrf},
            multipart:{request:JSON.stringify({model:'nano-banana-2',prompt:'Test',request:'fixture-missing-key-001'})},
        });
        assert.equal(missingKey.status(),503);
        await page.reload();
        await page.getByRole('heading',{name:'Text / Bild zu Video'}).waitFor();
        assert.equal(await page.locator('#target option:checked').innerText(),'Neue Ideen');
        await page.evaluate(() => navigator.serviceWorker.ready);
        const cacheUrls = await page.evaluate(async () => (await (await caches.open('gdai-shell-v2')).keys()).map(r=>r.url));
        assert(cacheUrls.length>0 && cacheUrls.every(path => !path.includes('.php')));
        await page.setViewportSize({width:568,height:820});
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'no horizontal overflow at small desktop width');
        if (process.env.GDAI_SCREENSHOT) {
            await page.setViewportSize({width:1440,height:900});
            await page.screenshot({path:process.env.GDAI_SCREENSHOT});
        }
        await page.locator('.settings > summary').click();
        await page.getByRole('button',{name:'Abmelden'}).click();
        await page.getByLabel('Studio-Passwort').waitFor();
        assert.equal((await context.request.get(url+'api.php')).status(),401);
        assert.deepEqual(jsErrors,[]);
        console.log('GD AI Studio: login, CSRF, private media, project activation, drag/drop, batch move, download, PWA shell, responsive layout and logout passed.');
    } catch (error) {
        console.error(phpLog.slice(-4000));
        throw error;
    } finally {
        if (browser) await browser.close();
        if (server) server.kill();
        await fs.rm(dir,{force:true,recursive:true});
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
