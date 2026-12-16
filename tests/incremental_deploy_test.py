"""Regression tests for the shared incremental SFTP deployer."""
import io
import os
from pathlib import Path
import stat
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from scripts.strato_deploy import Deployer


class FakeSftp:
    def __init__(self):
        self.files = {}
        self.dirs = {'/site', '/site/data'}
        self.clock = 100
        self.puts = []
        self.listed = []
        self.fail_target = None
        self.write('/site/data/.htaccess', b'Require all denied\n')

    def write(self, name, data):
        self.clock += 1
        self.files[name] = (data, self.clock)

    def stat(self, name):
        if name in self.dirs:
            return SimpleNamespace(st_mode=stat.S_IFDIR, st_size=0, st_mtime=0)
        if name not in self.files:
            raise FileNotFoundError(2, name)
        data, timestamp = self.files[name]
        return SimpleNamespace(st_mode=stat.S_IFREG, st_size=len(data), st_mtime=timestamp)

    def mkdir(self, name):
        self.dirs.add(name)

    def open(self, name, mode):
        self.stat(name)
        return io.BytesIO(self.files[name][0])

    def putfo(self, handle, name, confirm=True):
        self.write(name, handle.read())

    def put(self, local, name, confirm=True):
        self.puts.append(local)
        self.write(name, Path(local).read_bytes())

    def posix_rename(self, source, target):
        self.files[target] = self.files.pop(source)
        if target == self.fail_target:
            self.fail_target = None
            raise OSError('Simulated lost connection immediately after rename')

    def listdir_attr(self, name):
        name = name.rstrip('/')
        self.listed.append(name)
        if name not in self.dirs:
            raise FileNotFoundError(2, name)
        return [SimpleNamespace(filename=path.rsplit('/', 1)[1],
                                **vars(self.stat(path)))
                for path in self.files
                if path.rsplit('/', 1)[0] == name]


class IncrementalDeployTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.a = Path(self.tmp.name) / 'a.html'
        self.b = Path(self.tmp.name) / 'b.html'
        self.a.write_bytes(b'AAA')
        self.b.write_bytes(b'BBB')
        self.files = [(self.a, 'a.html'), (self.b, 'b.html')]
        self.remote = FakeSftp()

    def deploy(self, force=False):
        return Deployer(self.remote, '/site').upload(self.files, force)

    def test_initial_then_unchanged_then_same_size_edit(self):
        self.assertEqual(self.deploy(), 2)
        self.assertEqual(self.deploy(), 0)
        self.a.write_bytes(b'CCC')
        self.assertEqual(self.deploy(), 1)
        self.assertEqual(self.remote.files['/site/a.html'][0], b'CCC')
        self.assertEqual(self.deploy(), 0)
        self.assertNotIn('/site/data', self.remote.listed)

    def test_missing_or_externally_modified_file(self):
        self.deploy()
        self.remote.files.pop('/site/a.html')
        self.remote.write('/site/b.html', b'XXX')
        self.assertEqual(self.deploy(), 2)
        self.assertEqual(self.remote.files['/site/b.html'][0], b'BBB')

    def test_interruption_then_rollback_to_old_content(self):
        self.deploy()
        self.a.write_bytes(b'CCC')
        self.remote.fail_target = '/site/a.html'
        with self.assertRaises(OSError):
            self.deploy()
        self.a.write_bytes(b'AAA')
        self.assertEqual(self.deploy(), 1)
        self.assertEqual(self.remote.files['/site/a.html'][0], b'AAA')

    def test_hard_kill_without_exception_checkpoint(self):
        self.deploy()
        self.a.write_bytes(b'CCC')
        self.remote.fail_target = '/site/a.html'
        original = Deployer.checkpoint
        calls = 0

        def checkpoint(deployer, known):
            nonlocal calls
            calls += 1
            if calls == 1:
                return original(deployer, known)
            raise OSError('Process killed before saving progress')

        with patch.object(Deployer, 'checkpoint', checkpoint):
            with self.assertRaises(OSError):
                self.deploy()
        self.a.write_bytes(b'AAA')
        self.assertEqual(self.deploy(), 1)

    def test_force_full_and_corrupt_manifest(self):
        self.deploy()
        self.assertEqual(self.deploy(True), 2)
        self.remote.write('/site/data/.gd-deploy-manifest.json', b'invalid')
        self.assertEqual(self.deploy(), 2)

    def test_private_guard_required_before_upload(self):
        self.remote.write('/site/data/.htaccess', b'Options -Indexes')
        with self.assertRaises(RuntimeError):
            self.deploy()
        self.assertEqual(self.remote.puts, [])


if __name__ == '__main__':
    unittest.main()
