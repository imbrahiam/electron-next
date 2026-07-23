# Next.js + Electron reference application

A production-oriented desktop application built with Next.js App Router,
React Server Components, Electron, local SQLite, and optional PowerSync cloud
synchronization. It is also an integration test for
`@imbrahiam/next-electron-rsc`.

For a minimal new project, use the generator in the sibling
`next-electron-rsc` repository:

```bash
npm create next-electron-rsc@latest my-desktop-app
```

This repository is the larger offline-first example. It demonstrates native
dependencies, encrypted session storage, a local database, a sync backend,
cross-platform installers, and release automation.

## Requirements

- Bun 1.3.14 or newer
- Node.js 22.12 or newer
- macOS, Windows, or Linux for the matching installer target
- Docker only when running the optional local cloud stack

## Start locally

The desktop app works without the backend. In that mode, data stays in the
local SQLite database and sync resumes after authentication and connectivity
return.

```bash
bun install
bun run dev
```

To run the complete local stack:

```bash
cd infra
docker compose up -d

cd ../backend
bun install
bun run db:migrate
bun run dev

cd ..
bun run dev
```

See [SETUP-GUIDE.md](SETUP-GUIDE.md) for authentication, Neon, and PowerSync
configuration.

## Validate and package

```bash
bun run check
bun run dist:mac       # macOS DMG
bun run dist:win       # Windows NSIS installer
bun run dist:linux     # Linux AppImage
```

Build each platform on that platform when native modules or code signing are
involved. Outputs are written to `dist/`.

The verified Apple Silicon build contains a 1.9 MB app archive, 12 MB of
unpacked native dependencies, and a 36 MB traced Next.js runtime. The resulting
DMG is about 108 MB; most of the remaining size is the Electron runtime.

## Architecture

```text
renderer (sandboxed)
    │ narrow, typed preload IPC
Electron main process ── in-process Next.js request handler
    │
local SQLite / PowerSync queue
    │ optional synchronization
PowerSync service ── backend upload API ── Postgres
```

- Production Next.js requests are handled inside Electron without a listening
  TCP port.
- The renderer has `sandbox: true`, context isolation, and no Node integration.
- Navigation, popups, permissions, external URLs, IPC senders, and IPC
  arguments are restricted.
- Session tokens use Electron `safeStorage`; no plaintext token is persisted
  when OS encryption is unavailable.
- Upload operations are validated, allowlisted, capped, parameterized, and
  committed as a database transaction.
- `electron-builder` packages only explicitly required runtime modules and
  Next.js standalone output.

## Initialize after cloning

```bash
bun run init -- my-desktop-app
```

Then replace the generated `com.example.*` app ID, product artwork, signing
identity, and production service URLs before release. Tagging `v*` starts the
GitHub Actions release matrix and creates a draft release with installers.

## More commands

See [COMMANDS.md](COMMANDS.md). Security issues should be reported as described
in [SECURITY.md](SECURITY.md).
