// Canvas renderer for the dish story. Pure function of time: render(ctx, t, model) draws frame t.
// Every particle is computed from its index + time (no state), so any moment can be drawn exactly
// (seek, replay, tests) and the look is identical on every phone.
import { clamp, lerp, ease, seg, prng } from "../lib/util.js";

export const W = 720, H = 900;
const CX = 360, COUNTER_Y = 660;
const SERIF = '"Noto Serif","Noto Serif Devanagari",Georgia,serif';
const SANS = 'Inter,"Noto Sans Devanagari",system-ui,sans-serif';
const bell = (t, a, b) => { const p = seg(t, a, b); return Math.sin(Math.PI * p); };
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, p) => { const A = hex(a), B = hex(b); return `rgb(${A.map((x, i) => Math.round(lerp(x, B[i], p))).join(",")})`; };
const shade = (c, f) => { const A = hex(c); return `rgb(${A.map((x) => Math.round(clamp(f < 0 ? x * (1 + f) : x + (255 - x) * f, 0, 255))).join(",")})`; };
const rgba = (c, a) => { const A = hex(c); return `rgba(${A.join(",")},${a})`; };
const noise = (x) => Math.sin(x * 1.7) * 0.5 + Math.sin(x * 3.1 + 1.3) * 0.3 + Math.sin(x * 5.3 + 2.1) * 0.2;

let grain = null;
function grainCanvas() {
  if (grain) return grain;
  grain = document.createElement("canvas"); grain.width = grain.height = 180;
  const g = grain.getContext("2d"), img = g.createImageData(180, 180), r = prng(7);
  for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return grain;
}

