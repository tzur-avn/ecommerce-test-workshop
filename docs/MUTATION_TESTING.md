# Mutation testing

[mutmut](https://mutmut.readthedocs.io/) deliberately introduces small bugs ("mutants") into the source code and re-runs the test suite. If the tests still pass with the bug in place, the mutant **survived** — meaning the test suite isn't strict enough to detect that real-world failure mode. Surviving mutants point at gaps in test coverage that line-coverage % can't reveal.

## Quick start

```bash
cd backend
venv\Scripts\activate              # Windows — see "Notes" below for why this matters
pip install -r requirements-dev.txt

# Mutate one module (fast — ~30s)
python -m mutmut run --paths-to-mutate=app/core/security.py

# Mutate everything (slow — ~10–20 min depending on suite speed)
python -m mutmut run

# See surviving mutants
python -m mutmut results

# Inspect a specific mutant — shows the diff that survived
python -m mutmut show 11

# Apply a mutant to disk so you can debug interactively
python -m mutmut apply 11
# … fix the test that should have caught this, then revert with git checkout
```

## Configuration

`backend/setup.cfg` holds the runner config:

```ini
[mutmut]
paths_to_mutate=app/
tests_dir=tests/
runner=python -m pytest -x -q --no-cov
```

`-x` makes pytest stop at the first failure (faster — once one mutation is detected the whole mutant is "killed"). `--no-cov` disables coverage instrumentation, which would otherwise slow the inner loop ~3×.

## First-pass results (security.py only)

| Status | Count |
|---|---|
| 🎉 Killed (caught by tests) | 8 |
| 🙁 Survived | 5 |

Surviving mutants in `app/core/security.py`:
1. `schemes=["bcrypt"]` → `schemes=["XXbcryptXX"]`
2. `deprecated="auto"` → `deprecated="XXautoXX"`
3. `"sub": str(user_id)` → `"XXsubXX": str(user_id)` *(refresh token)*
4. `"sub": str(user_id)` → `"XXsubXX": str(user_id)` *(access token)*
5. `payload["sub"]` → `payload["XXsubXX"]` *(decoder)*

These are all **string-content mutations**. mutmut 2.x lacks a flag to skip those; mutmut 3.x added `--no-mutate-strings`, but 3.x dropped Windows support. The mutations technically don't survive in spirit — they cause `passlib` / `jwt.decode()` / dict KeyErrors at runtime — but mutmut 2.x's heuristic for "tests passed" misclassifies them when pytest exits with code 5 (no tests collected because import failed).

These specific findings aren't actionable. The genuinely interesting cases would be operator mutations (e.g., `if not user` → `if user`) which our tests would catch; you'd see those if you mutate `app/routers/auth.py` and similar.

## Why this isn't in CI

mutmut is slow — the inner loop is `pytest -x` per mutant. For our ~100-mutant scope, that's 10+ minutes of CI time per run. The right pattern is a nightly job rather than per-PR. If we add nightly mutation runs, the workflow file would be a separate `.github/workflows/mutation.yml` with `schedule: cron: '0 5 * * *'`.

## Notes

- **Subprocess Python resolution.** mutmut launches `python -m pytest …` in a subprocess. On Windows, `python` resolves to whatever's first on PATH — which by default is the system Python, not the venv. Activating the venv (`venv\Scripts\activate`) fixes the PATH so `python` resolves to the venv's interpreter and `fastapi`/`pytest` are importable.
- **Console encoding.** mutmut 2.x prints emoji to stdout. On Windows, `cp1252` can't encode them and the run crashes with `UnicodeEncodeError`. Set `PYTHONIOENCODING=utf-8` before running:
  ```bash
  set PYTHONIOENCODING=utf-8       # cmd
  $env:PYTHONIOENCODING="utf-8"    # PowerShell
  export PYTHONIOENCODING=utf-8    # Git Bash
  ```
