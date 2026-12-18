import * as C from "./core.js";

/* ============================================================
   ГЛИБИНИ АРХІВУ — UI, рендер, звук, ввід
   ============================================================ */

const $ = (id) => document.getElementById(id);
const mapCanvas = $("map");
const wrap = $("canvasWrap");
const minimap = $("minimap");
const ctx = mapCanvas.getContext("2d");
const mctx = minimap.getContext("2d");
const TILE = 28;

/* ---------- little pixel-art sprite factory ---------- */
function makeSprite(draw) {
  const c = document.createElement("canvas");
  c.width = 16; c.height = 16;
  const g = c.getContext("2d");
  const p = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  draw(p, g);
  return c;
}
/* class sprites */
const CLASS_SPR = {
  rat: makeSprite((p) => {
    p(1, 9, 4, 1, "#d98b8b"); p(2, 10, 3, 1, "#b06f72");
    p(7, 4, 2, 2, "#7e655f"); p(8, 5, 1, 1, "#e59a8f");
    p(4, 5, 5, 2, "#9aab9c"); p(4, 7, 8, 4, "#a7b8a8"); p(4, 10, 8, 1, "#6e8377");
    p(7, 5, 2, 1, "#bccabc");
    p(10, 5, 2, 2, "#7e655f"); p(11, 6, 1, 1, "#e59a8f");
    p(10, 7, 4, 3, "#b3c3b2"); p(9, 7, 1, 3, "#8fa192");
    p(13, 8, 1, 1, "#2a1a1a"); p(13, 8, 1, 1, "#6be6a5"); p(14, 9, 1, 1, "#e59a8f");
    p(5, 11, 2, 2, "#5d7168"); p(9, 11, 2, 2, "#5d7168");
  }),
  badger: makeSprite((p) => {
    p(2, 8, 3, 2, "#8d8d8d");
    p(4, 5, 8, 6, "#6f6f6f"); p(4, 9, 8, 2, "#4f4f4f");
    p(9, 4, 5, 5, "#8a8a8a");
    p(11, 3, 2, 2, "#555555");
    p(9, 4, 2, 5, "#f2f2f2"); p(10, 4, 2, 5, "#f2f2f2");
    p(9, 6, 2, 3, "#2a2a2a"); p(10, 6, 1, 2, "#2a2a2a");
    p(13, 7, 1, 1, "#e8c96b");
    p(14, 8, 1, 1, "#2a2a2a");
    p(6, 11, 2, 2, "#3a3a3a"); p(9, 11, 2, 2, "#3a3a3a");
    p(4, 5, 4, 1, "#9a9a9a");
  }),
  fox: makeSprite((p) => {
    p(1, 7, 4, 3, "#e0703a"); p(1, 9, 4, 1, "#f2e8c9");
    p(4, 6, 7, 5, "#e8863f"); p(4, 9, 7, 2, "#c96a2c");
    p(9, 4, 5, 5, "#e8863f");
    p(9, 2, 2, 3, "#e0703a"); p(12, 2, 2, 3, "#e0703a");
    p(10, 7, 4, 2, "#f2e8c9");
    p(11, 6, 1, 1, "#2a1a1a"); p(12, 6, 1, 1, "#2a1a1a");
    p(14, 8, 1, 1, "#2a1a1a");
    p(5, 11, 2, 2, "#3a241a"); p(9, 11, 2, 2, "#3a241a");
    p(5, 6, 4, 1, "#f2a65a");
  }),
  owl: makeSprite((p) => {
    p(4, 4, 8, 8, "#8a6f4c"); p(3, 5, 10, 5, "#a08259");
    p(5, 5, 6, 4, "#d9c9a3");
    p(5, 3, 2, 2, "#6b5438"); p(9, 3, 2, 2, "#6b5438");
    p(6, 6, 2, 2, "#ffd166"); p(9, 6, 2, 2, "#ffd166");
    p(7, 7, 1, 1, "#2a1a1a"); p(9, 7, 1, 1, "#2a1a1a");
    p(7, 8, 2, 1, "#ffb86c");
    p(5, 9, 6, 2, "#6b5438");
    p(2, 7, 2, 4, "#6b5438"); p(12, 7, 2, 4, "#6b5438");
    p(6, 12, 1, 2, "#ffb86c"); p(9, 12, 1, 2, "#ffb86c");
  }),
  beetle: makeSprite((p) => {
    p(4, 3, 8, 8, "#4a3624"); p(5, 2, 6, 2, "#5c4530");
    p(7, 3, 2, 8, "#2a1e13");
    p(5, 4, 1, 2, "#8a6a45"); p(10, 4, 1, 2, "#8a6a45");
    p(6, 11, 4, 2, "#2a1e13");
    p(6, 10, 1, 1, "#ffd166"); p(9, 10, 1, 1, "#ffd166");
    p(2, 5, 2, 1, "#2a1e13"); p(2, 7, 2, 1, "#2a1e13"); p(2, 9, 2, 1, "#2a1e13");
    p(12, 5, 2, 1, "#2a1e13"); p(12, 7, 2, 1, "#2a1e13"); p(12, 9, 2, 1, "#2a1e13");
    p(4, 12, 1, 2, "#2a1e13"); p(11, 12, 1, 2, "#2a1e13");
  }),
  wisp: makeSprite((p) => {
    p(6, 2, 4, 2, "#bff3ff"); p(4, 4, 8, 5, "#8ad7f2"); p(5, 9, 6, 3, "#5aa9d6");
    p(7, 2, 2, 4, "#ffffff"); p(6, 5, 2, 2, "#ffffff");
    p(3, 6, 2, 1, "#8ad7f2"); p(11, 5, 2, 1, "#8ad7f2");
    p(5, 12, 2, 2, "#5aa9d6"); p(8, 11, 2, 3, "#4386b3"); p(10, 13, 1, 1, "#8ad7f2");
    p(6, 7, 1, 1, "#0b1f2e"); p(9, 7, 1, 1, "#0b1f2e");
  }),
  warden: makeSprite((p) => {
    p(5, 2, 6, 4, "#7a4a2a"); p(6, 1, 4, 2, "#a3643a");
    p(6, 4, 1, 1, "#ffd166"); p(9, 4, 1, 1, "#ffd166");
    p(4, 6, 8, 5, "#8a5a34"); p(5, 7, 2, 3, "#a3643a");
    p(2, 6, 2, 5, "#6b4226"); p(12, 6, 2, 5, "#6b4226");
    p(5, 11, 2, 3, "#5c3820"); p(9, 11, 2, 3, "#5c3820");
    p(6, 8, 4, 3, "#e8c96b"); p(7, 9, 2, 1, "#2a1e13");
    p(3, 8, 1, 2, "#ff8f7a"); p(10, 7, 1, 2, "#c96a2c");
  }),
  brood: makeSprite((p) => {
    p(5, 2, 6, 3, "#8a5a2a"); p(6, 1, 2, 2, "#c98b4a"); p(9, 1, 2, 2, "#c98b4a");
    p(3, 5, 10, 5, "#7a4a2a"); p(4, 10, 8, 3, "#a3643a"); p(5, 13, 6, 2, "#7a4a2a");
    p(5, 6, 2, 2, "#ffd166"); p(9, 6, 2, 2, "#ffd166");
    p(7, 7, 2, 2, "#2a1410");
    p(4, 7, 1, 1, "#e8c96b"); p(6, 9, 1, 1, "#e8c96b"); p(9, 9, 1, 1, "#e8c96b"); p(11, 8, 1, 1, "#e8c96b");
    p(2, 8, 2, 1, "#5c3820"); p(12, 8, 2, 1, "#5c3820");
    p(5, 5, 6, 1, "#c98b4a");
  }),
  "potion-ink": makeSprite((p) => {
    p(7, 2, 2, 2, "#6b4a8a"); p(7, 4, 2, 2, "#b8c9bc"); p(5, 6, 6, 5, "#b8c9bc"); p(6, 11, 4, 1, "#b8c9bc");
    p(5, 8, 6, 3, "#8a6fd1"); p(6, 11, 4, 1, "#8a6fd1"); p(6, 8, 2, 1, "#c9b3ff"); p(7, 5, 1, 1, "#e8f2ea");
  })
};

const potionSprite = (color, hi) => makeSprite((p) => {
  p(7, 2, 2, 2, "#7a5c3e");
  p(7, 4, 2, 2, "#b8c9bc");
  p(5, 6, 6, 5, "#b8c9bc");
  p(6, 11, 4, 1, "#b8c9bc");
  p(5, 8, 6, 3, color);
  p(6, 11, 4, 1, color);
  p(6, 8, 2, 1, hi);
  p(7, 5, 1, 1, "#e8f2ea");
});

