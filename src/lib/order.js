// Builds the WhatsApp order message and link. The number ALWAYS comes from the restaurant's own profile.
import { formatPrice } from "./util.js";
import { tl } from "../i18n/index.js";

export function buildOrderMessage({ restaurant, lines, table, note, lang = "en" }) {
  const L = (k, v) => tl(k, lang, v);
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const out = [];
  out.push(`*${L("msg.title")} — ${restaurant.name}*`);
  if (table) out.push(`${L("msg.table")}: *${table}*`);
  out.push("");
  for (const l of lines) {
    const name = lang === "hi" && l.name_hi && l.name_hi !== l.name_en ? `${l.name_hi} (${l.name_en})` : l.name_en;
    out.push(`${l.qty} × ${name} — ${formatPrice(l.price * l.qty)}`);
  }
  out.push("────────────");
  out.push(`*${L("msg.total")}: ${formatPrice(total)}*`);
  if (note && note.trim()) { out.push(""); out.push(`${L("msg.note")}: ${note.trim()}`); }
  out.push("");
  out.push(`_${L("msg.foot")}_`);
  return { text: out.join("\n"), total };
}
export function whatsappLink(number, text) {
  const n = String(number || "").replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(n)) throw new Error("restaurant WhatsApp number missing");
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}
