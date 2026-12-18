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

- `Authentication` dependency in `helper/auth.py`
- Options: `require_manager`, `require_admin`, `require_userinfo`, `auto_error`
- `NO_AUTH=1` → fake user with admin + manager roles (dev only)

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant API as FastAPI router
  participant Auth as Authentication
  participant IdP
  FE->>API: request + Authorization: Bearer <token>
  API->>Auth: resolve dependency
  Auth->>IdP: load server metadata, fetch JWKS
  alt token is JWT
    Auth->>Auth: decode + validate claims
  else opaque token
    Auth->>IdP: userinfo
  end
  Auth->>Auth: check roles (manager / admin)
  alt missing role
    Auth-->>FE: 403
  else ok
    Auth-->>API: token claims
    API-->>FE: response
  end
```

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
- Still uses legacy MongoDB collections

```mermaid
sequenceDiagram
  participant Cron as daily cron
  participant DB as MongoDB (legacy)
  participant IdP
  participant SMTP
  Cron->>DB: find overdue reservations
  alt automatic return
    Cron->>DB: set state = returned
  else reminder
    Cron->>IdP: get_profile(user_id)
    Cron->>SMTP: send return reminder
  end
```

## 6.5 Device Handout

- `DeviceAuthentication`: headers `X-Device-Api-Key` + `X-Reservation-Code`
- Reservation looked up by code (start ≤ today), user profile from IdP

:::info TODO

- Full sequence handout / return at device
- Frontend scenarios (login flow, reservation creation)

:::
