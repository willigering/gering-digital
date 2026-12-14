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
        GDAI_CHAT_CONFIG:'', GDAI_CHAT_CONFIG_FILE:join(dir,'missing-mcp-config'),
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
        const discovery = await fetch(url+'mcp.php?metadata=resource');
        assert.equal(discovery.status,200,'MCP metadata is public before OAuth setup');
        const resource = await discovery.json();
        const oauthDiscovery = await fetch(url+'chat-oauth.php?endpoint=metadata');
        assert.equal(oauthDiscovery.status,200,'OAuth metadata is public before client setup');
        assert.deepEqual(resource.authorization_servers,[(await oauthDiscovery.json()).issuer]);
        const challenge = await fetch(url+'mcp.php',{method:'POST'});
        assert.equal(challenge.status,401,'Unlinked MCP requests cannot invoke tools');
        assert.match(challenge.headers.get('www-authenticate'),/resource_metadata=/);
        assert.equal((await fetch(url+'chat-oauth.php?endpoint=token',{method:'POST'})).status,503,
            'OAuth cannot issue tokens before private client setup');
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
        const unauthenticatedSetup = await fetch(url+'chat-setup.php',{redirect:'manual'});
        assert.equal(unauthenticatedSetup.status,303,'chat setup requires studio login');
        const setup = await context.newPage();
        const redirect = 'https://chatgpt.com/connector/oauth/studio-fixture';
        await setup.goto(url+'chat-setup.php?redirect_uri='+encodeURIComponent(redirect));
        assert.equal(await setup.getByLabel('ChatGPT-Weiterleitungs-URL').inputValue(),redirect);
        await setup.getByLabel('Studio-Passwort').fill(testPassword);
        await setup.getByRole('button',{name:'OAuth-Zugangsdaten erstellen'}).click();
        const clientId = await setup.getByLabel('Client-ID').inputValue();
        const secret = await setup.getByLabel('Client-Secret').inputValue();
        assert.match(clientId,/^gdai-[a-f0-9]{24}$/);
        assert.match(secret,/^[a-f0-9]{64}$/);
        const token = await fetch(url+'chat-oauth.php?endpoint=token',{method:'POST',
            body:new URLSearchParams({client_id:clientId,client_secret:secret,grant_type:'authorization_code',
                redirect_uri:redirect,code:'invalid',code_verifier:'invalid'})});
        assert.equal(token.status,400);
        assert.equal((await token.json()).error,'invalid_grant','trusted client still requires a valid code');
        await setup.goto(url+'chat-setup.php');
        assert.equal(await setup.getByLabel('Client-Secret').count(),0,'client secret is only shown at creation');
        await setup.close();
        await page.getByRole('button',{name:'Im KIE-Modellkatalog suchen'}).click();
        const catalog = page.locator('#model-catalog');
        await catalog.getByLabel('Modell suchen').fill('kling 3.0');
        const clip = catalog.getByRole('button',{name:'Kling 3.0 – Beispielvideo abspielen',exact:true});
        await clip.waitFor();
        assert.equal(await clip.locator('img').getAttribute('src'),'model-previews/kling.webp');
        await page.route('**/model-previews/kling.mp4',route => route.abort());
        await clip.click();
        await catalog.getByText('Video gerade nicht verfügbar.').waitFor();
        await page.getByLabel('Modell suchen').fill('Seedance 2.5 Flash');
        await page.getByRole('button',{name:'Auswählen',exact:true}).click();
        assert.equal(await page.locator('#model').inputValue(),'bytedance/seedance-2-5-flash');
        await page.locator('#model').selectOption('bytedance/seedance-2-fast');
        await page.getByRole('button',{name:'Audio',exact:true}).click();
        await page.locator('#model').selectOption('elevenlabs/text-to-speech-multilingual-v2');
        const voices = page.locator('#fields select').first();
        assert.equal(await voices.locator('option').count(),20);
        assert.equal(await voices.locator('option').first().getAttribute('value'),'pNInz6obpgDQGcFmaJgB');
        assert.match(await voices.locator('option').first().textContent(),/^Adam/);
        await voices.selectOption('nPczCjzI2devNBz1zQrb');
        assert.match(await voices.locator('option:checked').textContent(),/^Brian/);
        assert(await page.getByRole('button',{name:'Hörprobe'}).isEnabled());
        await page.locator('.advanced-settings > summary').click();
        await page.locator('.advanced-fields .parameter-title').filter({hasText:'Stimmstabilität'}).waitFor();
        for (const id of ['elevenlabs/text-to-speech-v4','elevenlabs/text-to-speech-v4-turbo']) {
            await page.locator('#model').selectOption(id);
            assert.equal(await voices.locator('option').count(),20);
            await page.getByRole('button',{name:'Stimmen entdecken',exact:true}).click();
            const picker = page.locator('#voice-picker');
            assert.equal(await picker.locator('.voice-row').count(),20);
            await picker.getByLabel('Stimme suchen').fill('beruhigend');
            assert.equal(await picker.locator('.voice-row').count(),1);
            await picker.getByRole('button',{name:'Auswählen',exact:true}).click();
            assert.equal(await voices.inputValue(),'nPczCjzI2devNBz1zQrb');
        }
        await page.getByRole('button',{name:'Video',exact:true}).first().click();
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
        await page.locator('.file-open').filter({hasText:'Nebel.png'}).dragTo(page.getByRole('button',{name:'Nachtaufnahmen',exact:true}));
        await page.getByText('Datei nach „Nachtaufnahmen“ verschoben.').waitFor();
        assert.equal(await page.locator('.file-open').filter({hasText:'Nebel.png'}).count(),0);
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
        await page.getByRole('button',{name:'Spielgrafiken',exact:true}).click();
        await page.getByRole('button',{name:'Stadt.png groß ansehen',exact:true}).click();
        const viewer = page.locator('#media-viewer');
        await viewer.locator('img[alt="Stadt.png"]').waitFor();
        const nextFile = viewer.getByRole('button',{name:'Nächste Datei'});
        const direction = await nextFile.isEnabled() ? 'ArrowRight' : 'ArrowLeft';
        await page.keyboard.press(direction);
        await viewer.locator('img[alt="Ruhe.png"]').waitFor();
        await page.keyboard.press('Escape');
        await viewer.waitFor({state:'hidden'});
        await page.getByRole('button',{name:'Alle auswählen',exact:true}).click();
        assert.equal(await page.locator('#selection-count').textContent(),'2 ausgewählt');
        assert.equal(await page.locator('.file-card.marked').count(),2);
        await page.locator('#file-detail .file-prompt').getByText('Eine Halle bei Nacht',{exact:true}).waitFor();
        assert(await page.getByRole('button',{name:'Prompt kopieren'}).isEnabled());
        const ids = [2,3];
        const noTokenArchive = await context.request.post(url+'archive.php',{form:{ids:JSON.stringify(ids)}});
        assert.equal(noTokenArchive.status(),403);
        const archive = await context.request.post(url+'archive.php',{form:{token:csrf,ids:JSON.stringify(ids)}});
        assert.equal(archive.status(),200);
        assert.equal(archive.headers()['content-type'],'application/zip');
        const zip = await archive.body();
        // Inspect the uncompressed ZIP's local headers and metadata without external tools.
        const entries = new Map();
        for (let offset=0; offset+30<=zip.length && zip.readUInt32LE(offset)===0x04034b50;) {
            const length = zip.readUInt32LE(offset+18);
            const nameLength = zip.readUInt16LE(offset+26);
            const extraLength = zip.readUInt16LE(offset+28);
            const start = offset+30+nameLength+extraLength;
            entries.set(zip.subarray(offset+30,offset+30+nameLength).toString('utf8'),zip.subarray(start,start+length));
            offset = start+length;
        }
        assert.equal(entries.size,4);
        assert.equal(JSON.parse(entries.get('details/2.json').toString()).prompt,'Eine Halle bei Nacht');
        assert.equal(JSON.parse(entries.get('details/3.json').toString()).model,'nano-banana-2');
        assert(entries.has('medien/2-Stadt.png'));
        const invalid = await context.request.post(url+'api.php?action=delete-many',{
            headers:{'X-GDAI-CSRF':csrf},data:{ids:[2,999999]}
        });
        assert.equal(invalid.status(),404);
        assert.equal((await context.request.get(url+'media.php?id=2')).status(),200,'failed batch must not partially delete');
        await page.getByRole('button',{name:'Löschen',exact:true}).click();
        await page.locator('#dialog').getByRole('button',{name:'Löschen',exact:true}).click();
        await page.getByText('2 Dateien gelöscht.',{exact:true}).waitFor();
        assert.equal((await context.request.get(url+'media.php?id=2')).status(),404);
        assert.equal((await context.request.get(url+'media.php?id=3')).status(),404);
        await page.getByRole('button',{name:'Bild',exact:true}).first().click();
        await page.locator('#history-clear').click();
        await page.locator('#dialog').getByRole('button',{name:'Verlauf leeren',exact:true}).click();
        await page.getByText('Verlauf geleert.',{exact:true}).waitFor();
        assert.equal(await page.locator('#jobs .job').count(),0);
        const afterClear = await (await context.request.get(url+'api.php')).json();
        assert.equal(afterClear.files.find(file=>file.id===1).prompt,'Eine Halle bei Nacht');
        assert.equal(afterClear.files.find(file=>file.id===1).model,'nano-banana-2');
        const usageAfterClear = await (await context.request.get(url+'api.php?action=usage&days=7')).json();
        assert.equal(usageAfterClear.total.jobs,2,'history clearing must retain usage');
        await page.getByRole('button',{name:'Projekte',exact:true}).click();
        await page.getByRole('button',{name:'Nachtaufnahmen',exact:true}).click();
        await page.locator('#file-detail .file-prompt').getByText('Eine Halle bei Nacht',{exact:true}).waitFor();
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
