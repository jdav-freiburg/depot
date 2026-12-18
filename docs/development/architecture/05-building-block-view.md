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
    auth["helper/auth.py<br/>OIDC token validation, roles, device auth"]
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
  auth --> legacy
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
| `helper/`         | auth, user helpers, utils                                                   |
| `mail/`           | SMTP mailer, templates (`en_us`), daily return reminder cron                |
| `config/`         | pydantic `Config`, YAML loader, env override logic                          |

### v2 API endpoints (current state)

| Resource           | Path                              | Operations           |
| ------------------ | --------------------------------- | -------------------- |
| Tag                | `/api/v2/depot/tag`               | CRUD                 |
| Announcement       | `/api/v2/depot/announcement`      | CRUD                 |
| Storage location   | `/api/v2/depot/storage_location`  | CRUD                 |
| Item group         | `/api/v2/depot/item_group`        | CRUD                 |

:::info TODO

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

:::info TODO

- Modules: `client-module`, `common-module`, `device-module`
- Services, routing, state handling

:::
