// Builds dist-deliverables/MenuBoli-v2-Documentation.pdf from docs/manual.md (pandoc → HTML → Chromium PDF).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const body = execFileSync("pandoc", [path.join(ROOT, "docs/manual.md"), "-f", "gfm", "-t", "html"]).toString();
const S = path.join(ROOT, "tests/e2e/shots");
const img = (f) => `data:image/png;base64,${fs.readFileSync(path.join(S, f)).toString("base64")}`;
const fig = (f, cap) => `<figure><img src="${img(f)}"><figcaption>${cap}</figcaption></figure>`;
const font = (f) => `data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, "public/fonts", f)).toString("base64")}`;
const gallery = `<h2 id="screens">Screens (from the automated test run)</h2>
<p>Guest side — opens in the phone browser, no app:</p>
<div class="g">${fig("390-en-09-guest-menu.png", "Guest menu (EN), table 5 from the QR")}${fig("390-hi-09-guest-menu.png", "Guest menu (हिंदी)")}${fig("390-en-11-story.png", "Dish story with captions + voice")}${fig("390-hi-13-cart.png", "Order: table + note → WhatsApp")}</div>
<p>Owner side — website dashboard or Android app:</p>
<div class="g">${fig("390-en-06-menu.png", "Menu editor: sections, photos, availability, order")}${fig("390-hi-07-qr.png", "QR, poster and table tents (हिंदी)")}${fig("app-en-connect.png", "Android app: Connect screen (first open)")}${fig("ops-en-console.png", "Your private platform console")}</div>`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${font("inter-latin.woff2")})}
@font-face{font-family:"Noto Sans Devanagari";src:url(${font("notosansdeva.woff2")})}
@font-face{font-family:"Noto Serif";src:url(${font("notoserif-latin.woff2")});font-weight:400 700}
@page{size:A4;margin:16mm 15mm 18mm}
body{font:10.5pt/1.55 Inter,"Noto Sans Devanagari",sans-serif;color:#1B2A2E}
h1,h2,h3{font-family:"Noto Serif",Georgia,serif;color:#0F2E2A;line-height:1.25}
h1{font-size:24pt;margin:0 0 4pt} h2{font-size:15pt;margin:22pt 0 8pt;padding-top:6pt;border-top:2px solid #0F6B5C;break-after:avoid} h3{font-size:12pt}
h1+p strong{color:#0F6B5C}
table{border-collapse:collapse;width:100%;margin:8pt 0;font-size:9.5pt;break-inside:avoid} th,td{border:1px solid #D9D2C4;padding:5pt 7pt;text-align:left;vertical-align:top} th{background:#E3F0EC}
code{font:8.8pt ui-monospace,Menlo,monospace;background:#F3EFE7;padding:1px 4px;border-radius:4px;word-break:break-all}
pre{background:#1B2A2E;color:#E8F1EE;padding:9pt 11pt;border-radius:8px;white-space:pre-wrap;break-inside:avoid} pre code{background:none;color:inherit;padding:0}
blockquote{margin:8pt 0;padding:7pt 11pt;background:#FDF3E2;border-left:4px solid #E3A33B;border-radius:4px} blockquote p{margin:0}
hr{border:0;margin:0} li{margin:2pt 0} a{color:#0F6B5C}
.cover{height:250mm;display:flex;flex-direction:column;justify-content:center;gap:10pt;break-after:page}
.cover .mark{width:70px;height:70px} .cover h1{font-size:34pt} .cover p{font-size:13pt;color:#5F6D72;margin:0}
.g{display:grid;grid-template-columns:repeat(4,1fr);gap:8pt;break-inside:avoid;margin:6pt 0 12pt}
figure{margin:0} figure img{width:100%;border:1px solid #D9D2C4;border-radius:8px} figcaption{font-size:8pt;color:#5F6D72;margin-top:3pt;text-align:center}
</style></head><body>
<section class="cover"><img class="mark" src="data:image/svg+xml;base64,${fs.readFileSync(path.join(ROOT, "public/icons/icon.svg")).toString("base64")}">
<h1>MenuBoli v2.0.0</h1><p>Multi-restaurant QR menus · English + हिंदी · Orders on WhatsApp</p><p>Setup &amp; User Guide — December 2026</p></section>
${body.replace(/<h1[^>]*>.*?<\/h1>/, "").replace('<h2 id="12-the-dish-story', gallery + '<h2 id="12-the-dish-story')}
</body></html>`;
fs.writeFileSync("/tmp/mb-doc.html", html);
const b = await chromium.launch(); const p = await b.newPage();
await p.goto("file:///tmp/mb-doc.html"); await p.waitForTimeout(600);
const out = path.join(ROOT, "dist-deliverables/MenuBoli-v2-Documentation.pdf");
await p.pdf({ path: out, format: "A4", printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: '<div style="width:100%;font:8px sans-serif;color:#5F6D72;padding:0 15mm;display:flex;justify-content:space-between"><span>MenuBoli 2.0.0 — Setup &amp; User Guide</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>' });
await b.close(); console.log("pdf", out, fs.statSync(out).size);
