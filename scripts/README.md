# Scripts

Operational scripts. Bash, POSIX-friendly, idempotent where possible. All scripts read
configuration from `.env` and exit non-zero on failure.

## Planned scripts

| Script | Purpose |
|---|---|
| `migrate.sh` | Run pending migrations (`sea-orm-cli migrate up`) inside api container |
| `migrate-down.sh` | Roll back the most recent migration (staging only, with confirmation) |
| `backup-db.sh` | `pg_dump` to `bss-backups`, timestamped, 14-day retention |
| `restore-db.sh` | Restore a dump into a named database (interactive confirmation) |
| `admin-bootstrap.sh` | Create first admin user via `admin-cli` |
| `healthcheck.sh` | Curl `/healthz` and `/readyz`, exit on failure |
| `deploy.sh` | Pull, build, migrate, restart, healthcheck (invoked by CI or manually) |

## Conventions

- `set -euo pipefail`.
- Log to stderr with timestamps.
- Destructive scripts (`restore-db.sh`, `migrate-down.sh`) require explicit `--yes` or
  interactive confirmation.
- No secrets in script source; everything from environment.
- See `docs/11-deployment/DEPLOYMENT.md` for usage context.

## Not yet implemented

This directory is a placeholder during the documentation phase. Scripts are created in
Week 1 / M1 tasks (T-00x per `docs/09-development/TASKS.md`).
