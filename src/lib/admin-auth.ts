/**
 * Simple username/password gate for the back office — no Firebase sign-in.
 *
 * Credentials come from ADMIN_USERNAME / ADMIN_PASSWORD (defaults keep the
 * panel usable until those are set in the host env). A correct sign-in sets a
 * signed, httpOnly cookie; API routes accept that cookie as the admin.
 */

export const ADMIN_SESSION_COOKIE = "jo_admin_session";

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export const DEFAULT_ADMIN_USERNAME = "admin";
export const DEFAULT_ADMIN_PASSWORD = "jostudio";

export function adminCredentials() {
  return {
    username: (process.env.ADMIN_USERNAME || DEFAULT_ADMIN_USERNAME).trim(),
    password: process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD,
  };
}

function sessionSecret() {
  const { username, password } = adminCredentials();
  return process.env.ADMIN_SESSION_SECRET || `jo-admin:${username}:${password}`;
}

const encoder = new TextEncoder();

function toB64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return toB64Url(new Uint8Array(sig));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function sessionMaxAge(): number {
  return SESSION_TTL_SECONDS;
}

export async function createAdminSessionToken(): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `v1.${exp}`;
  return `${payload}.${await hmac(payload)}`;
}

export async function verifyAdminSessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  return safeEqual(parts[2], await hmac(`v1.${parts[1]}`));
}

export async function checkAdminCredentials(username: string, password: string): Promise<boolean> {
  const expected = adminCredentials();
  return safeEqual(username.trim(), expected.username) && safeEqual(password, expected.password);
}

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return part.slice(i + 1).trim();
      }
    }
  }
  return undefined;
}

export async function hasAdminSessionFromCookieHeader(
  cookieHeader: string | null
): Promise<boolean> {
  return verifyAdminSessionToken(readCookie(cookieHeader, ADMIN_SESSION_COOKIE));
}
