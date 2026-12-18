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
```

- Public URL: `https://depot.jdav-freiburg.de`

## 7.2 Backend

- Image: `ghcr.io/jdav-freiburg/<repo>`
  - Multi-stage `Dockerfile`: `uv` builder (python 3.13 slim) → `python:3.13-alpine`
  - Runs as non-root user `app`
  - CMD: `uvicorn depot_server.api:app --host 0.0.0.0 --port 80`
- CI: `.github/workflows/publish_docker.yml`
  - Trigger: push to `main` / `develop`, manual
  - Build + push multi-arch (amd64, arm64)
- `docker-compose.yaml`: backend + `mongo:6`
- Configuration via `API_CONFIG_*` env vars (see [crosscutting concepts](./08-crosscutting-concepts.md))

:::info TODO

- Postgres service in compose for data model v2
- Data migration v1 (Mongo) → v2 (Postgres)
- Volume / backup strategy, asset storage on filesystem

:::

## 7.3 Frontend

:::info TODO

- Frontend image, runtime config (`env.js.template`, `env_sub.js`)
- `local-backend-stack` for local development

:::

## 7.4 Reverse Proxy + TLS

:::info TODO

- See [admin: reverse proxy](../../admin/reverse-proxy.md), [admin: deployment](../../admin/deployment.md)

:::

## 7.5 Environments

| Environment | Backend DB | Auth          | Notes                                  |
| ----------- | ---------- | ------------- | -------------------------------------- |
| Local dev   | SQLite (`devdepot.sqlite`), mongo via `just db` | `NO_AUTH=1` or local IdP | `just run`, `debug: true` |
| Production  | MongoDB → PostgreSQL | JDAV IdP | docker compose                       |

:::info TODO

- Staging environment?

:::
