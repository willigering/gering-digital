#!/usr/bin/env python3
"""STRATO-Deploy per SFTP: laedt nur Website-Dateien hoch, deren Inhalt sich geaendert hat.

Wird von .github/workflows/deploy-strato.yml aufgerufen. Die Auswahl der Dateien
(nur getrackte Dateien, Ausschluss von data/, uploads/, Datenbanken, Secrets ...)
entspricht exakt dem bisherigen Inline-Skript.

Inkrementell:
- Nach jedem Deploy liegt unter <remote>/data/.gd-deploy-manifest.json eine Liste
  aller Deploy-Dateien mit Groesse, SHA-256 und Remote-Zeitstempel des zuletzt hochgeladenen Inhalts.
  data/ ist per .htaccess gesperrt und wird selbst nie als Website-Datei deployt.
- Beim naechsten Deploy werden nur Dateien hochgeladen, die im Manifest fehlen,
  deren Groesse/SHA-256 abweicht oder die auf dem Server fehlen bzw. eine andere
  Groesse oder einen anderen Zeitstempel haben.
- Waehrend des Uploads wird der Fortschritt regelmaessig im Manifest gesichert,
  damit ein abgebrochener Deploy beim naechsten Lauf fortgesetzt wird.
- Fehlt das Manifest oder ist es unlesbar, werden alle Dateien hochgeladen.
  STRATO_FULL_UPLOAD=true erzwingt ebenfalls einen vollstaendigen Upload.

Geloescht wird weiterhin ausschliesslich, was in
automation/strato-remove-paths.txt steht und in ALLOWED_REMOVE freigegeben ist.
"""
import hashlib
import io
import json
import os
import pathlib
import posixpath
import signal
import stat as statmod
import subprocess
import sys
import tempfile
import time

MANIFEST_VERSION = 2
MANIFEST_RELATIVE = 'data/.gd-deploy-manifest.json'
CHECKPOINT_FILES = 25
CHECKPOINT_SECONDS = 20


def log(*args):
    print(*args, flush=True)


def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as handle:
        while chunk := handle.read(1 << 20):
            digest.update(chunk)
    return digest.hexdigest()


def truthy(value):
    return str(value or '').strip().lower() in ('1', 'true', 'yes', 'on')


def collect_deploy_files(provider='STRATO'):
    # Never upload application-generated content, account data, or secrets.
    blocked_dirs = {'data', 'uploads', 'runtime', 'node_modules', '.git',
                    '.github', 'tests', 'test', '__pycache__', 'vendor'}
    if provider == 'NETCUP':
        blocked_dirs.update({'myground', 'netrix', 'tick-it'})
    blocked_suffixes = ('.sqlite', '.sqlite3', '.db', '.bak', '.log', '.sql',
                        '.pem', '.key', '.p12', '.pfx', '.zip', '.tar', '.gz')
    allowed_suffixes = {'.php', '.html', '.htm', '.css', '.js', '.mjs',
                        '.json', '.png', '.jpg', '.jpeg', '.webp',
                        '.svg', '.gif', '.ico', '.woff', '.woff2',
                        '.ttf', '.otf', '.txt', '.xml', '.webmanifest',
                        '.map', '.wasm', '.mp4', '.mp3', '.wav', '.ogg', '.m4a'}
    tracked = subprocess.check_output(['git', 'ls-files', '-z']).split(b'\0')
    deploy_files = []
    for raw in tracked:
        if not raw:
            continue
        relative = pathlib.PurePosixPath(os.fsdecode(raw))
        parts = relative.parts
        if (relative.is_absolute() or '..' in parts
                or any(p in blocked_dirs or p.lower().endswith('uploads') for p in parts[:-1])
                or any(p.startswith('.') for p in parts[:-1])
                or parts[-1].startswith('.env')
                or parts[-1].lower().endswith(blocked_suffixes)):
            continue
        if relative.suffix.lower() not in allowed_suffixes and relative.name != '.htaccess':
            continue
        path = pathlib.Path(*parts)
        if not path.is_file() or path.is_symlink():
            continue
        deploy_files.append((path, relative.as_posix()))

    # Runtime-built, pinned, self-hosted library. Never load third-party JS
    # directly on pages handling private application documents.
    pdf_editor = pathlib.Path('assets/lib/pdf-lib.min.js')
    if not pdf_editor.is_file() or pdf_editor.stat().st_size < 100000:
        raise SystemExit('PDF library missing; refusing broken application deployment')
    if not any(relative == pdf_editor.as_posix() for _, relative in deploy_files):
        deploy_files.append((pdf_editor, pdf_editor.as_posix()))

    # The NERD FM MP3 is losslessly assembled above from tracked parts; deploy it
    # alongside the tracked files while keeping the parts off the public server.
    assembled_audio = pathlib.Path('dau-to-pro/audio/nerd-fm/deja-vu.mp3')
    if assembled_audio.is_file() and not any(relative == assembled_audio.as_posix() for _, relative in deploy_files):
        deploy_files.append((assembled_audio, assembled_audio.as_posix()))

    # Install additive XP dependencies before PHP entry points can reference them.
    # The compatibility guard in xp_lib.php lets old/new achievement code coexist during upload.
    first = ['module_release_lib.php', 'xp-config.json', 'xp_lib.php', 'lib.php',
             'dau-to-pro/profiles.js', 'dau-to-pro/progress-panels.php',
             'dau-to-pro/api/profile.php']
    priority = {name: i for i, name in enumerate(first)}
    deploy_files.sort(key=lambda item: (priority.get(item[1], len(first)), item[1]))

    if not deploy_files:
        raise SystemExit('No deployable website files found; refusing empty deployment')
    return deploy_files


