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
  end
  fe -- REST --> be
  be --> db
```

| Block    | Responsibility                                  | Repo                  |
| -------- | ----------------------------------------------- | --------------------- |
| Frontend | UI for users, PSA team, handout device          | `jdav-depot-frontend` |
| Backend  | REST API, business logic, persistence, mails    | `jdav-depot-backend`  |
| Database | persistent storage                               | –                     |

## 5.2 Level 2: Backend

```mermaid
flowchart TB
  subgraph backend[depot_server]
    app["api/__init__.py<br/>FastAPI app, routers, lifespan, CORS"]
    api1["api/ - v1 routers<br/>items, reservations, pictures,<br/>report_*, users, item_history, version"]
    api2["api2/ - v2 routers<br/>tag, announcement,<br/>storage_location, item_group"]
    logic["logic/<br/>ORM → API mapping"]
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
  api2 --> repo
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
| `api2/`           | v2 endpoints, CRUD on Tortoise models                                       |
| `api2/models/`    | v2 Pydantic models (`*Pending` for create / update input)                   |
| `logic/`          | `*_from_orm` mappers, business logic                                        |
| `db2/models/`     | relational data model v2                                                    |
| `db2/repository/` | DB access, generic CRUD (`BaseRepo`), audited saves (`AuditableRepo`)       |
| `db2/migrations/` | schema migrations `0001_initial` … `0004_item_group`                        |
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

### v2 API endpoints (current state)

| Resource           | Path                              | Operations           |
| ------------------ | --------------------------------- | -------------------- |
| Tag                | `/api/v2/depot/tag`               | CRUD                 |
| Announcement       | `/api/v2/depot/announcement`      | CRUD                 |
| Storage location   | `/api/v2/depot/storage_location`  | CRUD                 |
| Item group         | `/api/v2/depot/item_group`        | CRUD                 |
| Me                 | `/api/v2/depot/me`                | read (user, roles, teams, permissions) |

:::info[TODO]

- Remaining v2 endpoints: items, reservations, assets, reports, changelog
- Verify exact paths via OpenAPI (`/docs`)

:::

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
| `Asset`           | `depot_asset`                   | uri, sha256 hash, mime + type                               |
| `AssetType`       | `depot_asset_type`              | seeded: item_image, gal, datasheet, inspection_instruction, map, service_certificate |
| `AllowedMimeType` | `depot_allowed_mimetype`        | mime as PK                                                  |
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
