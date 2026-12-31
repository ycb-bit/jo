/**
 * Minimal Firestore client for the Cloudflare Workers runtime.
 *
 * firebase-admin's Firestore client loads gRPC/protobufjs, which generates code
 * with `new Function` at import time. workerd blocks that, so the admin SDK
 * cannot load in the Worker. This module talks to the Firestore REST API with
 * plain fetch and authenticates with a service-account JWT signed by WebCrypto.
 *
 * It covers the small subset of the admin SDK API the app uses: collection,
 * doc, where, orderBy, limit, get, set, update, add, delete and runTransaction.
 */

type Json = Record<string, unknown>;
type Value = Json;

const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlEncodeString(s: string): string {
  return base64Url(encoder.encode(s));
}

function base64UrlDecodeBytes(s: string): Uint8Array {
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function pemToDer(pem: string): Uint8Array {
  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  return base64UrlDecodeBytes(body.replace(/\+/g, "-").replace(/\//g, "_"));
}

function projectConfig() {
  return {
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "aurem-4012d",
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || "",
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
  };
}

function documentsBase(projectId = projectConfig().projectId) {
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

function fullName(path: string) {
  return `projects/${projectConfig().projectId}/databases/(default)/documents/${path}`;
}

let tokenCache: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  const { clientEmail, privateKey } = projectConfig();
  if (!clientEmail || !privateKey) {
    throw new Error("Missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY");
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncodeString(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncodeString(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/datastore",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const unsigned = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(privateKey) as unknown as BufferSource,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(unsigned));
  const assertion = `${unsigned}.${base64Url(new Uint8Array(sig))}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${encodeURIComponent(assertion)}`,
  });
  if (!res.ok) {
    throw new Error(`Google token request failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function fsFetch(path: string, init: RequestInit = {}, allowNotFound = false): Promise<Json | null> {
  const token = await getAccessToken();
  const res = await fetch(`${documentsBase()}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (allowNotFound && res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`Firestore ${res.status}: ${text.slice(0, 300)}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return (await res.json()) as Json;
}

// ---------- value encoding / decoding ----------

const SENTINEL = "__fbRestSentinel";

type Sentinel = { [SENTINEL]: "arrayUnion" | "delete" | "serverTimestamp"; values?: unknown[] };

function isSentinel(v: unknown): v is Sentinel {
  return typeof v === "object" && v !== null && SENTINEL in (v as Json);
}

function encodeValue(v: unknown): Value {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") {
    if (Number.isInteger(v) && Math.abs(v) < 2 ** 53) return { integerValue: String(v) };
    return { doubleValue: v };
  }
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) {
    return v.length ? { arrayValue: { values: v.map(encodeValue) } } : { arrayValue: {} };
  }
  if (typeof v === "object") {
    const fields: Json = {};
    for (const [k, val] of Object.entries(v as Json)) {
      if (val === undefined) continue;
      fields[k] = encodeValue(val);
    }
    return { mapValue: { fields } };
  }
  return { nullValue: null };
}

function decodeValue(v: Value | null | undefined): unknown {
  if (!v) return null;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("stringValue" in v) return v.stringValue;
  if ("timestampValue" in v) return Date.parse(String(v.timestampValue));
  if ("bytesValue" in v) return v.bytesValue;
  if ("referenceValue" in v) return v.referenceValue;
  if ("geoPointValue" in v) return v.geoPointValue;
  if ("arrayValue" in v) {
    const arr = (v.arrayValue as { values?: Value[] }).values || [];
    return arr.map(decodeValue);
  }
  if ("mapValue" in v) {
    const fields = ((v.mapValue as { fields?: Record<string, Value> }).fields || {}) as Record<string, Value>;
    const out: Json = {};
    for (const [k, val] of Object.entries(fields)) out[k] = decodeValue(val);
    return out;
  }
  return null;
}

function encodeFields(data: Json): { fields: Json; plainKeys: string[] } {
  const fields: Json = {};
  const plainKeys: string[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || isSentinel(v)) continue;
    fields[k] = encodeValue(v);
    plainKeys.push(k);
  }
  return { fields, plainKeys };
}

// ---------- query helpers ----------

const OP_MAP: Record<string, string> = {
  "==": "EQUAL",
  "!=": "NOT_EQUAL",
  "<": "LESS_THAN",
  "<=": "LESS_THAN_OR_EQUAL",
  ">": "GREATER_THAN",
  ">=": "GREATER_THAN_OR_EQUAL",
  "array-contains": "ARRAY_CONTAINS",
  "in": "IN",
  "not-in": "NOT_IN",
  "array-contains-any": "ARRAY_CONTAINS_ANY",
};

function randomId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += chars[b % chars.length];
  return out;
}

function pathFromName(name: string): string {
  const i = name.indexOf("/documents/");
  return i === -1 ? name : name.slice(i + "/documents/".length);
}

export class DocSnapshot {
  exists: boolean;
  id: string;
  ref: DocReference;
  private _data: any;

  constructor(ref: DocReference, raw: Json | null) {
    this.ref = ref;
    this.id = ref.id;
    this.exists = raw !== null;
    this._data = raw ? decodeValue({ mapValue: { fields: raw.fields || {} } }) : undefined;
  }

  // Match firebase-admin's DocumentSnapshot.data() typing (plain object or undefined).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data(): any {
    return this._data;
  }
}

type QueryState = {
  filters: { field: string; op: string; value: unknown }[];
  orderBy?: { field: string; direction?: string };
  limit?: number;
};

export class DocReference {
  readonly db: FirestoreClient;
  readonly path: string;
  readonly id: string;

  constructor(db: FirestoreClient, path: string) {
    this.db = db;
    this.path = path.replace(/^\/+/, "");
    const parts = this.path.split("/");
    this.id = parts[parts.length - 1];
  }

  async get(): Promise<DocSnapshot> {
    const raw = await fsFetch(`/${this.path}`, {}, true);
    return new DocSnapshot(this, raw);
  }

  async set(data: Json, options?: { merge?: boolean }): Promise<void> {
    const { fields } = encodeFields(data);
    const masks: string[] = [];
    for (const v of Object.values(data)) {
      if (isSentinel(v) && (v as Sentinel)[SENTINEL] === "delete") continue;
    }
    for (const k of Object.keys(data)) {
      if (data[k] !== undefined && !isSentinel(data[k])) masks.push(k);
    }
    const qs = options?.merge && masks.length
      ? `?${masks.map((m) => `updateMask.fieldPaths=${encodeURIComponent(m)}`).join("&")}`
      : "";
    await fsFetch(`/${this.path}${qs}`, {
      method: "PATCH",
      body: JSON.stringify({ fields }),
    });
  }

  async update(data: Json): Promise<void> {
    const writes = [buildUpdateWrite(this.path, data)];
    await commitWrites(writes);
  }

  async delete(): Promise<void> {
    await fsFetch(`/${this.path}`, { method: "DELETE" }, true);
  }
}

function buildUpdateWrite(path: string, data: Json): Json {
  const { fields, plainKeys } = encodeFields(data);
  const mask: string[] = [...plainKeys];
  const transforms: Json[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (!isSentinel(v)) continue;
    const s = v[SENTINEL];
    if (s === "delete") {
      mask.push(k);
    } else if (s === "arrayUnion") {
      transforms.push({
        fieldPath: k,
        appendMissingElements: { values: (v.values || []).map(encodeValue) },
      });
    } else if (s === "serverTimestamp") {
      fields[k] = encodeValue(Date.now());
      mask.push(k);
    }
  }
  const write: Json = {
    update: { name: fullName(path), fields },
    updateMask: { fieldPaths: mask },
  };
  if (transforms.length) write.updateTransforms = transforms;
  return write;
}

async function commitWrites(writes: Json[]): Promise<void> {
  if (!writes.length) return;
  const token = await getAccessToken();
  const projectId = projectConfig().projectId;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`;
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ writes }),
  });
  if (!res.ok) {
    throw new Error(`Firestore commit failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
}

export class QuerySnapshot {
  docs: DocSnapshot[];
  empty: boolean;
  size: number;

  constructor(docs: DocSnapshot[]) {
    this.docs = docs;
    this.empty = docs.length === 0;
    this.size = docs.length;
  }
}

export class CollectionReference {
  readonly db: FirestoreClient;
  readonly collectionId: string;
  private query: QueryState;

  constructor(db: FirestoreClient, collectionId: string, query?: QueryState) {
    this.db = db;
    this.collectionId = collectionId;
    this.query = query || { filters: [] };
  }

  doc(id?: string): DocReference {
    return new DocReference(this.db, `${this.collectionId}/${id || randomId()}`);
  }

  where(field: string, op: string, value: unknown): CollectionReference {
    return new CollectionReference(this.db, this.collectionId, {
      ...this.query,
      filters: [...this.query.filters, { field, op, value }],
    });
  }

  orderBy(field: string, direction?: string): CollectionReference {
    return new CollectionReference(this.db, this.collectionId, {
      ...this.query,
      orderBy: { field, direction },
    });
  }

  limit(n: number): CollectionReference {
    return new CollectionReference(this.db, this.collectionId, { ...this.query, limit: n });
  }

  async add(data: Json): Promise<DocReference> {
    const id = randomId();
    const ref = this.doc(id);
    await ref.set(data);
    return ref;
  }

  async get(): Promise<QuerySnapshot> {
    const fieldFilters = this.query.filters.map((f) => ({
      fieldFilter: {
        field: { fieldPath: f.field },
        op: OP_MAP[f.op] || "EQUAL",
        value: encodeValue(f.value),
      },
    }));
    const structuredQuery: Json = {
      from: [{ collectionId: this.collectionId }],
    };
    if (fieldFilters.length === 1) structuredQuery.where = fieldFilters[0];
    else if (fieldFilters.length > 1) {
      structuredQuery.where = { compositeFilter: { op: "AND", filters: fieldFilters } };
    }
    if (this.query.orderBy) {
      structuredQuery.orderBy = [
        {
          field: { fieldPath: this.query.orderBy.field },
          direction: String(this.query.orderBy.direction || "asc").toLowerCase() === "desc" ? "DESCENDING" : "ASCENDING",
        },
      ];
    }
    if (this.query.limit != null) structuredQuery.limit = this.query.limit;

    const token = await getAccessToken();
    const projectId = projectConfig().projectId;
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`;
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ structuredQuery }),
    });
    if (!res.ok) {
      throw new Error(`Firestore query failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    }
    const rows = (await res.json()) as { document?: Json }[];
    const docs: DocSnapshot[] = [];
    for (const row of rows) {
      if (!row.document) continue;
      const path = pathFromName(String(row.document.name || ""));
      docs.push(new DocSnapshot(this.doc(path.slice(this.collectionId.length + 1)), row.document));
    }
    return new QuerySnapshot(docs);
  }
}

type Tx = {
  getAll: (...refs: DocReference[]) => Promise<DocSnapshot[]>;
  update: (ref: DocReference, data: Json) => void;
};

export class FirestoreClient {
  collection(name: string): CollectionReference {
    return new CollectionReference(this, name);
  }

  async runTransaction(fn: (tx: Tx) => Promise<void> | void): Promise<void> {
    const pending: { ref: DocReference; data: Json }[] = [];
    const tx: Tx = {
      getAll: async (...refs) => Promise.all(refs.map((r) => r.get())),
      update: (ref, data) => {
        pending.push({ ref, data });
      },
    };
    await fn(tx);
    await commitWrites(pending.map(({ ref, data }) => buildUpdateWrite(ref.path, data)));
  }
}

export const FieldValue = {
  arrayUnion: (...elements: unknown[]): Sentinel => ({ [SENTINEL]: "arrayUnion", values: elements }),
  delete: (): Sentinel => ({ [SENTINEL]: "delete" }),
  serverTimestamp: (): Sentinel => ({ [SENTINEL]: "serverTimestamp" }),
};

export function getFirestore(): FirestoreClient {
  return new FirestoreClient();
}

export { pathFromName };
