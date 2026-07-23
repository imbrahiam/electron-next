// Thin RPC to the Electron main process (globalThis bridge, in-process).
export const dynamic = "force-dynamic";

type GymAuth = {
  login(email: string, password: string): Promise<{ ok: boolean; error?: string }>;
  logout(): Promise<void>;
  isLoggedIn(): boolean;
};

function gymAuth(): GymAuth {
  const a = (globalThis as Record<string, unknown>).__gymAuth as GymAuth | undefined;
  if (!a) throw new Error("Auth bridge not ready");
  return a;
}

export async function GET() {
  return Response.json({ loggedIn: gymAuth().isLoggedIn() });
}

export async function POST(req: Request) {
  const { email, password } = await req.json();
  if (typeof email !== "string" || typeof password !== "string") {
    return Response.json({ error: "email and password required" }, { status: 400 });
  }
  const result = await gymAuth().login(email, password);
  if (!result.ok) {
    return Response.json({ error: result.error ?? "login failed" }, { status: 401 });
  }
  return Response.json({ ok: true });
}

export async function DELETE() {
  await gymAuth().logout();
  return Response.json({ ok: true });
}
