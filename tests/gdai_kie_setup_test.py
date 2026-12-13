import importlib.util
import json
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("kie_setup", ROOT / "scripts/gdai_kie_setup.py")
setup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(setup)


class FakeSftp:
    def __init__(self):
        self.files = {"/site/gdai/store.php": b"installed"}

    def stat(self, path):
        return self.files[path]

    def putfo(self, source, path, confirm):
        self.files[path] = source.read()

    def posix_rename(self, source, target):
        self.files[target] = self.files.pop(source)

    def remove(self, path):
        if path not in self.files:
            raise FileNotFoundError(path)
        del self.files[path]


class KieSetupTest(unittest.TestCase):
    def test_sftp_only_receives_the_bootstrap_and_cleans_up_on_error(self):
        dummy = b"example-kie-secret-that-must-not-be-uploaded"
        sftp = FakeSftp()

        def request(url, token, key):
            filename = url.rsplit("/", 1)[-1]
            bootstrap = sftp.files["/site/gdai/" + filename]
            self.assertNotIn(dummy, bootstrap)
            self.assertNotIn(token.encode(), bootstrap)
            self.assertEqual(key, dummy)
            raise SystemExit("test network failure")

        with patch.object(setup, "call_bootstrap", side_effect=request):
            with self.assertRaisesRegex(SystemExit, "test network failure"):
                setup.provision(sftp, "/site", dummy, True)
        self.assertEqual(set(sftp.files), {"/site/gdai/store.php"})

    def test_php_refuses_missing_and_expired_tokens(self):
        token = "c" * 64
        with tempfile.TemporaryDirectory() as directory:
            web = Path(directory) / "site"
            studio = web / "gdai"
            studio.mkdir(parents=True)
            (studio / "store.php").write_text("<?php function gdai_key(): string { return 'existing'; }")
            (studio / "setup.php").write_bytes(setup.render_bootstrap(token, int(time.time()) + 300, True))
            (studio / "expired.php").write_bytes(setup.render_bootstrap(token, int(time.time()) - 10, True))
            subprocess.run(["php", "-l", str(studio / "setup.php")], check=True, stdout=subprocess.DEVNULL)
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                host = f"127.0.0.1:{sock.getsockname()[1]}"
            with subprocess.Popen(["php", "-S", host, "-t", str(web)],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as server:
                try:
                    for _ in range(50):
                        try:
                            result = self.request(host, "setup.php")
                            break
                        except URLError:
                            time.sleep(0.1)
                    else:
                        self.fail("PHP server did not start")
                    self.assertEqual(result, (404, "not_found"))
                    self.assertEqual(self.request(host, "setup.php", "d" * 64), (404, "not_found"))
                    self.assertEqual(self.request(host, "expired.php", token), (404, "not_found"))
                    self.assertEqual(self.request(host, "setup.php", token, b"bad key"), (400, "invalid_key"))
                    self.assertEqual(self.request(host, "setup.php", token), (200, "already_configured"))
                finally:
                    server.terminate()

    @staticmethod
    def request(host, filename, token="", body=b"dummy-key"):
        req = Request(f"http://{host}/gdai/{filename}", data=body, headers={"X-GDAI-Setup": token})
        try:
            response = urlopen(req, timeout=2)
        except HTTPError as error:
            response = error
        with response:
            return response.code, json.loads(response.read())["status"]


if __name__ == "__main__":
    unittest.main()
