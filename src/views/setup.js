// Shown when no Supabase project is connected yet.
//  • Website: tells the site owner to fill public/config.js (one-time).
//  • Android app: "Connect" screen — paste the website address (reads its config.js),
//    or paste the Supabase Project URL + anon key directly. Saved on this phone only.
import DASH from "../i18n/strings-dashboard.js";
import { addStrings, t, onLang } from "../i18n/index.js";
addStrings(DASH);
import { h, icon, clear, field, langSwitch, busy, toast } from "../ui.js";
import { saveLocalConfig, parseConfigJs, isNativeShell } from "../config.js";

const TARGET = import.meta.env.MENUBOLI_TARGET || "web";
const norm = (u) => { u = String(u || "").trim(); if (u && !/^https?:\/\//i.test(u)) u = "https://" + u; return u.replace(/\/+$/, ""); };
// http is allowed only for a server on this machine (local testing)
const okUrl = (u) => /^https:\/\/[^/\s]+$/.test(u) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(u);
const okSite = (u) => /^https:\/\/[^/\s]+\.[^/\s]+/.test(u) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(u);
const looksKey = (k) => /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(k) || /^sb_publishable_[\w-]{10,}$/.test(k);

async function testConnection(url, key) {
  const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error("bad " + r.status);
  return true;
}

export function renderSetup(root, done) {
  const page = h("div", { class: "setup" });
  root.append(page);
  const app = TARGET === "app" || isNativeShell();
  function draw() {
    document.title = t("s.title") + " · MenuBoli";
    clear(page);
    const top = h("div", { class: "auth-top" }, h("span", { class: "brand" }, h("span", { class: "brandmark", "aria-hidden": "true" }, "M"), h("span", { class: "brand-t" }, "MenuBoli")), langSwitch());
    if (!app) {
      page.append(h("main", { class: "auth" }, top, h("div", { class: "card auth-card" }, h("div", { class: "state-ico" }, icon("lock", 28)),
        h("h1", { class: "serif" }, t("s.webTitle")), h("p", { class: "muted" }, t("s.webBody")),
        h("pre", { class: "code" }, 'window.MENUBOLI_CONFIG = {\n  supabaseUrl: "https://xxxx.supabase.co",\n  supabaseAnonKey: "eyJ…",\n  publicSiteUrl: "https://your-site.netlify.app",\n  supportEmail: ""\n};'),
        h("p", { class: "fine" }, t("s.webFoot")))));
      return;
    }
    // --- app: connect by website address
    const site = h("input", { class: "input", type: "url", inputmode: "url", autocapitalize: "off", spellcheck: "false", placeholder: "menuboli.netlify.app" });
    const fS = field({ label: t("s.site"), input: site, help: t("s.siteHelp") });
    const b1 = h("button", { class: "btn primary block", type: "submit" }, t("s.connect"));
    const f1 = h("form", { class: "rform", novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const u = norm(site.value);
      if (!okSite(u)) return fS.setError(t("s.badSite"));
      busy(b1, true);
      try {
        const r = await fetch(u + "/config.js", { cache: "no-store" });
        if (!r.ok) throw new Error("http");
        const c = parseConfigJs(await r.text());
        if (!c.supabaseUrl || !c.supabaseAnonKey) throw Object.assign(new Error("empty"), { key: "s.siteEmpty" });
        await testConnection(c.supabaseUrl, c.supabaseAnonKey);
        saveLocalConfig({ ...c, publicSiteUrl: c.publicSiteUrl || u });
        toast(t("s.connected")); done();
      } catch (err) { busy(b1, false); fS.setError(t(err.key || "s.siteFail")); }
    } }, fS, b1);
    // --- app: manual keys
    const url = h("input", { class: "input", type: "url", inputmode: "url", autocapitalize: "off", spellcheck: "false", placeholder: "https://xxxx.supabase.co" });
    const key = h("textarea", { class: "input mono", rows: 3, autocapitalize: "off", spellcheck: "false", placeholder: "eyJhbGciOi…" });
    const web = h("input", { class: "input", type: "url", inputmode: "url", autocapitalize: "off", spellcheck: "false", placeholder: "https://your-site.netlify.app" });
    const fU = field({ label: t("s.url"), input: url }), fK = field({ label: t("s.key"), input: key, help: t("s.keyHelp") }), fW = field({ label: t("s.siteQr"), input: web, help: t("s.siteQrHelp") });
    const b2 = h("button", { class: "btn soft block", type: "submit" }, t("s.connect"));
    const f2 = h("form", { class: "rform", novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const u = norm(url.value), k = key.value.trim().replace(/\s+/g, ""), w = norm(web.value);
      let bad = false;
      if (!okUrl(u)) { fU.setError(t("s.badUrl")); bad = true; }
      if (!looksKey(k)) { fK.setError(t("s.badKey")); bad = true; }
      if (w && !okSite(w)) { fW.setError(t("s.badSite")); bad = true; }
      if (bad) return;
      busy(b2, true);
      try { await testConnection(u, k); saveLocalConfig({ supabaseUrl: u, supabaseAnonKey: k, publicSiteUrl: w }); toast(t("s.connected")); done(); }
      catch { busy(b2, false); fK.setError(t("s.testFail")); }
    } }, fU, fK, fW, b2);
    page.append(h("main", { class: "auth" }, top, h("div", { class: "card auth-card" },
      h("h1", { class: "serif" }, t("s.appTitle")), h("p", { class: "muted" }, t("s.appBody")), f1,
      h("details", { class: "manual" }, h("summary", null, t("s.manual")), f2)),
      h("p", { class: "fine center" }, t("s.appFoot"))));
  }
  draw();
  return onLang(draw);
}
