// Platform console. Reached only through an unlisted address; every call is re-checked by the
// database (ops_* functions raise "not allowed" unless the caller is in platform_admins).
// Anyone who is not an operator sees the ordinary "page not found" screen.
import { t, lang, onLang, addStrings } from "../i18n/index.js";
import DASH from "../i18n/strings-dashboard.js";
import { h, icon, clear, sheet, toast, confirmDialog, field, passwordInput, langSwitch, busy, spinner, emptyState, openExternal } from "../ui.js";
import { auth, errKey } from "../api.js";
import { ops } from "../opsApi.js";
import { menuUrl, BASE } from "../config.js";
import { emailValid, fmtDate, prettyWhatsapp } from "../lib/util.js";
import { renderGuest } from "./guest.js";

addStrings(DASH);

export function renderAdmin(root, notFound) {
  const page = h("div", { class: "ops" });
  root.append(page);
  let alive = true, rows = [], q = "", filter = "all";
  const offLang = onLang(() => alive && start());
  document.querySelector('meta[name="robots"]')?.setAttribute("content", "noindex,nofollow");

  async function start() {
    clear(page).append(h("div", { class: "center-page" }, spinner(28)));
    const s = await auth.session().catch(() => null);
    if (!alive) return;
    if (!s) return signIn();
    if (!(await ops.isOperator())) { clear(page); return notFound(page); }
    console_();
  }

  function signIn() {
    document.title = t("a.signin") + " · MenuBoli";
    const email = h("input", { class: "input", type: "email", autocomplete: "username", inputmode: "email" });
    const pw = passwordInput({ autocomplete: "current-password" });
    const fE = field({ label: t("a.email"), input: email }), fP = field({ label: t("a.password"), input: pw });
    const msg = h("p", { class: "form-msg", role: "alert" });
    const btn = h("button", { class: "btn primary block", type: "submit" }, t("a.signinBtn"));
    clear(page).append(h("main", { class: "auth" }, h("div", { class: "auth-top" }, h("span", { class: "brandmark", "aria-hidden": "true" }, "M"), langSwitch()),
      h("form", { class: "auth-card card", novalidate: true, onsubmit: async (e) => {
        e.preventDefault(); msg.textContent = "";
        if (!emailValid(email.value)) return fE.setError(t("err.email"));
        busy(btn, true);
        try { await auth.signIn(email.value.trim().toLowerCase(), pw.value); start(); } catch (err) { busy(btn, false); msg.textContent = t(errKey(err)); }
      } }, h("h1", { class: "serif" }, t("a.signin")), fE, fP, msg, btn)));
  }

  async function console_() {
    document.title = t("x.title") + " · MenuBoli";
    const statsBox = h("div", { class: "stats" }, spinner(22));
    const listBox = h("div", null);
    const search = h("input", { class: "input search", type: "search", placeholder: t("x.search"), "aria-label": t("x.search"), value: q });
    const sel = h("select", { class: "input", "aria-label": t("x.filter") }, [["all", t("x.all")], ["active", t("x.active")], ["disabled", t("x.disabled")]].map(([v, l]) => h("option", { value: v, selected: v === filter }, l)));
    search.addEventListener("input", () => { q = search.value; drawList(); });
    sel.addEventListener("change", () => { filter = sel.value; drawList(); });
    clear(page).append(
      h("header", { class: "dhead" }, h("div", { class: "wrap dhead-in" }, h("div", { class: "dhead-id" }, h("span", { class: "brandmark", "aria-hidden": "true" }, "M"), h("div", { class: "dhead-t" }, h("strong", null, t("x.title")), h("span", { class: "muted small" }, t("x.sub")))),
        h("div", { class: "row" }, langSwitch(), h("button", { class: "btn ghost small", type: "button", onclick: async () => { await auth.signOut(); start(); } }, icon("logout", 16), h("span", { class: "hide-xs" }, t("p.signout")))))),
      h("main", { class: "wrap dmain" }, statsBox, h("div", { class: "ops-tools" }, h("div", { class: "searchbox" }, icon("search", 18), search), sel,
        h("button", { class: "icon-btn", type: "button", "aria-label": t("o2.refresh"), onclick: () => load() }, icon("refresh", 18))), listBox));
    async function load() {
      clear(listBox).append(spinner(22));
      try {
        const [st, rs] = await Promise.all([ops.stats(), ops.restaurants()]);
        if (!alive) return;
        rows = rs;
        clear(statsBox).append(stat(t("x.restaurants"), st.restaurants), stat(t("x.active"), st.active), stat(t("x.dishes"), st.dishes), stat(t("x.orders7"), st.orders_7d), stat(t("x.new7"), st.new_7d));
        drawList();
      } catch (e) {
        if (errKey(e) === "err.denied") { clear(page); return notFound(page); }
        clear(listBox).append(h("div", { class: "notice err" }, icon("alert", 18), t(errKey(e))));
      }
    }
    function drawList() {
      const qq = q.trim().toLowerCase();
      const list = rows.filter((r) => (filter === "all" || r.status === filter) && (!qq || [r.name, r.slug, r.owner_email, r.whatsapp].some((x) => (x || "").toLowerCase().includes(qq))));
      clear(listBox);
      if (!list.length) { listBox.append(emptyState({ ico: "store", title: t(rows.length ? "x.noMatch" : "x.none"), body: rows.length ? "" : t("x.noneBody") })); return; }
      listBox.append(h("p", { class: "muted small" }, t("x.showing", { n: list.length, total: rows.length })));
      listBox.append(h("ul", { class: "ops-list" }, list.map((r) => h("li", { class: "card ops-row" + (r.status === "active" ? "" : " off") },
        h("div", { class: "ops-main" },
          h("div", { class: "ops-name" }, h("strong", null, r.name), h("span", { class: "pill " + (r.status === "active" ? "ok" : "warn") }, t(r.status === "active" ? "x.active1" : "x.disabled1"))),
          h("p", { class: "muted small" }, "/r/" + r.slug, " · ", r.owner_email || "—", " · ", prettyWhatsapp(r.whatsapp)),
          h("p", { class: "muted small" }, t("x.counts", { c: r.category_count, d: r.dish_count, o: r.order_count }), " · ", t("x.joined", { d: fmtDate(r.created_at, lang()) }))),
        h("div", { class: "row wrap-row" },
          h("button", { class: "btn soft small", type: "button", onclick: () => preview(r) }, icon("eye", 16), t("x.preview")),
          h("button", { class: "btn ghost small", type: "button", onclick: () => openExternal(menuUrl(r.slug) || BASE + "r/" + r.slug) }, icon("external", 16), t("x.open")),
          h("button", { class: "btn ghost small " + (r.status === "active" ? "danger-t" : ""), type: "button", onclick: (e) => toggle(r, e.currentTarget) }, t(r.status === "active" ? "x.disable" : "x.enable")))))));
    }
    async function toggle(r, btn) {
      const to = r.status === "active" ? "disabled" : "active";
      const ok = await confirmDialog({ title: t(to === "disabled" ? "x.disableTitle" : "x.enableTitle", { name: r.name }), body: t(to === "disabled" ? "x.disableBody" : "x.enableBody"), confirmText: t(to === "disabled" ? "x.disable" : "x.enable"), danger: to === "disabled" });
      if (!ok) return;
      busy(btn, true);
      try { await ops.setStatus(r.id, to); r.status = to; toast(t("saved")); drawList(); } catch (e) { busy(btn, false); toast(t(errKey(e)), "err"); }
    }
    async function preview(r) {
      try {
        const data = await ops.menu(r.id);
        const holder = h("div", { class: "ops-preview" });
        const s = sheet({ title: r.name, body: holder, wide: true, cls: "preview-sheet", onClose: () => cleanup && cleanup() });
        const cleanup = renderGuest(holder, r.slug, { preview: { data } });
      } catch (e) { toast(t(errKey(e)), "err"); }
    }
    load();
  }
  const stat = (label, value) => h("div", { class: "stat card" }, h("span", { class: "muted small" }, label), h("strong", null, String(value ?? 0)));

  start();
  return () => { alive = false; offLang(); };
}
