// Tests the ANDROID APP bundle (MENUBOLI_TARGET=app build in dist/) in Chromium:
// no landing page, Connect screen (manual Supabase details), sign-in, menu + QR use the website address.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startStack, stopStack, API_URL, WEB_URL, ANON_KEY } from "../stack/server.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let pass = 0, fail = 0; const fails = [], errs = [];
const ok = (n, c, x = "") => { if (c) pass++; else { fail++; fails.push(n + " " + x); } };
await startStack();
const H = (tok) => ({ apikey: ANON_KEY, Authorization: "Bearer " + tok, "content-type": "application/json", Prefer: "return=representation" });
const s = await (await fetch(API_URL + "/auth/v1/signup", { method: "POST", headers: { apikey: ANON_KEY, "content-type": "application/json" }, body: JSON.stringify({ email: "app@t.in", password: "app-pass-123" }) })).json();
await fetch(API_URL + "/rest/v1/restaurants", { method: "POST", headers: H(s.access_token), body: JSON.stringify({ slug: "app-cafe", name: "App Cafe", whatsapp: "919812312312" }) });
const b = await chromium.launch();
try {
  for (const L of ["en", "hi"]) {
    const ctx = await b.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.addInitScript((l) => { localStorage.setItem("mb:lang", l); }, L);
    await ctx.route("**/config.js", (r) => r.fulfill({ contentType: "text/javascript", body: "window.MENUBOLI_CONFIG={supabaseUrl:'',supabaseAnonKey:'',publicSiteUrl:''};" }));
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errs.push(L + " " + e.message));
    p.on("console", (m) => m.type() === "error" && errs.push(L + " " + m.text()));
    await p.goto(WEB_URL + "/");
    await p.waitForSelector(".setup .auth-card");
    ok(`app-${L} opens on dashboard, not landing`, p.url().endsWith("/dashboard") && !(await p.$(".lhero")));
    await p.screenshot({ path: path.join(ROOT, `tests/e2e/shots/app-${L}-connect.png`) });
    await p.fill(".setup input[type=url] >> nth=0", "not a site");
    await p.click(".setup form >> nth=0 >> button[type=submit]");
    ok(`app-${L} bad website rejected`, await p.isVisible(".field.invalid"));
    await p.click(".manual summary");
    await p.fill(".manual input[type=url] >> nth=0", API_URL);
    await p.fill(".manual textarea", "nonsense");
    await p.click(".manual button[type=submit]");
    ok(`app-${L} bad key rejected`, await p.isVisible(".manual .field.invalid"));
    await p.fill(".manual textarea", ANON_KEY);
    await p.fill(".manual input[type=url] >> nth=1", WEB_URL);
    await p.click(".manual button[type=submit]");
    await p.waitForSelector(".auth-form", { timeout: 8000 });
    ok(`app-${L} connect → sign-in`, true);
    await p.fill(".auth-form input[type=email]", "app@t.in");
    await p.fill(".auth-form input[type=password]", "app-pass-123");
    await p.click(".auth-form button[type=submit]");
    await p.waitForSelector(".menu-ed .empty", { timeout: 8000 });
    ok(`app-${L} signed in to own menu`, (await p.textContent(".dhead-t strong")) === "App Cafe");
    await p.click('.dnav-i[href$="/qr"]');
    await p.waitForSelector(".linkbox");
    ok(`app-${L} QR uses website address`, (await p.getAttribute(".linkbox", "data-url")) === WEB_URL + "/r/app-cafe");
    await p.click('.dnav-i[href$="/profile"]'); await p.waitForSelector(".rform");
    await p.screenshot({ path: path.join(ROOT, `tests/e2e/shots/app-${L}-profile.png`) });
    ok(`app-${L} no service worker in app`, await p.evaluate(async () => !(await navigator.serviceWorker?.getRegistrations?.() || []).length));
    await p.evaluate(() => localStorage.removeItem("mb:auth"));
    await ctx.close();
  }
} catch (e) { fail++; fails.push("CRASH " + e.message); }
await b.close(); await stopStack();
console.log(`APP: ${pass} passed, ${fail} failed, console errors ${errs.length}`); fails.forEach((f) => console.log("  FAIL", f)); errs.forEach((e) => console.log("  ERR", e));
process.exit(fail || errs.length ? 1 : 0);
