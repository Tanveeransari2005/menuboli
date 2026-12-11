// Tiny DOM toolkit: h(), icons, toast, sheet/modal, confirm, fields, language switch.
import { t, lang, setLang, onLang } from "./i18n/index.js";

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "html") el.innerHTML = v;
    else if (k in el && typeof v !== "string" && k !== "list") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function clear(el) { while (el.firstChild) el.firstChild.remove(); return el; }

const P = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0112 6c6 0 9.5 6 9.5 6a16 16 0 01-3.1 3.8M6.5 7.6C4 9.3 2.5 12 2.5 12S6 18 12 18c1.6 0 3-.4 4.2-1"/><path d="M9.9 10a3 3 0 004.1 4.1"/>',
  whatsapp: '<path d="M20 11.6a8 8 0 01-11.8 7l-4.2 1.1 1.1-4.1A8 8 0 1120 11.6z"/><path d="M9 8.6c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.4.7 1.4 1.8 2.6 2.3.2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.2.1.3.2.3.4 0 .5-.2 1.2-.8 1.5-.6.4-1.6.5-3.2-.2-1.8-.8-3.3-2.5-3.9-3.6-.6-1-.6-2-.2-2.7z" fill="currentColor" stroke="none"/>',
  story: '<path d="M8 5.5v13l10-6.5z"/>',
  play: '<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>',
  pause: '<path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/>',
  replay: '<path d="M4 12a8 8 0 108-8 8.3 8.3 0 00-6 2.6L4 8.5"/><path d="M4 4v4.5h4.5"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  menu: '<path d="M5 6.5h14M5 12h14M5 17.5h9"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 18.5v1.5M18.5 14H20"/>',
  orders: '<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5"/>',
  store: '<path d="M4 9.5l1.5-5h13L20 9.5"/><path d="M4 9.5c0 1.6 1.2 2.6 2.7 2.6s2.6-1 2.6-2.6c0 1.6 1.2 2.6 2.7 2.6s2.7-1 2.7-2.6c0 1.6 1.1 2.6 2.6 2.6S20 11.1 20 9.5"/><path d="M5.5 12v8h13v-8"/><path d="M10 20v-4.5h4V20"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-8 8"/>',
  camera: '<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20V19H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/>',
  print: '<path d="M7 9V4h10v5M7 17H4.5V10h15v7H17"/><path d="M7 14h10v6H7z"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V5.5a1 1 0 00-1-1h-9a1 1 0 00-1 1v9a1 1 0 001 1h3"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  external: '<path d="M14 4.5h5.5V10M19.5 4.5L11 13"/><path d="M18 14v5.5H4.5V6H10"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.2v.3"/>',
  wifiOff: '<path d="M3 3l18 18M8.5 16.5a5 5 0 017 0M5 12.5a10 10 0 015-2.6M14.5 9.9A10 10 0 0119 12.5M2 9a15 15 0 015-3M17 6a15 15 0 015 3"/><circle cx="12" cy="20" r=".6" fill="currentColor"/>',
  logout: '<path d="M14 4.5H5.5v15H14M10 12h10M16.5 8.5L20 12l-3.5 3.5"/>',
  chili: '<path d="M16.5 6.5c-3 1-4 4-6 7s-4.5 4.5-6.5 5c4.5 1 10.5-.8 13-5.5 1.3-2.6.5-5-.5-6.5z" fill="currentColor" stroke="none"/><path d="M16 6.5c.3-1.5 1.4-2.6 3-2.8"/>',
  sparkle: '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.7 3.5 5.5 3.5 8.5s-1 5.8-3.5 8.5c-2.5-2.7-3.5-5.5-3.5-8.5s1-5.8 3.5-8.5z"/>',
  shield: '<path d="M12 3.5l7 2.8v5.2c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6.3z"/>',
  plate: '<circle cx="12" cy="13" r="7.5"/><circle cx="12" cy="13" r="4.2"/><path d="M4 5.5v3M2.8 5.5v3c0 .8.5 1.4 1.2 1.4s1.2-.6 1.2-1.4v-3M4 10v4"/>',
  cloche: '<path d="M3.5 17.5h17M5 17.5a7 7 0 0114 0"/><path d="M12 8.5V7M10.5 6.5h3"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 11-2.2-5.3L19.5 9"/><path d="M19.5 4.5V9H15"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  table: '<path d="M4 9h16M6 9v10M18 9v10M8 5h8"/>',
  note: '<path d="M5 4.5h14v15H5z"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4"/>',
  stats: '<path d="M4.5 19.5h15M7 16v-5M12 16V7M17 16v-8"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19c3-4 6-7 10-9"/>',
};
export function icon(name, size = 20, cls = "") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size); s.setAttribute("height", size);
  s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "1.8");
  s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
  if (cls) s.setAttribute("class", cls);
  s.innerHTML = P[name] || "";
  return s;
}