const SPR = {
  rat: makeSprite((p) => {
    p(1, 9, 4, 1, "#d98b8b"); p(2, 10, 3, 1, "#b06f72");
    p(7, 4, 2, 2, "#7e655f"); p(8, 5, 1, 1, "#e59a8f");
    p(4, 5, 5, 2, "#9aab9c");
    p(4, 7, 8, 4, "#a7b8a8");
    p(4, 10, 8, 1, "#6e8377");
    p(7, 5, 2, 1, "#bccabc");
    p(10, 5, 2, 2, "#7e655f"); p(11, 6, 1, 1, "#e59a8f");
    p(10, 7, 4, 3, "#b3c3b2");
    p(9, 7, 1, 3, "#8fa192");
    p(13, 8, 1, 1, "#2a1a1a"); p(13, 8, 1, 1, "#6be6a5");
    p(14, 9, 1, 1, "#e59a8f");
    p(5, 11, 2, 2, "#5d7168"); p(9, 11, 2, 2, "#5d7168");
  }),
  worm: makeSprite((p) => {
    p(2, 11, 4, 3, "#d98b8b"); p(2, 13, 4, 1, "#a4636a");
    p(4, 8, 5, 4, "#e0a0a0"); p(5, 11, 4, 1, "#b6737a");
    p(8, 5, 4, 4, "#e8b4b0"); p(8, 8, 4, 1, "#b6737a");
    p(11, 4, 3, 3, "#f0c4b8"); p(11, 4, 3, 1, "#f7d7cb");
    p(13, 5, 1, 1, "#2a1a1a");
    p(3, 12, 1, 1, "#f2c4b8"); p(5, 9, 1, 2, "#f2c4b8");
  }),
  moth: makeSprite((p) => {
    p(2, 5, 5, 5, "#e8c96b"); p(2, 9, 5, 1, "#b0913f");
    p(9, 5, 5, 5, "#e8c96b"); p(9, 9, 5, 1, "#b0913f");
    p(3, 3, 3, 3, "#d9b657"); p(10, 3, 3, 3, "#d9b657");
    p(4, 5, 1, 2, "#8a6f2c"); p(11, 5, 1, 2, "#8a6f2c");
    p(7, 5, 2, 6, "#4a4034");
    p(6, 2, 1, 2, "#c9a94e"); p(9, 2, 1, 2, "#c9a94e");
    p(7, 5, 1, 1, "#ffd166"); p(8, 5, 1, 1, "#ffd166");
  }),
  spore: makeSprite((p) => {
    p(4, 4, 8, 2, "#b77be8"); p(2, 6, 12, 3, "#9b6fd1"); p(3, 9, 10, 2, "#7d54b0");
    p(5, 4, 2, 1, "#e2c2ff"); p(9, 6, 2, 2, "#e2c2ff"); p(5, 8, 1, 1, "#e2c2ff"); p(11, 9, 1, 1, "#e2c2ff");
    p(6, 11, 4, 4, "#d7cfc0"); p(6, 14, 4, 1, "#a89f8d");
    p(7, 12, 1, 1, "#2a1a2a"); p(9, 12, 1, 1, "#2a1a2a");
    p(6, 10, 4, 1, "#8f8577");
  }),
  wraith: makeSprite((p) => {
    p(5, 3, 6, 2, "#4a5d7a"); p(4, 5, 8, 6, "#33465f"); p(5, 4, 5, 1, "#6b84a6");
    p(3, 7, 2, 4, "#263750"); p(11, 7, 2, 4, "#263750");
    p(4, 11, 2, 3, "#1d2b3f"); p(7, 11, 2, 4, "#1d2b3f"); p(10, 11, 2, 3, "#1d2b3f");
    p(5, 7, 2, 2, "#0b1320"); p(9, 7, 2, 2, "#0b1320");
    p(6, 8, 1, 1, "#8be9ff"); p(9, 8, 1, 1, "#8be9ff");
    p(7, 10, 2, 1, "#111a2b");
  }),
  golem: makeSprite((p) => {
    p(5, 3, 6, 4, "#8a97a1"); p(5, 3, 6, 1, "#b9c4cc");
    p(4, 7, 8, 5, "#77848e");
    p(1, 7, 3, 5, "#6b7882"); p(12, 7, 3, 5, "#6b7882");
    p(5, 12, 2, 3, "#5a6670"); p(9, 12, 2, 3, "#5a6670");
    p(3, 4, 2, 1, "#5d8f6f"); p(10, 9, 2, 1, "#5d8f6f"); p(4, 8, 1, 1, "#5d8f6f");
    p(6, 4, 1, 1, "#ffd166"); p(9, 4, 1, 1, "#ffd166");
    p(7, 6, 2, 1, "#3b454d");
    p(6, 9, 4, 1, "#3b454d"); p(8, 10, 1, 2, "#3b454d");
  }),
  boss: makeSprite((p) => {
    p(3, 2, 3, 2, "#a05ed6"); p(7, 1, 3, 2, "#b77be8"); p(11, 2, 3, 2, "#a05ed6");
    p(2, 4, 12, 3, "#7d43ad"); p(3, 7, 10, 5, "#9b55d1"); p(4, 12, 8, 2, "#6a3794");
    p(3, 13, 2, 2, "#5b2f7d"); p(7, 13, 2, 3, "#5b2f7d"); p(11, 13, 2, 2, "#5b2f7d");
    p(3, 5, 2, 1, "#d9b3ff"); p(7, 4, 2, 1, "#d9b3ff"); p(11, 5, 2, 1, "#ffe08a");
    p(5, 7, 2, 2, "#1b0f26"); p(9, 7, 2, 2, "#1b0f26");
    p(6, 8, 1, 1, "#ffd166"); p(10, 8, 1, 1, "#ffd166");
    p(7, 10, 2, 2, "#1b0f26"); p(8, 10, 1, 1, "#ff6b6b");
    p(6, 12, 4, 1, "#2a1238");
  }),
  "potion-heal": potionSprite("#6be6a5", "#c8ffe2"),
  "potion-strength": potionSprite("#ffb86c", "#ffe0b8"),
  "potion-armor": potionSprite("#8ad7f2", "#d4f3ff"),
  "potion-ink": CLASS_SPR["potion-ink"],
  weapon: makeSprite((p) => {
    p(7, 1, 2, 9, "#d7e2d8"); p(8, 1, 1, 9, "#9fb2a6"); p(6, 2, 1, 8, "#f2f8f2");
    p(5, 10, 6, 1, "#e8c96b"); p(7, 11, 2, 4, "#7a5c3e"); p(6, 14, 4, 1, "#5c4129");
  }),
  armor: makeSprite((p) => {
    p(4, 3, 8, 7, "#8fb0c9"); p(5, 10, 6, 2, "#7a99b1"); p(7, 12, 2, 2, "#6c8aa2");
    p(4, 3, 8, 1, "#c9d8e2"); p(5, 5, 6, 1, "#e8c96b");
    p(7, 6, 2, 4, "#6be6a5"); p(6, 7, 4, 1, "#6be6a5");
  }),
  gold: makeSprite((p) => {
    p(3, 9, 5, 4, "#e8c96b"); p(3, 9, 5, 1, "#fff0a8"); p(4, 13, 3, 1, "#b08c3a");
    p(8, 6, 5, 4, "#f0d27a"); p(8, 6, 5, 1, "#fff6c4"); p(9, 10, 3, 1, "#b08c3a");
    p(6, 11, 5, 3, "#e8c96b"); p(6, 11, 5, 1, "#fff0a8");
  }),
  chest: makeSprite((p) => {
    p(2, 4, 12, 9, "#6b4a2a"); p(2, 4, 12, 2, "#8a6338"); p(3, 8, 10, 5, "#5a3c20");
    p(6, 7, 4, 4, "#e8c96b"); p(7, 8, 2, 2, "#2a1e13");
    p(2, 3, 5, 2, "#7a5630"); p(9, 3, 5, 2, "#7a5630"); p(2, 3, 12, 1, "#a67c45");
    p(1, 12, 14, 1, "#3d2915");
  }),
  tape: makeSprite((p) => {
    p(1, 4, 14, 9, "#3a4d5e"); p(2, 5, 12, 7, "#e8e2c8"); p(2, 5, 12, 1, "#6be6a5");
    p(4, 7, 2, 2, "#3a4d5e"); p(10, 7, 2, 2, "#3a4d5e"); p(7, 7, 2, 3, "#8b5a3c");
    p(3, 11, 10, 1, "#b9b39c"); p(1, 12, 14, 1, "#27333f");
  }),
  stairs: makeSprite((p) => {
    p(3, 3, 10, 2, "#6be6a5"); p(5, 6, 8, 2, "#4fc492"); p(7, 9, 6, 2, "#3fa77a");
    p(9, 12, 4, 2, "#348a65"); p(7, 14, 2, 1, "#6be6a5");
  }),
  fountain: makeSprite((p) => {
    p(3, 6, 10, 7, "#3a5547"); p(4, 5, 8, 1, "#567a67");
    p(5, 8, 6, 4, "#2f7f97"); p(6, 9, 4, 2, "#8ad7f2");
    p(7, 3, 2, 3, "#8ad7f2"); p(6, 4, 1, 1, "#d4f3ff"); p(9, 4, 1, 1, "#d4f3ff");
  })
};

const ENEMY_SPR = {
  worm: SPR.worm, moth: SPR.moth, spore: SPR.spore, wraith: SPR.wraith, golem: SPR.golem, boss: SPR.boss,
  beetle: CLASS_SPR.beetle, wisp: CLASS_SPR.wisp, warden: CLASS_SPR.warden, brood: CLASS_SPR.brood
};

/* ---------- state ---------- */
let game = null;
let phase = "start"; // start | play | ending | end
let muted = false;
let best = null; // { score, depth, won }
let effect = { floats: [], flashUntil: 0, shakeUntil: 0 };
let hover = null;
let camera = { x: 0, y: 0, w: 600, h: 520, tile: TILE };
let endTimer = null;
let lastHpShown = -1;

const STORE_BEST = "deeparchive.best.v1";
const STORE_MUTE = "deeparchive.mute.v1";
const STORE_META = "deeparchive.meta.v1";
const STORE_CLASS = "deeparchive.class.v1";
let meta = { archive: {}, keepPage: null };
let selectedClass = "archivist";

function loadMeta() {
  try {
    const raw = loadNumber(STORE_META, null);
    if (!raw) return { archive: {}, keepPage: null };
    const d = JSON.parse(raw);
    return {
      archive: d && typeof d.archive === "object" && d.archive ? d.archive : {},
      keepPage: d && typeof d.keepPage === "string" ? d.keepPage : null
    };
  } catch { return { archive: {}, keepPage: null }; }
}
function saveMeta() { saveValue(STORE_META, JSON.stringify(meta)); }

