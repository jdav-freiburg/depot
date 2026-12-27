---
sidebar_position: 5
title: 5. Building Block View
---

# 5. Building Block View

<details>
<summary>arc42 guidance</summary>

- Static decomposition into building blocks (modules, components)
- Hierarchical: level 1 = whitebox of overall system, level 2+ = zoom into blocks

</details>

## 5.1 Level 1: Overall System

```mermaid
flowchart TB
  subgraph depot[Depot]
    fe[Frontend - Angular SPA]
    be[Backend - FastAPI]
    db[(Database)]
    rd[(Redis - Celery broker)]
    wk[Worker - Celery]
  end
  fe -- REST --> be
  be --> db
  be -- enqueue --> rd
  rd --> wk
  wk --> db
```

| Block    | Responsibility                                  | Repo                  |
| -------- | ----------------------------------------------- | --------------------- |
| Frontend | UI for users, PSA team, handout device          | `jdav-depot-frontend` |
| Backend  | REST API, business logic, persistence, mails    | `jdav-depot-backend`  |
| Worker   | previews, scheduled sweep / purge (Celery; beat schedules) | `jdav-depot-backend`  |
| Database | persistent storage                               | –                     |

## 5.2 Level 2: Backend

```mermaid
flowchart TB
  subgraph backend[depot_server]
    app["api/__init__.py<br/>FastAPI app, routers, lifespan, CORS"]
    api1["api/ - v1 routers<br/>items, reservations, pictures,<br/>report_*, users, item_history, version"]
    api2["api2/ - v2 routers<br/>tag, announcement,<br/>storage_location, item_group,<br/>asset (+ asset_delivery)"]
    logic["logic/<br/>use cases, domain errors,<br/>ORM → API mapping"]
    repo["db2/repository/<br/>BaseRepo, AuditableRepo, repos"]
    models["db2/models/<br/>Tortoise models"]
    mig["db2/migrations/<br/>Tortoise migrations"]
    legacy["db/ - legacy<br/>MongoDB collections + migrations"]
    auth["auth/<br/>token verification, permissions,<br/>CurrentUser, ownership, user directory"]
    mail["mail/<br/>mailer, Mako templates, reminder cron"]
    config["config/<br/>config.yaml + env overrides"]
  end

  app --> api1
  app --> api2
  api2 --> logic
  logic --> repo
  logic --> models
  repo --> models
  mig --> models
  api1 --> legacy
  api1 --> auth
  api2 --> auth
  mail --> auth
  mail --> legacy
  app --> mail
  app --> config
```

