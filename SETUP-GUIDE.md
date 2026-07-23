# Setup — de dev local a producción

## Dev local (todo en tu máquina)

1. `cd infra && docker compose up -d` — Postgres con `wal_level=logical` +
   PowerSync service (open edition, storage en Postgres, sin Mongo).
2. `cd backend && bun install && bun run db:migrate && bun run dev` — migra el
   schema (members + tablas Better Auth) y levanta auth/upload en :3001.
3. Usuario inicial:
   ```bash
   LOCAL_ADMIN_PASSWORD="$(openssl rand -base64 24)"
   curl -X POST localhost:3001/api/auth/sign-up/email \
     -H 'Content-Type: application/json' \
     -d "{\"email\":\"admin@gym.local\",\"password\":\"${LOCAL_ADMIN_PASSWORD}\",\"name\":\"Admin\"}"
   ```
4. `bun run dev` en la raíz. Sign in en la UI → sync activo.

Verificación round-trip:
- Agregar member en la UI → `SELECT * FROM members;` en Postgres lo muestra en segundos.
- `UPDATE members SET name='X' WHERE ...;` en Postgres → la UI lo refleja sola.
- Sin sesión o sin red la app sigue funcionando; la cola sube al reconectar.

## Producción (Neon + PowerSync Cloud)

1. **Neon**: crear proyecto → Settings → habilitar **logical replication**
   (reinicia compute). Crear la publication que PowerSync pide (su guía de Neon).
2. **Backend**: cambiar `DATABASE_URL` en `backend/.env` al conn string de Neon
   → `bun run db:migrate`. Deploy del backend (Vercel funciona con Hono
   zero-config) con env: `DATABASE_URL`, `BETTER_AUTH_URL` (URL pública),
   `BETTER_AUTH_SECRET` (32+ chars aleatorios, `openssl rand -base64 32`).
3. **PowerSync Cloud** (free tier): instancia → conectar Neon → pegar el
   contenido de `powersync/sync-rules.yaml` en el dashboard →
   `client_auth.jwks_uri` = `https://<backend>/api/auth/jwks`, audience `powersync`.
4. **App**: empaquetar con `POWERSYNC_URL` (instancia Cloud) y `BACKEND_URL`
   (backend público). Hoy se leen de `process.env` al arrancar
   (`src-electron/db.ts`); para builds distribuidos, hornearlos en el build o
   en un config file — pendiente al primer release real.

## Auto-updater (pendiente de re-agregar)

El código completo del updater (GitHub Releases privado, electron-updater)
vive en git history — rama `release/setup-publishing`, archivo
`src-electron/github-updater.ts` + bloque `publish` de `electron-builder.yml`.
El target Windows ya es nsis, que genera blockmap → updates diferenciales.

## Migraciones de schema (regla de oro)

Additive-only mientras haya clientes viejos vivos:
- ✅ agregar tabla; agregar columna nullable o con default
- ❌ rename/drop/cambio de tipo → solo tras forzar upgrade de todos los clientes
Cambios se hacen en `backend/db/schema.ts` (Drizzle → Postgres) **y** en
`src-electron/db.ts` (schema PowerSync local, sin migración) **y** en la
whitelist de `backend/src/index.ts` (upload-data).
