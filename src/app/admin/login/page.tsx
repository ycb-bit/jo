"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { storefrontHref, useAdminBase } from "@/lib/admin-path";
import { Logo, LogoMark } from "@/components/logo";

/** Back-office sign in. Simple username + password set in the host env. */
export default function AdminLoginPage() {
  const base = useAdminBase();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Already signed in? Go straight to the panel.
  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (active && d.authenticated) window.location.assign(base || "/");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [base]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not sign in.");
      window.location.assign(base || "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setBusy(false);
    }
  };

  const store = storefrontHref();

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-16 text-bone">
      <div className="w-full max-w-sm">
        <p className="text-[34px] text-bone">
          <Logo markClassName="h-[1.3em]" />
        </p>
        <p className="mt-3 text-[10px] uppercase tracking-[0.24em] opacity-50">Back office</p>
        <h1 className="font-display mt-2 text-4xl uppercase">Sign in</h1>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="admin-username" className="text-[10px] uppercase tracking-[0.2em] opacity-50">
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-2 w-full border border-bone/20 bg-transparent px-3 py-3 text-[14px] text-bone outline-none focus:border-bone"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="text-[10px] uppercase tracking-[0.2em] opacity-50">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full border border-bone/20 bg-transparent px-3 py-3 text-[14px] text-bone outline-none focus:border-bone"
            />
          </div>

          {error && (
            <p className="border border-red-400/40 bg-red-400/5 px-3 py-2 text-[12px] text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-bone py-3.5 text-[11px] uppercase tracking-[0.2em] text-ink transition-colors hover:bg-ember hover:text-bone disabled:opacity-50"
          >
            {busy ? (
              <span className="inline-flex items-center justify-center gap-2">
                <span className="logo-spin inline-block h-3.5 w-3.5">
                  <LogoMark className="h-full w-full" />
                </span>
                Signing in…
              </span>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <p className="mt-10 text-[12px]">
          <Link href={store} className="opacity-45 hover:opacity-100">
            ← Storefront
          </Link>
        </p>
      </div>
    </div>
  );
}
