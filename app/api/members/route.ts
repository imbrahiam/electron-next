// Runs in-process with Electron main (same pattern as /api/electron),
// so it talks to the local PowerSync SQLite directly — no IPC.
export const dynamic = "force-dynamic";

type GymDb = {
  getAll<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
};

function db(): GymDb {
  const d = (globalThis as Record<string, unknown>).__gymdb as GymDb | undefined;
  if (!d) throw new Error("Local DB not initialized yet");
  return d;
}

export async function GET() {
  const members = await db().getAll(
    "SELECT id, name, created_at FROM members ORDER BY created_at DESC",
  );
  return Response.json(members);
}

export async function POST(req: Request) {
  const { name } = await req.json();
  if (typeof name !== "string" || !name.trim()) {
    return Response.json({ error: "name required" }, { status: 400 });
  }
  await db().execute(
    "INSERT INTO members (id, name, created_at) VALUES (uuid(), ?, datetime('now'))",
    [name.trim()],
  );
  return Response.json({ ok: true });
}