# Optional, explicit removals. The upload itself never deletes.
# Only paths in this allowlist may be removed, never account data.
ALLOWED_REMOVE = {
    'assets/avatars',
    'avatar_lib.php',
    'dau-to-pro/avatar.php',
    'dau-to-pro/avatar.css',
    'dau-to-pro/avatar-editor.js',
    'dau-to-pro/api/avatar.php',
    'tools/avatar-pipeline',
    'zombies/music/groove1.mp3',
    'zombies/music/groove2.mp3',
    'zombies/music/groove3.mp3',
    'zombies/music/groove4.mp3',
    'zombies/music/groove5.mp3',
    'zombies/music/groove6.mp3',
    'zombies/music/groove7.mp3',
    'zombies/music/groove8.mp3',
}


def allowed_remove(rel):
    rel = posixpath.normpath(rel).lstrip('/')
    if not rel or rel.startswith('../') or rel == '..' or rel.startswith('/'):
        return False
    parts = rel.split('/')
    if '..' in parts or rel.startswith('/') or any(part.startswith('.') and part not in ('.htaccess',) for part in parts):
        return False
    blocked = {'data', 'uploads', 'runtime', 'node_modules', '.git', '.github', 'tests', 'test', 'vendor'}
    if any(part in blocked or part.lower().endswith('uploads') for part in parts):
        return False
    return rel in ALLOWED_REMOVE or any(rel.startswith(prefix + '/') for prefix in ALLOWED_REMOVE)