export function vegMark(veg) {
  return h("span", { class: "vmark " + (veg ? "veg" : "nonveg"), role: "img", "aria-label": t(veg ? "veg" : "nonveg"), title: t(veg ? "veg" : "nonveg") }, h("i"));
}
export function spiceMark(n) {
  if (!n) return null;
  return h("span", { class: "spice", role: "img", "aria-label": t("spice." + n), title: t("spice." + n) },
    Array.from({ length: 3 }, (_, i) => icon("chili", 13, i < n ? "on" : "off")));
}

// ---------- toast ----------
let toastEl, toastT;
export function toast(msg, kind = "") {
  if (!toastEl) { toastEl = h("div", { class: "toast", role: "status", "aria-live": "polite" }); document.body.append(toastEl); }
  toastEl.className = "toast " + kind;
  toastEl.textContent = msg;
  requestAnimationFrame(() => toastEl.classList.add("show"));
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

// ---------- sheets (bottom sheet on phones, dialog on wide screens) ----------
const stack = [];
export function topSheet() { return stack[stack.length - 1]; }
export function closeTopSheet() { const s = topSheet(); if (s) { s.close(); return true; } return false; }
export function sheet({ title, body, footer, onClose, wide = false, cls = "", label }) {
  const prevFocus = document.activeElement;
  const closeBtn = h("button", { class: "icon-btn ghost", type: "button", "aria-label": t("close"), onclick: () => api.close() }, icon("close", 20));
  const head = title ? h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title", id: "sh-" + stack.length }, title), closeBtn) : null;
  const panel = h("div", { class: "sheet " + (wide ? "wide " : "") + cls, role: "dialog", "aria-modal": "true", "aria-labelledby": title ? "sh-" + stack.length : null, "aria-label": title ? null : label },
    head, h("div", { class: "sheet-body" }, body), footer ? h("div", { class: "sheet-foot" }, footer) : null);
  const scrim = h("div", { class: "scrim", onclick: (e) => { if (e.target === scrim) api.close(); } }, panel);
  document.body.append(scrim);
  document.body.classList.add("locked");
  requestAnimationFrame(() => scrim.classList.add("open"));
  const onKey = (e) => { if (e.key === "Escape" && topSheet() === api) { e.preventDefault(); api.close(); } trapTab(e, panel); };
  document.addEventListener("keydown", onKey);
  let closed = false;
  const api = {
    el: panel, scrim,
    close(reason) {
      if (closed) return; closed = true;
      stack.splice(stack.indexOf(api), 1);
      document.removeEventListener("keydown", onKey);
      scrim.classList.remove("open"); scrim.classList.add("closing");
      setTimeout(() => scrim.remove(), 220);
      if (!stack.length) document.body.classList.remove("locked");
      onClose && onClose(reason);
      if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
    },
  };
  stack.push(api);
  setTimeout(() => { const f = panel.querySelector("[autofocus]") || (head ? closeBtn : panel.querySelector("button,input,textarea,select")); f && f.focus({ preventScroll: true }); }, 60);
  return api;
}
function trapTab(e, panel) {
  if (e.key !== "Tab") return;
  const f = [...panel.querySelectorAll("button,input,textarea,select,a[href],[tabindex]:not([tabindex='-1'])")].filter((x) => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
export function confirmDialog({ title, body, confirmText, danger = false, cancelText }) {
  return new Promise((resolve) => {
    let done = false;
    const yes = h("button", { class: "btn " + (danger ? "danger" : "primary"), type: "button", onclick: () => { done = true; s.close(); resolve(true); } }, confirmText || t("ok"));
    const no = h("button", { class: "btn ghost", type: "button", onclick: () => s.close() }, cancelText || t("cancel"));
    const s = sheet({ title, body: body ? h("p", { class: "muted" }, body) : null, footer: h("div", { class: "row end" }, no, yes), cls: "confirm", onClose: () => !done && resolve(false) });
    setTimeout(() => yes.focus(), 80);
  });
}

// ---------- form fields ----------
let fid = 0;
export function field({ label, input, help, optional, id }) {
  const fidv = id || input.id || "f" + ++fid;
  input.id = fidv;
  const err = h("p", { class: "ferr", id: fidv + "-err", "aria-live": "polite" });
  const helpEl = help ? h("p", { class: "fhelp", id: fidv + "-help" }, help) : null;
  input.setAttribute("aria-describedby", [helpEl && fidv + "-help", fidv + "-err"].filter(Boolean).join(" "));
  const wrap = h("div", { class: "field" },
    h("label", { for: fidv, class: "flabel" }, label, optional ? h("span", { class: "opt" }, " · " + t("optional")) : null),
    input.closest ? (input._wrap || input) : input, helpEl, err);
  wrap.setError = (msg) => { err.textContent = msg || ""; wrap.classList.toggle("invalid", !!msg); input.setAttribute("aria-invalid", msg ? "true" : "false"); };
  input.addEventListener("input", () => wrap.classList.contains("invalid") && wrap.setError(""));
  return wrap;
}
export function passwordInput(attrs = {}) {
  const inp = h("input", { type: "password", class: "input", autocomplete: "current-password", spellcheck: "false", ...attrs });
  const btn = h("button", { type: "button", class: "eye", "aria-pressed": "false", "aria-label": t("pw.show") }, icon("eye", 20));
  btn.addEventListener("click", () => {
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    btn.setAttribute("aria-pressed", String(show));
    btn.setAttribute("aria-label", t(show ? "pw.hide" : "pw.show"));
    btn.replaceChildren(icon(show ? "eyeOff" : "eye", 20));
    inp.focus();
  });
  inp._wrap = h("div", { class: "pw" }, inp, btn);
  return inp;
}

export function langSwitch(onChange) {
  const mk = (l, txt) => h("button", { type: "button", lang: l, "aria-pressed": String(lang() === l), onclick: () => { if (lang() !== l) { setLang(l); onChange && onChange(l); } } }, txt);
  const el = h("div", { class: "seg lang", role: "group", "aria-label": t("language") }, mk("en", "EN"), mk("hi", "हिंदी"));
  const off = onLang((l) => { if (!document.contains(el)) return off(); el.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.lang === l))); el.setAttribute("aria-label", t("language")); });
  return el;
}

export function spinner(size = 20) { return h("span", { class: "spin", style: { width: size + "px", height: size + "px" }, role: "progressbar", "aria-label": t("loading") }); }
export function busy(btn, on) {
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.classList.add("busy"); btn.prepend(spinner(16)); }
  else { btn.disabled = false; btn.classList.remove("busy"); if (btn.dataset.label != null) btn.innerHTML = btn.dataset.label; }
}

export function emptyState({ ico, title, body, action }) {
  return h("div", { class: "empty" }, h("div", { class: "empty-ico" }, icon(ico || "plate", 30)), h("h3", null, title), body ? h("p", { class: "muted" }, body) : null, action || null);
}

// Open an external link (WhatsApp, the public menu, …). Recorded for tests.
export function openExternal(url) {
  window.__lastExternal = url;
  (window.__externalLog = window.__externalLog || []).push(url);
  if (window.__noExternal) return true;
  let w = null;
  try { w = window.open(url, "_blank"); } catch {}
  if (w) { try { w.opener = null; } catch {} } else location.href = url;
  return true;
}
export const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
