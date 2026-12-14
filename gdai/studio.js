import { modelExamples, providerIcon } from './model-previews/examples.js';
import { paintUsage } from './usage.js';
import { fieldPresentation, choiceLabel, voiceInfo } from './model-help.js?v=1';

const byId = id => document.getElementById(id);
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const labels = {image:'Bild',video:'Video',audio:'Audio',music:'Musik',projects:'Projekte',usage:'Verbrauch'};
const statuses = {submitting:'Wird gesendet',queued:'Wartend',running:'Wird verarbeitet',archiving:'Wird gespeichert',
    done:'Fertig',failed:'Fehlgeschlagen',unknown:'Bestätigung fehlt'};
const inProgress = new Set(['submitting','queued','running','archiving']);
const state = {
    models:{},catalog:[],projects:[],jobs:[],files:[],configured:false,credit:null,category:'video',folder:'all',filter:'all',
    target:localStorage.getItem('gdai-target') || '',preview:null,file:null,selected:new Set(),drafts:{},busy:false,
};
const csrf = one('[name="gdai-csrf"]').content;
let requested = 0;
let messageTimer;
let dragIds = [];
let lastSelected = null;
let lastCreditCheck = 0;
let usageRequest = 0;
const studioChanges = typeof BroadcastChannel === 'function' ? new BroadcastChannel('gdai-changes') : null;

const generatorOpen = () => Object.hasOwn({image:1,video:1,audio:1,music:1}, state.category);
async function loadUsage() {
    const sequence = ++usageRequest;
    const label = byId('usage-state');
    const result = byId('usage-result');
    label.textContent = 'Verbrauch wird geladen …';
    label.hidden = false;
    try {
        const params = new URLSearchParams({action:'usage',days:byId('usage-days').value,category:byId('usage-category').value});
        const data = await api('usage',undefined,params);
        if (sequence !== usageRequest) return;
        paintUsage(data);
        result.hidden = false;
        label.hidden = true;
    } catch (error) {
        if (sequence !== usageRequest) return;
        label.textContent = error.message;
        result.hidden = true;
    }
}

function node(tag, props = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key,value] of Object.entries(props)) {
        if (key in element) element[key] = value;
        else element.setAttribute(key, value);
    }
    element.append(...children);
    return element;
}

function notify(message, error = false) {
    const banner = byId('message');
    banner.textContent = message;
    banner.classList.toggle('error', error);
    banner.hidden = false;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => { banner.hidden = true; }, error ? 10000 : 4500);
}

async function api(action = 'snapshot', body, params = new URLSearchParams({action})) {
    const init = {cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}};
    if (body !== undefined) {
        init.method = 'POST';
        init.headers['X-GDAI-CSRF'] = csrf;
        if (body instanceof FormData) {
            init.body = body;
        } else {
            init.headers['Content-Type'] = 'application/json';
            init.body = JSON.stringify(body);
        }
    }
    const response = await fetch('api.php?'+params, init);
    if (response.status === 401) {
        location.reload();
        throw new Error('Bitte melde dich erneut an.');
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Der Server konnte die Anfrage nicht abschließen.');
    return result;
}

const safe = async task => {
    try { return await task(); }
    catch (error) { notify(error.message, true); }
};

function setTarget(id) {
    state.target = String(id ?? '');
    localStorage.setItem('gdai-target', state.target);
    byId('target').value = state.target;
    renderFolders();
}

function projectOptions(select, selected = '', allowNew = false) {
    select.replaceChildren(node('option',{value:''},'Ohne Projekt'),
        ...state.projects.map(p => node('option',{value:String(p.id)},p.name)));
    if (allowNew) select.append(node('option',{value:'new'},'+ Neues Projekt'));
    select.value = String(selected ?? '');
}

function modelChoices() {
    return Object.entries(state.models).filter(([,model]) => model.category === state.category);
}

function fillModelSelect() {
    const families = new Map();
    for (const [id,model] of modelChoices()) {
        const family = model.family || 'KIE AI';
        if (!families.has(family)) families.set(family, node('optgroup',{label:family}));
        families.get(family).append(node('option',{value:id},model.name));
    }
    byId('model').replaceChildren(...families.values());
    byId('model').value = draft().model ?? '';
}

function chooseModel(id) {
    const model = state.models[id];
    if (!model) return;
    if (model.category !== state.category) setTab(model.category);
    const d = draft();
    if (d.model !== id) {
        clearRefs(d);
        d.model = id;
        d.options = {};
        state.preview = null;
    }
    byId('model').value = id;
    renderModel();
    renderStage(true);
}

function catalogProvider(family) {
    const name = family || 'KIE AI';
    const initials = name.split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase();
    const fallback = node('span',{'aria-hidden':'true'},initials);
    const icon = providerIcon(name);
    const mark = node('span',{className:'catalog-provider-icon','aria-hidden':'true'},fallback);
    if (icon) {
        const image = node('img',{src:icon,alt:'',width:16,height:16});
        image.onerror = () => mark.replaceChildren(fallback);
        mark.replaceChildren(image);
    }
    return node('span',{className:'catalog-provider'},mark,name);
}

function catalogSample(entry, sample) {
    const poster = 'model-previews/'+sample.poster+'.webp';
    const frame = node('div',{className:'catalog-media'});
    const image = node('img',{src:poster,loading:'lazy',alt:sample.cover?'Modellmotiv':'Modellbeispiel'});
    const source = node('a',{href:sample.source,target:'_blank',rel:'noopener'},
        (sample.cover?'Modellseite':'Beispiel von '+sample.credit)+' ↗');
    if (!sample.video) {
        frame.append(node('a',{className:'catalog-image',href:poster,target:'_blank',rel:'noopener',
            'aria-label':entry.name+' – Bild groß ansehen'},image));
    } else {
        const play = node('button',{className:'catalog-play',type:'button',
            'aria-label':entry.name+' – Beispielvideo abspielen'},image,node('span',{},'▶ Beispiel ansehen'));
        play.onclick = () => {
            const video = node('video',{src:sample.video,poster,controls:true,playsInline:true,muted:true,
                'aria-label':entry.name+' – Beispielvideo'});
            const fallback = () => {
                if (!video.isConnected) return;
                frame.replaceChildren(play,node('span',{className:'catalog-media-error',role:'status'},'Video gerade nicht verfügbar.'));
                play.focus();
            };
            video.onerror = fallback;
            frame.replaceChildren(video);
            video.focus();
            void video.play().catch(fallback);
        };
        frame.append(play);
    }
    return [frame,source];
}

