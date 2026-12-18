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
- Decision: OIDC via JDAV Freiburg SSO, roles managed in IdP
- Consequences: no user table in depot, profile lookups at IdP

:::info TODO

- Frontend ADRs (UI library replacement, v2 API migration)
- Deployment ADRs

:::
