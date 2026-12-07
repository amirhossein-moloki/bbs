# Deployment

Target: single Iranian VPS (Arvan/ParsPack-class), Docker Compose, Nginx + TLS.
No Kubernetes, no managed services required beyond the VPS and DNS.

## 1. Topology

```
Internet ── 80/443 ──> nginx
                        ├── /            ──> web (Next.js :3000)
                        ├── /api/v1      ──> api (:8080)
                        ├── /ws          ──> api (:8080)
                        └── /assets      ──> minio (:9000)
                        api ──> db (:5432), minio (internal)
```

Use one compose file with production overrides. The API and DB/MinIO ports are not
published to the host; only 80/443 (and SSH restricted by firewall).

## 2. Services

| Service | Image | Restart | Volumes |
|---|---|---|---|
| nginx | nginx:alpine | unless-stopped | certs, nginx.conf |
| web | ghcr/local `bss-web` | unless-stopped | — |
| api | ghcr/local `bss-api` | unless-stopped | — |
| db | postgres:16 | unless-stopped | `pgdata` |
| minio | minio/minio | unless-stopped | `miniodata` |
| certbot (optional sidecar) | certbot/certbot | cron | certs |

## 3. Build and Release

```bash
# build
docker compose -f docker-compose.yml -f docker-compose.prod.yml build

# start (migrations run on api boot; idempotent)
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# status / logs
docker compose ps
docker compose logs -f api --tail=200
```

Release steps:
1. Tag image with git SHA (e.g., `bss/api:2026.12.07-abc1234`).
2. Build web + api; push/save.
3. Apply migrations (API startup or `scripts/migrate.sh`).
4. Rolling restart: `api` then `web` (brief WS drops; clients reconnect).
5. Smoke checks: `/healthz`, `/readyz`, landing, one login.
6. Record version in `CHANGELOG.md`.

## 4. First-Time Provisioning

1. Create VPS (Ubuntu 24.04), non-root user, SSH keys, disable password login.
2. Firewall: allow 22 (IP-restricted), 80, 443.
3. Install Docker + compose plugin.
4. Clone repo to `/srv/bss`, create `.env` from example with real secrets.
5. Point domain A record (when domain is chosen; until then use server IP + temp host).
6. `docker compose up -d`; issue TLS (`certbot --nginx` or sidecar).
7. Create admin via CLI (seed script), verify admin login.
8. Configure nightly backup cron.
9. Configure external uptime check on `/healthz`.

## 5. TLS and Headers

- Certbot auto-renew (cron twice daily); monitor expiry <14 days.
- HSTS after successful HTTPS rollout.
- Security headers (CSP compatible with Next; no unsafe-inline): set in Nginx.
- Gzip/Brotli for text; cache static assets with long TTL + hashed names.
- `client_max_body_size 6m` (5 MB uploads + overhead).

## 6. Backups

- `scripts/backup-db.sh` runs daily 03:00 Asia/Tehran via cron:
  `pg_dump --format=custom` → upload to private bucket `bss-backups`, retain 14 days.
- MinIO data: weekly snapshot or `mc mirror` to offsite/another bucket.
- Monthly restore drill into a scratch DB; verify ledger reconciliation.
- Store backup encryption key/credentials outside the server.

## 7. Migrations and Rollback

- Migrations are forward-only; never edit applied files.
- Before deploy: backup. After failure: roll back image tags; if schema changed
  incompatibly, restore DB from backup (documented downtime).
- Expand/contract pattern for breaking changes (add column, dual-write, migrate, remove).

## 8. Monitoring and Alerts

- Uptime monitor: `https://<host>/healthz` every 60s, alert on 2 consecutive failures.
- `/readyz` checks DB/storage; alert separately.
- Log-based alerts (optional): 5xx rate >1%, payment verify mismatch, `manual_required`
  refunds >0, admin login failures >5/hour.
- Disk >80%, memory >85% alerts at host level.
- Keep 30 days of logs minimum; rotate via Docker log opts or logrotate.

## 9. Security Operations

- Monthly: OS patches, `cargo audit`, `npm audit`, dependency updates.
- Rotate JWT/pepper secrets per policy; session invalidation is acceptable.
- Quarterly: review admin accounts, audit log review sample, backup drill.
- Incident: revoke sessions, rotate provider credentials, preserve logs, notify users if PII
  affected (policy TBD with legal).

## 10. Sandbox vs Production

| Aspect | Staging | Production |
|---|---|---|
| Domain | `staging.<domain>` | `<domain>` |
| Zibal | sandbox merchant | production merchant |
| SMS | test patterns / allowlisted numbers | live patterns |
| Providers | may be mock | must not be mock (startup guard) |
| Data | synthetic | real; backups on |
| Access | team only | public |

## 11. Launch Checklist

See `10-testing/QA_CHECKLIST.md` §10–11 and SECURITY §16. Additional:
- [ ] Legal pages live; fund lawyer sign-off.
- [ ] DNS + TLS; www redirect policy.
- [ ] Backups verified; restore drilled.
- [ ] Support contact published; admin accounts ready.
- [ ] Seed content live (categories, Tehran, initial listings plan).
- [ ] Monitoring alerts tested end-to-end.