let catalogPage = 0;
const pageSize = 18;

function showCatalogResults() {
    const search = byId('catalog-search').value.trim().toLocaleLowerCase('de');
    const category = byId('catalog-category').value;
    const listed = new Set(state.catalog.filter(entry => entry.id).map(entry => entry.id));
    const entries = [...state.catalog, ...Object.entries(state.models)
        .filter(([id]) => !listed.has(id)).map(([id,model]) => ({id,...model}))];
    const matching = entries.filter(entry => (!category || entry.category === category)
        && (!search || [entry.name,entry.family,entry.id].join(' ').toLocaleLowerCase('de').includes(search)));
    const ready = matching.filter(entry => entry.id && state.models[entry.id]).length;
    const pages = Math.ceil(matching.length/pageSize);
    catalogPage = Math.max(0,Math.min(pages-1,catalogPage));
    byId('catalog-summary').textContent = matching.length+' Einträge · '+ready+' im Studio auswählbar'
        +(pages>1 ? ' · Seite '+(catalogPage+1)+' von '+pages : '');
    byId('catalog-prev').disabled = catalogPage === 0;
    byId('catalog-next').disabled = catalogPage+1 >= pages;
    byId('catalog-pages').hidden = pages <= 1;
    const dialog = byId('model-catalog');
    const rows = matching
        .sort((first,second) => Number(Object.hasOwn(modelExamples,second.id))-Number(Object.hasOwn(modelExamples,first.id)))
        .slice(catalogPage*pageSize,(catalogPage+1)*pageSize).map(entry => {
            const model = state.models[entry.id];
            const examples = state.files.filter(file => file.model === entry.id && visualFile(file));
            const sample = Object.hasOwn(modelExamples,entry.id) ? modelExamples[entry.id] : null;
            const description = node('div',{className:'catalog-description'},catalogProvider(entry.family),
                node('strong',{},entry.name),node('small',{},[labels[entry.category],model?.task].filter(Boolean).join(' · ')));
            const links = node('div',{className:'catalog-links'},
                node('a',{href:entry.url,target:'_blank',rel:'noopener'}, 'API-Doku ↗'));
            const card = node('article',{className:'catalog-card'},description);
            if (sample) {
                const [frame,source] = catalogSample(entry,sample);
                card.append(frame);
                links.prepend(source);
            }
            const actions = node('div',{className:'catalog-actions'});
            if (model) {
                const use = node('button',{type:'button',className:'primary'},'Auswählen');
                use.onclick = () => { dialog.close(); chooseModel(entry.id); };
                actions.append(use);
            } else {
                actions.append(node('span',{className:'muted'},'Nur API-Doku'));
            }
            if (examples.length) {
                const preview = node('button',{type:'button'},'Eigene Beispiele');
                preview.onclick = () => {
                    card.querySelector('video')?.pause();
                    openMediaViewer(examples,examples[0]);
                };
                actions.append(preview);
            }
            card.append(actions,links);
            return card;
        });
    byId('catalog-results').replaceChildren(...(rows.length ? rows : [node('p',{className:'muted'},'Keine passenden Modelle.')]));
    byId('catalog-results').scrollTop = 0;
}

function draft() {
    if (!state.drafts[state.category]?.model) {
        state.drafts[state.category] = {model:modelChoices()[0]?.[0],prompt:'',options:{},refs:{}};
    }
    return state.drafts[state.category];
}

function setTab(tab) {
    state.category = tab;
    const projectPage = tab === 'projects';
    byId('generator').hidden = !generatorOpen();
    byId('usage-page').hidden = tab !== 'usage';
    byId('projects-page').hidden = !projectPage;
    byId('compact').hidden = true;
    all('.tabs button').forEach(button => {
        if (button.dataset.tab === tab) button.setAttribute('aria-current','page');
        else button.removeAttribute('aria-current');
    });
    if (projectPage) {
        renderProjects();
    } else if (tab === 'usage') {
        void loadUsage();
    } else {
        fillModelSelect();
        byId('prompt').value = draft().prompt;
        renderModel();
        renderJobs();
        renderStage(true);
    }
}

function selectedModel() {
    return state.models[draft().model];
}

function openVoicePicker(voices, select, playSelected = false) {
    const dialog = byId('voice-picker');
    const audio = byId('voice-audio');
    const search = byId('voice-search');
    const status = byId('voice-status');
    let active = null;
    const stop = () => {
        if (active) active.textContent = '▶ Hörprobe';
        active = null;
        audio.removeAttribute('src');
        audio.load();
        status.textContent = '';
    };
    const render = () => {
        stop();
        const query = search.value.trim().toLocaleLowerCase('de');
        const entries = voices.filter(([id,name]) =>
            [name,voiceInfo(id)?.description].join(' ').toLocaleLowerCase('de').includes(query));
        const rows = entries.map(([id,label]) => {
            const voice = voiceInfo(id);
            const name = voice?.name || label;
            const description = node('span',{className:'catalog-description'},
                node('strong',{},name),node('small',{},voice?.description || ''));
            const listen = node('button',{type:'button',disabled:!voice},'▶ Hörprobe');
            listen.onclick = async () => {
                const wasPlaying = active === listen;
                stop();
                if (wasPlaying) return;
                active = listen;
                audio.src = voice.preview;
                listen.textContent = '■ Stopp';
                status.textContent = 'Hörprobe: '+name;
                try {
                    await audio.play();
                } catch (error) {
                    if (active !== listen || error.name === 'AbortError') return;
                    stop();
                    status.textContent = 'Die Hörprobe ist gerade nicht erreichbar.';
                }
            };
            const use = node('button',{type:'button',disabled:id===select.value},id===select.value?'Aktiv':'Auswählen');
            use.onclick = () => {
                select.value = id;
                select.dispatchEvent(new Event('change'));
                dialog.close();
            };
            const row = node('div',{className:'voice-row'},description,listen,use);
            row.dataset.voiceId = id;
            return row;
        });
        byId('voice-results').replaceChildren(...(rows.length ? rows : [node('p',{},'Keine passende Stimme gefunden.')]));
    };
    audio.onended = stop;
    dialog.onclose = stop;
    search.oninput = render;
    search.value = '';
    render();
    dialog.showModal();
    if (playSelected) {
        const row = [...byId('voice-results').children].find(item => item.dataset.voiceId === select.value);
        row?.querySelector('button').click();
    }
}

