// Ingredient knowledge used by the automatic dish story: keywords → shape, colour and names (EN/HI).
// Keywords cover English, Hindi (Devanagari) and common romanised spellings.
export const ING = [
  { k: "paneer", en: "paneer", hi: "पनीर", shape: "cube", c: "#F6F0E1", kw: ["paneer", "पनीर", "cottage cheese", "tofu"] },
  { k: "chicken", en: "chicken", hi: "चिकन", shape: "chunk", c: "#E7B088", kw: ["chicken", "murgh", "murg", "चिकन", "मुर्ग", "tangdi"] },
  { k: "mutton", en: "mutton", hi: "मटन", shape: "chunk", c: "#A95A44", kw: ["mutton", "lamb", "gosht", "keema", "मटन", "गोश्त", "कीमा", "goat"] },
  { k: "fish", en: "fish", hi: "मछली", shape: "chunk", c: "#F1C9A3", kw: ["fish", "machli", "machhi", "मछली", "pomfret", "surmai", "basa"] },
  { k: "prawn", en: "prawns", hi: "झींगे", shape: "prawn", c: "#F39A74", kw: ["prawn", "shrimp", "jhinga", "झींगा", "झींगे"] },
  { k: "egg", en: "eggs", hi: "अंडे", shape: "egg", c: "#FFFFFF", kw: ["egg", "anda", "अंडा", "अंडे", "omelette", "bhurji"] },
  { k: "tomato", en: "tomatoes", hi: "टमाटर", shape: "tomato", c: "#D9452F", kw: ["tomato", "tamatar", "टमाटर", "makhani", "मखनी"] },
  { k: "onion", en: "onions", hi: "प्याज़", shape: "onion", c: "#C98BB4", kw: ["onion", "pyaz", "pyaaz", "प्याज", "प्याज़", "do pyaza"] },
  { k: "garlic", en: "garlic", hi: "लहसुन", shape: "clove", c: "#F4EEDD", kw: ["garlic", "lehsun", "lahsun", "लहसुन"] },
  { k: "ginger", en: "ginger", hi: "अदरक", shape: "root", c: "#D8B47A", kw: ["ginger", "adrak", "अदरक"] },
  { k: "chilli", en: "green chillies", hi: "हरी मिर्च", shape: "chili", c: "#3E8E3A", kw: ["chilli", "chili", "mirch", "मिर्च", "jalapeno", "schezwan", "peri peri"] },
  { k: "capsicum", en: "capsicum", hi: "शिमला मिर्च", shape: "ring", c: "#4E9A3E", kw: ["capsicum", "bell pepper", "shimla", "शिमला मिर्च"] },
  { k: "coriander", en: "fresh coriander", hi: "हरा धनिया", shape: "leaf", c: "#4E9C58", kw: ["coriander", "dhania", "dhaniya", "cilantro", "धनिया", "hara"] },
  { k: "mint", en: "mint", hi: "पुदीना", shape: "leaf", c: "#3A9A6C", kw: ["mint", "pudina", "पुदीना", "mojito"] },
  { k: "spinach", en: "spinach", hi: "पालक", shape: "leaf", c: "#2E7A48", kw: ["spinach", "palak", "saag", "sarson", "पालक", "साग", "सरसों"] },
  { k: "methi", en: "fenugreek", hi: "मेथी", shape: "leaf", c: "#5C8F3A", kw: ["methi", "fenugreek", "मेथी", "kasuri"] },
  { k: "potato", en: "potatoes", hi: "आलू", shape: "ball", c: "#E3BF78", kw: ["potato", "aloo", "alu", "आलू", "fries", "dum aloo"] },
  { k: "peas", en: "green peas", hi: "मटर", shape: "peas", c: "#7CB342", kw: ["peas", "matar", "mutter", "मटर"] },
  { k: "cauliflower", en: "cauliflower", hi: "गोभी", shape: "floret", c: "#F1E9D2", kw: ["cauliflower", "gobi", "gobhi", "गोभी", "manchurian"] },
  { k: "mushroom", en: "mushrooms", hi: "मशरूम", shape: "mushroom", c: "#D9C2A0", kw: ["mushroom", "मशरूम"] },
  { k: "corn", en: "sweet corn", hi: "मक्का", shape: "grain", c: "#F2C94C", kw: ["corn", "makai", "makki", "मक्का", "मक्की"] },
  { k: "rice", en: "basmati rice", hi: "बासमती चावल", shape: "grain", c: "#FAF6EA", kw: ["rice", "chawal", "biryani", "biriyani", "pulao", "pulav", "jeera rice", "चावल", "बिरयानी", "पुलाव", "khichdi", "खिचड़ी"] },
  { k: "lentil", en: "lentils", hi: "दाल", shape: "grain", c: "#D9A23A", kw: ["dal", "daal", "lentil", "दाल", "sambar", "सांभर"] },
  { k: "beans", en: "kidney beans", hi: "राजमा", shape: "bean", c: "#8E2F2A", kw: ["rajma", "राजमा", "kidney bean"] },
  { k: "chickpea", en: "chickpeas", hi: "छोले", shape: "ball", c: "#D7A86E", kw: ["chole", "chhole", "chana", "chickpea", "छोले", "चना", "hummus"] },
  { k: "butter", en: "butter", hi: "मक्खन", shape: "butter", c: "#F7DC86", kw: ["butter", "makhan", "makkhan", "मक्खन", "बटर"] },
  { k: "cream", en: "fresh cream", hi: "मलाई", shape: "drop", c: "#FFF7E6", kw: ["cream", "malai", "मलाई", "creamy", "korma"] },
  { k: "milk", en: "milk", hi: "दूध", shape: "drop", c: "#FFFFFF", kw: ["milk", "doodh", "दूध", "shake", "kheer", "खीर", "rabri", "रबड़ी", "latte", "cappuccino"] },
  { k: "curd", en: "curd", hi: "दही", shape: "drop", c: "#FBF7EE", kw: ["curd", "dahi", "yogurt", "yoghurt", "दही", "raita", "रायता", "lassi", "लस्सी", "chaas", "छाछ"] },
  { k: "ghee", en: "ghee", hi: "घी", shape: "drop", c: "#F0C24B", kw: ["ghee", "घी"] },
  { k: "cheese", en: "cheese", hi: "चीज़", shape: "cube", c: "#F5C242", kw: ["cheese", "चीज़", "चीज", "pizza", "mozzarella"] },
  { k: "saffron", en: "saffron", hi: "केसर", shape: "strand", c: "#E65C1E", kw: ["saffron", "kesar", "केसर", "zafrani"] },
  { k: "cardamom", en: "cardamom", hi: "इलायची", shape: "pod", c: "#8DB255", kw: ["cardamom", "elaichi", "ilaichi", "इलायची"] },
  { k: "cashew", en: "cashews", hi: "काजू", shape: "cashew", c: "#EBCB98", kw: ["cashew", "kaju", "काजू"] },
  { k: "almond", en: "almonds", hi: "बादाम", shape: "nut", c: "#B67A48", kw: ["almond", "badam", "बादाम"] },
  { k: "pistachio", en: "pistachios", hi: "पिस्ता", shape: "nut", c: "#94B85A", kw: ["pistachio", "pista", "पिस्ता"] },
  { k: "lemon", en: "lemon", hi: "नींबू", shape: "citrus", c: "#F2D649", kw: ["lemon", "lime", "nimbu", "नींबू", "shikanji", "शिकंजी"] },
  { k: "mango", en: "ripe mango", hi: "आम", shape: "chunk", c: "#F6A531", kw: ["mango", "aam", "आम", "aamras"] },
  { k: "coconut", en: "coconut", hi: "नारियल", shape: "chunk", c: "#FAF7EF", kw: ["coconut", "nariyal", "नारियल"] },
  { k: "sugar", en: "sugar", hi: "चीनी", shape: "sugar", c: "#FFFFFF", kw: ["sugar", "cheeni", "चीनी", "sweet", "मीठा", "syrup", "chashni", "चाशनी"] },
  { k: "jaggery", en: "jaggery", hi: "गुड़", shape: "cube", c: "#A4652C", kw: ["jaggery", "gur", "gud", "गुड़"] },
  { k: "honey", en: "honey", hi: "शहद", shape: "drop", c: "#E3A21A", kw: ["honey", "shahad", "शहद"] },
  { k: "chocolate", en: "dark chocolate", hi: "चॉकलेट", shape: "cube", c: "#5A3220", kw: ["chocolate", "choco", "cocoa", "चॉकलेट", "brownie"] },
  { k: "tea", en: "tea leaves", hi: "चायपत्ती", shape: "grain", c: "#3D2A1E", kw: ["chai", "tea", "चाय"] },
  { k: "coffee", en: "coffee", hi: "कॉफ़ी", shape: "bean", c: "#4A2E1F", kw: ["coffee", "कॉफ़ी", "कॉफी", "espresso", "latte", "cappuccino", "mocha"] },
  { k: "ice", en: "ice", hi: "बर्फ़", shape: "ice", c: "#DDF1F7", kw: ["ice", "iced", "cold", "chilled", "बर्फ", "ठंडा", "ठंडी", "frappe", "mojito", "soda", "cooler"] },
  { k: "flour", en: "flour", hi: "आटा", shape: "dough", c: "#F3E6CC", kw: ["naan", "roti", "paratha", "kulcha", "atta", "maida", "flour", "नान", "रोटी", "पराठा", "कुलचा", "आटा", "मैदा", "puri", "poori", "पूरी", "bhatura", "भटूरा", "dosa", "डोसा", "momo", "मोमो"] },
  { k: "spices", en: "whole spices", hi: "साबुत मसाले", shape: "powder", c: "#A6461E", kw: ["masala", "मसाला", "spice", "spicy", "tikka", "टिक्का", "tandoori", "तंदूरी", "garam", "kadai", "kadhai", "कड़ाही", "curry", "करी"] },
  { k: "turmeric", en: "turmeric", hi: "हल्दी", shape: "powder", c: "#E8A317", kw: ["turmeric", "haldi", "हल्दी", "tadka", "तड़का"] },
  { k: "cumin", en: "cumin", hi: "जीरा", shape: "seeds", c: "#8A6A3C", kw: ["cumin", "jeera", "zeera", "जीरा"] },
];
export const BY_KEY = Object.fromEntries(ING.map((i) => [i.k, i]));

