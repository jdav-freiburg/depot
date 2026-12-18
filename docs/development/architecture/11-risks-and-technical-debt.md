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
| B1 | Two persistence layers                            | lifespan inits Tortoise only, Mongo startup commented out, but v1 API, `DeviceAuthentication` + mail cron still use Mongo `collections` | finish v2, migrate data, remove `db/` + `api/` |
| B2 | v2 endpoints without auth                         | `api2/*` routers don't use `Authentication` dependency yet                           | add role checks before release          |
| B3 | Data migration Mongo → Postgres                   | not implemented yet                                                                  | migration script + dry run              |
| B4 | Incomplete model logic                            | e.g. `Item.last_inspection` raises `NotImplementedError`                             | implement with report repo              |
| B5 | Missing validators + indices                      | Readme TODOs: validators, useful indices, history model, table meta                  | backlog                                 |
| B6 | Secrets in repo config                            | example config / compose files contain credentials                                   | move to env / secret store, rotate      |
| B7 | `TORTOISE_ORM` constant vs `DbConfig`             | two sources of DB config (CLI migrations vs runtime)                                 | unify                                   |
| B8 | Audit log not wired                               | `AuditableRepo` exists, v2 routers don't pass `AuditInfo` yet                        | use for all mutable models              |

## 11.2 Frontend

| #  | Risk / debt                         | Details                                                              |
| -- | ----------------------------------- | -------------------------------------------------------------------- |
| F1 | Unmaintained UI dependencies        | Nebular (last Angular 18), ngx-chips (last Angular 13), ngx-file-drop |
| F2 | v2 API migration                    | frontend consumes v1 only                                            |

:::info TODO

- Complete frontend risks

:::

## 11.3 Deployment

:::info TODO

- Backup / restore, single host, monitoring

:::
