// QR codes and print sheets (restaurant poster + fold-able table tents), drawn on canvas.
import QRCode from "qrcode";
import { tl } from "../i18n/index.js";

const TEAL = "#0F6B5C", INK = "#1B2A2E", MUTED = "#5F6D72", IVORY = "#FAF8F4", WAVE = "#E39B6F";
const SERIF = '"Noto Serif","Noto Serif Devanagari",Georgia,serif';
const SANS = 'Inter,"Noto Sans Devanagari",system-ui,sans-serif';

export async function fontsReady() {
  try {
    await Promise.all([`600 40px "Noto Serif"`, `600 40px "Noto Serif Devanagari"`, `500 30px Inter`, `500 30px "Noto Sans Devanagari"`].map((f) => document.fonts.load(f, "अ A")));
  } catch {}
}
export function qrMatrix(text) { return QRCode.create(text, { errorCorrectionLevel: "M" }).modules; }

// draw a QR into ctx at (x, y) with total width `size` (quiet zone included)
export function drawQR(ctx, text, x, y, size, { fg = INK, bg = "#fff", quiet = 2 } = {}) {
  const m = qrMatrix(text), n = m.size, cell = size / (n + quiet * 2);
  ctx.fillStyle = bg; ctx.fillRect(x, y, size, size);
  ctx.fillStyle = fg;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (m.data[r * n + c]) ctx.fillRect(Math.floor(x + (c + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
  }
}
export function qrCanvas(text, px = 720) {
  const c = document.createElement("canvas"); c.width = c.height = px;
  drawQR(c.getContext("2d"), text, 0, 0, px, { quiet: 3 });
  return c;
}

function mark(ctx, x, y, s) { // MenuBoli mark: teal rounded square, ivory M, terracotta wave
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 64, s / 64);
  ctx.fillStyle = TEAL; rr(ctx, 0, 0, 64, 64, 14); ctx.fill();
  ctx.translate(32, 32); ctx.scale(0.78, 0.78); ctx.translate(-37, -32.5);
  ctx.strokeStyle = IVORY; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(17, 44); ctx.lineTo(17, 21); ctx.lineTo(32, 35); ctx.lineTo(47, 21); ctx.lineTo(47, 44); ctx.stroke();
  ctx.strokeStyle = "#F0B48E"; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.arc(48, 32, 9, -0.75, 0.75); ctx.stroke();
  ctx.restore();
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function fitText(ctx, text, maxW, weight, size, family, min = 18) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) break; s -= 2; } while (s > min);
  return s;
}
function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/), lines = []; let cur = "";
  for (const w of words) { const tt = cur ? cur + " " + w : w; if (ctx.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; }
  if (cur) lines.push(cur);
  return lines;
}
const prettyUrl = (u) => u.replace(/^https?:\/\//, "").replace(/\?.*$/, "");

// A4 poster at 150 dpi
export function posterCanvas(r, url) {
  const W = 1240, H = 1754, c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = IVORY; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(15,107,92,.35)"; ctx.lineWidth = 3; rr(ctx, 50, 50, W - 100, H - 100, 36); ctx.stroke();
  ctx.textAlign = "center"; ctx.fillStyle = TEAL;
  ctx.font = `600 34px ${SANS}`; if ("letterSpacing" in ctx) ctx.letterSpacing = "6px";
  ctx.fillText(tl("qr.posterEyebrow", "en").toUpperCase(), W / 2, 190);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.fillStyle = INK;
  const ns = fitText(ctx, r.name, W - 220, 600, 96, SERIF, 44);
  ctx.font = `600 ${ns}px ${SERIF}`; ctx.fillText(r.name, W / 2, 310);
  const q = 760, qx = (W - q) / 2, qy = 400;
  ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(27,42,46,.12)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12; rr(ctx, qx - 30, qy - 30, q + 60, q + 60, 36); ctx.fill();
  ctx.shadowColor = "transparent";
  drawQR(ctx, url, qx, qy, q, { quiet: 1 });
  ctx.fillStyle = INK; ctx.font = `600 50px ${SANS}`;
  ctx.fillText(tl("qr.scanTitle", "en"), W / 2, 1300);
  ctx.font = `600 48px "Noto Sans Devanagari",${SANS}`;
  ctx.fillText(tl("qr.scanTitle", "hi"), W / 2, 1375);
  ctx.fillStyle = MUTED; ctx.font = `400 34px ${SANS}`;
  ctx.fillText(tl("qr.scanBody", "en"), W / 2, 1450);
  ctx.font = `400 32px "Noto Sans Devanagari",${SANS}`;
  ctx.fillText(tl("qr.scanBody", "hi"), W / 2, 1500);
  ctx.fillStyle = TEAL; const us = fitText(ctx, prettyUrl(url), W - 240, 500, 32, SANS, 18); ctx.font = `500 ${us}px ${SANS}`;
  ctx.fillText(prettyUrl(url), W / 2, 1580);
  mark(ctx, W / 2 - 128, 1630, 40);
  ctx.textAlign = "left"; ctx.fillStyle = MUTED; ctx.font = `500 28px ${SANS}`; ctx.fillText("MenuBoli", W / 2 - 76, 1660);
  return c;
}

// one tent panel (landscape strip). Table number large, QR to the right.
function tentPanel(ctx, r, url, table, x, y, w, h) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = IVORY; ctx.fillRect(0, 0, w, h);
  const q = h - 70, qx = w - q - 50, qy = 35;
  ctx.fillStyle = "#fff"; rr(ctx, qx - 14, qy - 14, q + 28, q + 28, 20); ctx.fill();
  drawQR(ctx, url, qx, qy, q, { quiet: 1 });
  const L = 60, maxW = qx - L - 40;
  ctx.textAlign = "left"; ctx.fillStyle = TEAL; ctx.font = `600 26px ${SANS}`;
  ctx.fillText(tl("qr.table", "en").toUpperCase() + "  ·  " + tl("qr.table", "hi"), L, 78);
  ctx.fillStyle = INK; ctx.font = `600 120px ${SERIF}`; ctx.fillText(String(table), L, 200);
  const ns = fitText(ctx, r.name, maxW, 600, 40, SERIF, 22); ctx.font = `600 ${ns}px ${SERIF}`; ctx.fillText(r.name, L, 262);
  ctx.fillStyle = INK; ctx.font = `500 27px ${SANS}`; ctx.fillText(tl("qr.tentLine", "en"), L, 318);
  ctx.font = `500 26px "Noto Sans Devanagari",${SANS}`; ctx.fillText(tl("qr.tentLine", "hi"), L, 358);
  ctx.fillStyle = MUTED; const us = fitText(ctx, prettyUrl(url), maxW, 400, 20, SANS, 13); ctx.font = `400 ${us}px ${SANS}`; ctx.fillText(prettyUrl(url), L, h - 30);
  ctx.restore();
}
// A4 page with two tents; each tent = two mirrored panels around a fold line.
export function tentPages(r, urlFor, tables) {
  const W = 1240, H = 1754, out = [];
  for (let i = 0; i < tables.length; i += 2) {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    [tables[i], tables[i + 1]].forEach((tb, k) => {
      if (tb == null) return;
      const top = k * (H / 2), ph = H / 4 - 20, pw = W - 80;
      // upper panel upside-down so it reads correctly after folding
      ctx.save(); ctx.translate(40 + pw, top + 20 + ph); ctx.rotate(Math.PI); tentPanel(ctx, r, urlFor(tb), tb, 0, 0, pw, ph); ctx.restore();
      tentPanel(ctx, r, urlFor(tb), tb, 40, top + H / 4, pw, ph);
      ctx.strokeStyle = "#B8C2C4"; ctx.setLineDash([10, 10]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(40, top + H / 4 - 10); ctx.lineTo(W - 40, top + H / 4 - 10); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = MUTED; ctx.font = `400 18px ${SANS}`; ctx.textAlign = "right"; ctx.fillText(tl("qr.fold", "en") + " · " + tl("qr.fold", "hi"), W - 44, top + H / 4 - 18);
      if (k === 0) { ctx.strokeStyle = "#D5DBDC"; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); ctx.setLineDash([]); }
    });
    out.push(c);
  }
  return out;
}
