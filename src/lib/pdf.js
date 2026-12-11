// A very small PDF writer: each page is one full-bleed JPEG (drawn on a canvas first, so Hindi text,
// fonts and QR codes look exactly as on screen). A4 portrait, 595.28 × 841.89 pt.
export const A4 = { w: 595.28, h: 841.89 };

function bytesOfDataUrl(u) {
  const b = atob(u.slice(u.indexOf(",") + 1));
  const a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}
export function pdfFromCanvases(canvases, { title = "MenuBoli", quality = 0.92 } = {}) {
  const enc = new TextEncoder();
  const parts = []; let len = 0; const offsets = [];
  const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); for (const b of [].concat(body)) push(b); push("\nendobj\n"); };
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const n = canvases.length;
  // object numbers: 1 catalog, 2 pages, 3 info, then per page: page, content, image
  const pageIds = canvases.map((_, i) => 4 + i * 3);
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Count ${n} /Kids [${pageIds.map((id) => id + " 0 R").join(" ")}] >>`);
  const esc = (s) => String(s).replace(/[\\()]/g, (c) => "\\" + c).replace(/[^\x20-\x7e]/g, "");
  obj(3, `<< /Title (${esc(title)}) /Producer (MenuBoli 2.0.0) >>`);
  canvases.forEach((c, i) => {
    const pid = pageIds[i], cid = pid + 1, iid = pid + 2;
    const jpg = bytesOfDataUrl(c.toDataURL("image/jpeg", quality));
    obj(pid, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /Im${i} ${iid} 0 R >> >> /Contents ${cid} 0 R >>`);
    const stream = `q ${A4.w} 0 0 ${A4.h} 0 0 cm /Im${i} Do Q`;
    obj(cid, [`<< /Length ${stream.length} >>\nstream\n`, stream, "\nendstream"]);
    obj(iid, [`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, "\nendstream"]);
  });
  const total = 4 + n * 3;
  const xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  push(x);
  push(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
