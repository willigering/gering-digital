"""Read STRATO data and verify an isolated netcup staging copy. Never activate it."""
import hashlib
import io
import json
import os
from pathlib import Path
import posixpath
import sqlite3
import stat
import tempfile
import uuid

DEST_ROOT = '/hosting257326.a9814.netcup.net/httpdocs'
ARCHIVES = ('.zip', '.tar', '.gz', '.tgz', '.bak', '.backup')
LIMIT = 2 * 1024**3


def inventory(sftp, root, relative=''):
    result = {}
    for entry in sftp.listdir_attr(posixpath.join(root, relative)):
        name = entry.filename
        if name in ('.', '..') or '/' in name or '\\' in name:
            raise RuntimeError('Unsafe source filename')
        path = posixpath.join(relative, name)
        if stat.S_ISLNK(entry.st_mode):
            raise RuntimeError('Source contains a symbolic link; review required')
        if stat.S_ISDIR(entry.st_mode):
            result.update(inventory(sftp, root, path))
        elif stat.S_ISREG(entry.st_mode):
            if name.lower().endswith(ARCHIVES):
                continue
            if name.endswith(('-wal', '-journal')) and entry.st_size:
                raise RuntimeError('Active SQLite journal; consistent snapshot required')
            if name.endswith(('-wal', '-shm', '-journal')) or name == '.htaccess':
                continue
            if entry.st_size > LIMIT:
                raise RuntimeError('Source file exceeds migration limit')
            result[path] = (entry.st_size, entry.st_mtime)
        else:
            raise RuntimeError('Source contains a special file')
    if sum(size for size, _ in result.values()) > LIMIT:
        raise RuntimeError('Source data exceeds migration limit')
    return result


def digest_remote(sftp, path):
    digest = hashlib.sha256()
    with sftp.open(path, 'rb') as handle:
        # Pipeline reads while bounding outstanding requests (Paramiko >= 3.4).
        handle.prefetch(file_size=sftp.stat(path).st_size, max_concurrent_requests=32)
        while chunk := handle.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def verify_sqlite(path):
    with sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True) as db:
        if db.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
            raise RuntimeError('SQLite integrity check failed')


def stage_data(source, target, source_root, stage_root, local_root):
    """Only writes to the new, private stage_root; existing directories are refused."""
    source_data = posixpath.join(source_root, 'data')
    print('Inventorying source data', flush=True)
    before = inventory(source, source_data)
    print(f'Inventory: {len(before)} files, {sum(size for size, _ in before.values())} bytes', flush=True)
    if not {'site.sqlite', 'bewerbungen-private.sqlite', 'homework-private.sqlite'} <= before.keys():
        raise RuntimeError('Required source databases missing')
    # mkdir deliberately fails if a previous staging directory exists.
    target.mkdir(stage_root, mode=0o700)
    target.chmod(stage_root, 0o700)
    directories = {stage_root}
    manifest = {}
    for index, (relative, (size, mtime)) in enumerate(sorted(before.items()), 1):
        print(f'Staging file {index}/{len(before)} ({size} bytes)', flush=True)
        local = local_root / relative
        local.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        remote_source = posixpath.join(source_data, relative)
        source.get(remote_source, str(local), max_concurrent_prefetch_requests=32)
        local.chmod(0o600)
        digest = hashlib.sha256(local.read_bytes()).hexdigest()
        current = source.stat(remote_source)
        if local.stat().st_size != size or (current.st_size, current.st_mtime) != (size, mtime):
            raise RuntimeError('Source changed during download; run staging again')
        if relative.lower().endswith(('.sqlite', '.sqlite3', '.db')):
            verify_sqlite(local)
            if digest_remote(source, remote_source) != digest:
                raise RuntimeError('Source database changed during snapshot')
        destination = posixpath.join(stage_root, relative)
        current_dir = stage_root
        for part in relative.split('/')[:-1]:
            current_dir = posixpath.join(current_dir, part)
            if current_dir not in directories:
                target.mkdir(current_dir, mode=0o700)
                target.chmod(current_dir, 0o700)
                directories.add(current_dir)
        target.put(str(local), destination, confirm=True)
        target.chmod(destination, 0o600)
        if digest_remote(target, destination) != digest:
            raise RuntimeError('Target checksum mismatch; do not activate staging')
        manifest[relative] = {'bytes': size, 'sha256': digest}
    if inventory(source, source_data) != before:
        raise RuntimeError('Source inventory changed; staging is incomplete')
    for name, body in {
        '.htaccess': b'Require all denied\n',
        'migration-manifest.json': json.dumps({'status': 'verified-staging-only', 'files': manifest}, sort_keys=True).encode(),
    }.items():
        path = posixpath.join(stage_root, name)
        target.putfo(io.BytesIO(body), path, confirm=True)
        target.chmod(path, 0o600)
    return len(manifest), sum(item['bytes'] for item in manifest.values())


def connect(prefix):
    import paramiko
    required = ('HOST', 'USER', 'KNOWN_HOSTS') + (('PASSWORD',) if prefix == 'STRATO' else ('SSH_KEY',))
    missing = [prefix + '_' + key for key in required if not os.environ.get(prefix + '_' + key, '').strip()]
    if missing:
        raise RuntimeError('Missing GitHub Secrets: ' + ', '.join(missing))
    ssh = paramiko.SSHClient()
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8') as known:
        known.write(os.environ[prefix + '_KNOWN_HOSTS'].strip() + '\n')
        known.flush()
        ssh.load_host_keys(known.name)
    ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
    credentials = {'password': os.environ['STRATO_PASSWORD']} if prefix == 'STRATO' else {
        'pkey': paramiko.Ed25519Key.from_private_key(io.StringIO(os.environ['NETCUP_SSH_KEY']), password=os.environ.get('NETCUP_KEY_PASSPHRASE') or None)}
    ssh.connect(hostname=os.environ[prefix + '_HOST'].strip(), port=int(os.environ.get(prefix + '_PORT') or 22),
                username=os.environ[prefix + '_USER'], allow_agent=False, look_for_keys=False,
                timeout=25, **credentials)
    return ssh


def source_root_path(value):
    value = value.strip()
    if not value.startswith('/') or '..' in value.split('/'):
        raise RuntimeError('Invalid STRATO source root')
    return value.rstrip('/') or '/'


def main():
    source_root = source_root_path(os.environ.get('STRATO_REMOTE_PATH', ''))
    if os.environ.get('NETCUP_REMOTE_PATH', '').strip().rstrip('/') != DEST_ROOT:
        raise RuntimeError('Unexpected netcup destination')
    with connect('STRATO') as source_ssh, connect('NETCUP') as target_ssh:
        with source_ssh.open_sftp() as source, target_ssh.open_sftp() as target:
            for sftp, root in ((source, source_root), (target, DEST_ROOT)):
                for marker in ('index.php', 'lib.php', 'dau-to-pro'):
                    sftp.stat(posixpath.join(root, marker))
            # Sibling of httpdocs, never a public website path. Unique per attempt.
            stage = posixpath.join(posixpath.dirname(DEST_ROOT), 'migration-data-' + uuid.uuid4().hex)
            with tempfile.TemporaryDirectory(prefix='gd-migration-') as temp:
                count, size = stage_data(source, target, source_root, stage, Path(temp))
            print(f'Verified staging: {count} files, {size} bytes. Active databases unchanged.', flush=True)
            print('Private staging directory:', stage)


if __name__ == '__main__':
    main()
