// Restaurant owner dashboard: sign up / sign in, restaurant setup, menu editor, QR + print, orders, profile.
// Everything a restaurant can do is limited by the database to ITS OWN rows (RLS).
import { t, lang, pick, onLang, addStrings } from "../i18n/index.js";
import DASH from "../i18n/strings-dashboard.js";
import { h, icon, clear, sheet, toast, confirmDialog, field, passwordInput, langSwitch, busy, emptyState, vegMark, spinner, openExternal, isNative } from "../ui.js";
import { auth, errKey, myRestaurant, slugAvailable, createRestaurant, updateRestaurant, deleteRestaurant, loadMenu, addCategory, updateCategory,
  deleteCategory, addDish, updateDish, deleteDish, savePositions, upload, removeFiles, loadOrders, clearOrders } from "../api.js";
import { BASE, siteUrl, menuUrl, imageUrl, thumbPath, getConfig, forgetLocalConfig, isNativeShell } from "../config.js";
import { slugify, slugValid, emailValid, COUNTRIES, splitWhatsapp, normaliseWhatsapp, prettyWhatsapp, formatPrice, relTime, debounce, uuid } from "../lib/util.js";
import { photoEl } from "./guest.js";

addStrings(DASH);
const store = { session: null, restaurant: null, menu: null, orders: null };
const TABS = ["menu", "qr", "orders", "profile"];
const go = (p, o) => window.__navigate(p, o);
const errText = (e) => t(e && e.key ? e.key : errKey(e));

