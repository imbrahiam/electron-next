import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { auth } from "./auth.js";
import { pool } from "./db.js";
import {
  applyOperations,
  UploadValidationError,
  validateOperations,
} from "./upload.js";

const app = new Hono();

// Better Auth: /api/auth/sign-in/email, /api/auth/token, /api/auth/jwks, ...
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// PowerSync upload endpoint: applies the client CRUD queue to Postgres.
// Session-authenticated (bearer token from the desktop app).
app.post("/api/upload-data", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "unauthorized" }, 401);

  let operations;
  try {
    const body = await c.req.json<{ ops?: unknown }>();
    operations = validateOperations(body.ops);
  } catch (error) {
    if (error instanceof UploadValidationError) {
      return c.json({ error: error.message }, 400);
    }
    return c.json({ error: "invalid JSON body" }, 400);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await applyOperations(client, operations);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  return c.json({ ok: true });
});

const port = Number(process.env.PORT ?? 3001);
const server = serve({ fetch: app.fetch, port });
console.log(`gym-backend listening on :${port}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => {
      void pool.end().finally(() => process.exit(0));
    });
  });
}
