"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { storefrontHref, useAdminBase } from "@/lib/admin-path";

function authMessage(e: unknown): string {
  const code = (e as { code?: string })?.code || "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  ) {
    return "Wrong email or password.";
  }
  if (code === "auth/invalid-email") return "That email address is not valid.";
  if (code === "auth/too-many-requests") return "Too many tries. Wait a minute, then try again.";
  if (code === "auth/network-request-failed") return "No connection. Check the network and try again.";
  return e instanceof Error ? e.message : "Could not sign in.";
}

/** Back-office sign in. Lives on the admin subdomain at /login. */
export default function AdminLoginPage() {
  const { fbUser, loading, isAdmin, signIn, signOut } = useAuth();
  const base = useAdminBase();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && isAdmin) router.replace(base || "/");
  }, [loading, isAdmin, base, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const store = storefrontHref();
  const wrongAccount = !loading && !!fbUser && !isAdmin;

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-16 text-bone">
      <div className="w-full max-w-sm">
        <p className="text-[10px] uppercase tracking-[0.24em] opacity-50">JO Studio · Back office</p>
        <h1 className="font-display mt-3 text-4xl uppercase">Sign in</h1>

        {wrongAccount ? (
          <div className="mt-8 border border-ember/50 p-5 text-[13px] leading-relaxed">
            <p>This account is not an admin.</p>
            <p className="mt-1 opacity-60">Sign out, then sign in with the studio account.</p>
            <button
              onClick={() => signOut()}
              className="mt-5 border border-bone/25 px-4 py-2.5 text-[11px] uppercase tracking-[0.18em] transition-colors hover:border-bone"
            >
              Sign out
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="admin-email" className="text-[10px] uppercase tracking-[0.2em] opacity-50">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        )}

        <p className="mt-10 text-[12px]">
          <Link href={store} className="opacity-45 hover:opacity-100">
            ← Storefront
          </Link>
        </p>
      </div>
    </div>
  );
}
