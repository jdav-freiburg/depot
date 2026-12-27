---
sidebar_position: 4
title: 4. Solution Strategy
---

# 4. Solution Strategy

<details>
<summary>arc42 guidance</summary>

- Fundamental decisions + solution approaches
- Technology choices, top-level decomposition, approach to quality goals

</details>

## 4.1 Backend

- Single FastAPI service, stateless, async throughout
- Layered structure
  - API layer (`api/`, `api2/`): routers, Pydantic request / response models (own enums), HTTP status mapping
    - v2 (`api2/`) imports only `logic/`, its own `api2/models/`, `auth/`, `config/`, never `db2/`
  - Logic layer (`logic/`): use cases, business rules, ORM → API model conversion (`<feature>_from_orm`), domain errors
  - Persistence layer (`db2/`): Tortoise models + repository classes
  - Dependencies point downward only: `api2/` → `logic/` → `db2/`
- Data model v2 migration (branch `refactor/data2.0`)
  - From: MongoDB / motor, document collections (`db/`, `api/` → `/api/v1/depot`)
  - To: relational model via Tortoise ORM (`db2/`, `api2/` → `/api/v2/depot`)
  - v1 + v2 routers mounted side by side during transition
- Repository pattern: `BaseRepo` / `AuditableRepo` encapsulate DB access
- Audit log: changes stored as JSON diff (old / new) in `depot_changelog`
- Auth delegated to external IdP, backend only validates tokens + checks roles
- Configuration: YAML file + env var overrides → 12-factor-ish container config

## 4.2 Frontend

:::info[TODO]

- Angular SPA, module structure (client / common / device modules)
- Migration plan to v2 API

:::

## 4.3 Deployment

:::info[TODO]

- Container-based deployment (docker compose)
- Target: Postgres instead of MongoDB

:::

## 4.4 Mapping Quality Goals → Approaches

| Quality goal    | Approach                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Traceability    | audit log via `AuditableRepo`, `created_by` / `updated_by` fields                                                                   |
| Maintainability | relational model, repository pattern, typed Pydantic models, tests                                                                  |
| Security        | central OIDC IdP, permission checks via FastAPI dependencies (`get_current_user`, `require(...)`), roles map to permissions in code |
| Operability     | single container + DB, config via env vars                                                                                          |
