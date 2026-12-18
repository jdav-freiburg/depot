---
sidebar_position: 8
title: 8. Crosscutting Concepts
---

# 8. Crosscutting Concepts

<details>
<summary>arc42 guidance</summary>

- Overall regulations + solution ideas relevant across multiple building blocks
- Domain model, security, persistence, error handling, logging, testing, …

</details>

## 8.1 Domain Model

- See [data model v2](./05-building-block-view.md#53-level-3-data-model-v2)
- Item condition: `good`, `monitor`, `repair`, `gone`
- PSA category: `none`, `cat_1`, `cat_2`, `cat_3`
- Item groups as tree, items always belong to one group
- Versioning of report profiles / elements via parent link

## 8.2 Configuration

- `src/depot_server/config.yaml`: defaults
- `API_CONFIG_FILE`: alternative config file path
- Env overrides: `API_CONFIG_<section>_<key>` (YAML-parsed values)
  - e.g. `API_CONFIG_DB_ENGINE`, `API_CONFIG_OAUTH2_CLIENT_ID`, `API_CONFIG_ALLOW_ORIGINS`
- Validation: pydantic `Config` model (`config/config.py`)
- Sections: `db`, `mongo` (legacy), `mail`, `oauth2`, `cosmetics`, reservation settings, `device_api_key`, `log_level`, `debug`

## 8.3 Security / Authentication / Authorization

- OIDC provider: external IdP, backend registered as OAuth client
- Token validation: JWT via JWKS, fallback userinfo for opaque tokens
- Roles from token claim `roles`: `manager`, `admin` (admin implies manager)
- Teams from claim configured via `oauth2.teams_property`
- User profiles fetched from IdP `/profiles` (client credentials via basic auth)
- Device auth: shared API key + reservation code
- Dev bypass: `NO_AUTH=1`
- CORS: `allow_origins` config

## 8.4 Persistence

- Tortoise ORM, async
- Engines: `postgresql` (asyncpg), `sqlite`
- Tables prefixed `depot_`
- UUID primary keys
- FK delete behavior mostly `RESTRICT`
- Migrations: Tortoise migrations in `db2/migrations/`
- Legacy: MongoDB via motor, own migration scripts in `db/migration/`, `migrate` CLI entry point

## 8.5 Auditing / Change Log

- `AuditableRepo` writes diff of changed data fields into `Changelog`
- Fields: `type_`, `type_id`, `user_id`, `comment`, `old`, `new`, `timestamp`
- Change + log entry in one transaction
- Additional `created_by` / `updated_by` fields on several models

## 8.6 Error Handling

- Repo raises `ItemNotFound` → router maps to HTTP 404 / 422
- Tortoise exception handlers registered via `RegisterTortoise(add_exception_handlers=True)`

## 8.7 Logging

- Python `logging`, level via `log_level` config
- Format: `%(asctime)s [%(levelname)s] [%(name)s] %(message)s`
- Logger `audit` for audited changes

## 8.8 Mail

- `mail/mailer.py` (aiosmtplib), templates in `mail/mail_templates/en_us/` (HTML + TXT, Mako)
- Templates: return reminder, reservation changed, reservation item removed, manager item problem
- `mail.host: dummy` → no mails sent

## 8.9 Testing

- pytest + pytest-asyncio
- `tests/api2/`: endpoint tests per resource
- `tests/db/`: repo + audit diff tests
- mypy + flake8 via pytest plugins
- Bruno collections for manual API testing

## 8.10 Development Setup

- `uv sync --locked`
- `just run`: mongo container + uvicorn hot reload without auth
- `just run_auth`: with auth
- VSCode launch target `API no auth`
- `playground.py`: DB playground

:::info TODO

- Frontend crosscutting concepts (i18n, theming, error handling, auth handling)

:::