function loadNumber(key, fallback) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch { return fallback; }
}
function saveValue(key, value) {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}
function loadBest() {
  try {
    const raw = loadNumber(STORE_BEST, null);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && typeof d.score === "number" ? d : null;
  } catch { return null; }
}
function saveBest(rec) { saveValue(STORE_BEST, JSON.stringify(rec)); }

function getSeedFromURL() {
  try {
    const p = new URLSearchParams(location.search);
    const s = p.get("seed");
    return s && s.length <= 64 ? s : null;
  } catch { return null; }
}
function randomSeed() {
  const a = new Uint32Array(1);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
  else a[0] = Math.floor(Math.random() * 0xffffffff);
  return (a[0] >>> 0).toString(36);
}
function setURL(seed) {
  try {
    const url = new URL(location.href);
    url.searchParams.set("seed", seed);
    history.replaceState(null, "", url);
  } catch { /* ignore */ }
}

/* ---------- audio ---------- */
let audioCtx = null;
function getAudio() {
  if (muted) return null;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch { return null; }
}
function tone(freq, dur, type, gain, slideTo) {
  const a = getAudio();
  if (!a) return;
  try {
    const o = a.createOscillator(), g = a.createGain();
    const t = a.currentTime;
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.035, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch { /* ignore */ }
}
const sfx = {
  start() { tone(392, 0.08, "triangle", 0.04); setTimeout(() => tone(587, 0.1, "triangle", 0.04), 90); setTimeout(() => tone(784, 0.14, "triangle", 0.04), 190); },
  step() { tone(170, 0.025, "triangle", 0.018); },
  bump() { tone(90, 0.06, "square", 0.025); },
  hit() { tone(320, 0.05, "square", 0.035); tone(180, 0.06, "triangle", 0.03); },
  crit() { tone(520, 0.05, "square", 0.045); setTimeout(() => tone(760, 0.08, "square", 0.04), 45); },
  kill() { tone(330, 0.07, "square", 0.035); setTimeout(() => tone(220, 0.09, "triangle", 0.035), 60); setTimeout(() => tone(110, 0.12, "sawtooth", 0.03), 130); },
  hurt() { tone(140, 0.16, "sawtooth", 0.05, 70); },
  pickup() { tone(620, 0.05, "triangle", 0.035); setTimeout(() => tone(830, 0.06, "triangle", 0.03), 45); },
  potion() { tone(500, 0.06, "sine", 0.04, 700); setTimeout(() => tone(740, 0.08, "sine", 0.035), 60); },
  equip() { tone(440, 0.06, "triangle", 0.04); setTimeout(() => tone(660, 0.07, "triangle", 0.04), 55); setTimeout(() => tone(880, 0.09, "triangle", 0.035), 110); },
  levelup() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.09, "triangle", 0.04), i * 70)); },
  stairs() { tone(440, 0.08, "sine", 0.035, 220); setTimeout(() => tone(330, 0.1, "sine", 0.03, 180), 90); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, "triangle", 0.045), i * 110)); },
  dead() { [330, 277, 220, 165, 110].forEach((f, i) => setTimeout(() => tone(f, 0.22, "sawtooth", 0.045), i * 140)); },
  deny() { tone(160, 0.07, "square", 0.025); },
  snapshot() { tone(880, 0.05, "triangle", 0.035); setTimeout(() => tone(660, 0.06, "triangle", 0.03), 50); setTimeout(() => tone(990, 0.08, "sine", 0.03), 110); },
  archive() { tone(700, 0.05, "triangle", 0.035); setTimeout(() => tone(930, 0.07, "triangle", 0.03), 50); },
  rewind() { tone(520, 0.2, "sine", 0.045, 130); setTimeout(() => tone(260, 0.22, "triangle", 0.04, 520), 120); setTimeout(() => tone(120, 0.2, "sawtooth", 0.04), 230); },
  page() { tone(587, 0.09, "triangle", 0.04); setTimeout(() => tone(880, 0.12, "triangle", 0.04), 80); setTimeout(() => tone(1175, 0.16, "sine", 0.035), 170); },
  boss() { tone(110, 0.3, "sawtooth", 0.055, 70); setTimeout(() => tone(82, 0.4, "square", 0.05, 55), 140); },
  mark() { tone(640, 0.06, "sine", 0.04); setTimeout(() => tone(940, 0.09, "sine", 0.035), 55); },
  shield() { tone(330, 0.1, "triangle", 0.045); setTimeout(() => tone(440, 0.14, "triangle", 0.04), 85); },
  knife() { tone(760, 0.04, "square", 0.04); setTimeout(() => tone(300, 0.07, "triangle", 0.035), 45); },
  flash() { [705, 940, 1180].forEach((f, i) => setTimeout(() => tone(f, 0.1, "triangle", 0.04), i * 55)); },
  seal() { tone(220, 0.12, "square", 0.045); setTimeout(() => tone(440, 0.16, "triangle", 0.04), 110); },
  chest() { tone(520, 0.06, "square", 0.04); setTimeout(() => tone(700, 0.09, "triangle", 0.04), 60); setTimeout(() => tone(300, 0.08, "sawtooth", 0.03), 130); },
  alarm() { [180, 140, 180].forEach((f, i) => setTimeout(() => tone(f, 0.18, "sawtooth", 0.05, f * 0.8), i * 130)); }
};

/* ---------- canvas sizing & camera ---------- */
function fitCanvas() {
  const cssW = Math.max(280, Math.round(wrap.clientWidth || 600));
  let cssH;
  if (window.innerWidth <= 700) cssH = Math.min(Math.round(window.innerHeight * 0.55), 430);
  else if (window.innerWidth <= 940) cssH = 440;
  else cssH = 520;
  cssH = Math.max(240, cssH);
  mapCanvas.style.height = cssH + "px";
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  mapCanvas.width = Math.round(cssW * dpr);
  mapCanvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  camera.w = cssW; camera.h = cssH;
  updateCamera();
}

function updateCamera() {
  if (!game) return;
  const p = game.player;
  const mapW = C.W * TILE, mapH = C.H * TILE;
  if (camera.w >= mapW) camera.x = -(camera.w - mapW) / 2;
  else camera.x = Math.max(0, Math.min(mapW - camera.w, p.x * TILE + TILE / 2 - camera.w / 2));
  if (camera.h >= mapH) camera.y = -(camera.h - mapH) / 2;
  else camera.y = Math.max(0, Math.min(mapH - camera.h, p.y * TILE + TILE / 2 - camera.h / 2));
}

/* ---------- map rendering ---------- */
const BIOME_PALETTES = {
  green: {
    bg: "#050d0a", glow: "107,230,165",
    vis: { floorA: "#122b20", floorB: "#0f251b", floorDot: "#1a3d2d", wall: "#294f3d", wallTop: "#3e735a", wallShade: "#152c22", wallInner: "#1f3e30", stairA: "#6be6a5", stairB: "#4fc492", stairC: "#3fa77a", stairD: "#2f805f", stone: "#3a5547", stoneHi: "#567a67", water: "#2f7f97", waterHi: "#8ad7f2", sealed: "#ffb86c", sealedDark: "#8a5a2a" },
    mem: { floorA: "#091711", floorB: "#08140f", floorDot: "#0c1f17", wall: "#132a1f", wallTop: "#1b3a2c", wallShade: "#0a1711", wallInner: "#0f2119", stairA: "#2b6049", stairB: "#255440", stairC: "#1f4837", stairD: "#183b2d", stone: "#1d3329", stoneHi: "#29473a", water: "#1d4554", waterHi: "#336e82", sealed: "#5a4030", sealedDark: "#3a2a1c" }
  },
  rust: {
    bg: "#0d0705", glow: "255,184,108",
    vis: { floorA: "#2c1b12", floorB: "#27170f", floorDot: "#3f2a1a", wall: "#5c3a22", wallTop: "#8a5a34", wallShade: "#2d1a10", wallInner: "#452a18", stairA: "#ffb86c", stairB: "#e09a55", stairC: "#c07f40", stairD: "#996330", stone: "#4a382c", stoneHi: "#6f5644", water: "#7a4a22", waterHi: "#ffb86c", sealed: "#ff8f7a", sealedDark: "#7a3a2a" },
    mem: { floorA: "#170f0b", floorB: "#140d0a", floorDot: "#1f160f", wall: "#2e1d13", wallTop: "#42291a", wallShade: "#160d09", wallInner: "#23160e", stairA: "#6b4a30", stairB: "#5c3f29", stairC: "#4c3422", stairD: "#3c291b", stone: "#2a221c", stoneHi: "#3d3027", water: "#3d2a1a", waterHi: "#6b4a30", sealed: "#6b4438", sealedDark: "#3d2a22" }
  },
  ink: {
    bg: "#040810", glow: "138,215,242",
    vis: { floorA: "#101d2e", floorB: "#0d1826", floorDot: "#17293f", wall: "#263c5c", wallTop: "#3c5b8a", wallShade: "#101c2e", wallInner: "#1b2d47", stairA: "#8ad7f2", stairB: "#6fb8d6", stairC: "#589bb8", stairD: "#437c97", stone: "#2f4054", stoneHi: "#49607a", water: "#2b4a7a", waterHi: "#8ad7f2", sealed: "#b77be8", sealedDark: "#5c3f7a" },
    mem: { floorA: "#091320", floorB: "#08101b", floorDot: "#0d1c2d", wall: "#18263a", wallTop: "#243a57", wallShade: "#0a1421", wallInner: "#112034", stairA: "#33546e", stairB: "#2b4760", stairC: "#243c51", stairD: "#1d3143", stone: "#1c2836", stoneHi: "#2b3c50", water: "#1b3050", waterHi: "#3c6a8a", sealed: "#4d3a63", sealedDark: "#2c2238" }
  },
  mold: {
    bg: "#0a0610", glow: "201,139,255",
    vis: { floorA: "#1d1427", floorB: "#180f21", floorDot: "#2c2040", wall: "#4a2f63", wallTop: "#6e4690", wallShade: "#24162f", wallInner: "#362249", stairA: "#c98bff", stairB: "#a86ee0", stairC: "#8a56bd", stairD: "#6c4298", stone: "#3b2c48", stoneHi: "#57406a", water: "#4a2f7a", waterHi: "#d4a6ff", sealed: "#ff8f7a", sealedDark: "#7a3a55" },
    mem: { floorA: "#110b17", floorB: "#0e0914", floorDot: "#1a1425", wall: "#291b36", wallTop: "#3b274e", wallShade: "#140c1c", wallInner: "#1e1329", stairA: "#4d3563", stairB: "#412c54", stairC: "#352445", stairD: "#2a1c36", stone: "#221a2a", stoneHi: "#33273f", water: "#2a1c47", waterHi: "#5a3f7a", sealed: "#5c3d4a", sealedDark: "#35242c" }
  }
};

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >>> 13)) * 1274126177 >>> 0;
  return h ^ (h >>> 16);
}