function renderModel() {
    const d = draft();
    const model = selectedModel();
    const fields = byId('fields');
    fields.querySelectorAll('audio').forEach(audio=>{audio.pause();audio.removeAttribute('src');audio.load();});
    fields.replaceChildren();
    byId('references').replaceChildren();
    if (!model) return;
    byId('job-mode').textContent = model.task;
    const prompt = byId('prompt');
    byId('prompt-label').textContent = model.category === 'audio' ? 'Sprechtext' : 'Prompt';
    const acceptsPrompt = model.promptField !== '';
    prompt.hidden = !acceptsPrompt;
    byId('prompt-label').hidden = !acceptsPrompt;
    prompt.required = acceptsPrompt && (model.promptRequired ?? true);
    prompt.maxLength = model.max;
    prompt.placeholder = ({
        image:'Beschreibe Motiv, Stil und Licht …',video:'Beschreibe die Szene und die Bewegung …',
        audio:'Gib Text oder eine Audioanweisung ein …',music:'Beschreibe Stil, Stimmung und Instrumente …',
    })[model.category];
    const advancedFields = node('div',{className:'advanced-fields'});
    const advancedPanel = node('details',{className:'advanced-settings'},node('summary',{},'Erweiterte Einstellungen'),advancedFields);
    const previousAdvanced = d.advancedOpen ?? false;
    advancedPanel.open = previousAdvanced;
    advancedPanel.ontoggle = () => { d.advancedOpen = advancedPanel.open; };
    for (const [key,[label,type,values,defaultValue,rules = {}]] of Object.entries(model.fields)) {
        const presentation = fieldPresentation(model,key,label,type,rules,defaultValue);
        const title = node('span',{className:'parameter-title'},presentation.name,
            node('small',{className:'parameter-required'},presentation.required?'Pflicht':'Optional'));
        const block = node('div',{className:'parameter-block'});
        const labelId = 'field-label-'+key;
        title.id = labelId;
        if (!Object.hasOwn(d.options,key)) d.options[key] = defaultValue;
        const field = node('label');
        if (type === 'boolean' && defaultValue !== null) {
            field.className = 'check';
            const check = node('input',{type:'checkbox',checked:d.options[key]});
            check.onchange = () => { d.options[key] = check.checked; };
            check.setAttribute('aria-labelledby',labelId);
            field.append(check,title);
        } else if (['text','number','integer'].includes(type)) {
            const input = node('input',{type:type === 'text' ? 'text' : 'number',
                value:d.options[key] ?? '',required:Boolean(rules.required)});
            if (rules.min !== null && rules.min !== undefined) input.min = String(rules.min);
            if (rules.max !== null && rules.max !== undefined) {
                if (type === 'text') input.maxLength = rules.max;
                else input.max = String(rules.max);
            }
            if (type !== 'text') input.step = rules.step || 'any';
            input.oninput = () => { d.options[key] = input.value === '' ? null : type === 'text' ? input.value : input.valueAsNumber; };
            input.setAttribute('aria-labelledby',labelId);
            if (key==='language_code' && type==='text') input.placeholder = 'z. B. de oder en';
            field.append(title,input);
        } else {
            const choices = type === 'boolean' ? [[null,'Anbieterstandard'],[true,'An'],[false,'Aus']]
                : type === 'voice' ? Object.entries(values).map(([id,name])=>[id,presentation.eleven&&voiceInfo(id)?choiceLabel(model,key,type,id):name])
                : values.map(value => [value,choiceLabel(model,key,type,value)]);
            if (type !== 'boolean' && defaultValue === null && !rules.required) choices.unshift([null,'Anbieterstandard']);
            const select = node('select',{'aria-labelledby':labelId},...choices.map(([value,name]) => node('option',{value:value === null ? '' : String(value),title:String(value ?? '')},name)));
            select.value = d.options[key] === null ? '' : String(d.options[key]);
            select.onchange = () => {
                const value = choices.find(([choice]) => String(choice ?? '') === select.value)?.[0] ?? null;
                d.options[key] = type === 'seconds' ? Number(value) : value;
                renderEstimate();
            };
            field.append(title,select);
            if (key==='voice' && presentation.eleven) {
                const browse = node('button',{type:'button'},'Stimmen entdecken');
                browse.onclick = () => openVoicePicker(choices, select);
                const listen = node('button',{type:'button'},'▶ Hörprobe');
                const updateListen = () => { listen.disabled = !voiceInfo(select.value); };
                select.addEventListener('change',updateListen);
                listen.onclick = () => openVoicePicker(choices, select, true);
                updateListen();
                block.append(field,node('div',{className:'voice-preview'},browse,listen));
            }
        }
        if (!block.contains(field)) block.append(field);
        if (presentation.help) block.append(node('p',{className:'parameter-help'},presentation.help));
        const meta = [presentation.bounds,presentation.defaultText?'Vorgabe: '+choiceLabel(model,key,type,defaultValue):''].filter(Boolean).join(' · ');
        if (meta) block.append(node('small',{className:'parameter-meta'},meta));
        const original = node('details',{className:'parameter-source'},node('summary',{},'API-Details'),
            node('p',{},'API-Feld: '+key),
            node('p',{},presentation.sourceHelp || 'Keine modellspezifische Erklärung im gespeicherten Katalog. Siehe Anbieter-Dokumentation.'));
        block.append(original);
        (presentation.advanced ? advancedFields : fields).append(block);
    }
    if (advancedFields.childElementCount) fields.append(advancedPanel);
    if (model.url && /^https:\/\/docs\.kie\.ai\//.test(model.url)) {
        fields.append(node('a',{className:'model-documentation',href:model.url,target:'_blank',rel:'noopener noreferrer'},'Offizielle Modell-Dokumentation ↗'));
    }
    if (model.pricing===null) fields.append(node('a',{className:'model-documentation',href:'https://kie.ai/pricing',target:'_blank',rel:'noopener noreferrer'},'Aktuelle KIE-Preise ↗'));
    renderRefs();
    renderEstimate();
}

