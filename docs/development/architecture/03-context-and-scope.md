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
  device([Handout device])
  depot[[Depot system]]
  idp[(JDAV SSO / IdP)]
  mail[(Mail server)]

  user -- reserve items, view items --> depot
  psa -- manage items, inspections, handout/return --> depot
  admin -- configure --> depot
  device -- self-service via reservation code --> depot
  depot -- login, user profiles, roles --> idp
  depot -- notifications --> mail
  mail -- reminders, problem reports --> user
  mail --> psa
```

| Partner        | Input / Output                                                        |
| -------------- | --------------------------------------------------------------------- |
| Member / user  | reservations, item browsing                                           |
| PSA team       | item + group maintenance, inspection reports, handout / return        |
| Admin          | configuration, roles managed in IdP                                   |
| Handout device | borrow / return items using device API key + reservation code         |
| IdP            | authentication (OIDC), user profiles (`/profiles`), roles + teams     |
| Mail server    | outgoing notifications                                                |

## 3.2 Technical Context

```mermaid
flowchart LR
  browser[Browser: Angular SPA]
  device[Device client]
  backend[Backend: FastAPI]
  idp[IdP: OIDC]
  db[(PostgreSQL / SQLite)]
  mongo[(MongoDB - legacy)]
  smtp[SMTP server]

  browser -- HTTPS REST + Bearer token --> backend
  browser -- OIDC login --> idp
  device -- HTTPS REST + X-Device-Api-Key + X-Reservation-Code --> backend
  backend -- JWKS, userinfo, /profiles --> idp
  backend -- Tortoise ORM --> db
  backend -. motor, v1 only .-> mongo
  backend -- SMTP --> smtp
```

| Channel                 | Protocol / format                                         |
| ----------------------- | --------------------------------------------------------- |
| Frontend → backend      | REST/JSON, `/api/v1/depot/*` (legacy), `/api/v2/depot/*`  |
| Frontend → IdP          | OIDC authorization code flow (angular-oauth2-oidc)       |
| Backend → IdP           | JWKS (JWT validation), userinfo, `/profiles` (basic auth) |
| Device → backend        | REST/JSON, API key + reservation code headers             |
| Backend → DB            | asyncpg (Postgres) / sqlite via Tortoise                  |
| Backend → mail          | SMTP, optional SSL / STARTTLS                             |

:::info TODO

- Frontend: hosting of SPA, runtime config (`env.js`)
- Reverse proxy / TLS termination

:::
