"""Generate the Studio catalogue from KIE's public OpenAPI documentation.

Requires PyYAML. Pass a local docs cache directory for a reproducible refresh.
The shared snapshot contains model names and machine-readable field constraints.
"""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import sys
import urllib.request

import yaml

INDEX = "https://docs.kie.ai/llms.txt"
ROOT = Path(__file__).resolve().parents[1]
MEDIA = {
    "image": {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"},
    "video": {"video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov"},
    "audio": {"audio/mpeg":"mp3","audio/wav":"wav","audio/x-wav":"wav","audio/mp4":"m4a","audio/x-m4a":"m4a","audio/ogg":"ogg","audio/flac":"flac"},
}
LABELS = {
    "aspect_ratio":"Seitenverhältnis", "resolution":"Auflösung", "duration":"Dauer", "output_format":"Dateiformat",
    "negative_prompt":"Negativer Prompt", "image_size":"Bildgröße", "background":"Hintergrund", "language_code":"Sprache",
    "generate_audio":"Ton erzeugen", "enable_audio":"Ton erzeugen", "sound":"Ton erzeugen", "instrumental":"Instrumental",
    "quality":"Qualität", "seed":"Seed", "style":"Stil", "title":"Titel", "lyrics":"Songtext", "voice":"Stimme",
    "num_images":"Anzahl Bilder", "image_input":"Referenzbilder", "image_url":"Referenzbild", "image_urls":"Referenzbilder",
    "first_frame_url":"Startbild", "last_frame_url":"Endbild", "mask_url":"Bildmaske", "audio_url":"Audio hochladen",
    "video_url":"Video hochladen", "reference_video_urls":"Videoreferenzen", "reference_audio_urls":"Audioreferenzen",
    "reference_image_urls":"Bildreferenzen", "start_image_url":"Startbild", "end_image_url":"Endbild",
}
HIDDEN = {"nsfw_checker","enable_safety_checker","safety_checker","return_last_frame","web_search"}
ENABLED_SUNO = {"V6","V6_MINI","V6_WILD"}

def read(url):
    with urllib.request.urlopen(url,timeout=22) as response:
        return response.read(1_200_000).decode("utf-8")

def documented_entries(index):
    for line in index.splitlines():
        m = re.match(r"^- (Image\s+Models|Video Models|Music Models)(.*?) \[([^\]]+)\]\((https://docs\.kie\.ai/[^)]+)\)", line)
        if not m:
            continue
        category,family,title,url = m.groups()
        if "/cn/" in url or "Callback" in title or "Quickstart" in title or "Lyrics" in title:
            continue
        category = "image" if category.startswith("Image") else "video" if category.startswith("Video") else "music" if " > Suno" in family else "audio"
        yield [category,family.strip(" >").split(" > ")[0] or "KIE AI",title,url]

def inspect(doc):
    for block in re.findall(r"```yaml\s*(.*?)```", doc, re.S):
        spec = yaml.safe_load(block) or {}
        for path, methods in spec.get("paths", {}).items():
            post = methods.get("post") or {}
            if path != "/api/v1/jobs/createTask" or post.get("deprecated"):
                continue
            schema = post.get("requestBody",{}).get("content",{}).get("application/json",{}).get("schema",{})
            if schema.get("properties"):
                yield schema, post.get("description","")

def label(key):
    return LABELS.get(key,key.replace("_"," ").capitalize())

def is_media_field(key, spec):
    return spec.get("format") in ("uri","url") or "url" in key or key in {
        "image_input","images","videos","audios","files","input_image","image","audio_file","video_file",
    }

def reference(key, spec, category):
    if spec.get("type") == "array":
        if spec.get("items",{}).get("type") != "string":
            return None
    elif spec.get("type") != "string":
        return None
    if not is_media_field(key,spec):
        return None
    if any(fragment in key for fragment in ("callback","webhook","midi","zip","subtitle","font","persona","character")):
        return None
    raw = key + " " + str(spec.get("description","")).lower().split("\n")[0][:160]
    kinds = []
    for kind, terms in (("image",("image","photo","frame","mask","png","jpeg","webp")),
                        ("video",("video","mp4","mov","webm")),("audio",("audio","sound","mp3","wav"))):
        if any(term in key for term in terms):
            kinds.append(kind)
    if not kinds:
        for kind, terms in (("image",("image","photo","png","jpeg")),("video",("video","mp4","webm")),("audio",("audio","mp3","wav"))):
            if any(term in raw for term in terms):
                kinds.append(kind)
    if not kinds and key in ("input_urls","file_url","source_url"):
        kinds = ["image" if category=="image" else "audio" if category in ("music","audio") else "video"]
    if not kinds:
        return None
    array = spec["type"]=="array"
    maximum = max(1,min(14,int(spec.get("maxItems") or 4))) if array else 1
    minimum = max(1,min(maximum,int(spec.get("minItems") or 1)))
    types = {mime: ext for kind in kinds for mime, ext in MEDIA[kind].items()}
    return {"label":label(key),"types":types,"max":maximum,"min":minimum,"array":array,
            "description":str(spec.get("description","")).strip()[:5000]}

def field(key, spec, required):
    kind=spec.get("type")
    default=spec.get("default")
    extra={"required":required}
    description=spec.get("description")
    if isinstance(description,str) and description.strip():
        extra["description"]=description.strip()[:5000]
    enum=spec.get("enum")
    if enum and kind in ("string","integer","number"):
        choices=[v for v in enum if isinstance(v,(str,int,float)) and not isinstance(v,bool)]
        if not choices: return None
        extra["valueType"]=kind
        if default is not None and default not in choices: default=None
        if required and default is None: default=choices[0]
        return [label(key),"choice",choices,default,extra]
    if kind=="boolean":
        return [label(key),"boolean",[],default if isinstance(default,bool) else (False if required else None),extra]
    if kind in ("integer","number"):
        lo,hi=spec.get("minimum"),spec.get("maximum")
        if key=="duration" and lo is None and hi is None:
            text=str(spec.get("description",""))
            bounds=re.search(r"(\d+)\s*(?:to|[-–~])\s*(\d+)",text)
            if bounds:
                lo,hi=map(int,bounds.groups())
        extra.update({"min":lo,"max":hi,"step":1 if kind=="integer" else "any"})
        if required and default is None and isinstance(lo,(int,float)) and math.isfinite(lo):
            default=lo
        return [label(key),kind,[],default if isinstance(default,(int,float)) and not isinstance(default,bool) else None,extra]
    if kind=="string":
        extra["max"]=min(int(spec.get("maxLength") or 5000),10000)
        return [label(key),"text",[],default if isinstance(default,str) else None,extra]
    return None

def example_profiles(category, family, title, url):
    # These public endpoint pages publish examples but omit the request schema in
    # their Markdown export. Support their documented single-prompt inputs.
    detail = None
    if title == "Kling 3.0":
        model = "kling-3.0/video"
        detail = {
            "task":"Text / Bild zu Video","max":2000,"promptField":"prompt","promptRequired":True,
            "fields":{
                "mode":["Modus","choice",["std","pro"],"std",{"required":True}],
                "duration":["Dauer","choice",[str(s) for s in range(3,16)],"5",{"required":True}],
                "aspect_ratio":["Seitenverhältnis","choice",["16:9","9:16","1:1"],"16:9",{"required":True}],
                "sound":["Ton erzeugen","boolean",[],False,{"required":True}],
            },
            "references":{"image_urls":{"label":"Start- und Endbild","types":MEDIA["image"],"max":2,"min":1,"array":True,"required":False}},
            "fixed":{"multi_shots":False},
        }
    elif title in ("Elevenlabs Text to Speech V4","Elevenlabs Text to Speech V4 Turbo"):
        turbo = title.endswith("Turbo")
        model = "elevenlabs/text-to-speech-v4" + ("-turbo" if turbo else "")
        title = "ElevenLabs V4 Turbo" if turbo else "ElevenLabs V4"
        detail = {
            "task":"Text zu Sprache","max":5000,"promptField":"text","promptRequired":True,
            "fields":{"voice":["Stimme","voice",{"TX3LPaxmHKxFdv7VOQHJ":"Liam","cgSgspJ2msm6clMCkdW9":"Jessica"},
                "TX3LPaxmHKxFdv7VOQHJ",{"required":True}]},
            "references":{},
        }
    if detail is not None:
        yield model, detail | {"category":category,"family":family,"name":title,"url":url.removesuffix(".md"),
                               "providerModel":model,"pricing":None}

def build(entry, doc):
    category,family,title,url=entry
    family=family.split(" > ")[0]
    yield from example_profiles(category, family, title, url)
    for schema,description in inspect(doc):
        top=schema["properties"]
        input_schema=top.get("input",{})
        if not input_schema.get("properties") or set(schema.get("required",[]))-{"model","input","callBackUrl"}:
            continue
        props=input_schema["properties"].copy()
        required=set(input_schema.get("required",[]))
        variant=top.get("model",{})
        ids=variant.get("enum") or [variant.get("const") or variant.get("default")]
        if not any(ids):
            examples=variant.get("examples") or schema.get("examples") or []
            ids=[v.get("model") if isinstance(v,dict) else v for v in examples]
        if title=="Generate Music" and family=="Suno":
            for variant_name in (props.get("model",{}).get("enum") or []):
                if variant_name in ENABLED_SUNO:
                    name={"V6":"Suno V6","V6_MINI":"Suno V6 Mini","V6_WILD":"Suno V6 Wild"}[variant_name]
                    yield ("suno/"+variant_name.lower(), {
                        "category":"music", "family":family, "name":name, "task":"Text zu Musik",
                        "url":url.removesuffix(".md"), "max":3000, "promptField":"prompt", "promptRequired":True,
                        "fields":{"instrumental":["Instrumental","boolean",[],False,{"required":True}]},
                        "references":{}, "pricing":None, "providerModel":"ai-music-api/generate",
                        "fixed":{"model":variant_name,"custom_mode":False},
                    })
            return
        if category=="music" and ("extend" in title.lower() or any(key in required for key in ("task_id","audio_id","music_id","persona_id"))):
            continue
        prompt_key=next((k for k in ("prompt","text","text_prompt") if props.get(k,{}).get("type")=="string"),"")
        prompt=props.pop(prompt_key,{})
        missing=set()
        controls={}
        references={}
        for key,spec in props.items():
            if not isinstance(spec,dict):
                if key in required: missing.add(key)
                continue
            if key in HIDDEN or not re.fullmatch(r"[a-zA-Z0-9_]{1,70}",key):
                if key in required: missing.add(key)
                continue
            media=reference(key,spec,category)
            if media:
                references[key]=media | {"required":key in required}
            elif not is_media_field(key,spec) and (control:=field(key,spec,key in required)):
                controls[key]=control
            elif key in required:
                missing.add(key)
        if not prompt_key and not references:
            continue
        if missing or ("task_id" in required and category=="video" and not references):
            continue
        for model in ids:
            if not isinstance(model,str) or not re.fullmatch(r"[A-Za-z0-9_.\-/]{1,100}",model):
                continue
            name=re.sub(r"^(Google|Bytedance|ByteDance)\s*[-–:]\s*","",title)
            if len(ids)>1:
                name += " · " + model.rsplit("/",1)[-1].replace("_"," ")
            task={"image":"Bild erstellen oder bearbeiten","video":"Video erstellen oder bearbeiten",
                  "audio":"Audio erstellen oder bearbeiten","music":"Musik erstellen"}[category]
            minimum=prompt.get("minLength")
            yield (model, {"category":category,"family":family,"name":name,"task":task,"url":url.removesuffix(".md"),
                "max":min(int(prompt.get("maxLength") or 5000),20000),"promptField":prompt_key,
                "promptRequired":bool(prompt_key and (prompt_key in required or (not references and not controls))),
                "promptMin":int(minimum or 1),"fields":controls,"references":references,"pricing":None,"providerModel":model,
            })

def generate(entries, cache):
    def open_doc(entry):
        url=entry[-1]
        if cache:
            path=cache/(sha256(url.encode()).hexdigest()+".md")
            return entry,path.read_text(encoding="utf-8")
        return entry,read(url)
    models={}
    index=[]
    with ThreadPoolExecutor(max_workers=10) as pool:
        for entry,doc in pool.map(open_doc,entries):
            category,family,name,url=entry
            family=family.split(" > ")[0]
            variants=list(build(entry,doc))
            for model,details in variants:
                models.setdefault(model,details)
                index.append({"name":details["name"],"family":family,"category":category,"url":details["url"],"id":model})
            if not variants:
                index.append({"name":name,"family":family,"category":category,"url":url.removesuffix(".md")})
    unique={e.get("id",e["url"]):e for e in index}
    return {"models":models,"index":sorted(unique.values(),key=lambda value:(value["family"].casefold(),value["name"].casefold()))}

if __name__=="__main__":
    cache=Path(sys.argv[1]) if len(sys.argv)>1 else None
    entries=json.loads((cache/"index.json").read_text()) if cache else list(documented_entries(read(INDEX)))
    catalog=generate(entries,cache)
    if len(catalog["index"])<150 or len(catalog["models"])<100:
        raise SystemExit("Unexpectedly incomplete KIE catalogue.")
    # Keep one record per line so changes to a provider schema are easy to review.
    packed=lambda value:json.dumps(value,ensure_ascii=False,separators=(",",":"))
    model_lines=",\n".join(f"{packed(key)}:{packed(value)}" for key,value in sorted(catalog["models"].items()))
    index_lines=",\n".join(map(packed,catalog["index"]))
    (ROOT/"gdai/catalog.json").write_text('{"models":{\n'+model_lines+'\n},"index":[\n'+index_lines+'\n]}\n',encoding="utf-8")
    print(f"{len(catalog['index'])} entries, {len(catalog['models'])} usable model schemas.")