function clearRefs(d) {
    for (const files of Object.values(d.refs)) {
        for (const item of files) if (item.file) URL.revokeObjectURL(item.url);
    }
    d.refs = {};
}

function addRefs(role, files) {
    const d = draft();
    const rule = selectedModel().references[role];
    const refs = d.refs[role] ??= [];
    for (const file of files) {
        if (refs.length >= rule.max) {
            notify('Maximal '+rule.max+' Datei(en) für „'+rule.label+'“.',true);
            break;
        }
        if (!Object.hasOwn(rule.types,file.type) || file.size > 10*1024*1024) {
            notify('Bitte verwende ein zugelassenes Format mit höchstens 10 MB je Datei.',true);
            continue;
        }
        refs.push({file,name:file.name,url:URL.createObjectURL(file),mime:file.type});
    }
    renderRefs();
    renderStage();
}

function referencePreview(item, thumbnail = false) {
    const mime = item.mime || '';
    if (mime.startsWith('video/')) return node('video',{src:item.url,controls:!thumbnail,muted:thumbnail,preload:'metadata'});
    if (mime.startsWith('audio/')) return thumbnail ? node('span',{className:'ref-audio'},'Audio')
        : node('audio',{src:item.url,controls:true,preload:'metadata'});
    return node('img',{src:item.url,alt:thumbnail ? '' : item.name});
}

function renderRefs() {
    const refs = byId('references');
    const d = draft();
    refs.replaceChildren();
    for (const [role,rule] of Object.entries(selectedModel()?.references ?? {})) {
        const input = node('input',{type:'file',multiple:rule.max>1,accept:Object.keys(rule.types).join(','),
            'aria-label':rule.label});
        input.onchange = () => addRefs(role,[...input.files]);
        const target = node('label',{className:'drop-zone'},rule.label+(rule.required ? ' · Pflicht' : ''),input);
        target.ondragover = event => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            target.classList.add('over');
        };
        target.ondragleave = () => target.classList.remove('over');
        target.ondrop = event => {
            event.preventDefault();
            target.classList.remove('over');
            addRefs(role,[...event.dataTransfer.files]);
        };
        const section = node('div',{className:'reference'},target);
        for (const [index,item] of (d.refs[role] ?? []).entries()) {
            const remove = node('button',{type:'button',className:'icon','aria-label':item.name+' entfernen'},'×');
            remove.onclick = () => {
                if (item.file) URL.revokeObjectURL(item.url);
                d.refs[role].splice(index,1);
                renderRefs();
                renderStage();
            };
            section.append(node('div',{className:'ref-item'},referencePreview(item,true),node('span',{},item.name),remove));
        }
        refs.append(section);
    }
}

function estimate() {
    const model = selectedModel();
    if (!model?.pricing) return null;
    const r = model.pricing;
    return r.rates[draft().options[r.field]] * (r.multiplier ? draft().options[r.multiplier] : 1);
}

const creditsText = value => new Intl.NumberFormat('de-DE',{maximumFractionDigits:2}).format(value)+' Credits';

function renderEstimate() {
    if (!generatorOpen()) return;
    const estimateValue = estimate();
    const lowBalance = estimateValue !== null && state.credit !== null && estimateValue > state.credit;
    const label = byId('estimate');
    label.textContent = !state.configured ? 'KIE-Schlüssel fehlt' : estimateValue === null ? 'Kosten unbekannt' : 'Ca. '+creditsText(estimateValue);
    if (lowBalance) label.textContent += ' · Guthaben zu niedrig';
    label.classList.toggle('feedback',lowBalance);
    byId('generate').disabled = state.busy || !state.configured || !navigator.onLine || lowBalance || !modelChoices().length;
}

function mediaUrl(file, download = false) {
    return 'media.php?id='+encodeURIComponent(file.id)+(download ? '&download=1' : '');
}

function media(file, thumbnail = false) {
    const source = mediaUrl(file)+(thumbnail && file.category === 'video' ? '#t=0.1' : '');
    if (file.category === 'image') return node('img',{src:source,alt:file.name,loading:thumbnail ? 'lazy' : 'eager'});
    if (file.category === 'video') return node('video',{src:source,controls:!thumbnail,muted:thumbnail,preload:'metadata',playsInline:true,'aria-label':file.name});
    if (thumbnail) return node('span',{},labels[file.category]);
    return node('audio',{src:source,controls:true,preload:'metadata','aria-label':file.name});
}

const visualFile = file => file.category === 'image' || file.category === 'video';

function openMediaViewer(files, selected) {
    const dialog = byId('media-viewer');
    const body = byId('media-body');
    const prev = byId('media-prev');
    const next = byId('media-next');
    const download = byId('media-download');
    let index = files.findIndex(file => file.id === selected.id);
    const render = () => {
        const file = files[index];
        const player = media(file);
        player.onerror = () => player.replaceWith(node('p',{role:'status'},'Diese Vorschau konnte nicht geladen werden.'));
        body.replaceChildren(player);
        byId('media-heading').textContent = file.name;
        byId('media-position').textContent = (index+1)+' / '+files.length;
        prev.disabled = index === 0;
        next.disabled = index === files.length-1;
        download.href = mediaUrl(file,true);
        download.download = file.name;
    };
    prev.onclick = () => { index--; render(); };
    next.onclick = () => { index++; render(); };
    dialog.onkeydown = event => {
        if (event.target.closest('video, audio') || event.altKey || event.ctrlKey || event.metaKey) return;
        const button = event.key === 'ArrowLeft' ? prev : event.key === 'ArrowRight' ? next : null;
        if (button && !button.disabled) {
            event.preventDefault();
            button.click();
        }
    };
    dialog.dataset.fileIds = JSON.stringify(files.map(file => file.id));
    dialog.onclose = () => body.replaceChildren();
    render();
    dialog.showModal();
}

