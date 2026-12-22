---
sidebar_position: 7
title: 7. Deployment View
---

# 7. Deployment View

<details>
<summary>arc42 guidance</summary>

- Technical infrastructure, environments
- Mapping of building blocks to infrastructure

</details>

## 7.1 Infrastructure Level 1 (current)

```mermaid
flowchart LR
  subgraph host[Docker host]
    proxy[Reverse proxy - TODO]
    fe[frontend container]
    be["backend container<br/>uvicorn :80 → host :3000"]
    redis[(redis:7 broker)]
    wk["worker container<br/>celery worker (prefork)"]
    bt["beat container<br/>celery beat (one instance)"]
    mongo[(mongo:6)]
    pg[(PostgreSQL - target)]
  end
  idp[auth.jdav-freiburg.de]
  smtp[SMTP]
  proxy --> fe
  proxy --> be
  be --> mongo
  be -.-> pg
  be --> idp
  be --> smtp
  be -- enqueue previews --> redis
  bt -- schedule --> redis
  redis -- tasks --> wk
```

- Public URL: `https://depot.jdav-freiburg.de`

## 7.2 Backend

- Image: `ghcr.io/jdav-freiburg/<repo>`
  - Multi-stage `docker/Dockerfile`: `builder` (uv, python 3.13 slim; builds sdist) → `base` (`python:3.13-alpine`, installs sdist) → `dev` / `prod`
  - Runs as non-root user `app`
  - `prod` (= `base`): CMD `uvicorn depot_server.api:app --host 0.0.0.0 --port 80`; no `devtools` (excluded from sdist)
  - `dev`: `base` + `devtools` copied from builder; CMD `uvicorn depot_server.devtools.app:app` (simulated auth)
- CI: `.github/workflows/publish_docker.yml`
  - Trigger: push to `main` / `develop`, manual
  - Build + push multi-arch (amd64, arm64)
  - Prod image: regular tags
  - Dev image: only tag `<branch>-devauth`, never `latest` / release tags
- `docker/docker-compose.yaml` (project `jdav-depot-backend`): backend, `redis:7-alpine`, `worker`, `beat` (same image as backend), `mongo:6`, named volumes `assets`, `db`
- Worker: `celery -A depot_server.worker worker` (prefork pool); beat: `celery -A depot_server.worker beat`, exactly one instance
- Broker: `API_CONFIG_CELERY_BROKER_URL` (`redis://redis:6379/0` in compose); needed by backend, worker, beat
- Assets: volume `assets` mounted at `/data/assets`, set via `API_CONFIG_ASSETS_STORAGE_PATH`
  - Image creates `/data/assets` owned by `app`; a pre-existing volume must be writable by `app`
  - Backend, worker and beat must share the volume
  - Needs backup together with the database
- DB (sqlite, production): volume `db` mounted at `/data/db`, set via `API_CONFIG_DB`; image creates `/data/db` owned by `app`
- Entrypoint `/usr/local/bin/docker-entrypoint.sh` runs `tortoise -c depot_server.config.TORTOISE_ORM migrate` on every container start, then the CMD
  - Migration fails → container exits with its code, API does not start
  - `DEPOT_MIGRATE_ON_START`: default `true`; only exactly `false` skips (set on worker and beat, which wait for a healthy backend)
- Migration `0005_asset_server` applied at start (required for v2 asset endpoints)
  - Also changes `depot_asset.created_by` / `updated_by` from UUID to varchar(255) (OIDC `sub` strings)
  - Startup seeds types + mimetypes; DB error (migration skipped / unreachable) → logs error, backend continues (v1 stays up), asset endpoints fail
- Healthcheck: `curl -fsS http://127.0.0.1/api/v1/depot/version` (interval 10s, timeout 3s, retries 5, start period 60s)
- Body size: reverse proxy must allow `assets.max_upload_mb` (see [admin: reverse proxy](../../admin/reverse-proxy.md))
- Configuration via `API_CONFIG_*` env vars (see [crosscutting concepts](./08-crosscutting-concepts.md))

:::info[TODO]

- Postgres service in compose for data model v2
- Data migration v1 (Mongo) → v2 (Postgres)
- Volume / backup strategy (asset files + DB consistent)

:::

## 7.3 Frontend

:::info[TODO]

- Frontend image, runtime config (`env.js.template`, `env_sub.js`)
- `local-backend-stack` for local development

:::

## 7.4 Reverse Proxy + TLS

:::info[TODO]

- See [admin: reverse proxy](../../admin/reverse-proxy.md), [admin: deployment](../../admin/deployment.md)

:::

## 7.5 Environments

| Environment        | Backend / entry point                          | Auth                                   | Directory           | Notes                                  |
| ------------------ | ---------------------------------------------- | -------------------------------------- | ------------------- | -------------------------------------- |
| Production         | image `prod`, `depot_server.api:app`           | OIDC (Authentik), strict token check   | `authentik`         | docker compose, PostgreSQL target      |
| Dev image          | image tag `<branch>-devauth`, `devtools.app:app` | simulated admin, `X-Dev-Roles`       | in-memory           | for frontend `local-backend-stack`; never prod |
| Local dev          | `make run`: mongo container + `devtools.app:app` hot reload | simulated admin, `X-Dev-Roles` | in-memory | SQLite `devdepot.sqlite`; `debug` stays at the packaged default `false` (`make run` does not override it) |
| Local dev, real auth | `make run_auth`: `depot_server.api:app`      | OIDC per config                        | `authentik` (required) | requires `directory.type: authentik` with `directory.authentik` settings; startup refuses `memory` |
| Unit tests         | `make test` (`tests/unittest`), no containers  | `dependency_overrides[get_current_user]` or fake `TokenVerifier` | in-memory | no IdP needed        |
| Integration        | `make integration`: compose stack (postgres, mailpit, backend image, fake IdP) | real token path against fake IdP | fake IdP Authentik users API | `tests/integration/` |

- `NO_AUTH` env removed; no config flag disables auth

:::info[TODO]

- Staging environment?

:::
