// Guest menu: /r/<slug>?table=N. No login, no SDK, cached for offline, photos lazy-loaded.
import { t, lang, pick, onLang } from "../i18n/index.js";
import { h, icon, clear, vegMark, spiceMark, sheet, toast, langSwitch, openExternal, emptyState, isNative } from "../ui.js";
import { fetchMenu, logOrder } from "../lib/publicApi.js";
import { imageUrl, thumbPath, BASE } from "../config.js";
import { formatPrice, hashStr, tableValid, debounce } from "../lib/util.js";
import { buildOrderMessage, whatsappLink } from "../lib/order.js";

const PALETTES = [["#F6E7D8", "#EBCFB2"], ["#E6F0EB", "#C9DDD3"], ["#FBEFD9", "#EED7AA"], ["#F4E3E0", "#E5BDB5"], ["#EEE9DD", "#D9CFB8"], ["#E8EEF0", "#C9D6DB"]];

export function photoEl(dish, { size = "thumb", eager = false, alt = "" } = {}) {
  const [c1, c2] = PALETTES[hashStr(dish.id || dish.name_en || "") % PALETTES.length];
  const box = h("div", { class: "ph", style: { "--c1": c1, "--c2": c2 } });
  if (!dish.photo_path) {
    box.classList.add("none");
    box.append(icon("cloche", size === "thumb" ? 30 : 48));
    return box;
  }
  box.classList.add("loading");
  const img = h("img", { alt, decoding: "async", loading: eager ? "eager" : "lazy", draggable: "false" });
  let triedFull = size !== "thumb";
  img.addEventListener("load", () => { box.classList.remove("loading"); box.classList.add("loaded"); });
  img.addEventListener("error", () => {
    if (!triedFull) { triedFull = true; img.src = imageUrl(dish.photo_path); return; }
    box.classList.remove("loading"); box.classList.add("none"); img.remove(); box.append(icon("cloche", 30));
  });
  img.src = imageUrl(size === "thumb" ? thumbPath(dish.photo_path) : dish.photo_path);
  box.append(img);
  return box;
}