function previewButton(files, file) {
    const button = node('button',{type:'button'},'Groß ansehen');
    button.onclick = () => openMediaViewer(files,file);
    return button;
}

function showJob(job) {
    state.preview = job.id;
    renderJobs();
    renderStage(true);
}

function renderStage(force = false) {
    if (state.category === 'projects') return;
    const stage = byId('stage');
    const job = state.jobs.find(j => j.id === state.preview && j.category === state.category);
    const files = job ? state.files.filter(f => f.job === job.id) : [];
    const ref = Object.values(draft().refs).flat()[0];
    const signature = JSON.stringify([job?.id,job?.status,job?.progress,job?.message,files.map(f=>f.id),ref?.url,state.category]);
    if (!force && signature === stage.dataset.state) return;
    stage.dataset.state = signature;
    if (files.length) {
        const file = files[files.length-1];
        const visual = files.filter(visualFile);
        stage.replaceChildren(media(file));
        if (visualFile(file)) stage.append(node('div',{className:'stage-tools'},previewButton(visual,file)));
    } else if (job) {
        const status = node('div',{className:'stage-info'},
            node('h2',{},statuses[job.status] || job.status),node('p',{className:'muted'},job.message || job.prompt || state.models[job.model]?.name || job.model));
        if (job.progress !== null && inProgress.has(job.status)) {
            status.append(node('progress',{value:job.progress,max:100,'aria-label':'Fortschritt'}));
        }
        const restore = node('button',{type:'button'},'Prompt und Einstellungen übernehmen');
        restore.onclick = () => reuseJob(job);
        status.append(restore);
        stage.replaceChildren(status);
    } else if (ref) {
        stage.replaceChildren(referencePreview(ref));
    } else {
        stage.replaceChildren(node('div',{className:'empty'},node('img',{src:'gd-logo.webp',alt:'',width:44,height:32}),
            node('h2',{},'Vorschau'),node('p',{},'Deine Ergebnisse erscheinen hier.')));
    }
}

function renderJobs() {
    const jobs = state.jobs.filter(job => job.category === state.category);
    byId('jobs').replaceChildren(...(jobs.length ? jobs.map(job => {
        const button = node('button',{className:'job'+(job.id===state.preview ? ' selected' : ''),type:'button',title:job.prompt},
            node('strong',{},job.prompt || state.models[job.model]?.name || job.model),node('small',{},(statuses[job.status] || job.status)+(job.spent !== null ? ' · '+creditsText(job.spent) : '')));
        button.onclick = () => showJob(job);
        return button;
    }) : [node('p',{className:'muted'},'Noch keine Aufträge.')]));
    const running = state.jobs.filter(job => inProgress.has(job.status));
    byId('compact-jobs').replaceChildren(...(running.length ? running.map(job => node('div',{className:'job'},
        node('strong',{},job.prompt || state.models[job.model]?.name || job.model),node('small',{},statuses[job.status]))) : [node('p',{className:'muted'},'Keine laufenden Aufträge.')]));
}

function reuseJob(job) {
    const previous = state.drafts[job.category];
    if (previous) clearRefs(previous);
    state.drafts[job.category] = {model:job.model,prompt:job.prompt,options:{...job.options},refs:{}};
    for (const file of job.references) {
        (state.drafts[job.category].refs[file.role] ??= []).push({id:file.id,name:file.name,url:mediaUrl(file),mime:file.mime});
    }
    state.preview = null;
    setTab(job.category);
    notify('Prompt und Einstellungen übernommen.');
    byId('prompt').focus();
}

function folderList() {
    return [{id:'all',name:'Alle Dateien'},{id:'none',name:'Ohne Projekt'},...state.projects.map(p => ({id:String(p.id),name:p.name}))];
}

function renderFolders() {
    const folders = folderList();
    const current = folders.find(p => p.id === state.folder) || folders[0];
    byId('folder-heading').textContent = current.name;
    byId('activate-project').hidden = current.id === 'all';
    byId('activate-project').textContent = current.id !== 'none' && current.id === state.target ? 'Projekt aktiv' : 'Zum Generieren aktivieren';
    byId('folders').replaceChildren(...folders.map(folder => {
        const active = folder.id === state.target;
        const button = node('button',{type:'button',className:'folder'+(folder.id===current.id ? ' selected' : '')+(active ? ' active-project' : ''),
            'aria-pressed':folder.id===current.id,title:active ? 'Aktives Projekt: '+folder.name : folder.name},folder.name);
        button.onclick = () => {
            state.folder = folder.id;
            state.file = null;
            state.selected.clear();
            renderProjects();
        };
        if (folder.id !== 'all') {
            button.ondragover = event => {
                if (!dragIds.length) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                button.classList.add('over');
            };
            button.ondragleave = () => button.classList.remove('over');
            button.ondrop = event => {
                event.preventDefault();
                button.classList.remove('over');
                const ids = [...dragIds];
                dragIds = [];
                if (ids.length) safe(() => move(ids,folder.id === 'none' ? '' : folder.id,folder.name));
            };
        }
        return button;
    }));
}

function visibleFiles() {
    const query = byId('search').value.trim().toLocaleLowerCase('de');
    return state.files.filter(file => (state.folder === 'all' || (state.folder === 'none' && !file.project) || String(file.project) === state.folder)
        && (state.filter === 'all' || file.category === state.filter)
        && [file.name,file.model,state.models[file.model]?.name,file.prompt].some(value => String(value ?? '').toLocaleLowerCase('de').includes(query)));
}

