"""Switch only the verified GD data directory; source and target receive reversible HTTP maintenance locks."""
import argparse
import hmac
import json
import os
import posixpath as p
import re
import stat
import time
import urllib.error
import urllib.request
import uuid
from stage_netcup_data import (
    DEST_ROOT, connect, digest_remote, inventory, source_root_path
)

STAGE_NAME = 'migration-data-b7904bd40d4d49909faf20905664f8a0'
LOCK = b'# GD migration maintenance 20261229\nRewriteEngine On\nRewriteRule ^ - [R=503,L]\n'
SOURCE_BACKUP = '.gd-migration-source-20261229.htaccess.bak'
TARGET_BACKUP = '.gd-migration-target-20261229.htaccess.bak'
SOURCE_URL = 'https://geringdigital.de'
PREVIEW_URL = 'https://hosting257326.a9814.netcup.net'


def read_file(sftp, path, limit=2*1024**2):
    meta = sftp.lstat(path)
    if not stat.S_ISREG(meta.st_mode) or not 1 <= meta.st_size <= limit:
        raise RuntimeError('Expected bounded regular file missing')
    with sftp.open(path, 'rb') as f:
        body = f.read(limit+1)
    if len(body) != meta.st_size:
        raise RuntimeError('File changed during read')
    return body


def exists(sftp, path):
    try:
        sftp.lstat(path)
        return True
    except FileNotFoundError:
        return False


def write_new(sftp, path, body, mode=0o600):
    with sftp.open(path, 'wx') as f:
        sftp.chmod(path, mode)
        f.write(body)
    if not hmac.compare_digest(body, read_file(sftp, path)):
        raise RuntimeError('New file did not verify')


def private_dir(sftp, path):
    meta = sftp.lstat(path)
    if not stat.S_ISDIR(meta.st_mode) or stat.S_IMODE(meta.st_mode) != 0o700:
        raise RuntimeError('Expected private directory missing')


def protected_data_rules(sftp, path):
    body = read_file(sftp, path)
    if not re.search(rb'(?im)^\s*(Require\s+all\s+denied|Deny\s+from\s+all)\s*$', body):
        raise RuntimeError('Existing data protection must be reviewed')
    return body


def lock(sftp, root, backup, temp_dir):
    ht = p.join(root, '.htaccess')
    original = read_file(sftp, ht)
    if LOCK in original or exists(sftp, backup):
        raise RuntimeError('Previous migration lock or backup exists; review required')
    write_new(sftp, backup, original)
    mode = stat.S_IMODE(sftp.lstat(ht).st_mode)
    tmp = p.join(temp_dir, '.gd-lock-' + uuid.uuid4().hex + '.bak')
    write_new(sftp, tmp, LOCK+original, mode)
    # No non-atomic fallback: original remains in place if server refuses.
    sftp.posix_rename(tmp, ht)
    if not hmac.compare_digest(read_file(sftp, ht), LOCK+original):
        raise RuntimeError('Maintenance lock did not verify')


def unlock(sftp, root, backup, temp_dir):
    ht = p.join(root, '.htaccess')
    if not exists(sftp, backup):
        return
    original = read_file(sftp, backup)
    current = read_file(sftp, ht)
    if hmac.compare_digest(current, original):
        return
    if not hmac.compare_digest(current, LOCK+original):
        raise RuntimeError('Lock differs from expected; no overwrite')
    mode = stat.S_IMODE(sftp.lstat(ht).st_mode)
    tmp = p.join(temp_dir, '.gd-unlock-' + uuid.uuid4().hex + '.bak')
    write_new(sftp, tmp, original, mode)
    sftp.posix_rename(tmp, ht)
    if not hmac.compare_digest(read_file(sftp, ht), original):
        raise RuntimeError('Restored configuration did not verify')


def status(url):
    request = urllib.request.Request(url, headers={'Cache-Control': 'no-cache', 'User-Agent': 'GD-migration-check/1.0'})
    try:
        with urllib.request.urlopen(request, timeout=15) as result:
            return result.status
    except urllib.error.HTTPError as error:
        return error.code


def locked_site(base):
    for path in ('/', '/gdai/', '/dau-to-pro/'):
        if status(base + path + '?gd_migration=' + uuid.uuid4().hex) != 503:
            raise RuntimeError('Maintenance HTTP 503 not verified on all checked paths')


def verify_inventory(sftp, root, files, manifest=False, hashes=True):
    before = inventory(sftp, root)
    actual = dict(before)
    if manifest:
        actual.pop('migration-manifest.json', None)
    if actual.keys() != files.keys():
        raise RuntimeError('File inventory differs from verified staging')
    for i, (name, record) in enumerate(sorted(files.items()), 1):
        if not re.fullmatch('[0-9a-f]{64}', record['sha256']) or actual[name][0] != record['bytes']:
            raise RuntimeError('File size or checksum metadata differs')
        if hashes and digest_remote(sftp, p.join(root,name)) != record['sha256']:
            raise RuntimeError('File checksum differs; new staging required')
        if i % 25 == 0:
            print(f'Checked {i} of {len(files)} files', flush=True)
    if inventory(sftp,root) != before:
        raise RuntimeError('File inventory changed during verification')
    return before


def restore_target(target, active, backup, parent):
    if not exists(target, backup):
        return
    if exists(target, active):
        current = p.join(parent, 'data-candidate-retained-' + uuid.uuid4().hex)
        target.rename(active, current)
    target.rename(backup, active)
    private_dir(target, active)


