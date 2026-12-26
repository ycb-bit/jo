import { NextRequest, NextResponse } from "next/server";

/**
 * One deployment, two front doors:
 *  - the storefront on the main domain — it has no /admin routes at all
 *  - the back office on NEXT_PUBLIC_ADMIN_HOST (e.g. admin.yourdomain.com) —
 *    served from the root: / is the overview, /orders, /products, /settings…
 *
 * When NEXT_PUBLIC_ADMIN_HOST is empty (local dev), everything stays as before
 * and the admin lives at /admin.
 */
const ADMIN_HOST = (process.env.NEXT_PUBLIC_ADMIN_HOST || "").trim().toLowerCase();

function hostOf(req: NextRequest): string {
  return (req.headers.get("x-forwarded-host") || req.headers.get("host") || "")
    .split(":")[0]
    .toLowerCase();
}

export function middleware(req: NextRequest) {
  if (!ADMIN_HOST) return NextResponse.next();

  const { pathname } = req.nextUrl;
  const onAdminHost = hostOf(req) === ADMIN_HOST;

  if (onAdminHost) {
    // Admin pages call their own /api routes on this same origin — leave them.
    if (pathname === "/api" || pathname.startsWith("/api/")) return NextResponse.next();

    // /admin/... typed on the admin subdomain → clean URL.
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      const url = req.nextUrl.clone();
      url.pathname = pathname.slice("/admin".length) || "/";
      return NextResponse.redirect(url, 308);
    }

    // Every page path on this host is served by the admin area.
    const url = req.nextUrl.clone();
    url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
    const res = NextResponse.rewrite(url);
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  // Storefront: the admin does not exist on this host.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const url = req.nextUrl.clone();
    url.protocol = "https:";
    url.hostname = ADMIN_HOST;
    url.port = "";
    url.pathname = pathname.slice("/admin".length) || "/";
    return NextResponse.redirect(url, 308);
  }

  return NextResponse.next();
}

export const config = {
  // Skip Next internals and static files (any path with a dot).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
