"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BackButton } from "@/components/back-button";
import { storefrontHref, useAdminBase } from "@/lib/admin-path";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { LogoLoader } from "@/components/logo-loader";

const NAV = [
  { path: "", label: "Overview", exact: true },
  { path: "/orders", label: "Orders & verification", exact: false },
  { path: "/products", label: "Products", exact: false },
  { path: "/lookbook", label: "Lookbook", exact: false },
  { path: "/settings", label: "Store settings", exact: false },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const base = useAdminBase();
  const [authed, setAuthed] = useState<boolean | null>(null);

  // The sign-in page lives inside this layout too, but must render without a
  // session. On the admin subdomain the browser path is /login; in dev it is
  // /admin/login.
  const isLogin =
    pathname === `${base}/login` || pathname === "/admin/login" || pathname === "/login";

  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (active) setAuthed(!!d.authenticated);
      })
      .catch(() => {
        if (active) setAuthed(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isLogin || authed !== false) return;
    window.location.assign(`${base}/login`);
  }, [isLogin, authed, base]);

  // The storefront's animated film grain reads as flickering static on a dark
  // surface — the studio runs flat black instead.
  useEffect(() => {
    document.body.classList.add("admin-mode");
    return () => document.body.classList.remove("admin-mode");
  }, []);

  const signOut = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    window.location.assign(`${base}/login`);
  };

  if (isLogin) {
    return <div className="min-h-screen bg-black text-bone">{children}</div>;
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-bone">
        <LogoLoader label="Loading back office" />
      </div>
    );
  }

  const store = storefrontHref();

  return (
    <div className="min-h-screen bg-black text-bone">
      <div className="mx-auto flex max-w-[1500px] flex-col md:flex-row">
        <aside className="shrink-0 border-b border-bone/10 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
          <div className="flex items-center justify-between p-6 md:block">
            <Link href={store} aria-label="AUREM — back office" className="inline-block text-[28px] text-bone">
              <Logo markClassName="h-[1.4em]" />
            </Link>
            <p className="mt-2 hidden text-[10px] uppercase tracking-[0.24em] opacity-50 md:block">Back office</p>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-4 pb-4 md:flex-col md:px-4">
            {NAV.map((n) => {
              const href = n.path === "" ? base || "/" : `${base}${n.path}`;
              const active = n.exact
                ? pathname === href || pathname === `${base}/`
                : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={n.path}
                  href={href}
                  className={cn(
                    "whitespace-nowrap px-4 py-2.5 text-[12px] uppercase tracking-[0.16em] transition-colors",
                    active ? "bg-bone text-ink" : "opacity-60 hover:bg-bone/10 hover:opacity-100"
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
            <Link href={store} className="mt-4 px-4 py-2.5 text-[12px] uppercase tracking-[0.16em] opacity-40 hover:opacity-80">
              ← Storefront
            </Link>
            <button
              onClick={signOut}
              className="px-4 py-2.5 text-left text-[12px] uppercase tracking-[0.16em] opacity-40 hover:opacity-80"
            >
              Sign out
            </button>
          </nav>
        </aside>
        <main className="min-w-0 flex-1 p-5 md:p-10">
          <BackButton fallbackHref={base || "/"} className="opacity-45 hover:opacity-100" />
          {children}
        </main>
      </div>
    </div>
  );
}
