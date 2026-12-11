// End-to-end tests against the local stack (real Postgres + PostgREST + RLS, GoTrue/Storage stand-ins).
// For each width (360/390/768) × language (EN/HI): owner signs up → sets up restaurant → adds
// sections + dishes with a photo → reorders → QR + PDFs → guest opens /r/<slug>?table=N in a fresh
// browser (no login) → story → order builds a wa.me link to THAT restaurant's number → order log.
// Plus: tenant isolation (A cannot read/write B), hidden console (non-operator gets 404; operator
// works; pause/resume), layout/overflow audit and console-error capture on every screen.
//   node tests/e2e/run.mjs            (SHOTS=1 to save screenshots in tests/e2e/shots)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startStack, stopStack, db, API_URL, WEB_URL, ANON_KEY } from "../stack/server.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SHOTS = path.join(ROOT, "tests/e2e/shots");
const FIX = path.join(ROOT, "tests/fixtures");
const ADMIN_PATH = fs.readFileSync(path.join(ROOT, ".admin-path"), "utf8").trim();
const WIDTHS = (process.env.WIDTHS || "360,390,768").split(",").map(Number);
const LANGS = (process.env.LANGS || "en,hi").split(",");
const shots = process.env.SHOTS !== "0";
if (shots) fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
const fails = [], layoutIssues = [];
function ok(name, cond, extra = "") {
  if (cond) pass++; else { fail++; fails.push(`${name} ${extra}`); console.log("  ✗", name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function audit(page, label) {
  const issues = await page.evaluate(() => {
    const W = document.documentElement.clientWidth, out = [];
    const desc = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "") + (el.textContent ? ` "${el.textContent.trim().slice(0, 30)}"` : "");
    if (document.documentElement.scrollWidth > W + 1) out.push(`page scrollWidth ${document.documentElement.scrollWidth} > ${W}`);
    const clipped = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== "visible" || s.position === "fixed") return p; } return null; };
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || el.closest("[hidden]") || el.closest("svg")) continue;
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      if (el.closest(".scrim.closing")) continue;
      const c = clipped(el);
      if (!c && (b.right > W + 1 || b.left < -1)) out.push(`${desc(el)} x=${Math.round(b.left)}..${Math.round(b.right)} W=${W}`);
      if (c) { const pb = c.getBoundingClientRect(); const s = getComputedStyle(c); if (s.overflowX === "hidden" && !c.matches(".ph,.ed-ph,.img-pick-ph,.story-stage,.g-hero,.card,.sheet,.input-prefix,.bar,.story-bar,.cat,.pm-screen,.phone-mock,.sk,.linkbox") && (b.right > pb.right + 2 || b.left < pb.left - 2) && !el.closest(".tabrow")) out.push(`clipped ${desc(el)} in ${desc(c).slice(0, 40)}`); }
      if (el.matches(".btn,.chip,.tab,.pill,.seg button,.dnav-i,.icon-btn") && el.scrollWidth > el.clientWidth + 2) out.push(`content overflow ${desc(el)} ${el.scrollWidth}>${el.clientWidth}`);
    }
    return [...new Set(out)].slice(0, 12);
  });
  for (const i of issues) layoutIssues.push(`[${label}] ${i}`);
  return issues;
}
async function shot(page, name) { if (shots) await sleep(380); if (shots) await page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: false }); }

