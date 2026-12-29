"""Offline synthetic cutover tests; never connect to actual hosting."""
import hashlib
import json
import shutil
import sqlite3
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch, MagicMock
import sys
sys.path.insert(0,str(Path(__file__).parents[1]/'scripts'))
import activate_netcup_cutover as cut


class LocalSFTP:
    def __init__(self, base):
        self.base = base
        self.fail_replace = False
    def path(self, remote):
        return self.base / remote.lstrip('/')
    def lstat(self, remote):
        return self.path(remote).lstat()
    def stat(self, remote):
        return self.path(remote).stat()
    def listdir_attr(self, remote):
        return [SimpleNamespace(filename=x.name, st_mode=x.lstat().st_mode,
                                st_size=x.lstat().st_size, st_mtime=x.lstat().st_mtime)
                for x in self.path(remote).iterdir()]
    def mkdir(self, remote, mode):
        self.path(remote).mkdir(mode=mode)
    def chmod(self, remote, mode):
        self.path(remote).chmod(mode)
    def open(self, remote, mode):
        handle = MagicMock(wraps=self.path(remote).open('xb' if mode=='wx' else mode))
        handle.prefetch = MagicMock()
        handle.__enter__.return_value = handle
        handle.__exit__.side_effect = lambda *args: handle.close()
        return handle
    def get(self, remote, local, max_concurrent_prefetch_requests=None):
        shutil.copyfile(self.path(remote),local)
    def put(self, local, remote, confirm=True):
        shutil.copyfile(local,self.path(remote))
    def rename(self, old, new):
        if self.path(new).exists():
            raise FileExistsError(new)
        self.path(old).rename(self.path(new))
    def posix_rename(self, old, new):
        if self.fail_replace:
            raise OSError('atomic replace unavailable')
        self.path(old).replace(self.path(new))


class CutoverTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.src = LocalSFTP(Path(tmp.name)/'source')
        self.dst = LocalSFTP(Path(tmp.name)/'target')
        self.root = '/site'
        self.target = '/hosting/httpdocs'
        self.stage = '/hosting/'+cut.STAGE_NAME
        self.orig = b'RewriteEngine On\n'
        self.target_rules = b'Require all denied\n'
        self.source_rules = b'Deny from all\n'
        self.files = {name:(name+' current').encode() for name in
                      ('site.sqlite','bewerbungen-private.sqlite','homework-private.sqlite','.gd-deploy-manifest.json','changed.json','retired.json')}
        for sftp,root in ((self.src,self.root),(self.dst,self.target)):
            sftp.path(root+'/data').mkdir(parents=True,mode=0o700)
            sftp.path(root+'/dau-to-pro').mkdir()
            for marker in ('index.php','lib.php'):
                sftp.path(root+'/'+marker).write_text('test')
            sftp.path(root+'/.htaccess').write_bytes(self.orig)
        self.src.path(self.root+'/data/.htaccess').write_bytes(self.source_rules)
        self.dst.path(self.target+'/data/.htaccess').write_bytes(self.target_rules)
        self.dst.path(self.target+'/data/.gd-deploy-manifest.json').write_bytes(b'target-manifest')
        self.dst.path(self.target+'/data/site.sqlite').write_bytes(b'old-target')
        self.dst.path(self.stage).mkdir(mode=0o700)
        self.dst.path(self.stage+'/.htaccess').write_bytes(b'Require all denied\n')
        for name,body in self.files.items():
            self.src.path(self.root+'/data/'+name).write_bytes(body)
            self.dst.path(self.stage+'/'+name).write_bytes(body)
        self.dst.path(self.stage+'/migration-manifest.json').write_text(json.dumps({
            'status':'verified-staging-only','files':{name:{'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()}
                                                   for name,body in self.files.items()}}))
        self.dst.path('/hosting/gdai-private').mkdir(mode=0o700)
        key = self.dst.path('/hosting/gdai-private/kie.key')
        key.write_bytes(b'X'*33)
        key.chmod(0o600)
        self.addCleanup(patch.stopall)
        patch.object(cut,'DEST_ROOT',self.target).start()
        patch.object(cut,'locked_site').start()
        patch.object(cut.time,'sleep').start()

    def test_success_preserves_every_original_and_target_deploy_manifest(self):
        with patch.object(cut,'status',return_value=200):
            cut.activate(self.src,self.dst,self.root)
        self.assertEqual(self.src.path(self.root+'/.htaccess').read_bytes(),cut.LOCK+self.orig)
        self.assertEqual(self.dst.path(self.target+'/.htaccess').read_bytes(),self.orig)
        self.assertEqual(self.dst.path(self.target+'/data/site.sqlite').read_bytes(),self.files['site.sqlite'])
        self.assertEqual(self.dst.path(self.target+'/data/.gd-deploy-manifest.json').read_bytes(),b'target-manifest')
        self.assertEqual(self.dst.path(self.target+'/data/.htaccess').read_bytes(),self.target_rules)
        self.assertEqual(next(self.dst.path('/hosting').glob('data-before-cutover-*')).joinpath('site.sqlite').read_bytes(),b'old-target')
        cut.unlock(self.src,self.root,self.root+'/data/'+cut.SOURCE_BACKUP,self.root+'/data')
        self.assertEqual(self.src.path(self.root+'/.htaccess').read_bytes(),self.orig)

    def test_smoke_failure_restores_both_sites_and_old_target(self):
        with patch.object(cut,'status',return_value=500):
            with self.assertRaisesRegex(RuntimeError,'smoke test failed'):
                cut.activate(self.src,self.dst,self.root)
        self.assertEqual(self.src.path(self.root+'/.htaccess').read_bytes(),self.orig)
        self.assertEqual(self.dst.path(self.target+'/.htaccess').read_bytes(),self.orig)
        self.assertEqual(self.dst.path(self.target+'/data/site.sqlite').read_bytes(),b'old-target')
        self.assertTrue(list(self.dst.path('/hosting').glob('data-candidate-retained-*')))

    def test_invalid_new_sqlite_never_activates(self):
        self.src.path(self.root+'/data/site.sqlite').write_bytes(b'x'*len(self.files['site.sqlite']))
        with self.assertRaises(sqlite3.DatabaseError):
            cut.activate(self.src,self.dst,self.root)
        self.assertEqual(self.src.path(self.root+'/.htaccess').read_bytes(),self.orig)
        self.assertEqual(self.dst.path(self.target+'/data/site.sqlite').read_bytes(),b'old-target')

    def test_final_delta_copies_changed_added_and_preserves_retired(self):
        self.src.path(self.root+'/data/changed.json').write_bytes(b'current JSON revised')
        self.src.path(self.root+'/data/retired.json').unlink()
        self.src.path(self.root+'/data/added.json').write_bytes(b'new source data')
        with patch.object(cut,'status',return_value=200):
            cut.activate(self.src,self.dst,self.root)
        self.assertEqual(self.dst.path(self.target+'/data/changed.json').read_bytes(),b'current JSON revised')
        self.assertEqual(self.dst.path(self.target+'/data/added.json').read_bytes(),b'new source data')
        self.assertFalse(self.dst.path(self.target+'/data/retired.json').exists())
        meta=next(self.dst.path('/hosting').glob('migration-cutover-metadata-*'))
        self.assertEqual((meta/'previous-stage-files'/'changed.json').read_bytes(),self.files['changed.json'])
        self.assertEqual((meta/'previous-stage-files'/'retired.json').read_bytes(),self.files['retired.json'])
        self.assertTrue((meta/'pre-final-sync-manifest.json').is_file())

    def test_unsupported_atomic_replace_leaves_source_live(self):
        self.src.fail_replace=True
        with self.assertRaisesRegex(OSError,'atomic replace unavailable'):
            cut.activate(self.src,self.dst,self.root)
        self.assertEqual(self.src.path(self.root+'/.htaccess').read_bytes(),self.orig)
        self.assertEqual(self.dst.path(self.target+'/data/site.sqlite').read_bytes(),b'old-target')


if __name__ == '__main__':
    unittest.main()