def activate(source, target, root):
    parent = p.dirname(DEST_ROOT)
    stage = p.join(parent, STAGE_NAME)
    active = p.join(DEST_ROOT,'data')
    source_data = p.join(root,'data')
    for sftp, base in ((source,root),(target,DEST_ROOT)):
        for marker in ('index.php','lib.php','dau-to-pro'):
            sftp.stat(p.join(base,marker))
    private_dir(target,stage)
    private_dir(target,active)
    protected_data_rules(source,p.join(source_data,'.htaccess'))
    active_rules = protected_data_rules(target,p.join(active,'.htaccess'))
    deploy_manifest = read_file(target,p.join(active,'.gd-deploy-manifest.json'))
    manifest = json.loads(read_file(target,p.join(stage,'migration-manifest.json')))
    if manifest.get('status') != 'verified-staging-only':
        raise RuntimeError('Staging not verified')
    files = manifest['files']
    if not {'site.sqlite','bewerbungen-private.sqlite','homework-private.sqlite','.gd-deploy-manifest.json'} <= files.keys():
        raise RuntimeError('Required staged files missing')
    key_dir = p.join(parent,'gdai-private')
    private_dir(target,key_dir)
    key_meta = target.lstat(p.join(key_dir,'kie.key'))
    if not stat.S_ISREG(key_meta.st_mode) or stat.S_IMODE(key_meta.st_mode) != 0o600 or key_meta.st_size != 33:
        raise RuntimeError('Verified private GD AI configuration missing')
    source_backup = p.join(source_data,SOURCE_BACKUP)
    target_backup = p.join(parent,TARGET_BACKUP)
    if exists(source,source_backup) or exists(target,target_backup):
        raise RuntimeError('Previous migration lock backup exists; review before rerun')
    # Full target verification occurs before any downtime.
    verify_inventory(target,stage,files,manifest=True)
    verify_inventory(source,source_data,files,hashes=False)
    metadata = p.join(parent,'migration-cutover-metadata-' + uuid.uuid4().hex)
    target.mkdir(metadata,0o700)
    target.chmod(metadata,0o700)
    private_dir(target,metadata)
    old = p.join(parent,'data-before-cutover-' + uuid.uuid4().hex)
    swapped = False
    source_attempted = False
    target_attempted = False
    complete = False
    try:
        source_attempted = True
        lock(source,root,source_backup,source_data)
        locked_site(SOURCE_URL)
        # Allow in-flight requests to finish before hashing the frozen source.
        time.sleep(20)
        source_inv = verify_inventory(source,source_data,files)
        locked_site(SOURCE_URL)
        if inventory(source,source_data) != source_inv:
            raise RuntimeError('Source changed after maintenance check')
        target_attempted = True
        lock(target,DEST_ROOT,target_backup,metadata)
        locked_site(PREVIEW_URL)
        # Preserve provider-specific deployment metadata and original target protection.
        for name in ('.htaccess','.gd-deploy-manifest.json','migration-manifest.json'):
            target.rename(p.join(stage,name),p.join(metadata,name))
        write_new(target,p.join(stage,'.htaccess'),active_rules)
        write_new(target,p.join(stage,'.gd-deploy-manifest.json'),deploy_manifest)
        if inventory(source,source_data) != source_inv:
            raise RuntimeError('Source changed just before activation')
        target.rename(active,old)
        swapped = True
        target.rename(stage,active)
        private_dir(target,active)
        if not hmac.compare_digest(read_file(target,p.join(active,'.htaccess')),active_rules):
            raise RuntimeError('Target data protection differs')
        unlock(target,DEST_ROOT,target_backup,metadata)
        for path in ('/','/gdai/','/dau-to-pro/'):
            if status(PREVIEW_URL+path+'?gd_migration='+uuid.uuid4().hex) != 200:
                raise RuntimeError('Target smoke test failed')
        locked_site(SOURCE_URL)
        complete = True
        print('Target data activated; old data retained at',old,flush=True)
        print('Source HTTP maintenance remains active until DNS switch or rollback.',flush=True)
    finally:
        if not complete:
            try:
                if swapped or exists(target,old):
                    restore_target(target,active,old,parent)
            finally:
                try:
                    if target_attempted:
                        unlock(target,DEST_ROOT,target_backup,metadata)
                finally:
                    if source_attempted:
                        unlock(source,root,source_backup,source_data)
                    print('Cutover did not complete; attempted automatic rollback. Check both sites.',flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=('activate','restore-source'))
    args = parser.parse_args()
    root = source_root_path(os.environ['STRATO_REMOTE_PATH'])
    if os.environ['NETCUP_REMOTE_PATH'].strip().rstrip('/') != DEST_ROOT:
        raise RuntimeError('Unexpected destination root')
    if args.mode == 'restore-source':
        # Recovery must work even when netcup is unavailable.
        with connect('STRATO') as a, a.open_sftp() as source:
            data = p.join(root,'data')
            unlock(source,root,p.join(data,SOURCE_BACKUP),data)
        print('Source configuration restored or already original. Do not run after DNS move.')
        return
    with connect('STRATO') as a, connect('NETCUP') as b:
        with a.open_sftp() as source, b.open_sftp() as target:
            activate(source,target,root)


if __name__ == '__main__':
    main()