function drawTile(t, x, y, px, py, vis, biomePal) {
  const pal = vis ? biomePal.vis : biomePal.mem;
  if (t === C.T.WALL) {
    ctx.fillStyle = pal.wall;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = pal.wallTop;
    ctx.fillRect(px, py, TILE, 5);
    ctx.fillStyle = pal.wallInner;
    ctx.fillRect(px + 4, py + 9, TILE - 8, 2);
    ctx.fillStyle = pal.wallShade;
    ctx.fillRect(px, py + TILE - 5, TILE, 5);
    // brick seam
    ctx.fillStyle = vis ? "rgba(7,20,15,.28)" : "rgba(0,0,0,.3)";
    const off = ((x + y) & 1) ? TILE >> 1 : 10;
    ctx.fillRect(px + off, py + 8, 2, TILE - 12);
    return;
  }
  // floor base
  const h = hash2(x, y);
  ctx.fillStyle = (h & 1) ? pal.floorA : pal.floorB;
  ctx.fillRect(px, py, TILE, TILE);
  if ((h % 7) === 0) {
    ctx.fillStyle = pal.floorDot;
    ctx.fillRect(px + 4 + (h % 13), py + 6 + ((h >> 4) % 14), 3, 2);
  }
  if ((h % 11) === 0) {
    ctx.fillStyle = pal.floorDot;
    ctx.fillRect(px + 1, py + TILE - 2, TILE, 1);
    ctx.fillRect(px + TILE - 2, py + 1, 1, TILE);
  }
  if (t === C.T.STAIRS) {
    ctx.fillStyle = pal.stairA; ctx.fillRect(px + 4, py + 4, TILE - 8, 3);
    ctx.fillStyle = pal.stairB; ctx.fillRect(px + 6, py + 8, TILE - 12, 3);
    ctx.fillStyle = pal.stairC; ctx.fillRect(px + 8, py + 12, TILE - 16, 3);
    ctx.fillStyle = pal.stairD; ctx.fillRect(px + 10, py + 16, TILE - 20, 3);
    ctx.fillStyle = pal.stairA;
    ctx.fillRect(px + (TILE >> 1) - 1, py + 20, 2, 4);
    ctx.fillRect(px + (TILE >> 1) - 3, py + 22, 6, 1);
    ctx.fillRect(px + (TILE >> 1) - 5, py + 24, 10, 1);
  } else if (t === C.T.FOUNTAIN) {
    ctx.fillStyle = pal.stone; ctx.fillRect(px + 3, py + 5, TILE - 6, TILE - 8);
    ctx.fillStyle = pal.stoneHi; ctx.fillRect(px + 4, py + 5, TILE - 8, 2);
    ctx.fillStyle = pal.water; ctx.fillRect(px + 5, py + 8, TILE - 10, TILE - 14);
    ctx.fillStyle = pal.waterHi; ctx.fillRect(px + 7, py + 10, TILE - 16, 2);
    ctx.fillRect(px + 9, py + 13, 3, 1);
  } else if (t === C.T.SEALED) {
    ctx.fillStyle = pal.stairC; ctx.fillRect(px + 4, py + 4, TILE - 8, 3);
    ctx.fillStyle = pal.stairD; ctx.fillRect(px + 6, py + 8, TILE - 12, 3);
    ctx.fillStyle = pal.stairD; ctx.fillRect(px + 8, py + 12, TILE - 16, 3);
    ctx.fillStyle = pal.sealed; ctx.fillRect(px + 10, py + 15, 8, 8);
    ctx.fillStyle = pal.sealedDark; ctx.fillRect(px + 11, py + 17, 6, 4);
    ctx.fillStyle = pal.sealed; ctx.fillRect(px + 12, py + 13, 4, 3);
    ctx.fillStyle = "#0a0f0c"; ctx.fillRect(px + 13, py + 18, 2, 3);
  }
}

function drawSprite(spr, px, py, size) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr, Math.round(px), Math.round(py), Math.round(size), Math.round(size));
}

