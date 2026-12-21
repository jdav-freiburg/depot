---
sidebar_position: 2
---

# Deployment

docker compose 

```yaml
....
```

## Assets

- Uploaded files live on a volume, mounted at `/data/assets` in the backend container
- `docker-compose.yaml`: named volume `assets`, `API_CONFIG_ASSETS_STORAGE_PATH: "/data/assets"`
- Container runs as user `app`; a pre-existing `assets` volume must be owned by (writable for) `app`
- Back up the volume together with the database (rows reference files)
- Run the database migrations (`0005_asset_server`) before the first start with assets
  - Not migrated: startup logs an error ("Seeding the asset catalog failed"), backend keeps running, asset endpoints fail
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
