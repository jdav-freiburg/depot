---
sidebar_position: 11
title: 11. Risks and Technical Debt
---

# 11. Risks and Technical Debt

<details>
<summary>arc42 guidance</summary>

- Known risks + technical debt, prioritized
- Mitigation measures

</details>

## 11.1 Backend

| #  | Risk / debt                                       | Details                                                                              | Mitigation                              |
| -- | ------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------- |
| B1 | Two persistence layers                            | lifespan inits Tortoise only, Mongo startup commented out, but v1 API + mail cron still use Mongo `collections` | finish v2, migrate data, remove `db/` + `api/` |
| B2 | ~~v2 endpoints without auth~~ (closed)            | v1 + v2 routers use `get_current_user` / `require(...)` (auth rewrite)               | closed                                  |
| B3 | Data migration Mongo → Postgres                   | not implemented yet                                                                  | migration script + dry run              |
| B4 | Incomplete model logic                            | e.g. `Item.last_inspection` raises `NotImplementedError`                             | implement with report repo              |
| B5 | Missing validators + indices                      | Readme TODOs: validators, useful indices, history model, table meta                  | backlog                                 |
| B6 | Secrets in repo config                            | example config / compose files contain credentials; out of scope of auth rewrite     | separate rework: move to env / secret store, rotate |
| B7 | `TORTOISE_ORM` constant vs `DbConfig`             | two sources of DB config (CLI migrations vs runtime)                                 | unify                                   |
| B8 | Audit log not wired                               | `AuditableRepo` exists, v2 routers don't pass `AuditInfo` yet                        | use for all mutable models              |
| B9 | `GET /reservations` lists all reservations        | any logged-in user sees all users' reservations (unchanged behaviour, codes hidden for strangers) | decide on restricting to own / team + `reservation:read_all` |
| B10 | Stored user ids tie data to the IdP              | reservations, changelog, announcements store token `sub`; switching IdP changes `sub` and orphans them | migration mapping old → new ids before IdP switch |
| B11 | v2 writes record no changelog entry yet          | v2 routers don't pass `AuditInfo` (see B8); who changed what is not recorded         | planned as a separate feature           |
| B12 | Sweep / purge not scheduled                     | `sweep_unreferenced`, `purge_bin` exist but nothing calls them until Step B (Celery beat) | Step B; until then unreferenced assets stay, bin never purged |
| B13 | Lock is in-process                                | `dedup_lock` only serialises within one process / loop; multiple backend instances rely on conditional DB writes only | keep single instance, or DB-level locking |
| B14 | Asset list is N+1                                 | `asset_info` queries references per asset                                            | batch query if lists get large          |
| B15 | Asset code not run on PostgreSQL yet              | unit tests on SQLite; no integration run against PostgreSQL stack yet                | run `make integration`, fix findings    |
| B16 | Previews missing                                  | `preview_status` stays `pending`; `/asset/{id}/preview` not implemented              | Step B                                  |

## 11.2 Frontend

| #  | Risk / debt                         | Details                                                              |
| -- | ----------------------------------- | -------------------------------------------------------------------- |
| F1 | Unmaintained UI dependencies        | Nebular (last Angular 18), ngx-chips (last Angular 13), ngx-file-drop |
| F2 | v2 API migration                    | frontend consumes v1 only                                            |

:::info[TODO]

- Complete frontend risks

:::

## 11.3 Deployment

:::info[TODO]

- Backup / restore, single host, monitoring

:::
