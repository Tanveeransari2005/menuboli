// The guest menu talks to Supabase with two plain HTTP calls — no SDK, so the first load stays tiny.
// GET  /rest/v1/rpc/get_public_menu?p_slug=…   (a GET, so the service worker can cache it for offline)
// POST /rest/v1/rpc/log_order                  (fire-and-forget order log)
import { getConfig } from "../config.js";

function headers(json) {
  const c = getConfig();
  const h = { apikey: c.supabaseAnonKey, Authorization: `Bearer ${c.supabaseAnonKey}`, Accept: "application/json" };
  if (json) h["Content-Type"] = "application/json";
  return h;
}
export class NetError extends Error { constructor(m, status) { super(m); this.status = status; this.offline = !status; } }

export async function fetchMenu(slug, { timeout = 15000 } = {}) {
  const c = getConfig();
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), timeout);
  let r;
  try {
    r = await fetch(`${c.supabaseUrl}/rest/v1/rpc/get_public_menu?p_slug=${encodeURIComponent(slug)}`, { headers: headers(), signal: ctl.signal, cache: "no-cache" });
  } catch (e) { throw new NetError("network"); } finally { clearTimeout(tm); }
  if (!r.ok) throw new NetError("http " + r.status, r.status);
  const data = await r.json();
  return { data, fromCache: r.headers.get("x-mb-cache") === "1" };
}

export async function logOrder(slug, table, items, note, lang) {
  const c = getConfig();
  try {
    const r = await fetch(`${c.supabaseUrl}/rest/v1/rpc/log_order`, {
      method: "POST", headers: headers(true), keepalive: true,
      body: JSON.stringify({ p_slug: slug, p_table: table, p_items: items, p_note: note || "", p_lang: lang }),
    });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
