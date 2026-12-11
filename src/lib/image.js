// Photo preparation on the phone before upload: fixes rotation, resizes, converts to WebP
// (JPEG where WebP encoding isn't available) and makes a small thumbnail for the menu list.
const loadImage = (file) => new Promise((res, rej) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); res(img); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
  img.src = url;
});
async function decode(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch {}
  }
  return loadImage(file);
}
function toBlob(canvas, type, q) { return new Promise((r) => canvas.toBlob((b) => r(b), type, q)); }
async function encode(canvas, q) {
  let b = await toBlob(canvas, "image/webp", q);
  if (!b || b.type !== "image/webp") b = await toBlob(canvas, "image/jpeg", q);
  return b;
}
function draw(src, w, h, cropSquare) {
  const sw = src.width, sh = src.height;
  const c = document.createElement("canvas");
  let sx = 0, sy = 0, cw = sw, ch = sh;
  if (cropSquare) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; cw = ch = s; }
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, sx, sy, cw, ch, 0, 0, w, h);
  return c;
}
const fit = (w, h, max) => { const s = Math.min(1, max / Math.max(w, h)); return [Math.round(w * s), Math.round(h * s)]; };

export const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";
export const MAX_INPUT = 25 * 1024 * 1024;

// returns { full: Blob, thumb: Blob, ext, width, height }
export async function preparePhoto(file, { max = 1280, thumb = 420, square = false } = {}) {
  if (!file || !/^image\//.test(file.type || "image/")) throw Object.assign(new Error("type"), { key: "err.fileType" });
  if (file.size > MAX_INPUT) throw Object.assign(new Error("size"), { key: "err.tooBig" });
  let src;
  try { src = await decode(file); } catch { throw Object.assign(new Error("decode"), { key: "err.photoRead" }); }
  const [w, h] = square ? [Math.min(max, Math.min(src.width, src.height)), Math.min(max, Math.min(src.width, src.height))] : fit(src.width, src.height, max);
  const full = await encode(draw(src, w, h, square), 0.82);
  let small = null;
  if (thumb) { const [tw, th] = square ? [thumb, thumb] : fit(src.width, src.height, thumb); small = await encode(draw(src, tw, th, square), 0.76); }
  if (src.close) try { src.close(); } catch {}
  if (!full) throw Object.assign(new Error("encode"), { key: "err.photoRead" });
  const ext = full.type === "image/webp" ? "webp" : "jpg";
  return { full, thumb: small, ext, width: w, height: h };
}