function drawGame(time) {
  if (!game) return;
  const state = game;
  updateCamera();
  const w = camera.w, h = camera.h;
  const biome = C.biomeForDepth(state.depth);
  const biomePal = BIOME_PALETTES[biome.id] || BIOME_PALETTES.green;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = biomePal.bg;
  ctx.fillRect(0, 0, w, h);

  // screen shake
  let sx = 0, sy = 0;
  if (effect.shakeUntil > time) {
    const amp = 3 * Math.min(1, (effect.shakeUntil - time) / 260);
    sx = Math.round((Math.random() * 2 - 1) * amp);
    sy = Math.round((Math.random() * 2 - 1) * amp);
  }
  ctx.save();
  ctx.translate(sx, sy);

  const c0 = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const c1 = Math.min(C.W - 1, Math.floor((camera.x + w) / TILE) + 1);
  const r0 = Math.max(0, Math.floor(camera.y / TILE) - 1);
  const r1 = Math.min(C.H - 1, Math.floor((camera.y + h) / TILE) + 1);

  for (let y = r0; y <= r1; y++) {
    for (let x = c0; x <= c1; x++) {
      const i = C.idx(x, y);
      const vis = state.visible.has(i);
      const seen = state.seen.has(i);
      if (!vis && !seen) continue;
      const px = x * TILE - camera.x;
      const py = y * TILE - camera.y;
      drawTile(state.tiles[i], x, y, px, py, vis, biomePal);
    }
  }

  // items (only visible)
  for (const it of state.items) {
    if (!state.visible.has(C.idx(it.x, it.y))) continue;
    const px = it.x * TILE - camera.x, py = it.y * TILE - camera.y;
    const bob = Math.sin(time / 380 + (it.x + it.y)) * 1.5;
    let spr = null;
    if (it.kind === "gold") spr = SPR.gold;
    else if (it.kind === "potion") spr = SPR["potion-" + it.potion];
    else if (it.kind === "tape") spr = SPR.tape;
    else if (it.kind === "chest") spr = SPR.chest;
    else if (it.kind === "gear") spr = it.slot === "weapon" ? SPR.weapon : SPR.armor;
    if (spr) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      drawSprite(spr, px + 4, py + 4 + bob, TILE - 8);
      ctx.restore();
    }
  }

  // enemies
  for (const e of state.enemies) {
    if (!state.visible.has(C.idx(e.x, e.y))) continue;
    const px = e.x * TILE - camera.x, py = e.y * TILE - camera.y;
    const spr = ENEMY_SPR[e.kind];
    ctx.save();
    // shadow/aura
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.fillRect(px + 4, py + TILE - 5, TILE - 8, 3);
    if (C.ENEMIES[e.kind].boss) {
      ctx.fillStyle = e.enraged ? "rgba(255,143,122,.18)" : "rgba(183,123,232,.18)";
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = e.enraged ? "rgba(255,143,122,.75)" : "rgba(183,123,232,.55)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    } else if (e.elite) {
      ctx.strokeStyle = "rgba(232,201,107,.85)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(px + TILE - 8, py + 2, 4, 4);
    }
    if (spr) drawSprite(spr, px + 2, py + 2, TILE - 4);
    if (e.marked) {
      ctx.strokeStyle = "#ff8f7a";
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      ctx.fillStyle = "#ff8f7a";
      ctx.fillRect(px + TILE / 2 - 2, py - 2, 4, 4);
    }
    // hp bar when damaged or boss
    if (e.hp < e.maxhp || C.ENEMIES[e.kind].boss) {
      const bw = TILE - 8;
      const ratio = Math.max(0, e.hp / e.maxhp);
      ctx.fillStyle = "rgba(5,13,10,.85)";
      ctx.fillRect(px + 4, py + 1, bw, 3);
      ctx.fillStyle = C.ENEMIES[e.kind].boss ? "#c98bff" : "#ff8f7a";
      ctx.fillRect(px + 4, py + 1, Math.max(1, Math.round(bw * ratio)), 3);
    }
    ctx.restore();
  }

  // player
  {
    const p = state.player;
    const px = p.x * TILE - camera.x, py = p.y * TILE - camera.y;
    ctx.fillStyle = "rgba(0,0,0,.3)";
    ctx.fillRect(px + 4, py + TILE - 5, TILE - 8, 3);
    // faint pulsing ring so the rat is always easy to find
    const pulse = 0.16 + 0.06 * Math.sin(time / 420);
    ctx.strokeStyle = `rgba(107,230,165,${pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + TILE / 2, TILE / 2 - 1.5, 0, Math.PI * 2);
    ctx.stroke();
    const pcls = C.CLASSES[state.classId] || C.CLASSES.archivist;
    const pspr = CLASS_SPR[pcls.sprite] || CLASS_SPR.rat;
    drawSprite(pspr, px + 1, py + 1, TILE - 2);
  }

  // radial light around player
  {
    const p = state.player;
    const cx = p.x * TILE - camera.x + TILE / 2;
    const cy = p.y * TILE - camera.y + TILE / 2;
    const g = ctx.createRadialGradient(cx, cy, TILE, cx, cy, TILE * 6.5);
    g.addColorStop(0, `rgba(${biomePal.glow},.09)`);
    g.addColorStop(1, `rgba(${biomePal.glow},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // floating combat texts
  for (const f of effect.floats) {
    const age = (time - f.t0) / f.life;
    if (age < 0 || age > 1) continue;
    const px = f.x * TILE - camera.x + TILE / 2;
    const py = f.y * TILE - camera.y - age * 24;
    ctx.save();
    ctx.globalAlpha = age < 0.15 ? age / 0.15 : 1 - Math.max(0, (age - 0.6) / 0.4);
    ctx.font = `${f.big ? 800 : 700} ${f.big ? 16 : 13}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(4,10,8,.9)";
    ctx.strokeText(f.text, px, py);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, py);
    ctx.restore();
  }
  ctx.restore();

  // hit flash
  if (effect.flashUntil > time) {
    const a = 0.22 * ((effect.flashUntil - time) / 260);
    ctx.fillStyle = `rgba(255,143,122,${Math.max(0, a)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // hovered enemy info
  if (hover && phase === "play") {
    const e = C.enemyAt(state, hover.x, hover.y);
    if (e && state.visible.has(C.idx(e.x, e.y))) {
      const text = `${e.name} · HP ${e.hp}/${e.maxhp} · атк ${e.atk} · зах ${e.def}`;
      ctx.save();
      ctx.font = "600 12px ui-monospace, monospace";
      const tw = ctx.measureText(text).width;
      const bx = 8, by = 8;
      ctx.fillStyle = "rgba(5,13,10,.88)";
      ctx.fillRect(bx, by, tw + 16, 26);
      ctx.strokeStyle = "rgba(107,230,165,.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, tw + 15, 25);
      ctx.fillStyle = "#f2e8c9";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + 8, by + 14);
      ctx.restore();
    }
  }
}

function drawMinimap() {
  if (!game) return;
  mctx.clearRect(0, 0, minimap.width, minimap.height);
  mctx.fillStyle = "#050d0a";
  mctx.fillRect(0, 0, minimap.width, minimap.height);
  const cell = 6;
  for (let y = 0; y < C.H; y++) {
    for (let x = 0; x < C.W; x++) {
      const i = C.idx(x, y);
      const vis = game.visible.has(i);
      const seen = game.seen.has(i);
      if (!vis && !seen) continue;
      const t = game.tiles[i];
      const mpal = BIOME_PALETTES[C.biomeForDepth(game.depth).id] || BIOME_PALETTES.green;
      if (t === C.T.WALL) mctx.fillStyle = vis ? mpal.vis.wallTop : mpal.mem.wall;
      else if (t === C.T.STAIRS) mctx.fillStyle = vis ? mpal.vis.stairA : mpal.mem.stairB;
      else if (t === C.T.SEALED) mctx.fillStyle = vis ? mpal.vis.sealed : mpal.mem.sealed;
      else if (t === C.T.FOUNTAIN) mctx.fillStyle = vis ? mpal.vis.waterHi : mpal.mem.water;
      else mctx.fillStyle = vis ? mpal.vis.floorDot : mpal.mem.floorA;
      mctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  // items / enemies seen now
  for (const it of game.items) {
    if (!game.visible.has(C.idx(it.x, it.y))) continue;
    mctx.fillStyle = it.kind === "gold" ? "#e8c96b" : it.kind === "chest" ? "#d9a45a" : it.kind === "tape" ? "#b77be8" : it.kind === "potion" ? "#ffb86c" : "#8ad7f2";
    mctx.fillRect(it.x * cell + 1, it.y * cell + 1, cell - 2, cell - 2);
  }
  for (const e of game.enemies) {
    if (!game.visible.has(C.idx(e.x, e.y))) continue;
    mctx.fillStyle = C.ENEMIES[e.kind].boss ? "#c98bff" : "#ff8f7a";
    mctx.fillRect(e.x * cell + 1, e.y * cell + 1, cell - 2, cell - 2);
  }
  mctx.fillStyle = "#f2e8c9";
  mctx.fillRect(game.player.x * cell, game.player.y * cell, cell, cell);
  mctx.fillStyle = "#6be6a5";
  mctx.fillRect(game.player.x * cell + 2, game.player.y * cell + 2, 2, 2);
}

/* ---------- HUD / log / panels ---------- */
function updateHUD() {
  if (!game) return;
  const p = game.player;
  $("depth").textContent = String(game.depth);
  $("seedText").textContent = game.seedStr;
  $("hpText").textContent = `${p.hp}/${p.maxhp}`;
  const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxhp) * 100));
  $("hpFill").style.width = hpPct + "%";
  $("hpFill").parentElement.classList.toggle("low", p.hp / p.maxhp < 0.34);
  $("lvl").textContent = String(p.level);
  const need = C.xpToNext(p.level);
  $("xpFill").style.width = Math.max(0, Math.min(100, (p.xp / need) * 100)) + "%";
  $("atk").textContent = String(C.getAttack(p));
  $("def").textContent = String(C.getDefense(p));
  $("gold").textContent = String(p.gold);
  $("score").textContent = String(C.score(game));
  $("weaponName").textContent = `${p.weapon.name} +${p.weapon.bonus}`;
  const clsForTag = C.CLASSES[game.classId] || C.CLASSES.archivist;
  $("classTag").textContent = clsForTag.name;
  $("armorName").textContent = `${p.armor.name} +${p.armor.bonus}`;

  // potion rows (side)
  const potionsEl = $("potions");
  for (const key of Object.keys(C.POTIONS)) {
    const def = C.POTIONS[key];
    const row = potionsEl.querySelector(`[data-potion="${key}"]`);
    if (!row) continue;
    const count = p.potions[key];
    row.querySelector(".pcount").textContent = "×" + count;
    row.classList.toggle("empty", count === 0);
    row.disabled = count === 0 || phase !== "play" || game.status !== "playing";
  }
  // shield & ability
  const shieldEl = $("shieldText");
  if ((p.shield || 0) > 0) { shieldEl.hidden = false; shieldEl.textContent = `щит ${p.shield}`; }
  else { shieldEl.hidden = true; shieldEl.textContent = ""; }
  const cls = C.CLASSES[game.classId] || C.CLASSES.archivist;
  const cd = game.abilityCd || 0;
  const canPlayNow = phase === "play" && game.status === "playing";
  $("abilityBtn").innerHTML = `${escapeHtml(cls.ability.name)}${cd > 0 ? ` · ${cd}` : ""} <kbd>F</kbd>`;
  $("abilityBtn").disabled = cd > 0 || !canPlayNow;
  $("abilityBtn").title = cls.ability.desc;
  $("abilityInfo").textContent = `${cls.ability.desc}${cd > 0 ? ` Перезарядка: ${cd}.` : " Готова."}`;
  $("qAbility").querySelector(".qn").textContent = cls.ability.name;
  $("qcAbility").textContent = cd > 0 ? String(cd) : "готова";
  $("qAbility").disabled = cd > 0 || !canPlayNow;

  // touch quick counts
  $("qcHeal").textContent = "×" + p.potions.heal;
  $("qcStrength").textContent = "×" + p.potions.strength;
  $("qcArmor").textContent = "×" + (p.potions.armor || 0);
  $("qcInk").textContent = "×" + (p.potions.ink || 0);
  for (const btn of document.querySelectorAll(".qbtn[data-potion]")) {
    const k = btn.dataset.potion;
    btn.disabled = !(p.potions[k] > 0) || !canPlayNow;
  }
  // snapshot panel (unique mechanic)
  const snap = game.snapshot;
  const canPlay = phase === "play" && game.status === "playing";
  const knownTotal = C.ENEMY_COUNT || 10;
  $("tapeCount").textContent = "×" + (p.tapes || 0);
  $("qcTapes").textContent = "×" + (p.tapes || 0);
  $("snapshotBtn").innerHTML = (snap ? "ОНОВИТИ ЗЛІПОК" : "ЗРОБИТИ ЗЛІПОК") + " <kbd>X</kbd>";
  $("snapshotBtn").disabled = !(p.tapes > 0) || !canPlay;
  $("snapshotBtn").title = snap ? "Перезаписати зліпок (коштує котушку й хід)" : "Зберегти поточний стан (коштує котушку й хід)";
  $("qSnapshot").disabled = !(p.tapes > 0) || !canPlay;
  const snapInfo = $("snapInfo");
  if (snap) {
    const sd = snap.data;
    snapInfo.textContent = `Активний зліпок: поверх ${sd.depth} · ${sd.player.hp}/${sd.player.maxhp} HP. Спрацює при смерті (шрам −3 макс. HP).`;
    snapInfo.classList.add("active");
  } else {
    snapInfo.textContent = (p.tapes > 0)
      ? "Зліпка немає · смерть буде остаточною. Зроби зліпок до того, як знадобиться."
      : "Зліпка немає, а котушок більше нема. Смерть буде остаточною.";
    snapInfo.classList.remove("active");
  }
  const archNames = Object.keys(game.archive || {}).map(k => (C.ENEMIES[k] ? C.ENEMIES[k].name : k));
  const archInfo = $("archiveInfo");
  archInfo.textContent = archNames.length
    ? `Картотека ${archNames.length}/${knownTotal} (вічна) · +1 шкоди: ${archNames.join(", ")}`
    : `Картотека 0/${knownTotal} (вічна) · перший запис виду дає +1 шкоди`;
  archInfo.classList.toggle("active", archNames.length > 0);
  // vibrate/flash on hp drop handled in processEvents
  lastHpShown = p.hp;
}

function renderLog() {
  const el = $("log");
  if (!game) { el.innerHTML = ""; return; }
  const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  let html = "";
  let lastDepth = null;
  for (const entry of game.log) {
    if (lastDepth !== null && entry.depth !== lastDepth) {
      html += `<p class="floor-sep">— поверх ${entry.depth} —</p>`;
    }
    lastDepth = entry.depth;
    html += `<p class="${entry.cls || "dim"}">${escapeHtml(entry.text)}</p>`;
  }
  el.innerHTML = html;
  if (nearBottom || el.dataset.forceScroll === "1") el.scrollTop = el.scrollHeight;
  el.dataset.forceScroll = "0";
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function buildSidePanels() {
  const potionsEl = $("potions");
  potionsEl.innerHTML = "";
  for (const key of Object.keys(C.POTIONS)) {
    const def = C.POTIONS[key];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "potion-row";
    b.dataset.potion = key;
    b.title = def.desc;
    b.innerHTML = `<span class="pkey">${def.hotkey}</span><span class="pname">${escapeHtml(def.name)}</span><span class="pcount">×0</span>`;
    b.addEventListener("click", () => act(() => C.usePotion(game, key)));
    potionsEl.appendChild(b);
  }
}

function cloneSprite(spr, size = 22) {
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(spr, 0, 0, size, size);
  return c;
}
const LEGEND_ENTRIES = [
  { spr: SPR.rat, label: "Ти (обраний клас)" },
  { spr: SPR.worm, label: "Хробак" },
  { spr: SPR.moth, label: "Міль" },
  { spr: SPR.spore, label: "Споровик" },
  { spr: SPR.wraith, label: "Чорнильна тінь" },
  { spr: SPR.golem, label: "Пилоголем" },
  { spr: SPR.boss, label: "Пліснявий Патріарх" },
  { spr: SPR["potion-heal"], label: "Настій життя +12 HP" },
  { spr: SPR["potion-strength"], label: "Сік сили +1 атк" },
  { spr: SPR["potion-armor"], label: "Відвар броні +1 зах" },
  { spr: SPR.weapon, label: "Зброя" },
  { spr: SPR.armor, label: "Броня" },
  { spr: SPR.gold, label: "Метал (бали)" },
  { spr: SPR.stairs, label: "Сходи вниз" },
  { spr: SPR.fountain, label: "Джерело: +12 HP" },
  { spr: SPR.tape, label: "Котушка зліпка [X]" },
  { spr: SPR.chest, label: "Скриня: лут + вартові" },
  { spr: SPR["potion-ink"], label: "Сльоза чорнила: телепорт" },
  { spr: CLASS_SPR.beetle, label: "Короїд (міцний)" },
  { spr: CLASS_SPR.wisp, label: "Чорнильний вогник (далеко)" },
  { spr: CLASS_SPR.warden, label: "Іржавий Доглядач (бос 4)" },
  { spr: CLASS_SPR.brood, label: "Матка Хробаків (бос 8)" }
];
function buildLegends() {
  for (const id of ["legend", "helpLegend"]) {
    const el = $(id);
    el.innerHTML = "";
    for (const item of LEGEND_ENTRIES) {
      const wrapEl = document.createElement("span");
      wrapEl.className = "lg";
      wrapEl.appendChild(cloneSprite(item.spr, 20));
      const lab = document.createElement("span");
      lab.textContent = item.label;
      wrapEl.appendChild(lab);
      el.appendChild(wrapEl);
    }
  }
}

/* ---------- effects, events ---------- */
function addFloat(x, y, text, color, big = false) {
  effect.floats.push({ x, y, text, color: color || "#6be6a5", t0: performance.now(), life: 820, big });
  if (effect.floats.length > 30) effect.floats.splice(0, effect.floats.length - 30);
}

function showBanner(text) {
  const b = $("banner");
  b.hidden = true;
  void b.offsetWidth;
  b.textContent = text;
  b.hidden = false;
  clearTimeout(b._t);
  b._t = setTimeout(() => { b.hidden = true; }, 2400);
}

function processEvents(events) {
  if (!game) return;
  const now = performance.now();
  const p = game.player;
  let hpBefore = lastHpShown >= 0 ? lastHpShown : p.hp;
  let didDescend = false;
  for (const ev of events) {
    switch (ev.type) {
      case "move": sfx.step(); break;
      case "blocked": sfx.bump(); break;
      case "playerAttack":
        addFloat(ev.x, ev.y, (ev.crit ? "КРИТ −" : "−") + ev.damage, ev.crit ? "#ffd166" : "#6be6a5", ev.crit);
        if (ev.crit) sfx.crit(); else sfx.hit();
        break;
      case "enemyAttack": {
        const lost = ev.hpDamage === undefined ? ev.damage : ev.hpDamage;
        if (ev.absorbed > 0 && lost === 0) {
          addFloat(p.x, p.y, "ЩИТ −" + ev.absorbed, "#8ad7f2", true);
          sfx.shield();
        } else {
          addFloat(p.x, p.y, "−" + (lost > 0 ? lost : ev.damage), "#ff8f7a", ev.crit);
          if (ev.absorbed > 0) addFloat(p.x, p.y - 0.3, "щит −" + ev.absorbed, "#8ad7f2");
          if ((lost >= 6 || ev.crit)) effect.shakeUntil = now + 260;
          effect.flashUntil = now + 240;
          sfx.hurt();
        }
        if (navigator.vibrate) { try { navigator.vibrate((lost >= 6 || ev.crit) ? 30 : 14); } catch { /* ignore */ } }
        break;
      }
      case "enemyDies": {
        addFloat(ev.x, ev.y, "+" + (ev.xp || 0) + " XP", "#ffd166");
        if (ev.elite) addFloat(ev.x, ev.y - 0.35, "ЕЛІТ ✕", "#ffd166", true);
        sfx.kill();
        break;
      }
      case "bossPhase":
        sfx.boss();
        effect.shakeUntil = now + 520;
        showBanner("БОС ЛЮТУЄТЬСЯ · КЛИЧЕ ПІДМОГУ");
        addFloat(ev.x, ev.y, "ЛЮТЬ!", "#ff8f7a", true);
        break;
      case "bossPhase2":
        sfx.boss();
        effect.shakeUntil = now + 620;
        showBanner("ОСТАННІЙ СПАЛАХ · +2 ВОГНИКИ");
        addFloat(ev.x, ev.y, "ОСТАННІЙ СПАЛАХ", "#ff8f7a", true);
        break;
      case "alarm":
        sfx.alarm();
        effect.shakeUntil = now + 480;
        showBanner("ГНИЛЬ ПРОКИНУЛАСЬ · УСІ ВОРОГИ ЧУЛИ ТЕБЕ");
        break;
      case "chest":
        sfx.chest();
        break;
      case "chestOpen":
        addFloat(ev.x, ev.y, "СКРИНЯ", "#e8c96b", true);
        showBanner("СКРИНЯ · " + ev.reward + (ev.guards > 0 ? " · ВАРТОВИХ: " + ev.guards : ""));
        break;
      case "enemyBlink":
        if (game.visible.has(C.idx(ev.x, ev.y))) addFloat(ev.x, ev.y, "ТІНЬ", "#8ad7f2");
        break;
      case "levelup":
        addFloat(p.x, p.y, "РІВЕНЬ " + ev.level, "#e8c96b", true);
        sfx.levelup();
        break;
      case "pickup":
        if (ev.kind === "gold") { addFloat(p.x, p.y, "+" + ev.amount, "#e8c96b"); sfx.pickup(); }
        else if (ev.kind === "potion" || ev.kind === "tape") { sfx.pickup(); }
        break;
      case "equip": sfx.equip(); addFloat(p.x, p.y, ev.slot === "weapon" ? "+ЗБРОЯ" : "+БРОНЯ", "#8ad7f2"); break;
      case "archive":
        sfx.archive();
        addFloat(ev.x, ev.y, "КАРТОТЕКА", "#b77be8");
        if (!meta.archive[ev.kind]) { meta.archive[ev.kind] = true; saveMeta(); }
        break;
      case "ability":
        if (ev.ability === "mark") {
          sfx.mark();
          addFloat(ev.x, ev.y, "ПОЗНАЧЕНО", "#ff8f7a");
        } else if (ev.ability === "shield") {
          sfx.shield();
          addFloat(p.x, p.y, "+ЩИТ", "#8ad7f2", true);
        } else if (ev.ability === "knife") {
          sfx.knife();
          addFloat(ev.x, ev.y, (ev.crit ? "КРИТ −" : "−") + ev.damage, ev.crit ? "#ffd166" : "#f2e8c9", ev.crit);
        } else if (ev.ability === "flash") {
          sfx.flash();
          effect.flashUntil = now + 180;
          showBanner("СПАЛАХ ЗНАННЯ");
        }
        break;
      case "abilityHit":
        addFloat(ev.x, ev.y, "−" + ev.damage, "#b77be8");
        break;
      case "lifesteal":
        addFloat(p.x, p.y, "+" + ev.amount, "#ff8f7a");
        break;
      case "thorns":
        addFloat(ev.x, ev.y, "−" + ev.damage + " шипи", "#e8c96b");
        break;
      case "bossSeal":
        sfx.seal();
        showBanner("ПЕЧАТКУ ЗНЯТО · СХОДИ ВІДКРИТО");
        addFloat(ev.x, ev.y, "ВІДКРИТО", "#6be6a5", true);
        break;
      case "bossReward":
        addFloat(ev.x, ev.y, "+" + ev.gold, "#e8c96b", true);
        sfx.pickup();
        break;
      case "sealed":
        sfx.deny();
        break;
      case "snapshot":
        sfx.snapshot();
        addFloat(p.x, p.y, "ЗЛІПОК", "#8ad7f2", true);
        showBanner(ev.overwrote ? "ЗЛІПОК ПЕРЕЗАПИСАНО" : "ЗЛІПОК ЗБЕРЕЖЕНО");
        break;
      case "rewind":
        sfx.rewind();
        effect.floats = [];
        hover = null;
        effect.shakeUntil = now + 420;
        effect.flashUntil = 0;
        pulseClass(wrap, "rewind", 500);
        addFloat(game.player.x, game.player.y, "ВІДКАТ", "#b77be8", true);
        showBanner(ev.scar === false ? "ВІДКАТ · ДРУГА СПРОБА БЕЗ ШРАМУ" : `ВІДКАТ · ПОВЕРХ ${ev.depth} · −3 МАКС. HP`);
        $("log").dataset.forceScroll = "1";
        if (navigator.vibrate) { try { navigator.vibrate([20, 30, 40]); } catch { /* ignore */ } }
        break;
      case "potion":
        if (ev.kind === "heal" && ev.heal > 0) addFloat(p.x, p.y, "+" + ev.heal, "#6be6a5");
        else if (ev.kind === "strength") addFloat(p.x, p.y, "+АТК", "#ffb86c");
        else if (ev.kind === "armor") addFloat(p.x, p.y, "+ЗАХ", "#8ad7f2");
        else if (ev.kind === "ink") addFloat(p.x, p.y, "ЧОРНИЛО", "#b77be8", true);
        sfx.potion();
        break;
      case "fountain":
        if (ev.amount > 0) addFloat(p.x, p.y, "+" + ev.amount, "#8ad7f2");
        sfx.potion();
        break;
      case "descend":
        sfx.stairs();
        didDescend = true;
        showBanner(`ПОВЕРХ ${ev.depth} / ${C.MAX_DEPTH} · ${C.biomeForDepth(ev.depth).name}`);
        $("log").dataset.forceScroll = "1";
        break;
      case "denied":
        sfx.deny();
        break;
      case "win":
        sfx.win();
        break;
      case "dead":
        sfx.dead();
        break;
    }
  }
  if (game.player.hp !== hpBefore && game.player.hp < hpBefore) { /* flash handled above */ }
  if (didDescend) {
    effect.floats = [];
    hover = null;
  }
  void hpBefore;
}

function act(fn) {
  if (!game || phase !== "play" || game.status !== "playing") return;
  updateCamera();
  let events;
  try { events = fn(); } catch (err) { console.error(err); return; }
  if (!events) events = [];
  processEvents(events);
  updateHUD();
  renderLog();
  drawMinimap();
  if (game.status !== "playing") { scheduleEnd(); return; }
  if (phase === "play" && game.pageChoices && game.pageChoices.length) showPageChoices();
}

/* ---------- start / end / overlays ---------- */
function hideOverlay(el) { el.hidden = true; }
function showOverlay(el) { el.hidden = false; }

function startRun(seed) {
  clearTimeout(endTimer);
  game = C.newGame(seed, { archive: meta.archive, keepPage: meta.keepPage }, selectedClass);
  phase = "play";
  effect = { floats: [], flashUntil: 0, shakeUntil: 0 };
  hover = null;
  hideOverlay($("startOverlay"));
  hideOverlay($("endOverlay"));
  hideOverlay($("helpOverlay"));
  hideOverlay($("pageOverlay"));
  $("log").dataset.forceScroll = "1";
  setURL(game.seedStr);
  fitCanvas();
  updateHUD();
  renderLog();
  showBanner(`ПОВЕРХ 1 / ${C.MAX_DEPTH}`);
  sfx.start();
}

function newSeed() { return (Math.floor(Math.random() * 0xffffffff) >>> 0).toString(36); }

function scheduleEnd() {
  phase = "ending";
  clearTimeout(endTimer);
  endTimer = setTimeout(() => {
    phase = "end";
    showEnd();
  }, 750);
}

function buildBestLine() {
  if (!best) return "Найкращий результат: ще немає";
  return `Найкращий результат: ${best.score} · поверх ${best.depth}${best.won ? " · Том урятований" : ""}`;
}

function buildStartLine() {
  const parts = [buildBestLine()];
  const known = Object.keys(meta.archive || {}).filter(k => C.ENEMIES[k]).length;
  parts.push(`Картотека: ${known}/${C.ENEMY_COUNT}`);
  const kp = meta.keepPage ? C.PAGES.find(x => x.id === meta.keepPage) : null;
  parts.push(kp ? `стартова сторінка: «${kp.name}»` : "сторінка в Архіві: не обрана");
  return parts.join(" · ");
}

/* ---------- class picker ---------- */
function buildClassPicker() {
  const box = $("classPicker");
  box.innerHTML = "";
  for (const id of Object.keys(C.CLASSES)) {
    const cls = C.CLASSES[id];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "class-card" + (id === selectedClass ? " selected" : "");
    b.dataset.class = id;
    const spr = CLASS_SPR[cls.sprite] || SPR.rat;
    const c = cloneSprite(spr, 40);
    c.setAttribute("aria-hidden", "true");
    b.appendChild(c);
    const nm = document.createElement("span"); nm.className = "cc-name"; nm.textContent = cls.name; b.appendChild(nm);
    const st = document.createElement("span"); st.className = "cc-stats"; st.textContent = `HP ${cls.hp} · АТК ${cls.atk} · ЗАХ ${cls.def}${cls.fovBonus ? " · +" + cls.fovBonus + " зір" : ""}`; b.appendChild(st);
    b.title = cls.ability.desc;
    b.addEventListener("click", () => {
      selectedClass = id;
      saveValue(STORE_CLASS, id);
      for (const el of box.querySelectorAll(".class-card")) el.classList.toggle("selected", el.dataset.class === id);
      updateClassDetail();
      sfx.page();
    });
    box.appendChild(b);
  }
  updateClassDetail();
}
function updateClassDetail() {
  const cls = C.CLASSES[selectedClass] || C.CLASSES.archivist;
  $("classDetail").innerHTML = `<b>${escapeHtml(cls.name)}</b> — ${escapeHtml(cls.title)}. Здібність «${escapeHtml(cls.ability.name)}» <kbd>F</kbd> (перезарядка ${cls.ability.cd}): ${escapeHtml(cls.ability.desc)}`;
}

/* ---------- archival pages overlay ---------- */
function showPageChoices() {
  if (!game || !game.pageChoices || !game.pageChoices.length) return;
  phase = "choose";
  const wrapEl = $("pageChoices");
  wrapEl.innerHTML = "";
  game.pageChoices.forEach((id, i) => {
    const pg = C.PAGES.find(x => x.id === id);
    if (!pg) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "page-card";
    b.style.setProperty("--pc", pg.color);
    b.innerHTML = `<span class="pg-num">${i + 1}</span><span class="pg-glyph">${pg.glyph}</span><span class="pg-name">${escapeHtml(pg.name)}</span><span class="pg-desc">${escapeHtml(pg.desc)}</span>`;
    b.addEventListener("click", () => choosePageIndex(i));
    wrapEl.appendChild(b);
  });
  showOverlay($("pageOverlay"));
  updateHUD();
}

function choosePageIndex(i) {
  if (phase !== "choose" || !game) return;
  const events = C.choosePage(game, i);
  processEvents(events);
  hideOverlay($("pageOverlay"));
  phase = "play";
  if (events.some(e => e.type === "page")) {
    sfx.page();
    addFloat(game.player.x, game.player.y, "СТОРІНКА", "#e8c96b", true);
    showBanner("СТОРІНКУ ВШИТО В ЗАБІГ");
  }
  updateHUD();
  renderLog();
  drawMinimap();
}

function showEnd() {
  if (!game) return;
  const won = game.status === "won";
  const st = game.stats;
  $("endKicker").textContent = won ? "Останній Том урятований" : `забіг обірвано на поверсі ${game.depth}`;
  $("endTitle").innerHTML = won ? 'АРХІВ<br><span class="accent">УРЯТОВАНО</span>' : "ТИ ПАВ";
  $("endText").textContent = won
    ? "Ти пройшла крізь дванадцять поверхів гнилі, здолала трьох босів і винесла Останній Том. Пам'ять витримала — і ти теж."
    : `Гниль перемогла на ${game.depth}-му поверсі. Останній Том лишився внизу, але наступний щур уже прокидається.`;
  const sc = C.score(game);
  $("endScore").textContent = String(sc);
  $("endDepth").textContent = `${game.depth}/${C.MAX_DEPTH}`;
  $("endKills").textContent = String(st.kills);
  $("endGold").textContent = String(game.player.gold);
  $("endLevel").textContent = String(game.player.level);
  $("endSteps").textContent = String(game.turn);
  const record = { score: sc, depth: game.depth, won, seed: game.seedStr };
  const isRecord = !best || sc > best.score;
  if (isRecord) { best = record; saveBest(record); }
  $("endBest").textContent = isRecord ? `★ Новий рекорд: ${sc}!` : buildBestLine();
  $("shareNote").textContent = "Enter — ще раз · M — звук";
  // persist discovered species, offer to archive one page for future runs
  meta.archive = { ...meta.archive, ...game.archive };
  saveMeta();
  renderKeepSection();
  showOverlay($("endOverlay"));
}

function renderKeepSection() {
  const sec = $("keepSection"), box = $("keepPages"), note = $("keepNote");
  const owned = (game && game.pages) ? game.pages : [];
  box.innerHTML = "";
  if (!owned.length) { sec.hidden = true; return; }
  sec.hidden = false;
  for (const id of owned) {
    const pg = C.PAGES.find(x => x.id === id);
    if (!pg) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "keep-page" + (meta.keepPage === id ? " selected" : "");
    b.dataset.page = id;
    b.title = pg.desc;
    b.innerHTML = `<span class="kp-glyph" style="color:${pg.color}">${pg.glyph}</span><span>${escapeHtml(pg.name)}</span>`;
    b.addEventListener("click", () => {
      meta.keepPage = id;
      saveMeta();
      for (const el of box.querySelectorAll(".keep-page")) el.classList.toggle("selected", el.dataset.page === id);
      note.textContent = `Збережено в Архів: «${pg.name}» — діятиме зі старту наступного забігу.`;
    });
    box.appendChild(b);
  }
  const cur = meta.keepPage ? C.PAGES.find(x => x.id === meta.keepPage) : null;
  note.textContent = cur
    ? `Зараз в Архіві: «${cur.name}». Обери іншу, щоб замінити.`
    : "Обери одну сторінку — вона діятиме на старті наступних забігів.";
}

async function shareResult() {
  if (!game) return;
  const sc = C.score(game);
  const url = new URL(location.href);
  url.searchParams.set("seed", game.seedStr);
  const text = `«Глибини Архіву»: ${game.status === "won" ? "Останній Том урятовано" : `загинув(ла) на ${game.depth}-му поверсі`} · рахунок ${sc} · рівень ${game.player.level} · вбито ${game.stats.kills} · насіння ${game.seedStr}. Спробуй: ${url.toString()}`;
  let ok = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; } } catch { ok = false; }
  if (!ok) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    } catch { ok = false; }
  }
  $("shareNote").textContent = ok ? "Скопійовано — надішли другу." : text;
}

