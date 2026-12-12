import hashlib
import importlib.util
import io
import json
from pathlib import Path
import shutil
import sqlite3
import stat
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock

spec = importlib.util.spec_from_file_location('stage', Path(__file__).parents[1] / 'scripts/stage_netcup_data.py')
stage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage)


class LocalSFTP:
    def __init__(self, base):
        self.base = base
        self.writes = []
        self.corrupt = False
        self.mutate = False

    def path(self, remote):
        return self.base / remote.lstrip('/')

    def stat(self, remote):
        return self.path(remote).stat()

    def listdir_attr(self, remote):
        return [SimpleNamespace(filename=p.name, st_mode=p.lstat().st_mode,
                                st_size=p.lstat().st_size, st_mtime=p.lstat().st_mtime)
                for p in self.path(remote).iterdir()]

    def mkdir(self, remote, mode):
        self.writes.append(remote)
        self.path(remote).mkdir(mode=mode)

    def chmod(self, remote, mode):
        self.writes.append(remote)
        self.path(remote).chmod(mode)

    def get(self, remote, local, max_concurrent_prefetch_requests=None):
        shutil.copyfile(self.path(remote), local)
        if self.mutate:
            self.path(remote).write_bytes(b'changed source')
            self.mutate = False

    def put(self, local, remote, confirm=True):
        self.writes.append(remote)
        shutil.copyfile(local, self.path(remote))
        if self.corrupt:
            self.path(remote).write_bytes(b'corrupted upload')

    def putfo(self, handle, remote, confirm=True):
        self.writes.append(remote)
        self.path(remote).write_bytes(handle.read())

    def open(self, remote, mode):
        handle = MagicMock(wraps=self.path(remote).open(mode))
        handle.prefetch = MagicMock()
        handle.__enter__.return_value = handle
        handle.__exit__.side_effect = lambda *args: handle.close()
        return handle


class StageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = LocalSFTP(self.root / 'source')
        self.target = LocalSFTP(self.root / 'target')
        self.source.path('/site/data').mkdir(parents=True)
        self.target.path('/hosting/httpdocs/data').mkdir(parents=True)
        self.target.path('/hosting/httpdocs/data/site.sqlite').write_bytes(b'original target')
        self.local = self.root / 'local'
        self.local.mkdir()
        for name in ('site.sqlite', 'bewerbungen-private.sqlite', 'homework-private.sqlite'):
            with sqlite3.connect(self.source.path('/site/data/' + name)) as db:
                db.execute('create table records (id integer primary key, value text)')
                db.execute('insert into records values (1, ?)', ('private content',))
        self.source.path('/site/data/homework').mkdir()
        self.source.path('/site/data/homework/example.html').write_text('<p>Exercise</p>')
        self.source.path('/site/data/old.zip').write_bytes(b'old backup')
        self.source.path('/site/data/.htaccess').write_text('Require all denied')

    def run_stage(self):
        return stage.stage_data(self.source, self.target, '/site', '/hosting/stage', self.local)

    def test_verified_copy_private_and_no_live_overwrite(self):
        before = {p.relative_to(self.source.base): p.read_bytes() for p in self.source.base.rglob('*') if p.is_file()}
        count, _ = self.run_stage()
        self.assertEqual(count, 4)
        self.assertEqual(self.source.writes, [])
        self.assertEqual(before, {p.relative_to(self.source.base): p.read_bytes() for p in self.source.base.rglob('*') if p.is_file()})
        self.assertEqual(self.target.path('/hosting/httpdocs/data/site.sqlite').read_bytes(), b'original target')
        self.assertTrue(all(path.startswith('/hosting/stage') for path in self.target.writes))
        for p in self.target.path('/hosting/stage').rglob('*'):
            self.assertEqual(stat.S_IMODE(p.stat().st_mode), 0o700 if p.is_dir() else 0o600)
        manifest = json.loads(self.target.path('/hosting/stage/migration-manifest.json').read_text())
        self.assertEqual(manifest['status'], 'verified-staging-only')
        self.assertNotIn('old.zip', manifest['files'])
        self.assertEqual(self.target.path('/hosting/stage/.htaccess').read_text(), 'Require all denied\n')

    def test_remote_hash_pipelines_reads_and_checks_all_bytes(self):
        payload = b'checksum data' * 200000
        sftp = MagicMock()
        handle = sftp.open.return_value.__enter__.return_value
        sftp.stat.return_value.st_size = len(payload)
        handle.read.side_effect = [payload[:1024 * 1024], payload[1024 * 1024:], b'']
        self.assertEqual(stage.digest_remote(sftp, '/private/file'), hashlib.sha256(payload).hexdigest())
        handle.prefetch.assert_called_once_with(file_size=len(payload), max_concurrent_requests=32)

    def test_corrupt_upload_never_marks_stage_verified(self):
        self.target.corrupt = True
        with self.assertRaisesRegex(RuntimeError, 'checksum mismatch'):
            self.run_stage()
        self.assertFalse(self.target.path('/hosting/stage/migration-manifest.json').exists())

    def test_source_change_never_marks_stage_verified(self):
        self.source.mutate = True
        with self.assertRaisesRegex(RuntimeError, 'Source changed'):
            self.run_stage()
        self.assertFalse(self.target.path('/hosting/stage/migration-manifest.json').exists())

    def test_active_wal_refused_before_any_upload(self):
        self.source.path('/site/data/site.sqlite-wal').write_bytes(b'active transaction')
        with self.assertRaisesRegex(RuntimeError, 'Active SQLite journal'):
            self.run_stage()
        self.assertEqual(self.target.writes, [])

    def test_symlink_refused_before_upload(self):
        self.source.path('/site/data/linked').symlink_to('/etc/passwd')
        with self.assertRaisesRegex(RuntimeError, 'symbolic link'):
            self.run_stage()
        self.assertEqual(self.target.writes, [])

    def test_chroot_source_root_is_valid(self):
        self.assertEqual(stage.source_root_path('/'), '/')
        self.assertEqual(stage.source_root_path('/gering-digital/'), '/gering-digital')
        for invalid in ('', 'relative', '/site/../other'):
            with self.assertRaises(RuntimeError):
                stage.source_root_path(invalid)

    def test_existing_stage_never_reused(self):
        self.target.path('/hosting/stage').mkdir()
        with self.assertRaises(FileExistsError):
            self.run_stage()

    def test_invalid_sqlite_never_marks_stage_verified(self):
        self.source.path('/site/data/site.sqlite').write_bytes(b'not a database')
        with self.assertRaises(sqlite3.DatabaseError):
            self.run_stage()
        self.assertFalse(self.target.path('/hosting/stage/migration-manifest.json').exists())


if __name__ == '__main__':
    unittest.main()
