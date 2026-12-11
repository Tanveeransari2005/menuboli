// MenuBoli v2 — boot + router. The guest menu (/r/<slug>) is in the first bundle and loads
// nothing else; dashboard, admin, landing, story and QR tools are separate lazy chunks.
import "./styles/base.css";
import { t, setLang, lang, onLang } from "./i18n/index.js";
import { h, clear, closeTopSheet, isNative } from "./ui.js";
import { BASE, isConfigured } from "./config.js";
import { sha256Hex } from "./lib/util.js";
import { renderGuest } from "./views/guest.js";

const root = document.getElementById("app");
let cleanup = null;
let renderId = 0;
const TARGET = import.meta.env.MENUBOLI_TARGET || "web";

export function currentPath() {
  let p = location.pathname;
  if (p.startsWith(BASE)) p = p.slice(BASE.length); else p = p.replace(/^\//, "");
  return p.replace(/\/+$/, "");
}
export function navigate(path, { replace = false } = {}) {
  const url = BASE + path.replace(/^\//, "");
  if (replace) history.replaceState(null, "", url); else history.pushState(null, "", url);
  route();
}
window.__navigate = navigate;

async function route() {
  const my = ++renderId;
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  while (closeTopSheet()) {}
  lastUrl = location.href;
  const path = currentPath();
  const parts = path.split("/").filter(Boolean);
  document.body.dataset.route = parts[0] || "home";
  const mount = (fn) => { if (my !== renderId) return; clear(root); cleanup = fn(root) || null; window.scrollTo(0, 0); };
  try {
    if (parts[0] === "r" && parts[1] && parts.length === 2) {
      if (!isConfigured()) return mount((r) => notConfigured(r));
      return mount((r) => renderGuest(r, decodeURIComponent(parts[1])));
    }
    if (parts[0] === "privacy" && parts.length === 1) {
      const m = await import("./views/privacy.js");
      return mount((r) => m.renderPrivacy(r));
    }
    if (parts[0] === "dashboard" && parts.length <= 2) {
      if (!isConfigured()) { const m = await import("./views/setup.js"); return mount((r) => m.renderSetup(r, route)); }
      const m = await import("./views/dashboard.js");
      return mount((r) => m.renderDashboard(r, parts[1] || "menu"));
    }
    if (!parts.length) {
      if (TARGET === "app" || isNative()) return navigate("dashboard", { replace: true });
      const m = await import("./views/landing.js");
      return mount((r) => m.renderLanding(r));
    }
    if (parts.length <= 2 && (await sha256Hex(path)) === __ADMIN_HASH__) {
      if (!isConfigured()) return mount((r) => notFound(r));
      const m = await import("./views/admin.js");
      return mount((r) => m.renderAdmin(r, notFound));
    }
    mount((r) => notFound(r));
  } catch (e) {
    console.warn("route failed", e);
    mount((r) => loadFailed(r));
  }
}

export function notFound(r) {
  document.title = t("nf.title") + " · MenuBoli";
  r.append(h("main", { class: "center-page" },
    h("div", { class: "brandmark big", "aria-hidden": "true" }, "M"),
    h("h1", { class: "serif" }, t("nf.title")),
    h("p", { class: "muted" }, t("nf.body")),
    TARGET === "app" || isNative() ? null : h("a", { class: "btn ghost", href: BASE, "data-link": "" }, t("nf.home"))));
}
function notConfigured(r) {
  r.append(h("main", { class: "center-page" }, h("div", { class: "brandmark big", "aria-hidden": "true" }, "M"),
    h("h1", { class: "serif" }, t("setup.guestTitle")), h("p", { class: "muted" }, t("setup.guestBody"))));
}
function loadFailed(r) {
  r.append(h("main", { class: "center-page" }, h("h1", { class: "serif" }, t("err.loadTitle")), h("p", { class: "muted" }, t("err.loadBody")),
    h("button", { class: "btn primary", type: "button", onclick: () => location.reload() }, t("retry"))));
}

// in-app links
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[data-link]");
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const href = a.getAttribute("href");
  if (!href || !href.startsWith(BASE)) return;
  e.preventDefault();
  navigate(href.slice(BASE.length));
});
let lastUrl = location.href;
window.addEventListener("popstate", () => {
  if (closeTopSheet()) { history.pushState(null, "", lastUrl); return; }
  route();
});
onLang(() => { document.documentElement.lang = lang(); });

// Android app: hardware back button, deep links (/r/*), status bar.
if (isNative()) {
  import("./native.js").then((m) => m.initNative({ navigate, currentPath, closeTopSheet })).catch(() => {});
}
// Website: register the service worker (offline menu + fast repeat visits). Never prompts install.
const swOk = "serviceWorker" in navigator && !isNative() && TARGET === "web" &&
  (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost");
if (swOk) {
  window.addEventListener("load", () => navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }).catch(() => {}));
}
window.addEventListener("beforeinstallprompt", (e) => e.preventDefault());

document.getElementById("boot")?.remove();
route();
