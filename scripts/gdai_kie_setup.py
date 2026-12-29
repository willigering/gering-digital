"""Install the KIE secret through a short-lived production PHP endpoint."""
import hashlib
import io
import json
import os
from pathlib import Path
import posixpath
import re
import secrets
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

SITE = "https://geringdigital.de/gdai/"
TEMPLATE = Path(__file__).with_suffix(".php.in")

FAILURES = {
    "invalid_key": "The KIE key has an invalid format.",
    "server_override": "A hosting variable overrides the default private KIE key file.",
    "private_path_unavailable": "PHP cannot write the KIE key outside the public web directory.",
    "kie_access_denied": "KIE rejected the key or the production server's IP.",
    "kie_unavailable": "The production server could not check the KIE credit balance.",
    "write_failed": "The private key file could not be written.",
    "readback_failed": "The studio could not load the newly written key.",
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def render_bootstrap(token, expires, initial_only):
    return (TEMPLATE.read_text(encoding="utf-8")
            .replace("@@TOKEN_HASH@@", hashlib.sha256(token.encode("ascii")).hexdigest())
            .replace("@@EXPIRES_AT@@", str(expires))
            .replace("@@INITIAL_ONLY@@", "true" if initial_only else "false")).encode("utf-8")


def call_bootstrap(url, token, key):
    request = Request(url, method="POST", data=key, headers={
        "Content-Type": "application/octet-stream",
        "X-GDAI-Setup": token,
        "Cache-Control": "no-store",
    })
    try:
        try:
            response = build_opener(NoRedirect()).open(request, timeout=30)
        except HTTPError as error:
            response = error
        with response:
            status = response.code
            payload = json.loads(response.read(4096))
    except (OSError, URLError, ValueError):
        raise SystemExit("The temporary setup endpoint did not return a valid response.") from None
    outcome = payload.get("status", "") if isinstance(payload, dict) else ""
    if status == 200 and outcome in ("connected", "already_configured"):
        return outcome
    raise SystemExit(FAILURES.get(outcome, f"The temporary setup request failed with HTTP {status}."))


def provision(sftp, root, key, initial_only):
    sftp.stat(posixpath.join(root, "gdai/store.php"))
    token = secrets.token_hex(32)
    filename = "kie-setup-" + secrets.token_hex(16) + ".php"
    path = posixpath.join(root, "gdai", filename)
    draft = path + ".tmp"
    try:
        body = render_bootstrap(token, int(time.time()) + 300, initial_only)
        sftp.putfo(io.BytesIO(body), draft, confirm=True)
        sftp.posix_rename(draft, path)
        return call_bootstrap(SITE + filename, token, key)
    finally:
        for location in (draft, path):
            try:
                sftp.remove(location)
            except FileNotFoundError:
                pass


def main():
    args = sys.argv[1:]
    if args not in ([], ["--if-unset"]):
        raise SystemExit("Usage: gdai_kie_setup.py [--if-unset]")
    initial_only = args == ["--if-unset"]
    key = os.environ.pop("KIE_API_KEY", "").strip().encode()
    if not re.fullmatch(rb"[\x21-\x7e]{1,4096}", key):
        raise SystemExit("Update the repository secret KIE_API_KEY with the complete KIE key.")

    import paramiko

    from stage_netcup_data import DEST_ROOT, connect
    root = os.environ.get("NETCUP_REMOTE_PATH", "").strip().rstrip("/")
    if root != DEST_ROOT:
        raise SystemExit("Unexpected netcup production SFTP root.")
    with connect('NETCUP') as ssh:
        with ssh.open_sftp() as sftp:
            outcome = provision(sftp, root, key, initial_only)
    if outcome == "connected":
        print("The studio loaded the key. KIE credit-balance check passed.")
    else:
        print("A KIE key is already configured. Run this workflow manually to update it.")


if __name__ == "__main__":
    main()