// ---------------------------------------------------------------- backdrop
function backdrop(ctx, t, warm) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0E211E"); g.addColorStop(0.55, "#16211F"); g.addColorStop(1, "#1C1713");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // subtle wall tiles
  ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = "#E9E1CF"; ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, COUNTER_Y); ctx.stroke(); }
  for (let y = 0; y <= COUNTER_Y; y += 60) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }
  ctx.restore();
  // warm pendant light
  const lg = ctx.createRadialGradient(CX, 60, 10, CX, 260, 520);
  lg.addColorStop(0, `rgba(255,196,128,${0.26 + warm * 0.12})`); lg.addColorStop(0.5, "rgba(255,170,90,0.07)"); lg.addColorStop(1, "rgba(255,170,90,0)");
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(233,225,207,0.25)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(CX, 0); ctx.lineTo(CX, 44); ctx.stroke();
  ctx.fillStyle = "#0B1513"; ctx.beginPath(); ctx.moveTo(CX - 46, 76); ctx.quadraticCurveTo(CX, 30, CX + 46, 76); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,214,160,0.9)"; ctx.beginPath(); ctx.ellipse(CX, 76, 40, 5, 0, 0, Math.PI * 2); ctx.fill();
  // hanging utensils silhouettes
  ctx.save(); ctx.globalAlpha = 0.18; ctx.strokeStyle = "#C9BFAE"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(70, 150); ctx.lineTo(250, 150); ctx.stroke();
  [[100, 60], [150, 80], [205, 66]].forEach(([x, l], i) => {
    const sw = Math.sin(t * 0.9 + i) * 0.03;
    ctx.save(); ctx.translate(x, 150); ctx.rotate(sw); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, l); ctx.stroke();
    ctx.beginPath(); if (i === 1) ctx.ellipse(0, l + 12, 10, 14, 0, 0, Math.PI * 2); else ctx.arc(0, l + 9, 9, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  });
  ctx.restore();
}
function counter(ctx) {
  const g = ctx.createLinearGradient(0, COUNTER_Y, 0, H);
  g.addColorStop(0, "#3A2E25"); g.addColorStop(0.08, "#2B221C"); g.addColorStop(1, "#17120E");
  ctx.fillStyle = g; ctx.fillRect(0, COUNTER_Y, W, H - COUNTER_Y);
  ctx.fillStyle = "rgba(255,220,170,0.16)"; ctx.fillRect(0, COUNTER_Y, W, 2);
  ctx.save(); ctx.globalAlpha = 0.06; ctx.strokeStyle = "#000";
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, COUNTER_Y + 20 + i * 26); ctx.bezierCurveTo(240, COUNTER_Y + 10 + i * 27, 480, COUNTER_Y + 34 + i * 25, W, COUNTER_Y + 22 + i * 26); ctx.stroke(); }
  ctx.restore();
}
function vignette(ctx, a = 0.62) {
  const g = ctx.createRadialGradient(CX, H * 0.45, H * 0.25, CX, H * 0.5, H * 0.78);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function grainFx(ctx, t) {
  const gc = grainCanvas(), ox = Math.floor((t * 97) % 180), oy = Math.floor((t * 61) % 180);
  ctx.save(); ctx.globalAlpha = 0.045; ctx.globalCompositeOperation = "overlay";
  for (let x = -ox; x < W; x += 180) for (let y = -oy; y < H; y += 180) ctx.drawImage(gc, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- heat
function burner(ctx, x, y, heat, t) {
  ctx.fillStyle = "#121212"; ctx.beginPath(); ctx.ellipse(x, y + 4, 150, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#3B3B3B"; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x, y, 118, 16, 0, 0, Math.PI * 2); ctx.stroke();
  if (heat <= 0.01) return;
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, fx = x + Math.cos(a) * 92, fy = y + Math.sin(a) * 12;
    const hgt = (26 + 18 * (0.5 + 0.5 * noise(t * 9 + i * 1.7))) * heat;
    const g = ctx.createLinearGradient(fx, fy, fx, fy - hgt);
    g.addColorStop(0, `rgba(80,150,255,${0.95 * heat})`); g.addColorStop(0.35, `rgba(120,180,255,${0.75 * heat})`);
    g.addColorStop(0.7, `rgba(255,190,90,${0.6 * heat})`); g.addColorStop(1, "rgba(255,140,60,0)");
    ctx.fillStyle = g; ctx.beginPath();
    const wv = 9 + Math.sin(t * 7 + i) * 2, lean = noise(t * 5 + i) * 4;
    ctx.moveTo(fx - wv, fy); ctx.quadraticCurveTo(fx - wv * 0.6 + lean, fy - hgt * 0.6, fx + lean * 1.5, fy - hgt);
    ctx.quadraticCurveTo(fx + wv * 0.6 + lean, fy - hgt * 0.6, fx + wv, fy); ctx.closePath(); ctx.fill();
  }
  const glow = ctx.createRadialGradient(x, y - 10, 10, x, y - 10, 200);
  glow.addColorStop(0, `rgba(255,150,70,${0.22 * heat})`); glow.addColorStop(1, "rgba(255,150,70,0)");
  ctx.fillStyle = glow; ctx.fillRect(x - 220, y - 220, 440, 300);
}
function coals(ctx, x, y, heat, t) {
  ctx.fillStyle = "#151210"; roundRect(ctx, x - 230, y - 26, 460, 70, 10); ctx.fill();
  ctx.fillStyle = "#2A231E"; roundRect(ctx, x - 230, y - 26, 460, 10, 6); ctx.fill();
  const r = prng(11);
  for (let i = 0; i < 26; i++) {
    const cx = x - 205 + r() * 410, cy = y - 8 + r() * 20, rr = 12 + r() * 10, ph = r() * 6;
    const glowA = heat * (0.55 + 0.45 * Math.sin(t * 2.3 + ph));
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rr);
    g.addColorStop(0, `rgba(255,${150 + Math.round(60 * glowA)},70,${0.95 * glowA + 0.05})`); g.addColorStop(0.7, `rgba(150,40,20,${0.7 * glowA + 0.2})`); g.addColorStop(1, "rgba(40,20,15,0.9)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  }
  const glow = ctx.createRadialGradient(x, y - 30, 20, x, y - 30, 280);
  glow.addColorStop(0, `rgba(255,120,50,${0.25 * heat})`); glow.addColorStop(1, "rgba(255,120,50,0)");
  ctx.fillStyle = glow; ctx.fillRect(x - 300, y - 300, 600, 360);
}
function steam(ctx, t, amt, x, y, spread, seed = 3) {
  if (amt <= 0.01) return;
  const n = 34;
  for (let i = 0; i < n; i++) {
    const r = prng(seed * 1000 + i), period = 2.6 + r() * 1.6, off = r() * period;
    const age = ((t + off) % period) / period;
    const px = x + (r() - 0.5) * spread + Math.sin(age * 4 + i) * 18 + age * (r() - 0.5) * 60;
    const py = y - age * (230 + r() * 120);
    const rad = 18 + age * (60 + r() * 40);
    const a = Math.sin(Math.PI * age) * 0.12 * amt;
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(245,240,230,${a})`); g.addColorStop(1, "rgba(245,240,230,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
  }
}
function sparks(ctx, t, amt, x, y, spread, color = "255,200,120") {
  if (amt <= 0.01) return;
  for (let i = 0; i < 26; i++) {
    const r = prng(500 + i), period = 0.7 + r() * 0.7, off = r() * period;
    const age = ((t + off) % period) / period;
    const vx = (r() - 0.5) * 220, vy = -(120 + r() * 200);
    const px = x + (r() - 0.5) * spread + vx * age * 0.6, py = y + vy * age * 0.6 + 260 * age * age * 0.36;
    ctx.fillStyle = `rgba(${color},${(1 - age) * amt})`;
    ctx.beginPath(); ctx.arc(px, py, 2.2 * (1 - age) + 0.6, 0, Math.PI * 2); ctx.fill();
  }
}
function dust(ctx, t, amt, x, y, color) {
  if (amt <= 0.01) return;
  for (let i = 0; i < 40; i++) {
    const r = prng(900 + i), period = 1.8 + r() * 1.4, age = ((t + r() * period) % period) / period;
    const px = x + (r() - 0.5) * 260 + Math.sin(age * 6 + i) * 14, py = y - age * (110 + r() * 80);
    ctx.fillStyle = rgba(color, Math.sin(Math.PI * age) * 0.55 * amt);
    ctx.beginPath(); ctx.arc(px, py, 1.6 + r() * 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------- helpers
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function star(ctx, x, y, r, a) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2); g.addColorStop(0, "rgba(255,236,190,0.55)"); g.addColorStop(1, "rgba(255,236,190,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#FFF4D6"; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const an = (i * Math.PI) / 2; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); ctx.lineTo(Math.cos(an + Math.PI / 4) * r * 0.22, Math.sin(an + Math.PI / 4) * r * 0.22); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function wrapText(ctx, text, maxW) {
  const words = String(text).split(" "), lines = [];
  let line = "";
  for (const w of words) { const test = line ? line + " " + w : w; if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; }
  if (line) lines.push(line);
  return lines;
}

// ---------------------------------------------------------------- ingredients
export function drawIngredient(ctx, ing, x, y, s, rot, seed = 1) {
  const c = ing.c;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  const r = prng(seed);
  switch (ing.shape) {
    case "cube": case "butter": {
      const w = s * (ing.shape === "butter" ? 1.2 : 0.9), hh = s * (ing.shape === "butter" ? 0.6 : 0.9);
      ctx.fillStyle = c; roundRect(ctx, -w / 2, -hh / 2, w, hh, s * 0.14); ctx.fill(); ctx.shadowColor = "transparent";
      const g = ctx.createLinearGradient(0, -hh / 2, 0, hh / 2); g.addColorStop(0, "rgba(255,255,255,0.55)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,0.12)");
      ctx.fillStyle = g; roundRect(ctx, -w / 2, -hh / 2, w, hh, s * 0.14); ctx.fill();
      if (ing.k === "paneer") { ctx.fillStyle = "rgba(190,110,40,0.35)"; ctx.fillRect(-w / 2 + 3, hh / 2 - 6, w - 6, 3); }
      break;
    }
    case "chunk": {
      ctx.fillStyle = c; ctx.beginPath();
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, rr = s * (0.42 + r() * 0.16); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.82); }
      ctx.closePath(); ctx.fill(); ctx.shadowColor = "transparent";
      ctx.fillStyle = "rgba(120,50,20,0.28)"; ctx.beginPath(); ctx.ellipse(s * 0.1, s * 0.08, s * 0.18, s * 0.1, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.beginPath(); ctx.ellipse(-s * 0.14, -s * 0.14, s * 0.14, s * 0.07, -0.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "prawn": ctx.strokeStyle = c; ctx.lineWidth = s * 0.32; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(0, 0, s * 0.32, Math.PI * 0.1, Math.PI * 1.5); ctx.stroke(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const a = Math.PI * (0.3 + i * 0.3); ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.18, Math.sin(a) * s * 0.18); ctx.lineTo(Math.cos(a) * s * 0.46, Math.sin(a) * s * 0.46); ctx.stroke(); } break;
    case "egg": ctx.fillStyle = "#FFFDF7"; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent"; ctx.fillStyle = "#F2B01E"; ctx.beginPath(); ctx.arc(0, s * 0.04, s * 0.22, 0, Math.PI * 2); ctx.fill(); break;
    case "tomato": ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent"; ctx.fillStyle = "#F07A5F"; ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#F7D37A"; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(Math.cos(a) * s * 0.19, Math.sin(a) * s * 0.19, s * 0.05, s * 0.03, a, 0, Math.PI * 2); ctx.fill(); } break;
    case "onion": ctx.fillStyle = "#F6ECEF"; ctx.beginPath(); ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent"; ctx.strokeStyle = c; ctx.lineWidth = 2.4; [0.44, 0.32, 0.2].forEach((k) => { ctx.beginPath(); ctx.arc(0, 0, s * k, 0, Math.PI * 2); ctx.stroke(); }); break;
    case "clove": ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -s * 0.48); ctx.bezierCurveTo(s * 0.42, -s * 0.1, s * 0.3, s * 0.42, 0, s * 0.42); ctx.bezierCurveTo(-s * 0.3, s * 0.42, -s * 0.42, -s * 0.1, 0, -s * 0.48); ctx.fill(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(160,140,110,0.5)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -s * 0.36); ctx.quadraticCurveTo(s * 0.06, 0, 0, s * 0.34); ctx.stroke(); break;
    case "root": ctx.fillStyle = c; [[0, 0, 0.3], [-0.24, -0.12, 0.2], [0.26, -0.16, 0.18], [0.12, 0.22, 0.17]].forEach(([a, b, k]) => { ctx.beginPath(); ctx.arc(a * s, b * s, k * s, 0, Math.PI * 2); ctx.fill(); }); ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(120,90,50,0.4)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.02); ctx.lineTo(s * 0.2, -s * 0.04); ctx.stroke(); break;
    case "chili": ctx.strokeStyle = (seed % 2 ? c : "#C2321F"); ctx.lineWidth = s * 0.22; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.1); ctx.quadraticCurveTo(0, s * 0.34, s * 0.44, -s * 0.02); ctx.stroke(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "#5C7F2E"; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.1); ctx.lineTo(-s * 0.55, -s * 0.3); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-s * 0.25, s * 0.0); ctx.quadraticCurveTo(0, s * 0.18, s * 0.25, s * 0.02); ctx.stroke(); break;
    case "ring": ctx.strokeStyle = c; ctx.lineWidth = s * 0.14; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.4, s * 0.34, 0, 0, Math.PI * 2); ctx.stroke(); break;
    case "leaf": {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -s * 0.5); ctx.bezierCurveTo(s * 0.45, -s * 0.25, s * 0.35, s * 0.3, 0, s * 0.5); ctx.bezierCurveTo(-s * 0.35, s * 0.3, -s * 0.45, -s * 0.25, 0, -s * 0.5); ctx.fill();
      ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, -s * 0.4); ctx.lineTo(0, s * 0.45); ctx.stroke();
      for (let i = -1; i <= 1; i += 2) for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.moveTo(0, -s * 0.2 + j * s * 0.2); ctx.lineTo(i * s * 0.2, -s * 0.3 + j * s * 0.2); ctx.stroke(); }
      break;
    }
    case "ball": { const g = ctx.createRadialGradient(-s * 0.15, -s * 0.15, 1, 0, 0, s * 0.45); g.addColorStop(0, shade(c, 0.35)); g.addColorStop(1, c); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2); ctx.fill(); break; }
    case "peas": ctx.fillStyle = c; [[-0.2, 0], [0.12, -0.14], [0.16, 0.18]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a * s, b * s, s * 0.18, 0, Math.PI * 2); ctx.fill(); }); ctx.shadowColor = "transparent"; ctx.fillStyle = "rgba(255,255,255,0.35)"; [[-0.24, -0.05], [0.08, -0.19], [0.12, 0.13]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a * s, b * s, s * 0.05, 0, Math.PI * 2); ctx.fill(); }); break;
    case "floret": ctx.fillStyle = "#B9C98F"; ctx.fillRect(-s * 0.08, 0, s * 0.16, s * 0.4); ctx.fillStyle = c; [[0, -0.12, 0.24], [-0.24, 0, 0.18], [0.24, 0, 0.18], [-0.1, 0.08, 0.16], [0.12, 0.1, 0.16]].forEach(([a, b, k]) => { ctx.beginPath(); ctx.arc(a * s, b * s, k * s, 0, Math.PI * 2); ctx.fill(); }); break;
    case "mushroom": ctx.fillStyle = "#F1E7D6"; roundRect(ctx, -s * 0.12, -s * 0.05, s * 0.24, s * 0.42, 4); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -s * 0.08, s * 0.44, s * 0.3, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); break;
    case "grain": case "seeds": { const n = ing.shape === "seeds" ? 9 : 8; ctx.fillStyle = c; ctx.shadowBlur = 2; for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.ellipse((r() - 0.5) * s * 0.8, (r() - 0.5) * s * 0.6, s * (ing.k === "rice" ? 0.12 : 0.08), s * (ing.k === "rice" ? 0.04 : 0.06), r() * 3, 0, Math.PI * 2); ctx.fill(); } break; }
    case "bean": ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.4, s * 0.24, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent"; ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.beginPath(); ctx.ellipse(-s * 0.1, -s * 0.08, s * 0.14, s * 0.05, 0.3, 0, Math.PI * 2); ctx.fill(); break;
    case "drop": { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -s * 0.5); ctx.bezierCurveTo(s * 0.4, -s * 0.05, s * 0.32, s * 0.42, 0, s * 0.42); ctx.bezierCurveTo(-s * 0.32, s * 0.42, -s * 0.4, -s * 0.05, 0, -s * 0.5); ctx.fill(); ctx.shadowColor = "transparent"; ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.beginPath(); ctx.ellipse(-s * 0.1, s * 0.05, s * 0.06, s * 0.12, 0.3, 0, Math.PI * 2); ctx.fill(); break; }
    case "strand": ctx.strokeStyle = c; ctx.lineWidth = 2.2; ctx.lineCap = "round"; for (let i = 0; i < 5; i++) { ctx.beginPath(); const a = r() * 3; ctx.moveTo(Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4); ctx.quadraticCurveTo(0, (r() - 0.5) * s * 0.3, -Math.cos(a) * s * 0.4, -Math.sin(a) * s * 0.4); ctx.stroke(); } break;
    case "pod": ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.18, s * 0.38, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(60,90,30,0.45)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.28); ctx.lineTo(s * 0.1, s * 0.28); ctx.stroke(); break;
    case "cashew": ctx.strokeStyle = c; ctx.lineWidth = s * 0.26; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(0, 0, s * 0.26, Math.PI * 0.15, Math.PI * 1.15); ctx.stroke(); break;
    case "nut": ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.quadraticCurveTo(s * 0.32, 0, 0, s * 0.42); ctx.quadraticCurveTo(-s * 0.32, 0, 0, -s * 0.42); ctx.fill(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, s * 0.3); ctx.stroke(); break;
    case "citrus": ctx.fillStyle = "#F6E7A2"; ctx.beginPath(); ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent"; ctx.fillStyle = c; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, s * 0.38, a + 0.06, a + Math.PI / 4 - 0.06); ctx.closePath(); ctx.fill(); } break;
    case "sugar": ctx.fillStyle = c; ctx.shadowBlur = 2; for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate((r() - 0.5) * s * 0.7, (r() - 0.5) * s * 0.6); ctx.rotate(r() * 2); ctx.fillRect(-2.5, -2.5, 5, 5); ctx.restore(); } break;
    case "ice": ctx.fillStyle = "rgba(220,242,250,0.55)"; roundRect(ctx, -s * 0.42, -s * 0.42, s * 0.84, s * 0.84, s * 0.16); ctx.fill(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.6; roundRect(ctx, -s * 0.42, -s * 0.42, s * 0.84, s * 0.84, s * 0.16); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.fillRect(-s * 0.26, -s * 0.28, s * 0.2, s * 0.06); break;
    case "dough": { const g = ctx.createRadialGradient(-s * 0.15, -s * 0.2, 2, 0, 0, s * 0.55); g.addColorStop(0, "#FFFBF2"); g.addColorStop(1, c); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.5, s * 0.4, 0, 0, Math.PI * 2); ctx.fill(); break; }
    case "powder": default: ctx.fillStyle = c; ctx.shadowBlur = 3; for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc((r() - 0.5) * s * 0.8, (r() - 0.5) * s * 0.6, 1.5 + r() * 2.4, 0, Math.PI * 2); ctx.fill(); } break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- vessels
// Each returns { surfaceY, width } so ingredients know where to settle.
function vesselGeom(type) {
  switch (type) {
    case "pot": return { y: 470, rx: 128, ry: 26, base: 630 };
    case "grill": return { y: 560, rx: 210, ry: 0, base: 640 };
    case "tandoor": return { y: 430, rx: 120, ry: 26, base: 660 };
    case "cup": return { y: 520, rx: 130, ry: 28, base: 625 };
    case "glass": return { y: 300, rx: 100, ry: 18, base: 640 };
    case "bowl": return { y: 520, rx: 170, ry: 32, base: 640 };
    default: return { y: 520, rx: 172, ry: 34, base: 625 };
  }
}
function drawVesselBack(ctx, M, t, x, y0, fill, cook) {
  const g = vesselGeom(M.vessel), y = g.y + y0;
  const content = M.content, col = mix(M.raw, content, cook);
  ctx.save();
  switch (M.vessel) {
    case "kadhai": case "bowl": case "cup": case "pot": {
      // inner back wall
      ctx.fillStyle = M.vessel === "bowl" ? "#E9E2D5" : M.vessel === "pot" ? "#5A3218" : "#1D1B1A";
      ctx.beginPath(); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI * 2); ctx.fill();
      if (fill > 0) {
        const lvl = M.vessel === "kadhai" ? 0.62 : 0.72;
        ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, g.rx - 6, g.ry - 3, 0, 0, Math.PI * 2); ctx.clip();
        const gg = ctx.createRadialGradient(x - g.rx * 0.3, y - 6, 4, x, y, g.rx);
        gg.addColorStop(0, shade(col.startsWith("rgb") ? M.content : col, 0.18)); gg.addColorStop(1, col);
        ctx.globalAlpha = clamp(fill, 0, 1);
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y + 2, (g.rx - 8) * lvl + (g.rx - 8) * (1 - lvl) * fill, (g.ry - 4) * (0.7 + 0.3 * fill), 0, 0, Math.PI * 2); ctx.fill();
        // glossy sheen
        ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.beginPath(); ctx.ellipse(x - g.rx * 0.25, y - 4, g.rx * 0.28, g.ry * 0.22, -0.1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "tandoor": {
      const mouth = ctx.createRadialGradient(x, y, 4, x, y, g.rx);
      mouth.addColorStop(0, `rgba(255,170,80,${0.6 + 0.3 * M.heat})`); mouth.addColorStop(0.6, "#6B2A12"); mouth.addColorStop(1, "#2A120A");
      ctx.fillStyle = mouth; ctx.beginPath(); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: break;
  }
  ctx.restore();
}
function drawVesselFront(ctx, M, t, x, y0, fill, cook) {
  const g = vesselGeom(M.vessel), y = g.y + y0;
  ctx.save();
  switch (M.vessel) {
    case "kadhai": {
      const body = ctx.createLinearGradient(x - g.rx, 0, x + g.rx, 0);
      body.addColorStop(0, "#1A1817"); body.addColorStop(0.35, "#4A4542"); body.addColorStop(0.55, "#2C2928"); body.addColorStop(1, "#141312");
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(x - g.rx, y); ctx.bezierCurveTo(x - g.rx + 20, y + 120, x + g.rx - 20, y + 120, x + g.rx, y); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#8C8176"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, g.rx, g.ry, 0, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#2E2B29"; ctx.lineWidth = 9; ctx.lineCap = "round";
      [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(x + s * (g.rx + 14), y + 6, 18, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5); ctx.stroke(); });
      break;
    }
    case "pot": {
      const body = ctx.createLinearGradient(x - 170, 0, x + 170, 0);
      body.addColorStop(0, "#5E3416"); body.addColorStop(0.32, "#C98A47"); body.addColorStop(0.5, "#A5652E"); body.addColorStop(1, "#4A2810");
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(x - g.rx, y); ctx.bezierCurveTo(x - 200, y + 60, x - 190, y + 170, x - 90, y + 175); ctx.lineTo(x + 90, y + 175); ctx.bezierCurveTo(x + 190, y + 170, x + 200, y + 60, x + g.rx, y); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#E1B074"; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x, y, g.rx + 2, g.ry + 2, 0, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = "rgba(255,230,180,0.22)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 160, y + 80); ctx.quadraticCurveTo(x, y + 104, x + 160, y + 80); ctx.stroke();
      break;
    }
    case "cup": {
      const body = ctx.createLinearGradient(x - g.rx, 0, x + g.rx, 0);
      body.addColorStop(0, "#7D8285"); body.addColorStop(0.35, "#E2E5E6"); body.addColorStop(0.55, "#A9AEB1"); body.addColorStop(1, "#5E6366");
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(x - g.rx, y); ctx.lineTo(x - g.rx + 8, y + 105); ctx.ellipse(x, y + 105, g.rx - 8, g.ry, 0, Math.PI, 0, true); ctx.lineTo(x + g.rx, y); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#EEF0F1"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = "#2E2B29"; ctx.lineWidth = 12; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x + g.rx, y + 22); ctx.lineTo(x + g.rx + 120, y + 6); ctx.stroke();
      break;
    }
    case "bowl": {
      const body = ctx.createLinearGradient(x - g.rx, 0, x + g.rx, 0);
      body.addColorStop(0, "#BDB3A3"); body.addColorStop(0.35, "#FBF8F2"); body.addColorStop(0.6, "#E6DED0"); body.addColorStop(1, "#A99E8C");
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(x - g.rx, y); ctx.bezierCurveTo(x - g.rx + 10, y + 115, x + g.rx - 10, y + 115, x + g.rx, y); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#CFC6B6"; ctx.beginPath(); ctx.ellipse(x, y + 112, 70, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#0F6B5C"; ctx.globalAlpha = 0.55; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 26, g.rx - 12, g.ry, 0, 0.15, Math.PI - 0.15); ctx.stroke();
      break;
    }
    case "tandoor": {
      const body = ctx.createLinearGradient(x - 175, 0, x + 175, 0);
      body.addColorStop(0, "#5B2A16"); body.addColorStop(0.35, "#B4673C"); body.addColorStop(0.6, "#91502C"); body.addColorStop(1, "#4A2112");
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(x - g.rx, y); ctx.bezierCurveTo(x - 190, y + 80, x - 175, y + 200, x - 165, y + 232); ctx.lineTo(x + 165, y + 232); ctx.bezierCurveTo(x + 175, y + 200, x + 190, y + 80, x + g.rx, y); ctx.ellipse(x, y, g.rx, g.ry, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#D99C6C"; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(x, y, g.rx + 3, g.ry + 3, 0, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = "rgba(255,210,170,0.14)"; ctx.lineWidth = 2; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 168, y + i * 55); ctx.quadraticCurveTo(x, y + i * 55 + 22, x + 168, y + i * 55); ctx.stroke(); }
      break;
    }
    case "glass": {
      const top = y, bot = g.base - 10, rt = g.rx, rb = g.rx - 18;
      const lvl = clamp(fill, 0, 1), ly = bot - (bot - top - 40) * lvl;
      if (lvl > 0) {
        ctx.save(); ctx.beginPath(); ctx.moveTo(x - rt + 6, top); ctx.lineTo(x - rb + 6, bot); ctx.lineTo(x + rb - 6, bot); ctx.lineTo(x + rt - 6, top); ctx.closePath(); ctx.clip();
        const lg = ctx.createLinearGradient(0, ly, 0, bot); lg.addColorStop(0, shade(M.content, 0.2)); lg.addColorStop(1, shade(M.content, -0.08));
        ctx.fillStyle = lg; ctx.fillRect(x - rt, ly, rt * 2, bot - ly);
        ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.beginPath(); ctx.ellipse(x, ly, rt - 10, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = "rgba(235,245,248,0.75)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - rt, top); ctx.lineTo(x - rb, bot); ctx.quadraticCurveTo(x, bot + 10, x + rb, bot); ctx.lineTo(x + rt, top); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, top, rt, g.ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.beginPath(); ctx.moveTo(x - rt + 18, top + 20); ctx.lineTo(x - rb + 14, bot - 20); ctx.lineTo(x - rb + 30, bot - 20); ctx.lineTo(x - rt + 36, top + 20); ctx.closePath(); ctx.fill();
      // condensation
      if (cook > 0) { const r = prng(77); ctx.fillStyle = `rgba(255,255,255,${0.4 * cook})`; for (let i = 0; i < 22; i++) { const yy = top + 40 + r() * (bot - top - 60), xx = x + (r() - 0.5) * (rt + rb - 30); ctx.beginPath(); ctx.ellipse(xx, yy, 1.6, 2.6, 0, 0, Math.PI * 2); ctx.fill(); } }
      break;
    }
    case "grill": {
      ctx.strokeStyle = "#B9B2A6"; ctx.lineWidth = 4; ctx.lineCap = "round";
      [-1, 1].forEach((s, k) => { const yy = y - 30 + k * 60; ctx.beginPath(); ctx.moveTo(x - 260, yy); ctx.lineTo(x + 240, yy); ctx.stroke(); ctx.fillStyle = "#6B4A2E"; roundRect(ctx, x + 236, yy - 7, 46, 14, 6); ctx.fill(); });
      break;
    }
    default: break;
  }
  ctx.restore();
}
function settleSpot(M, k, n) {
  const g = vesselGeom(M.vessel);
  if (M.vessel === "grill") { const row = k % 2, col = Math.floor(k / 2); return { x: CX - 170 + col * 120 + row * 40, y: g.y - 30 + row * 60, s: 46 }; }
  if (M.vessel === "glass") return { x: CX - 40 + (k % 3) * 40, y: g.y + 80 + Math.floor(k / 3) * 60 + (k % 2) * 30, s: 40 };
  if (M.vessel === "tandoor") return { x: CX - 60 + (k % 4) * 40, y: g.y - 4 + (k % 2) * 6, s: 34 };
  const a = (k / Math.max(1, n)) * Math.PI * 2 + 0.4, rr = (g.rx - 50) * (k % 2 ? 0.55 : 0.85);
  return { x: CX + Math.cos(a) * rr, y: g.y + Math.sin(a) * g.ry * 0.5, s: 38 };
}

// ---------------------------------------------------------------- scenes
function kitchen(ctx, t, M) {
  const { t1, t2, t3 } = M.sc;
  const enter = ease.out(seg(t, 0.5, 1.9));
  const y0 = (1 - enter) * 300;
  const cold = M.vessel === "glass" || M.vessel === "bowl";
  const heatUp = cold ? 0 : seg(t, t1 - 0.6, t1 + 0.6) * (1 - seg(t, t3 - 0.2, t3 + 0.6));
  M.heat = heatUp;
  const cook = ease.inOut(seg(t, t2, t3 - 0.4));
  const fill = seg(t, t1 - 0.2, t1 + 0.9);
  const shakeEnv = M.vessel === "kadhai" ? bell(t, t2 + 0.2, t3 - 0.3) : M.vessel === "pot" ? bell(t, t2, t3) * 0.3 : 0;
  const sx = Math.sin(t * 21) * 5 * shakeEnv;
  counter(ctx);
  ctx.save(); ctx.globalAlpha = enter;
  if (M.vessel === "grill") coals(ctx, CX, COUNTER_Y - 30, heatUp, t);
  else if (!cold && M.vessel !== "tandoor") burner(ctx, CX, vesselGeom(M.vessel).base + 8, heatUp, t);
  // soft contact shadow
  ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(CX, COUNTER_Y + 14, 230, 18, 0, 0, Math.PI * 2); ctx.fill();
  drawVesselBack(ctx, M, t, CX + sx, y0, fill, cook);

  // ingredients: fall, land, settle, toss
  const n = M.ings.length, span = Math.max(2.6, t2 - t1 - 1.2);
  M.ings.forEach((ing, k) => {
    const td = t1 + 0.35 + (k * span) / n, fall = 0.8;
    if (t < td) return;
    const spot = settleSpot(M, k, n), startY = -60 - (k % 3) * 20;
    const p = seg(t, td, td + fall);
    let x = lerp(CX + (k % 2 ? 90 : -90) * (1 - p) + (k - n / 2) * 6, spot.x + sx, ease.out(p));
    let y = lerp(startY, spot.y + y0, p * p);
    let rot = (k % 2 ? 1 : -1) * (1 - p) * 3 + k;
    let a = 1;
    if (p >= 1) {
      const bob = Math.sin(t * 3 + k) * 2;
      y = spot.y + y0 + bob;
      // two tosses for the kadhai
      if (M.vessel === "kadhai") for (const tt of [t2 + 0.9, t2 + 2.7]) { const q = seg(t, tt + k * 0.03, tt + 0.75 + k * 0.03); if (q > 0 && q < 1) { y -= Math.sin(Math.PI * q) * (70 + (k % 3) * 18); rot += q * Math.PI * 2 * (k % 2 ? 1 : -1); } }
      if (M.vessel === "pot" || M.vessel === "cup" || M.vessel === "bowl") a = 1 - seg(t, t2 + 0.4 + k * 0.15, t2 + 1.6 + k * 0.15) * 0.85; // melts into the gravy
      if (M.vessel === "tandoor") a = 1 - seg(t, t2, t2 + 1.2);
    }
    if (a <= 0.02) return;
    ctx.save(); ctx.globalAlpha = enter * a;
    const charred = M.vessel === "grill" ? cook : 0;
    drawIngredient(ctx, charred > 0.05 ? { ...ing, c: mix(ing.c, "#7A3A1C", charred * 0.55) } : ing, x, y, spot.s, rot, k + 1);
    ctx.restore();
    // splash at the moment of landing
    const sp = seg(t, td + fall - 0.02, td + fall + 0.45);
    if (sp > 0 && sp < 1 && M.vessel !== "grill") {
      for (let i = 0; i < 7; i++) {
        const ang = Math.PI + (i / 6) * Math.PI, d = 26 * ease.out(sp) + i;
        ctx.fillStyle = rgba(M.vessel === "glass" ? "#FFFFFF" : M.content, (1 - sp) * 0.9);
        ctx.beginPath(); ctx.arc(spot.x + sx + Math.cos(ang) * d, spot.y + y0 + Math.sin(ang) * d * 0.6 - sp * 14, 3 * (1 - sp) + 1, 0, Math.PI * 2); ctx.fill();
      }
    }
  });

  // naan puffing in the tandoor mouth
  if (M.vessel === "tandoor") {
    const nb = seg(t, t2, t2 + 1.4);
    if (nb > 0) {
      const g = vesselGeom("tandoor");
      ctx.save(); ctx.globalAlpha = nb;
      const puff = 1 + 0.08 * bell(t, t2 + 1.4, t3);
      ctx.translate(CX, g.y + y0 - 6); ctx.scale(puff, puff);
      ctx.fillStyle = mix("#F1E2C4", "#E3B26C", cook);
      ctx.beginPath(); ctx.ellipse(0, 0, 74, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(110,55,20,${0.5 * cook})`; const r = prng(3); for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse((r() - 0.5) * 110, (r() - 0.5) * 18, 6, 3, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }
  // pour stream for drinks
  if (M.vessel === "glass" || M.vessel === "cup" || M.vessel === "bowl") {
    const pour = bell(t, t1 - 0.3, t1 + 1.4);
    if (pour > 0.02) {
      const g = vesselGeom(M.vessel);
      ctx.strokeStyle = rgba(M.vessel === "glass" ? M.content : M.vessel === "cup" ? "#F6F1E6" : M.content, 0.9 * pour);
      ctx.lineWidth = 10 * pour; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(CX + 30, -10); ctx.quadraticCurveTo(CX + 26, g.y * 0.6, CX + 8, g.y + y0 + 30); ctx.stroke();
    }
  }
  drawVesselFront(ctx, M, t, CX + sx, y0, M.vessel === "glass" ? seg(t, t1 - 0.1, t2 - 0.5) : fill, cook);

  // bubbles: simmering gravy / fizzy drink
  if (M.vessel === "pot" || M.vessel === "cup") {
    const g = vesselGeom(M.vessel), amt = seg(t, t2 - 0.2, t2 + 0.8) * (1 - seg(t, t3 - 0.3, t3 + 0.3));
    for (let i = 0; i < 12; i++) { const r = prng(300 + i), per = 0.9 + r() * 0.9, age = ((t + r() * per) % per) / per;
      ctx.strokeStyle = `rgba(255,240,220,${amt * (1 - age) * 0.6})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(CX + (r() - 0.5) * g.rx * 1.4, g.y + y0 + (r() - 0.5) * g.ry * 0.9, 3 + age * 7, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (M.vessel === "glass") {
    const g = vesselGeom("glass"), amt = seg(t, t2 - 0.5, t2 + 0.5);
    for (let i = 0; i < 16; i++) { const r = prng(600 + i), per = 1.6 + r(), age = ((t + r() * per) % per) / per;
      ctx.fillStyle = `rgba(255,255,255,${amt * 0.55 * (1 - age)})`; ctx.beginPath(); ctx.arc(CX + (r() - 0.5) * 120, g.base - 30 - age * 240, 2 + r() * 2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();

  // atmosphere
  const g = vesselGeom(M.vessel);
  const steamAmt = M.cold ? 0.15 * seg(t, t2, t3) : seg(t, t1 + 0.8, t2) * 0.55 + seg(t, t2, t2 + 1.2) * 0.45;
  steam(ctx, t, steamAmt * (1 - seg(t, t3 + 0.6, t3 + 1.6)) * enter, CX, g.y + y0 - 10, g.rx * 1.3);
  if (["kadhai", "grill", "tandoor"].includes(M.vessel)) sparks(ctx, t, bell(t, t2, t3) * 0.9, CX, g.y + y0, g.rx * 1.5);
  if (M.spice > 0 && !M.cold) dust(ctx, t, bell(t, t2 - 0.2, t3) * (0.35 + M.spice * 0.22), CX, g.y + y0 - 10, "#C6402A");
}

function chips(ctx, t, M) {
  const { t1, t2 } = M.sc;
  const n = M.ings.length, span = Math.max(2.6, t2 - t1 - 1.2);
  const out = seg(t, t2 + 0.2, t2 + 0.9);
  if (out >= 1 || t < t1) return;
  ctx.save(); ctx.font = `500 22px ${SANS}`; ctx.textBaseline = "middle";
  const labels = M.ings.map((i) => i[M.lang]);
  const pad = 18, gap = 10, hgt = 40;
  const widths = labels.map((l) => ctx.measureText(l).width + pad * 2);
  // wrap into rows
  const rows = []; let row = [], rw = 0;
  widths.forEach((w, i) => { if (rw + w + (row.length ? gap : 0) > 620 && row.length) { rows.push(row); row = []; rw = 0; } row.push(i); rw += w + (row.length > 1 ? gap : 0); });
  if (row.length) rows.push(row);
  rows.forEach((r, ri) => {
    const total = r.reduce((s, i) => s + widths[i], 0) + gap * (r.length - 1);
    let x = CX - total / 2; const y = 170 + ri * (hgt + 10);
    r.forEach((i) => {
      const land = t1 + 0.35 + (i * span) / n + 0.8;
      const p = ease.outBack(seg(t, land - 0.1, land + 0.35));
      if (p > 0) {
        ctx.globalAlpha = clamp(p, 0, 1) * (1 - out);
        ctx.save(); ctx.translate(x + widths[i] / 2, y); ctx.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
        ctx.fillStyle = "rgba(250,248,244,0.1)"; roundRect(ctx, -widths[i] / 2, -hgt / 2, widths[i], hgt, hgt / 2); ctx.fill();
        ctx.strokeStyle = "rgba(232,195,138,0.45)"; ctx.lineWidth = 1.2; roundRect(ctx, -widths[i] / 2, -hgt / 2, widths[i], hgt, hgt / 2); ctx.stroke();
        ctx.fillStyle = M.ings[i].c; ctx.beginPath(); ctx.arc(-widths[i] / 2 + 14, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#F6EFE3"; ctx.textAlign = "center"; ctx.fillText(labels[i], 6, 1);
        ctx.restore();
      }
      x += widths[i] + gap;
    });
  });
  ctx.restore();
}

function title(ctx, t, M) {
  const { t1 } = M.sc;
  const a = seg(t, 0.15, 1.0) * (1 - seg(t, t1 - 0.5, t1 + 0.2));
  if (a <= 0) return;
  const lift = seg(t, t1 - 0.5, t1 + 0.2) * 40;
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#E8C38A"; ctx.font = `600 ${M.lang === "hi" ? 24 : 19}px ${SANS}`;
  const eb = M.lang === "hi" ? M.text.eyebrowHi : M.text.eyebrow.toUpperCase();
  if (M.lang !== "hi" && "letterSpacing" in ctx) ctx.letterSpacing = "5px";
  ctx.fillText(eb, CX, 250 - lift);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.font = `600 ${M.lang === "hi" ? 52 : 56}px ${SERIF}`; ctx.fillStyle = "#FBF6EC";
  const lines = wrapText(ctx, M.name, 600).slice(0, 3);
  lines.forEach((l, i) => ctx.fillText(l, CX, 330 + i * 66 - lift));
  const ly = 330 + (lines.length - 1) * 66 + 44 - lift, w = 90 * seg(t, 0.5, 1.4);
  ctx.strokeStyle = "rgba(232,195,138,0.8)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(CX - w, ly); ctx.lineTo(CX + w, ly); ctx.stroke();
  ctx.fillStyle = "#E8C38A"; ctx.beginPath(); ctx.arc(CX, ly, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function reveal(ctx, tl, M, enterA) {
  const dur = M.sc.t4 - M.sc.t3;
  const p = clamp(tl / dur, 0, 1);
  // warm spotlight backdrop
  ctx.save(); ctx.globalAlpha = enterA;
  const bg = ctx.createRadialGradient(CX, 400, 40, CX, 420, 620);
  bg.addColorStop(0, "#3A2A1E"); bg.addColorStop(0.5, "#1D1814"); bg.addColorStop(1, "#0D0B0A");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // linen texture lines
  ctx.globalAlpha = enterA * 0.05; ctx.strokeStyle = "#F3E7D3";
  for (let y = 0; y < H; y += 7) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + 3); ctx.stroke(); }
  ctx.globalAlpha = enterA;
  const ent = ease.outBack(seg(tl, 0.15, 1.15)), sc = 0.82 + 0.18 * ent, R = 252;
  const py = 395;
  ctx.save(); ctx.translate(CX, py); ctx.scale(sc, sc);
  // shadow
  const sh = ctx.createRadialGradient(0, 30, R * 0.6, 0, 30, R * 1.25); sh.addColorStop(0, "rgba(0,0,0,0.55)"); sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 30, R * 1.25, 0, Math.PI * 2); ctx.fill();
  // plate
  const pl = ctx.createRadialGradient(-60, -80, 20, 0, 0, R);
  pl.addColorStop(0, "#FFFFFF"); pl.addColorStop(0.85, "#ECE6DB"); pl.addColorStop(1, "#CFC6B6");
  ctx.fillStyle = pl; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(15,107,92,0.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R - 14, 0, Math.PI * 2); ctx.stroke();
  const IR = 212;
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, IR, 0, Math.PI * 2); ctx.clip();
  if (M.photo && M.photo.complete && M.photo.naturalWidth) {
    const kb = M.reduced ? 1.06 : 1.06 + 0.14 * ease.inOut(p);
    const iw = M.photo.naturalWidth, ih = M.photo.naturalHeight, cover = Math.max((IR * 2) / iw, (IR * 2) / ih) * kb;
    const panX = M.reduced ? 0 : lerp(-14, 14, ease.inOut(p)), panY = M.reduced ? 0 : lerp(8, -8, ease.inOut(p));
    ctx.drawImage(M.photo, -iw * cover / 2 + panX, -ih * cover / 2 + panY, iw * cover, ih * cover);
    const gl = ctx.createRadialGradient(-80, -90, 10, 0, 0, IR); gl.addColorStop(0, "rgba(255,240,210,0.16)"); gl.addColorStop(0.7, "rgba(0,0,0,0)"); gl.addColorStop(1, "rgba(0,0,0,0.25)");
    ctx.fillStyle = gl; ctx.fillRect(-IR, -IR, IR * 2, IR * 2);
  } else {
    // stylised plated dish when there is no photo
    ctx.fillStyle = "#F7F3EC"; ctx.fillRect(-IR, -IR, IR * 2, IR * 2);
    const cg = ctx.createRadialGradient(-30, -30, 10, 0, 0, 150); cg.addColorStop(0, shade(M.content, 0.25)); cg.addColorStop(1, M.content);
    ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(0, 6, 150, 132, 0, 0, Math.PI * 2); ctx.fill();
    M.ings.slice(0, 5).forEach((ing, k) => { const a = k * 1.3 + 0.5; drawIngredient(ctx, ing, Math.cos(a) * 70, Math.sin(a) * 56, 30, a, k + 3); });
    ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.beginPath(); ctx.ellipse(-50, -50, 60, 26, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  // garnish settling on the rim
  if (!M.reduced) {
    const leaf = M.ings.find((i) => i.shape === "leaf") || (M.vessel === "bowl" ? { shape: "nut", c: "#94B85A" } : M.vessel === "glass" ? { shape: "leaf", c: "#3A9A6C" } : null);
    if (leaf) for (let i = 0; i < 4; i++) { const q = ease.out(seg(tl, 0.9 + i * 0.25, 2.1 + i * 0.25)); if (q <= 0) continue; const a = -2.4 + i * 0.5; const x = CX + Math.cos(a) * 238 * sc, y = py + Math.sin(a) * 238 * sc; ctx.globalAlpha = enterA * q; drawIngredient(ctx, leaf, x, lerp(y - 120, y, q), 20, a + q, 40 + i); }
    ctx.globalAlpha = enterA;
    for (let i = 0; i < 8; i++) { const ph = i * 0.37, tw = bell((tl + ph) % 1.6, 0, 1.6); const a = i * 0.785 + 0.3, rr = 272 + (i % 2) * 26; if (tl < 0.8) continue; star(ctx, CX + Math.cos(a) * rr, py + Math.sin(a) * rr, 9 + (i % 3) * 4, tw * seg(tl, 0.8, 1.4)); }
  }
  // name + price
  const ta = seg(tl, 0.6, 1.4);
  ctx.globalAlpha = enterA * ta; ctx.textAlign = "center";
  ctx.font = `600 ${M.lang === "hi" ? 44 : 46}px ${SERIF}`; ctx.fillStyle = "#FBF6EC";
  const lines = wrapText(ctx, M.name, 620).slice(0, 2);
  lines.forEach((l, i) => ctx.fillText(l, CX, 718 + i * 54 + (1 - ta) * 12));
  const by = 718 + (lines.length - 1) * 54 + 54;
  ctx.font = `600 26px ${SANS}`; ctx.fillStyle = "#E8C38A";
  const priceW = ctx.measureText(M.price).width;
  ctx.fillText(M.price, CX + 16, by);
  ctx.strokeStyle = M.veg ? "#2E9E5B" : "#C2410C"; ctx.lineWidth = 2.5; roundRect(ctx, CX - priceW / 2 - 18, by - 19, 20, 20, 3); ctx.stroke();
  ctx.fillStyle = M.veg ? "#2E9E5B" : "#C2410C"; ctx.beginPath(); ctx.arc(CX - priceW / 2 - 8, by - 9, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function render(ctx, t, M) {
  const { t3 } = M.sc;
  const into = seg(t, t3 - 0.1, t3 + 1.0);
  ctx.save();
  if (into < 1) {
    backdrop(ctx, t, M.heat || 0);
    kitchen(ctx, t, M);
    chips(ctx, t, M);
    title(ctx, t, M);
  }
  if (t >= t3 - 0.1) reveal(ctx, t - t3, M, ease.inOut(into));
  // steam bloom bridging cooking → reveal
  const bloom = bell(t, t3 - 0.7, t3 + 0.9);
  if (bloom > 0) { const g = ctx.createRadialGradient(CX, 420, 30, CX, 420, 640); g.addColorStop(0, `rgba(255,246,232,${0.7 * bloom})`); g.addColorStop(1, `rgba(255,246,232,${0.15 * bloom})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  vignette(ctx);
  if (!M.reduced) grainFx(ctx, t);
  ctx.restore();
}