function galleryCard(file) {
    const title = file.favorite ? '★ '+file.name : file.name;
    const open = node('button',{className:'file-open',type:'button',title:file.name},
        node('div',{className:'thumb'},media(file,true)),node('span',{className:'file-caption'},
            node('strong',{},title),node('small',{},labels[file.category]+' · '+file.mime.split('/')[1].toUpperCase())));
    const card = node('article',{className:'file-card'+(state.file===file.id ? ' selected' : '')+(state.selected.has(file.id) ? ' marked' : ''),draggable:true},open);
    const checkbox = node('input',{type:'checkbox',checked:state.selected.has(file.id),'aria-label':file.name+' auswählen'});
    card.dataset.fileId = String(file.id);
    card.append(checkbox);
    if (visualFile(file)) {
        const preview = node('button',{type:'button',className:'file-enlarge','aria-label':file.name+' groß ansehen'},'⤢');
        preview.onclick = () => openMediaViewer(visibleFiles().filter(visualFile),file);
        card.append(preview);
    }
    open.onclick = () => {
        state.file = file.id;
        all('.file-card').forEach(item => item.classList.toggle('selected',item === card));
        renderFile();
    };
    checkbox.onclick = event => {
        const ids = visibleFiles().map(item => item.id);
        const first = ids.indexOf(lastSelected), last = ids.indexOf(file.id);
        const range = event.shiftKey && first >= 0 ? ids.slice(Math.min(first,last),Math.max(first,last)+1) : [file.id];
        for (const id of range) {
            if (checkbox.checked) state.selected.add(id);
            else state.selected.delete(id);
        }
        lastSelected = file.id;
        updateMarks();
        renderSelection();
    };
    card.ondragstart = event => {
        dragIds = state.selected.has(file.id) ? [...state.selected] : [file.id];
        event.dataTransfer.setData('text/plain',file.name);
        event.dataTransfer.effectAllowed = 'move';
        card.classList.add('dragging');
    };
    card.ondragend = () => {
        dragIds = [];
        card.classList.remove('dragging');
        all('.folder.over').forEach(folder => folder.classList.remove('over'));
    };
    return card;
}

function updateMarks() {
    all('.file-card').forEach(card => {
        const marked = state.selected.has(Number(card.dataset.fileId));
        card.classList.toggle('marked',marked);
        card.querySelector('input[type=checkbox]').checked = marked;
    });
}

function renderSelection() {
    const count = state.selected.size;
    const visible = visibleFiles();
    const allSelected = visible.length > 0 && visible.every(file => state.selected.has(file.id));
    byId('selection').hidden = !count;
    byId('selection-count').textContent = count+' ausgewählt';
    byId('select-all').textContent = allSelected ? 'Alle abwählen' : 'Alle auswählen';
    byId('select-all').setAttribute('aria-pressed',String(allSelected));
    byId('select-all').disabled = visible.length === 0;
}

function renderGallery() {
    const files = visibleFiles();
    const visibleIds = new Set(files.map(file => file.id));
    for (const id of state.selected) if (!visibleIds.has(id)) state.selected.delete(id);
    if (!visibleIds.has(lastSelected)) lastSelected = null;
    if (!files.some(file => file.id === state.file)) state.file = files[0]?.id ?? null;
    byId('files').replaceChildren(...(files.length ? files.map(galleryCard)
        : [node('p',{className:'muted'},byId('search').value ? 'Keine passenden Dateien.' : 'Hier sind noch keine Dateien.')]));
    renderSelection();
    renderFile();
}

function renderProjects() {
    renderFolders();
    renderGallery();
}

function renderFile() {
    const pane = byId('file-detail');
    const file = state.files.find(item => item.id === state.file);
    if (!file) {
        pane.replaceChildren(node('p',{className:'muted'},'Wähle eine Datei aus.'));
        return;
    }
    const job = state.jobs.find(item => item.id === file.job);
    const download = node('a',{className:'primary',href:mediaUrl(file,true),download:file.name},'Herunterladen');
    const operations = node('div',{className:'file-operations'});
    const more = node('details',{},node('summary',{},'Datei verwalten'),operations);
    const option = (title,action) => {
        const button = node('button',{type:'button'},title);
        button.onclick = () => safe(action);
        operations.append(button);
    };
    option('Verschieben nach …',() => moveDialog([file.id]));
    option('Umbenennen',async () => {
        const value = await askText('Datei umbenennen','Dateiname',file.name);
        if (value) { await api('rename',{id:file.id,name:value}); await load(); }
    });
    option(file.favorite ? 'Aus Favoriten entfernen' : 'Als Favorit markieren',async () => {
        await api('favorite',{id:file.id});
        await load();
    });
    if (job) option('Prompt und Einstellungen übernehmen',() => reuseJob(job));
    if (file.category === 'image') {
        option('Als Bildreferenz verwenden',() => useReference(file,'image','reference'));
        option('Als Startbild für Video verwenden',() => useReference(file,'video','first'));
    }
    option('Datei löschen …',async () => {
        if (await dialog('Datei löschen',node('p',{},'„'+file.name+'“ dauerhaft löschen?'),'Löschen')) {
            await api('delete',{id:file.id});
            state.selected.delete(file.id);
            await refreshAfterRemoval();
            notify('Datei gelöscht.');
        }
    });
    const copy = node('button',{type:'button',disabled:!file.prompt},'Prompt kopieren');
    copy.onclick = () => safe(async () => {
        await navigator.clipboard.writeText(file.prompt);
        notify('Prompt kopiert.');
    });
    const details = node('section',{className:'file-metadata'},
        node('h3',{},'Details'),
        node('dl',{},
            node('dt',{},'Modell'),node('dd',{},state.models[file.model]?.name || file.model),
            node('dt',{},'Modell-ID'),node('dd',{},file.model),
            node('dt',{},'Auftrag gestartet'),node('dd',{},new Date(file.created*1000).toLocaleString('de-DE')),
            node('dt',{},'Projekt'),node('dd',{},state.projects.find(item => item.id === file.project)?.name || 'Ohne Projekt'),
            node('dt',{},'Format'),node('dd',{},file.mime)),
        node('div',{className:'metadata-heading'},node('strong',{},'Prompt'),copy),
        node('pre',{className:'file-prompt'},file.prompt || 'Kein Textprompt gespeichert.'));
    pane.replaceChildren(media(file),node('h3',{},file.name),node('div',{className:'file-actions'},download,...(visualFile(file) ? [previewButton(visibleFiles().filter(visualFile),file)] : [])),details,more);
}

