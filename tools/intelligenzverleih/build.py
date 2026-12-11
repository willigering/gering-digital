"""Erzeugt ai/index.html und fonts.css aus data.py und template.tmpl.

Aufruf (aus beliebigem Ordner): python tools/intelligenzverleih/build.py
Eigenes Logo statt Schriftzug: ai/logos/<name>.webp ablegen, neu bauen.
"""
import base64, hashlib, html, pathlib, re, urllib.parse
from data import CATS, SOURCES, INSPIRATION
from details import D as DETAILS

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent.parent / "ai"
E = lambda s: html.escape(s, quote=True)

TIERS = ["Kostenlos", "Kostenlos · KI-Zugang nötig", "Gratis-Stufe", "Kostenpflichtig"]
QUIPS = ["Für Lau. Genau dein Budget.", "Für Lau. Die KI zahlst du selbst.",
         "Der erste Fehler ist kostenlos.", "Kompetenz hat ihren Preis."]

# Schublade, Zusatz-Suchbegriffe, Icon (SVG-Pfade im 32er-Raster)
META = {
 "animation": ("Bewegte Inkompetenz", "animation vfx effekte",
   '<path d="M6 8h14v14H6z"/><path d="M11 22v4h15V12h-6"/><path d="M11 12l5 3-5 3z"/>'),
 "video": ("Hollywood für Arme", "videogenerierung videoschnitt film",
   '<path d="M5 13h22v13H5z"/><path d="M5 13l-1-5 21-4 1 5z M10 7l4 5 M17 5l4 5"/>'),
 "audio": ("Talent aus der Steckdose", "musikgenerierung sprachgenerierung stimme musik reden lassen",
   '<path d="M18 3L7 18h7l-2 11 12-16h-7z"/>'),
 "engine": ("Produktive Zeitverschwendung", "spieleentwicklung game engine 3d",
   '<path d="M9 10h14c5 0 7 14 3 14-2 0-3-4-5-4H11c-2 0-3 4-5 4-4 0-2-14 3-14z"/><path d="M11 13v5M8.500 15.500h5M21 14h.1M23 17h.1"/>'),
 "art": ("Malen nach Worten", "bildgenerierung sprites pixelart grafik",
   '<path d="M27 4c-6 3-12 9-14 13l3 3c4-2 9-9 11-16z"/><path d="M13 17c-5 0-4 8-9 10 6 2 13 0 12-7"/>'),
 "design": ("Digitale Schadensbegrenzung", "bildbearbeitung design diagramme ui",
   '<path d="M16 3v26M3 16h26"/><circle cx="16" cy="16" r="9"/>'),
 "modelle": ("Geistiges Outsourcing", "textgenerierung sprachmodell llm chatbot ki",
   '<path d="M15 8c-3-4-9-2-8 3-4 1-4 7 0 8-1 5 5 7 8 4zM17 8c3-4 9-2 8 3 4 1 4 7 0 8 1 5-5 7-8 4z"/>'),
 "agenten": ("Betreutes Coden", "programmierung coding agenten",
   '<path d="M10 9l-7 7 7 7M22 9l7 7-7 7M19 6l-6 20"/>'),
 "recherche": ("Gefährliches Halbwissen", "recherche suche web-daten scraping",
   '<circle cx="14" cy="14" r="9"/><path d="M21 21l7 7M11 11c1-3 7-3 6 1 0 2-3 2-3 4M14 19h.1"/>'),
 "automation": ("Effizient nichts tun", "produktivität automatisierung workflow",
   '<path d="M6 12c2-10 18-10 20 0zM16 4v-1M16 12l3 13M3 27h24M7 27l3-5h13"/>'),
 "marketing": ("Wichtigtuerei mit Reichweite", "marketing seo social media",
   '<path d="M5 13v7h5l13 7V6l-13 7z M10 20l2 8h4l-2-8 M27 13v7"/>'),
 "ads": ("Geld verbrennen, messbar", "werbeanzeigen ads werbung",
   '<path d="M16 3c1 7 9 9 9 17a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 4 3 5 2-5 0-9 2-14z"/>'),
 "business": ("Seriös wirken", "business vertrieb angebote shop",
   '<path d="M4 11h24v16H4z M11 11V6h10v5 M4 18h24 M14 17h4v3h-4z"/>'),
 "security": ("Neugier mit Erlaubnisschein", "sicherheit security osint",
   '<path d="M16 3l11 4v9c0 7-5 11-11 13C10 27 5 23 5 16V7z M11 16l4 4 7-8"/>'),
}

