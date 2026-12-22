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

## ADR-010: Asset Storage on Local Filesystem

- Status: accepted
- Context: one host, one backend instance, docker compose
- Decision
  - Files in `<storage_path>/<asset_id>/<sha256>` on a volume; db row holds uri
  - Storage class (`LocalStorage`) is the only file access; external http(s) links as second uri kind
- Consequences
  - Simple, no extra service; no S3 for now; storage isolated in one class (`LocalStorage`), S3 would need an interface extracted
  - Backend, worker and beat share the volume
  - Not horizontally scalable (see ADR-012, 11.1)

## ADR-011: Content-based Dedup, Computed References, Recycle Bin

- Status: accepted
- Decision
  - Same sha256 → same asset (dedup on upload)
  - References computed from links, never stored as counter (no drift)
  - Unreferenced → grace period → bin → retention → purge
  - Replaced file kept once, no version history
- Consequences
  - Shared pointer: edits affect all linked items
  - Lookups per asset to count references (see B14)

## ADR-012: Asset Server in Two Steps

- Status: accepted
- Decision
  - Step A (done): core, sweep / purge as unscheduled functions, `preview_status` stays `pending`
  - Step B (done): Celery + Redis + worker + beat, previews, scheduled sweep / purge
- Consequences
  - Each step reviewable alone; Celery lands as general infrastructure (mail later)
  - Before B: cleanup never ran automatically
  - Broker outage at upload leaves previews `pending` (no automatic re-enqueue, see 11.1 B17)

## ADR-013: `filetype` for Content Detection

- Status: accepted
- Decision: magic bytes via `filetype` (pure Python, no libmagic); client content type ignored
- Consequences
  - Types without magic bytes (e.g. plain text) rejected
  - Allowed set = `assets.mime_types` in config

:::info[TODO]

- Frontend ADRs (UI library replacement, v2 API migration)
- Deployment ADRs

:::
