"""Run the workflow's actual scoped uploader against an in-memory SFTP double."""
import contextlib
import io
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import textwrap
import types
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
WORKFLOW = (ROOT / '.github/workflows/deploy-strato.yml').read_text()
UPLOAD_STEP = WORKFLOW.split('name: Upload tracked website files only', 1)[1]
SCRIPT = compile(textwrap.dedent(UPLOAD_STEP.split("python - <<'PY'\n", 1)[1]
                                .split('\n          PY\n', 1)[0]),
                 'deploy-strato.yml: scoped uploader', 'exec')


class SFTP:
    def __init__(self, corrupt=False):
        self.files = {}
        self.dirs = {'/site', '/site/index.php', '/site/lib.php', '/site/dau-to-pro'}
        self.renames = []
        self.reads = []
        self.corrupt = corrupt

    def stat(self, path):
        if path not in self.dirs and path not in self.files:
            raise FileNotFoundError(path)

    def mkdir(self, path):
        self.dirs.add(path)

    def put(self, local, remote, *, confirm):
        assert confirm and remote.endswith('.ci-tmp')
        self.files[remote] = Path(local).read_bytes()

    def posix_rename(self, before, after):
        self.renames.append(after)
        self.files[after] = self.files.pop(before)

    def open(self, path, mode):
        assert mode == 'rb'
        self.reads.append(path)
        return io.BytesIO(b'corrupt' if self.corrupt else self.files[path])

    def close(self):
        pass


@contextlib.contextmanager
def local_fixture():
    before = Path.cwd()
    with tempfile.TemporaryDirectory() as tmp:
        try:
            os.chdir(tmp)
            subprocess.run(['git', 'init', '-q'], check=True)
            files = ['index.php', 'lastflight/index.html', 'lastflight/game.js',
                     'zombies/index.html', 'zombies/ui.css', 'zombies/.htaccess',
                     'zombies/api.php', 'lastflight/profile.php', 'zombies/data/example.json',
                     'lastflight/uploads/example.png', 'lastflight/.hidden.js']
            for name in files:
                path = Path(name)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(name.encode())
            subprocess.run(['git', 'add', '--', *files], check=True)
            yield
        finally:
            os.chdir(before)


def run_upload(scope, sftp):
    def connect(**kwargs):
        assert kwargs['hostname'] == 'offline.invalid'
        assert kwargs['look_for_keys'] is False and kwargs['allow_agent'] is False

    ssh = types.SimpleNamespace(load_host_keys=lambda _: None, set_missing_host_key_policy=lambda _: None,
                                connect=connect, open_sftp=lambda: sftp, close=lambda: None)
    paramiko = types.SimpleNamespace(SSHClient=lambda: ssh, RejectPolicy=object)
    env = dict(DEPLOY_SCOPE=scope, STRATO_HOST='offline.invalid', STRATO_PORT='22',
               STRATO_USER='fixture', STRATO_PASSWORD='fixture',
               STRATO_REMOTE_PATH='/site', STRATO_KNOWN_HOSTS='fixture')
    with patch.dict(os.environ, env, clear=True), patch.dict(sys.modules, {'paramiko': paramiko}):
        with contextlib.redirect_stdout(io.StringIO()):
            exec(SCRIPT, {})


class ScopedUploaderTest(unittest.TestCase):
    def test_scoped_uploads_and_checksums(self):
        for scope, assets, verified in (
            ('lastflight', ['game.js', 'index.html'], ['game.js', 'index.html']),
            ('zombies', ['ui.css', 'index.html'], ['index.html']),
        ):
            with self.subTest(scope=scope), local_fixture():
                sftp = SFTP()
                with self.assertRaises(SystemExit) as result:
                    run_upload(scope, sftp)
                self.assertEqual(result.exception.code, 0)
                expected = [f'/site/{scope}/{name}' for name in assets]
                self.assertEqual(sftp.renames, expected)
                self.assertEqual(set(sftp.files), set(expected))
                self.assertEqual(sftp.reads, [f'/site/{scope}/{name}' for name in verified])
                for path in expected:
                    self.assertEqual(sftp.files[path], path.removeprefix('/site/').encode())

    def test_hash_mismatch_fails(self):
        with local_fixture(), self.assertRaisesRegex(SystemExit, 'Upload verification failed'):
            run_upload('lastflight', SFTP(corrupt=True))

    def test_missing_entry_point_fails_without_uploading(self):
        with local_fixture():
            Path('zombies/index.html').unlink()
            sftp = SFTP()
            with self.assertRaisesRegex(SystemExit, 'Game entry point or code missing'):
                run_upload('zombies', sftp)
            self.assertFalse(sftp.files)

    def test_legacy_workflow_cannot_double_deploy_on_push(self):
        legacy = (ROOT / '.github/workflows/zombies-production-deploy.yml').read_text()
        self.assertNotRegex(legacy, r'(?m)^  push:')
        self.assertIn("if: github.ref == 'refs/heads/main'", legacy)


if __name__ == '__main__':
    unittest.main()