class Deployer:
    def __init__(self, sftp, remote_root):
        self.sftp = sftp
        self.remote_root = remote_root
        self.directories = set()
        self.manifest_path = posixpath.join(remote_root, MANIFEST_RELATIVE)

    # -- helpers -----------------------------------------------------------
    def remote(self, relative):
        return posixpath.join(self.remote_root, relative)

    def stat_or_none(self, path):
        try:
            return self.sftp.stat(path)
        except FileNotFoundError:
            return None
        except IOError as error:
            # paramiko meldet fehlende Dateien je nach Serverversion als IOError.
            if getattr(error, 'errno', None) == 2 or 'No such file' in str(error):
                return None
            raise

    def ensure_parent_dirs(self, relative):
        parent = posixpath.dirname(self.remote(relative))
        if parent in self.directories:
            return
        current = self.remote_root
        for component in relative.split('/')[:-1]:
            current = posixpath.join(current, component)
            if current not in self.directories:
                if self.stat_or_none(current) is None:
                    self.sftp.mkdir(current)
                self.directories.add(current)

    # -- manifest ----------------------------------------------------------
    def load_manifest(self):
        """Return (files dict, note). files is None when a full upload is needed."""
        try:
            with self.sftp.open(self.manifest_path, 'rb') as handle:
                raw = handle.read()
        except (FileNotFoundError, IOError) as error:
            if isinstance(error, FileNotFoundError) or getattr(error, 'errno', None) == 2 or 'No such file' in str(error):
                return None, 'no manifest on server'
            raise
        try:
            data = json.loads(raw.decode('utf-8'))
            if data.get('version') != MANIFEST_VERSION or not isinstance(data.get('files'), dict):
                return None, 'manifest has unknown format'
            files = {}
            for name, entry in data['files'].items():
                if (isinstance(entry, list) and len(entry) == 3
                        and isinstance(entry[0], int) and isinstance(entry[1], str)
                        and isinstance(entry[2], int)):
                    files[name] = tuple(entry)
            return files, 'manifest loaded'
        except (ValueError, AttributeError, UnicodeDecodeError):
            return None, 'manifest unreadable'

    def save_manifest(self, files, complete):
        body = json.dumps({
            'version': MANIFEST_VERSION,
            'complete': bool(complete),
            'updated': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
            'commit': os.environ.get('GITHUB_SHA', ''),
            'files': {name: list(entry) for name, entry in sorted(files.items())},
        }, sort_keys=True).encode('utf-8')
        data_dir = posixpath.dirname(self.manifest_path)
        # Never write deployment state into an unprotected directory.
        if self.stat_or_none(data_dir) is None:
            self.sftp.mkdir(data_dir)
        guard = posixpath.join(data_dir, '.htaccess')
        if self.stat_or_none(guard) is None:
            self.sftp.putfo(io.BytesIO(b'Require all denied\n'), guard, confirm=True)
        with self.sftp.open(guard, 'rb') as handle:
            rules = handle.read(65536)
        if b'Require all denied' not in rules and b'Deny from all' not in rules:
            raise RuntimeError('Deployment manifest directory is not protected')
        tmp = self.manifest_path + '.tmp'
        self.sftp.putfo(io.BytesIO(body), tmp, confirm=True)
        self.sftp.posix_rename(tmp, self.manifest_path)

    def list_remote_files(self, deploy_files):
        """List only directories containing managed files; never traverse private data."""
        wanted = {}
        for _, relative in deploy_files:
            parent, name = posixpath.split(relative)
            wanted.setdefault(parent, set()).add(name)
        found = {}
        for parent, names in wanted.items():
            try:
                entries = self.sftp.listdir_attr(self.remote(parent))
            except FileNotFoundError:
                continue
            except IOError as error:
                if getattr(error, 'errno', None) == 2:
                    continue
                raise
            for attr in entries:
                if attr.filename in names and statmod.S_ISREG(attr.st_mode or 0):
                    found[posixpath.join(parent, attr.filename)] = (attr.st_size, attr.st_mtime)
        return found

    # -- upload ------------------------------------------------------------
    def upload(self, deploy_files, force_full):
        local_state = {}
        for local, relative in deploy_files:
            local_state[relative] = (local.stat().st_size, sha256_file(local))

        previous, note = self.load_manifest()
        full = force_full or previous is None
        if force_full:
            note = 'full upload requested'
        log(f'Upload mode: {"FULL" if full else "incremental"} ({note}).')

        remote_files = None
        if not full:
            remote_files = self.list_remote_files(deploy_files)
            log(f'Listed {len(remote_files)} remote files.')

        # known = was laut Manifest sicher auf dem Server liegt (fuer Checkpoints).
        known = dict(previous or {}) if not full else {}
        to_upload = []
        for local, relative in deploy_files:
            size, digest = local_state[relative]
            if not full:
                entry = previous.get(relative)
                if (entry is not None and entry[:2] == (size, digest)
                        and remote_files.get(relative) == (size, entry[2])):
                    known[relative] = entry
                    continue
            to_upload.append((local, relative))

        log(f'{len(deploy_files)} deployable files, {len(to_upload)} to upload, '
            f'{len(deploy_files) - len(to_upload)} unchanged.')

        # Invalidate every pending path BEFORE changing any remote content.
        # A hard kill or rollback cannot accidentally trust an old same-size file.
        for _, relative in to_upload:
            known.pop(relative, None)
        if to_upload:
            self.checkpoint(known)

        uploaded = 0
        last_checkpoint = time.monotonic()
        since_checkpoint = 0
        try:
            for local, relative in to_upload:
                self.ensure_parent_dirs(relative)
                target = self.remote(relative)
                # Keep the existing file live until a complete upload can replace it.
                tmp = posixpath.join(posixpath.dirname(self.manifest_path),
                                     '.gd-deploy-' + hashlib.sha256(relative.encode()).hexdigest() + '.tmp')
                self.sftp.put(str(local), tmp, confirm=True)
                self.sftp.posix_rename(tmp, target)
                attrs = self.sftp.stat(target)
                if attrs.st_size != local_state[relative][0] or attrs.st_mtime is None:
                    raise RuntimeError('Remote verification failed: ' + relative)
                known[relative] = (*local_state[relative], attrs.st_mtime)
                uploaded += 1
                since_checkpoint += 1
                log('Uploaded:', relative)
                if (since_checkpoint >= CHECKPOINT_FILES
                        or time.monotonic() - last_checkpoint >= CHECKPOINT_SECONDS):
                    self.checkpoint(known)
                    since_checkpoint = 0
                    last_checkpoint = time.monotonic()
        except BaseException:
            # Abbruch (Fehler, Timeout-Signal): Fortschritt sichern, dann weiterreichen.
            try:
                self.checkpoint(known)
                log(f'Upload interrupted after {uploaded} uploads; progress saved to manifest.')
            except BaseException as error:  # noqa: BLE001
                log('Could not save progress manifest:', error)
            raise

        # Endgueltiges Manifest: nur Dateien dieses Deploys. Aus dem Repo entfernte
        # Dateien bleiben auf dem Server (wie bisher), verschwinden aber aus dem Manifest.
        final = {relative: known[relative] for _, relative in deploy_files}
        self.save_manifest(final, complete=True)
        log(f'Uploaded {uploaded} files, skipped {len(deploy_files) - uploaded} unchanged files.')
        return uploaded

    def checkpoint(self, known):
        self.save_manifest(known, complete=False)

    # -- unchanged trailing steps -----------------------------------------
    def activate_modules(self):
        # Publish the activation receipt LAST, atomically. Partial uploads never activate modules.
        manifest_path = pathlib.Path('lernmodule/manifest.json')
        manifest = json.loads(manifest_path.read_text())
        release_files = ['manifest.json'] + [m['file'] for m in manifest['modules']]
        receipt = json.dumps({'files': {
            name: hashlib.sha256((pathlib.Path('lernmodule') / name).read_bytes()).hexdigest()
            for name in release_files
        }}, sort_keys=True).encode()
        release_target = self.remote('lernmodule/release.json')
        self.sftp.putfo(io.BytesIO(receipt), release_target + '.tmp', confirm=True)
        self.sftp.posix_rename(release_target + '.tmp', release_target)
        log('Activated complete learning-module release.')

    def write_turn_credentials(self):
        # Rüdiger-Spiel: TURN-Zugang aus den Secrets in den gesperrten Datenordner schreiben.
        # Die Datei ist nie im Repo und beginnt mit einem PHP-Abbruch.
        turn_id = os.environ.get('CF_TURN_ID', '').strip()
        turn_key = os.environ.get('CF_TURN_KEY', '').strip()
        if turn_id and turn_key:
            turn_dir = self.remote('speed/data')
            if self.stat_or_none(turn_dir) is None:
                self.sftp.mkdir(turn_dir)
            self.sftp.putfo(io.BytesIO(b'Require all denied\n'), posixpath.join(turn_dir, '.htaccess'), confirm=True)
            body = '<?php http_response_code(403); exit; ?>\n' + json.dumps({'id': turn_id, 'key': turn_key})
            turn_target = posixpath.join(turn_dir, 'turn.php')
            self.sftp.putfo(io.BytesIO(body.encode()), turn_target + '.tmp', confirm=True)
            self.sftp.posix_rename(turn_target + '.tmp', turn_target)
            log('Wrote TURN credentials for speed/.')

    def write_openai_credentials(self):
        # SharpLab KI-Hilfe: OpenAI-Schlüssel aus dem Secret in den gesperrten Datenordner schreiben.
        # Die Datei ist nie im Repo und beginnt mit einem PHP-Abbruch. Ohne Secret bleibt die KI-Hilfe aus.
        ki_key = os.environ.get('OPENAI_API_KEY', '').strip()
        if ki_key:
            ki_dir = self.remote('sharplab/data')
            if self.stat_or_none(ki_dir) is None:
                self.sftp.mkdir(ki_dir)
            self.sftp.putfo(io.BytesIO(b'Require all denied\n'), posixpath.join(ki_dir, '.htaccess'), confirm=True)
            ki_body = '<?php http_response_code(403); exit; ?>\n' + json.dumps({'key': ki_key, 'model': os.environ.get('OPENAI_MODEL', '').strip()})
            ki_target = posixpath.join(ki_dir, 'ki.php')
            self.sftp.putfo(io.BytesIO(ki_body.encode()), ki_target + '.tmp', confirm=True)
            self.sftp.posix_rename(ki_target + '.tmp', ki_target)
            log('Wrote OpenAI credentials for sharplab/.')

    def remove_retired_paths(self):
        sftp = self.sftp

        def remove_remote(path, rel):
            try:
                mode = sftp.stat(path).st_mode
            except OSError:
                log('Already absent:', rel)
                return 0
            n = 0
            if statmod.S_ISDIR(mode):
                for entry in sftp.listdir(path):
                    child_rel = posixpath.join(rel, entry)
                    if not allowed_remove(child_rel):
                        raise SystemExit('Refusing to delete non-allowlisted path: ' + child_rel)
                    n += remove_remote(posixpath.join(path, entry), child_rel)
                sftp.rmdir(path)
                log('Removed directory:', rel)
                n += 1
            else:
                sftp.remove(path)
                log('Removed:', rel)
                n += 1
            return n

        list_path = pathlib.Path('automation/strato-remove-paths.txt')
        removed = 0
        if list_path.is_file():
            for raw_line in list_path.read_text(encoding='utf-8').splitlines():
                line = raw_line.split('#', 1)[0].strip()
                if not line:
                    continue
                if not allowed_remove(line):
                    raise SystemExit('Refusing to delete non-allowlisted path: ' + line)
                removed += remove_remote(posixpath.join(self.remote_root, line), line)
            log(f'Removed {removed} retired website paths listed in automation/strato-remove-paths.txt.')


