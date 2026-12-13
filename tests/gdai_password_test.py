import importlib.util
import io
from pathlib import Path
import stat
import subprocess
import tempfile
from types import SimpleNamespace
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("password_deploy", ROOT / "scripts/gdai_password_deploy.py")
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


class FakeSftp:
    def __init__(self):
        self.files = {
            "/site/.htaccess": b"RewriteRule ^data(?:/|$) - [F,L,NC]\n",
            "/site/gdai/auth.php": b"data/gdai-password.php",
        }
        self.modes = {}

    def open(self, path, mode):
        return io.BytesIO(self.files[path])

    def stat(self, path):
        return SimpleNamespace(st_mode=stat.S_IFDIR)

    def lstat(self, path):
        if path not in self.files:
            raise FileNotFoundError(path)
        return SimpleNamespace(st_mode=stat.S_IFREG)

    def putfo(self, source, path, confirm):
        self.files[path] = source.read()

    def chmod(self, path, mode):
        self.modes[path] = mode

    def posix_rename(self, source, target):
        self.files[target] = self.files.pop(source)
        self.modes[target] = self.modes.pop(source)

    def remove(self, path):
        if path not in self.files:
            raise FileNotFoundError(path)
        del self.files[path]


class PasswordDeploymentTest(unittest.TestCase):
    def test_hash_is_loaded_by_studio_after_atomic_upload(self):
        dummy = "Ein Testpasswort mit $ und Umlaut ä"
        payload = deploy.make_password_payload(dummy)
        self.assertNotIn(dummy.encode(), payload)
        sftp = FakeSftp()
        deploy.upload_password(sftp, "/site", payload)
        target = "/site/data/gdai-password.php"
        self.assertEqual(sftp.files[target], payload)
        self.assertEqual(sftp.modes[target], 0o600)
        self.assertFalse(any(".gdai-password-" in name for name in sftp.files))
        with tempfile.TemporaryDirectory() as folder:
            fixture = Path(folder) / "password.php"
            fixture.write_bytes(sftp.files[target])
            subprocess.run(
                ["php", "-r", "require 'gdai/auth.php';"
                 "exit(password_verify($argv[2], gdai_read_deployed_password($argv[1])) ? 0 : 1);",
                 str(fixture), dummy], cwd=ROOT, check=True,
            )
            direct = subprocess.check_output(["php", str(fixture)])
            self.assertEqual(direct, b"")

    def test_upload_requires_private_data_rule_and_current_login(self):
        payload = deploy.make_password_payload("a locally chosen password")
        for missing in ("/site/.htaccess", "/site/gdai/auth.php"):
            with self.subTest(missing=missing):
                sftp = FakeSftp()
                sftp.files[missing] = b""
                with self.assertRaises(SystemExit):
                    deploy.upload_password(sftp, "/site", payload)
                self.assertNotIn("/site/data/gdai-password.php", sftp.files)

    def test_website_deploy_does_not_replace_an_existing_password(self):
        sftp = FakeSftp()
        first = deploy.make_password_payload("first chosen password")
        second = deploy.make_password_payload("another chosen password")
        self.assertTrue(deploy.upload_password(sftp, "/site", first, initial_only=True))
        self.assertFalse(deploy.upload_password(sftp, "/site", second, initial_only=True))
        self.assertEqual(sftp.files["/site/data/gdai-password.php"], first)
        self.assertTrue(deploy.upload_password(sftp, "/site", second))
        self.assertEqual(sftp.files["/site/data/gdai-password.php"], second)

    def test_missing_secret_cannot_overwrite_password(self):
        with self.assertRaises(SystemExit):
            deploy.make_password_payload("")


if __name__ == "__main__":
    unittest.main()
