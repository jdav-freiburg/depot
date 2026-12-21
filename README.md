# Depot Documentation

This website is built using [Docusaurus](https://docusaurus.io/), a modern static website generator.

## Installation

```bash
pnpm install
```

## Local Development

```bash
pnpm start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
pnpm build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Tests

```bash
pnpm test
```

Unit tests for the deployment scripts in `scripts/`.

## Deployment

The docs are published to GitHub Pages by `.github/workflows/docs.yml`. Every version is a separate build in its own folder of the `gh-pages` branch:

| Trigger | URL |
|---|---|
| push to `main` | https://jdav-freiburg.github.io/depot/ (latest, stable link) |
| push of a tag `v*` | https://jdav-freiburg.github.io/depot/v2.0.0/ |
| pull request | https://jdav-freiburg.github.io/depot/pr-preview/pr-12/ (link posted as PR comment, removed when the PR is closed) |

The version picker in the navbar reads `/depot/versions.json`, which lists all released tags. Why versions are built this way instead of with Docusaurus' built-in versioning is explained at the top of `src/theme/NavbarItem/VersionPicker.tsx`.

### Releasing a docs version

```bash
git tag v2.0.0
git push origin v2.0.0
```

### Build settings

`docusaurus.config.ts` reads these environment variables (set by the workflow):

| Variable | Default | Meaning |
|---|---|---|
| `DOCS_BASE_URL` | `/` | where this build is served, e.g. `/depot/v2.0.0/` |
| `DOCS_SITE_ROOT` | `DOCS_BASE_URL` | Pages root that holds `versions.json` (`/depot/`) |
| `DOCS_VERSION_LABEL` | `dev` | label of the version picker |

### One-time setup

- Repository settings → Pages → Source: "Deploy from a branch", branch `gh-pages`, folder `/ (root)`. The branch is created by the first run on `main`.

### Limitations

- Pull requests from forks get no preview: their workflow token cannot write to `gh-pages`. The docs are still built and tested.
- Switching versions in the picker opens the start page of that version, not the same page.