def connect(provider='STRATO'):
    import paramiko

    def env(name):
        return os.environ.get(provider + '_' + name, '')
    required = ('HOST', 'USER', 'REMOTE_PATH', 'KNOWN_HOSTS',
                'PASSWORD' if provider == 'STRATO' else 'SSH_KEY')
    missing = [provider + '_' + name for name in required if not env(name).strip()]
    if missing:
        raise SystemExit('Missing GitHub Secrets: ' + ', '.join(missing))
    remote_root = env('REMOTE_PATH').strip().rstrip('/') or '/'
    if not remote_root.startswith('/'):
        raise SystemExit('Remote path must be absolute')
    if provider == 'NETCUP' and remote_root != '/hosting257326.a9814.netcup.net/httpdocs':
        raise SystemExit('Unexpected netcup destination; refusing upload')
    port = int(env('PORT') or '22')
    if not 1 <= port <= 65535:
        raise SystemExit('Invalid SFTP port')
    known_file = tempfile.NamedTemporaryFile(mode='w', encoding='utf-8')
    known_file.write(env('KNOWN_HOSTS').strip() + '\n')
    known_file.flush()
    ssh = paramiko.SSHClient()
    ssh.load_host_keys(known_file.name)
    ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
    auth = {'password': env('PASSWORD')} if provider == 'STRATO' else {
        'pkey': paramiko.Ed25519Key.from_private_key(io.StringIO(env('SSH_KEY')),
                                                  password=env('KEY_PASSPHRASE') or None)}
    ssh.connect(hostname=env('HOST').strip(), port=port, username=env('USER'),
                look_for_keys=False, allow_agent=False, timeout=25, **auth)
    return ssh, known_file, remote_root


