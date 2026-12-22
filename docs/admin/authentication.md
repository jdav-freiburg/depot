---
sidebar_position: 4
title: Authentication (Authentik)
---

# Authentication

## Overview

- Login via OpenID Connect (OIDC) against Authentik
- Backend verifies tokens locally (signature via JWKS), no call to Authentik per request
- Backend reads names / emails from the Authentik API (mails, user lists)

```mermaid
flowchart LR
    B[Browser] -->|1. login, OIDC code flow| A[Authentik]
    A -->|2. access token| B
    B -->|3. UI| F[Frontend]
    F -->|4. API call + Bearer token| D[Backend]
    D -->|discovery + JWKS| A
    D -->|"directory API (service account token)"| A
```

- Roles and teams are not stored in the depot: they come from Authentik groups via token claims
- Technical background (token rules, permissions): [arc42 chapter 8.3](../development/architecture/08-crosscutting-concepts.md)

## Authentik setup

- Menu names may differ by Authentik version

### 1. Groups

| Group name | Meaning |
|---|---|
| `depot-role-handout` | role handout |
| `depot-role-manager` | role manager |
| `depot-role-admin` | role admin |
| `depot-team-<name>` | team membership, e.g. `depot-team-psa` |

- Directory → Groups: create the groups, add users
- Prefixes are configurable (`role_group_prefix`, `team_group_prefix`)
- Users without any `depot-role-*` group may log in, but have no extra rights
- Unknown role names are ignored

### 2. Scope mapping (roles and teams claims)

- Customization → Property Mappings → Create → Scope Mapping
- Example name `depot-roles-teams`, scope name `depot` (any name)
- Expression (example, adjust prefixes if changed):

```python
return {
    "roles": [g.name.removeprefix("depot-role-")
              for g in request.user.ak_groups.all()
              if g.name.startswith("depot-role-")],
    "teams": [g.name.removeprefix("depot-team-")
              for g in request.user.ak_groups.all()
              if g.name.startswith("depot-team-")],
}
```

- Claim names must match `oauth2.roles_claim` / `oauth2.teams_claim` (defaults `roles`, `teams`)
- Missing claim = no roles / teams (never an error)

### 3. OAuth2/OpenID provider and application

- Applications → Providers → Create → OAuth2/OpenID Provider
- Settings

