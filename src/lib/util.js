// Small shared helpers (no DOM).
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// deterministic PRNG (mulberry32)
export function prng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

export function formatPrice(n) {
  const v = Number(n) || 0;
  const s = v.toLocaleString("en-IN", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return "₹" + s;
}

export function slugify(s) {
  return String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-").slice(0, 40).replace(/-+$/, "");
}
export const RESERVED_SLUGS = ["admin", "administrator", "dashboard", "api", "app", "www", "r", "login", "signup", "register", "privacy", "terms", "help", "support", "menuboli", "static", "assets", "fonts", "config", "ops", "console", "root", "system"];
export function slugValid(s) { return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s) && !s.includes("--") && !RESERVED_SLUGS.includes(s); }

export const emailValid = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || "").trim());

// WhatsApp numbers: country code + national number, stored as digits only (E.164 without "+").
export const COUNTRIES = [
  { code: "91", iso: "IN", name: "India", len: [10], re: /^[6-9]\d{9}$/ },
  { code: "971", iso: "AE", name: "UAE", len: [9] },
  { code: "977", iso: "NP", name: "Nepal", len: [10] },
  { code: "880", iso: "BD", name: "Bangladesh", len: [10] },
  { code: "94", iso: "LK", name: "Sri Lanka", len: [9] },
  { code: "966", iso: "SA", name: "Saudi Arabia", len: [9] },
  { code: "974", iso: "QA", name: "Qatar", len: [8] },
  { code: "968", iso: "OM", name: "Oman", len: [8] },
  { code: "965", iso: "KW", name: "Kuwait", len: [8] },
  { code: "973", iso: "BH", name: "Bahrain", len: [8] },
  { code: "65", iso: "SG", name: "Singapore", len: [8] },
  { code: "60", iso: "MY", name: "Malaysia", len: [9, 10] },
  { code: "44", iso: "GB", name: "United Kingdom", len: [10] },
  { code: "1", iso: "US", name: "USA / Canada", len: [10] },
  { code: "61", iso: "AU", name: "Australia", len: [9] },
  { code: "64", iso: "NZ", name: "New Zealand", len: [8, 9, 10] },
  { code: "49", iso: "DE", name: "Germany", len: [10, 11] },
  { code: "33", iso: "FR", name: "France", len: [9] },
];
export function splitWhatsapp(full) {
  const d = String(full || "").replace(/\D/g, "");
  const c = [...COUNTRIES].sort((a, b) => b.code.length - a.code.length).find((c) => d.startsWith(c.code) && c.len.includes(d.length - c.code.length));
  return c ? { code: c.code, local: d.slice(c.code.length) } : { code: "91", local: d.startsWith("91") && d.length === 12 ? d.slice(2) : d };
}
// returns { ok, value, error } ; error is an i18n key
export function normaliseWhatsapp(code, local) {
  const c = COUNTRIES.find((x) => x.code === code) || COUNTRIES[0];
  let n = String(local || "").replace(/[\s\-().]/g, "");
  if (!n) return { ok: false, error: "err.waRequired" };
  if (n.startsWith("+")) { n = n.slice(1); if (n.startsWith(c.code)) n = n.slice(c.code.length); else return { ok: false, error: "err.waCountry" }; }
  else if (n.startsWith("00" + c.code)) n = n.slice(2 + c.code.length);
  else if (n.length === c.len[0] + c.code.length && n.startsWith(c.code)) n = n.slice(c.code.length);
  n = n.replace(/^0+/, "");
  if (!/^\d+$/.test(n)) return { ok: false, error: "err.waDigits" };
  if (!c.len.includes(n.length)) return { ok: false, error: c.code === "91" ? "err.waIndia" : "err.waLength", vars: { n: c.len.join(" / ") } };
  if (c.re && !c.re.test(n)) return { ok: false, error: "err.waIndia" };
  return { ok: true, value: c.code + n };
}
export function prettyWhatsapp(full) {
  const { code, local } = splitWhatsapp(full);
  if (code === "91" && local.length === 10) return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  return `+${code} ${local}`;
}

export function tableValid(t) { return /^[A-Za-z0-9-]{1,6}$/.test(String(t || "").trim()); }

export function relTime(iso, lang) {
  const d = new Date(iso), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const loc = lang === "hi" ? "hi-IN" : "en-IN";
  const time = d.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" });
  if (sameDay) return time;
  return d.toLocaleDateString(loc, { day: "numeric", month: "short" }) + ", " + time;
}
export function fmtDate(iso, lang) {
  return new Date(iso).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

export async function sha256Hex(s) {
  if (!globalThis.crypto?.subtle) return "";
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
