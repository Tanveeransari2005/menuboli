// Dish story player: a free, on-device "cooking film" made from the dish's own photo and data.
// Canvas animation (scene.js) + captions + narration (Web Speech in browsers, native TTS in the app).
// No paid API, no video files, nothing leaves the phone.
import { t, tl, lang, pick, onLang } from "../i18n/index.js";
import { h, icon, sheet, isNative } from "../ui.js";
import { imageUrl } from "../config.js";
import { formatPrice, clamp } from "../lib/util.js";
import { detectVessel, pickIngredients, cookedColor } from "./ingredients.js";
import { buildStory } from "./storytext.js";
import { render, W, H } from "./scene.js";

const LS_SOUND = "mb:storySound", LS_CC = "mb:storyCC";
const reducedMotion = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

// ---------------------------------------------------------------- voice
const voice = {
  native() {
    const C = window.Capacitor;
    try { return isNative() && C?.Plugins?.TextToSpeech ? C.Plugins.TextToSpeech : null; } catch { return null; }
  },
  web() { try { return !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === "function"; } catch { return false; } },
  voices: [],
  init() {
    if (!this.web() || this._init) return; this._init = true;
    const load = () => { try { this.voices = speechSynthesis.getVoices() || []; } catch { this.voices = []; } };
    load();
    try { speechSynthesis.addEventListener("voiceschanged", load); } catch {}
  },
  pickVoice(l) {
    const vs = this.voices;
    const want = l === "hi" ? ["hi-IN", "hi"] : ["en-IN", "en-GB", "en-US", "en"];
    for (const w of want) { const v = vs.find((x) => (x.lang || "").replace("_", "-").toLowerCase().startsWith(w.toLowerCase())); if (v) return v; }
    return null;
  },
  // can this device speak language l? (null = unknown yet)
  canSpeak(l) {
    if (this.native()) return true;
    if (!this.web()) return false;
    if (!this.voices.length) return null;
    return !!this.pickVoice(l);
  },
  speak(text, l, onEnd) {
    this.stop();
    if (!text) return;
    const tag = l === "hi" ? "hi-IN" : "en-IN";
    const N = this.native();
    if (N) { N.speak({ text, lang: tag, rate: l === "hi" ? 0.95 : 1.0, pitch: 1.0, volume: 1.0, category: "playback" }).then(() => onEnd && onEnd(), () => onEnd && onEnd()); return; }
    if (!this.web()) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = tag; u.rate = l === "hi" ? 0.95 : 1.0;
      const v = this.pickVoice(l); if (v) u.voice = v;
      u.onend = () => onEnd && onEnd(); u.onerror = () => onEnd && onEnd();
      speechSynthesis.speak(u);
    } catch {}
  },
  stop() {
    const N = this.native();
    if (N) { try { N.stop().catch(() => {}); } catch {} return; }
    if (this.web()) { try { speechSynthesis.cancel(); } catch {} }
  },
};

