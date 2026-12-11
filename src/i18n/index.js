// i18n core. Every UI string lives in strings-*.js as  key: ["English", "हिंदी"].
// The guest menu only loads strings-common.js; the dashboard adds strings-dashboard.js when it loads.
import COMMON from "./strings-common.js";

const DICT = { ...COMMON };
const listeners = new Set();
const LS = "mb:lang";
let current = (() => {
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "hi" || q === "en") return q;
    const s = localStorage.getItem(LS);
    if (s === "hi" || s === "en") return s;
  } catch {}
  return (navigator.language || "").toLowerCase().startsWith("hi") ? "hi" : "en";
})();

export const missing = new Set();
export function addStrings(obj) { Object.assign(DICT, obj); }
export function lang() { return current; }
export function setLang(l) {
  if (l !== "en" && l !== "hi") return;
  current = l;
  try { localStorage.setItem(LS, l); } catch {}
  document.documentElement.lang = l;
  listeners.forEach((f) => f(l));
}
export function onLang(f) { listeners.add(f); return () => listeners.delete(f); }
export function t(key, vars) {
  const e = DICT[key];
  if (!e) { missing.add(key); return key; }
  let s = e[current === "hi" ? 1 : 0] ?? e[0];
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return s;
}
export function tl(key, l, vars) { const c = current; current = l; try { return t(key, vars); } finally { current = c; } }
// pick a bilingual DB field: obj.name_hi in Hindi (falls back to English)
export function pick(obj, field) {
  if (!obj) return "";
  if (current === "hi" && obj[field + "_hi"]) return obj[field + "_hi"];
  return obj[field + "_en"] || obj[field + "_hi"] || "";
}
export function plural(n, oneKey, manyKey) { return t(n === 1 ? oneKey : manyKey, { n }); }
document.documentElement.lang = current;
if (typeof window !== "undefined") window.__i18nMissing = missing;
