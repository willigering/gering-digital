"""Transfer the studio's password hash using the production SFTP account."""
import io
import os
import posixpath
import re
import secrets
import stat
import sys
import subprocess
import tempfile

PASSWORD_FILE = "data/gdai-password.php"
PHP_HEADER = b"<?php http_response_code(403); exit; __halt_compiler();\n"


def make_password_payload(password):
    encoded = password.encode("utf-8")
    if not password.strip() or len(encoded) > 72 or b"\0" in encoded:
        raise SystemExit("Set GDAI_STUDIO_PASSWORD to a password of at most 72 bytes.")
    result = subprocess.run(
        ["php", "-r", "echo password_hash(stream_get_contents(STDIN), PASSWORD_BCRYPT);"],
        input=encoded, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=False,
    )
    if result.returncode or not re.fullmatch(rb"\$2y\$\d{2}\$[a-zA-Z0-9./]{53}", result.stdout):
        raise SystemExit("Could not hash the studio password.")
    return PHP_HEADER + result.stdout + b"\n"


def verify_destination(sftp, root):
    with sftp.open(posixpath.join(root, ".htaccess"), "rb") as handle:
        rules = handle.read(65536)
    if not any(line.lstrip().startswith(b"RewriteRule ^data") and b"[F" in line.upper()
               for line in rules.splitlines()):
        raise SystemExit("The site's private data rule is missing.")
    with sftp.open(posixpath.join(root, "gdai/auth.php"), "rb") as handle:
        auth = handle.read(65536)
    if b"data/gdai-password.php" not in auth:
        raise SystemExit("The updated studio login has not deployed yet.")
    if not stat.S_ISDIR(sftp.stat(posixpath.join(root, "data")).st_mode):
        raise SystemExit("The site's private data directory is missing.")


def upload_password(sftp, root, payload, initial_only=False):
    verify_destination(sftp, root)
    target = posixpath.join(root, PASSWORD_FILE)
    if initial_only:
        try:
            sftp.lstat(target)
        except FileNotFoundError:
            pass
        else:
            return False
    temporary = posixpath.join(root, "data", ".gdai-password-" + secrets.token_hex(12) + ".php")
    try:
        sftp.putfo(io.BytesIO(payload), temporary, confirm=True)
        sftp.chmod(temporary, 0o600)
        with sftp.open(temporary, "rb") as handle:
            if not secrets.compare_digest(handle.read(512), payload):
                raise SystemExit("Password file verification failed.")
        sftp.posix_rename(temporary, target)
    finally:
        try:
            sftp.remove(temporary)
        except FileNotFoundError:
            pass
    return True


def main():
    import paramiko

    args = sys.argv[1:]
    if args not in ([], ["--if-unset"]):
        raise SystemExit("Usage: gdai_password_deploy.py [--if-unset]")
    initial_only = args == ["--if-unset"]
    password = os.environ.pop("GDAI_STUDIO_PASSWORD", "")
    if initial_only and not password:
        return
    payload = make_password_payload(password)
    del password
    required = ("STRATO_HOST", "STRATO_USER", "STRATO_PASSWORD", "STRATO_REMOTE_PATH", "STRATO_KNOWN_HOSTS")
    if any(not os.environ.get(key, "").strip() for key in required):
        raise SystemExit("The production SFTP environment is incomplete.")
    root = os.environ["STRATO_REMOTE_PATH"].strip().rstrip("/") or "/"
    if not root.startswith("/") or root != posixpath.normpath(root):
        raise SystemExit("The production SFTP path must be absolute and normalized.")
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8") as known_hosts:
        known_hosts.write(os.environ["STRATO_KNOWN_HOSTS"].strip() + "\n")
        known_hosts.flush()
        with paramiko.SSHClient() as ssh:
            ssh.load_host_keys(known_hosts.name)
            ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
            ssh.connect(
                hostname=os.environ["STRATO_HOST"].strip(),
                port=int(os.environ.get("STRATO_PORT") or 22),
                username=os.environ["STRATO_USER"],
                password=os.environ["STRATO_PASSWORD"],
                look_for_keys=False,
                allow_agent=False,
                timeout=25,
            )
            with ssh.open_sftp() as sftp:
                installed = upload_password(sftp, root, payload, initial_only)
    print("GD AI Studio password hash installed." if installed else "GD AI Studio password already set.")


if __name__ == "__main__":
    main()
