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
- Sections: `db`, `mongo` (legacy), `mail`, `oauth2`, `directory`, `cosmetics`, `assets` (see [admin: deployment](../../admin/deployment.md)), `celery`, reservation settings, `log_level`, `debug`

## 8.3 Security / Authentication / Authorization

- OIDC provider: external IdP (Authentik), backend registered as OAuth client
- Components: see [5.2.1](./05-building-block-view.md#521-auth-package), flow: see [6.1](./06-runtime-view.md#61-authenticated-api-request)
- Endpoints check permissions only, never role names

### Token rules

| Rule                  | Value                                                                              |
| --------------------- | ---------------------------------------------------------------------------------- |
| Token type            | JWT access token, verified locally; no userinfo call, no fallback                  |
| Algorithms            | asymmetric only: `RS256/384/512`, `ES256/384/512`, `PS256/384/512`; `none`, `HS*` rejected |
| Required claims       | `iss` (= discovery `issuer`), `aud`, `exp`, `sub`                                  |
| Optional claims       | `nbf`, `iat` checked when present                                                  |
| Audience              | `oauth2.audience`, falls back to `oauth2.client_id`; empty `client_id` → startup refused |
| Leeway                | 30 s                                                                               |
| Max token size        | 16 KiB                                                                             |
| Cache                 | discovery + JWKS 1 h                                                               |
| Unknown `kid`         | one JWKS refetch, at most 1 per 60 s                                               |
| Missing `kid`         | accepted only if JWKS has exactly one key                                          |
| IdP fetch failed      | without cached keys: 503 for 5 s (backoff), then retried; with cached keys: served for up to 24 h after the cache expiry (`max_stale_seconds=86400`), refresh retried every 5 s |
| Roles / teams claims  | `oauth2.roles_claim` / `oauth2.teams_claim`; missing or malformed → empty list     |
| Verifier lifetime     | created lazily on first request, not at import                                     |

### Status codes

| Case                                              | Status | Details                                  |
| ------------------------------------------------- | ------ | ---------------------------------------- |
| Header missing, not `Bearer`, empty, garbage, invalid, expired | 401 | `WWW-Authenticate: Bearer`        |
| Permission missing                                | 403    | `Missing permission: <perm>[, <perm>]`   |
| IdP keys / metadata unreachable                   | 503    | generic detail, cause only in log; key cache is in memory per process and is lost on restart; 503 when no cached keys exist (fresh start or restart while the IdP is down), when the stale window (1 h + 24 h) has run out, or when a token has an unknown `kid` while the IdP is down |
| Reservation object rule violated                  | 403    | see ownership rules                      |

### Roles and permissions

- Roles defined in code: `auth/permissions.py` (`ROLES`), no IdP-side permission mapping
- Inclusion: `handout` ⊂ `manager` ⊂ `admin` (`includes`, transitive)
- Unknown roles in token ignored (debug log)
- `CurrentUser.permissions` = union over role closure
- Logged-in = valid token, no role needed

| Permission              | handout | manager | admin | logged-in |
| ----------------------- | :-----: | :-----: | :---: | :-------: |
| `reservation:read_all`  | x       | x       | x     |           |
| `reservation:handout`   | x       | x       | x     |           |
| `reservation:return`    | x       | x       | x     |           |
| `item:edit`             |         | x       | x     |           |
| `picture:edit`          |         | x       | x     |           |
| `item_group:edit`       |         | x       | x     |           |
| `storage_location:edit` |         | x       | x     |           |
| `tag:edit`              |         | x       | x     |           |
| `announcement:edit`     |         | x       | x     |           |
| `notify:item_problem`   |         | x       | x     |           |
| `asset:edit`            |         | x       | x     |           |
| `asset:read_internal`   |         | x       | x     |           |
| `item:delete`           |         |         | x     |           |
| `report:edit`           |         |         | x     |           |
| `reservation:edit_any`  |         |         | x     |           |
| `user:list`             |         |         | x     |           |

- Logged-in users without role: read endpoints, `GET /me`, own / team reservations (create, edit, delete, take, return)
- `GET /reservations` lists all users' reservations to any logged-in user (unchanged, see [risk B9](./11-risks-and-technical-debt.md#111-backend))

### Reservation ownership rules

- Owner = `reservation.user_id == user.id`, or `reservation.team_id` in `user.teams`
- Rules in `auth/ownership.py`

| Operation                       | Allowed if                                                              |
| ------------------------------- | ----------------------------------------------------------------------- |
| read (`GET /reservations/{id}`) | always 200; `code` hidden unless owner / team / `reservation:read_all` / `reservation:edit_any` (legacy behaviour kept, not 403) |
| edit / delete                   | owner / team, or `reservation:edit_any`                                 |
| `take`                          | edit rights, or `reservation:handout` and item state `RESERVED`         |
| `return`                        | edit rights, or `reservation:return` and item state `TAKEN` or `RETURN_PROBLEM` (broken/missing item brought back) |
| `broken`, `missing`             | edit rights, or `reservation:return` and item state `TAKEN`             |
| remove item from reservation    | edit rights (handout role alone is not enough)                          |
| action request with several items | every item action must be allowed, else 403 and nothing changes        |

- "Edit rights" = owner / team or `reservation:edit_any`: not restricted by item state
- Order of checks in `reservation_action` (`api/reservations.py`)
  - No edit rights and no `reservation:handout` / `reservation:return` (or empty item list): 403, before any item lookup
  - Item id not in the reservation: 400 `Items must be in reservation`
  - Item action not allowed in the item's state (`can_do_reservation_action`): 403

- Handout user: take / return on foreign reservations allowed (state-restricted, see table above), `PUT /reservations/{id}` → 403

### Dev simulation kept out of prod

- Simulation only in `depot_server.devtools`; nothing else in `depot_server` can disable or simulate auth
- No config flag, no env var in prod entry point (`NO_AUTH` removed)
- `devtools` excluded from wheel + sdist (hatch config), test `tests/unittest/test_packaging.py`
- Dockerfile: `base` has no `devtools`; only stage `dev` copies it; `prod` = `base`
- CI tags dev image only `<branch>-devauth`
- Dev entry point logs warning `AUTH SIMULATION ACTIVE`
- Integration test `test_devtools_not_in_image` (`tests/integration/test/test_auth.py`) asserts `import depot_server.devtools` fails with `ModuleNotFoundError` in the built image
- Packaged `directory.type: memory` is refused at startup (`check_startup_config`) unless devtools set the directory
- Packaged default `debug: false`
- CORS: `allow_origins` config

### Assets: visibility and permissions

- Visibility per asset: `member` (any logged-in user) | `internal` (needs `asset:read_internal`)
- Default from asset type (`default_visibility`), overridable on upload / patch
- Internal asset without permission → `404`, not 403 (existence hidden): download, info, list (filtered, totals after filter)
  - Dedup hit on an asset the caller cannot read → `409` without id (no existence leak)
- Permissions: `asset:edit` (upload, replace, patch, link, delete, restore), `asset:read_internal`; both for `manager` and `admin`
- Listing deleted assets needs `asset:edit`
- Storage location map: asset must be live and `member`; permission stays `storage_location:edit`; asset used as map cannot become `internal`

### Assets: dedup, references, concurrency

- Dedup by content: sha256 of the file; same live hash → existing asset reused (one asset, one file)
- Shared pointer: many items point to one asset; changing / replacing the file changes it for all
- References computed, not stored: item links (M2M) + storage location `map_asset`; `reference_count` in info
- Lifecycle: upload → grace period (`unreferenced_grace_hours`) → bin if still unreferenced; last unlink → bin at once; bin → purge after `bin_retention_days`
- Recycle bin: `deleted_at` set, row + files kept, restorable
- Replace keeps the previous file (`replaced_*`), restorable until purge; only one generation
- Concurrency: in-process `asyncio.Lock` (`dedup_lock`, per event loop) around lookup + write; DB writes conditional (`update_live`, `bin_released`, `delete_binned`) so another process cannot overwrite a newer state
- Upload size: body capped at `max_upload_mb` + 1 MiB before auth / form parsing; file streamed, never fully in memory
- Filenames informational only (`Content-Disposition` sanitized); paths derived from ids / hash, `path_for` rejects escapes
- Errors: 400 validation, 404, 409 conflict, 413 too large, 415 unsupported type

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

- Repo raises `ItemNotFound` → logic translates it into a domain error (`EntityNotFound`, `InvalidReference`) → `api2/errors.py` maps it to HTTP 404 / 422
- Routes never catch repository exceptions themselves
- Tortoise exception handlers registered via `RegisterTortoise(add_exception_handlers=True)`

## 8.7 Logging

- Python `logging`, level via `log_level` config
- Format: `%(asctime)s [%(levelname)s] [%(name)s] %(message)s`
- Logger `audit` for audited changes

## 8.8 Mail

- `mail/mailer.py` (aiosmtplib), templates in `mail/mail_templates/en_us/` (HTML + TXT, Mako)
- Templates: return reminder, reservation changed, reservation item removed, manager item problem
- Recipient data from `UserDirectory`; locale without template falls back to `en_us`
- Directory outage → recipient skipped, warning logged (see [6.4](./06-runtime-view.md#64-daily-return-reminder))
- `mail.host: dummy` → no mails sent

## 8.9 Testing

- pytest + pytest-asyncio
- `tests/unittest/`: location follows the source package
  - `api2/<module>.py` → `api2/test_<module>.py`; `db2/` → `db/test_<model>.py`; `logic/<feature>/…` → `<feature>/test_<module>.py` (e.g. `assets/`), single logic modules next to the closest feature tests or in their own dir (`tag/`, `item_group/`, `announcement/`)
  - `auth/`, `config/`, `mail/`, `worker/`, `devtools/` → same-named dir; legacy `api/` (v1) tests
  - Not mapped to a package: `test_docker_entrypoint.py`, `test_packaging.py`, `integration_support/`
- Per layer
  - Repository: real queries against the in-memory SQLite fixture `tortoise_db`, no mocks
  - Logic: `tortoise_db` with real repositories; only external things (storage, mail, clock, Celery) are mocked
  - API: minimal app per router, `as_user` fixture for the logged-in user, the logic layer is patched (`patch("depot_server.api2.<module>.<name>", new_callable=AsyncMock)`); asserts status codes, logic-error → HTTP mapping (`api2/errors.py`, asset `_ERROR_STATUS`) and permissions (401/403). Business rules (dedup, visibility, restore) are tested in the logic tests, not through HTTP
  - Worker: task bodies called directly, async bridge, storage and logic replaced
- Test code is fully type-annotated (parameters, fixtures, returns)
- Auth in unit tests: `app.dependency_overrides[get_current_user]` with a `CurrentUser`, or `get_token_verifier` with a fake verifier; `set_user_directory(InMemoryDirectory(...))`
- `tests/integration/`: docker compose stack (postgres, mailpit, backend image, fake IdP with discovery, JWKS, `/test/token`, Authentik users API), `make integration`
- mypy + flake8 via pytest plugins
- Bruno collections for manual API testing

## 8.10 Development Setup

- `uv sync --locked`
- `make run`: mongo container + `depot_server.devtools.app:app` hot reload, simulated admin (`X-Dev-Roles`, `DEPOT_DEV_ROLES`, `DEPOT_DEV_TEAMS`)
- `make run_auth`: `depot_server.api:app` with auth as configured
- `make test`: unit tests; `make integration`: integration stack
- `playground.py`: DB playground

:::info[TODO]

- Frontend crosscutting concepts (i18n, theming, error handling, auth handling)

:::