WEB = {"SpriteCook","Ludo.ai","Pomelli","Google Stitch","Google Gemini","Gemini Notebook","Google AI Studio","Google Flow","Google Flow Music","Composio"}
OFFLINE = {"OpenToonz","Synfig Studio","Pencil2D","Friction","Natron","Effekseer","FreeMoCap","OpenVDB","Theatre.js","SVG.js","HyperFrames","Remotion","MotionClone","Handy","Whisper","Chatterbox","Terrain3D","Jolt Physics","ozz-animation","Recast Navigation","meshoptimizer","Pixel Plays","Ollama","MiniMind"}
KI_KATEGORIEN = {"modelle", "agenten"}

ig = lambda k: f"https://www.instagram.com/{SOURCES[k][1]}/"

def slug(name):
    n = name.lower()
    for a, b in (("ä","ae"),("ö","oe"),("ü","ue"),("ß","ss"),("+","plus")):
        n = n.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", n).strip("-")

def icon(paths):
    return f'<svg viewBox="0 0 32 32" aria-hidden="true">{paths}</svg>'

def steps_html(steps):
    out = []
    for x in steps:
        if x.startswith("$ "):
            out.append(f'<li class="cmd"><code>{E(x[2:])}</code><button type="button" class="copy" data-copy="{E(x[2:])}" aria-label="Befehl kopieren">Kopieren</button></li>')
        else:
            out.append(f"<li>{E(x)}</li>")
    return "<ol>" + "".join(out) + "</ol>"

def install_html(name, cls, open_=False):
    long_, steps, note = DETAILS[name]
    if not steps:
        return long_, ""
    title = "So legst du los" if cls == "web" else "Installation"
    n = f'<p class="note2">{E(note)}</p>' if note else ""
    return long_, f'<details class="install"{" open" if open_ else ""}><summary>{title}</summary>{steps_html(steps)}{n}</details>'

def card(t, cid, search_cat):
    name, tier, url, desc, price, src = t
    host = urllib.parse.urlparse(url).netloc.removeprefix("www.")
    label = urllib.parse.urlparse(url).path.strip("/") if host == "github.com" else host
    art = "Web-Service" if name in WEB else "Offline-Tool · Download" if name in OFFLINE else "Download · braucht Internet"
    cls = "web" if name in WEB else "off" if name in OFFLINE else "dl"
    s = slug(name)
    ki = int(tier == 1 or cid in KI_KATEGORIEN or name in WEB)
    words = re.findall(r"[A-Za-z0-9]+", name)
    mark = f'<span class="mark">{E((words[0][0] + words[1][0]) if len(words) > 1 else name[:2])}</span>'
    short = ("Gratis", "Gratis + KI", "Freemium", "Kostet")[tier]
    if (OUT / "logos" / f"{s}.webp").exists():
        tile, ohne = f'<img class="logo" loading="lazy" decoding="async" alt="" width="480" height="480" src="logos/{s}.webp">' + mark, ""
    else:
        tile, ohne = mark, " ohne"
    out = f'data-tool="{s}" data-ki="{ki}" href="{E(url)}" target="_blank" rel="noopener"'
    srcs = " ".join(f'<a href="{ig(k)}" target="_blank" rel="noopener">@{E(SOURCES[k][0])}</a>' for k in src.split())
    long_, inst = install_html(name, cls)
    inst_open = install_html(name, cls, True)[1]
    inst_txt = re.sub(r"<[^>]+>", " ", inst)
    q = " ".join((name, desc, long_, inst_txt, price, label, art, TIERS[tier], search_cat)).lower()
    return f'''<article class="card" data-id="{s}" data-tier="{tier}" data-q="{E(q)}">
<a class="tile{ohne}" {out} tabindex="-1" aria-hidden="true">{tile}</a>
<button class="fav" type="button" data-fav="{s}" aria-pressed="false" aria-label="{E(name)} merken" title="Merken. Benutzen kannst du es später.">★</button>
<button class="info" type="button" aria-label="Details zu {E(name)}" title="Details">i</button>
<div class="body"><h3><a {out}>{E(name)}</a></h3>
<p class="meta"><span class="badge t{tier}" data-long="{E(TIERS[tier])}">{short}</span><span class="art {cls}">{art}</span><span class="pr">{E(price)}</span></p></div>
<p class="long">{E(long_)}</p>
{inst}
<a class="open" {out} title="Woanders weitermachen: {E(label)}">{E(label)} <i>↗</i></a>
<template><div class="badges"><span class="badge t{tier}">{TIERS[tier]}</span><span class="art {cls}">{art}</span></div>
<p>{E(long_)}</p><p class="price">{E(price)}</p>
{inst_open}
<p class="src">{srcs}</p>
<a class="go" {out} title="Woanders weitermachen: {E(label)}">Öffnen <i>↗</i></a></template></article>'''