function useReference(file,tab,role) {
    setTab(tab);
    const references = selectedModel()?.references ?? {};
    const chosen = references[role] ? role : Object.keys(references).find(key => Object.hasOwn(references[key].types,file.mime));
    if (!chosen) {
        notify('Das ausgewählte Modell unterstützt dieses Referenzformat nicht.',true);
        return;
    }
    const refs = draft().refs[chosen] ??= [];
    const max = references[chosen].max;
    if (refs.length>=max) {
        notify('Entferne zuerst eine vorhandene Referenz.',true);
        return;
    }
    refs.push({id:file.id,name:file.name,url:mediaUrl(file),mime:file.mime});
    state.preview = null;
    renderRefs();
    renderStage(true);
}

function dialog(title,content,submit = 'Speichern') {
    const modal = byId('dialog');
    byId('dialog-title').textContent = title;
    byId('dialog-content').replaceChildren(content);
    byId('dialog-submit').textContent = submit;
    modal.returnValue = 'cancel';
    return new Promise(resolve => {
        modal.addEventListener('close',() => resolve(modal.returnValue === 'ok'),{once:true});
        modal.showModal();
    });
}

async function askText(title,label,value = '') {
    const input = node('input',{type:'text',required:true,maxLength:130,value});
    const accept = await dialog(title,node('label',{},label,input));
    return accept ? input.value.trim() : null;
}

async function createProject(activate = false) {
    const name = await askText('Neues Projekt','Projektname');
    if (!name) return;
    const result = await api('project',{name});
    await load();
    if (activate) setTarget(result.id);
    else {
        state.folder = String(result.id);
        state.selected.clear();
        renderProjects();
    }
    notify('Projekt erstellt.');
}

async function moveDialog(ids) {
    const select = node('select');
    projectOptions(select);
    if (await dialog('Dateien verschieben',node('label',{},'Zielordner',select),'Verschieben')) {
        await move(ids,select.value,select.selectedOptions[0].textContent);
    }
}

async function move(ids,project,name) {
    await api('move',{ids,project});
    state.selected.clear();
    await load();
    notify(ids.length===1 ? 'Datei nach „'+name+'“ verschoben.' : ids.length+' Dateien nach „'+name+'“ verschoben.');
}

async function load(sync = false) {
    const sequence = ++requested;
    const data = await (sync ? api('sync',{}) : api());
    if (sequence !== requested) return;
    const projectChanged = state.category === 'projects' && (
        JSON.stringify(state.projects) !== JSON.stringify(data.projects)
        || JSON.stringify(state.files) !== JSON.stringify(data.files)
        || JSON.stringify(state.jobs) !== JSON.stringify(data.jobs));
    Object.assign(state,data);
    const viewer = byId('media-viewer');
    if (viewer.open) {
        const ids = new Set(state.files.map(file => file.id));
        if (JSON.parse(viewer.dataset.fileIds).some(id => !ids.has(id))) viewer.close();
    }
    if (!state.projects.some(p => String(p.id) === state.target)) setTarget('');
    projectOptions(byId('target'),state.target,true);
    if (state.category==='projects') {
        if (projectChanged) renderProjects();
    } else if (state.category==='usage') {
        if (sync) void loadUsage();
    } else {
        renderJobs();
        renderStage();
        renderEstimate();
    }
}

async function refreshAfterRemoval() {
    studioChanges?.postMessage('refresh');
    await load();
}

async function updateCredit() {
    const creditLabel = byId('credit');
    if (!state.configured || !navigator.onLine) {
        creditLabel.textContent = navigator.onLine ? 'KIE AI · Nicht verbunden' : 'Offline';
        creditLabel.classList.remove('connected');
        byId('compact-credit').textContent = creditLabel.textContent;
        renderEstimate();
        return;
    }
    try {
        lastCreditCheck = Date.now();
        const result = await api('credit',{});
        state.credit = result.credit;
        creditLabel.textContent = 'KIE AI · '+(state.credit === null ? 'Guthaben unbekannt' : creditsText(state.credit));
        creditLabel.classList.toggle('connected',state.credit !== null);
    } catch (error) {
        state.credit = null;
        creditLabel.textContent = 'KIE AI · Verbindungsfehler';
        creditLabel.title = error.message;
        creditLabel.classList.remove('connected');
    }
    byId('compact-credit').textContent = creditLabel.textContent;
    renderEstimate();
}

let unresolved = null;
async function generate(event) {
    event.preventDefault();
    if (state.busy || !state.configured || !selectedModel()) return;
    if (!all('#fields input').every(input => input.reportValidity())) return;
    for (const [key,rule] of Object.entries(selectedModel().references)) {
        if (rule.required && (draft().refs[key]?.length ?? 0)<(rule.min ?? 1)) {
            notify('Bitte füge Dateien für „'+rule.label+'“ hinzu.',true);
            return;
        }
    }
    state.busy = true;
    renderEstimate();
    try {
        const d = draft();
        const form = new FormData();
        const reuse = {};
        for (const [role,items] of Object.entries(d.refs)) {
            reuse[role] = items.filter(item => item.id).map(item => item.id);
            items.filter(item => item.file).forEach(item => form.append('ref_'+role+'[]',item.file));
        }
        const body = {model:d.model,prompt:selectedModel().promptField === '' ? '' : d.prompt,options:{...d.options},project:state.target,reuse};
        const fingerprint = JSON.stringify(body)+JSON.stringify([...form].map(([key,file]) => [key,file.name,file.size,file.lastModified]));
        if (unresolved && unresolved.fingerprint !== fingerprint) {
            throw new Error('Ein vorheriger Start wurde nicht bestätigt. Prüfe den Verlauf oder die KIE-Logs und lade das Studio neu.');
        }
        if (estimate() === null && !unresolved) {
            if (!await dialog('Kostenpflichtigen Auftrag starten',
                node('p',{},'Die genauen Kosten sind unbekannt. KIE berechnet den Auftrag deinem Guthaben.'),'Generieren')) return;
        }
        body.acceptUnknown = estimate() === null;
        body.request = unresolved?.id ?? crypto.randomUUID();
        unresolved = {fingerprint,id:body.request};
        form.set('request',JSON.stringify(body));
        let result;
        try {
            result = await api('generate',form);
        } catch (error) {
            if (!(error instanceof TypeError)) unresolved = null;
            throw error;
        }
        unresolved = null;
        state.preview = result.job.id;
        await load();
        if (result.job.status === 'failed' || result.job.status === 'unknown') notify(result.job.message,true);
        else notify('Auftrag gestartet.');
        void updateCredit();
    } finally {
        state.busy = false;
        renderEstimate();
    }
}

