---
sidebar_position: 3
---

# Reverse Proxy

## Upload size

- Request body limit of every proxy in front of the backend must allow `assets.max_upload_mb` (default 50) plus ~1 MiB overhead
- Frontend container nginx default `client_max_body_size 5m` is too small: raise it (e.g. `client_max_body_size 60m;`) for `/api/`
- Too small: proxy answers `413` before the backend sees the upload
- Backend itself rejects bodies above `max_upload_mb` + 1 MiB with `413`
