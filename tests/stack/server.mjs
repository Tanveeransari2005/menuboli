// Local Supabase stand-in for tests (NOT for production).
//  - Real PostgreSQL 17 (embedded-postgres binaries) running the real migration
//  - Real PostgREST 12 for /rest/v1 (verifies JWTs, sets role + request.jwt.claims, so RLS is real)
//  - A small GoTrue-compatible /auth/v1 (signup, password login, refresh, user, recover/verify, logout)
//  - A small Storage-compatible /storage/v1 that writes storage.objects AS THE CALLER'S ROLE,
//    so the storage RLS policies from the migration decide every upload/delete
//  - Static hosting of dist/ with SPA fallback
// Usage: node tests/stack/server.mjs   (env: PG_BIN, POSTGREST_BIN, AUTOCONFIRM=1)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const HOME = process.env.HOME;
const PG_BIN = process.env.PG_BIN || `${HOME}/opt/pg/bin`;
const POSTGREST = process.env.POSTGREST_BIN || `${HOME}/opt/bin/postgrest`;
const PG_PORT = +process.env.PG_PORT || 54329, REST_PORT = +process.env.REST_PORT || 54330;
const API_PORT = +process.env.API_PORT || 54321, WEB_PORT = +process.env.WEB_PORT || 4173;
const DATA = process.env.PG_DATA || "/tmp/menuboli-pg";
const FILES = process.env.FILES_DIR || "/tmp/menuboli-files";
const DIST = process.env.DIST_DIR || path.join(ROOT, "dist");
const JWT_SECRET = "local-test-secret-local-test-secret-0123456789";
const AUTOCONFIRM = process.env.AUTOCONFIRM !== "0";
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;

// ---------- JWT ----------
const b64u = (b) => Buffer.from(b).toString("base64url");
export function signJwt(payload) {
  const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" })), p = b64u(JSON.stringify(payload));
  const s = crypto.createHmac("sha256", JWT_SECRET).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${s}`;
}
function verifyJwt(tok) {
  try {
    const [h, p, s] = tok.split(".");
    const exp = crypto.createHmac("sha256", JWT_SECRET).update(`${h}.${p}`).digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp))) return null;
    const c = JSON.parse(Buffer.from(p, "base64url"));
    if (c.exp && c.exp < Date.now() / 1000) return null;
    return c;
  } catch { return null; }
}
export const ANON_KEY = signJwt({ iss: "supabase-local", role: "anon", iat: 1765000000, exp: 2081000000 });

// ---------- Postgres ----------
let pool;
async function startPostgres(fresh) {
  if (fresh) fs.rmSync(DATA, { recursive: true, force: true });
  if (!fs.existsSync(path.join(DATA, "PG_VERSION"))) {
    execFileSync(`${PG_BIN}/initdb`, ["-D", DATA, "-U", "postgres", "--auth=trust", "-E", "UTF8", "--locale=C"], { stdio: "ignore" });
  }
  try { execFileSync(`${PG_BIN}/pg_ctl`, ["-D", DATA, "stop", "-m", "fast"], { stdio: "ignore" }); } catch {}
  execFileSync(`${PG_BIN}/pg_ctl`, ["-D", DATA, "-o", `-p ${PG_PORT} -k /tmp -c listen_addresses=127.0.0.1`, "-l", "/tmp/menuboli-pg.log", "-w", "start"], { stdio: "ignore" });
  pool = new pg.Pool({ host: "127.0.0.1", port: PG_PORT, user: "postgres", database: "postgres", max: 8 });
}
export async function resetDatabase() {
  const c = await pool.connect();
  try {
    await c.query(`drop schema if exists public cascade; create schema public; grant usage on schema public to anon, authenticated, service_role;
                   grant all on schema public to postgres;`).catch(() => {});
    await c.query(fs.readFileSync(path.join(ROOT, "tests/stack/supabase-stub.sql"), "utf8"));
    await c.query("truncate auth.users cascade; delete from storage.objects; delete from storage.buckets;");
    const dir = path.join(ROOT, "supabase/migrations");
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      await c.query(fs.readFileSync(path.join(dir, f), "utf8"));
    }
    // run it a second time: the migration must be safe to re-run
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      await c.query(fs.readFileSync(path.join(dir, f), "utf8"));
    }
    await c.query("notify pgrst, 'reload schema'");
  } finally { c.release(); }
  fs.rmSync(FILES, { recursive: true, force: true });
  fs.mkdirSync(FILES, { recursive: true });
  outbox.length = 0;
}
export const db = () => pool;

// run fn(client) inside a transaction as a given role + JWT claims (exactly what PostgREST does)
async function asRole(claims, fn) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query(`select set_config('role', $1, true), set_config('request.jwt.claims', $2, true)`, [claims.role || "anon", JSON.stringify(claims)]);
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
}

// ---------- PostgREST ----------
let rest;
function startPostgrest() {
  const conf = `/tmp/menuboli-postgrest.conf`;
  fs.writeFileSync(conf, [
    `db-uri = "postgres://authenticator:authpass@127.0.0.1:${PG_PORT}/postgres"`,
    `db-schemas = "public"`, `db-anon-role = "anon"`, `jwt-secret = "${JWT_SECRET}"`,
    `server-host = "127.0.0.1"`, `server-port = ${REST_PORT}`, `db-channel-enabled = true`, `log-level = "warn"`,
  ].join("\n"));
  rest = spawn(POSTGREST, [conf], { stdio: ["ignore", "pipe", "pipe"] });
  rest.stderr.on("data", (d) => process.env.STACK_DEBUG && process.stderr.write("[postgrest] " + d));
  return new Promise((res, rej) => {
    let n = 0;
    const t = setInterval(() => {
      http.get(`http://127.0.0.1:${REST_PORT}/`, (r) => { r.resume(); clearInterval(t); res(); }).on("error", () => { if (++n > 100) { clearInterval(t); rej(new Error("postgrest did not start")); } });
    }, 100);
  });
}