def build():
    sections, drawers = [], []
    for cid, title, sub, tools in CATS:
        fun, alias, paths = META[cid]
        search_cat = f"{title} {fun} {alias}"
        tools = sorted(tools, key=lambda t: t[1])  # stabil
        grid = "".join(card(x, cid, search_cat) for x in tools)
        drawers.append(f'<a class="drawer" href="#{cid}" >{icon(paths)}<span><strong>{E(fun)}</strong><small>{E(title)}</small></span><b>{len(tools)}</b></a>')
        sections.append(f'''<section class="cat" id="{cid}"><header class="cathead"><h2>{E(fun)}</h2><p class="factual">{E(title)}</p><p class="sub">{E(sub)}</p><p class="quip" data-quip></p></header>
<div class="grid">{grid}</div></section>''')

    insp = "".join(f'<a class="note" href="{ig(k)}" target="_blank" rel="noopener"><h3>{E(t)}</h3><p>{E(d)}</p><span>@{E(SOURCES[k][0])} ↗</span></a>' for t, d, k in INSPIRATION)

    total = sum(len(c[3]) for c in CATS)
    free = sum(1 for c in CATS for t in c[3] if t[1] < 2)

    def face(name, file, extra):
        b = base64.b64encode((HERE / file).read_bytes()).decode()
        return f"@font-face{{font-family:'{name}';{extra}font-style:normal;font-display:swap;src:url(data:font/woff2;base64,{b}) format('woff2')}}\n"
    (OUT / "fonts.css").write_text(
        face("Archivo", "archivo-latin-standard-normal.woff2", "font-weight:100 900;font-stretch:62% 125%;")
        + face("Manrope", "manrope-latin-wght-normal.woff2", "font-weight:200 800;"), encoding="utf-8")

    page = (HERE / "template.tmpl").read_text(encoding="utf-8")
    ver = lambda f: hashlib.sha256((OUT / f).read_bytes()).hexdigest()[:10]
    for k, v in {"DRAWERS": "".join(drawers), "SECTIONS": "".join(sections), "INSP": insp,
                 "TOTAL": str(total), "FREE": str(free), "CATS": str(len(CATS)),
                 "VCSS": ver("style.css"), "VJS": ver("app.js"), "VFONT": ver("fonts.css"),
                 "VQUER": ver("labor.webp"), "VHOCH": ver("labor-hoch.webp")}.items():
        page = page.replace("{{" + k + "}}", v)
    assert "{{" not in page
    (OUT / "index.html").write_text(page, encoding="utf-8")

    slugs = [slug(t[0]) for c in CATS for t in c[3]]
    assert len(slugs) == len(set(slugs)) and all(slugs), "Dateinamen nicht eindeutig"
    names = {t[0] for c in CATS for t in c[3]}
    assert not (WEB | OFFLINE) - names, (WEB | OFFLINE) - names
    unused = {p.stem for p in (OUT / "logos").glob("*.webp")} - set(slugs)
    print(total, "Werkzeuge,", free, "frei,", len(CATS), "Kategorien,", len(page) // 1024, "KB; ungenutzte Logos:", unused or "keine")

if __name__ == "__main__":
    build()
