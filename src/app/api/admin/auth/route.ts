import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  adminCredentials,
  checkAdminCredentials,
  createAdminSessionToken,
  hasAdminSessionFromCookieHeader,
  sessionMaxAge,
} from "@/lib/admin-auth";

export const runtime = "nodejs";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

/** Session check used by the admin layout and sign-in page. */
export async function GET(req: NextRequest) {
  const authed = await hasAdminSessionFromCookieHeader(req.headers.get("cookie"));
  return NextResponse.json({
    authenticated: authed,
    username: authed ? adminCredentials().username : null,
  });
}

/** Sign in with the simple back-office username and password. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!(await checkAdminCredentials(username, password))) {
    return NextResponse.json({ error: "Wrong username or password." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, await createAdminSessionToken(), {
    ...cookieOptions(),
    maxAge: sessionMaxAge(),
  });
  return res;
}

/** Sign out. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  return res;
}
