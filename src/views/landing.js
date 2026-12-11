// Public home page for restaurant owners. No sample restaurants, no demo data.
import DASH from "../i18n/strings-dashboard.js";
import { addStrings, t } from "../i18n/index.js";
addStrings(DASH);
import { h, icon, langSwitch } from "../ui.js";
import { BASE } from "../config.js";

export function renderLanding(root) {
  document.title = "MenuBoli · " + t("l.titleShort");
  const feat = (ico, k) => h("li", { class: "feat card" }, h("span", { class: "feat-ico" }, icon(ico, 22)), h("h3", null, t(`l.f.${k}`)), h("p", { class: "muted" }, t(`l.f.${k}Body`)));
  const step = (n, k) => h("li", { class: "step" }, h("span", { class: "step-n" }, String(n)), h("div", null, h("h3", null, t(`l.s.${k}`)), h("p", { class: "muted" }, t(`l.s.${k}Body`))));
  const cta = (cls = "") => h("a", { class: "btn primary " + cls, href: BASE + "dashboard", "data-link": "" }, t("l.cta"), icon("arrowRight", 18));
  // a decorative phone made of shapes only (no fake restaurant)
  const phone = h("div", { class: "phone-mock", "aria-hidden": "true" },
    h("div", { class: "pm-screen" }, h("div", { class: "pm-hero" }, h("i", { class: "pm-logo" }), h("i", { class: "pm-l1" }), h("i", { class: "pm-l2" })),
      ...[0, 1, 2].map((i) => h("div", { class: "pm-card", style: { "--i": i } }, h("i", { class: "pm-ph" }), h("div", null, h("i", { class: "pm-t" }), h("i", { class: "pm-s" }), h("i", { class: "pm-btn" })))),
      h("div", { class: "pm-bar" }, h("i"), icon("whatsapp", 16))),
    h("div", { class: "pm-qr" }, icon("qr", 30)));
  root.append(h("div", { class: "landing" },
    h("header", { class: "wrap lhead" }, h("a", { class: "brand", href: BASE, "data-link": "" }, h("span", { class: "brandmark", "aria-hidden": "true" }, "M"), h("span", { class: "brand-t" }, "MenuBoli")),
      h("div", { class: "row" }, langSwitch(), h("a", { class: "btn ghost small", href: BASE + "dashboard", "data-link": "" }, t("l.signin")))),
    h("main", null,
      h("section", { class: "wrap lhero" },
        h("div", { class: "lhero-t" },
          h("p", { class: "eyebrow" }, t("l.eyebrow")),
          h("h1", { class: "serif" }, t("l.title")),
          h("p", { class: "lead" }, t("l.lead")),
          h("div", { class: "row wrap-row" }, cta("big"), h("a", { class: "btn ghost big", href: "#how" }, t("l.how"))),
          h("p", { class: "fine" }, t("l.free"))),
        phone),
      h("section", { class: "wrap lsec" }, h("h2", { class: "serif center" }, t("l.featTitle")),
        h("ul", { class: "feats" }, feat("qr", "qr"), feat("whatsapp", "wa"), feat("story", "story"), feat("globe", "lang"), feat("photo", "photo"), feat("shield", "safe"))),
      h("section", { class: "wrap lsec", id: "how" }, h("h2", { class: "serif center" }, t("l.howTitle")),
        h("ol", { class: "steps" }, step(1, "one"), step(2, "two"), step(3, "three"))),
      h("section", { class: "wrap lsec lcta card" }, h("h2", { class: "serif" }, t("l.ctaTitle")), h("p", { class: "muted" }, t("l.ctaBody")), cta("big"))),
    h("footer", { class: "wrap lfoot" }, h("p", null, "© MenuBoli"), h("p", null, h("a", { href: BASE + "privacy", "data-link": "" }, t("privacy"))))));
}
