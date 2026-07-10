# Gym App — Next.js + Electron, offline-first

Base para sistema de gimnasios multi-sucursal. Cada máquina corre la app
completa local (funciona sin internet); los datos viven en SQLite local y
sincronizan bidireccional con Postgres en la nube.

## Arquitectura

```
[Cada sucursal]                         [Cloud / local dev]
Electron + Next 16 (in-process)         Postgres  ← fuente de verdad, backups aquí
  └─ SQLite local (PowerSync)  ⇄ sync ⇄ PowerSync service (replica Postgres → clientes)
  └─ UI escribe local SIEMPRE           backend Hono (Better Auth + upload endpoint)
```

- **Escrituras**: UI → route handler Next (in-process) → SQLite local (instantáneo)
  → cola PowerSync → `POST /api/upload-data` del backend → Postgres.
  Sin internet, la cola espera; al reconectar drena sola.
- **Lecturas remotas**: Postgres → logical replication → PowerSync service → SQLite local.
- **Auth**: Better Auth (email/password) en el backend. El main process guarda el
  session token cifrado (`safeStorage`). PowerSync valida JWTs RS256 contra el
  JWKS del backend (`/api/auth/jwks`). Sin sesión la app funciona local-only.
- **Schema**: cliente PowerSync = views sobre JSON → cambios de schema local sin
  migración. Postgres usa Drizzle con convención **additive-only** (columnas
  nuevas nullable; nunca rename/drop hasta que todos los clientes actualicen).

## Dev quickstart

```bash
# 1. Infra local (Postgres + PowerSync service)
cd infra && docker compose up -d

# 2. Backend (auth + upload) — primera vez: migraciones
cd backend && bun install && bun run db:migrate && bun run dev   # :3001

# 3. App desktop
bun install
bun run dev
```

Crear usuario (una vez): `curl -X POST localhost:3001/api/auth/sign-up/email -H 'Content-Type: application/json' -d '{"email":"admin@gym.local","password":"admin1234","name":"Admin"}'`

## Pasar a producción (Neon + PowerSync Cloud)

Ver [SETUP-GUIDE.md](SETUP-GUIDE.md). Resumen: `DATABASE_URL` → Neon,
PowerSync Cloud con `powersync/sync-rules.yaml`, backend deployado, y la app
empaquetada con `POWERSYNC_URL`/`BACKEND_URL` públicos.

## Build & release

```bash
bun run build        # incremental (cache tibio, Turbopack)
bun run build:clean  # frío/determinista — lo usan los publish
bun run dist:mac     # dmg  |  dist:win → nsis x64  |  dist:linux → AppImage
```

- Turbopack en dev y prod (2× más rápido que webpack; validado empaquetado).
- `electron-builder.yml`: asar con whitelist estricta de node_modules (sin la
  negación `!node_modules/**` el asar sube ~600MB); nativos en `asarUnpack`.
- nsis (no msi): genera blockmap → updates diferenciales cuando se re-agregue
  el auto-updater (código en git history, rama `release/setup-publishing`).

## Notas técnicas (no borrar)

- `patches/next+16.2.10.patch`: styled-jsx debe resolver dentro de asar/standalone.
  Regenerar al subir Next (editar `node_modules/next/dist/server/require-hook.js`,
  luego: `npm i --package-lock-only --ignore-scripts && npx patch-package next && rm package-lock.json`).
- `src-electron/index.ts` setea `__NEXT_DEV_SERVER=1` en dev: Next 16.2+ renderiza
  con runtime prod (lee required-server-files.json) si el dev server corre
  in-process sin ese flag. Candidato a mover al bridge (`next-electron-rsc`).
- `src-electron/powersync-worker.ts`: redirige la extensión SQLite de PowerSync
  a `app.asar.unpacked` (dlopen no lee dentro del asar).
- `better-sqlite3` se recompila para el ABI de Electron:
  `npx electron-rebuild -f -w better-sqlite3` (correr tras cambiar versión de
  Electron; requiere override `node-abi` actualizado en package.json).
- `bindings`/`file-uri-to-path` están en `dependencies` a propósito: el colector
  de electron-builder no ve deps transitivas con bun y las dejaba fuera del asar.
# electron-next
# electron-next