async function newPage(browser, width, lang, errors, label) {
  const ctx = await browser.newContext({ viewport: { width, height: width >= 768 ? 1024 : 800 }, deviceScaleFactor: width >= 768 ? 1 : 2, acceptDownloads: true, locale: lang === "hi" ? "hi-IN" : "en-IN", hasTouch: width < 768, isMobile: width < 768 });
  await ctx.addInitScript((l) => { try { if (!localStorage.getItem("mb:lang")) localStorage.setItem("mb:lang", l); } catch {} window.__noExternal = true; window.__storyNoAutoplay = false; }, lang);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`[${label}] pageerror ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|ERR_ABORTED|net::ERR_FAILED/.test(m.text())) errors.push(`[${label}] console ${m.text()}`); });
  return { ctx, page };
}
const rest = (token, p, opts = {}) => fetch(`${API_URL}/rest/v1/${p}`, { ...opts, headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation", ...(opts.headers || {}) } });

await startStack();
const browser = await chromium.launch();
const errors = [];
const owners = []; // { email, token, rid, slug, dishId, wa }
const t0 = Date.now();
try {
  // ---------------------------------------------------------------- per viewport × language
  let n = 0;
  for (const W of WIDTHS) for (const L of LANGS) {
    n++;
    const tag = `${W}-${L}`;
    console.log(`▶ ${tag}`);
    const { ctx, page } = await newPage(browser, W, L, errors, tag);
    const email = `owner${n}.${Date.now()}@test.in`, pw = "kitchen-pass-1";
    const wa = `98${String(76543210 + n).slice(-8)}`;

    // landing
    await page.goto(WEB_URL + "/");
    await page.waitForSelector(".lhero h1");
    ok(`${tag} landing renders`, (await page.textContent(".lhero h1")).length > 10);
    ok(`${tag} landing has no demo restaurant`, !(await page.content()).match(/Spice Story|Annapurna|demo/i));
    await audit(page, tag + " landing"); await shot(page, `${tag}-01-landing`);

    // auth + signup
    await page.click(".lhero .btn.primary");
    await page.waitForSelector(".auth-card");
    await page.click(".auth-seg button:nth-child(2)");
    await page.fill(".auth-form input[type=email]", "not-an-email");
    await page.fill(".auth-form input[type=password]", "short");
    await page.click(".auth-form button[type=submit]");
    ok(`${tag} signup validates email`, await page.isVisible(".field.invalid .ferr"));
    await audit(page, tag + " signup"); await shot(page, `${tag}-02-signup`);
    await page.fill(".auth-form input[type=email]", email);
    await page.fill(".auth-form input[type=password]", pw);
    await page.click(".auth-form button[type=submit]");
    await page.waitForSelector(".onboard-card");
    ok(`${tag} signup → onboarding`, true);

    // onboarding
    await page.fill("input[autocomplete=organization]", `Test Kitchen ${n}`);
    await page.waitForSelector(".slug-status.good", { timeout: 5000 }).catch(() => {});
    ok(`${tag} slug auto-filled + available`, await page.isVisible(".slug-status.good"));
    await page.fill("input[type=tel]", "12345");
    await page.click(".rform button[type=submit]");
    ok(`${tag} bad WhatsApp rejected`, await page.isVisible(".field.invalid"));
    const ccVal = await page.inputValue("select.cc");
    ok(`${tag} country code defaults to +91`, ccVal === "91");
    await page.fill("input[type=tel]", wa);
    await audit(page, tag + " onboarding"); await shot(page, `${tag}-03-onboarding`);
    await page.click(".rform button[type=submit]");
    await page.waitForSelector(".menu-ed .empty");
    const slug = `test-kitchen-${n}`;
    ok(`${tag} restaurant created, empty menu`, true);
    await audit(page, tag + " menu-empty"); await shot(page, `${tag}-04-menu-empty`);

    // sections
    await page.click(".chips .chip:nth-child(1)");
    await page.waitForSelector(".card.cat");
    await page.click(".sec-head .btn.primary");
    await page.waitForSelector(".sheet input");
    await page.fill(".sheet input >> nth=0", "Main Course");
    await page.fill(".sheet input >> nth=1", "मेन कोर्स");
    await page.click(".sheet-foot .btn.primary");
    await page.waitForFunction(() => document.querySelectorAll(".card.cat").length === 2);
    ok(`${tag} two sections`, true);

    // dish 1 with photo (in section 1)
    await page.click(".card.cat >> nth=0 >> .add-dish");
    await page.waitForSelector(".dish-sheet");
    await page.setInputFiles(".dish-sheet .photo-input", path.join(FIX, "dish.jpg"));
    await page.waitForSelector(".dish-sheet .ed-ph img");
    await page.fill(".dish-sheet input.input >> nth=0", "Paneer Tikka");
    await page.fill(".dish-sheet input.input >> nth=1", "पनीर टिक्का");
    await page.fill(".dish-sheet input[inputmode=decimal]", "280");
    await page.fill(".dish-sheet textarea >> nth=0", "Cottage cheese grilled in the tandoor with spices");
    await page.click(".dish-sheet [role=radiogroup] >> nth=1 >> button >> nth=2"); // spice medium
    await audit(page, tag + " dish-editor"); await shot(page, `${tag}-05-dish-editor`);
    await page.click(".dish-sheet .sheet-foot .btn.primary");
    await page.waitForSelector(".scrim", { state: "detached" });
    await page.waitForSelector(".drow");
    ok(`${tag} dish with photo saved`, await page.isVisible(".drow .ph img"));
    // dish 2 (non-veg, no photo, same section)
    await page.click(".card.cat >> nth=0 >> .add-dish");
    await page.waitForSelector(".dish-sheet");
    await page.fill(".dish-sheet input.input >> nth=0", "Chicken Seekh Kebab");
    await page.fill(".dish-sheet input[inputmode=decimal]", "abc");
    await page.click(".dish-sheet .sheet-foot .btn.primary");
    ok(`${tag} bad price rejected`, await page.isVisible(".dish-sheet .field.invalid"));
    await page.fill(".dish-sheet input[inputmode=decimal]", "340.50");
    await page.click(".dish-sheet [role=radiogroup] >> nth=0 >> button >> nth=1"); // non-veg
    await page.click(".dish-sheet .sheet-foot .btn.primary");
    await page.waitForSelector(".scrim", { state: "detached" });
    await page.waitForFunction(() => document.querySelectorAll(".drow").length === 2);
    // dish 3 in section 2 (drink) then mark unavailable
    await page.click(".card.cat >> nth=1 >> .add-dish");
    await page.waitForSelector(".dish-sheet");
    await page.fill(".dish-sheet input.input >> nth=0", "Mango Lassi");
    await page.fill(".dish-sheet input[inputmode=decimal]", "120");
    await page.click(".dish-sheet .sheet-foot .btn.primary");
    await page.waitForSelector(".scrim", { state: "detached" });
    await page.waitForFunction(() => document.querySelectorAll(".drow").length === 3);
    // reorder: move Chicken above Paneer
    await page.click(".card.cat >> nth=0 >> .drow >> nth=1 >> button[aria-label] >> nth=1");
    await sleep(400);
    const firstName = await page.textContent(".card.cat >> nth=0 >> .drow >> nth=0 >> strong");
    ok(`${tag} reorder dishes`, firstName.includes("Chicken"), firstName);
    // availability toggle
    await page.click(".card.cat >> nth=1 >> .drow .switch");
    await sleep(400);
    ok(`${tag} availability toggled`, await page.isVisible(".card.cat >> nth=1 >> .drow.off"));
    await audit(page, tag + " menu"); await shot(page, `${tag}-06-menu`);
    // reload persists order
    await page.reload(); await page.waitForSelector(".drow");
    const firstAfter = await page.textContent(".card.cat >> nth=0 >> .drow >> nth=0 >> strong");
    ok(`${tag} order persists after reload`, firstAfter.includes("Chicken"));
    // story preview from editor
    await page.click(".card.cat >> nth=0 >> .drow >> nth=1 >> .drow-main");
    await page.waitForSelector(".dish-sheet");
    await page.click(".dish-sheet .sheet-foot .btn.ghost:not(.danger-t)");
    await page.waitForSelector(".story-canvas");
    await page.waitForFunction(() => window.__story && window.__story.time > 1.2, null, { timeout: 8000 }).catch(() => {});
    ok(`${tag} owner story preview plays`, await page.evaluate(() => !!(window.__story && window.__story.time > 1)));
    await page.keyboard.press("Escape"); await sleep(300); await page.keyboard.press("Escape"); await sleep(300);

    // QR tab
    await page.click('.dnav-i[href$="/qr"]');
    await page.waitForSelector(".qr-img");
    const url = await page.getAttribute(".linkbox", "data-url");
    ok(`${tag} menu link is /r/<slug>`, url === `${WEB_URL}/r/${slug}`, url);
    await audit(page, tag + " qr"); await shot(page, `${tag}-07-qr`);
    let dl = page.waitForEvent("download");
    await page.click(".qr-side .btn.primary");
    let d = await dl; let buf = fs.readFileSync(await d.path());
    ok(`${tag} poster PDF`, buf.slice(0, 5).toString() === "%PDF-" && /\/Count 1/.test(buf.toString("latin1")), d.suggestedFilename());
    await page.fill("section.card >> nth=2 >> input >> nth=0", "1");
    await page.fill("section.card >> nth=2 >> input >> nth=1", "3");
    dl = page.waitForEvent("download");
    await page.click("section.card >> nth=2 >> .btn.primary");
    d = await dl; buf = fs.readFileSync(await d.path());
    const tentPdf = buf.toString("latin1");
    ok(`${tag} table tents PDF (3 tables → 2 pages)`, /\/Count 2/.test(tentPdf));
    if (n === 1) fs.writeFileSync(path.join(ROOT, "tests/e2e/sample-tents.pdf"), buf);
    dl = page.waitForEvent("download");
    await page.click(".qr-side .btn.soft");
    d = await dl; buf = fs.readFileSync(await d.path());
    ok(`${tag} QR PNG`, buf.slice(1, 4).toString() === "PNG");
    if (n === 1) { fs.writeFileSync(path.join(ROOT, "tests/e2e/sample-qr.png"), buf); const pd = page.waitForEvent("download"); await page.click(".qr-side .btn.primary"); fs.copyFileSync(await (await pd).path(), path.join(ROOT, "tests/e2e/sample-poster.pdf")); }

    // profile tab
    await page.click('.dnav-i[href$="/profile"]');
    await page.waitForSelector(".rform");
    await page.setInputFiles(".img-pick.logo_path input[type=file]", path.join(FIX, "logo.png"));
    await page.waitForSelector(".img-pick.logo_path img", { timeout: 8000 }).catch(() => {});
    ok(`${tag} logo uploaded`, await page.isVisible(".img-pick.logo_path img"));
    await audit(page, tag + " profile"); await shot(page, `${tag}-08-profile`);

    const token = await page.evaluate(() => JSON.parse(localStorage.getItem("mb:auth")).access_token);
    const rid = (await db().query("select id from restaurants where slug=$1", [slug])).rows[0]?.id;
    const dishId = (await db().query("select id from dishes where restaurant_id=$1 order by position limit 1", [rid])).rows[0]?.id;
    ok(`${tag} restaurant row exists`, !!rid);

    // ---------------- guest: fresh browser, no login
    const G = await newPage(browser, W, L, errors, tag + " guest");
    await G.page.goto(`${WEB_URL}/r/${slug}?table=5`);
    await G.page.waitForSelector(".g-hero h1");
    ok(`${tag} guest sees restaurant name`, (await G.page.textContent(".g-hero h1")) === `Test Kitchen ${n}`);
    ok(`${tag} guest sees 3 dishes`, (await G.page.$$(".card.dish")).length === 3);
    ok(`${tag} guest sees only this restaurant`, !(await G.page.content()).includes(`Test Kitchen ${n - 1}<`));
    await G.page.waitForSelector(".card.dish .ph.loaded", { timeout: 8000 }).catch(() => {});
    ok(`${tag} guest photo thumbnail loads`, (await G.page.$$(".card.dish .ph.loaded")).length >= 1);
    ok(`${tag} table chip shows 5`, (await G.page.textContent(".g-hero .table-chip")).includes("5"));
    ok(`${tag} logo shown`, await G.page.isVisible(".g-hero img.logo"));
    ok(`${tag} unavailable dish has no add button`, (await G.page.$$(".card.dish.off .stepper")).length === 0);
    await audit(G.page, tag + " guest-menu"); await shot(G.page, `${tag}-09-guest-menu`);
    // language label
    const expectHi = L === "hi";
    ok(`${tag} guest language`, (await G.page.getAttribute("html", "lang")) === L);
    // search
    await G.page.fill(".g-tools input", "lassi"); await sleep(300);
    ok(`${tag} guest search`, (await G.page.$$(".card.dish")).length === 1);
    await G.page.fill(".g-tools input", ""); await sleep(300);
    // veg filter
    await G.page.click(".g-tools .chip.toggle"); await sleep(200);
    ok(`${tag} veg-only hides non-veg`, !(await G.page.textContent(".g-menu")).includes("Chicken"));
    await G.page.click(".g-tools .chip.toggle"); await sleep(200);
    // details sheet
    await G.page.click(".card.dish >> nth=1 >> .ph-btn");
    await G.page.waitForSelector(".dish-detail");
    await audit(G.page, tag + " guest-detail"); await shot(G.page, `${tag}-10-guest-detail`);
    await G.page.keyboard.press("Escape"); await sleep(300);
    // story
    await G.page.click(".card.dish >> nth=1 >> .chip.story");
    await G.page.waitForSelector(".story-canvas");
    await G.page.waitForFunction(() => window.__story && window.__story.time > 2, null, { timeout: 10000 }).catch(() => {});
    const st = await G.page.evaluate(() => window.__story);
    ok(`${tag} story plays`, st && st.playing && st.time > 1.5, JSON.stringify(st && { t: st.time, p: st.playing }));
    ok(`${tag} story captions in ${L}`, st && st.lines.length === 4 && st.lines.every((x) => x.length > 5) && (expectHi ? /[\u0900-\u097F]/.test(st.lines[0]) : !/[\u0900-\u097F]/.test(st.lines[1])));
    ok(`${tag} story uses paneer + grill`, st && st.ings.includes("paneer") && st.vessel === "grill", st && st.vessel + " " + st.ings);
    const painted = await G.page.evaluate(() => { const c = document.querySelector(".story-canvas"), x = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let s = new Set(); for (let i = 0; i < x.length; i += 4000) s.add(x[i] >> 4 | (x[i + 1] >> 4) << 4); return s.size; });
    ok(`${tag} story canvas painted`, painted > 20, String(painted));
    await G.page.click(".story-play"); await sleep(200);
    ok(`${tag} story pause`, await G.page.evaluate(() => !window.__story.playing));
    await G.page.evaluate(() => { const s = document.querySelector(".story-seek"); s.value = "900"; s.dispatchEvent(new Event("input")); });
    await sleep(100);
    ok(`${tag} story seek to reveal`, await G.page.evaluate(() => window.__story.scene === 3));
    await audit(G.page, tag + " story"); await shot(G.page, `${tag}-11-story`);
    await G.page.keyboard.press("Escape"); await sleep(300);
    // order
    await G.page.click(".card.dish >> nth=1 >> .btn.add");
    await G.page.click(".card.dish >> nth=1 >> .sbtn >> nth=1"); // qty 2
    await G.page.click(".card.dish >> nth=0 >> .btn.add");
    await G.page.waitForSelector(".cartbar:not([hidden])");
    ok(`${tag} cart bar shows total`, (await G.page.textContent(".cb-total")).includes("900.50"), await G.page.textContent(".cb-total"));
    await audit(G.page, tag + " guest-cart"); await shot(G.page, `${tag}-12-guest-cartbar`);
    await G.page.click(".cb");
    await G.page.waitForSelector("#tableNo");
    ok(`${tag} table prefilled from QR`, (await G.page.inputValue("#tableNo")) === "5");
    await G.page.fill("#orderNote", "less oil");
    await audit(G.page, tag + " cart"); await shot(G.page, `${tag}-13-cart`);
    await G.page.click(".btn.wa");
    await G.page.waitForSelector(".thanks");
    const link = await G.page.evaluate(() => window.__lastExternal);
    const expectedNum = "91" + wa;
    ok(`${tag} wa.me link to THIS restaurant's number`, link.startsWith(`https://wa.me/${expectedNum}?text=`), link.slice(0, 40));
    const text = decodeURIComponent(link.split("?text=")[1] || "");
    ok(`${tag} message has items, table, total, note`, text.includes(`Test Kitchen ${n}`) && text.includes("Paneer") && text.includes("2 ×") && text.includes("*5*") && text.includes("₹900.50") && text.includes("less oil"), text.replace(/\n/g, " | "));
    ok(`${tag} message language`, expectHi ? text.includes("टेबल") && text.includes("पनीर टिक्का") : text.includes("Table"));
    await G.page.waitForFunction(() => window.__lastOrder, null, { timeout: 5000 }).catch(() => {});
    const lo = await G.page.evaluate(() => window.__lastOrder);
    ok(`${tag} order logged with server price`, lo && Number(lo.total) === 900.5, JSON.stringify(lo));
    await audit(G.page, tag + " thanks"); await shot(G.page, `${tag}-14-thanks`);
    // unknown slug
    await G.page.goto(`${WEB_URL}/r/no-such-place-${n}`);
    await G.page.waitForSelector(".state-notfound");
    ok(`${tag} unknown menu → not found`, true);
    await audit(G.page, tag + " guest-notfound");
    await G.ctx.close();

    // owner sees the order
    await page.click('.dnav-i[href$="/orders"]');
    await page.waitForSelector(".order", { timeout: 6000 }).catch(() => {});
    ok(`${tag} owner sees order with table 5`, (await page.$$(".order")).length === 1 && (await page.textContent(".order")).includes("5"));
    await audit(page, tag + " orders"); await shot(page, `${tag}-15-orders`);

    // non-operator cannot reach the console
    await page.goto(`${WEB_URL}/${ADMIN_PATH}`);
    await page.waitForSelector(".center-page h1");
    ok(`${tag} non-operator sees 404 at console path`, (await page.textContent(".center-page h1")).length > 3 && !(await page.isVisible(".ops-list")));
    const opsR = await rest(token, "rpc/ops_stats", { method: "POST", body: "{}" });
    ok(`${tag} ops_stats denied for owner`, opsR.status >= 400);
    const opsM = await rest(token, "rpc/ops_restaurants", { method: "POST", body: "{}" });
    ok(`${tag} ops_restaurants denied for owner`, opsM.status >= 400);

    // tenant isolation vs previous owner
    const prev = owners[owners.length - 1];
    if (prev) {
      let r = await rest(token, `dishes?restaurant_id=eq.${prev.rid}`); let j = await r.json();
      ok(`${tag} A cannot read B's dishes`, Array.isArray(j) && j.length === 0);
      r = await rest(token, `restaurants?id=eq.${prev.rid}`); j = await r.json();
      ok(`${tag} A cannot read B's restaurant`, Array.isArray(j) && j.length === 0);
      r = await rest(token, `orders?restaurant_id=eq.${prev.rid}`); j = await r.json();
      ok(`${tag} A cannot read B's orders`, Array.isArray(j) && j.length === 0);
      r = await rest(token, `dishes?id=eq.${prev.dishId}`, { method: "PATCH", body: JSON.stringify({ price: 1 }) }); j = await r.json();
      ok(`${tag} A cannot change B's dish`, Array.isArray(j) && j.length === 0);
      r = await rest(token, `restaurants?id=eq.${prev.rid}`, { method: "PATCH", body: JSON.stringify({ whatsapp: "919999999999" }) }); j = await r.json();
      ok(`${tag} A cannot change B's WhatsApp`, Array.isArray(j) && j.length === 0);
      const cat = (await db().query("select id from categories where restaurant_id=$1 limit 1", [prev.rid])).rows[0].id;
      r = await rest(token, "dishes", { method: "POST", body: JSON.stringify({ restaurant_id: prev.rid, category_id: cat, name_en: "Hack", price: 1 }) });
      ok(`${tag} A cannot add dish to B`, r.status >= 400);
      r = await fetch(`${API_URL}/storage/v1/object/menu-images/${prev.rid}/x.webp`, { method: "POST", headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}`, "content-type": "image/webp" }, body: Buffer.from("RIFF") });
      ok(`${tag} A cannot upload into B's photo folder`, r.status >= 400);
      const still = (await db().query("select whatsapp from restaurants where id=$1", [prev.rid])).rows[0].whatsapp;
      ok(`${tag} B's WhatsApp unchanged`, still === "91" + prev.wa);
    }
    owners.push({ email, token, rid, slug, dishId, wa });
    await ctx.close();
  }

  // ---------------------------------------------------------------- operator console
  console.log("▶ operator");
  {
    const opEmail = `operator.${Date.now()}@test.in`;
    const s = await (await fetch(`${API_URL}/auth/v1/signup`, { method: "POST", headers: { apikey: ANON_KEY, "content-type": "application/json" }, body: JSON.stringify({ email: opEmail, password: "operator-pass-1" }) })).json();
    await db().query("insert into platform_admins (user_id, note) values ($1, 'test')", [s.user.id]);
    for (const L of LANGS) {
      const { ctx, page } = await newPage(browser, 390, L, errors, "ops-" + L);
      await page.goto(`${WEB_URL}/${ADMIN_PATH}`);
      await page.waitForSelector(".auth-card");
      await page.fill("input[type=email]", opEmail);
      await page.fill("input[type=password]", "operator-pass-1");
      await page.click("button[type=submit]");
      await page.waitForSelector(".ops-row", { timeout: 8000 }).catch(() => {});
      ok(`ops-${L} console lists every restaurant`, (await page.$$(".ops-row")).length === owners.length, String((await page.$$(".ops-row")).length));
      await audit(page, "ops-" + L); await shot(page, `ops-${L}-console`);
      if (L === LANGS[0]) {
        await page.click(".ops-row >> nth=0 >> .btn.soft");
        await page.waitForSelector(".preview-sheet .card.dish", { timeout: 6000 }).catch(() => {});
        ok("ops preview shows menu", (await page.$$(".preview-sheet .card.dish")).length > 0);
        await shot(page, "ops-preview");
        await page.keyboard.press("Escape"); await sleep(300);
        const target = await page.textContent(".ops-row >> nth=0 >> .ops-name strong");
        const o = owners.find((x) => target.endsWith(" " + x.slug.split("-").pop()));
        await page.click(".ops-row >> nth=0 >> .btn.danger-t");
        await page.click(".scrim .btn.danger");
        await page.waitForSelector(".ops-row.off", { timeout: 5000 }).catch(() => {});
        ok("ops can pause a restaurant", await page.isVisible(".ops-row.off"));
        const G = await newPage(browser, 360, L, errors, "paused-guest");
        await G.page.goto(`${WEB_URL}/r/${o.slug}`);
        await G.page.waitForSelector(".state-disabled", { timeout: 6000 }).catch(() => {});
        ok("paused menu shows paused screen to guests", await G.page.isVisible(".state-disabled"));
        await audit(G.page, "paused-guest"); await shot(G.page, "paused-guest");
        // owner cannot un-pause themselves
        const r = await rest(o.token, `restaurants?id=eq.${o.rid}`, { method: "PATCH", body: JSON.stringify({ status: "active" }) });
        ok("owner cannot un-pause own restaurant", r.status >= 400);
        await page.click(".ops-row.off .btn.ghost:last-child");
        await page.click(".scrim .btn.primary");
        await sleep(600);
        await G.page.goto(`${WEB_URL}/r/${o.slug}`);
        await G.page.waitForSelector(".g-hero h1", { timeout: 6000 }).catch(() => {});
        ok("resumed menu visible again", await G.page.isVisible(".g-hero h1"));
        await G.ctx.close();
      }
      await ctx.close();
    }
  }

  // ---------------------------------------------------------------- misc pages
  console.log("▶ misc");
  for (const W of WIDTHS) for (const L of LANGS) {
    const { ctx, page } = await newPage(browser, W, L, errors, `misc-${W}-${L}`);
    await page.goto(WEB_URL + "/privacy"); await page.waitForSelector(".doc-body h1");
    ok(`misc-${W}-${L} privacy`, true); await audit(page, `${W}-${L} privacy`);
    await page.goto(WEB_URL + "/nothing/here/at-all"); await page.waitForSelector(".center-page h1");
    ok(`misc-${W}-${L} 404 page`, true); await audit(page, `${W}-${L} 404`);
    await page.goto(WEB_URL + "/dashboard"); await page.waitForSelector(".auth-card");
    await page.click(".linkbtn.center-block"); await page.waitForSelector(".sheet");
    ok(`misc-${W}-${L} forgot password sheet`, true); await audit(page, `${W}-${L} forgot`);
    if (W === 360) await shot(page, `misc-${L}-forgot`);
    await ctx.close();
  }
} catch (e) {
  fail++; fails.push("CRASH " + (e.stack || e));
  console.error(e);
} finally {
  await browser.close();
  await stopStack();
}
const summary = { pass, fail, fails, layoutIssues, consoleErrors: errors, seconds: Math.round((Date.now() - t0) / 1000) };
fs.writeFileSync(path.join(ROOT, "tests/e2e/last-run.json"), JSON.stringify(summary, null, 2));
console.log(`\nE2E: ${pass} passed, ${fail} failed · layout issues ${layoutIssues.length} · console errors ${errors.length} · ${summary.seconds}s`);
for (const f of fails) console.log("  FAIL", f);
for (const l of layoutIssues.slice(0, 40)) console.log("  LAYOUT", l);
for (const e of errors.slice(0, 20)) console.log("  ERR", e);
process.exit(fail || layoutIssues.length || errors.length ? 1 : 0);