| Setting | Value |
|---|---|
| Client type | Public (frontend runs in the browser, PKCE) |
| Client ID | e.g. `depot`; becomes the token audience |
| Redirect URIs | the frontend origin, and `<origin>/assets/silent-refresh.html` (see [Frontend contract](#frontend-contract)) |
| Subject mode | **Based on the User's UUID** (required) |
| Scopes | `openid`, `profile`, `email` and the scope mapping from step 2 |
| Signing key | an asymmetric key (RS256 / ES256 ...); HS256 tokens are rejected |

- Subject mode must be the user UUID: token `sub` has to equal the user id returned by the directory API, otherwise names / emails are not found
- Access token `aud` = provider client id, so `audience` = client id unless changed
- Applications → Applications → Create: bind the provider (slug e.g. `depot`)
- Metadata URL: `https://<authentik>/application/o/<slug>/.well-known/openid-configuration`

### 4. Service account for the directory API

- Directory → Users → Create Service Account (e.g. `depot-directory`)
- Give it permission to read users (view permission on users; role / permission names depend on version)
- Directory → Tokens and App passwords: create an API token for that user, copy the key
- Backend calls `GET /api/v3/core/users/` with `Authorization: Bearer <token>`
- Treat the token as a secret

## Backend configuration

- Config file section `oauth2` and `directory` (see packaged `config.yaml`)

| Key | Meaning | Default | Example | Env var |
|---|---|---|---|---|
| `oauth2.server_metadata_url` | OIDC discovery URL | none (required) | `https://auth.example.org/application/o/depot/.well-known/openid-configuration` | `API_CONFIG_OAUTH2_SERVER_METADATA_URL` |
| `oauth2.client_id` | provider client id | none (required) | `depot` | `API_CONFIG_OAUTH2_CLIENT_ID` |
| `oauth2.client_secret` | not used by the backend | none | | `API_CONFIG_OAUTH2_CLIENT_SECRET` |
| `oauth2.audience` | expected `aud` | `client_id` | `depot` | `API_CONFIG_OAUTH2_AUDIENCE` |
| `oauth2.roles_claim` | claim with role names | `roles` | `roles` | `API_CONFIG_OAUTH2_ROLES_CLAIM` |
| `oauth2.teams_claim` | claim with team names | `teams` | `teams` | `API_CONFIG_OAUTH2_TEAMS_CLAIM` |
| `directory.type` | `authentik` or `memory` (devtools only; startup refuses `memory` otherwise) | `authentik` (model default; packaged `config.yaml` sets `memory`, so production must override it) | `authentik` | `API_CONFIG_DIRECTORY_TYPE` |
| `directory.authentik.base_url` | Authentik base URL | none (required when type is `authentik`) | `https://auth.example.org` | `API_CONFIG_DIRECTORY_AUTHENTIK_BASE_URL` |
| `directory.authentik.token` | service account API token | none (required when type is `authentik`) | `<token>` | `API_CONFIG_DIRECTORY_AUTHENTIK_TOKEN` |
| `directory.authentik.role_group_prefix` | prefix of role groups | `depot-role-` | `depot-role-` | `API_CONFIG_DIRECTORY_AUTHENTIK_ROLE_GROUP_PREFIX` |
| `directory.authentik.team_group_prefix` | prefix of team groups | `depot-team-` | `depot-team-` | `API_CONFIG_DIRECTORY_AUTHENTIK_TEAM_GROUP_PREFIX` |
| `directory.authentik.cache_seconds` | cache time for directory lookups (hits and misses), per process | `60` | `60` | `API_CONFIG_DIRECTORY_AUTHENTIK_CACHE_SECONDS` |
| `debug` | debug mode; logs a WARNING at startup when `true` | `false` (packaged `config.yaml`) | `false` | `API_CONFIG_DEBUG` |

### Environment variables

- Form: `API_CONFIG_<KEY>`, key path joined with `_`, case-insensitive; the value is parsed as YAML
- Every key in the table can be set as a single variable (packaged `config.yaml` contains all of them)
- Whole-map variables (`API_CONFIG_OAUTH2`, `API_CONFIG_DIRECTORY`) replace the section: repeat all required keys
- Do not mix a whole-map variable and single-key variables for the same section: env order is not fixed, the result is undefined
- Packaged default is `directory.type: memory`: the backend refuses to start with it, production must set `API_CONFIG_DIRECTORY_TYPE=authentik`
- Single-variable form:

```yaml
environment:
  API_CONFIG_DIRECTORY_TYPE: authentik
  API_CONFIG_DIRECTORY_AUTHENTIK_BASE_URL: "https://auth.example.org"
  API_CONFIG_DIRECTORY_AUTHENTIK_TOKEN: "<service-account-token>"
```

- Whole-map form:

```yaml
environment:
  API_CONFIG_OAUTH2: "{server_metadata_url: 'https://auth.example.org/application/o/depot/.well-known/openid-configuration', client_id: depot, audience: depot}"
  API_CONFIG_DIRECTORY: "{type: authentik, authentik: {base_url: 'https://auth.example.org', token: '<service-account-token>'}}"
```

### Startup checks

- `directory.type: memory` (packaged default) outside the devtools entry point: `RuntimeError`, the backend does not start
  - Message: `directory.type 'memory' is only for the devtools entry point; set directory.type: authentik with directory.authentik settings`
- `directory.type: authentik` without a `directory.authentik` section: config validation fails
  - Message: `directory.type 'authentik' requires directory.authentik settings`
- `directory.type: authentik` with empty `base_url` or `token`: config validation fails
  - Message: `directory.authentik.base_url and directory.authentik.token must not be empty`
- Empty `oauth2.client_id`: config validation fails (`min_length=1`)
- `debug: true`: starts, logs the WARNING "Server is running in debug mode, don't use this in production!"
- Authentik unreachable at request time: 503

## Where user data comes from

- Permissions: token claims only (`oauth2.roles_claim`, `oauth2.teams_claim`), no call to Authentik
- `GET /me` name and email: token claims `name` (fallback `preferred_username`) and `email`
  - The `profile` and `email` scopes must be requested, otherwise name / email are empty
- `GET /users`, mail recipients and mail locale: directory (Authentik API)
  - Locale from the Authentik user attribute `attributes.settings.locale`, default `en_us`
- Directory details
  - Only `is_active` users are listed
  - Unknown or non-UUID user id in mails and reservation lists: shown as the raw id
  - `GET /users/{id}` for an unknown or non-UUID id: 404
  - Cache: `cache_seconds` per backend process (found and not-found lookups)
  - Ids that are not UUIDs: not found, Authentik is not called
- `GET /users/{id}`
  - With `user:list` (admin): full entry
  - Without `user:list`: only name, email and phone number; picture, roles and teams are `null`
- Warning: the group prefixes must match in both places
  - Scope mapping (`depot-role-`, `depot-team-`) decides permissions
  - `directory.authentik.role_group_prefix` / `team_group_prefix` decides roles / teams listed by the directory
  - If they differ, permissions and mail recipients (e.g. item problem reports) disagree

## Frontend contract

- The frontend sends the access token (a JWT) as `Authorization: Bearer <token>`, not the ID token
- Requested scopes must include the scope that carries `roles` and `teams` (step 2), plus `openid`, `profile`, `email`
- Token `aud` must equal `oauth2.audience`, or `oauth2.client_id` if no audience is set
- Redirect URIs to allow in Authentik (from the frontend OIDC config)
  - `<origin>`: login redirect and post-logout redirect (e.g. `https://depot.example.org`)
  - `<origin>/assets/silent-refresh.html`: silent token refresh

## Roles

| Who | May |
|---|---|
| Logged-in user (no role) | browse the depot, create and manage own reservations |
| `handout` | see reservation codes of all reservations; take items still reserved, report broken/missing items already picked up, and return picked-up or broken/missing items, for any user |
| `manager` | everything of handout, plus edit items, pictures, item groups, storage locations, tags and announcements; upload and manage assets (files), read internal assets; receives item problem reports (admins receive them too) |
| `admin` | everything of manager, plus delete items, edit any reservation, edit reports, list all users |

- Roles are cumulative: handout ⊂ manager ⊂ admin
- Several roles per user: rights are combined
- Role changes take effect at the next login / new token (token lifetime)
- Exact permission names: [arc42 chapter 8.3](../development/architecture/08-crosscutting-concepts.md)

## Dev image (`*-devauth`)

- Image tag `<branch>-devauth`, e.g. `develop-devauth`
- Runs with a simulated admin user, no login, no token check
- For local development and demos only
- **Never deploy it** (no authentication at all)
- Regular tags (`latest`, releases) do not contain the simulation code

## Troubleshooting

| Symptom | Likely cause | Check |
|---|---|---|
| 401 (body always generic: `Not authenticated` / `Invalid token`) | reason is only in the log | set `log_level: DEBUG`, look for `Rejected token: <reason>` |
| 401 | `Authorization` header missing or not `Bearer` | frontend must send `Authorization: Bearer <access token>` |
| 401 | token without `sub` | reason `Missing 'sub' claim` / `invalid sub`; check provider subject mode and scopes |
| 401 | token has no `kid` and the JWKS has several keys | reason `no matching signing key`; provider must put `kid` in the header |
| 401 | unknown `kid` | reason `no matching signing key`; backend refetches JWKS at most once per 60 s; check `server_metadata_url` points to the signing provider |
| 401 | algorithm does not fit the key | reason `algorithm does not match key`; signing key type / curve must match the token `alg` |
| 401 on every request | wrong audience: `audience` / `client_id` differs from token `aud` | decode token (jwt.io offline / `jq`), compare `aud` with config |
| 401 on every request | wrong issuer: `server_metadata_url` points to another provider / slug | discovery `issuer` must equal token `iss` |
| 401 on every request | token expired, missing, or signed with unsupported algorithm (HS256, none) | provider signing key must be asymmetric |
| 401 sporadically | clock skew of backend / Authentik larger than 30 s | fix NTP |
| 403 | user lacks the required role | add user to `depot-role-<role>`, log in again |
| 403 despite group | scope mapping not attached to provider / scope not requested, or claim name differs | token must contain `roles` (or configured claim) |
| 503 | Authentik / JWKS unreachable from backend | network, DNS, TLS of `server_metadata_url`; keys are cached in memory per process for 1 h, then served for up to 24 h while the IdP is unreachable, after that 503; the cache is lost on restart, and a token with an unknown `kid` while the IdP is down also gives 503 |
| 503 on user list (`/users`) | directory API down | backend log: "User directory unavailable: ..."; Authentik reachable at `directory.authentik.base_url`? |
| no mails sent (item problem, item removed, reminder) | directory token wrong or lacks permission, or directory down | backend log: "User directory unavailable, not sending ... mail: Authentik rejected the request (401): check directory token" |
| backend does not start; log shows `RuntimeError: directory.type 'memory' is only for the devtools entry point; set directory.type: authentik with directory.authentik settings` | packaged default `directory.type: memory` still active | set `API_CONFIG_DIRECTORY_TYPE=authentik` plus the base URL and token |
| users "not found" in directory | provider subject mode is not "user UUID" | set subject mode to UUID, log in again |
