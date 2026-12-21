---
sidebar_position: 2
---

# Deployment

docker compose 

```yaml
....
```

## Startup and migrations

- Compose file: `docker/docker-compose.yaml`, e.g. `docker compose -f docker/docker-compose.yaml <command>`
- Every backend container start runs the database migrations before the API starts
- Migration fails: container exits with the migration's exit code, API does not start
- `DEPOT_MIGRATE_ON_START`: default `true`; only exactly `false` skips migrations (for future worker / beat containers (Step B), which will wait for a healthy backend)
- No manual migrate step before the first start
- Healthcheck: `curl -fsS http://127.0.0.1/api/v1/depot/version`, every 10s, timeout 3s, 5 retries, start period 60s
- Volumes: `assets:/data/assets`, `db:/data/db` (sqlite `depot.sqlite`, `API_CONFIG_DB`)
- `docker/docker-compose.yaml` pins the compose project name `jdav-depot-backend`, so named volumes are `jdav-depot-backend_assets` / `jdav-depot-backend_db`; a deployment that previously ran under another project name gets new empty volumes unless it passes `-p <old-name>` (or migrates the volumes)

## Assets

- Uploaded files live on a volume, mounted at `/data/assets` in the backend container
- `docker/docker-compose.yaml`: named volume `assets`, `API_CONFIG_ASSETS_STORAGE_PATH: "/data/assets"`
- Container runs as user `app`; a pre-existing `assets` volume must be owned by (writable for) `app`
- Back up the volume together with the database (rows reference files)
- Migration `0005_asset_server` runs automatically at container start (see [startup and migrations](#startup-and-migrations))
  - Skipped (`DEPOT_MIGRATE_ON_START=false`) and not migrated: startup logs an error ("Seeding the asset catalog failed"), backend keeps running, asset endpoints fail
- Proxy body size: see [reverse proxy](./reverse-proxy.md)

### Config keys `assets.*`

| Key | Default | Meaning |
|---|---|---|
| `storage_path` | none in code (required); packaged `config.yaml`: `./assets`; compose: `/data/assets` | where files are stored |
| `max_upload_mb` | 50 | max file size; larger upload: 413 |
| `unreferenced_grace_hours` | 24 | unreferenced asset is binned after this time |
| `bin_retention_days` | 30 | binned asset is deleted for good after this time |
| `types` | six types, see below | asset types: `name`, `description`, `default_visibility` (`member` / `internal`) |
| `mime_types` | `image/jpeg`, `image/png`, `image/webp` (`preview: true`), `application/pdf` (no preview) | allowed content types: `mime`, `description`, `preview` |

- Env override: `API_CONFIG_ASSETS_<KEY>`, e.g. `API_CONFIG_ASSETS_MAX_UPLOAD_MB`
- Default types: `item_image`, `gal`, `datasheet`, `map` (member); `inspection_instruction`, `service_certificate` (internal)
- Only content detected from the file itself counts (magic bytes), not the browser's content type
- `internal` assets: only roles with `asset:read_internal` (manager, admin); others get 404

### Seeding of types and mime types

- At every start, `types` and `mime_types` from config are upserted into the database (description, default visibility, preview flag updated)
- Entries removed from config stay in the database; a warning is logged per entry
- No endpoint / UI for types, config only

### Cleanup (not scheduled yet)

- Grace period and bin retention are implemented, but nothing runs the sweep / purge yet (planned with the background worker)
- Until then: unreferenced assets are not binned automatically, bin is not emptied