export function detectVessel(d, catName) {
  const s = `${d.name_en || ""} ${d.name_hi || ""} ${d.desc_en || ""} ${catName || ""}`.toLowerCase();
  const has = (...w) => w.some((x) => s.includes(x));
  if (has("chai", "tea", "चाय", "coffee", "कॉफ़ी", "कॉफी", "kadha", "espresso", "cappuccino", "latte", "hot chocolate") && !has("iced", "cold coffee", "cold brew", "frappe")) return "cup";
  if (has("lassi", "लस्सी", "shake", "juice", "जूस", "mojito", "soda", "cooler", "smoothie", "chaas", "छाछ", "shikanji", "शिकंजी", "iced", "cold coffee", "frappe", "mocktail", "lemonade", "nimbu pani", "drink", "beverage", "पेय", "sharbat", "शरबत")) return "glass";
  if (has("dessert", "sweet", "मिठाई", "mithai", "gulab", "गुलाब", "kheer", "खीर", "halwa", "हलवा", "kulfi", "कुल्फ़ी", "ice cream", "आइसक्रीम", "rasmalai", "रसमलाई", "jalebi", "जलेबी", "rabri", "रबड़ी", "phirni", "brownie", "cake", "pudding", "payasam", "kesari")) return "bowl";
  if (has("naan", "नान", "roti", "रोटी", "kulcha", "कुलचा", "paratha", "पराठा", "bread", "ब्रेड", "tandoori roti", "lachha", "रोटियाँ")) return "tandoor";
  if (has("tikka", "टिक्का", "kebab", "kabab", "कबाब", "seekh", "सीख", "tandoori", "तंदूरी", "grill", "bbq", "barbecue", "tangdi", "malai tikka", "shashlik", "skewer")) return "grill";
  if (has("biryani", "बिरयानी", "dal", "दाल", "curry", "करी", "korma", "कोरमा", "makhani", "मखनी", "handi", "हांडी", "rajma", "राजमा", "chole", "छोले", "gravy", "rogan", "nihari", "sambar", "kadhi", "कढ़ी", "saag", "साग", "pulao", "पुलाव", "khichdi", "stew", "soup", "सूप", "rasam")) return "pot";
  return "kadhai";
}
const DEFAULTS = {
  kadhai: ["onion", "tomato", "garlic", "ginger", "spices", "coriander"],
  pot: ["onion", "tomato", "ginger", "spices", "ghee", "coriander"],
  grill: ["curd", "spices", "lemon", "ginger", "garlic"],
  tandoor: ["flour", "curd", "butter", "ghee"],
  cup: ["milk", "ginger", "cardamom", "sugar"],
  glass: ["ice", "mint", "lemon", "sugar"],
  bowl: ["milk", "sugar", "cardamom", "pistachio"],
};
export function pickIngredients(d, vessel) {
  const name = `${d.name_en || ""} ${d.name_hi || ""}`.toLowerCase();
  const desc = `${d.desc_en || ""} ${d.desc_hi || ""}`.toLowerCase();
  const hits = [];
  for (const src of [name, desc]) {
    const found = [];
    for (const ing of ING) {
      let pos = Infinity;
      for (const w of ing.kw) { const i = src.indexOf(w); if (i >= 0 && i < pos) pos = i; }
      if (pos < Infinity) found.push([pos, ing.k]);
    }
    found.sort((a, b) => a[0] - b[0]).forEach(([, k]) => !hits.includes(k) && hits.push(k));
  }
  let list = hits.filter((k) => !(d.is_veg && ["chicken", "mutton", "fish", "prawn", "egg"].includes(k)));
  // a cold drink doesn't need whole spices; breads keep flour first
  if (vessel === "glass" || vessel === "bowl" || vessel === "cup") list = list.filter((k) => !["spices", "turmeric", "onion", "garlic", "tomato"].includes(k));
  if (vessel === "glass" && !list.includes("ice")) list.push("ice");
  if ((d.spice || 0) >= 2 && !["glass", "bowl", "cup"].includes(vessel) && !list.includes("chilli")) list.push("chilli");
  for (const k of DEFAULTS[vessel]) { if (list.length >= 5) break; if (!list.includes(k)) list.push(k); }
  return list.slice(0, 6).map((k) => BY_KEY[k]);
}
export function cookedColor(d, vessel, ings) {
  const s = `${d.name_en || ""} ${d.desc_en || ""} ${d.name_hi || ""}`.toLowerCase();
  const has = (...w) => w.some((x) => s.includes(x));
  if (vessel === "glass") return has("mango", "आम") ? "#F4AE3F" : has("coffee", "कॉफ़ी", "कॉफी") ? "#8A5A3B" : has("lemon", "nimbu", "नींबू", "mojito", "soda", "shikanji") ? "#E7E5A8" : has("rose", "gulab", "strawberry") ? "#F0A7B5" : has("kesar", "केसर", "saffron") ? "#F6D78C" : "#F3EAD6";
  if (vessel === "cup") return has("coffee", "कॉफ़ी", "कॉफी", "espresso") ? "#5B3A24" : has("hot chocolate") ? "#5A3220" : "#B98757";
  if (vessel === "bowl") return has("gulab", "गुलाब", "jamun") ? "#7A361C" : has("chocolate", "brownie") ? "#4E2C1C" : has("kheer", "खीर", "rabri", "phirni", "rasmalai") ? "#F2E3C3" : has("halwa", "हलवा", "kesari") ? "#D98A2B" : "#EED8B0";
  if (vessel === "tandoor") return "#E9C58C";
  if (ings.some((i) => i.k === "spinach")) return "#3C6A34";
  if (ings.some((i) => i.k === "rice")) return "#E5BE6C";
  if (ings.some((i) => i.k === "lentil")) return has("makhani", "मखनी", "black") ? "#5E2E1E" : "#D19A33";
  if (ings.some((i) => i.k === "beans")) return "#7A2E22";
  if (has("korma", "malai", "मलाई", "white", "shahi")) return "#E6C79A";
  if (vessel === "grill") return "#C0602E";
  return (d.spice || 0) >= 2 ? "#B0402A" : "#C4682F";
}
