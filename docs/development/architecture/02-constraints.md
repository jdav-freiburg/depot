---
sidebar_position: 2
title: 2. Architecture Constraints
---

# 2. Architecture Constraints

<details>
<summary>arc42 guidance</summary>

- Technical, organizational, political constraints
- Conventions restricting design freedom

</details>

## 2.1 Technical Constraints

### Backend

- Python ≥ 3.12 (Docker image: 3.13)
- FastAPI + Pydantic v2
- ORM: Tortoise ORM (data model v2), MongoDB / motor (legacy v1)
- DB: PostgreSQL (target, via asyncpg), SQLite for development
- Packaging: uv + hatchling, version derived via git hook (`util/hatchling_git_hook.py`)
- Auth: OAuth2 / OIDC against external IdP (`auth.jdav-freiburg.de`)
- Mail: SMTP (aiosmtplib), Mako templates

### Frontend

- Angular 19, Nebular UI, angular-oauth2-oidc

:::info[TODO]

- Frontend constraints (browser support, UI library replacement, …)

:::

### Deployment

- Docker images published to GHCR (linux/amd64 + linux/arm64)
- Self-hosted infrastructure of JDAV Freiburg

:::info[TODO]

- Hosting constraints (server, reverse proxy, backups)

:::

## 2.2 Organizational Constraints

- Volunteer-driven project, limited time budget
- GitHub organization `jdav-freiburg`, separate repos for backend / frontend / docs
- Semantic versioning
- Conventional commit messages (`feat:`, `chore:`, `fix:`, …)

## 2.3 Conventions

- Docs: Docusaurus, arc42
- API testing: Bruno collections (`.bruno/` in backend repo)
- Tests: pytest, pytest-asyncio, mypy + flake8 via pytest plugins

:::info[TODO]

- Coding style / formatter conventions (Readme: "same formatting everywhere")

:::