function toggleMute() {
  muted = !muted;
  saveValue(STORE_MUTE, muted ? "1" : "0");
  $("muteBtn").textContent = muted ? "×" : "♪";
  $("muteBtn").setAttribute("aria-pressed", muted ? "true" : "false");
}

function openHelp() { if (phase === "play") phase = "pause"; showOverlay($("helpOverlay")); }
function closeHelp() {
  hideOverlay($("helpOverlay"));
  if (game && game.status === "playing" && phase === "pause") phase = "play";
}

/* ---------- input: keyboard ---------- */
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
  Numpad7: [-1, -1], Numpad8: [0, -1], Numpad9: [1, -1],
  Numpad4: [-1, 0], Numpad6: [1, 0],
  Numpad1: [-1, 1], Numpad2: [0, 1], Numpad3: [1, 1],
  Home: [-1, -1], PageUp: [1, -1], End: [-1, 1], PageDown: [1, 1]
};
const WAIT_KEYS = new Set(["Space", "Period", "Numpad5", "NumpadDecimal"]);
const POTION_KEYS = { Digit1: "heal", Digit2: "strength", Digit3: "armor", Digit4: "ink" };

document.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  const code = e.code;

  if (!$("helpOverlay").hidden) {
    if (code === "Escape" || code === "KeyH" || code === "Enter" || code === "Space") { e.preventDefault(); closeHelp(); }
    return;
  }
  if (code === "KeyM") { e.preventDefault(); toggleMute(); return; }
  if (code === "KeyH" || (e.key === "?" && !e.ctrlKey && !e.metaKey)) {
    e.preventDefault();
    if (phase === "start") showOverlay($("helpOverlay"));
    else if (phase === "play") openHelp();
    else if (phase === "pause") closeHelp();
    return;
  }
  if (phase === "choose") {
    if (code === "Digit1" || code === "Numpad1") { e.preventDefault(); choosePageIndex(0); }
    else if (code === "Digit2" || code === "Numpad2") { e.preventDefault(); choosePageIndex(1); }
    return;
  }
  if (phase === "start") {
    if (code === "Enter" || code === "Space") { e.preventDefault(); startRun(game.seedStr); }
    return;
  }
  if (phase === "end") {
    if (code === "Enter" || code === "Space") { e.preventDefault(); startRun(newSeed()); }
    return;
  }
  if (phase !== "play") return;

  if (KEY_DIRS[code]) {
    e.preventDefault();
    const [dx, dy] = KEY_DIRS[code];
    act(() => C.movePlayer(game, dx, dy));
    return;
  }
  if (WAIT_KEYS.has(code)) {
    e.preventDefault();
    act(() => C.waitTurn(game));
    return;
  }
  if (POTION_KEYS[code]) {
    e.preventDefault();
    act(() => C.usePotion(game, POTION_KEYS[code]));
    return;
  }
  if (code === "KeyX") {
    e.preventDefault();
    act(() => C.saveSnapshot(game));
    return;
  }
  if (code === "KeyF") {
    e.preventDefault();
    act(() => C.useAbility(game));
  }
});

