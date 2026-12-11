// Runtime configuration. Values come from /config.js (window.MENUBOLI_CONFIG), which you edit
// after creating your Supabase project — no rebuild needed for the website.
// The Android app can also be connected once from its "Connect" screen (stored on the phone).
export const BASE = import.meta.env.BASE_URL || "/";
export const BUCKET = "menu-images";
const LS = "mb:config";

function clean(c) {
  c = c || {};
  const s = (v) => (typeof v === "string" ? v.trim() : "");
  return { supabaseUrl: s(c.supabaseUrl).replace(/\/+$/, ""), supabaseAnonKey: s(c.supabaseAnonKey), publicSiteUrl: s(c.publicSiteUrl).replace(/\/+$/, ""), supportEmail: s(c.supportEmail) };
}
let cached;
export function getConfig() {
  if (cached) return cached;
  let c = clean(window.MENUBOLI_CONFIG);
  if (!c.supabaseUrl || !c.supabaseAnonKey) {
    try { const saved = clean(JSON.parse(localStorage.getItem(LS) || "null")); if (saved.supabaseUrl && saved.supabaseAnonKey) c = saved; } catch {}
  }
  cached = c;
  return c;
}
export function isConfigured() {
  const c = getConfig();
  return /^https?:\/\/[^/]+/.test(c.supabaseUrl) && c.supabaseAnonKey.split(".").length === 3;
}
export function saveLocalConfig(c) { localStorage.setItem(LS, JSON.stringify(clean(c))); cached = null; }
export function forgetLocalConfig() { localStorage.removeItem(LS); cached = null; }

// Where guests open menus (used in QR codes). On the website this defaults to the site itself.
export function siteUrl() {
  const c = getConfig();
  if (c.publicSiteUrl) return c.publicSiteUrl;
  if (location.protocol.startsWith("http") && !isNativeShell()) return (location.origin + BASE).replace(/\/+$/, "");
  return "";
}
export function menuUrl(slug, table) {
  const u = `${siteUrl()}/r/${encodeURIComponent(slug)}`;
  return table ? `${u}?table=${encodeURIComponent(table)}` : u;
}
export function imageUrl(path) { return path ? `${getConfig().supabaseUrl}/storage/v1/object/public/${BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}` : ""; }
export const thumbPath = (p) => (p ? p.replace(/(\.[a-z0-9]+)$/i, "_t$1") : p);
export function isNativeShell() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
// Parse a config.js file fetched from the website (used by the app's Connect screen).
export function parseConfigJs(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("bad config");
  return clean(JSON.parse(text.slice(a, b + 1)));
}
