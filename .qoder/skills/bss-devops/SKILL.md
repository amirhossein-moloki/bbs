---
name: bss-devops
description: Deployment and operations for BSS on an Iranian VPS. Use when changing Docker/Compose files, Nginx, TLS, environment configuration, CI/CD, migrations in deploy, backups, monitoring, logging, server hardening, or release/rollback procedures.
---

# BSS DevOps & Operations

## Purpose
Deploy and operate the single-VPS stack safely: docker compose, nginx/TLS, Postgres,
MinIO, nightly backups, health checks, and controlled releases.

## Activation Conditions
Activate for infra changes, Dockerfiles/compose, nginx config, deploy scripts, CI,
environment variables, backup/restore, monitoring, or release/rollback tasks.

## Required Inputs
- Topology and commands from `docs/11-deployment/DEPLOYMENT.md`
- Env reference in `docs/11-deployment/ENVIRONMENT.md`
- Security requirements in `docs/08-security/SECURITY.md`

## Execution Guidelines
1. Services: nginx → web/api; api → db/minio. Only nginx is public.
2. Build/release: `docker compose -f docker-compose.yml -f docker-compose.prod.yml build`
   then `up -d`; run migrations before switching traffic; verify `/healthz` and `/readyz`.
3. Never run production with `mock` providers; production requires real creds and
   `COOKIE_SECURE=true`; enforce in config validation.
4. TLS via Certbot; HSTS, secure headers, HTTP→HTTPS redirect at nginx.
5. Backups: `pg_dump` daily 03:00 Asia/Tehran to private bucket, 14-day retention; test
   restore monthly. Backups include DB, not just files.
6. Secrets from `.env` (600) or Docker secrets; never bake into images or logs.
7. Hardening: firewall only 22/80/443, fail2ban, non-root containers, pinned images,
   unattended security updates.
8. Monitoring: external uptime on `/healthz` 60 s, alert after 2 failures; `/readyz`
   separately for DB/storage; structured JSON logs with rotation.
9. Document rollback: previous image tag + restore path; migrations forward-only.

## Expected Outputs
- Reproducible config/scripts committed with docs
- Release notes with commands and post-deploy checks
- Restore drill recorded in `PROGRESS.md`

## Quality Checklist
- [ ] No secrets in repo/image/logs
- [ ] Health endpoints wired to monitoring
- [ ] Backup and restore both verified
- [ ] TLS and headers correct; cookies Secure
- [ ] Migrations run in the release path
- [ ] Resource limits and log rotation set

## BSS-Specific Rules
- Single API instance in MVP; no Redis/broker (ADR-026).
- Domain is TBD; keep hostnames in env, not hardcoded.
- Iranian VPS; latency/access assumptions documented.
- Sandbox vs production provider switch is env-driven and guarded.

## References
- `docs/11-deployment/DEPLOYMENT.md`, `ENVIRONMENT.md`
- `docs/08-security/SECURITY.md` (infrastructure section)
- `scripts/README.md`
