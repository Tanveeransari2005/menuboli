// Save / share a generated file. Website: a normal download. Android app: write to the app cache
// and open the share sheet (Save to Files, WhatsApp, print shop…). No storage permission needed.
import { isNative } from "../ui.js";

const toBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob); });

export async function saveBlob(blob, filename, title) {
  window.__lastDownload = { name: filename, size: blob.size, type: blob.type };
  if (isNative()) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const w = await Filesystem.writeFile({ path: filename, data: await toBase64(blob), directory: Directory.Cache });
    await Share.share({ title: title || filename, files: [w.uri] }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function canvasBlob(c, type = "image/png") { return new Promise((r) => c.toBlob(r, type)); }
export async function shareLink(url, title) {
  if (isNative()) { const { Share } = await import("@capacitor/share"); return Share.share({ title, url }).catch(() => {}); }
  if (navigator.share) return navigator.share({ title, url }).catch(() => {});
  return copyText(url);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch {}
  ta.remove(); return ok;
}