// ---------------------------------------------------------------- model
function avgColor(ings) {
  if (!ings.length) return "#C9A27A";
  const c = ings.map((i) => parseInt(i.c.slice(1), 16)).map((n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  const m = [0, 1, 2].map((k) => Math.round(c.reduce((s, x) => s + x[k], 0) / c.length));
  return "#" + m.map((x) => x.toString(16).padStart(2, "0")).join("");
}
// Scene lengths follow the caption length so narration and pictures stay together.
function timings(lines, l) {
  const cps = l === "hi" ? 12 : 14.5;
  const dur = lines.map((s, i) => clamp((s || "").length / cps + 0.9, [3.2, 4.6, 4.2, 5.2][i], [6.5, 8, 7.5, 8.5][i]));
  const t1 = dur[0], t2 = t1 + dur[1], t3 = t2 + dur[2], t4 = t3 + dur[3];
  return { t1, t2, t3, t4 };
}
export function buildModel(d, restaurant, l, opts = {}) {
  const vessel = detectVessel(d, opts.catName || "");
  const ings = pickIngredients(d, vessel);
  const lines = buildStory(d, l, vessel, ings);
  const name = (l === "hi" && d.name_hi) || d.name_en || d.name_hi || "";
  return {
    vessel, ings, lines, name, lang: l,
    price: formatPrice(d.price), veg: !!d.is_veg, spice: d.spice || 0,
    content: cookedColor(d, vessel, ings), raw: avgColor(ings),
    cold: vessel === "glass" || vessel === "bowl",
    reduced: !!opts.reduced, photo: null,
    sc: timings(lines, l),
    text: { eyebrow: tl("story.eyebrow", "en"), eyebrowHi: tl("story.eyebrow", "hi"), restaurant: restaurant?.name || "" },
  };
}
const sceneAt = (M, time) => (time < M.sc.t1 ? 0 : time < M.sc.t2 ? 1 : time < M.sc.t3 ? 2 : 3);
const sceneStart = (M, i) => [0, M.sc.t1, M.sc.t2, M.sc.t3][i];
// in reduced-motion mode each scene is shown as one still frame
const keyFrame = (M, i) => [M.sc.t1 * 0.6, M.sc.t1 + (M.sc.t2 - M.sc.t1) * 0.85, M.sc.t2 + (M.sc.t3 - M.sc.t2) * 0.7, M.sc.t3 + 2.4][i];

// ---------------------------------------------------------------- player UI
export function openStory(d, restaurant, { onAdd, catName } = {}) {
  voice.init();
  const reduced = reducedMotion();
  let L = lang();
  let M = buildModel(d, restaurant, L, { reduced, catName });
  const canvas = h("canvas", { class: "story-canvas", width: W, height: H, role: "img", "aria-label": t("story.canvasLabel", { name: M.name }) });
  const ctx = canvas.getContext("2d");
  const cap = h("p", { class: "story-cap", "aria-live": "polite" });
  const capWrap = h("div", { class: "story-capwrap" }, cap);
  const bar = h("div", { class: "story-bar" }, h("i"));
  const seekEl = h("input", { type: "range", class: "story-seek", min: 0, max: 1000, value: 0, step: 1, "aria-label": t("story.seek") });
  const playBtn = h("button", { class: "icon-btn story-play", type: "button" });
  const replayBtn = h("button", { class: "icon-btn", type: "button", "aria-label": t("story.replay"), title: t("story.replay") }, icon("replay", 20));
  const soundBtn = h("button", { class: "icon-btn", type: "button" });
  const ccBtn = h("button", { class: "icon-btn cc", type: "button", "aria-label": t("story.captions") }, h("span", { class: "cc-txt", "aria-hidden": "true" }, "CC"));
  const note = h("p", { class: "story-note", hidden: true });
  const addBtn = onAdd ? h("button", { class: "btn primary", type: "button", onclick: () => { onAdd(); close(); } }, icon("plus", 18), t("g.addToOrder")) : null;

  const S = { time: 0, playing: false, last: 0, raf: 0, spoken: -1, sound: localStorage.getItem(LS_SOUND) !== "0", cc: localStorage.getItem(LS_CC) !== "0", ended: false };

  const stage = h("div", { class: "story-stage" + (reduced ? " reduced" : "") },
    h("div", { class: "story-view" }, canvas, h("button", { class: "story-tap", type: "button", "aria-label": t("story.playPause"), onclick: () => toggle() })), capWrap);
  const controls = h("div", { class: "story-ctrl" }, playBtn, replayBtn, h("div", { class: "story-track" }, bar, seekEl), soundBtn, ccBtn);
  const body = h("div", { class: "story-box" }, stage, controls, note);
  const footer = h("div", { class: "row story-foot" }, h("p", { class: "fine grow" }, t("story.madeFrom")), addBtn);
  const sh = sheet({ title: t("story.title", { name: pick(d, "name") }), body, footer, wide: true, cls: "story-sheet", onClose: stop });

  // photo (drawn into the reveal; missing photo → stylised plate)
  if (d.photo_path) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => { M.photo = img; draw(); };
    img.src = imageUrl(d.photo_path);
  }

  function setCaption() {
    const i = sceneAt(M, S.time);
    cap.textContent = M.lines[i] || "";
    capWrap.hidden = !S.cc;
    stage.dataset.scene = String(i);
  }
  function draw() {
    const time = reduced ? keyFrame(M, sceneAt(M, S.time)) : S.time;
    ctx.clearRect(0, 0, W, H);
    try { render(ctx, time, M); } catch (e) { console.warn("story render", e); }
    const p = clamp(S.time / M.sc.t4, 0, 1);
    bar.firstChild.style.transform = `scaleX(${p})`;
    seekEl.value = String(Math.round(p * 1000));
    setCaption();
    window.__story = { time: S.time, total: M.sc.t4, playing: S.playing, scene: sceneAt(M, S.time), lines: M.lines, vessel: M.vessel, ings: M.ings.map((i) => i.k), lang: M.lang, ended: S.ended, reduced };
  }
  function speakScene(i) {
    if (S.spoken === i) return;
    S.spoken = i;
    if (S.sound && S.playing) voice.speak(M.lines[i], M.lang);
  }
  function frame(now) {
    if (!S.playing) return;
    const dt = Math.min(0.1, (now - S.last) / 1000);
    S.last = now;
    S.time = Math.min(M.sc.t4, S.time + dt);
    speakScene(sceneAt(M, S.time));
    draw();
    if (S.time >= M.sc.t4) { S.playing = false; S.ended = true; updateButtons(); draw(); return; }
    S.raf = requestAnimationFrame(frame);
  }
  function play() {
    if (S.time >= M.sc.t4) { S.time = 0; S.spoken = -1; }
    S.playing = true; S.ended = false; S.last = performance.now();
    S.spoken = -1;
    // resume narration only if enough of the current scene is left
    const i = sceneAt(M, S.time), end = [M.sc.t1, M.sc.t2, M.sc.t3, M.sc.t4][i];
    if (end - S.time < (end - sceneStart(M, i)) * 0.45) S.spoken = i;
    updateButtons();
    cancelAnimationFrame(S.raf);
    S.raf = requestAnimationFrame(frame);
  }
  function pause() { S.playing = false; cancelAnimationFrame(S.raf); voice.stop(); updateButtons(); draw(); }
  function toggle() { S.playing ? pause() : play(); }
  function seek(time) {
    const was = S.playing; pause();
    S.time = clamp(time, 0, M.sc.t4); S.spoken = -1; S.ended = false;
    draw();
    if (was) play();
  }
  function stop() {
    S.playing = false; cancelAnimationFrame(S.raf); voice.stop();
    document.removeEventListener("visibilitychange", onVis); offLang();
    window.__story = null;
  }
  function close() { sh.close(); }
  function updateButtons() {
    playBtn.replaceChildren(icon(S.playing ? "pause" : "play", 22));
    playBtn.setAttribute("aria-label", t(S.playing ? "story.pause" : "story.play"));
    playBtn.title = t(S.playing ? "story.pause" : "story.play");
    soundBtn.replaceChildren(icon(S.sound ? "sound" : "mute", 20));
    soundBtn.setAttribute("aria-label", t(S.sound ? "story.mute" : "story.unmute"));
    soundBtn.setAttribute("aria-pressed", String(S.sound));
    soundBtn.title = t(S.sound ? "story.mute" : "story.unmute");
    ccBtn.setAttribute("aria-pressed", String(S.cc));
    ccBtn.title = t(S.cc ? "story.ccOff" : "story.ccOn");
    stage.classList.toggle("is-playing", S.playing);
    stage.classList.toggle("is-ended", S.ended);
  }
  function voiceNote() {
    const ok = voice.canSpeak(M.lang);
    note.hidden = !(S.sound && ok === false);
    note.textContent = t(M.lang === "hi" ? "story.noHindiVoice" : "story.noVoice");
  }

  playBtn.addEventListener("click", toggle);
  replayBtn.addEventListener("click", () => { S.time = 0; S.spoken = -1; play(); });
  soundBtn.addEventListener("click", () => {
    S.sound = !S.sound; localStorage.setItem(LS_SOUND, S.sound ? "1" : "0");
    if (!S.sound) voice.stop(); else if (S.playing) { S.spoken = -1; speakScene(sceneAt(M, S.time)); }
    updateButtons(); voiceNote();
  });
  ccBtn.addEventListener("click", () => { S.cc = !S.cc; localStorage.setItem(LS_CC, S.cc ? "1" : "0"); updateButtons(); setCaption(); });
  seekEl.addEventListener("input", () => seek((Number(seekEl.value) / 1000) * M.sc.t4));
  stage.addEventListener("keydown", (e) => { if (e.key === " " && e.target === stage) { e.preventDefault(); toggle(); } });
  const onVis = () => { if (document.hidden && S.playing) pause(); };
  document.addEventListener("visibilitychange", onVis);
  const offLang = onLang((l) => {
    if (l === L) return; L = l;
    const photo = M.photo, keep = S.time / M.sc.t4;
    M = buildModel(d, restaurant, l, { reduced, catName }); M.photo = photo;
    S.time = keep * M.sc.t4; S.spoken = -1; voice.stop();
    updateButtons(); voiceNote(); draw();
  });
  if (voice.web()) { try { speechSynthesis.addEventListener("voiceschanged", voiceNote, { once: true }); } catch {} }

  updateButtons(); voiceNote(); draw();
  // Autoplay (the story was opened by a tap, so narration is allowed). Reduced motion starts paused.
  if (!reduced && !window.__storyNoAutoplay) play();
  return { close, play, pause, seek, get model() { return M; }, get state() { return S; } };
}
