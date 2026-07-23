import path from "path";
import { Worker } from "node:worker_threads";
import { app } from "electron";
import {
  column,
  PowerSyncDatabase,
  Schema,
  Table,
  type AbstractPowerSyncDatabase,
  type PowerSyncBackendConnector,
} from "@powersync/node";
import { getSessionToken, setSessionToken } from "./auth.js";

// Client schema = views over PowerSync's JSON storage; changing it never
// requires a local migration. Keep in sync with backend/db/schema.ts (Neon).
const members = new Table({
  name: column.text,
  created_at: column.text,
});

export const AppSchema = new Schema({ members });

// Local Docker defaults; point at PowerSync Cloud + deployed backend later.
const POWERSYNC_URL = process.env.POWERSYNC_URL ?? "http://localhost:8080";
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

class Connector implements PowerSyncBackendConnector {
  async fetchCredentials() {
    const session = getSessionToken();
    if (!session) throw new Error("not logged in");
    const res = await fetch(`${BACKEND_URL}/api/auth/token`, {
      headers: { Authorization: `Bearer ${session}` },
    });
    if (!res.ok) throw new Error(`token fetch failed: HTTP ${res.status}`);
    const { token } = (await res.json()) as { token: string };
    return { endpoint: POWERSYNC_URL, token };
  }

  async uploadData(db: AbstractPowerSyncDatabase) {
    const tx = await db.getNextCrudTransaction();
    if (!tx) return;
    const res = await fetch(`${BACKEND_URL}/api/upload-data`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getSessionToken() ?? ""}`,
      },
      body: JSON.stringify({
        ops: tx.crud.map((op) => ({
          table: op.table,
          op: op.op,
          id: op.id,
          data: op.opData,
        })),
      }),
    });
    // Throwing keeps the transaction queued; PowerSync retries when online.
    if (!res.ok) throw new Error(`upload failed: HTTP ${res.status}`);
    await tx.complete();
  }
}

let db: PowerSyncDatabase | null = null;
let connected = false;
let connectionPromise: Promise<void> | null = null;

async function connectIfLoggedIn() {
  if (!db || connected || !getSessionToken()) return;
  if (connectionPromise) return connectionPromise;

  connectionPromise = db
    .connect(new Connector())
    .then(() => {
      connected = true;
      console.log(`[db] PowerSync connected → ${POWERSYNC_URL}`);
    })
    .finally(() => {
      connectionPromise = null;
    });
  return connectionPromise;
}

async function login(email: string, password: string) {
  const res = await fetch(`${BACKEND_URL}/api/auth/sign-in/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Better Auth CSRF check needs a trusted Origin; use the app origin
      Origin: "http://localhost:3000",
    },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) return { ok: false as const, error: await res.text() };
  // bearer plugin exposes the session token in this header
  const token = res.headers.get("set-auth-token");
  if (!token) return { ok: false as const, error: "no session token" };
  setSessionToken(token);
  await connectIfLoggedIn();
  return { ok: true as const };
}

async function logout() {
  setSessionToken(null);
  if (db && connected) {
    await db.disconnect();
    connected = false;
  }
}

export async function initDb(): Promise<PowerSyncDatabase> {
  if (db) return db;

  db = new PowerSyncDatabase({
    schema: AppSchema,
    database: {
      dbFilename: "gym.db",
      dbLocation: app.getPath("userData"),
      // Custom worker fixes the SQLite-extension path inside the packaged asar
      openWorker: (_url, opts) =>
        new Worker(new URL("./powersync-worker.js", import.meta.url), opts),
    },
  });
  const g = globalThis as Record<string, unknown>;
  g.__gymdb = db;
  // Next routes run in-process; this is their RPC surface to the main process.
  g.__gymAuth = { login, logout, isLoggedIn: () => !!getSessionToken() };

  if (getSessionToken()) {
    void connectIfLoggedIn().catch((error) => {
      console.warn("[db] cloud sync unavailable; continuing local-only", error);
    });
  } else {
    console.log(
      `[db] local-only (no session); db at ${path.join(app.getPath("userData"), "gym.db")}`,
    );
  }
  return db;
}