function togglePanel(panel,button) {
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded',String(!panel.hidden));
    byId('workbench').classList.toggle(panel.id==='history' ? 'history-hidden' : 'settings-hidden',panel.hidden);
}

all('.tabs button').forEach(button => button.onclick = () => setTab(button.dataset.tab));
byId('model').onchange = event => chooseModel(event.target.value);
byId('model-catalog-open').onclick = () => {
    byId('catalog-category').value = state.category;
    byId('catalog-search').value = '';
    catalogPage = 0;
    showCatalogResults();
    byId('model-catalog').showModal();
    byId('catalog-search').focus();
};
byId('model-catalog').onclose = () => {
    byId('catalog-results').replaceChildren();
};
byId('catalog-results').addEventListener('play',event => {
    for (const video of byId('catalog-results').querySelectorAll('video')) {
        if (video !== event.target) video.pause();
    }
},true);
byId('catalog-search').oninput = byId('catalog-category').onchange = () => {
    catalogPage = 0;
    showCatalogResults();
};
byId('catalog-prev').onclick = () => { catalogPage--; showCatalogResults(); };
byId('catalog-next').onclick = () => { catalogPage++; showCatalogResults(); };
byId('prompt').oninput = event => { draft().prompt = event.target.value; };
byId('target').onchange = event => {
    if (event.target.value === 'new') {
        event.target.value = state.target;
        safe(() => createProject(true));
    } else setTarget(event.target.value);
};
byId('composer').onsubmit = event => safe(() => generate(event));
byId('history-toggle').onclick = () => togglePanel(byId('history'),byId('history-toggle'));
byId('history-close').onclick = () => togglePanel(byId('history'),byId('history-toggle'));
byId('settings-toggle').onclick = () => togglePanel(byId('controls'),byId('settings-toggle'));
byId('new-project').onclick = () => safe(() => createProject());
byId('activate-project').onclick = () => {
    setTarget(state.folder === 'none' ? '' : state.folder);
    const name = folderList().find(p => p.id === state.folder)?.name;
    notify('Speicherziel: '+name);
};
all('.filters button').forEach(button => button.onclick = () => {
    state.filter = button.dataset.filter;
    all('.filters button').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    renderGallery();
});
byId('search').oninput = renderGallery;
byId('select-all').onclick = () => {
    const files = visibleFiles();
    const allSelected = files.every(file => state.selected.has(file.id));
    for (const file of files) {
        if (allSelected) state.selected.delete(file.id);
        else state.selected.add(file.id);
    }
    lastSelected = null;
    updateMarks();
    renderSelection();
};
byId('move-selected').onclick = () => safe(() => moveDialog([...state.selected]));
byId('clear-selection').onclick = () => { state.selected.clear(); lastSelected = null; updateMarks(); renderSelection(); };
byId('delete-selected').onclick = () => safe(async () => {
    const ids = [...state.selected];
    if (!ids.length || !await dialog('Dateien löschen',node('p',{},ids.length+' ausgewählte Dateien dauerhaft löschen?'),'Löschen')) return;
    await api('delete-many',{ids});
    state.selected.clear();
    await refreshAfterRemoval();
    notify(ids.length+' Dateien gelöscht.');
});
byId('download-selected').onclick = () => {
    const ids = [...state.selected];
    if (!ids.length) return;
    const form = node('form',{method:'post',action:'archive.php',target:'_blank',hidden:true},
        node('input',{type:'hidden',name:'token',value:csrf}),
        node('input',{type:'hidden',name:'ids',value:JSON.stringify(ids)}));
    document.body.append(form);
    form.submit();
    form.remove();
};
byId('history-clear').onclick = () => safe(async () => {
    const select = node('select',{},node('option',{value:state.category},'Aktueller Bereich: '+labels[state.category]),
        node('option',{value:'all'},'Alle Generierungsbereiche'));
    if (!await dialog('Verlauf leeren',node('div',{},
        node('p',{},'Alle bisherigen Aufträge im gewählten Bereich dauerhaft ausblenden? Laufende Aufträge werden weiter verarbeitet. Ergebnisse bleiben in Projekte, bis du die Dateien dort löschst.'),
        node('label',{},'Bereich',select)),'Verlauf leeren')) return;
    await api('clear-history',{category:select.value});
    state.preview = null;
    await refreshAfterRemoval();
    notify('Verlauf geleert.');
});
byId('usage-days').onchange = loadUsage;
byId('usage-category').onchange = loadUsage;
byId('compact-open').onclick = () => {
    one('.settings').open = false;
    byId('generator').hidden = true;
    byId('projects-page').hidden = true;
    byId('usage-page').hidden = true;
    byId('compact').hidden = false;
};
byId('compact-close').onclick = () => setTab(state.category);
const refreshVisibleStudio = () => {
    if (!document.hidden && navigator.onLine) void safe(() => load());
};
studioChanges?.addEventListener('message',refreshVisibleStudio);
document.addEventListener('visibilitychange',refreshVisibleStudio);
window.addEventListener('pageshow',event => {
    if (event.persisted) refreshVisibleStudio();
});
window.addEventListener('offline',updateCredit);
window.addEventListener('online',() => { void updateCredit(); void safe(() => load()); });

await safe(async () => {
    await load();
    setTab('video');
    void updateCredit();
});

let polling = false;
setInterval(async () => {
    if (polling || state.busy || document.hidden || !navigator.onLine) return;
    polling = true;
    try {
        await load(Boolean(state.configured && state.hasPending));
        if (state.configured && Date.now()-lastCreditCheck>60000) void updateCredit();
    } catch {
        // A brief outage does not erase the last known state; polling resumes.
    } finally {
        polling = false;
    }
}, 11000);
