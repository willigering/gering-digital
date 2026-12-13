#!/usr/bin/env python3
"""Conservative CI routing: only allowlisted, additive static game changes are isolated."""
import os
import subprocess
from pathlib import PurePosixPath

STATIC = {'.html', '.htm', '.css', '.js', '.mjs', '.json', '.png', '.jpg', '.jpeg',
          '.webp', '.svg', '.gif', '.ico', '.woff', '.woff2', '.ttf', '.otf',
          '.txt', '.xml', '.webmanifest', '.map', '.wasm', '.mp4', '.mp3',
          '.wav', '.ogg', '.m4a'}
GAMES = {'lastflight', 'zombies'}
BLOCKED = {'data', 'uploads', 'runtime', 'node_modules', 'tests', 'test', 'vendor'}

def classify(changes):
    if not changes:
        return 'full'
    scopes = set()
    for status, name in changes:
        p = PurePosixPath(name)
        if (status not in {'A', 'M'} or len(p.parts) < 2 or p.parts[0] not in GAMES
                or p.suffix.lower() not in STATIC or '..' in p.parts
                or any(x.startswith('.') or x.lower() in BLOCKED or
                       x.lower().endswith('uploads') for x in p.parts)):
            return 'full'
        scopes.add(p.parts[0])
    return scopes.pop() if len(scopes) == 1 else 'full'

def detect():
    base = os.environ.get('CI_BASE', '')
    if not base or not base.strip('0'):
        return 'full'
    try:
        subprocess.run(['git', 'merge-base', '--is-ancestor', base, 'HEAD'], check=True)
        raw = subprocess.check_output(['git', 'diff', '--name-status', '-z',
                                       '--no-renames', base, 'HEAD'])
        fields = raw.rstrip(b'\x00').split(b'\x00') if raw else []
        if len(fields) % 2:
            return 'full'
        changes = [(os.fsdecode(fields[i]), os.fsdecode(fields[i+1]))
                   for i in range(0, len(fields), 2)]
        return classify(changes)
    except (OSError, subprocess.SubprocessError):
        return 'full'

if __name__ == '__main__':
    scope = detect()
    print('CI scope:', scope)
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as out:
        print('scope=' + scope, file=out)
