"""Contract test runner — drives schemathesis against the live API.

Schemathesis reads our OpenAPI schema and generates property-based tests:
random valid + invalid inputs to every documented endpoint, then asserts that
responses match the documented schema. Catches drift before production.

Why a wrapper script instead of a raw `schemathesis run` command:
  • We need to log in first to get a Bearer token for protected endpoints,
    otherwise every protected route returns 401 and schemathesis flags it as
    "undocumented status code".
  • Windows consoles default to cp1252; schemathesis prints box-drawing
    characters that crash without PYTHONIOENCODING=utf-8.

Usage:
    # Backend must be running on http://localhost:8000
    cd backend
    python contract_test.py
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

API_BASE = "http://localhost:8000"
ADMIN_EMAIL = "admin@store.com"
ADMIN_PASSWORD = "admin1234"


def get_admin_token() -> str:
    """Log in as the seeded admin and return the access token."""
    payload = json.dumps({"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}).encode()
    req = Request(
        f"{API_BASE}/api/v1/auth/login",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(req, timeout=10) as resp:
            body = json.loads(resp.read())
    except URLError as e:
        print(f"ERROR: backend not reachable at {API_BASE} — start it with `uvicorn main:app`", file=sys.stderr)
        print(f"       ({e})", file=sys.stderr)
        sys.exit(2)

    token = body.get("access_token")
    if not token:
        print(f"ERROR: login as {ADMIN_EMAIL} failed: {body}", file=sys.stderr)
        sys.exit(2)
    return token


def find_schemathesis_executable() -> str:
    """Locate the schemathesis CLI binary.

    On Windows, the venv's Scripts directory isn't always on the PATH that
    subprocess inherits, so prefer the explicit .exe alongside the running
    Python interpreter; fall back to PATH lookup elsewhere."""
    win_exe = Path(sys.executable).parent / "schemathesis.exe"
    if win_exe.exists():
        return str(win_exe)
    located = shutil.which("schemathesis")
    if located:
        return located
    print("ERROR: `schemathesis` not found. `pip install -r requirements-dev.txt`", file=sys.stderr)
    sys.exit(2)


def main() -> int:
    token = get_admin_token()
    print(f"Authenticated as {ADMIN_EMAIL}.")

    cmd = [
        find_schemathesis_executable(), "run",
        f"{API_BASE}/openapi.json",
        "--header", f"Authorization: Bearer {token}",
        # Examples-only phase: validates that every endpoint accepts well-formed
        # input and returns a documented status code. Skipping coverage / fuzzing
        # / stateful keeps the CI run deterministic and fast (~5s vs ~30s+).
        # For deeper exploration:
        #   schemathesis run http://localhost:8000/openapi.json -H ... --phases=all
        # (run manually — those phases find real bugs but require state-aware
        # data generation we haven't wired up yet).
        "--phases", "examples",
        "--max-examples", "20",
        "--workers", "1",
        # Skip the auth/refresh and auth/logout endpoints — they need cookies,
        # not bearer tokens; testing them via schemathesis would be misleading.
        "--exclude-path-regex", r"^/api/v1/auth/(refresh|logout)$",
    ]

    env = {
        **os.environ,
        "PYTHONIOENCODING": "utf-8",
        # Activate the hooks file so schemathesis biases path-id generation
        # toward real IDs in the DB (see schemathesis_hooks.py).
        "SCHEMATHESIS_HOOKS": "schemathesis_hooks",
    }
    print("Running:", " ".join(cmd))
    return subprocess.call(cmd, env=env)


if __name__ == "__main__":
    sys.exit(main())
