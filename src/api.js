// Owner dashboard + operator console data layer (supabase-js). Every rule is enforced by the
// database (RLS + security-definer RPCs); this file only shapes requests and errors.
import { createClient } from "@supabase/supabase-js";
import { getConfig, BUCKET } from "./config.js";

let client = null;
export function sb() {
  if (client) return client;
  const c = getConfig();
  client = createClient(c.supabaseUrl, c.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit", storageKey: "mb:auth" },
    global: { headers: { "x-client-info": "menuboli/2.0.0" } },
  });
  return client;
}
export function resetClient() { client = null; }

// ---------- errors → i18n keys ----------
export function errKey(e) {
  if (!e) return "err.generic";
  const code = e.code || e.error_code || "", msg = String(e.message || e.msg || e.error_description || e).toLowerCase();
  const status = e.status || 0;
  if (e.name === "AuthRetryableFetchError" || msg.includes("failed to fetch") || msg.includes("networkerror") || msg.includes("network request failed") || msg.includes("load failed")) return "err.network";
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "err.badLogin";
  if (code === "user_already_exists" || msg.includes("already registered")) return "err.userExists";
  if (code === "weak_password" || msg.includes("password should be")) return "err.weakPw";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return "err.notConfirmed";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || status === 429) return "err.rate";
  if (code === "signup_disabled" || msg.includes("signups not allowed")) return "err.signupOff";
  if (code === "validation_failed" || msg.includes("invalid format")) return "err.email";
  if (code === "23505") return msg.includes("owner") ? "err.oneRestaurant" : "err.slugTaken";
  if (code === "23514") return msg.includes("whatsapp") ? "err.waIndia" : msg.includes("slug") ? "err.slugBad" : "err.invalid";
  if (code === "54000") return "err.limit";
  if (code === "42501" || msg.includes("row-level security") || status === 403) return "err.denied";
  if (code === "PGRST301" || msg.includes("jwt expired")) return "err.session";
  if (status === 413 || msg.includes("maximum allowed size")) return "err.tooBig";
  if (status === 415 || msg.includes("mime type")) return "err.fileType";
  return "err.generic";
}
export const must = ({ data, error }) => { if (error) throw error; return data; };

// ---------- auth ----------
export const auth = {
  async session() { const { data } = await sb().auth.getSession(); return data.session || null; },
  onChange(fn) { const { data } = sb().auth.onAuthStateChange((ev, s) => fn(ev, s)); return () => data.subscription.unsubscribe(); },
  async signUp(email, password, redirectTo) { return must(await sb().auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })); },
  async signIn(email, password) { return must(await sb().auth.signInWithPassword({ email, password })); },
  async signOut() { try { await sb().auth.signOut({ scope: "local" }); } catch {} },
  async recover(email, redirectTo) { return must(await sb().auth.resetPasswordForEmail(email, { redirectTo })); },
  async setPassword(password) { return must(await sb().auth.updateUser({ password })); },
};

// ---------- restaurant ----------
export async function myRestaurant(uid) {
  const rows = must(await sb().from("restaurants").select("*").eq("owner_id", uid).limit(1));
  return rows[0] || null;
}
export async function slugAvailable(slug) { return must(await sb().rpc("slug_available", { p_slug: slug })); }
export async function createRestaurant(v) { return must(await sb().from("restaurants").insert(v).select().single()); }
export async function updateRestaurant(id, v) { return must(await sb().from("restaurants").update(v).eq("id", id).select().single()); }
export async function deleteRestaurant(id) {
  try { await removeFolder(id); } catch {}
  must(await sb().from("restaurants").delete().eq("id", id));
}

// ---------- menu ----------
export async function loadMenu(rid) {
  const [cats, dishes] = await Promise.all([
    sb().from("categories").select("*").eq("restaurant_id", rid).order("position").order("created_at"),
    sb().from("dishes").select("*").eq("restaurant_id", rid).order("position").order("created_at"),
  ]);
  return { categories: must(cats), dishes: must(dishes) };
}
export async function addCategory(rid, v) { return must(await sb().from("categories").insert({ restaurant_id: rid, ...v }).select().single()); }
export async function updateCategory(id, v) { return must(await sb().from("categories").update(v).eq("id", id).select().single()); }
export async function deleteCategory(id) { must(await sb().from("categories").delete().eq("id", id)); }
export async function addDish(rid, v) { return must(await sb().from("dishes").insert({ restaurant_id: rid, ...v }).select().single()); }
export async function updateDish(id, v) { return must(await sb().from("dishes").update(v).eq("id", id).select().single()); }
export async function deleteDish(id) { must(await sb().from("dishes").delete().eq("id", id)); }
// write new positions for a list of rows (only rows whose position changed)
export async function savePositions(table, rows) {
  const jobs = rows.map((r, i) => (r.position === i ? null : sb().from(table).update({ position: i }).eq("id", r.id).then(must).then(() => { r.position = i; })));
  await Promise.all(jobs.filter(Boolean));
}

// ---------- storage ----------
export async function upload(path, blob) {
  // raw bytes + explicit type (works the same on Supabase and the local test stack)
  must(await sb().storage.from(BUCKET).upload(path, await blob.arrayBuffer(), { contentType: blob.type, upsert: true, cacheControl: "31536000" }));
  return path;
}
export async function removeFiles(paths) {
  const p = paths.filter(Boolean);
  if (!p.length) return;
  try { await sb().storage.from(BUCKET).remove(p); } catch {}
}
async function removeFolder(rid) {
  const list = must(await sb().storage.from(BUCKET).list(rid, { limit: 1000 }));
  await removeFiles(list.map((f) => `${rid}/${f.name}`));
}

// ---------- orders ----------
export async function loadOrders(rid, limit = 200) {
  return must(await sb().from("orders").select("*").eq("restaurant_id", rid).order("created_at", { ascending: false }).limit(limit));
}
export async function clearOrders(rid) { must(await sb().from("orders").delete().eq("restaurant_id", rid)); }
