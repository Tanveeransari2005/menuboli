// After `vite build`: SPA fallbacks for every static host + service worker version stamp.
//   dist/404.html      GitHub Pages (serves it for unknown paths like /r/my-cafe)
//   dist/_redirects    Netlify / Cloudflare Pages
//   dist/vercel.json   Vercel (also copied to project root by the docs step)
//   dist/_headers      Netlify headers (CORS for config.js so the Android app can read it)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
const dist = path.resolve("dist");
const app = process.argv[2] === "app";
const base = (process.env.MENUBOLI_BASE || "/").replace(/\/?$/, "/");
let html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
html = html.replace(/(src|href)="\/(config\.js|favicon\.ico|icons\/|fonts\/)/g, `$1="${base}$2`);
fs.writeFileSync(path.join(dist, "index.html"), html);
if (app) {
  // the app never uses the service worker or host files
  for (const f of ["sw.js", "_redirects", "_headers", "vercel.json", "404.html", "robots.txt"]) fs.rmSync(path.join(dist, f), { force: true });
  fs.rmSync(path.join(dist, ".well-known"), { recursive: true, force: true });
} else {
  fs.writeFileSync(path.join(dist, "404.html"), html);
  fs.writeFileSync(path.join(dist, "_redirects"), `${base}*  ${base}index.html  200\n`);
  fs.writeFileSync(path.join(dist, "_headers"), [
    `${base}config.js`, "  Access-Control-Allow-Origin: *", "  Cache-Control: no-cache", "",
    `${base}.well-known/assetlinks.json`, "  Access-Control-Allow-Origin: *", "  Content-Type: application/json", "",
    `${base}sw.js`, "  Cache-Control: no-cache", "",
    `${base}assets/*`, "  Cache-Control: public, max-age=31536000, immutable", "",
    `${base}*`, "  X-Content-Type-Options: nosniff", "  Referrer-Policy: strict-origin-when-cross-origin", "  Permissions-Policy: camera=(), microphone=(), geolocation=()", "",
  ].join("\n"));
  fs.writeFileSync(path.join(dist, "vercel.json"), JSON.stringify({
    rewrites: [{ source: "/((?!assets/|fonts/|icons/|config\\.js|sw\\.js|\\.well-known/).*)", destination: "/index.html" }],
    headers: [
      { source: "/config.js", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }, { key: "Cache-Control", value: "no-cache" }] },
      { source: "/.well-known/assetlinks.json", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }, { key: "Content-Type", value: "application/json" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ],
  }, null, 2));
  fs.writeFileSync(path.join(dist, ".nojekyll"), "");
  // stamp the service worker with a hash of the build so updates roll out
  const files = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else files.push(p); } };
  walk(path.join(dist, "assets"));
  const ver = crypto.createHash("sha1").update(files.map((f) => path.basename(f)).sort().join("|") + html).digest("hex").slice(0, 10);
  const sw = path.join(dist, "sw.js");
  const shell = ["index.html", ...files.map((f) => path.relative(dist, f).split(path.sep).join("/")).filter((f) => /\.(js|css)$/.test(f))];
  fs.writeFileSync(sw, fs.readFileSync(sw, "utf8").replace("__VERSION__", ver).replace('"__SHELL__"', JSON.stringify(shell).slice(1, -1)).replace("__BASE__", base));
}
console.log(`postbuild (${app ? "app" : "web"}) done`);