/* ---------- input: pointer on canvas (click-to-move + hover) ---------- */
function eventToTile(e) {
  const rect = mapCanvas.getBoundingClientRect();
  const sx = camera.w / rect.width;
  const sy = camera.h / rect.height;
  const px = (e.clientX - rect.left) * sx + camera.x;
  const py = (e.clientY - rect.top) * sy + camera.y;
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= C.W || ty >= C.H) return null;
  return { x: tx, y: ty };
}

mapCanvas.addEventListener("pointerdown", (e) => {
  if (phase !== "play" || !game || game.status !== "playing") return;
  const t = eventToTile(e);
  if (!t) return;
  const i = C.idx(t.x, t.y);
  if (!game.visible.has(i) && !game.seen.has(i)) return;
  e.preventDefault();
  act(() => C.stepToward(game, t.x, t.y));
});

mapCanvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || phase !== "play") { hover = null; return; }
  hover = eventToTile(e);
});
mapCanvas.addEventListener("pointerleave", () => { hover = null; });

/* ---------- input: touch buttons & overlay buttons ---------- */
for (const btn of document.querySelectorAll(".dpad button, .qbtn")) {
  btn.addEventListener("click", () => {
    if (phase !== "play") return;
    if (btn.dataset.potion) act(() => C.usePotion(game, btn.dataset.potion));
    else {
      const dx = Number(btn.dataset.dx), dy = Number(btn.dataset.dy);
      act(() => C.movePlayer(game, dx, dy));
    }
  });
}
$("startBtn").addEventListener("click", () => startRun(game.seedStr));
$("startHelpBtn").addEventListener("click", () => { showOverlay($("helpOverlay")); });
$("helpBtn").addEventListener("click", () => {
  if (!$("helpOverlay").hidden) closeHelp();
  else if (phase === "play") openHelp();
  else showOverlay($("helpOverlay"));
});
$("closeHelpBtn").addEventListener("click", closeHelp);
$("helpOverlay").addEventListener("click", (e) => { if (e.target === $("helpOverlay")) closeHelp(); });
$("muteBtn").addEventListener("click", toggleMute);
$("snapshotBtn").addEventListener("click", () => act(() => C.saveSnapshot(game)));
$("qSnapshot").addEventListener("click", () => act(() => C.saveSnapshot(game)));
$("abilityBtn").addEventListener("click", () => act(() => C.useAbility(game)));
$("qAbility").addEventListener("click", () => act(() => C.useAbility(game)));
$("againBtn").addEventListener("click", () => startRun(newSeed()));
$("sameSeedBtn").addEventListener("click", () => startRun(game.seedStr));
$("shareBtn").addEventListener("click", shareResult);
window.addEventListener("resize", () => { fitCanvas(); });
if (window.ResizeObserver) {
  const ro = new ResizeObserver(() => fitCanvas());
  ro.observe(wrap);
}

/* ---------- boot ---------- */
function boot() {
  muted = loadNumber(STORE_MUTE, "0") === "1";
  const savedClass = loadNumber(STORE_CLASS, "archivist");
  selectedClass = C.CLASSES[savedClass] ? savedClass : "archivist";
  $("muteBtn").textContent = muted ? "×" : "♪";
  $("muteBtn").setAttribute("aria-pressed", muted ? "true" : "false");
  best = loadBest();
  meta = loadMeta();
  buildSidePanels();
  buildLegends();
  buildClassPicker();
  $("startBest").textContent = buildStartLine();

  const seedParam = getSeedFromURL();
  game = C.newGame(seedParam || randomSeed(), { archive: meta.archive, keepPage: meta.keepPage }, selectedClass);
  phase = "start";
  fitCanvas();
  updateHUD();
  renderLog();
  drawMinimap();
  // Always show the start screen so the player can pick a class, even with ?seed= links.
  showOverlay($("startOverlay"));
  // main render loop (map + floating text + hover)
  function loop(time) {
    if (game) drawGame(time);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

boot();

// Read-only debug hook for automated smoke checks / QA scripts.
window.DeepArchive = {
  version: "3.2.0",
  snapshot() { return game ? C.snapshot(game) : null; }
};
