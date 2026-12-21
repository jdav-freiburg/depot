---
sidebar_position: 3
title: 3. Context and Scope
---

# 3. Context and Scope

<details>
<summary>arc42 guidance</summary>

- Delimits system from its communication partners
- Business context: domain view on partners + exchanged data
- Technical context: channels / protocols

</details>

## 3.1 Business Context

```mermaid
flowchart LR
  user([Member / User])
  psa([PSA team / Manager])
  admin([Admin])
  depot[[Depot system]]
  idp[(JDAV SSO / IdP)]
  directory[(IdP user directory: Authentik admin API)]
  mail[(Mail server)]

  user -- reserve items, view items --> depot
  psa -- manage items, inspections, handout/return --> depot
  admin -- configure --> depot
  depot -- login, token signing keys (discovery + JWKS) --> idp
  depot -- names, emails, mail locale (service-account token) --> directory
  depot -- notifications --> mail
  mail -- reminders, problem reports --> user
  mail --> psa
```

| Partner       | Input / Output                                                             |
| ------------- | -------------------------------------------------------------------------- |
| Member / user | reservations, item browsing                                                |
| PSA team      | item + group maintenance, inspection reports, handout / return             |
| Admin         | configuration, roles managed in IdP                                        |
| IdP           | authentication (OIDC), token signing keys, roles + teams in token          |
| IdP directory | names, emails, mail locale via Authentik admin API (`/api/v3/core/users/`) |
| Mail server   | outgoing notifications                                                     |

- Handout device (self-service via reservation code): dropped for now, see ADR-009

## 3.2 Technical Context

```mermaid
flowchart LR
  browser[Browser: Angular SPA]
  backend[Backend: FastAPI]
  idp[IdP: OIDC]
  directory[(IdP user directory: Authentik admin API)]
  db[(PostgreSQL / SQLite)]
  mongo[(MongoDB - legacy)]
  smtp[SMTP server]

  browser -- HTTPS REST + Bearer token --> backend
  browser -- OIDC login --> idp
  backend -- discovery + JWKS (local token verification) --> idp
  backend -- /api/v3/core/users/ (service-account token) --> directory
  backend -- Tortoise ORM --> db
  backend -. motor, v1 only .-> mongo
  backend -- SMTP --> smtp
```

| Channel                 | Protocol / format                                                        |
| ----------------------- | ------------------------------------------------------------------------ |
| Frontend → backend      | REST/JSON, `/api/v1/depot/*` (legacy), `/api/v2/depot/*`                 |
| Frontend → IdP          | OIDC authorization code flow (angular-oauth2-oidc)                       |
| Backend → IdP           | discovery + JWKS (JWT validation)                                        |
| Backend → IdP admin API | `/api/v3/core/users/` with service-account token (names, emails, locale) |
| Backend → DB            | asyncpg (Postgres) / sqlite via Tortoise                                 |
| Backend → mail          | SMTP, optional SSL / STARTTLS                                            |

:::info[TODO]

- Frontend: hosting of SPA, runtime config (`env.js`)
- Reverse proxy / TLS termination

:::