export function renderGuest(root, slug, opts = {}) {
  const preview = opts.preview || null; // operator preview: { data }
  const qs = new URLSearchParams(location.search);
  const S = {
    slug, data: null, cart: new Map(), note: "", q: "", veg: false, active: "all",
    table: (qs.get("table") || "").trim().slice(0, 6), offline: false,
  };
  if (!tableValid(S.table)) S.table = "";
  const CK = "mb:cart:" + slug, MK = "mb:menu:" + slug;
  try { const c = JSON.parse(sessionStorage.getItem(CK) || "null"); if (c) { S.cart = new Map(c.items); S.note = c.note || ""; if (!S.table && c.table) S.table = c.table; } } catch {}
  const saveCart = () => { try { sessionStorage.setItem(CK, JSON.stringify({ items: [...S.cart], note: S.note, table: S.table })); } catch {} };

  const page = h("div", { class: "guest" });
  root.append(page);
  let observer = null, alive = true, cartSheet = null;
  const offLang = onLang(() => { if (S.data) draw(); });
  const onOnline = () => { if (S.offline || !S.data) load(); };
  window.addEventListener("online", onOnline);

  function skeleton() {
    clear(page).append(
      h("div", { class: "g-hero skel-hero" }, h("div", { class: "wrap" }, h("div", { class: "sk sk-logo" }), h("div", { class: "sk sk-title" }), h("div", { class: "sk sk-line" }))),
      h("div", { class: "wrap" }, h("div", { class: "sk sk-search" }), ...Array.from({ length: 4 }, () => h("div", { class: "card dish sk-card" }, h("div", { class: "ph loading" }), h("div", { class: "cbody" }, h("div", { class: "sk sk-l1" }), h("div", { class: "sk sk-l2" }), h("div", { class: "sk sk-l3" }))))));
    page.setAttribute("aria-busy", "true");
  }

  async function load() {
    if (preview) { S.data = preview.data; return draw(); }
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(MK) || "null"); } catch {}
    if (!S.data && cached?.data?.status === "active") { S.data = cached.data; S.offline = false; draw(); }
    else if (!S.data) skeleton();
    try {
      const { data } = await fetchMenu(slug);
      if (!alive) return;
      S.offline = false;
      if (data?.status === "active") {
        try { localStorage.setItem(MK, JSON.stringify({ at: Date.now(), data })); } catch {}
        const changed = JSON.stringify(data) !== JSON.stringify(S.data);
        S.data = data;
        if (changed || !page.querySelector(".g-menu")) draw();
        else page.querySelector(".offline-bar")?.remove();
      } else {
        try { localStorage.removeItem(MK); } catch {}
        S.data = null;
        stateScreen(data?.status === "disabled" ? "disabled" : "notfound", data?.name);
      }
    } catch (e) {
      if (!alive) return;
      S.offline = true;
      if (S.data) { if (!page.querySelector(".offline-bar")) page.prepend(offlineBar()); }
      else stateScreen("offline");
    }
  }

  function offlineBar() {
    return h("div", { class: "offline-bar", role: "status" }, icon("wifiOff", 16), h("span", null, t("g.offlineCached")),
      h("button", { class: "linkbtn", type: "button", onclick: load }, t("retry")));
  }

  function stateScreen(kind, name) {
    page.removeAttribute("aria-busy");
    document.title = (kind === "notfound" ? t("g.nfTitle") : name || "MenuBoli") + " · MenuBoli";
    const map = {
      notfound: ["plate", t("g.nfTitle"), t("g.nfBody")],
      disabled: ["cloche", t("g.offTitle"), t("g.offBody", { name: name || "" })],
      offline: ["wifiOff", t("g.netTitle"), t("g.netBody")],
    }[kind];
    clear(page).append(h("main", { class: "center-page state-" + kind },
      h("div", { class: "top-right" }, langSwitch(() => stateScreen(kind, name))),
      h("div", { class: "state-ico" }, icon(map[0], 34)),
      h("h1", { class: "serif" }, map[1]), h("p", { class: "muted" }, map[2]),
      kind === "offline" ? h("button", { class: "btn primary", type: "button", onclick: load }, icon("refresh", 18), t("retry")) : null,
      h("p", { class: "fine" }, t("g.poweredBy"))));
  }

  const dishById = (id) => S.data.dishes.find((d) => d.id === id);
  const cartCount = () => [...S.cart.values()].reduce((a, b) => a + b, 0);
  const cartLines = () => [...S.cart].map(([id, qty]) => ({ d: dishById(id), qty })).filter((x) => x.d && x.d.available);
  const cartTotal = () => cartLines().reduce((s, l) => s + Number(l.d.price) * l.qty, 0);
  function setQty(id, q) {
    q = Math.max(0, Math.min(99, q));
    if (q) S.cart.set(id, q); else S.cart.delete(id);
    saveCart(); refreshCartUI(id);
  }

  function setMeta(r) {
    document.title = `${r.name} · ${t("g.menu")}`;
    let m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", t("g.metaDesc", { name: r.name }));
    if (preview) return;
    // installable (never prompted): a per-restaurant manifest so "Add to Home screen" opens this menu
    const abs = location.origin + BASE + "r/" + encodeURIComponent(r.slug);
    const man = { name: r.name, short_name: r.name.slice(0, 12), start_url: abs, scope: abs, display: "standalone", background_color: "#FAF8F4", theme_color: "#FAF8F4",
      icons: [{ src: location.origin + BASE + "icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: location.origin + BASE + "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }] };
    let link = document.querySelector('link[rel="manifest"]');
    if (!link) { link = document.createElement("link"); link.rel = "manifest"; document.head.append(link); }
    link.href = "data:application/manifest+json;charset=utf-8," + encodeURIComponent(JSON.stringify(man));
  }

  function draw() {
    const { restaurant: r, categories, dishes } = S.data;
    page.removeAttribute("aria-busy");
    setMeta(r);
    for (const id of [...S.cart.keys()]) if (!dishes.some((d) => d.id === id && d.available)) S.cart.delete(id);
    const tagline = lang() === "hi" ? r.tagline_hi || r.tagline_en : r.tagline_en || r.tagline_hi;
    const hero = h("header", { class: "g-hero" + (r.cover_path ? " has-cover" : "") },
      r.cover_path ? h("img", { class: "cover", src: imageUrl(r.cover_path), alt: "", decoding: "async", fetchpriority: "low" }) : null,
      h("div", { class: "wrap hero-in" },
        h("div", { class: "hero-top" },
          h("div", { class: "eyebrow" }, preview ? t("g.previewTag") : t("g.eyebrow")),
          langSwitch()),
        h("div", { class: "hero-id" },
          r.logo_path ? h("img", { class: "logo", src: imageUrl(r.logo_path), alt: "", width: 64, height: 64, decoding: "async" }) : h("div", { class: "logo mono", "aria-hidden": "true" }, r.name.trim()[0]?.toUpperCase() || "M"),
          h("div", { class: "hero-txt" },
            h("h1", { class: "serif" }, r.name),
            tagline ? h("p", { class: "tagline" }, tagline) : null,
            r.address ? h("p", { class: "addr" }, icon("pin", 15), h("span", null, r.address)) : null)),
        S.table ? h("div", { class: "table-chip" }, icon("table", 16), t("g.tableChip", { t: S.table })) : null));

    const visible = dishes.filter((d) => (!S.veg || d.is_veg));
    const catsWithDishes = categories.filter((c) => visible.some((d) => d.category_id === c.id));
    const search = h("input", { class: "input search", type: "search", placeholder: t("g.searchPh"), "aria-label": t("g.search"), value: S.q, enterkeyhint: "search", autocomplete: "off" });
    const vegBtn = h("button", { class: "chip toggle" + (S.veg ? " on" : ""), type: "button", "aria-pressed": String(S.veg), onclick: () => { S.veg = !S.veg; draw(); } }, vegMark(true), t("g.vegOnly"));
    const tabs = h("nav", { class: "g-tabs", "aria-label": t("g.categories") },
      h("div", { class: "wrap" }, h("div", { class: "tabrow" },
        ...catsWithDishes.map((c, i) => h("button", { class: "tab", type: "button", "data-cat": c.id, "aria-current": i === 0 ? "true" : "false",
          onclick: () => { const s = document.getElementById("sec-" + c.id); if (s) { const y = s.getBoundingClientRect().top + scrollY - (tabs.offsetHeight + 6); scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } } },
          pick(c, "name"), h("span", { class: "n" }, String(visible.filter((d) => d.category_id === c.id).length)))))));

    const menu = h("main", { class: "wrap g-menu", id: "menu" });
    function fillMenu() {
      clear(menu);
      const q = S.q.trim().toLowerCase();
      if (!dishes.length) { menu.append(emptyState({ ico: "plate", title: t("g.emptyTitle"), body: t("g.emptyBody") })); return; }
      if (q) {
        const res = visible.filter((d) => [d.name_en, d.name_hi, d.desc_en, d.desc_hi].some((x) => x && x.toLowerCase().includes(q)));
        menu.append(h("p", { class: "results", role: "status" }, res.length ? t(res.length === 1 ? "g.result1" : "g.resultN", { n: res.length, q: S.q.trim() }) : ""));
        if (!res.length) menu.append(emptyState({ ico: "search", title: t("g.noMatch"), body: t("g.noMatchBody") }));
        else menu.append(h("div", { class: "grid" }, res.map((d, i) => card(d, i))));
        tabs.hidden = true;
        return;
      }
      tabs.hidden = false;
      if (!catsWithDishes.length) { menu.append(emptyState({ ico: "leaf", title: t("g.noVeg"), body: t("g.noVegBody") })); return; }
      let i = 0;
      for (const c of catsWithDishes) {
        const list = visible.filter((d) => d.category_id === c.id);
        menu.append(h("section", { class: "sec", id: "sec-" + c.id, "aria-labelledby": "h-" + c.id },
          h("h2", { class: "serif", id: "h-" + c.id }, pick(c, "name"), h("small", null, String(list.length))),
          h("div", { class: "grid" }, list.map((d) => card(d, i++)))));
      }
      spy();
    }
    search.addEventListener("input", debounce(() => { S.q = search.value; fillMenu(); }, 120));

    const tools = h("div", { class: "wrap g-tools" }, h("div", { class: "searchbox" }, icon("search", 18), search), vegBtn);
    const foot = h("footer", { class: "wrap g-foot" }, h("p", null, t("g.prices")), h("p", null, h("a", { href: BASE + "privacy", "data-link": "" }, t("privacy")), " · ", t("g.poweredBy")));
    clear(page).append(...[S.offline ? offlineBar() : null, hero, tools, tabs, menu, foot, cartBar()].filter(Boolean));
    fillMenu();
    refreshCartUI();
    page.classList.add("anim");
  }

  function card(d, i) {
    const name = pick(d, "name"), desc = pick(d, "desc");
    const el = h("article", { class: "card dish" + (d.available ? "" : " off"), "data-id": d.id, style: { "--i": Math.min(i, 8) } },
      h("button", { class: "ph-btn", type: "button", "aria-label": t("g.details", { name }), onclick: () => details(d) }, photoEl(d, { alt: name })),
      h("div", { class: "cbody" },
        h("div", { class: "nm" }, vegMark(d.is_veg), h("h3", { class: "cname" }, h("button", { class: "linkish", type: "button", onclick: () => details(d) }, name))),
        desc ? h("p", { class: "cdesc" }, desc) : null,
        h("div", { class: "meta" }, spiceMark(d.spice), d.available ? null : h("span", { class: "pill muted" }, t("g.unavailable"))),
        h("div", { class: "cfoot" },
          h("span", { class: "price" }, formatPrice(d.price)),
          h("div", { class: "acts" },
            h("button", { class: "chip story", type: "button", "aria-label": t("g.storyOf", { name }), onclick: () => playStory(d) }, icon("story", 14), t("story")),
            d.available ? stepper(d) : null))));
    return el;
  }
  function stepper(d) {
    const q = S.cart.get(d.id) || 0;
    const name = pick(d, "name");
    const box = h("div", { class: "stepper" + (q ? " has" : ""), "data-step": d.id });
    if (!q) box.append(h("button", { class: "btn add", type: "button", "aria-label": t("g.addX", { name }), onclick: () => { setQty(d.id, 1); toast(t("g.added", { name })); } }, t("add")));
    else box.append(
      h("button", { class: "sbtn", type: "button", "aria-label": t("g.lessX", { name }), onclick: () => setQty(d.id, q - 1) }, icon("minus", 16)),
      h("span", { class: "qty", "aria-live": "polite", "aria-label": t("g.qtyX", { name, n: q }) }, String(q)),
      h("button", { class: "sbtn", type: "button", "aria-label": t("g.moreX", { name }), onclick: () => setQty(d.id, q + 1) }, icon("plus", 16)));
    return box;
  }
  function refreshCartUI(id) {
    if (!S.data) return;
    const ids = id ? [id] : S.data.dishes.map((d) => d.id);
    for (const did of ids) {
      const d = dishById(did); if (!d || !d.available) continue;
      page.querySelectorAll(`[data-step="${did}"]`).forEach((n) => n.replaceWith(stepper(d)));
      page.querySelectorAll(`.card[data-id="${did}"]`).forEach((c) => c.classList.toggle("in-cart", S.cart.has(did)));
    }
    const bar = page.querySelector(".cartbar");
    if (bar) {
      const n = cartCount();
      bar.hidden = !n;
      document.body.classList.toggle("has-cart", !!n);
      bar.querySelector(".cb-count").textContent = n === 1 ? t("items1") : t("itemsN", { n });
      bar.querySelector(".cb-total").textContent = formatPrice(cartTotal());
    }
    if (cartSheet && cartSheet.refresh) cartSheet.refresh();
  }
  function cartBar() {
    return h("div", { class: "cartbar", hidden: true },
      h("button", { class: "cb", type: "button", onclick: openCart },
        h("span", { class: "cb-l" }, h("span", { class: "cb-count" }), h("span", { class: "cb-total" })),
        h("span", { class: "cb-r" }, t("g.viewOrder"), icon("arrowRight", 18))));
  }

  function spy() {
    observer?.disconnect();
    const tabsEl = page.querySelector(".g-tabs");
    if (!("IntersectionObserver" in window) || !tabsEl) return;
    const vis = new Map();
    observer = new IntersectionObserver((ents) => {
      for (const e of ents) vis.set(e.target.id.slice(4), e.isIntersecting ? e.boundingClientRect.top : null);
      const first = [...page.querySelectorAll(".sec")].map((s) => s.id.slice(4)).find((id) => vis.get(id) != null);
      if (!first) return;
      tabsEl.querySelectorAll(".tab").forEach((b) => {
        const on = b.dataset.cat === first;
        b.setAttribute("aria-current", String(on));
        if (on) { const row = b.parentElement; const x = b.offsetLeft - row.clientWidth / 2 + b.offsetWidth / 2; row.scrollTo({ left: x, behavior: "smooth" }); }
      });
    }, { rootMargin: "-120px 0px -55% 0px" });
    page.querySelectorAll(".sec").forEach((s) => observer.observe(s));
    const onScroll = () => tabsEl.classList.toggle("stuck", tabsEl.getBoundingClientRect().top <= 0.5);
    addEventListener("scroll", onScroll, { passive: true });
  }

  function details(d) {
    const name = pick(d, "name"), desc = pick(d, "desc");
    const body = h("div", { class: "dish-detail" },
      h("div", { class: "dd-photo" }, photoEl(d, { size: "full", eager: true, alt: name })),
      h("div", { class: "dd-body" },
        h("div", { class: "nm" }, vegMark(d.is_veg), h("span", { class: "muted small" }, t(d.is_veg ? "veg" : "nonveg")), spiceMark(d.spice)),
        h("h2", { class: "serif dd-name" }, name),
        lang() === "hi" && d.name_hi && d.name_en !== d.name_hi ? h("p", { class: "muted small" }, d.name_en) : null,
        desc ? h("p", { class: "dd-desc" }, desc) : null,
        h("p", { class: "price big" }, formatPrice(d.price)),
        d.available ? null : h("p", { class: "pill muted" }, t("g.unavailable"))));
    const foot = h("div", { class: "row" },
      h("button", { class: "btn ghost", type: "button", onclick: () => { s.close(); playStory(d); } }, icon("story", 16), t("g.watchStory")),
      d.available ? h("button", { class: "btn primary grow", type: "button", onclick: () => { setQty(d.id, (S.cart.get(d.id) || 0) + 1); toast(t("g.added", { name })); s.close(); } }, icon("plus", 18), t("g.addToOrder")) : null);
    const s = sheet({ body, footer: foot, label: name, cls: "detail" });
    s.el.prepend(h("button", { class: "icon-btn float-close", type: "button", "aria-label": t("close"), onclick: () => s.close() }, icon("close", 20)));
  }

  async function playStory(d) {
    try {
      const m = await import("../story/player.js");
      const cat = S.data.categories.find((c) => c.id === d.category_id);
      m.openStory(d, S.data.restaurant, { catName: cat ? cat.name_en : "", onAdd: d.available ? () => { setQty(d.id, (S.cart.get(d.id) || 0) + 1); toast(t("g.added", { name: pick(d, "name") })); } : null });
    } catch (e) { console.warn(e); toast(t("err.offlineFeature"), "err"); }
  }

  function openCart() {
    const body = h("div", { class: "cart" });
    const tableInp = h("input", { class: "input", id: "tableNo", inputmode: "text", autocomplete: "off", maxlength: 6, placeholder: t("g.tablePh"), value: S.table, "aria-required": "true" });
    const tableErr = h("p", { class: "ferr", id: "tableNo-err", "aria-live": "polite" });
    tableInp.setAttribute("aria-describedby", "tableNo-err");
    tableInp.addEventListener("input", () => { S.table = tableInp.value.trim(); saveCart(); tableErr.textContent = ""; tableInp.closest(".field").classList.remove("invalid"); });
    const noteInp = h("textarea", { class: "input", id: "orderNote", rows: 2, maxlength: 300, placeholder: t("g.notePh") });
    noteInp.value = S.note;
    noteInp.addEventListener("input", () => { S.note = noteInp.value; saveCart(); });
    const list = h("ul", { class: "cart-list" });
    const totalEl = h("strong", { class: "total-v" });
    const sendBtn = h("button", { class: "btn primary block wa", type: "button", onclick: send }, icon("whatsapp", 20), t("g.send"));
    const form = h("div", { class: "cart-form" },
      h("div", { class: "field" }, h("label", { class: "flabel", for: "tableNo" }, t("g.table")), tableInp, h("p", { class: "fhelp" }, t("g.tableHelp")), tableErr),
      h("div", { class: "field" }, h("label", { class: "flabel", for: "orderNote" }, t("g.note"), h("span", { class: "opt" }, " · " + t("optional"))), noteInp));
    function fill() {
      const lines = cartLines();
      clear(list);
      if (!lines.length) {
        clear(body).append(emptyState({ ico: "plate", title: t("g.cartEmpty"), body: t("g.cartEmptyBody"), action: h("button", { class: "btn ghost", type: "button", onclick: () => cartSheet.close() }, t("g.backToMenu")) }));
        foot.hidden = true;
        return;
      }
      for (const { d, qty } of lines) {
        const name = pick(d, "name");
        list.append(h("li", null,
          h("div", { class: "cl-name" }, vegMark(d.is_veg), h("span", null, name)),
          h("div", { class: "cl-r" },
            h("div", { class: "stepper has small" },
              h("button", { class: "sbtn", type: "button", "aria-label": t("g.lessX", { name }), onclick: () => setQty(d.id, qty - 1) }, icon("minus", 15)),
              h("span", { class: "qty" }, String(qty)),
              h("button", { class: "sbtn", type: "button", "aria-label": t("g.moreX", { name }), onclick: () => setQty(d.id, qty + 1) }, icon("plus", 15))),
            h("span", { class: "cl-price" }, formatPrice(d.price * qty)))));
      }
      totalEl.textContent = formatPrice(cartTotal());
    }
    const foot = h("div", { class: "cart-foot" }, h("div", { class: "total" }, h("span", null, t("total")), totalEl), sendBtn, h("p", { class: "fine center" }, t("g.sendNote")));
    body.append(list, form);
    cartSheet = sheet({ title: t("g.yourOrder"), body, footer: foot, onClose: () => { cartSheet = null; } });
    cartSheet.refresh = fill;
    fill();

    function send() {
      const tbl = tableInp.value.trim();
      if (!tbl || !tableValid(tbl)) {
        tableErr.textContent = t(tbl ? "g.errTableBad" : "g.errTable");
        tableInp.closest(".field").classList.add("invalid");
        tableInp.setAttribute("aria-invalid", "true");
        tableInp.focus();
        return;
      }
      S.table = tbl; saveCart();
      const lines = cartLines().map(({ d, qty }) => ({ id: d.id, name_en: d.name_en, name_hi: d.name_hi, price: Number(d.price), qty }));
      const { text } = buildOrderMessage({ restaurant: S.data.restaurant, lines, table: tbl, note: S.note, lang: lang() });
      let url;
      try { url = whatsappLink(S.data.restaurant.whatsapp, text); } catch { toast(t("g.noNumber"), "err"); return; }
      if (preview) { toast(t("g.previewNoOrder")); window.__lastExternal = url; return; }
      openExternal(url);
      logOrder(S.slug, tbl, lines.map((l) => ({ id: l.id, qty: l.qty })), S.note, lang()).then((r) => { window.__lastOrder = r; });
      thanks(url);
    }
    function thanks(url) {
      clear(body).append(h("div", { class: "thanks" },
        h("div", { class: "tick" }, icon("check", 34)),
        h("h3", { class: "serif" }, t("g.thanks")),
        h("p", { class: "muted" }, t("g.thanksBody", { name: S.data.restaurant.name })),
        h("p", { class: "table-chip" }, icon("table", 16), t("g.tableChip", { t: S.table }))));
      clear(foot).append(
        h("button", { class: "btn ghost block", type: "button", onclick: () => openExternal(url) }, icon("whatsapp", 18), t("g.sendAgain")),
        h("button", { class: "btn primary block", type: "button", onclick: () => { S.cart.clear(); S.note = ""; saveCart(); refreshCartUI(); cartSheet?.close(); } }, t("g.newOrder")));
      foot.hidden = false;
      cartSheet.refresh = null;
    }
  }

  load();
  if (!isNative() && !preview) document.body.classList.add("guest-web");
  return () => { alive = false; offLang(); observer?.disconnect(); window.removeEventListener("online", onOnline); document.body.classList.remove("has-cart", "guest-web"); };
}
