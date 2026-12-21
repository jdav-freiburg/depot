---
sidebar_position: 9
title: 9. Architecture Decisions
---

# 9. Architecture Decisions

<details>
<summary>arc42 guidance</summary>

- Important, expensive, critical or risky decisions + rationale
- Format: ADR (context, decision, consequences)

</details>

## ADR-001: Relational DB + Tortoise ORM instead of MongoDB

- Status: in progress (`refactor/data2.0`)
- Context
  - Data is highly relational (items, groups, reservations, reports)
  - Mongo schema hard to evolve, consistency enforced in code
- Decision
  - Tortoise ORM (async, FastAPI integration), PostgreSQL in prod, SQLite in dev
- Consequences
  - FK constraints, transactions, migrations
  - Data migration from Mongo needed
  - Transition period with two persistence layers

## ADR-002: Versioned API, v1 + v2 in parallel

- Status: accepted
- Context: frontend still consumes v1
- Decision: new endpoints under `/api/v2/depot`, v1 kept until frontend migrated
- Consequences: duplicate code paths for a while, v1 removal later

## ADR-003: Repository Pattern

- Status: accepted
- Decision: `RepoInterface` / `BaseRepo` per model in `db2/repository/`
- Consequences: DB access decoupled from routers, testable, consistent CRUD

## ADR-004: Audit Log as JSON Diff

- Status: accepted
- Decision: `AuditableRepo.save` stores partial old / new state in `depot_changelog`
- Consequences: traceability for PSA, generic for all models, no FK to changed object

## ADR-005: External IdP for Authentication

- Status: accepted
- Decision: OIDC via IdP (Authentik), roles managed in IdP, mapping to permissions in code (see ADR-006)
- Consequences: no user table in depot, user data via user directory (ADR-008)

## ADR-006: Permission Model (Rings + Permissions in Code)

- Status: accepted
- Context
  - Endpoints checked role names (`manager` / `admin`), new role `handout` needed
  - IdP should only assign roles, not know the API
- Decision
  - Roles are rings: `handout` ⊂ `manager` ⊂ `admin` (`includes`)
  - Each role grants permissions (`resource:action`), mapping in `auth/permissions.py`
  - Endpoints use `require(Permission.X)`, never role names
  - Role claim + teams claim configurable (`oauth2.roles_claim`, `oauth2.teams_claim`)
- Consequences
  - Changing rights = code change + release, no IdP change
  - Frontend reads `permissions` from `GET /me`
  - Unknown roles ignored

## ADR-007: Dev Entry Point for Simulated Auth

- Status: accepted
- Context: local dev and frontend stack need auth without IdP, simulation must not reach prod
- Options

| Option | Idea                                                       | Verdict  |
| ------ | ---------------------------------------------------------- | -------- |
| A      | separate entry point `devtools.app:app` wraps prod app via `dependency_overrides` | chosen |
| B      | config flag `auth.mode: simulate`, only with `debug: true` | rejected: bypass ships in prod image |
| C      | no simulation, fake IdP also for local dev                 | rejected for now: IdP container + token fetching too much friction; stays possible |

- Decision: A; `devtools` excluded from wheel / sdist; Dockerfile stages `dev` / `prod`; dev image tag `<branch>-devauth`
- Consequences
  - Bypass physically absent from prod image
  - Two entry points (small, dev wraps prod)
  - Prod app never imports simulation code

## ADR-008: IdP-neutral User Directory

- Status: accepted
- Context: old `/profiles` lookup at IdP; need name / email / locale for mails and `GET /users`
- Decision
  - `UserDirectory` protocol (`get_user`, `list_users`), `DirectoryUser`, `DirectoryUnavailable`
  - Only implementation: Authentik admin API (`AuthentikDirectory`, cached); `InMemoryDirectory` for dev + tests
  - `DirectoryUser.id` = token `sub`
  - Token verification stays generic OIDC, independent of directory
- Consequences
  - Other IdP = new directory class, no changes in callers
  - Directory outage → 503 on `/users`, mails skipped (not fatal)

## ADR-009: Device Auth Dropped

- Status: accepted
- Context: `DeviceAuthentication` (shared API key + reservation code) is a shared secret without user identity
- Decision: removed, not ported; handout by logged-in user with role `handout`
- Consequences
  - `device-module` has no working backend until v2 terminal design
  - config `device_api_key` removed

:::info[TODO]

- Frontend ADRs (UI library replacement, v2 API migration)
- Deployment ADRs

:::