| Module            | Responsibility                                                              |
| ----------------- | --------------------------------------------------------------------------- |
| `api/__init__.py` | app setup, router mounting (`/api/v1/depot`, `/api/v2/depot`), Tortoise init, mail cron start/stop |
| `api/`            | legacy v1 endpoints + Pydantic models, MongoDB-based                        |
| `api2/`           | v2 endpoints: parse input, call logic, return API model; `errors.py` maps domain errors to 404 / 422 / 400; no `db2` imports |
| `api2/models/`    | v2 Pydantic models and API enums (`Visibility`, `PreviewStatus`, `PsaCategory`; `*Pending` for create / update input) |
| `logic/`          | one module per feature (`tag`, `item_group`, `announcement`, `storage_location`, `assets/`): use cases, `*_from_orm` mappers, db ↔ API enum conversion, domain errors (`logic/errors.py`: `EntityNotFound`, `InvalidReference`) |
| `db2/models/`     | relational data model v2                                                    |
| `db2/repository/` | DB access, generic CRUD (`BaseRepo`), audited saves (`AuditableRepo`)       |
| `db2/migrations/` | schema migrations `0001_initial` … `0005_asset_server`                        |
| `db/`             | legacy MongoDB access (`collections`), legacy migrations                    |
| `auth/`           | authentication + authorization, see [5.2.1](#521-auth-package)             |
| `devtools/`       | dev entry point with simulated auth, not shipped in wheel / prod image     |
| `helper/`         | utils (auth moved to `auth/`); `helper/user.py` resolves user names via the directory (`get_user_directory`) |
| `mail/`           | SMTP mailer, templates (`en_us`), daily return reminder cron                |
| `config/`         | pydantic `Config`, YAML loader, env override logic                          |

### 5.2.1 Auth package

```mermaid
flowchart TB
  subgraph auth["depot_server/auth/"]
    deps["dependencies.py<br/>get_token_verifier, get_current_user, require"]
    ver["verifier.py<br/>TokenVerifier, InvalidToken, IdpUnavailable"]
    user["user.py<br/>CurrentUser"]
    perm["permissions.py<br/>Permission, ROLES, resolve_permissions"]
    own["ownership.py<br/>reservation rules"]
    subgraph dir["directory/"]
      base["base.py<br/>UserDirectory, DirectoryUser"]
      authentik["authentik.py<br/>AuthentikDirectory"]
      mem["memory.py<br/>InMemoryDirectory"]
    end
  end
  subgraph dev["devtools/ (dev image only)"]
    devapp["app.py<br/>prod app + dependency_overrides"]
    sim["sim.py<br/>simulated_user"]
  end
  routers["api/ + api2/ routers"]
  mailm["mail/"]
  idp[(IdP: discovery + JWKS)]
  ak[(Authentik API)]
  routers --> deps
  routers --> own
  deps --> ver
  deps --> user
  user --> perm
  own --> perm
  ver --> idp
  mailm --> base
  authentik -.implements.-> base
  mem -.implements.-> base
  authentik --> ak
  devapp --> deps
  devapp --> sim
  devapp --> mem
  sim --> user
```

| Module                       | Responsibility                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `auth/__init__.py`           | re-exports `CurrentUser`, `Permission`, `get_current_user`, `require`          |
| `auth/verifier.py`           | `TokenVerifier`: OIDC discovery + JWKS cache, strict JWT validation, error types |
| `auth/permissions.py`        | `Permission` enum, `ROLES` (role → permissions, `includes`), `resolve_permissions`, `roles_granting` (roles holding a permission; used for `notify:item_problem` mail recipients) |
| `auth/user.py`               | `CurrentUser` (frozen): `id`, `name`, `email`, `roles`, `teams`, `permissions`; `from_claims`, `has()` |
| `auth/dependencies.py`       | `get_token_verifier` (lazy, cached), `get_current_user`, `require(*permissions)` |
| `auth/ownership.py`          | owner / team checks for reservations: read, edit, action (`take`, `return`, …)  |
| `auth/directory/base.py`     | `UserDirectory` protocol (`get_user`, `list_users`), `DirectoryUser`, `DirectoryUnavailable` |
| `auth/directory/authentik.py`| `AuthentikDirectory`: Authentik `/api/v3/core/users/`, paged, cached (`cache_seconds`) |
| `auth/directory/memory.py`   | `InMemoryDirectory`: dev + tests                                               |
| `auth/directory/__init__.py` | `get_user_directory` (from `directory.type`), `set_user_directory` (tests / dev) |
| `devtools/app.py`            | `uvicorn depot_server.devtools.app:app`: overrides `get_current_user`, sets in-memory directory |
| `devtools/sim.py`            | `simulated_user`: default role `admin`, header `X-Dev-Roles`, env `DEPOT_DEV_ROLES` / `DEPOT_DEV_TEAMS` |

- `helper/auth.py` removed (incl. `Authentication`, `DeviceAuthentication`, `NO_AUTH`)
- `config.oauth2`: `server_metadata_url`, `client_id`, `audience` (falls back to `client_id`), `roles_claim`, `teams_claim`
- `config.directory`: `type` (`authentik` | `memory`), `authentik` (`base_url`, `token`, `role_group_prefix`, `team_group_prefix`, `cache_seconds`)

### 5.2.2 Assets package

```mermaid
flowchart TB
  subgraph assets["depot_server/logic/assets/"]
    service["service.py<br/>AssetService: upload, external, update, replace"]
    lifecycle["lifecycle.py<br/>link / unlink, bin, restore, sweep, purge"]
    storage["storage.py<br/>LocalStorage"]
    sniff["sniff.py<br/>magic-byte detection"]
    access["access.py<br/>can_read, readable_visibilities"]
    catalog["catalog.py<br/>seed types + mimetypes"]
    locking["locking.py<br/>dedup_lock"]
    hook["preview_hook.py<br/>schedule_preview (enqueues asset.generate_preview)"]
  end
  router["api2/asset.py<br/>router, error mapping, body cap"]
  deliv["api2/asset_delivery.py<br/>ETag, cache headers, FileResponse"]
  sl["api2/storage_location.py"]
  repo["db2/repository/asset/<br/>AssetRepo, AssetTypeRepo, MimeTypeRepo"]
  router --> service
  router --> deliv
  sl --> lifecycle
  service --> lifecycle
  service --> storage
  service --> sniff
  service --> access
  service --> hook
  service --> locking
  lifecycle --> locking
  lifecycle --> repo
  service --> repo
  deliv --> storage
  catalog --> repo
```

| Module                         | Responsibility                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `logic/assets/storage.py`      | `LocalStorage`: stream upload to `.tmp/` while hashing + size cap, `commit` (atomic rename), `path_for` (rejects path escape), `delete`, `delete_asset` |
| `logic/assets/sniff.py`        | `detect_mime` via `filetype` (magic bytes, pure Python), `is_external` (http/https uri) |
| `logic/assets/access.py`       | `can_read`, `readable_visibilities` (visibility vs `asset:read_internal`)      |
| `logic/assets/service.py`      | `AssetService`: upload, external link, update, replace file, restore replaced file; dedup |
| `logic/assets/lifecycle.py`    | references (computed), link / unlink, delete → bin, restore, `release_item_references`, `set_location_map`, `sweep_unreferenced`, `purge_bin` |
| `logic/assets/catalog.py`      | `seed_asset_catalog`: upsert types + mimetypes from config at startup          |
| `logic/assets/locking.py`      | `dedup_lock()`: one `asyncio.Lock` per event loop                              |
| `logic/assets/preview_hook.py` | `initial_preview_status` (`pending` for previewable mime, else `none`), `schedule_preview` enqueues `asset.generate_preview` (never raises) |
| `logic/assets/preview.py`      | `generate_preview`: WebP thumbnail (max edge 400 px), status `ready` / `failed`, stale-hash results discarded |
| `logic/assets/use_cases.py`    | API-facing use cases (list, upload, external link, info, update, replace / restore file, restore); return `AssetInfo` / `AssetDelivery`, never ORM objects |
| `logic/assets/convert.py`      | `asset_from_orm` (ORM → `AssetInfo`), `AssetDelivery` DTO (uri, hash, mime, filename, preview uri / status), db ↔ API enum conversion |
| `logic/assets/errors.py`       | `AssetNotFound`, `FileTooLarge`, `UnsupportedMediaType`, `AssetConflict`, `InvalidAssetRequest` |
| `api2/asset.py`                | router `/api/v2/depot/asset`; thin routes calling `logic/assets/use_cases.py`; `AssetRoute` maps domain errors to 400 / 404 / 409 / 413 / 415, caps request body; no `db2` imports |
| `api2/models/asset.py`         | `AssetInfo`, `AssetList`, `AssetPatch`, own `Visibility` / `PreviewStatus` enums (same values as the db enums) |
| `api2/asset_delivery.py`       | works on the `AssetDelivery` DTO; `asset_response` / `preview_response`: ETag, 304, `Cache-Control`, `Content-Disposition`, `FileResponse` (range), 302 for external |
| `db2/repository/asset/`        | `AssetRepo` (conditional writes `update_live`, `bin_released`, `delete_binned`, …), `AssetTypeRepo`, `MimeTypeRepo` |
| `logic/storage_location.py`    | create / update / delete incl. map asset handling via `lifecycle.set_location_map`, compensating delete if the map is rejected on create |
| `api2/storage_location.py`     | thin routes calling `logic/storage_location.py`                                |

- Storage layout: `<storage_path>/<asset_id>/<sha256>`; uri `file://<asset_id>/<sha256>`; temp files in `<storage_path>/.tmp/`
- External assets: uri = http(s) URL, no file, no hash
- Replaced file kept in columns `replaced_*` on the asset (only the last one)
- Item link code isolated in `lifecycle.py` / `AssetRepo` (item model may be reworked)

### v2 API endpoints (current state)

| Resource           | Path                              | Operations           |
| ------------------ | --------------------------------- | -------------------- |
| Tag                | `/api/v2/depot/tag`               | CRUD                 |
| Announcement       | `/api/v2/depot/announcement`      | CRUD                 |
| Storage location   | `/api/v2/depot/storage_location`  | CRUD                 |
| Item group         | `/api/v2/depot/item_group`        | CRUD                 |
| Asset              | `/api/v2/depot/asset`             | list, upload (file / external), download, preview, info, patch, replace file, restore file, delete (bin), restore, link / unlink item |
| Me                 | `/api/v2/depot/me`                | read (user, roles, teams, permissions) |

:::info[TODO]

- Remaining v2 endpoints: items, reservations, reports, changelog
- Verify exact paths via OpenAPI (`/docs`)

:::

### 5.2.3 Worker package

```mermaid
flowchart LR
  beat["beat<br/>schedule: sweep hourly, purge daily 03:00 UTC"]
  broker[(Redis)]
  subgraph worker["depot_server/worker/"]
    app["__init__.py<br/>Celery app, beat_schedule"]
    tasks["asset_tasks.py<br/>asset.generate_preview, asset.sweep_unreferenced, asset.purge_bin"]
    rt["runtime.py<br/>run(): one event loop per process"]
  end
  logic["logic/assets<br/>preview, lifecycle, storage"]
  beat --> broker
  broker --> app
  app --> tasks
  tasks --> rt
  rt --> logic
```

| Module                  | Responsibility                                                                 |
| ----------------------- | ------------------------------------------------------------------------------ |
| `worker/__init__.py`    | Celery app with broker `celery.broker_url`, `task_acks_late`, prefetch 1, beat schedule (UTC) |
| `worker/asset_tasks.py` | `asset.generate_preview(asset_id, sha256)`, `asset.sweep_unreferenced`, `asset.purge_bin` |
| `worker/runtime.py`     | `run(coro_factory)`: one persistent event loop per worker process, Tortoise initialised once, closed on `worker_process_shutdown` |

- Pool must be `prefork`: Tortoise connections are bound to the process's event loop
- Enqueued by `preview_hook.schedule_preview` after upload, file replace and file restore
- Sweep and purge run here, scheduled by beat (exactly one beat instance)

## 5.3 Level 3: Data Model v2

```mermaid
erDiagram
  ItemGroup ||--o{ ItemGroup : parent
  ItemGroup ||--o{ Item : group
  StorageLocation |o--o{ Item : storage_location
  ReportProfile |o--o{ Item : report_profile
  Item }o--o{ Tag : tags
  Item }o--o{ Asset : assets
  Item ||--o{ ReservationLink : item
  Reservation ||--o{ ReservationLink : reservation
  Asset }o--|| AssetType : asset_type
  Asset }o--|| AllowedMimeType : mime
  StorageLocation }o--o| Asset : map_asset
  ReportProfile ||--o{ ReportProfile : parent
  ReportProfile }o--o{ ReportElement : report_elements
  ReportElement ||--o{ ReportElement : parent
  InspectionReport }o--|| ReportProfile : report_profile
  InspectionReport }o--|| Item : item
```

Not linked via FK:

- `ExternalService`: external service contracts (reason, contractor, notes)
- `NewsEntry`: announcements (pinned, visible, expires)
- `Changelog`: audit log, references object via `type_` + `type_id`

| Model             | Table                           | Notes                                                       |
| ----------------- | ------------------------------- | ----------------------------------------------------------- |
| `Item`            | `depot_item`                    | external_id (unique), condition, lendable, dates            |
| `ItemGroup`       | `depot_item_group`              | tree via `parent`, `psa_category`, `id_prefix` + `id_next`, `enforce_exact_item` |
| `StorageLocation` | `depot_storage_location`        | `is_ausgabepflichtig` (handout required)                    |
| `Tag`             | `depot_tag`                     | color, default from `cosmetics.tag_default_color`           |
| `Reservation`     | `depot_reservation`             | type: team / private / external; state: reserved / inventur / maintenance |
| `ReservationLink` | `depot_link_reservation__item`  | borrowed / returned timestamps + messages, collector        |
| `Asset`           | `depot_asset`                   | uri, sha256 hash, mime + type, visibility, bin / reference timestamps, `preview_*`, `replaced_*` |
| `AssetType`       | `depot_asset_type`              | seeded from config (`assets.types`), `default_visibility`    |
| `AllowedMimeType` | `depot_allowed_mimetype`        | mime as PK, `preview` flag, seeded from config (`assets.mime_types`) |
| `ReportProfile`   | `depot_report_profile`          | versioned via `parent_id`, latest = no parent              |
| `ReportElement`   | `depot_report_element`          | versioned via `parent_id`                                   |
| `InspectionReport`| `depot_inspection_report`       | inspector, responsible PSA expert, condition                |
| `ExternalService` | `depot_external_service`        |                                                             |
| `NewsEntry`       | `depot_news_entry`              |                                                             |
| `Changelog`       | `depot_changelog`               | old / new JSON diff, user, comment                          |

## 5.4 Level 2: Frontend

:::info[TODO]

- Modules: `client-module`, `common-module`, `device-module`
- Services, routing, state handling

:::
