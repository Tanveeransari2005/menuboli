// Plain-language privacy notice (EN / HI).
import DASH from "../i18n/strings-dashboard.js";
import { addStrings, t, onLang } from "../i18n/index.js";
addStrings(DASH);
import { h, clear, langSwitch, isNative } from "../ui.js";
import { BASE, getConfig } from "../config.js";

export function renderPrivacy(root) {
  const page = h("div", { class: "doc" });
  root.append(page);
  function draw() {
    document.title = t("pv.title") + " · MenuBoli";
    const mail = getConfig().supportEmail;
    const sec = (k) => h("section", null, h("h2", null, t(`pv.${k}`)), h("p", null, t(`pv.${k}Body`)));
    clear(page).append(h("header", { class: "wrap lhead" },
      h("a", { class: "brand", href: BASE + (isNative() ? "dashboard" : ""), "data-link": "" }, h("span", { class: "brandmark", "aria-hidden": "true" }, "M"), h("span", { class: "brand-t" }, "MenuBoli")), langSwitch()),
      h("main", { class: "wrap doc-body" }, h("h1", { class: "serif" }, t("pv.title")), h("p", { class: "muted" }, t("pv.updated")),
        sec("guests"), sec("owners"), sec("photos"), sec("whatsapp"), sec("voice"), sec("storage"), sec("delete"),
        mail ? h("section", null, h("h2", null, t("pv.contact")), h("p", null, h("a", { href: "mailto:" + mail }, mail))) : null));
  }
  draw();
  const off = onLang(draw);
  return off;
}
