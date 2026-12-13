"""Build the self-contained HomeWork worksheet, without external assets."""
from pathlib import Path
from html import escape
import json,runpy
base=Path(__file__).resolve().parent
root=base.parents[1]
tasks=runpy.run_path(str(base/'tasks.py'))['tasks']
lessons=runpy.run_path(str(base/'lessons.py'))['lessons']
from collections import Counter
assert Counter(t['cat'] for t in tasks)==dict(Syntax=25,Methoden=35,Klassen=25,Schleifen=35,Schreibtischtests=30,Probeklausuren=30)
nav=''.join(f'<button type="button" data-lesson="{i}">{i+1:02} {escape(name)}</button>' for i,(name,_,_) in enumerate(lessons))
body=''.join(f'<section class="lesson" id="lesson-{i}" hidden><p class="eyebrow">{escape(name)}</p><h2>{escape(title)}</h2>{text}<button class="primary jump" type="button">Jetzt üben →</button></section>' for i,(name,title,text) in enumerate(lessons))
fields=''.join(f'<div class="answer-store" id="store-{t["id"]}" hidden><label for="answer-{t["id"]}">Deine Antwort</label><textarea rows="5" spellcheck="false" id="answer-{t["id"]}"></textarea><label for="notes-{t["id"]}">Notizen zum Ablauf (freiwillig)</label><textarea rows="3" id="notes-{t["id"]}"></textarea><label><input id="done-{t["id"]}" type="checkbox"> Bearbeitet und verstanden</label><input type="text" hidden id="trace-{t["id"]}" aria-label="Gespeicherte Schreibtischtest-Tabelle"></div>' for t in tasks)
source=(base/'template.html').read_text()
for key,value in {'NAV':nav,'LESSONS':body,'FIELDS':fields,'DATA':json.dumps(tasks,ensure_ascii=False).replace('</','<\\/'),'CATEGORIES':''.join(f'<option>{escape(c)}</option>' for c in dict.fromkeys(t['cat'] for t in tasks))}.items():source=source.replace('__'+key+'__',value)
(root/'homework-lessons/klausur-syntax.html').write_text(source)
print(f'Built {len(tasks)} tasks and {len(lessons)} lessons.')