export function renderDashboard(root, tab) {
  if (!TABS.includes(tab)) tab = "menu";
  const page = h("div", { class: "dash" });
  root.append(page);
  let alive = true, offAuth = null;
  const offLang = onLang(() => { if (alive) start(true); });
  const recovery = /type=recovery/.test(location.hash);
  const hashErr = /error_code=([a-z_]+)/.exec(location.hash)?.[1];

  function loading() { clear(page).append(h("div", { class: "center-page" }, spinner(28))); }

  async function start(soft) {
    if (!soft) loading();
    document.title = t("d.title") + " · MenuBoli";
    let session;
    try { session = await auth.session(); } catch (e) { return fatal(e); }
    if (!alive) return;
    store.session = session;
    if (!offAuth) offAuth = auth.onChange((ev, s) => {
      if (!alive) return;
      if (ev === "SIGNED_OUT") { store.session = null; store.restaurant = null; store.menu = null; store.orders = null; start(); }
      else if (ev === "PASSWORD_RECOVERY") { store.session = s; newPasswordScreen(); }
    });
    if (!session) return authScreen(hashErr);
    if (recovery && !soft) return newPasswordScreen();
    if (!store.restaurant || store.restaurant.owner_id !== session.user.id) {
      try { store.restaurant = await myRestaurant(session.user.id); store.menu = null; store.orders = null; } catch (e) { return fatal(e); }
    }
    if (!alive) return;
    if (!store.restaurant) return onboarding();
    shell();
  }

  function fatal(e) {
    clear(page).append(h("main", { class: "center-page" }, h("div", { class: "state-ico" }, icon("wifiOff", 32)),
      h("h1", { class: "serif" }, t("err.loadTitle")), h("p", { class: "muted" }, errText(e)),
      h("button", { class: "btn primary", type: "button", onclick: () => start() }, icon("refresh", 18), t("retry"))));
  }

  // ------------------------------------------------------------------ auth
  function authScreen(initialErr, mode = "signin") {
    const email = h("input", { class: "input", type: "email", autocomplete: "email", inputmode: "email", autocapitalize: "off", spellcheck: "false", required: true, placeholder: "name@example.com" });
    const pw = passwordInput({ autocomplete: mode === "signup" ? "new-password" : "current-password", required: true, minlength: 8 });
    const fE = field({ label: t("a.email"), input: email });
    const fP = field({ label: t("a.password"), input: pw, help: mode === "signup" ? t("a.pwHelp") : null });
    const msg = h("p", { class: "form-msg", role: "alert" });
    if (initialErr) msg.textContent = t(initialErr === "otp_expired" ? "a.linkExpired" : "err.generic");
    const submit = h("button", { class: "btn primary block", type: "submit" }, t(mode === "signup" ? "a.createBtn" : "a.signinBtn"));
    const form = h("form", { class: "auth-form", novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); msg.textContent = "";
      const em = email.value.trim().toLowerCase(), p = pw.value;
      let bad = false;
      if (!emailValid(em)) { fE.setError(t("err.email")); bad = true; }
      if (mode === "signup" ? p.length < 8 : !p) { fP.setError(t(mode === "signup" ? "a.pwShort" : "a.pwRequired")); bad = true; }
      if (bad) return (fE.classList.contains("invalid") ? email : pw).focus();
      busy(submit, true);
      try {
        if (mode === "signup") {
          const r = await auth.signUp(em, p, siteUrl() ? siteUrl() + "/dashboard" : undefined);
          if (!r.session) return checkEmailScreen(em);
        } else await auth.signIn(em, p);
        await start();
      } catch (err) { busy(submit, false); msg.textContent = errText(err); }
    } }, fE, fP, msg, submit,
    mode === "signin" ? h("button", { class: "linkbtn center-block", type: "button", onclick: () => forgotSheet(email.value) }, t("a.forgot")) : h("p", { class: "fine center" }, t("a.terms"), " ", h("a", { href: BASE + "privacy", "data-link": "" }, t("privacy"))));
    const seg = h("div", { class: "seg auth-seg", role: "tablist" },
      h("button", { type: "button", role: "tab", "aria-selected": String(mode === "signin"), onclick: () => mode !== "signin" && authScreen(null, "signin") }, t("a.signin")),
      h("button", { type: "button", role: "tab", "aria-selected": String(mode === "signup"), onclick: () => mode !== "signup" && authScreen(null, "signup") }, t("a.signup")));
    clear(page).append(h("main", { class: "auth" },
      h("div", { class: "auth-top" }, brand(), langSwitch()),
      h("div", { class: "auth-card card" },
        h("h1", { class: "serif" }, t(mode === "signup" ? "a.signupTitle" : "a.signinTitle")),
        h("p", { class: "muted" }, t(mode === "signup" ? "a.signupSub" : "a.signinSub")),
        seg, form),
      h("p", { class: "fine center auth-foot" }, t("a.guestNote"))));
    setTimeout(() => email.focus({ preventScroll: true }), 50);
  }
  function checkEmailScreen(em) {
    clear(page).append(h("main", { class: "center-page" }, h("div", { class: "state-ico ok" }, icon("mail", 32)),
      h("h1", { class: "serif" }, t("a.checkTitle")), h("p", { class: "muted" }, t("a.checkBody", { email: em })),
      h("button", { class: "btn ghost", type: "button", onclick: () => authScreen(null, "signin") }, t("a.backSignin"))));
  }
  function forgotSheet(prefill) {
    const email = h("input", { class: "input", type: "email", autocomplete: "email", inputmode: "email", value: prefill || "", autofocus: true });
    const f = field({ label: t("a.email"), input: email });
    const btn = h("button", { class: "btn primary", type: "button" }, t("a.sendLink"));
    const s = sheet({ title: t("a.forgotTitle"), body: h("div", null, h("p", { class: "muted" }, t("a.forgotBody")), f), footer: h("div", { class: "row end" }, btn) });
    btn.addEventListener("click", async () => {
      const em = email.value.trim().toLowerCase();
      if (!emailValid(em)) return f.setError(t("err.email"));
      busy(btn, true);
      try { await auth.recover(em, siteUrl() ? siteUrl() + "/dashboard" : undefined); s.close(); toast(t("a.linkSent")); }
      catch (e) { busy(btn, false); f.setError(errText(e)); }
    });
  }
  function newPasswordScreen() {
    const pw = passwordInput({ autocomplete: "new-password", minlength: 8 });
    const f = field({ label: t("a.newPw"), input: pw, help: t("a.pwHelp") });
    const btn = h("button", { class: "btn primary block", type: "submit" }, t("a.savePw"));
    clear(page).append(h("main", { class: "auth" }, h("div", { class: "auth-top" }, brand(), langSwitch()),
      h("form", { class: "auth-card card", novalidate: true, onsubmit: async (e) => {
        e.preventDefault();
        if (pw.value.length < 8) return f.setError(t("a.pwShort"));
        busy(btn, true);
        try { await auth.setPassword(pw.value); history.replaceState(null, "", BASE + "dashboard"); toast(t("a.pwSaved")); start(); }
        catch (err) { busy(btn, false); f.setError(errText(err)); }
      } }, h("h1", { class: "serif" }, t("a.newPwTitle")), f, btn)));
  }

  // ------------------------------------------------------------------ onboarding
  function onboarding() {
    document.title = t("o.title") + " · MenuBoli";
    clear(page).append(h("main", { class: "onboard" },
      h("div", { class: "auth-top" }, brand(), h("div", { class: "row" }, langSwitch(), h("button", { class: "btn ghost small", type: "button", onclick: () => auth.signOut() }, icon("logout", 16), t("p.signout")))),
      h("div", { class: "card onboard-card" },
        h("p", { class: "eyebrow" }, t("o.step")),
        h("h1", { class: "serif" }, t("o.title")),
        h("p", { class: "muted" }, t("o.sub")),
        restaurantForm(null, async (v, btn) => {
          const r = await createRestaurant(v);
          store.restaurant = r; store.menu = { categories: [], dishes: [] };
          toast(t("o.done"));
          go("dashboard/menu", { replace: true });
        }))));
  }

  // shared form for onboarding + profile
  function restaurantForm(r, onSave) {
    const name = h("input", { class: "input", maxlength: 80, autocomplete: "organization", value: r?.name || "", required: true, placeholder: t("o.namePh") });
    const slug = h("input", { class: "input", maxlength: 40, autocapitalize: "off", spellcheck: "false", value: r?.slug || "", required: true, inputmode: "url" });
    let slugTouched = !!r;
    const slugStatus = h("p", { class: "fhelp slug-status", "aria-live": "polite" });
    const prefix = h("span", { class: "prefix" }, (siteUrl() || "…").replace(/^https?:\/\//, "") + "/r/");
    slug._wrap = h("div", { class: "input-prefix" }, prefix, slug);
    const wa0 = r ? splitWhatsapp(r.whatsapp) : { code: "91", local: "" };
    const cc = h("select", { class: "input cc", "aria-label": t("o.country") }, COUNTRIES.map((c) => h("option", { value: c.code, selected: c.code === wa0.code }, `+${c.code} ${c.iso}`)));
    const wa = h("input", { class: "input", type: "tel", inputmode: "tel", autocomplete: "tel-national", maxlength: 16, value: wa0.local, required: true, placeholder: "98765 43210" });
    wa._wrap = h("div", { class: "phone" }, cc, wa);
    const addr = h("input", { class: "input", maxlength: 200, autocomplete: "street-address", value: r?.address || "", placeholder: t("o.addrPh") });
    const tagEn = h("input", { class: "input", maxlength: 120, value: r?.tagline_en || "", placeholder: t("o.tagEnPh") });
    const tagHi = h("input", { class: "input", maxlength: 120, value: r?.tagline_hi || "", lang: "hi", placeholder: t("o.tagHiPh") });
    const fN = field({ label: t("o.name"), input: name });
    const fS = field({ label: t("o.slug"), input: slug, help: r ? t("p.slugWarn") : t("o.slugHelp") });
    fS.append(slugStatus);
    const fW = field({ label: t("o.wa"), input: wa, help: t("o.waHelp") });
    const fA = field({ label: t("o.addr"), input: addr, optional: true });
    const fT1 = field({ label: t("o.tagEn"), input: tagEn, optional: true });
    const fT2 = field({ label: t("o.tagHi"), input: tagHi, optional: true });
    const msg = h("p", { class: "form-msg", role: "alert" });
    const btn = h("button", { class: "btn primary block", type: "submit" }, t(r ? "save" : "o.create"));
    let slugOk = !!r;
    const check = debounce(async () => {
      const s = slug.value.trim().toLowerCase();
      if (r && s === r.slug) { slugOk = true; slugStatus.textContent = ""; slugStatus.className = "fhelp slug-status"; return; }
      if (!slugValid(s)) { slugOk = false; slugStatus.textContent = s ? t("err.slugBad") : ""; slugStatus.className = "fhelp slug-status bad"; return; }
      slugStatus.textContent = t("o.checking"); slugStatus.className = "fhelp slug-status";
      try {
        const ok = await slugAvailable(s);
        if (slug.value.trim().toLowerCase() !== s) return;
        slugOk = ok; slugStatus.textContent = t(ok ? "o.slugFree" : "err.slugTaken"); slugStatus.className = "fhelp slug-status " + (ok ? "good" : "bad");
      } catch { slugOk = true; slugStatus.textContent = ""; }
    }, 350);
    name.addEventListener("input", () => { if (!slugTouched) { slug.value = slugify(name.value); check(); } });
    slug.addEventListener("input", () => { slugTouched = true; const c = slug.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"); if (c !== slug.value) slug.value = c; check(); });
    if (r) check();
    return h("form", { class: "rform", novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); msg.textContent = "";
      const v = { name: name.value.trim(), slug: slug.value.trim().toLowerCase().replace(/^-+|-+$/g, ""), address: addr.value.trim() || null, tagline_en: tagEn.value.trim() || null, tagline_hi: tagHi.value.trim() || null };
      let first = null;
      if (v.name.length < 2) { fN.setError(t("err.nameShort")); first = first || name; }
      if (!slugValid(v.slug)) { fS.setError(t("err.slugBad")); first = first || slug; }
      else if (!slugOk && !(r && v.slug === r.slug)) { fS.setError(t("err.slugTaken")); first = first || slug; }
      const w = normaliseWhatsapp(cc.value, wa.value);
      if (!w.ok) { fW.setError(t(w.error, w.vars)); first = first || wa; } else v.whatsapp = w.value;
      if (first) return first.focus();
      if (r && v.slug !== r.slug && !(await confirmDialog({ title: t("p.slugChangeTitle"), body: t("p.slugChangeBody"), confirmText: t("p.slugChangeOk") }))) return;
      busy(btn, true);
      try { await onSave(v, btn); busy(btn, false); }
      catch (err) {
        busy(btn, false);
        const k = errKey(err);
        if (k === "err.slugTaken") { fS.setError(t(k)); slug.focus(); } else if (k === "err.waIndia") fW.setError(t(k)); else msg.textContent = t(k);
      }
    } }, fN, fS, fW, fA, h("div", { class: "two" }, fT1, fT2), msg, btn);
  }

  // ------------------------------------------------------------------ shell
  function shell() {
    const r = store.restaurant;
    const nav = h("nav", { class: "dnav", "aria-label": t("d.sections") }, TABS.map((k) =>
      h("a", { href: BASE + "dashboard/" + k, "data-link": "", class: "dnav-i", "aria-current": k === tab ? "page" : null },
        icon({ menu: "menu", qr: "qr", orders: "orders", profile: "store" }[k], 21), h("span", null, t("d.tab." + k)))));
    const live = h("button", { class: "btn ghost small", type: "button", onclick: () => openExternal(menuUrl(r.slug) || BASE + "r/" + r.slug) }, icon("external", 16), h("span", { class: "hide-xs" }, t("d.viewMenu")));
    const header = h("header", { class: "dhead" }, h("div", { class: "wrap dhead-in" },
      h("div", { class: "dhead-id" }, r.logo_path ? h("img", { class: "dlogo", src: imageUrl(r.logo_path), alt: "" }) : h("div", { class: "brandmark", "aria-hidden": "true" }, "M"),
        h("div", { class: "dhead-t" }, h("strong", null, r.name), h("span", { class: "muted small" }, r.status === "active" ? t("d.live") : t("d.paused")))),
      h("div", { class: "row" }, live, langSwitch())));
    const main = h("main", { class: "wrap dmain", id: "dmain" });
    clear(page).append(header, nav, main);
    if (r.status !== "active") main.append(h("div", { class: "notice warn" }, icon("alert", 18), h("span", null, t("d.pausedBody"))));
    ({ menu: menuTab, qr: qrTab, orders: ordersTab, profile: profileTab })[tab](main);
  }

  // ------------------------------------------------------------------ menu tab
  async function menuTab(main) {
    document.title = t("d.tab.menu") + " · " + store.restaurant.name;
    const box = h("div", { class: "menu-ed" }, spinner(24));
    main.append(box);
    if (!store.menu) {
      try { store.menu = await loadMenu(store.restaurant.id); } catch (e) { clear(box).append(h("div", { class: "notice err" }, icon("alert", 18), errText(e), h("button", { class: "linkbtn", type: "button", onclick: () => { clear(main); menuTab(main); } }, t("retry")))); return; }
    }
    if (!alive) return;
    drawMenu(box);
  }
  function drawMenu(box) {
    const { categories: cats, dishes } = store.menu;
    const head = h("div", { class: "sec-head" },
      h("div", null, h("h1", { class: "serif" }, t("d.tab.menu")), h("p", { class: "muted small" }, t("m.counts", { c: cats.length, d: dishes.length }))),
      h("div", { class: "row" }, h("button", { class: "btn primary", type: "button", onclick: () => categorySheet(null, () => drawMenu(box)) }, icon("plus", 18), t("m.addCat"))));
    clear(box).append(head);
    if (!cats.length) {
      const sug = [["Starters", "स्टार्टर्स"], ["Main Course", "मेन कोर्स"], ["Breads", "रोटियाँ"], ["Rice & Biryani", "चावल और बिरयानी"], ["Drinks", "पेय"], ["Desserts", "मिठाई"]];
      box.append(emptyState({ ico: "menu", title: t("m.emptyTitle"), body: t("m.emptyBody"),
        action: h("div", { class: "chips" }, sug.map(([en, hi]) => h("button", { class: "chip", type: "button", onclick: async (e) => {
          const b = e.currentTarget; b.disabled = true;
          try { const c = await addCategory(store.restaurant.id, { name_en: en, name_hi: hi, position: store.menu.categories.length }); store.menu.categories.push(c); drawMenu(box); }
          catch (err) { b.disabled = false; toast(errText(err), "err"); }
        } }, icon("plus", 14), lang() === "hi" ? hi : en))) }));
      return;
    }
    cats.forEach((c, ci) => {
      const list = dishes.filter((d) => d.category_id === c.id);
      const sec = h("section", { class: "card cat", "data-cat": c.id },
        h("div", { class: "cat-head" },
          h("div", { class: "cat-t" }, h("h2", null, pick(c, "name")), h("span", { class: "muted small" }, lang() === "hi" ? c.name_en : c.name_hi || "", " · ", t(list.length === 1 ? "m.dish1" : "m.dishN", { n: list.length }))),
          h("div", { class: "row tight" },
            iconBtn("up", t("m.moveUp"), ci === 0, () => moveCat(ci, -1, box)),
            iconBtn("down", t("m.moveDown"), ci === cats.length - 1, () => moveCat(ci, 1, box)),
            iconBtn("edit", t("m.editCat"), false, () => categorySheet(c, () => drawMenu(box))))),
        h("ul", { class: "dlist" }, list.map((d, di) => dishRow(d, di, list, box))),
        list.length ? null : h("p", { class: "muted small pad" }, t("m.catEmpty")),
        h("button", { class: "btn soft block add-dish", type: "button", onclick: () => dishSheet(null, c.id, () => drawMenu(box)) }, icon("plus", 18), t("m.addDish")));
      box.append(sec);
    });
  }
  function iconBtn(ico, label, disabled, onclick) { return h("button", { class: "icon-btn", type: "button", "aria-label": label, title: label, disabled, onclick }, icon(ico, 18)); }
  function dishRow(d, i, list, box) {
    const sw = h("input", { type: "checkbox", role: "switch", class: "switch", checked: d.available, "aria-label": t("m.availableX", { name: pick(d, "name") }) });
    sw.addEventListener("change", async () => {
      sw.disabled = true;
      try { const u = await updateDish(d.id, { available: sw.checked }); Object.assign(d, u); toast(t(u.available ? "m.nowOn" : "m.nowOff", { name: pick(d, "name") })); row.classList.toggle("off", !u.available); }
      catch (e) { sw.checked = !sw.checked; toast(errText(e), "err"); } finally { sw.disabled = false; }
    });
    const row = h("li", { class: "drow" + (d.available ? "" : " off"), "data-id": d.id },
      h("button", { class: "drow-main", type: "button", onclick: () => dishSheet(d, d.category_id, () => drawMenu(box)), "aria-label": t("m.editX", { name: pick(d, "name") }) },
        photoEl(d, { alt: "" }),
        h("span", { class: "drow-t" }, h("span", { class: "nm" }, vegMark(d.is_veg), h("strong", null, pick(d, "name"))),
          h("span", { class: "muted small" }, formatPrice(d.price), d.photo_path ? null : h("span", { class: "nophoto" }, " · ", t("m.noPhoto"))))),
      h("div", { class: "drow-act" },
        h("label", { class: "sw-wrap", title: t("m.available") }, sw, h("span", { class: "sw-l hide-xs" }, t("m.available"))),
        iconBtn("up", t("m.moveUp"), i === 0, () => moveDish(list, i, -1, box)),
        iconBtn("down", t("m.moveDown"), i === list.length - 1, () => moveDish(list, i, 1, box))));
    return row;
  }
  async function moveCat(i, dir, box) {
    const cats = store.menu.categories, j = i + dir;
    [cats[i], cats[j]] = [cats[j], cats[i]];
    drawMenu(box);
    try { await savePositions("categories", cats); } catch (e) { toast(errText(e), "err"); }
  }
  async function moveDish(list, i, dir, box) {
    const j = i + dir; [list[i], list[j]] = [list[j], list[i]];
    const all = store.menu.dishes, others = all.filter((d) => d.category_id !== list[0].category_id);
    store.menu.dishes = [...others, ...list].sort((a, b) => {
      const ca = store.menu.categories.findIndex((c) => c.id === a.category_id), cb = store.menu.categories.findIndex((c) => c.id === b.category_id);
      return ca - cb || (a.category_id === list[0].category_id ? list.indexOf(a) - list.indexOf(b) : a.position - b.position);
    });
    drawMenu(box);
    try { await savePositions("dishes", list); } catch (e) { toast(errText(e), "err"); }
  }

  function categorySheet(c, done) {
    const en = h("input", { class: "input", maxlength: 60, value: c?.name_en || "", autofocus: true, placeholder: t("m.catEnPh") });
    const hi = h("input", { class: "input", maxlength: 60, value: c?.name_hi || "", lang: "hi", placeholder: t("m.catHiPh") });
    const fE = field({ label: t("m.catEn"), input: en }), fH = field({ label: t("m.catHi"), input: hi, optional: true });
    const save = h("button", { class: "btn primary", type: "button" }, t("save"));
    const del = c ? h("button", { class: "btn ghost danger-t", type: "button" }, icon("trash", 16), t("delete")) : null;
    const s = sheet({ title: t(c ? "m.editCat" : "m.addCat"), body: h("form", { onsubmit: (e) => { e.preventDefault(); save.click(); } }, fE, fH, h("button", { type: "submit", hidden: true })), footer: h("div", { class: "row between" }, del || h("span"), save) });
    save.addEventListener("click", async () => {
      const v = { name_en: en.value.trim(), name_hi: hi.value.trim() || null };
      if (!v.name_en) { fE.setError(t("m.catRequired")); return en.focus(); }
      busy(save, true);
      try {
        if (c) Object.assign(c, await updateCategory(c.id, v));
        else store.menu.categories.push(await addCategory(store.restaurant.id, { ...v, position: store.menu.categories.length }));
        s.close(); done(); toast(t("saved"));
      } catch (e) { busy(save, false); fE.setError(errText(e)); }
    });
    del && del.addEventListener("click", async () => {
      const n = store.menu.dishes.filter((d) => d.category_id === c.id);
      const ok = await confirmDialog({ title: t("m.delCatTitle", { name: pick(c, "name") }), body: n.length ? t("m.delCatBody", { n: n.length }) : t("m.delCatEmpty"), confirmText: t("delete"), danger: true });
      if (!ok) return;
      try {
        await deleteCategory(c.id);
        removeFiles(n.flatMap((d) => [d.photo_path, thumbPath(d.photo_path)]));
        store.menu.categories = store.menu.categories.filter((x) => x.id !== c.id);
        store.menu.dishes = store.menu.dishes.filter((d) => d.category_id !== c.id);
        s.close(); done(); toast(t("deleted"));
      } catch (e) { toast(errText(e), "err"); }
    });
  }

  function dishSheet(d, catId, done) {
    const R = store.restaurant;
    let photo = { path: d?.photo_path || null, file: null, prepared: null, removed: false };
    const v = (x, k) => (x && x[k] != null ? x[k] : "");
    const nameEn = h("input", { class: "input", maxlength: 80, value: v(d, "name_en"), placeholder: t("m.nameEnPh") });
    const nameHi = h("input", { class: "input", maxlength: 80, value: v(d, "name_hi"), lang: "hi", placeholder: t("m.nameHiPh") });
    const price = h("input", { class: "input", inputmode: "decimal", maxlength: 9, value: d ? String(Number(d.price)) : "", placeholder: "250" });
    price._wrap = h("div", { class: "input-prefix" }, h("span", { class: "prefix" }, "₹"), price);
    const cat = h("select", { class: "input" }, store.menu.categories.map((c) => h("option", { value: c.id, selected: c.id === catId }, pick(c, "name"))));
    const vegSeg = segGroup("veg", [["1", t("veg")], ["0", t("nonveg")]], d ? (d.is_veg ? "1" : "0") : "1");
    const spiceSeg = segGroup("spice", [["0", t("spice.0")], ["1", t("spice.1")], ["2", t("spice.2")], ["3", t("spice.3")]], String(d?.spice ?? 0));
    const descEn = h("textarea", { class: "input", rows: 2, maxlength: 300, placeholder: t("m.descEnPh") }); descEn.value = v(d, "desc_en");
    const descHi = h("textarea", { class: "input", rows: 2, maxlength: 300, lang: "hi", placeholder: t("m.descHiPh") }); descHi.value = v(d, "desc_hi");
    const avail = h("input", { type: "checkbox", role: "switch", class: "switch", checked: d ? d.available : true, id: "avail" });
    const storyEn = h("textarea", { class: "input", rows: 3, maxlength: 1200, placeholder: t("m.storyEnPh") }); storyEn.value = v(d, "story_en");
    const storyHi = h("textarea", { class: "input", rows: 3, maxlength: 1200, lang: "hi", placeholder: t("m.storyHiPh") }); storyHi.value = v(d, "story_hi");
    const fileIn = h("input", { type: "file", accept: "image/*", hidden: true, "aria-hidden": "true", tabindex: "-1", class: "photo-input" });
    const phBox = h("div", { class: "ed-photo" });
    const phMsg = h("p", { class: "ferr", "aria-live": "polite" });
    function drawPhoto() {
      clear(phBox);
      const shown = photo.prepared ? h("img", { src: URL.createObjectURL(photo.prepared.full), alt: "" }) : photo.path && !photo.removed ? h("img", { src: imageUrl(photo.path), alt: "" }) : null;
      phBox.append(h("div", { class: "ed-ph" + (shown ? "" : " empty") }, shown || h("div", { class: "ed-ph-empty" }, icon("camera", 32), h("span", null, t("m.photoHint")))),
        h("div", { class: "row wrap-row" },
          h("button", { class: "btn soft small", type: "button", onclick: () => fileIn.click() }, icon("photo", 16), t(shown ? "m.changePhoto" : "m.addPhoto")),
          shown ? h("button", { class: "btn ghost small", type: "button", onclick: () => { photo.prepared = null; photo.removed = true; drawPhoto(); } }, icon("trash", 16), t("m.removePhoto")) : null));
    }
    fileIn.addEventListener("change", async () => {
      const f = fileIn.files && fileIn.files[0]; fileIn.value = "";
      if (!f) return;
      phMsg.textContent = t("m.photoWorking");
      try {
        const { preparePhoto } = await import("../lib/image.js");
        photo.prepared = await preparePhoto(f); photo.removed = false; phMsg.textContent = ""; drawPhoto();
      } catch (e) { phMsg.textContent = errText(e); }
    });
    drawPhoto();
    const fNE = field({ label: t("m.nameEn"), input: nameEn }), fNH = field({ label: t("m.nameHi"), input: nameHi, optional: true });
    const fP = field({ label: t("m.price"), input: price }), fC = field({ label: t("m.category"), input: cat });
    const body = h("form", { class: "dish-ed", novalidate: true, onsubmit: (e) => { e.preventDefault(); save.click(); } },
      h("div", { class: "field" }, h("span", { class: "flabel" }, t("m.photo")), phBox, phMsg, fileIn),
      fNE, fNH, h("div", { class: "two" }, fP, fC),
      h("div", { class: "field" }, h("span", { class: "flabel", id: "lbl-veg" }, t("m.type")), vegSeg),
      h("div", { class: "field" }, h("span", { class: "flabel", id: "lbl-spice" }, t("m.spice")), spiceSeg),
      field({ label: t("m.descEn"), input: descEn, optional: true }), field({ label: t("m.descHi"), input: descHi, optional: true }),
      h("label", { class: "check-row", for: "avail" }, avail, h("span", null, h("strong", null, t("m.available")), h("span", { class: "muted small block" }, t("m.availableHelp")))),
      h("details", { class: "story-ed" }, h("summary", null, icon("sparkle", 16), t("m.storyOwn")),
        h("p", { class: "muted small" }, t("m.storyHelp")),
        field({ label: t("m.storyEn"), input: storyEn, optional: true }), field({ label: t("m.storyHi"), input: storyHi, optional: true })),
      h("button", { type: "submit", hidden: true }));
    const save = h("button", { class: "btn primary", type: "button" }, t("save"));
    const preview = h("button", { class: "btn ghost", type: "button" }, icon("story", 16), t("m.previewStory"));
    const del = d ? h("button", { class: "btn ghost danger-t", type: "button" }, icon("trash", 16), h("span", { class: "hide-xs" }, t("delete"))) : null;
    const s = sheet({ title: t(d ? "m.editDish" : "m.addDish"), body, footer: h("div", { class: "row between" }, h("div", { class: "row" }, del, preview), save), wide: true, cls: "dish-sheet" });
    setTimeout(() => !d && nameEn.focus({ preventScroll: true }), 80);

    function values() {
      return { name_en: nameEn.value.trim(), name_hi: nameHi.value.trim() || null, price: Number(String(price.value).replace(/[,\s₹]/g, "")),
        category_id: cat.value, is_veg: vegSeg.value === "1", spice: Number(spiceSeg.value), desc_en: descEn.value.trim() || null, desc_hi: descHi.value.trim() || null,
        available: avail.checked, story_en: storyEn.value.trim() || null, story_hi: storyHi.value.trim() || null };
    }
    preview.addEventListener("click", async () => {
      const val = values();
      const fake = { ...(d || {}), ...val, id: d?.id || "preview", name_en: val.name_en || t("m.untitled"), price: isFinite(val.price) ? val.price : 0, photo_path: photo.removed ? null : photo.path };
      const m = await import("../story/player.js");
      const cname = store.menu.categories.find((c) => c.id === val.category_id)?.name_en || "";
      const pl = m.openStory(fake, R, { catName: cname });
      if (photo.prepared) { const img = new Image(); img.onload = () => { pl.model.photo = img; }; img.src = URL.createObjectURL(photo.prepared.full); }
    });
    save.addEventListener("click", async () => {
      const val = values();
      let first = null;
      if (!val.name_en) { fNE.setError(t("m.nameRequired")); first = nameEn; }
      if (!price.value.trim() || !isFinite(val.price) || val.price < 0 || val.price > 1000000) { fP.setError(t("m.priceBad")); first = first || price; }
      if (first) return first.focus();
      val.price = Math.round(val.price * 100) / 100;
      busy(save, true);
      const old = d?.photo_path || null;
      let uploaded = null;
      try {
        if (photo.prepared) {
          const p = `${R.id}/${uuid()}.${photo.prepared.ext}`;
          await upload(p, photo.prepared.full);
          if (photo.prepared.thumb) await upload(thumbPath(p), photo.prepared.thumb).catch(() => {});
          uploaded = p; val.photo_path = p;
        } else if (photo.removed) val.photo_path = null;
        let saved;
        if (d) { saved = await updateDish(d.id, val); Object.assign(d, saved); }
        else {
          const pos = store.menu.dishes.filter((x) => x.category_id === val.category_id).length;
          saved = await addDish(R.id, { ...val, position: pos }); store.menu.dishes.push(saved);
        }
        if (old && (uploaded || photo.removed) && old !== saved.photo_path) removeFiles([old, thumbPath(old)]);
        if (d && d.category_id !== catId) store.menu.dishes = [...store.menu.dishes.filter((x) => x !== d), d];
        s.close(); done(); toast(t("m.dishSaved", { name: pick(saved, "name") }));
      } catch (e) {
        busy(save, false);
        if (uploaded) removeFiles([uploaded, thumbPath(uploaded)]);
        toast(errText(e), "err");
      }
    });
    del && del.addEventListener("click", async () => {
      if (!(await confirmDialog({ title: t("m.delDishTitle", { name: pick(d, "name") }), body: t("m.delDishBody"), confirmText: t("delete"), danger: true }))) return;
      try {
        await deleteDish(d.id);
        removeFiles([d.photo_path, thumbPath(d.photo_path)]);
        store.menu.dishes = store.menu.dishes.filter((x) => x.id !== d.id);
        s.close(); done(); toast(t("deleted"));
      } catch (e) { toast(errText(e), "err"); }
    });
  }
  function segGroup(name, opts, value) {
    const g = h("div", { class: "seg choice", role: "radiogroup", "aria-labelledby": "lbl-" + name });
    g.value = value;
    const btns = opts.map(([v, label]) => h("button", { type: "button", role: "radio", "aria-checked": String(v === value), "data-v": v, onclick: () => { g.value = v; btns.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.v === v))); } }, label));
    g.append(...btns);
    return g;
  }

  // ------------------------------------------------------------------ QR tab
  async function qrTab(main) {
    const r = store.restaurant;
    document.title = t("d.tab.qr") + " · " + r.name;
    main.append(h("div", { class: "sec-head" }, h("div", null, h("h1", { class: "serif" }, t("q.title")), h("p", { class: "muted small" }, t("q.sub")))));
    const site = siteUrl();
    if (!site) { main.append(h("div", { class: "notice warn" }, icon("alert", 18), h("span", null, t("q.noSite")))); return; }
    const url = menuUrl(r.slug);
    const Q = await import("../lib/qrprint.js");
    if (!alive) return;
    await Q.fontsReady();
    const qrImg = h("img", { class: "qr-img", alt: t("q.qrAlt", { name: r.name }), src: Q.qrCanvas(url, 640).toDataURL("image/png"), width: 240, height: 240 });
    const linkCard = h("section", { class: "card pad-l" },
      h("h2", null, t("q.linkTitle")),
      h("p", { class: "linkbox", "data-url": url }, h("span", null, url)),
      h("div", { class: "row wrap-row" },
        h("button", { class: "btn soft small", type: "button", onclick: async () => { const { copyText } = await import("../lib/files.js"); toast(t((await copyText(url)) ? "q.copied" : "err.generic")); } }, icon("copy", 16), t("q.copy")),
        h("button", { class: "btn soft small", type: "button", onclick: async () => { const { shareLink } = await import("../lib/files.js"); shareLink(url, r.name); } }, icon("link", 16), t("q.share")),
        h("button", { class: "btn ghost small", type: "button", onclick: () => openExternal(url) }, icon("external", 16), t("q.open"))));
    const posterBtn = h("button", { class: "btn primary", type: "button" }, icon("print", 18), t("q.posterPdf"));
    const pngBtn = h("button", { class: "btn soft", type: "button" }, icon("download", 18), t("q.png"));
    const qrCard = h("section", { class: "card pad-l qr-card" },
      h("div", { class: "qr-frame" }, qrImg),
      h("div", { class: "qr-side" }, h("h2", null, t("q.mainTitle")), h("p", { class: "muted" }, t("q.mainBody")),
        h("div", { class: "row wrap-row" }, posterBtn, pngBtn)));
    const from = h("input", { class: "input", inputmode: "numeric", value: "1", maxlength: 3 });
    const to = h("input", { class: "input", inputmode: "numeric", value: "10", maxlength: 3 });
    const fF = field({ label: t("q.from"), input: from }), fT = field({ label: t("q.to"), input: to });
    const tentBtn = h("button", { class: "btn primary", type: "button" }, icon("print", 18), t("q.tentPdf"));
    const tentCard = h("section", { class: "card pad-l" }, h("h2", null, t("q.tentTitle")), h("p", { class: "muted" }, t("q.tentBody")),
      h("div", { class: "two narrow" }, fF, fT), tentBtn, h("p", { class: "fine" }, t("q.tip")));
    main.append(linkCard, qrCard, tentCard);
    const { pdfFromCanvases } = await import("../lib/pdf.js");
    const { saveBlob, canvasBlob } = await import("../lib/files.js");
    posterBtn.addEventListener("click", async () => {
      busy(posterBtn, true);
      try { await saveBlob(pdfFromCanvases([Q.posterCanvas(r, url)], { title: r.name + " QR" }), `${r.slug}-menu-qr.pdf`, r.name); toast(t("q.ready")); }
      catch (e) { toast(errText(e), "err"); } finally { busy(posterBtn, false); }
    });
    pngBtn.addEventListener("click", async () => {
      busy(pngBtn, true);
      try { await saveBlob(await canvasBlob(Q.qrCanvas(url, 1200)), `${r.slug}-qr.png`, r.name); toast(t("q.ready")); }
      catch (e) { toast(errText(e), "err"); } finally { busy(pngBtn, false); }
    });
    tentBtn.addEventListener("click", async () => {
      const a = parseInt(from.value, 10), b = parseInt(to.value, 10);
      if (!(a >= 1 && a <= 999)) return fF.setError(t("q.badNum"));
      if (!(b >= a && b <= 999)) return fT.setError(t("q.badRange"));
      if (b - a + 1 > 60) return fT.setError(t("q.tooMany"));
      busy(tentBtn, true);
      try {
        const tables = Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
        await new Promise((res) => setTimeout(res, 30));
        const pages = Q.tentPages(r, (tb) => menuUrl(r.slug, tb), tables);
        await saveBlob(pdfFromCanvases(pages, { title: r.name + " table tents" }), `${r.slug}-table-tents-${a}-${b}.pdf`, r.name);
        toast(t("q.ready"));
      } catch (e) { toast(errText(e), "err"); } finally { busy(tentBtn, false); }
    });
  }

  // ------------------------------------------------------------------ orders tab
  async function ordersTab(main) {
    const r = store.restaurant;
    document.title = t("d.tab.orders") + " · " + r.name;
    const refresh = h("button", { class: "btn ghost small", type: "button" }, icon("refresh", 16), t("o2.refresh"));
    const head = h("div", { class: "sec-head" }, h("div", null, h("h1", { class: "serif" }, t("d.tab.orders")), h("p", { class: "muted small" }, t("o2.sub"))), refresh);
    const box = h("div", null, spinner(24));
    main.append(head, box);
    async function load(force) {
      if (force || !store.orders) {
        clear(box).append(spinner(24));
        try { store.orders = await loadOrders(r.id); } catch (e) { clear(box).append(h("div", { class: "notice err" }, icon("alert", 18), errText(e))); return; }
      }
      if (!alive) return;
      draw();
    }
    function draw() {
      const list = store.orders || [];
      clear(box);
      if (!list.length) { box.append(emptyState({ ico: "orders", title: t("o2.emptyTitle"), body: t("o2.emptyBody") })); return; }
      const today = new Date().toDateString();
      const td = list.filter((o) => new Date(o.created_at).toDateString() === today);
      box.append(h("div", { class: "stats" },
        stat(t("o2.today"), String(td.length)), stat(t("o2.todayTotal"), formatPrice(td.reduce((s, o) => s + Number(o.total), 0))), stat(t("o2.all"), String(list.length))));
      box.append(h("ul", { class: "orders" }, list.map((o) => h("li", { class: "card order" },
        h("div", { class: "order-h" }, h("strong", null, "#" + o.code), o.table_no ? h("span", { class: "pill" }, icon("table", 14), t("g.tableChip", { t: o.table_no })) : null, h("span", { class: "muted small grow-r" }, relTime(o.created_at, lang()))),
        h("ul", { class: "order-items" }, (o.items || []).map((it) => h("li", null, h("span", null, `${it.qty} × ${it.name}`), h("span", { class: "muted" }, formatPrice(it.price * it.qty))))),
        o.note ? h("p", { class: "order-note" }, icon("note", 14), o.note) : null,
        h("div", { class: "order-f" }, h("span", { class: "muted small" }, t(o.item_count === 1 ? "items1" : "itemsN", { n: o.item_count })), h("strong", null, formatPrice(o.total)))))));
      box.append(h("div", { class: "row center pad" }, h("button", { class: "btn ghost danger-t small", type: "button", onclick: async () => {
        if (!(await confirmDialog({ title: t("o2.clearTitle"), body: t("o2.clearBody"), confirmText: t("o2.clear"), danger: true }))) return;
        try { await clearOrders(r.id); store.orders = []; draw(); toast(t("deleted")); } catch (e) { toast(errText(e), "err"); }
      } }, icon("trash", 16), t("o2.clear"))));
    }
    refresh.addEventListener("click", () => load(true));
    load(true);
  }
  const stat = (label, value) => h("div", { class: "stat card" }, h("span", { class: "muted small" }, label), h("strong", null, value));

  // ------------------------------------------------------------------ profile tab
  function profileTab(main) {
    const r = store.restaurant;
    document.title = t("d.tab.profile") + " · " + r.name;
    main.append(h("div", { class: "sec-head" }, h("div", null, h("h1", { class: "serif" }, t("p.title")), h("p", { class: "muted small" }, t("p.sub")))));
    const form = restaurantForm(r, async (v) => { store.restaurant = await updateRestaurant(r.id, v); toast(t("saved")); shell(); });
    main.append(h("section", { class: "card pad-l" }, h("h2", null, t("p.details")), form));
    main.append(h("section", { class: "card pad-l" }, h("h2", null, t("p.brand")), h("p", { class: "muted small" }, t("p.brandHelp")),
      h("div", { class: "brand-row" }, imagePicker("logo_path", t("p.logo"), { max: 512, thumb: 0, square: true }), imagePicker("cover_path", t("p.cover"), { max: 1600, thumb: 0 }))));
    const email = store.session?.user?.email || "";
    main.append(h("section", { class: "card pad-l" }, h("h2", null, t("p.account")),
      h("p", { class: "kv" }, h("span", { class: "muted" }, t("a.email")), h("strong", null, email)),
      h("p", { class: "kv" }, h("span", { class: "muted" }, t("o.wa")), h("strong", null, prettyWhatsapp(r.whatsapp))),
      h("div", { class: "row wrap-row" },
        h("button", { class: "btn soft small", type: "button", onclick: changePassword }, icon("lock", 16), t("p.changePw")),
        h("button", { class: "btn ghost small", type: "button", onclick: async () => { await auth.signOut(); } }, icon("logout", 16), t("p.signout")))));
    if (isNativeShell()) {
      const c = getConfig();
      main.append(h("section", { class: "card pad-l" }, h("h2", null, t("p.server")), h("p", { class: "kv" }, h("span", { class: "muted" }, t("p.website")), h("strong", null, c.publicSiteUrl || "—")),
        h("button", { class: "btn ghost small", type: "button", onclick: async () => {
          if (!(await confirmDialog({ title: t("p.disconnectTitle"), body: t("p.disconnectBody"), confirmText: t("p.disconnect") }))) return;
          await auth.signOut(); forgetLocalConfig(); location.href = BASE + "dashboard";
        } }, t("p.disconnect"))));
    }
    main.append(h("section", { class: "card pad-l danger-zone" }, h("h2", null, t("p.danger")), h("p", { class: "muted small" }, t("p.deleteHelp")),
      h("button", { class: "btn ghost danger-t small", type: "button", onclick: deleteFlow }, icon("trash", 16), t("p.delete"))));
  }
  function imagePicker(key, label, opts) {
    const r = store.restaurant;
    const input = h("input", { type: "file", accept: "image/*", hidden: true, tabindex: "-1" });
    const wrap = h("div", { class: "img-pick " + key });
    function draw() {
      const p = store.restaurant[key];
      clear(wrap).append(h("span", { class: "flabel" }, label),
        h("div", { class: "img-pick-ph" }, p ? h("img", { src: imageUrl(p), alt: "" }) : icon("photo", 28)),
        h("div", { class: "row" }, h("button", { class: "btn soft small", type: "button", onclick: () => input.click() }, t(p ? "m.changePhoto" : "m.addPhoto")),
          p ? h("button", { class: "icon-btn", type: "button", "aria-label": t("m.removePhoto"), onclick: async () => {
            try { store.restaurant = await updateRestaurant(r.id, { [key]: null }); removeFiles([p]); draw(); toast(t("saved")); } catch (e) { toast(errText(e), "err"); }
          } }, icon("trash", 16)) : null), input);
    }
    input.addEventListener("change", async () => {
      const f = input.files && input.files[0]; input.value = ""; if (!f) return;
      const old = store.restaurant[key];
      try {
        const { preparePhoto } = await import("../lib/image.js");
        const pr = await preparePhoto(f, opts);
        const p = `${r.id}/${key.replace("_path", "")}-${uuid().slice(0, 8)}.${pr.ext}`;
        await upload(p, pr.full);
        store.restaurant = await updateRestaurant(r.id, { [key]: p });
        if (old) removeFiles([old]);
        draw(); toast(t("saved"));
      } catch (e) { toast(errText(e), "err"); }
    });
    draw();
    return wrap;
  }
  function changePassword() {
    const pw = passwordInput({ autocomplete: "new-password", minlength: 8, autofocus: true });
    const f = field({ label: t("a.newPw"), input: pw, help: t("a.pwHelp") });
    const btn = h("button", { class: "btn primary", type: "button" }, t("a.savePw"));
    const s = sheet({ title: t("p.changePw"), body: f, footer: h("div", { class: "row end" }, btn) });
    btn.addEventListener("click", async () => {
      if (pw.value.length < 8) return f.setError(t("a.pwShort"));
      busy(btn, true);
      try { await auth.setPassword(pw.value); s.close(); toast(t("a.pwSaved")); } catch (e) { busy(btn, false); f.setError(errText(e)); }
    });
  }
  function deleteFlow() {
    const r = store.restaurant;
    const inp = h("input", { class: "input", autocapitalize: "off", spellcheck: "false", placeholder: r.slug, autofocus: true });
    const f = field({ label: t("p.typeSlug", { slug: r.slug }), input: inp });
    const btn = h("button", { class: "btn danger", type: "button" }, t("p.deleteForever"));
    const s = sheet({ title: t("p.deleteTitle"), body: h("div", null, h("p", { class: "muted" }, t("p.deleteBody")), f), footer: h("div", { class: "row end" }, btn) });
    btn.addEventListener("click", async () => {
      if (inp.value.trim().toLowerCase() !== r.slug) return f.setError(t("p.typeMismatch"));
      busy(btn, true);
      try { await deleteRestaurant(r.id); store.restaurant = null; store.menu = null; store.orders = null; s.close(); toast(t("deleted")); start(); }
      catch (e) { busy(btn, false); f.setError(errText(e)); }
    });
  }

  start();
  return () => { alive = false; offLang(); offAuth && offAuth(); };
}

export function brand() {
  return h("a", { class: "brand", href: BASE + (isNative() ? "dashboard" : ""), "data-link": "", "aria-label": "MenuBoli" },
    h("span", { class: "brandmark", "aria-hidden": "true" }, "M"), h("span", { class: "brand-t" }, "MenuBoli"));
}
