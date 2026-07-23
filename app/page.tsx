"use client";

import { useEffect, useState } from "react";

type Member = { id: string; name: string; created_at: string };

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) onDone();
    else setError((await res.json()).error ?? "login failed");
  }

  return (
    <form onSubmit={submit} className="mt-6 flex max-w-sm flex-col gap-3">
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
      />
      <button
        type="submit"
        className="rounded-md bg-black px-4 py-2 text-sm text-white dark:bg-zinc-50 dark:text-black"
      >
        Sign in
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}

export default function Home() {
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);

  const load = () =>
    fetch("/api/members")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.statusText)))
      .then(setMembers)
      .catch((e) => setError(String(e)));

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((s) => setLoggedIn(s.loggedIn))
      .catch(() => setLoggedIn(false));
    load();
  }, []);

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      setName("");
      load();
    } else {
      setError(await res.text());
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="w-full max-w-xl px-8 py-16">
        <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
          Gym — members (local SQLite + PowerSync)
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Writes hit the local DB first and sync to the cloud when online.
          {loggedIn === false && " Sign in to enable sync (local works offline)."}
          {loggedIn === true && " Signed in — sync active."}
        </p>

        {loggedIn === false && <Login onDone={() => setLoggedIn(true)} />}

        <form onSubmit={addMember} className="mt-6 flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Member name"
            className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm text-black dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
          />
          <button
            type="submit"
            className="rounded-md bg-black px-4 py-2 text-sm text-white dark:bg-zinc-50 dark:text-black"
          >
            Add
          </button>
        </form>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <ul className="mt-6 divide-y divide-zinc-200 dark:divide-zinc-800">
          {members.map((m) => (
            <li key={m.id} className="flex justify-between py-2 text-sm">
              <span className="text-black dark:text-zinc-50">{m.name}</span>
              <span className="text-zinc-500">{m.created_at}</span>
            </li>
          ))}
          {members.length === 0 && !error && (
            <li className="py-2 text-sm text-zinc-500">No members yet.</li>
          )}
        </ul>
      </main>
    </div>
  );
}
