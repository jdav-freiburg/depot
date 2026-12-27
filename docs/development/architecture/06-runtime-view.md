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
  participant L as logic/item_group
  participant Repo as ItemGroupRepo
  participant ORM as Tortoise
  participant DB
  FE->>R: POST /api/v2/depot/item_group (ItemGroupPending)
  R->>L: create_item_group(ItemGroupPending)
  L->>Repo: create(**data) (API enums converted to db enums)
  Repo->>ORM: Model(**data).save()
  ORM->>DB: INSERT
  Repo-->>L: DbItemGroup
  L->>L: item_group_from_orm()
  L-->>R: ItemGroup
  R-->>FE: 200 ItemGroup
```

- Logic raises domain errors (`EntityNotFound` → 404, `InvalidReference` → 422, `InvalidAssetRequest` → 400); `api2/errors.py` maps them to `{"detail": ...}` responses
- Update / delete of a missing row: logic catches the repository's `ItemNotFound` and raises `EntityNotFound` → 404
- Item group update with an unknown `parent` → `InvalidReference` → 422; logic writes the parent as `parent_id` (the ORM `parent` field is the FK relation and expects an `ItemGroup`)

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

## 6.6 Assets

### Upload (`POST /asset`)

- Body size cap before auth / parsing: `max_upload_mb` + 1 MiB overhead (`Content-Length` and streamed) → 413
- Needs `asset:edit`; asset type must exist (400); optional `item_id` must exist (404)
- Stream chunks (64 KiB) to `.tmp/`, hash sha256 + count size; over `max_upload_mb` → 413
- Sniff magic bytes; unknown or mimetype not allowed → 415 (client `Content-Type` ignored)
- Under `dedup_lock`: live asset with same hash?
  - Yes: discard temp, return existing (`200`); caller cannot read it → 409 without id; requested `internal` but existing `member` → 409 with `existing_asset_id`
  - No: rename temp to `<asset_id>/<sha256>`, insert row (`201`), `released_at = now` (grace period starts)
- Optional link to item, `preview_status` = `pending` (previewable mime) / `none`
- Previewable: enqueue `asset.generate_preview` (see [preview](#preview-upload--enqueue--ready)); broker down → upload still `201`, preview stays `pending`
- External (`POST /asset/external`): http / https only, dedup by uri, no file

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant R as asset router
  participant S as AssetService
  participant St as LocalStorage
  participant DB
  FE->>R: POST /asset (multipart)
  R->>R: body cap (413)
  R->>S: upload(chunks, ...)
  S->>St: write_temp (stream, sha256, size cap)
  S->>S: sniff magic bytes (415)
  S->>S: dedup_lock
  S->>DB: find live by hash
  alt duplicate
    S->>St: discard temp
    S-->>FE: 200 existing asset
  else new
    S->>St: commit (rename)
    S->>DB: INSERT asset
    S-->>FE: 201 asset
  end
```

### Download (`GET /asset/{id}`)

- Logged in; binned, unknown or internal-without-`asset:read_internal` → `404`
- External asset → `302` to the url
- `ETag: "<sha256>"`; matching `If-None-Match` → `304` (no body)
- `?v=<sha256>` equal to current hash → `Cache-Control: private, max-age=31536000, immutable`; otherwise `private, no-cache`
- `FileResponse` streams the file, range requests supported
- `Content-Disposition` inline, `?download=true` → attachment; `X-Content-Type-Options: nosniff`

### Preview (upload → enqueue → ready)

- Trigger: upload, file replace or file restore of a previewable (`preview: true`) image
- Backend: `schedule_preview` sends `asset.generate_preview(asset_id, sha256)` to Redis; errors are logged, never fail the request
- Worker: loads the live asset; skips if gone, binned, external or the hash changed
- Worker: renders WebP (max edge 400 px) to `<asset_id>/preview-<sha256>.webp`
  - Success → `ready`, `preview_uri` set; corrupt image → `failed`
  - Write rejected (file replaced / binned meanwhile) → result discarded, status re-read
- `GET /asset/{id}/preview`: `image/webp` when `ready`, else `404`; ETag `"<sha256>-preview"`

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant R as asset router
  participant S as AssetService
  participant Q as Redis
  participant W as Worker
  participant DB
  FE->>R: POST /asset (image)
  R->>S: upload(...)
  S->>DB: INSERT asset (preview_status = pending)
  S->>Q: send_task asset.generate_preview
  S-->>FE: 201 asset (pending)
  Q->>W: asset.generate_preview(asset_id, sha256)
  W->>DB: load live asset, check hash
  W->>W: render WebP (max 400 px)
  W->>DB: set preview_status = ready (if hash unchanged)
  FE->>R: GET /asset/{id}/info
  R-->>FE: preview_status = ready
  FE->>R: GET /asset/{id}/preview
  R-->>FE: 200 image/webp
```

### Unlink → bin

- `DELETE /asset/{id}/item/{item_id}`: removes link; last reference gone → `released_at` + `deleted_at` set at once (bin)
- Never linked: no change (fresh upload keeps grace period)
- `DELETE /asset/{id}`: referenced → `409` unless `?force=true` (removes all links)
- Item delete: `release_item_references(item_id)` (not wired yet, v2 item API missing)
- Storage location map change / delete: previous map asset released the same way

### Restore

- `POST /asset/{id}/restore`: out of bin; `409` if identical live asset exists; unreferenced → new grace period
- `POST /asset/{id}/file/restore`: swaps current and replaced file (`409` if hash of replaced file is already live elsewhere)
- `PUT /asset/{id}/file`: new file becomes current, old current becomes replaced, previous replaced file deleted

### Sweep and purge

- `sweep_unreferenced`: unreferenced (`released_at`) longer than `unreferenced_grace_hours` → bin; conditional write
- `purge_bin`: binned longer than `bin_retention_days` → row deleted first, then asset directory; also drops replaced files older than retention
- Adding a reference clears `released_at` first, so a sweep cannot bin it meanwhile
- Both are plain async functions, run by the worker; scheduled by Celery beat (hourly / daily 03:00 UTC)

## 6.7 Device Handout

- Device auth (`DeviceAuthentication`, `X-Device-Api-Key`) removed, not ported
- Handout now by logged-in user with role `handout` (permissions `reservation:handout`, `reservation:return`, `reservation:read_all`)
- Frontend `device-module` has no working backend until the v2 terminal design

:::info[TODO]

- Full sequence handout / return
- Frontend scenarios (login flow, reservation creation)

:::
