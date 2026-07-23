# Commands

## Desktop app

| Command | Purpose |
| --- | --- |
| `bun run dev` | Compile Electron and start the in-process Next.js development server |
| `bun run lint` | Run ESLint |
| `bun run typecheck` | Type-check Next.js and Electron |
| `bun run test` | Run unit tests and both TypeScript checks |
| `bun run check` | Run lint, tests, type checks, and a production build |
| `bun run build` | Build Next.js standalone output and Electron |
| `bun run build:clean` | Remove generated output before building |
| `bun run start:prod` | Run the most recent production build |
| `bun run dist:mac` | Build a macOS ARM64 DMG |
| `bun run dist:win` | Build a Windows x64 NSIS installer |
| `bun run dist:linux` | Build a Linux x64 AppImage |
| `bun run init -- <name>` | Rename a cloned baseline |

`postinstall` applies the Next.js runtime patch and rebuilds native modules for
the installed Electron ABI.

## Backend

Run these inside `backend/`.

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the Hono auth and upload API on port 3001 |
| `bun run test` | Test upload validation and transactional application |
| `bun run typecheck` | Type-check the backend |
| `bun run check` | Run backend tests and type checking |
| `bun run db:generate` | Generate a Drizzle migration |
| `bun run db:migrate` | Apply migrations to `DATABASE_URL` |

## Local infrastructure

Run these inside `infra/`.

| Command | Purpose |
| --- | --- |
| `docker compose up -d` | Start Postgres and PowerSync |
| `docker compose down` | Stop services without deleting volumes |
| `docker compose down -v` | Stop services and delete local data |
