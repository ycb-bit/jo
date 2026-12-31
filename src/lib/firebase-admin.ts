/**
 * Server-side Firebase helpers that run on Cloudflare Workers.
 *
 * The firebase-admin SDK cannot load in workerd (its Firestore client needs
 * gRPC/protobufjs code generation), so data access lives in firestore-rest.ts
 * and ID token checks use WebCrypto against Google's JWK set.
 */

export const runtimeEnv = {
  projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "aurem-4012d",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "aurem-4012d.firebasestorage.app",
};

/** Kept for callers that pass the app into getFirestore(). */
export async function getAdminApp() {
  return { projectId: runtimeEnv.projectId };
}

let jwksCache: { keys: Map<string, JsonWebKey>; expiresAt: number } | null = null;

async function getGoogleKeys(): Promise<Map<string, JsonWebKey>> {
  if (jwksCache && jwksCache.expiresAt > Date.now()) return jwksCache.keys;
  const res = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
  if (!res.ok) throw new Error(`Could not load Google signing keys (${res.status})`);
  const data = (await res.json()) as { keys: (JsonWebKey & { kid?: string })[] };
  const keys = new Map<string, JsonWebKey>();
  for (const key of data.keys) {
    if (key.kid) keys.set(key.kid, key);
  }
  let maxAge = 3600;
  const cc = res.headers.get("cache-control") || "";
  const m = /max-age=(\d+)/.exec(cc);
  if (m) maxAge = Number(m[1]);
  jwksCache = { keys, expiresAt: Date.now() + Math.max(60, maxAge - 60) * 1000 };
  return keys;
}

function decodePart(part: string): string {
  const pad = part.length % 4 ? "=".repeat(4 - (part.length % 4)) : "";
  const bin = atob(part.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function decodeBytes(part: string): Uint8Array {
  const pad = part.length % 4 ? "=".repeat(4 - (part.length % 4)) : "";
  const bin = atob(part.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function verifyIdToken(idToken: string) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Invalid ID token");
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodePart(headerB64)) as { alg?: string; kid?: string };
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported token algorithm");

  const keys = await getGoogleKeys();
  const jwk = keys.get(header.kid);
  if (!jwk) throw new Error("Unknown signing key");

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    decodeBytes(sigB64) as unknown as BufferSource,
    new TextEncoder().encode(`${headerB64}.${payloadB64}`)
  );
  if (!valid) throw new Error("Invalid token signature");

  const payload = JSON.parse(decodePart(payloadB64)) as Record<string, unknown> & {
    sub?: string;
    email?: string;
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    admin?: boolean;
    role?: string;
  };
  const now = Math.floor(Date.now() / 1000);
  const projectId = runtimeEnv.projectId;
  if (payload.aud !== projectId) throw new Error("Wrong token audience");
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error("Wrong token issuer");
  if (!payload.exp || payload.exp <= now) throw new Error("Token expired");
  if (!payload.sub) throw new Error("Token has no subject");

  return {
    ...payload,
    uid: payload.sub,
    email: payload.email || "",
  };
}