// ---------- Auth (GoTrue subset) ----------
export const outbox = [];
const refreshTokens = new Map(); // token -> user id
const hashPw = (pw, salt = crypto.randomBytes(16).toString("hex")) => `${salt}:${crypto.scryptSync(pw, salt, 32).toString("hex")}`;
const checkPw = (pw, stored) => { if (!stored) return false; const [s, h] = stored.split(":"); return crypto.timingSafeEqual(Buffer.from(h, "hex"), crypto.scryptSync(pw, s, 32)); };
const userJson = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.email_confirmed_at, confirmed_at: u.email_confirmed_at,
  phone: "", app_metadata: u.raw_app_meta_data || {}, user_metadata: u.raw_user_meta_data || {}, identities: [], created_at: u.created_at, updated_at: u.updated_at, last_sign_in_at: u.last_sign_in_at });
function session(u) {
  const now = Math.floor(Date.now() / 1000), expires_in = 3600;
  const access_token = signJwt({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", iat: now, exp: now + expires_in, session_id: crypto.randomUUID() });
  const refresh_token = crypto.randomBytes(24).toString("hex");
  refreshTokens.set(refresh_token, u.id);
  return { access_token, token_type: "bearer", expires_in, expires_at: now + expires_in, refresh_token, user: userJson(u) };
}
const authErr = (res, status, code, msg) => send(res, status, { code: status, error_code: code, msg });
const emailOk = (e) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

async function handleAuth(req, res, url, body) {
  const p = url.pathname.replace(/^\/auth\/v1/, "");
  const q = (sql, a) => pool.query(sql, a).then((r) => r.rows);
  if (p === "/settings") return send(res, 200, { external: { email: true }, disable_signup: false, mailer_autoconfirm: AUTOCONFIRM });
  if (p === "/signup" && req.method === "POST") {
    const email = String(body.email || "").trim().toLowerCase(), pw = String(body.password || "");
    if (!emailOk(email)) return authErr(res, 400, "validation_failed", "Unable to validate email address: invalid format");
    if (pw.length < 6) return authErr(res, 422, "weak_password", "Password should be at least 6 characters.");
    const ex = await q("select * from auth.users where email=$1", [email]);
    if (ex.length) return authErr(res, 422, "user_already_exists", "User already registered");
    const [u] = await q(`insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data, confirmation_token)
      values ($1,$2,$3,$4,$5) returning *`, [email, hashPw(pw), AUTOCONFIRM ? new Date() : null, body.data || {}, crypto.randomBytes(16).toString("hex")]);
    if (AUTOCONFIRM) return send(res, 200, session(u));
    outbox.push({ to: email, type: "signup", link: `${API_URL}/auth/v1/verify?token=${u.confirmation_token}&type=signup&redirect_to=${encodeURIComponent(url.searchParams.get("redirect_to") || WEB_URL)}` });
    return send(res, 200, userJson(u));
  }
  if (p === "/token" && req.method === "POST") {
    const gt = url.searchParams.get("grant_type");
    if (gt === "password") {
      const email = String(body.email || "").trim().toLowerCase();
      const [u] = await q("select * from auth.users where email=$1", [email]);
      if (!u || !checkPw(String(body.password || ""), u.encrypted_password)) return authErr(res, 400, "invalid_credentials", "Invalid login credentials");
      if (!u.email_confirmed_at) return authErr(res, 400, "email_not_confirmed", "Email not confirmed");
      await q("update auth.users set last_sign_in_at=now() where id=$1", [u.id]);
      return send(res, 200, session(u));
    }
    if (gt === "refresh_token") {
      const id = refreshTokens.get(body.refresh_token);
      if (!id) return authErr(res, 400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
      refreshTokens.delete(body.refresh_token);
      const [u] = await q("select * from auth.users where id=$1", [id]);
      if (!u) return authErr(res, 400, "user_not_found", "User not found");
      return send(res, 200, session(u));
    }
    return authErr(res, 400, "unsupported_grant_type", "unsupported grant type");
  }
  if (p === "/recover" && req.method === "POST") {
    const email = String(body.email || "").trim().toLowerCase();
    const tok = crypto.randomBytes(16).toString("hex");
    const r = await q("update auth.users set recovery_token=$2 where email=$1 returning id", [email, tok]);
    if (r.length) outbox.push({ to: email, type: "recovery", link: `${API_URL}/auth/v1/verify?token=${tok}&type=recovery&redirect_to=${encodeURIComponent(url.searchParams.get("redirect_to") || WEB_URL)}` });
    return send(res, 200, {});
  }
  if (p === "/verify" && req.method === "GET") {
    const tok = url.searchParams.get("token"), type = url.searchParams.get("type"), to = url.searchParams.get("redirect_to") || WEB_URL;
    const col = type === "recovery" ? "recovery_token" : "confirmation_token";
    const [u] = await q(`update auth.users set ${col}=null, email_confirmed_at=coalesce(email_confirmed_at, now()) where ${col}=$1 and $1 is not null returning *`, [tok]);
    if (!u) { res.writeHead(303, { location: `${to}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired` }); return res.end(); }
    const s = session(u);
    res.writeHead(303, { location: `${to}#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=${s.expires_in}&refresh_token=${s.refresh_token}&token_type=bearer&type=${type}` });
    return res.end();
  }
  const claims = bearer(req);
  if (p === "/user") {
    if (!claims || claims.role !== "authenticated") return authErr(res, 401, "no_authorization", "This endpoint requires a Bearer token");
    let [u] = await q("select * from auth.users where id=$1", [claims.sub]);
    if (!u) return authErr(res, 403, "user_not_found", "User from sub claim in JWT does not exist");
    if (req.method === "PUT") {
      if (body.password != null) {
        if (String(body.password).length < 6) return authErr(res, 422, "weak_password", "Password should be at least 6 characters.");
        [u] = await q("update auth.users set encrypted_password=$2, updated_at=now() where id=$1 returning *", [u.id, hashPw(String(body.password))]);
      }
    }
    return send(res, 200, userJson(u));
  }
  if (p === "/logout") { res.writeHead(204, cors()); return res.end(); }
  return authErr(res, 404, "not_found", "not found");
}

// ---------- Storage (subset) ----------
function bearer(req) {
  const a = req.headers.authorization || "";
  return a.startsWith("Bearer ") ? verifyJwt(a.slice(7)) : null;
}
const storErr = (res, status, error, message) => send(res, status, { statusCode: String(status), error, message });
async function handleStorage(req, res, url, raw) {
  const p = decodeURIComponent(url.pathname.replace(/^\/storage\/v1/, ""));
  let m;
  if ((m = p.match(/^\/object\/public\/([^/]+)\/(.+)$/)) && (req.method === "GET" || req.method === "HEAD")) {
    const [b] = (await pool.query("select * from storage.buckets where id=$1", [m[1]])).rows;
    const [o] = (await pool.query("select * from storage.objects where bucket_id=$1 and name=$2", [m[1], m[2]])).rows;
    const f = path.join(FILES, m[1], m[2]);
    if (!b || !b.public || !o || !fs.existsSync(f)) return storErr(res, 400, "not_found", "Object not found");
    const delay = +(process.env.STORAGE_DELAY_MS || 0);
    if (delay) await new Promise((r) => setTimeout(r, delay));
    res.writeHead(200, { ...cors(), "content-type": o.metadata?.mimetype || "application/octet-stream", "cache-control": "max-age=3600" });
    return req.method === "HEAD" ? res.end() : fs.createReadStream(f).pipe(res);
  }
  const claims = bearer(req);
  if (!claims) return storErr(res, 400, "Unauthorized", "Invalid JWT");
  if ((m = p.match(/^\/object\/([^/]+)\/(.+)$/)) && (req.method === "POST" || req.method === "PUT")) {
    const [bucket, name] = [m[1], m[2]];
    const [b] = (await pool.query("select * from storage.buckets where id=$1", [bucket])).rows;
    if (!b) return storErr(res, 404, "Bucket not found", "Bucket not found");
    const type = (req.headers["content-type"] || "").split(";")[0];
    if (b.allowed_mime_types && !b.allowed_mime_types.includes(type)) return storErr(res, 415, "invalid_mime_type", `mime type ${type} is not supported`);
    if (b.file_size_limit && raw.length > b.file_size_limit) return storErr(res, 413, "Payload too large", "The object exceeded the maximum allowed size");
    const upsert = req.method === "PUT" || req.headers["x-upsert"] === "true";
    try {
      const row = await asRole(claims, (c) => c.query(
        upsert
          ? `insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values ($1,$2,$3::uuid,$3::text,$4)
             on conflict (bucket_id, name) do update set metadata=excluded.metadata, updated_at=now() returning id`
          : `insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values ($1,$2,$3::uuid,$3::text,$4) returning id`,
        [bucket, name, claims.sub || null, { mimetype: type, size: raw.length }]));
      const f = path.join(FILES, bucket, name);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, raw);
      return send(res, 200, { Id: row.rows[0].id, Key: `${bucket}/${name}` });
    } catch (e) {
      if (e.code === "23505") return storErr(res, 409, "Duplicate", "The resource already exists");
      return storErr(res, 403, "Unauthorized", "new row violates row-level security policy");
    }
  }
  if ((m = p.match(/^\/object\/([^/]+)\/?$/)) && req.method === "DELETE") {
    const body = JSON.parse(raw.toString() || "{}");
    const names = (body.prefixes || []).map(String);
    const rows = await asRole(claims, (c) => c.query("delete from storage.objects where bucket_id=$1 and name = any($2) returning name, bucket_id", [m[1], names]));
    for (const r of rows.rows) fs.rmSync(path.join(FILES, r.bucket_id, r.name), { force: true });
    return send(res, 200, rows.rows.map((r) => ({ name: r.name, bucket_id: r.bucket_id })));
  }
  if ((m = p.match(/^\/object\/list\/([^/]+)$/)) && req.method === "POST") {
    const body = JSON.parse(raw.toString() || "{}");
    const prefix = String(body.prefix || "").replace(/\/?$/, "/");
    const rows = await asRole(claims, (c) => c.query("select id, name, metadata, created_at, updated_at from storage.objects where bucket_id=$1 and name like $2 order by name", [m[1], prefix + "%"]));
    return send(res, 200, rows.rows.filter((r) => !r.name.slice(prefix.length).includes("/")).map((r) => ({ ...r, name: r.name.slice(prefix.length) })));
  }
  return storErr(res, 404, "not_found", "not found");
}

// ---------- HTTP plumbing ----------
function cors() {
  return { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS,HEAD", "access-control-expose-headers": "*" };
}
function send(res, status, obj) { res.writeHead(status, { ...cors(), "content-type": "application/json" }); res.end(JSON.stringify(obj)); }
const readBody = (req) => new Promise((r) => { const ch = []; req.on("data", (d) => ch.push(d)); req.on("end", () => r(Buffer.concat(ch))); });
export const stats = { rest: 0, auth: 0, storage: 0 };

function apiServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, API_URL);
    if (req.method === "OPTIONS") { res.writeHead(204, cors()); return res.end(); }
    try {
      if (url.pathname === "/__outbox") return send(res, 200, outbox);
      if (url.pathname.startsWith("/auth/v1/")) { stats.auth++; const raw = await readBody(req); return await handleAuth(req, res, url, raw.length ? JSON.parse(raw) : {}); }
      if (url.pathname.startsWith("/storage/v1/")) { stats.storage++; return await handleStorage(req, res, url, await readBody(req)); }
      if (url.pathname.startsWith("/rest/v1/")) {
        stats.rest++;
        const headers = { ...req.headers }; delete headers.host;
        const pr = http.request({ host: "127.0.0.1", port: REST_PORT, method: req.method, path: req.url.replace(/^\/rest\/v1/, ""), headers }, (r) => {
          res.writeHead(r.statusCode, { ...r.headers, ...cors() }); r.pipe(res);
        });
        pr.on("error", (e) => send(res, 502, { message: String(e) }));
        return req.pipe(pr);
      }
      send(res, 404, { message: "not found" });
    } catch (e) { console.error(e); send(res, 500, { message: String(e.message || e) }); }
  });
}

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon", ".txt": "text/plain" };
function webServer() {
  return http.createServer((req, res) => {
    const u = new URL(req.url, WEB_URL);
    let f = path.join(DIST, decodeURIComponent(u.pathname));
    if (!f.startsWith(DIST)) { res.writeHead(400); return res.end(); }
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    if (u.pathname === "/config.js") {
      res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" });
      return res.end(`window.MENUBOLI_CONFIG = ${JSON.stringify({ supabaseUrl: API_URL, supabaseAnonKey: ANON_KEY, publicSiteUrl: WEB_URL, supportEmail: "support@example.com" })};`);
    }
    res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
}

let servers = [];
export async function startStack({ fresh = true } = {}) {
  await startPostgres(fresh);
  await resetDatabase();
  await startPostgrest();
  const a = apiServer(), w = webServer();
  await new Promise((r) => a.listen(API_PORT, "127.0.0.1", r));
  await new Promise((r) => w.listen(WEB_PORT, "127.0.0.1", r));
  servers = [a, w];
  return { API_URL, WEB_URL, ANON_KEY };
}
export async function stopStack() {
  for (const s of servers) await new Promise((r) => s.close(r));
  rest?.kill();
  await pool?.end();
  try { execFileSync(`${PG_BIN}/pg_ctl`, ["-D", DATA, "stop", "-m", "fast"], { stdio: "ignore" }); } catch {}
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  startStack().then(() => console.log(`stack up: api ${API_URL}  web ${WEB_URL}`));
  process.on("SIGINT", () => stopStack().then(() => process.exit(0)));
}
