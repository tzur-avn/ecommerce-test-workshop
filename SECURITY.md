# Security Policy

## This is a demo project

This repository is a **teaching resource** — a reference for how to structure tests on a full-stack application. The app itself is not intended for production use.

Known intentional gaps (documented here so forks are aware):

- **Weak demo credentials** — `seed.py` inserts `demo1234` / `admin1234` accounts. These must be removed or changed before any real deployment.
- **No rate limiting** — auth endpoints (`/auth/login`, `/auth/register`) have no rate limit. Acceptable for a local demo; add `slowapi` or a reverse-proxy limit for real use.
- **SQLite default** — the default database is a local file. Use PostgreSQL or MySQL for any multi-user or networked deployment.

## Reporting a vulnerability

If you find a security issue in the code patterns or dependencies used in this repo, please report it privately rather than opening a public issue.

**Use GitHub's private vulnerability reporting:**
[Report a vulnerability](../../security/advisories/new)

Please include:
- A description of the issue and its potential impact
- Steps to reproduce
- Any suggested fix if you have one

We'll aim to respond within 7 days.

## Supported versions

This is a demo project with no versioned releases. Security fixes are applied to the `main` branch only.
