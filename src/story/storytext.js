// Writes a short four-part story (EN + HI) from the dish's own data. Templates only — no AI service.
// Hindi templates are written so the verb never has to agree with the dish name's gender.
import { hashStr } from "../lib/util.js";

const VESSEL = {
  en: { kadhai: "kadhai", pot: "handi", grill: "grill", tandoor: "tandoor", cup: "pan", glass: "glass", bowl: "bowl" },
  hi: { kadhai: "कड़ाही", pot: "हांडी", grill: "ग्रिल", tandoor: "तंदूर", cup: "पतीले", glass: "गिलास", bowl: "कटोरी" },
};
const T = {
  en: {
    intro: [
      "Every plate of {name} starts the same way here — fresh, the moment you order.",
      "{name} is made in our kitchen one order at a time, never in advance.",
      "This is how our kitchen brings {name} to your table.",
    ],
    ings: [
      "In go {list}, chosen fresh that morning.",
      "First, {list} go into the {vessel}.",
      "It begins with {list} — simple things, done well.",
    ],
    cook: {
      kadhai: "The kadhai gets properly hot, and everything is tossed until the aroma rises.",
      pot: "Then it simmers slowly in the handi, so every flavour has time to settle in.",
      grill: "Over glowing coals it chars gently — smoky outside, juicy inside.",
      tandoor: "Into the hot tandoor it goes, puffing up golden within minutes.",
      cup: "It comes to a boil, rests, and boils again until the colour runs deep.",
      glass: "It is churned until smooth and poured over ice, cool and refreshing.",
      bowl: "It is finished slowly and with care — a little sweetness, a little patience.",
    },
    spice: ["Gentle on spice, generous on flavour.", "Just a hint of spice.", "A medium kick of spice keeps it lively.", "Bold and fiery — for those who love the heat."],
    reveal: ["{desc}. And here it is — {name}, ready for your table.", "And here it is — {name}, ready for your table."],
    and: " and ", veg: "Pure vegetarian.",
  },
  hi: {
    intro: [
      "हर प्लेट {name} की शुरुआत यहीं से होती है — ऑर्डर मिलते ही, बिल्कुल ताज़ा।",
      "{name} की कहानी हमारी रसोई से शुरू होती है — हर ऑर्डर पर ताज़ा।",
      "आइए देखें, हमारी रसोई में {name} की तैयारी कैसे होती है।",
    ],
    ings: [
      "पहले {vessel} में डालते हैं {list} — सब ताज़ा और चुना हुआ।",
      "शुरुआत होती है {list} से — सादी चीज़ें, पूरे ध्यान से।",
      "सामग्री: {list} — हर चीज़ उसी सुबह की ताज़ा।",
    ],
    cook: {
      kadhai: "कड़ाही अच्छी तरह गरम होती है, और सब कुछ तब तक भूना जाता है जब तक ख़ुशबू न उठने लगे।",
      pot: "फिर हांडी में धीमी आँच पर पकने दिया जाता है, ताकि हर स्वाद अच्छी तरह घुल जाए।",
      grill: "दहकते कोयलों की आँच पर हल्की सिकाई — बाहर धुएँ की महक, अंदर पूरा रस।",
      tandoor: "फिर गरम तंदूर में — कुछ ही मिनटों में फूलकर सुनहरा रंग आ जाता है।",
      cup: "एक उबाल, फिर थोड़ा ठहराव, फिर दोबारा उबाल — जब तक रंग गहरा न हो जाए।",
      glass: "अच्छी तरह मथकर बर्फ़ पर डाला जाता है — हर घूँट में ठंडक और ताज़गी।",
      bowl: "आख़िर में बड़े प्यार और धीरज से तैयारी — थोड़ी मिठास, थोड़ा सब्र।",
    },
    spice: ["मसाला हल्का, स्वाद भरपूर।", "बस हल्का-सा तीखापन।", "मध्यम तीखापन, जो स्वाद को जगाए रखता है।", "तेज़ और तीखा — मिर्च के शौक़ीनों के लिए।"],
    reveal: ["{desc}। और अब — {name}, आपकी टेबल के लिए तैयार।", "और अब — {name}, आपकी टेबल के लिए तैयार।"],
    and: " और ", veg: "पूरी तरह शाकाहारी।",
  },
};
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
function joinList(items, l) {
  if (items.length <= 1) return items.join("");
  return items.slice(0, -1).join(", ") + T[l].and + items[items.length - 1];
}
function cleanDesc(s, l) { return String(s || "").trim().replace(/[.।!\s]+$/, "").replace(/^\w/, (c) => (l === "en" ? c.toUpperCase() : c)); }

// Owner-written story: split into sentences and spread over the four scenes.
export function splitOverride(text) {
  const parts = String(text).replace(/\s+/g, " ").trim().split(/(?<=[.!?।])\s+/).filter(Boolean);
  if (!parts.length) return null;
  const out = [[], [], [], []];
  parts.forEach((p, i) => out[Math.min(3, Math.floor((i * 4) / parts.length))].push(p));
  for (let i = 0; i < 4; i++) if (!out[i].length) out[i] = [""];
  return out.map((x) => x.join(" ").trim());
}

export function buildStory(d, l, vessel, ings) {
  const name = (l === "hi" && d.name_hi) || d.name_en || d.name_hi || "";
  const override = l === "hi" ? d.story_hi : d.story_en;
  if (override && override.trim()) { const s = splitOverride(override); if (s) return s; }
  const L = T[l], seed = hashStr(d.id || name);
  const pickv = (arr, n) => arr[(seed >>> n) % arr.length];
  const list = joinList(ings.slice(0, 4).map((i) => i[l]), l);
  const intro = fill(pickv(L.intro, 1), { name });
  const ingS = fill(pickv(L.ings, 3), { list, vessel: VESSEL[l][vessel] });
  const cook = L.cook[vessel] + " " + L.spice[Math.max(0, Math.min(3, d.spice || 0))];
  const desc = cleanDesc(l === "hi" ? d.desc_hi : d.desc_en, l);
  let reveal = desc && desc.length <= 140 ? fill(L.reveal[0], { desc, name }) : fill(L.reveal[1], { name });
  if (d.is_veg && !["glass", "cup", "bowl", "tandoor"].includes(vessel)) reveal = L.veg + " " + reveal;
  return [intro, ingS, cook, reveal];
}
