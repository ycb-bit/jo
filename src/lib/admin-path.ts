"use client";

import { useSyncExternalStore } from "react";

const ADMIN_HOST = (process.env.NEXT_PUBLIC_ADMIN_HOST || "").trim().toLowerCase();

/** True in the back office: under /admin, or anywhere on the admin subdomain. */
export function isAdminArea(pathname: string | null | undefined): boolean {
  if (pathname && (pathname === "/admin" || pathname.startsWith("/admin/"))) return true;
  if (
    typeof window !== "undefined" &&
    ADMIN_HOST &&
    window.location.hostname.toLowerCase() === ADMIN_HOST
  ) {
    return true;
  }
  return false;
}

const noopSubscribe = () => () => {};

/**
 * Link prefix for back-office pages: "" on the admin subdomain (so URLs stay
 * clean: /orders, /products), "/admin" in local dev where the subdomain is off.
 */
export function useAdminBase(): string {
  return useSyncExternalStore(
    noopSubscribe,
    () =>
      typeof window !== "undefined" &&
      ADMIN_HOST &&
      window.location.hostname.toLowerCase() === ADMIN_HOST
        ? ""
        : "/admin",
    () => "/admin"
  );
}

/** Absolute storefront address from the admin subdomain, "/" everywhere else. */
export function storefrontHref(): string {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  if (site) return site;
  if (
    typeof window !== "undefined" &&
    ADMIN_HOST &&
    window.location.hostname.toLowerCase() === ADMIN_HOST
  ) {
    // Subdomain setup (admin.yourdomain.com -> yourdomain.com). For a separate
    // host that is not a subdomain (e.g. a second Vercel project URL), the
    // storefront address must come from NEXT_PUBLIC_SITE_URL; fall back to "/".
    if (!ADMIN_HOST.startsWith("admin.")) return "/";
    const mainHost = ADMIN_HOST.slice("admin.".length);
    const port = window.location.port ? `:${window.location.port}` : "";
    return `${window.location.protocol}//${mainHost}${port}`;
  }
  return "/";
}
