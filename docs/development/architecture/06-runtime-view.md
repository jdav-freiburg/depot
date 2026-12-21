---
sidebar_position: 6
title: 6. Runtime View
---

# 6. Runtime View

<details>
<summary>arc42 guidance</summary>

- Behavior of building blocks as scenarios
- Important use cases, interactions with external interfaces, error cases

</details>

## 6.1 Authenticated API Request

- Routers depend on `get_current_user` / `require(*permissions)` (`auth/dependencies.py`)
- No userinfo call on the request path, no fallback for rejected tokens
- Token rules: see [8.3](./08-crosscutting-concepts.md#83-security--authentication--authorization)

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant API as FastAPI router
  participant GCU as get_current_user
  participant TV as TokenVerifier
  participant IdP
  participant Req as require(permission)
  FE->>API: request + Authorization: Bearer <token>
  API->>GCU: resolve dependency
  alt header missing / not Bearer / empty
    GCU-->>FE: 401 + WWW-Authenticate: Bearer
  end
  GCU->>TV: verify(token)
  alt metadata + JWKS cached (1 h)
    TV->>TV: use cached keys
  else cache empty / expired
    TV->>IdP: discovery + JWKS
  end
  opt kid unknown (key rotation)
    TV->>IdP: refetch JWKS (max 1 / 60 s)
  end
  alt IdP fetch fails
    TV-->>GCU: IdpUnavailable (immediate 503 for next 5 s)
    GCU-->>FE: 503
  else token invalid / expired
    TV-->>GCU: InvalidToken
    GCU-->>FE: 401 + WWW-Authenticate: Bearer
  else valid
    TV-->>GCU: claims
    GCU->>GCU: CurrentUser.from_claims (roles → permissions)
  end
  GCU->>Req: CurrentUser
  alt permission missing
    Req-->>FE: 403 Missing permission: ...
  else ok
    Req-->>API: CurrentUser
    API-->>FE: response
  end
```

- Reservation endpoints add object-level checks (`auth/ownership.py`) after `require` / `get_current_user`, see [8.3](./08-crosscutting-concepts.md#83-security--authentication--authorization)

## 6.2 v2 CRUD Request (e.g. item group)

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant R as api2 router
  participant Repo as ItemGroupRepo
  participant ORM as Tortoise
  participant DB
  participant L as logic mapper
  FE->>R: POST /api/v2/depot/item_group (ItemGroupPending)
  R->>Repo: create(**data)
  Repo->>ORM: Model(**data).save()
  ORM->>DB: INSERT
  Repo-->>R: DbItemGroup
  R->>L: item_group_from_orm()
  L-->>R: ItemGroup
  R-->>FE: 200 ItemGroup
```

- Not found → `ItemNotFound` → mapped to 404 / 422 in router

## 6.3 Audited Save

- `AuditableRepo.save(obj, AuditInfo(user_id, comment))`

```mermaid
sequenceDiagram
  participant Caller
  participant Repo as AuditableRepo
  participant DB
  Caller->>Repo: save(obj, info)
  Repo->>DB: load current state (pk)
  Repo->>Repo: model_diff(old, new) over data fields
  alt no changes
    Repo-->>Caller: obj (no write)
  else changes
    Repo->>DB: BEGIN
    Repo->>DB: INSERT depot_changelog (old, new, user, comment)
    Repo->>DB: UPDATE object
    Repo->>DB: COMMIT
    Repo-->>Caller: obj
  end
```

## 6.4 Daily Return Reminder

- Started in app lifespan (`mail_cron_startup`)
- Runs daily at `return_reservation_reminder_cron_time`
- `reservation_automatic_return = true` → overdue reservations marked returned
- Otherwise → reminder mails for reservations ended 1 day / 1 week ago
- Still uses legacy MongoDB collections for reservations
- User data (name, email, locale) from `UserDirectory` (Authentik), cached per run
- Directory down (`DirectoryUnavailable`) → recipient skipped + logged, cron keeps running
- Template locale falls back to `en_us`
- Other mails (item removed from reservation, manager item problem) use the same directory; outage → mail not sent, warning logged

```mermaid
sequenceDiagram
  participant Cron as daily cron
  participant DB as MongoDB (legacy)
  participant Dir as UserDirectory
  participant AK as Authentik API
  participant SMTP
  Cron->>DB: find overdue reservations
  alt automatic return
    Cron->>DB: set state = returned
  else reminder
    loop per reservation
      Cron->>Dir: get_user(user_id)
      Dir->>AK: GET /api/v3/core/users/ (cache miss)
      alt Authentik reachable
        AK-->>Dir: user
        Dir-->>Cron: DirectoryUser (name, email, locale)
        Cron->>SMTP: send return reminder (locale template, fallback en_us)
      else unreachable / rejected
        Dir-->>Cron: DirectoryUnavailable
        Cron->>Cron: log warning, skip recipient
      end
    end
  end
```

## 6.5 Dev Override Path

- Dev image / `make run` start `depot_server.devtools.app:app` instead of `depot_server.api:app`
- `devtools/app.py` imports the prod app, sets `dependency_overrides[get_current_user]`, installs `InMemoryDirectory`
- `TokenVerifier` and IdP never contacted; permission guards (`require`) still run on the simulated user
- Default user `dev-user` with role `admin`; per request `X-Dev-Roles: handout,manager` switches roles
- Defaults via env `DEPOT_DEV_ROLES`, `DEPOT_DEV_TEAMS`
- Startup logs warning `AUTH SIMULATION ACTIVE`

```mermaid
sequenceDiagram
  participant FE as Frontend / curl
  participant App as devtools.app (prod app)
  participant Sim as simulated_user
  participant Req as require(permission)
  FE->>App: request (optional X-Dev-Roles)
  App->>Sim: dependency override of get_current_user
  Sim->>Sim: roles = header, else DEPOT_DEV_ROLES, else admin
  Sim-->>App: CurrentUser (resolve_permissions(roles))
  App->>Req: CurrentUser
  alt permission missing
    Req-->>FE: 403
  else ok
    App-->>FE: response
  end
```

## 6.6 Device Handout

- Device auth (`DeviceAuthentication`, `X-Device-Api-Key`) removed, not ported
- Handout now by logged-in user with role `handout` (permissions `reservation:handout`, `reservation:return`, `reservation:read_all`)
- Frontend `device-module` has no working backend until the v2 terminal design

:::info[TODO]

- Full sequence handout / return
- Frontend scenarios (login flow, reservation creation)

:::
