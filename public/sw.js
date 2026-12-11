// MenuBoli service worker — fast repeat visits and an offline copy of menus already opened.
// It never caches anything for the dashboard API (writes always go to the network).
const VERSION = "__VERSION__";
const BASE = "__BASE__";
const SHELL = `mb-shell-${VERSION}`, MENU = "mb-menu-v1", IMG = "mb-img-v1";
const PRECACHE = ["__SHELL__"].filter((x) => x && x !== "__SHELL__").map((p) => BASE + p);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("mb-shell-") && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
async function networkFirst(req, cacheName, mark) {
  const c = await caches.open(cacheName);
  try {
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (e) {
    const hit = await c.match(req);
    if (!hit) throw e;
    if (!mark) return hit;
    const h = new Headers(hit.headers); h.set("x-mb-cache", "1");
    return new Response(await hit.blob(), { status: 200, headers: h });
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // public menu data (GET rpc) — network first, cached copy when offline
  if (url.pathname.endsWith("/rest/v1/rpc/get_public_menu")) { e.respondWith(networkFirst(req, MENU, true).then((r) => { trim(MENU, 30); return r; })); return; }
  // menu photos — cache first (file names never change)
  if (url.pathname.includes("/storage/v1/object/public/")) {
    e.respondWith(caches.open(IMG).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === "opaque") { c.put(req, r.clone()); trim(IMG, 160); }
      return r;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname === BASE + "config.js") { e.respondWith(networkFirst(req, SHELL)); return; }
  // page navigations: network first, fall back to the cached app shell
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(async () => (await caches.match(BASE + "index.html")) || Response.error()));
    return;
  }
  if (url.pathname.startsWith(BASE + "assets/") || url.pathname.startsWith(BASE + "fonts/") || url.pathname.startsWith(BASE + "icons/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const cl = r.clone(); caches.open(SHELL).then((c) => c.put(req, cl)); } return r; })));
  }
});
