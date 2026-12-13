
/* Presentation metadata only: provider keys, choices and defaults stay unchanged.
 * Voice names and sample URLs: https://docs.kie.ai/market/elevenlabs/text-to-dialogue-v3.md
 */
const voices = {
    pNInz6obpgDQGcFmaJgB:['Adam','Bestimmt und dominant'],
    Xb7hH8MSUJpSbSDYk0k2:['Alice','Klar und anschaulich'],
    pqHfZKP75CvOlQylNhV4:['Bill','Reif und ausgewogen'],
    nPczCjzI2devNBz1zQrb:['Brian','Tief und beruhigend'],
    N2lVS1w4EtoT3dr4eOWO:['Callum','Rau und verschmitzt'],
    IKne3meq5aSn9XLyUdCD:['Charlie','Tief und energisch'],
    iP95p4xoKVk53GoZ742B:['Chris','Charmant und bodenständig'],
    onwK4e9ZLuTAKqWW03F9:['Daniel','Ruhiger Nachrichtensprecher'],
    cjVigY5qzO86Huf0OWal:['Eric','Sanft und vertrauenswürdig'],
    JBFqnCBsd6RMkjVDRZzb:['George','Warmer Erzähler'],
    SOYHLrjzK2X1ezoPC6cr:['Harry','Kraftvoll und kämpferisch'],
    cgSgspJ2msm6clMCkdW9:['Jessica','Hell und verspielt'],
    FGY2WhTYpPnrIDTdsKH5:['Laura','Lebhaft und eigenwillig'],
    TX3LPaxmHKxFdv7VOQHJ:['Liam','Energiegeladen und modern'],
    pFZP5JQG7iQjIQuC4Bku:['Lily','Samtig und ausdrucksstark'],
    XrExE9yKIg1WjnnlVkGX:['Matilda','Kompetent und professionell'],
    SAz9YHcvj6GT2YYXdXww:['River','Neutral und informativ'],
    CwhRBWXzGAHq8TQ4Fs17:['Roger','Locker und volltönend'],
    EXAVITQu4vr4xnSDxMaL:['Sarah','Reif und souverän'],
    bIHbv24MWmeRgasZH58o:['Will','Entspannt und optimistisch']
};
export function voiceInfo(id) {
    if (!Object.hasOwn(voices,id)) return null;
    const [name,description] = voices[id];
    return {name,description,preview:'https://static.aiquickdraw.com/elevenlabs/voice/'+id+'.mp3'};
}
const hints = {
    aspect_ratio:['Seitenverhältnis','Breite zu Höhe: 9:16 für Reels, 16:9 für Querformat, 1:1 für quadratische Medien.'],
    resolution:['Auflösung','Höhere Auflösung bedeutet mehr Bilddetails, meist aber auch längere Rechenzeit und höhere Kosten.'],
    output_format:['Dateiformat','Bestimmt das Format der erzeugten Datei.'],
    image_size:['Bildgröße','Legt die Ausgabegröße des Bildes fest.'],
    width:['Breite','Breite des Ergebnisses entsprechend der Einheit des Modells.'],
    height:['Höhe','Höhe des Ergebnisses entsprechend der Einheit des Modells.'],
    quality:['Qualität','Höhere Qualitätsstufen können die Detailtreue, Kosten und Rechenzeit beeinflussen.'],
    background:['Hintergrund','Legt fest, ob der Hintergrund automatisch, deckend oder transparent erzeugt wird, sofern das Modell diese Auswahl anbietet.'],
    duration:['Dauer','Länge des Ergebnisses. Die genaue Einheit ist modellabhängig.'],
    negative_prompt:['Negativer Prompt','Beschreibe, welche Motive, Eigenschaften oder Fehler möglichst vermieden werden sollen.'],
    seed:['Zufallsstartwert (Seed)','Ein gleicher Startwert kann bei identischen Einstellungen ähnliche Ergebnisse liefern. Keine Garantie für identische Ergebnisse.'],
    cfg_scale:['Prompt-Befolgung (CFG)','Höhere Werte verstärken bei CFG-basierten Modellen die Orientierung am Prompt; zu hohe Werte können Artefakte erzeugen.'],
    guidance_scale:['Prompt-Befolgung','Steuert bei entsprechenden Modellen, wie stark die Textanweisung die Ausgabe beeinflusst.'],
    num_inference_steps:['Berechnungsschritte','Anzahl der Modellschritte; mehr Schritte können Details verbessern, kosten aber Rechenzeit.'],
    steps:['Berechnungsschritte','Anzahl der Modellschritte, sofern das Modell diesen Parameter dafür verwendet.'],
    num_images:['Anzahl Bilder','Anzahl der angeforderten Bildvarianten in diesem Auftrag.'],
    num_outputs:['Anzahl Ergebnisse','Anzahl der angeforderten Ausgabevarianten.'],
    camera_fixed:['Kamera fixieren','Fordert eine möglichst unbewegte Kamera an.'],
    generate_audio:['Ton erzeugen','Fordert eine zusätzliche Tonspur an, wenn das Modell Ton unterstützt.'],
    enable_audio:['Ton aktivieren','Aktiviert die Audiofunktion des Modells.'],
    sound:['Ton','Steuert die Tonoption des Modells.'],
    instrumental:['Instrumental','Musik ohne gesungenen Text anfordern.'],
    lyrics:['Songtext','Text, der gesungen werden soll.'],
    title:['Titel','Name des gewünschten Ergebnisses.'],
    tags:['Stilmerkmale','Stichwörter zu Genre, Instrumentierung oder Stimmung.'],
    negative_tags:['Unerwünschte Stilmerkmale','Stichwörter zu Eigenschaften, die vermieden werden sollen.'],
    language_code:['Sprache (Sprachcode)','Sprachcode wie de für Deutsch oder en für Englisch; leer oder auto nur, wenn das Modell es zulässt.'],
    voice:['Stimme','Wählt die Stimme aus den für dieses Modell angebotenen Stimmen.'],
    voice_id:['Stimme','Kennung einer Stimme, die das Modell unterstützt.'],
    stability:['Stimmstabilität','Niedrige Werte erlauben mehr Ausdruck und Variation; höhere Werte halten die Sprechweise gleichmäßiger.'],
    similarity_boost:['Stimmähnlichkeit','Stellt ein, wie eng sich die Sprachausgabe an der Referenzstimme orientiert.'],
    speed:['Geschwindigkeit','Bei Sprachmodellen ist 1 das normale Tempo; kleinere Werte sind langsamer, größere schneller.'],
    style:['Stil','Textwerte beschreiben den gewünschten Stil. Bei numerischen Reglern bestimmt die Modelldokumentation die Wirkung.'],
    style_weight:['Stilgewichtung','Beeinflusst die Gewichtung der Stilvorgabe.'],
    weirdness_constraint:['Experimentierfreude','Beeinflusst, wie ungewöhnlich das Ergebnis werden darf.'],
    audio_weight:['Audiogewichtung','Beeinflusst, wie stark eine Audioreferenz berücksichtigt wird.'],
    mode:['Modus','Wählt eine vom Anbieter definierte Betriebsart. Unterschiede sind modellabhängig.'],
    strength:['Stärke','Bestimmt die Intensität einer Bearbeitung; genaue Wirkung und Skala hängen vom Modell ab.'],
    temperature:['Temperatur','Steuert bei Sampling-Modellen den Grad der Variation.'],
    output_compression:['Ausgabekompression','Kompression der Ausgabe; der konkrete Wertebereich ist modellabhängig.'],
    frame_count:['Anzahl Frames','Anzahl angeforderter Einzelbilder oder Animationsframes.'],
    frame_duration_ms:['Frame-Dauer (ms)','Dauer eines Frames in Millisekunden.'],
    moderation:['Inhaltsprüfung','Vom Anbieter unterstützte Einstellungen der Inhaltsprüfung.'],
    persona_id:['Persona-ID','Kennung einer bereits vorhandenen Persona beim Anbieter.']
};
const advanced = new Set(['seed','cfg_scale','guidance_scale','steps','num_inference_steps','stability','similarity_boost','style_weight','weirdness_constraint','audio_weight','temperature','output_compression','moderation','frame_duration_ms','complexity']);
export function fieldPresentation(model,key,label,type,rules,defaultValue) {
    const eleven = model.family?.toLowerCase()==='elevenlabs' || model.providerModel?.startsWith('elevenlabs/');
    const known = hints[key];
    let [name,help] = known || [label,''];
    if (eleven && key==='style' && ['number','integer'].includes(type)) {
        name='Stilausprägung'; help='Höhere Werte betonen die charakteristische Sprechweise stärker; das kann die Stabilität verringern.';
    }
    if (key==='duration' && (model.category==='video' || type==='seconds')) {
        name='Dauer (s)'; help='Länge des Videos in Sekunden.';
    }
    if (key==='speed' && !eleven && model.category!=='audio') help='Geschwindigkeitsparameter; Einheit und Wirkung hängen vom Modell ab.';
    const required = rules.required ?? true;
    const bounds = [rules.min!=null?'Min. '+rules.min:'',rules.max!=null?(type==='text'?'Max. '+rules.max+' Zeichen':'Max. '+rules.max):''].filter(Boolean).join(' · ');
    const providerDefault = defaultValue===null || defaultValue===undefined?'':String(defaultValue);
    return {name,help,sourceHelp:typeof rules.description==='string'?rules.description:'',required,bounds,
        defaultText:providerDefault,advanced:!required && advanced.has(key),eleven};
}
export function choiceLabel(model,key,type,value) {
    if (value===null) return 'Anbieterstandard';
    const voice = key==='voice' && (model.family?.toLowerCase()==='elevenlabs'||model.providerModel?.startsWith('elevenlabs/')) ? voiceInfo(value) : null;
    if (voice) return voice.name+' – '+voice.description;
    if (key==='voice' && /^[a-zA-Z0-9]{20}$/.test(String(value))) return 'Unbenannte Stimme ('+String(value).slice(0,6)+'…)';
    if (type==='seconds'||(key==='duration'&&model.category==='video'&&/^\d+(\.\d+)?$/.test(String(value)))) return value+' s';
    return ({auto:'Automatisch',de:'Deutsch',en:'Englisch',std:'Standard',pro:'Professionell',low:'Niedrig',medium:'Mittel',high:'Hoch',xhigh:'Sehr hoch',max:'Maximum',fast:'Schnell',standard:'Standard',transparent:'Transparent',opaque:'Deckend',portrait:'Hochformat',landscape:'Querformat',square:'Quadratisch',png:'PNG',jpg:'JPG',jpeg:'JPEG',webp:'WebP'})[String(value)] ?? String(value);
}