def _on_terminate(signum, frame):
    # Timeout/Abbruch durch GitHub: wie ein Fehler behandeln, damit der Fortschritt gesichert wird.
    raise SystemExit(f'Deploy terminated by signal {signum}')


def main():
    signal.signal(signal.SIGTERM, _on_terminate)
    signal.signal(signal.SIGINT, _on_terminate)
    provider = os.environ.get('GD_DEPLOY_PROVIDER', 'STRATO')
    if provider not in ('STRATO', 'NETCUP'):
        raise SystemExit('Unknown deployment provider')
    deploy_files = collect_deploy_files(provider)
    force_full = truthy(os.environ.get(provider + '_FULL_UPLOAD'))
    ssh, known_file, remote_root = connect(provider)
    try:
        sftp = ssh.open_sftp()
        try:
            sftp.stat(remote_root)  # The destination MUST already exist.
            # This account is chrooted to the website root. Verify expected site markers.
            for marker in ('index.php', 'lib.php', 'dau-to-pro'):
                sftp.stat(posixpath.join(remote_root, marker))
            deployer = Deployer(sftp, remote_root)
            deployer.upload(deploy_files, force_full)
            deployer.activate_modules()
            log(f'Deployed {len(deploy_files)} tracked website files.')
            deployer.write_turn_credentials()
            deployer.write_openai_credentials()
            if provider == 'STRATO':
                deployer.remove_retired_paths()
        finally:
            sftp.close()
    finally:
        ssh.close()
        known_file.close()


if __name__ == '__main__':
    sys.exit(main())

