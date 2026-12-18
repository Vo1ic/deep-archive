/* ГЛИБИНИ АРХІВУ — generated bundle. Edit js/core.js and js/main.js, then run: node tools/build.mjs */
(function () {
"use strict";
/* ГЛИБИНИ АРХІВУ — core roguelike logic. Pure JS, no DOM, deterministic per seed. */

const W = 34;
const H = 22;
const MAX_DEPTH = 8;
const FOV_RADIUS = 8;

const T = { WALL: 0, FLOOR: 1, STAIRS: 2, FOUNTAIN: 3 };

const POTIONS = {
  heal:     { key: "heal",     name: "Настій життя",   desc: "Відновлює 12 HP",       hotkey: "1" },
  strength: { key: "strength", name: "Сік сили",       desc: "Назавжди +1 до атаки",  hotkey: "2" },
  armor:    { key: "armor",    name: "Відвар броні",   desc: "Назавжди +1 до захисту", hotkey: "3" }
};

const ENEMIES = {
  worm:   { kind: "worm",   name: "Хробак",           hp: 6,  atk: 3, def: 0, xp: 3,  aggro: 6 },
  moth:   { kind: "moth",   name: "Міль",             hp: 5,  atk: 3, def: 0, xp: 4,  aggro: 7 },
  spore:  { kind: "spore",  name: "Споровик",         hp: 9,  atk: 4, def: 1, xp: 6,  aggro: 6 },
  wraith: { kind: "wraith", name: "Чорнильна тінь",   hp: 12, atk: 5, def: 1, xp: 9,  aggro: 7 },
  golem:  { kind: "golem",  name: "Пилоголем",        hp: 22, atk: 7, def: 2, xp: 15, aggro: 6 },
  boss:   { kind: "boss",   name: "Пліснявий Патріарх", hp: 70, atk: 11, def: 3, xp: 60, aggro: 14 }
};

const WEAPONS = [
  { tier: 1, name: "Зламана лінійка",  bonus: 1 },
  { tier: 2, name: "Сталевий корінець", bonus: 2 },
  { tier: 3, name: "Різак палітурника", bonus: 3 },
  { tier: 4, name: "Голка вартового",   bonus: 4 },
  { tier: 5, name: "Скалка титана",     bonus: 5 }
];

const ARMORS = [
  { tier: 1, name: "Картонна палітурка",     bonus: 1 },
  { tier: 2, name: "Шкіряний футляр",        bonus: 2 },
  { tier: 3, name: "Кольчужна обкладинка",   bonus: 3 },
  { tier: 4, name: "Лати з фольги",          bonus: 4 },
  { tier: 5, name: "Панцир переплетінь",     bonus: 5 }
];

const PAGES = [
  { id: "hp",     glyph: "♥", name: "Шкіра палітурника", desc: "+8 макс. HP і +8 HP одразу.", color: "#6be6a5" },
  { id: "atk",    glyph: "⚔", name: "Точило", desc: "+1 до атаки.", color: "#f2e8c9" },
  { id: "def",    glyph: "⛨", name: "Щитень", desc: "+1 до захисту.", color: "#8ad7f2" },
  { id: "heal",   glyph: "✚", name: "Поживний настій", desc: "Настої життя лікують на +5 HP (12 → 17).", color: "#6be6a5" },
  { id: "crit",   glyph: "◈", name: "Гостре око", desc: "Шанс критичного удару +10% (10% → 20%).", color: "#e8c96b" },
  { id: "tape",   glyph: "▣", name: "Запасна котушка", desc: "+1 котушка зліпка одразу.", color: "#8ad7f2" },
  { id: "quiet",  glyph: "≈", name: "Тихий крок", desc: "Гниль помічає тебе на 2 клітинки пізніше.", color: "#c7d3c0" },
  { id: "hunter", glyph: "✦", name: "Мисливець за гниллю", desc: "Записи Картотеки дають +2 шкоди (1 → 3) по записаних видах.", color: "#b77be8" },
  { id: "second", glyph: "↺", name: "Друга спроба", desc: "Наступний відкат зліпка не лишить шраму.", color: "#ffb86c" }
];

function applyPage(state, page) {
  const p = state.player;
  if (page.id === "hp") { p.maxhp += 8; p.hp += 8; }
  else if (page.id === "atk") p.atkBase += 1;
  else if (page.id === "def") p.defBase += 1;
  else if (page.id === "heal") p.healBonus = (p.healBonus || 0) + 5;
  else if (page.id === "crit") p.critBonus = (p.critBonus || 0) + 0.10;
  else if (page.id === "tape") p.tapes = (p.tapes || 0) + 1;
  else if (page.id === "quiet") p.stealthBonus = (p.stealthBonus || 0) + 2;
  else if (page.id === "hunter") p.hunterBonus = (p.hunterBonus || 0) + 2;
  else if (page.id === "second") p.freeRewind = true;
}

function rollPageChoices(state) {
  const avail = PAGES.map(pg => pg.id).filter(id => !(state.pages || []).includes(id));
  const out = [];
  while (out.length < 2 && avail.length) {
    const i = Math.floor(state.rng() * avail.length) % avail.length;
    out.push(avail.splice(i, 1)[0]);
  }
  return out;
}

function choosePage(state, index) {
  const events = [];
  if (state.status !== "playing") return events;
  const choices = state.pageChoices || [];
  if (index < 0 || index >= choices.length) return events;
  const id = choices[index];
  const page = PAGES.find(pg => pg.id === id);
  if (!page) return events;
  if (!state.pages) state.pages = [];
  if (state.pages.includes(id)) { state.pageChoices = []; return events; }
  state.pageChoices = [];
  applyPage(state, page);
  state.pages.push(id);
  log(state, `Сторінка «${page.name}»: ${page.desc}`, "story");
  events.push({ type: "page", id, name: page.name, desc: page.desc, color: page.color, glyph: page.glyph });
  return events;
}

const DIRS8 = [
  [-1, -1], [0, -1], [1, -1],
  [-1,  0],          [1,  0],
  [-1,  1], [0,  1], [1,  1]
];
const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function idx(x, y) { return y * W + x; }
function inBounds(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
function chebyshev(ax, ay, bx, by) { return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); }

/* ---------- rng ---------- */
function hashSeed(seed) {
  const s = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

function makeRng(seedNum) {
  let a = seedNum >>> 0;
  const rng = function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.getState = () => a >>> 0;
  rng.setState = (v) => { a = v >>> 0; };
  return rng;
}

function randInt(rng, min, max) { return min + Math.floor(rng() * (max - min + 1)); }

/* ---------- helpers ---------- */
function tileAt(state, x, y) {
  if (!inBounds(x, y)) return T.WALL;
  return state.tiles[idx(x, y)];
}

function walkable(state, x, y) {
  return inBounds(x, y) && state.tiles[idx(x, y)] !== T.WALL;
}

function enemyAt(state, x, y, ignore) {
  for (const e of state.enemies) {
    if (e !== ignore && e.hp > 0 && e.x === x && e.y === y) return e;
  }
  return null;
}

function getAttack(player) { return player.atkBase + player.weapon.bonus; }
function getDefense(player) { return player.defBase + player.armor.bonus; }
function xpToNext(level) { return 14 * level; }

function score(state) {
  const won = state.status === "won" ? 500 : 0;
  return state.player.gold + state.stats.kills * 5 + (state.depth - 1) * 30 + state.player.level * 15 + won;
}

function log(state, text, cls) {
  state.log.push({ text, cls: cls || "dim", depth: state.depth, turn: state.turn });
  if (state.log.length > 120) state.log.splice(0, state.log.length - 120);
}

/* ---------- game setup ---------- */
function newGame(seed, meta) {
  const seedStr = seed === undefined || seed === null || seed === "" ? String(Math.floor(Math.random() * 1e9)) : String(seed);
  const knownArchive = {};
  if (meta && meta.archive) {
    for (const k of Object.keys(meta.archive)) if (ENEMIES[k]) knownArchive[k] = true;
  }
  const rng = makeRng(hashSeed(seedStr));
  const state = {
    seedStr,
    rng,
    width: W,
    height: H,
    maxDepth: MAX_DEPTH,
    depth: 0,
    tiles: [],
    rooms: [],
    seen: new Set(),
    visible: new Set(),
    enemies: [],
    items: [],
    status: "playing",
    turn: 0,
    log: [],
    snapshot: null,
    archive: knownArchive,
    pages: [],
    pageChoices: [],
    stats: { kills: 0, potionsUsed: 0, goldCollected: 0, floorsCleared: 0, damageTaken: 0, rewinds: 0 },
    player: {
      x: 0, y: 0,
      hp: 28, maxhp: 28,
      level: 1, xp: 0,
      atkBase: 4, defBase: 0,
      gold: 0,
      tapes: 1,
      healBonus: 0, critBonus: 0, stealthBonus: 0, hunterBonus: 0, freeRewind: false,
      weapon: { ...WEAPONS[0] },
      armor: { name: "Фартух архівіста", bonus: 0, tier: 0 },
      potions: { heal: 1, strength: 0, armor: 0 }
    }
  };
  state.luck = { lastFountainHeal: 12 };
  generateFloor(state, 1);
  if (meta && meta.keepPage) {
    const pg = PAGES.find(x => x.id === meta.keepPage);
    if (pg) {
      applyPage(state, pg);
      state.pages.push(pg.id);
      log(state, `З архіву: сторінка «${pg.name}» діє зі старту.`, "story");
    }
  }
  log(state, "Ти — щур-архівіст. Унизу, на 8-му поверсі, гниль тримає Останній Том.", "story");
  log(state, "Крок за кроком спускайся, бий гниль і не дай їй забрати тебе.", "dim");
  return state;
}

/* ---------- dungeon generation ---------- */
function roomOverlaps(a, b) {
  return !(a.x + a.w + 1 < b.x || b.x + b.w + 1 < a.x || a.y + a.h + 1 < b.y || b.y + b.h + 1 < a.y);
}

function carveH(state, x0, x1, y) {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) state.tiles[idx(x, y)] = T.FLOOR;
}
function carveV(state, y0, y1, x) {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) state.tiles[idx(x, y)] = T.FLOOR;
}
function carveCorridor(state, a, b) {
  if (state.rng() < 0.5) { carveH(state, a.x, b.x, a.y); carveV(state, a.y, b.y, b.x); }
  else { carveV(state, a.y, b.y, a.x); carveH(state, a.x, b.x, b.y); }
}

function buildLayout(state) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const tiles = new Array(W * H).fill(T.WALL);
    const rooms = [];
    const target = randInt(state.rng, 6, 8);
    let tries = 0;
    while (rooms.length < target && tries < 260) {
      tries++;
      const w = randInt(state.rng, 4, 9);
      const h = randInt(state.rng, 3, 6);
      const x = randInt(state.rng, 1, W - w - 1);
      const y = randInt(state.rng, 1, H - h - 1);
      const room = { x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) };
      if (rooms.some(r => roomOverlaps(r, room))) continue;
      rooms.push(room);
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) tiles[idx(xx, yy)] = T.FLOOR;
    }
    if (rooms.length < 4) continue;
    state.tiles = tiles;
    // chain-connect rooms so everything is reachable
    for (let i = 1; i < rooms.length; i++) carveCorridor(state, rooms[i - 1], rooms[i]);
    // a few loops for less linear layouts
    const loops = 1 + Math.floor(state.rng() * Math.max(1, rooms.length / 3));
    for (let i = 0; i < loops; i++) {
      const a = rooms[randInt(state.rng, 0, rooms.length - 1)];
      const b = rooms[randInt(state.rng, 0, rooms.length - 1)];
      if (a !== b) carveCorridor(state, a, b);
    }
    state.rooms = rooms;
    return true;
  }
  return false;
}

function bfsDist(state, sx, sy, diag) {
  const dist = new Int16Array(W * H).fill(-1);
  if (!walkable(state, sx, sy)) return dist;
  const q = [idx(sx, sy)];
  dist[idx(sx, sy)] = 0;
  for (let head = 0; head < q.length; head++) {
    const cur = q[head];
    const cx = cur % W, cy = (cur - cx) / W;
    const dirs = diag ? DIRS8 : DIRS4;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (!walkable(state, nx, ny)) continue;
      if (dx !== 0 && dy !== 0) {
        if (!walkable(state, cx + dx, cy) || !walkable(state, cx, cy + dy)) continue;
      }
      const ni = idx(nx, ny);
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      q.push(ni);
    }
  }
  return dist;
}

function reachableCount(state, sx, sy) {
  const dist = bfsDist(state, sx, sy, false);
  let n = 0;
  for (let i = 0; i < W * H; i++) if (dist[i] >= 0) n++;
  return n;
}

function floorTileCount(state) {
  let n = 0;
  for (let i = 0; i < W * H; i++) if (state.tiles[i] !== T.WALL) n++;
  return n;
}

function roomInterior(room) {
  const out = [];
  for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) out.push({ x, y });
  return out;
}

function pickRoomTile(state, room, occupied, exclude) {
  const cells = roomInterior(room).filter(c =>
    !occupied.has(idx(c.x, c.y)) &&
    !(exclude && exclude.some(e => e.x === c.x && e.y === c.y)) &&
    state.tiles[idx(c.x, c.y)] === T.FLOOR
  );
  if (!cells.length) return null;
  return cells[Math.floor(state.rng() * cells.length)];
}

function pickEnemyKind(depth, rng) {
  const r = rng();
  if (depth <= 2) return r < 0.6 ? "worm" : "moth";
  if (depth <= 4) return r < 0.3 ? "worm" : r < 0.58 ? "moth" : "spore";
  if (depth <= 6) return r < 0.12 ? "worm" : r < 0.27 ? "moth" : r < 0.6 ? "spore" : r < 0.88 ? "wraith" : "golem";
  return r < 0.12 ? "moth" : r < 0.4 ? "spore" : r < 0.76 ? "wraith" : "golem";
}

function makeEnemy(state, kind, x, y, elite) {
  const def = ENEMIES[kind];
  const isElite = !!elite && kind !== "boss";
  if (isElite) {
    return {
      id: state.nextEnemyId++, kind, name: "Елітний " + def.name.toLowerCase(), x, y,
      hp: Math.round(def.hp * 1.6), maxhp: Math.round(def.hp * 1.6), atk: def.atk + 1, def: def.def,
      xp: Math.round(def.xp * 2.2), aggro: def.aggro, awake: false, elite: true,
      shootCd: 0, blinkCd: 0, enraged: false
    };
  }
  return {
    id: state.nextEnemyId++, kind, name: def.name, x, y,
    hp: def.hp, maxhp: def.hp, atk: def.atk, def: def.def, xp: def.xp, aggro: def.aggro, awake: false,
    elite: false, shootCd: 0, blinkCd: 0, enraged: false
  };
}

function placeEnemy(state, kind, occupied, roomPool) {
  const room = roomPool[Math.floor(state.rng() * roomPool.length)];
  const pos = pickRoomTile(state, room, occupied, [{ x: state.player.x, y: state.player.y }]);
  if (!pos) return false;
  occupied.add(idx(pos.x, pos.y));
  const elite = state.depth >= 3 && state.rng() < 0.16;
  state.enemies.push(makeEnemy(state, kind, pos.x, pos.y, elite));
  return true;
}

function generateFloor(state, depth) {
  state.depth = depth;
  state.tiles = [];
  state.rooms = [];
  state.enemies = [];
  state.items = [];
  state.seen = new Set();
  state.visible = new Set();
  state.turn = 0;
  if (!state.nextEnemyId) state.nextEnemyId = 1;

  if (!buildLayout(state)) {
    // extremely unlikely; fall back to a big open room so the run can continue
    state.tiles = new Array(W * H).fill(T.WALL);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) state.tiles[idx(x, y)] = T.FLOOR;
    state.rooms = [{ x: 1, y: 1, w: W - 2, h: H - 2, cx: W >> 1, cy: H >> 1 }];
  }

  const rooms = state.rooms;
  const startRoom = rooms[0];
  state.player.x = startRoom.cx;
  state.player.y = startRoom.cy;
  state.tiles[idx(state.player.x, state.player.y)] = T.FLOOR;

  const occupied = new Set([idx(state.player.x, state.player.y)]);
  const dist = bfsDist(state, state.player.x, state.player.y, false);
  const isFinal = depth === MAX_DEPTH;

  // farthest reachable room center for stairs / boss den
  let farRoom = rooms[0];
  let farDist = -1;
  for (const r of rooms) {
    const d = dist[idx(r.cx, r.cy)];
    if (d > farDist) { farDist = d; farRoom = r; }
  }
  if (isFinal) {
    let bossPos = { x: farRoom.cx, y: farRoom.cy };
    if (bossPos.x === state.player.x && bossPos.y === state.player.y) {
      // walk to farthest single tile
      let best = null, bestD = -1;
      for (let i = 0; i < W * H; i++) if (dist[i] > bestD && state.tiles[i] === T.FLOOR) { bestD = dist[i]; best = i; }
      bossPos = { x: best % W, y: Math.floor(best / W) };
    }
    occupied.add(idx(bossPos.x, bossPos.y));
    const boss = makeEnemy(state, "boss", bossPos.x, bossPos.y);
    boss.awake = true;
    state.enemies.push(boss);
    state.boss = boss;
  } else {
    state.boss = null;
    // stairs on the farthest reachable floor tile inside the farthest room
    let stairsPos = null;
    const farCells = roomInterior(farRoom).filter(c => dist[idx(c.x, c.y)] >= 0 && state.tiles[idx(c.x, c.y)] === T.FLOOR);
    if (farCells.length) {
      farCells.sort((a, b) => dist[idx(b.x, b.y)] - dist[idx(a.x, a.y)]);
      stairsPos = farCells[0];
    } else {
      let best = -1, bestD = -1;
      for (let i = 0; i < W * H; i++) if (dist[i] > bestD && state.tiles[i] === T.FLOOR) { bestD = dist[i]; best = i; }
      stairsPos = { x: best % W, y: Math.floor(best / W) };
    }
    if (stairsPos.x === state.player.x && stairsPos.y === state.player.y) {
      const alt = rooms.find(r => r !== startRoom);
      if (alt) stairsPos = { x: alt.cx, y: alt.cy };
    }
    state.tiles[idx(stairsPos.x, stairsPos.y)] = T.STAIRS;
    occupied.add(idx(stairsPos.x, stairsPos.y));
    state.stairs = { x: stairsPos.x, y: stairsPos.y };
  }

  const enemyRooms = rooms.length > 1 ? rooms.slice(1) : rooms;

  // enemies
  if (isFinal) {
    for (const kind of ["spore", "spore", "wraith", "wraith", "golem", "golem", "moth"]) placeEnemy(state, kind, occupied, enemyRooms);
  } else {
    const count = 4 + depth;
    for (let i = 0; i < count; i++) {
      const kind = pickEnemyKind(depth, state.rng);
      placeEnemy(state, kind, occupied, enemyRooms);
    }
  }

  // items: gold piles
  const goldPiles = 3 + Math.floor(state.rng() * 2);
  for (let i = 0; i < goldPiles; i++) {
    const room = rooms[Math.floor(state.rng() * rooms.length)];
    const pos = pickRoomTile(state, room, occupied);
    if (!pos) continue;
    occupied.add(idx(pos.x, pos.y));
    state.items.push({ x: pos.x, y: pos.y, kind: "gold", amount: randInt(state.rng, 4, 10) + depth * 2 });
  }

  // potions
  const potionCount = isFinal ? 3 : 1 + (state.rng() < 0.55 ? 1 : 0);
  for (let i = 0; i < potionCount; i++) {
    const room = rooms[Math.floor(state.rng() * rooms.length)];
    const pos = pickRoomTile(state, room, occupied);
    if (!pos) continue;
    occupied.add(idx(pos.x, pos.y));
    let kind;
    if (isFinal && i === 0) kind = "heal";
    else {
      const r = state.rng();
      kind = r < 0.68 ? "heal" : r < 0.84 ? "strength" : "armor";
    }
    state.items.push({ x: pos.x, y: pos.y, kind: "potion", potion: kind });
  }

  // tapes: one to start; guaranteed on floors 3 and 6, sometimes elsewhere
  {
    const guaranteed = depth === 3 || depth === 6;
    const chance = depth >= 2 && depth < MAX_DEPTH && state.rng() < 0.35;
    if (guaranteed || chance) {
      const room = rooms[Math.floor(state.rng() * rooms.length)];
      const pos = pickRoomTile(state, room, occupied);
      if (pos) {
        occupied.add(idx(pos.x, pos.y));
        state.items.push({ x: pos.x, y: pos.y, kind: "tape" });
      }
    }
  }

  // one guaranteed equipment upgrade per floor, scaling with depth
  {
    const tier = Math.min(5, 1 + Math.ceil(depth / 2));
    const slot = state.rng() < 0.5 ? "weapon" : "armor";
    const row = (slot === "weapon" ? WEAPONS : ARMORS).find(x => x.tier === tier);
    const room = rooms[Math.floor(state.rng() * rooms.length)];
    const pos = pickRoomTile(state, room, occupied);
    if (pos && row) {
      occupied.add(idx(pos.x, pos.y));
      state.items.push({ x: pos.x, y: pos.y, kind: "gear", slot, name: row.name, bonus: row.bonus, tier });
    }
  }

  // fountain
  const fountainChance = isFinal ? 1 : 0.62;
  if (state.rng() < fountainChance) {
    const room = rooms[Math.floor(state.rng() * Math.max(1, rooms.length - 1))];
    const pos = pickRoomTile(state, room, occupied);
    if (pos) {
      occupied.add(idx(pos.x, pos.y));
      state.tiles[idx(pos.x, pos.y)] = T.FOUNTAIN;
    }
  }

  computeFov(state);
  state.pageChoices = depth >= 2 ? rollPageChoices(state) : [];

  if (depth > 1) {
    log(state, `Поверх ${depth}: ${isFinal ? "тут спить Пліснявий Патріарх із Останнім Томом." : "гниль густішає."}`, "story");
  }
  return state;
}

/* ---------- FOV ---------- */
function losClear(state, x0, y0, x1, y1) {
  let x = x0, y = y0;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < W + H; guard++) {
    if (x === x1 && y === y1) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === x1 && y === y1) return true;
    if (tileAt(state, x, y) === T.WALL) return false;
  }
  return false;
}

function computeFov(state) {
  const vis = new Set();
  const p = state.player;
  vis.add(idx(p.x, p.y));
  state.seen.add(idx(p.x, p.y));
  for (let y = Math.max(0, p.y - FOV_RADIUS); y <= Math.min(H - 1, p.y + FOV_RADIUS); y++) {
    for (let x = Math.max(0, p.x - FOV_RADIUS); x <= Math.min(W - 1, p.x + FOV_RADIUS); x++) {
      const d2 = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
      if (d2 > FOV_RADIUS * FOV_RADIUS + FOV_RADIUS) continue;
      if (losClear(state, p.x, p.y, x, y)) {
        vis.add(idx(x, y));
        state.seen.add(idx(x, y));
      }
    }
  }
  state.visible = vis;
}

/* ---------- events & combat ---------- */
function rollDamage(rng, atk, def, critChance) {
  let base = atk - def + Math.floor(rng() * 2);
  if (base < 1) base = 1;
  const crit = rng() < (critChance === undefined ? 0.1 : critChance);
  return { damage: crit ? base * 2 : base, crit };
}

function gainXp(state, amount, events) {
  const p = state.player;
  p.xp += amount;
  while (p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    p.level++;
    p.maxhp += 5;
    p.hp = Math.min(p.maxhp, p.hp + 7);
    p.atkBase += 1;
    log(state, `Рівень ${p.level}! Макс. HP ${p.maxhp}, атака ${getAttack(p)}.`, "good");
    events.push({ type: "levelup", level: p.level });
  }
}

function killEnemy(state, enemy, events) {
  const i = state.enemies.indexOf(enemy);
  if (i >= 0) state.enemies.splice(i, 1);
  state.stats.kills++;
  events.push({ type: "enemyDies", kind: enemy.kind, x: enemy.x, y: enemy.y, id: enemy.id, xp: enemy.xp, elite: !!enemy.elite });
  log(state, `${enemy.name} розсипався на пил. +${enemy.xp} XP`, "good");
  if (!state.archive[enemy.kind]) {
    state.archive[enemy.kind] = true;
    log(state, `Картотека: ${enemy.name} — запис додано. Шкода по цьому виду +1.`, "story");
    events.push({ type: "archive", kind: enemy.kind, name: enemy.name, x: enemy.x, y: enemy.y });
  }
  gainXp(state, enemy.xp, events);
  if (enemy.kind === "boss") {
    state.status = "won";
    log(state, "Пліснявий Патріарх розпадається! Останній Том у тебе. Архів урятовано.", "story");
    events.push({ type: "win" });
  }
}

function freeTilesNear(state, cx, cy, radius, max) {
  const found = [];
  const occ = new Set([idx(state.player.x, state.player.y)]);
  for (const e of state.enemies) if (e.hp > 0) occ.add(idx(e.x, e.y));
  for (let r = 1; r <= radius && found.length < max; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx, y = cy + dy;
        if (!walkable(state, x, y)) continue;
        const i = idx(x, y);
        if (occ.has(i)) continue;
        occ.add(i);
        found.push({ x, y });
        if (found.length >= max) return found;
      }
    }
  }
  return found;
}

function triggerBossPhase(state, boss, events) {
  boss.enraged = true;
  boss.atk += 2;
  const spots = freeTilesNear(state, boss.x, boss.y, 3, 2);
  for (const spot of spots) {
    const sp = makeEnemy(state, "spore", spot.x, spot.y, false);
    sp.awake = true;
    state.enemies.push(sp);
  }
  log(state, "Пліснявий Патріарх лютиться! Кличе потомство: +2 споровики, +2 атаки.", "story");
  events.push({ type: "bossPhase", x: boss.x, y: boss.y, spawned: spots.length });
}

function playerAttack(state, enemy, events) {
  const p = state.player;
  const archivalBonus = state.archive[enemy.kind] ? 1 + (p.hunterBonus || 0) : 0;
  const critChance = 0.1 + (p.critBonus || 0);
  const r = rollDamage(state.rng, getAttack(p) + archivalBonus, enemy.def, critChance);
  enemy.hp -= r.damage;
  events.push({ type: "playerAttack", damage: r.damage, crit: r.crit, id: enemy.id, x: enemy.x, y: enemy.y, targetKind: enemy.kind });
  if (enemy.hp <= 0) {
    log(state, `Ти б'єш ${enemy.name.toLowerCase()}: −${r.damage}${r.crit ? " КРИТ!" : ""} — вбито!`, "good");
    killEnemy(state, enemy, events);
  } else {
    enemy.awake = true;
    log(state, `Ти б'єш ${enemy.name.toLowerCase()}: −${r.damage}${r.crit ? " КРИТ!" : ""} (у нього ${enemy.hp}/${enemy.maxhp} HP)`, r.crit ? "good" : "meh");
    if (enemy.kind === "boss" && !enemy.enraged && enemy.hp <= enemy.maxhp * 0.5) {
      triggerBossPhase(state, enemy, events);
    }
  }
}

function hurtPlayer(state, amount, events, sourceLabel) {
  const p = state.player;
  p.hp -= amount;
  state.stats.damageTaken += amount;
  log(state, `${sourceLabel}: −${amount} (у тебе ${Math.max(0, p.hp)}/${p.maxhp} HP)`, "bad");
  if (p.hp <= 0) {
    p.hp = 0;
    if (state.snapshot) {
      const snap = state.snapshot;
      log(state, "Ти падаєш… але зліпок горить і повертає тебе.", "story");
      restoreSnapshot(state, snap);
      const np = state.player;
      let scarred = true;
      if (np.freeRewind) { np.freeRewind = false; scarred = false; }
      if (scarred) {
        np.maxhp = Math.max(12, np.maxhp - 3);
        np.hp = Math.min(np.hp, np.maxhp);
      }
      state.stats.rewinds = (state.stats.rewinds || 0) + 1;
      log(state, `ВІДКАТ: поверх ${state.depth}, ${np.hp}/${np.maxhp} HP.${scarred ? " Шрам: −3 макс. HP." : " Друга спроба: без шраму."}`, "warn");
      events.push({ type: "rewind", depth: state.depth, hp: np.hp, maxhp: np.maxhp, scar: scarred });
      state._skipEnemyTurn = true;
      return "rewind";
    }
    state.status = "dead";
    log(state, "Ти падаєш у пил. Архів лишився без вартового.", "story");
    events.push({ type: "dead" });
    return "dead";
  }
  return "ok";
}

function enemyAttack(state, enemy, events) {
  const p = state.player;
  const r = rollDamage(state.rng, enemy.atk, getDefense(p));
  events.push({ type: "enemyAttack", damage: r.damage, crit: r.crit, id: enemy.id, x: enemy.x, y: enemy.y, kind: enemy.kind });
  hurtPlayer(state, r.damage, events, `${enemy.name} б'є тебе${r.crit ? " КРИТ!" : ""}`);
}

/* ---------- enemy AI ---------- */
function enemyTurn(state, events) {
  const p = state.player;
  if (state.status !== "playing") return;
  const dist = bfsDist(state, p.x, p.y, false);
  const stealth = p.stealthBonus || 0;
  const order = state.enemies.slice();
  for (const e of order) {
    if (state.status !== "playing") break;
    if (e.hp <= 0) continue;
    if (state.enemies.indexOf(e) === -1) continue;
    const ed = chebyshev(e.x, e.y, p.x, p.y);
    if (!e.awake) {
      const wakeRange = Math.max(2, e.aggro - stealth);
      if (ed <= wakeRange) {
        e.awake = true;
        if (state.visible.has(idx(e.x, e.y))) log(state, `${e.name} помітив тебе.`, "warn");
      } else continue;
    }

    // Чорнильна тінь: миготить крізь тіні ближче до гравця
    if (e.kind === "wraith") {
      if (e.blinkCd > 0) e.blinkCd--;
      else if (ed >= 2 && ed <= 7) {
        const spots = freeTilesNear(state, p.x, p.y, 2, 12);
        if (spots.length) {
          const spot = spots[Math.floor(state.rng() * spots.length) % spots.length];
          e.x = spot.x; e.y = spot.y;
          e.blinkCd = 4;
          if (state.visible.has(idx(p.x, p.y))) log(state, `${e.name} миготить крізь тіні.`, "warn");
          events.push({ type: "enemyBlink", id: e.id, x: e.x, y: e.y, kind: e.kind });
          continue;
        }
      }
    }

    // Споровик: жбурляє спору на відстані 2–4 клітинки
    if (e.kind === "spore") {
      if (e.shootCd > 0) e.shootCd--;
      if (ed > 1 && ed <= 4 && losClear(state, e.x, e.y, p.x, p.y) && e.shootCd <= 0) {
        const r = rollDamage(state.rng, Math.max(1, e.atk - 1), getDefense(p));
        events.push({ type: "enemyAttack", ranged: true, damage: r.damage, crit: r.crit, id: e.id, x: e.x, y: e.y, kind: e.kind });
        e.shootCd = 3;
        hurtPlayer(state, r.damage, events, `${e.name} жбурляє спору${r.crit ? " КРИТ!" : ""}`);
        if (state._skipEnemyTurn) { delete state._skipEnemyTurn; return; }
        if (state.status !== "playing") break;
        continue;
      }
    }

    const steps = e.kind === "moth" ? 2 : 1;
    for (let st = 0; st < steps; st++) {
      const edNow = chebyshev(e.x, e.y, p.x, p.y);
      if (edNow <= 1) {
        const dx = p.x - e.x, dy = p.y - e.y;
        const diagonalBlocked = dx !== 0 && dy !== 0 && (!walkable(state, e.x + dx, e.y) || !walkable(state, e.x, e.y + dy));
        if (!diagonalBlocked) {
          enemyAttack(state, e, events);
          if (state._skipEnemyTurn) { delete state._skipEnemyTurn; return; }
          break;
        }
      }
      const curD = dist[idx(e.x, e.y)];
      if (curD < 0) break;
      const options = [];
      let minD = curD;
      for (const [dx, dy] of DIRS4) {
        const nx = e.x + dx, ny = e.y + dy;
        if (!walkable(state, nx, ny)) continue;
        if (nx === p.x && ny === p.y) continue;
        if (enemyAt(state, nx, ny, e)) continue;
        const d = dist[idx(nx, ny)];
        if (d < 0) continue;
        if (d < minD) { minD = d; options.length = 0; options.push({ x: nx, y: ny }); }
        else if (d === minD) options.push({ x: nx, y: ny });
      }
      if (!options.length) break;
      const pick = options[Math.floor(state.rng() * options.length) % options.length];
      e.x = pick.x; e.y = pick.y;
      events.push({ type: "enemyMove", id: e.id, x: e.x, y: e.y, kind: e.kind });
    }
  }
}

/* ---------- pickups & tiles ---------- */
function pickupAt(state, x, y, events) {
  const p = state.player;
  const here = state.items.filter(it => it.x === x && it.y === y);
  if (!here.length) return;
  for (const it of here) {
    if (it.kind === "gold") {
      p.gold += it.amount;
      state.stats.goldCollected += it.amount;
      log(state, `Знайдено +${it.amount} металу.`, "good");
      events.push({ type: "pickup", kind: "gold", amount: it.amount, x, y });
    } else if (it.kind === "potion") {
      p.potions[it.potion]++;
      const def = POTIONS[it.potion];
      log(state, `Підібрано: ${def.name} (тепер ×${p.potions[it.potion]}).`, "good");
      events.push({ type: "pickup", kind: "potion", potion: it.potion, x, y });
    } else if (it.kind === "tape") {
      p.tapes++;
      log(state, `Підібрано котушку зліпка (тепер ×${p.tapes}). [X] — зробити зліпок.`, "good");
      events.push({ type: "pickup", kind: "tape", tapes: p.tapes, x, y });
    } else if (it.kind === "gear") {
      if (it.slot === "weapon") {
        if (it.bonus > p.weapon.bonus) {
          const old = p.weapon;
          p.weapon = { name: it.name, bonus: it.bonus, tier: it.tier };
          log(state, `Екіпіровано: ${it.name} (+${it.bonus} атака). Було: ${old.name}.`, "good");
          events.push({ type: "equip", slot: "weapon", name: it.name, bonus: it.bonus });
        } else {
          const gold = 6 + state.depth * 2;
          p.gold += gold;
          state.stats.goldCollected += gold;
          log(state, `${it.name} гірший за поточну зброю — розібрано на +${gold} металу.`, "dim");
          events.push({ type: "pickup", kind: "gold", amount: gold, x, y });
        }
      } else {
        if (it.bonus > p.armor.bonus) {
          const old = p.armor;
          p.armor = { name: it.name, bonus: it.bonus, tier: it.tier };
          log(state, `Екіпіровано: ${it.name} (+${it.bonus} захист). Було: ${old.name}.`, "good");
          events.push({ type: "equip", slot: "armor", name: it.name, bonus: it.bonus });
        } else {
          const gold = 6 + state.depth * 2;
          p.gold += gold;
          state.stats.goldCollected += gold;
          log(state, `${it.name} гірший за поточний захист — розібрано на +${gold} металу.`, "dim");
          events.push({ type: "pickup", kind: "gold", amount: gold, x, y });
        }
      }
    }
  }
  state.items = state.items.filter(it => !(it.x === x && it.y === y));
}

function descend(state, events) {
  state.stats.floorsCleared++;
  const next = state.depth + 1;
  events.push({ type: "descend", depth: next });
  generateFloor(state, next);
}

/* ---------- player actions ---------- */
function waitTurn(state) {
  const events = [];
  if (state.status !== "playing") return events;
  state.turn++;
  enemyTurn(state, events);
  computeFov(state);
  return events;
}

function movePlayer(state, dx, dy) {
  const events = [];
  if (state.status !== "playing") return events;
  if (!dx && !dy) return waitTurn(state);
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return events;
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  if (!walkable(state, nx, ny)) {
    events.push({ type: "blocked", x: nx, y: ny });
    return events;
  }
  if (dx !== 0 && dy !== 0) {
    if (!walkable(state, p.x + dx, p.y) || !walkable(state, p.x, p.y + dy)) {
      events.push({ type: "blocked", x: nx, y: ny });
      return events;
    }
  }
  const foe = enemyAt(state, nx, ny);
  if (foe) {
    state.turn++;
    playerAttack(state, foe, events);
    if (state.status === "playing") enemyTurn(state, events);
    computeFov(state);
    return events;
  }
  p.x = nx; p.y = ny;
  state.turn++;
  events.push({ type: "move", x: nx, y: ny });

  pickupAt(state, nx, ny, events);

  if (state.status === "playing") {
    const t = state.tiles[idx(nx, ny)];
    if (t === T.FOUNTAIN) {
      const heal = 12;
      const before = p.hp;
      p.hp = Math.min(p.maxhp, p.hp + heal);
      state.tiles[idx(nx, ny)] = T.FLOOR;
      log(state, `Джерело освіжає: +${p.hp - before} HP (${p.hp}/${p.maxhp}).`, "good");
      events.push({ type: "fountain", amount: p.hp - before });
    } else if (t === T.STAIRS) {
      log(state, `Спуск на поверх ${state.depth + 1}…`, "story");
      descend(state, events);
      computeFov(state);
      return events;
    }
  }

  if (state.status === "playing") enemyTurn(state, events);
  computeFov(state);
  return events;
}

/* ---------- the unique hook: snapshot tapes & card catalogue ---------- */
function takeSnapshot(state) {
  const { rng, snapshot, ...rest } = state;
  const data = structuredClone(rest);
  data.snapshot = null;
  return { data, rngState: typeof rng.getState === "function" ? rng.getState() : null };
}

function restoreSnapshot(state, snap) {
  const rng = state.rng;
  for (const k of Object.keys(state)) delete state[k];
  const data = structuredClone(snap.data);
  for (const k of Object.keys(data)) state[k] = data[k];
  state.rng = rng;
  if (snap.rngState !== null && typeof rng.setState === "function") rng.setState(snap.rngState);
  state.snapshot = null;
  return state;
}

function saveSnapshot(state) {
  const events = [];
  if (state.status !== "playing") return events;
  const p = state.player;
  if (!(p.tapes > 0)) {
    log(state, "Котушок немає. Шукай касети на полицях.", "dim");
    events.push({ type: "denied" });
    return events;
  }
  const overwrote = !!state.snapshot;
  p.tapes--;
  state.snapshot = takeSnapshot(state);
  log(state, overwrote
    ? `Зліпок перезаписано (поверх ${state.depth}, ${p.hp}/${p.maxhp} HP). Котушок: ×${p.tapes}.`
    : `Зліпок зроблено: поверх ${state.depth}, ${p.hp}/${p.maxhp} HP. Він згорить, щоб повернути тебе після смерті.`, "story");
  events.push({ type: "snapshot", depth: state.depth, hp: p.hp, maxhp: p.maxhp, overwrote, tapes: p.tapes });
  state.turn++;
  enemyTurn(state, events);
  computeFov(state);
  return events;
}

function usePotion(state, kind) {
  const events = [];
  if (state.status !== "playing") return events;
  const p = state.player;
  const def = POTIONS[kind];
  if (!def || !(p.potions[kind] > 0)) {
    events.push({ type: "denied" });
    return events;
  }
  if (kind === "heal" && p.hp >= p.maxhp) {
    log(state, "HP уже повне — настій почекає.", "dim");
    events.push({ type: "denied" });
    return events;
  }
  p.potions[kind]--;
  state.stats.potionsUsed++;
  state.turn++;
  if (kind === "heal") {
    const before = p.hp;
    const healAmt = 12 + (p.healBonus || 0);
    p.hp = Math.min(p.maxhp, p.hp + healAmt);
    log(state, `Ти п'єш ${def.name.toLowerCase()}: +${p.hp - before} HP (${p.hp}/${p.maxhp}).`, "good");
    events.push({ type: "potion", kind, heal: p.hp - before });
  } else if (kind === "strength") {
    p.atkBase += 1;
    log(state, `Ти п'єш ${def.name.toLowerCase()}: атака тепер ${getAttack(p)}.`, "good");
    events.push({ type: "potion", kind });
  } else if (kind === "armor") {
    p.defBase += 1;
    log(state, `Ти п'єш ${def.name.toLowerCase()}: захист тепер ${getDefense(p)}.`, "good");
    events.push({ type: "potion", kind });
  }
  enemyTurn(state, events);
  computeFov(state);
  return events;
}

/* ---------- click / path step ---------- */
function stepToward(state, tx, ty) {
  if (state.status !== "playing") return [];
  const p = state.player;
  if (!inBounds(tx, ty)) return [];
  if (tx === p.x && ty === p.y) return waitTurn(state);
  if (!walkable(state, tx, ty)) return [];
  // BFS distance to the clicked tile across walkable terrain (8-dir, no corner cutting)
  const dist = bfsDist(state, tx, ty, true);
  const curD = dist[idx(p.x, p.y)];
  if (curD <= 0) return [];
  let best = null, bestD = Infinity, bestKey = Infinity;
  for (const [dx, dy] of DIRS8) {
    const nx = p.x + dx, ny = p.y + dy;
    if (!walkable(state, nx, ny)) continue;
    if (dx !== 0 && dy !== 0) {
      if (!walkable(state, p.x + dx, p.y) || !walkable(state, p.x, p.y + dy)) continue;
    }
    const foe = enemyAt(state, nx, ny);
    if (foe) {
      if (chebyshev(p.x, p.y, nx, ny) === 1 && nx === tx && ny === ty) return movePlayer(state, dx, dy);
      continue;
    }
    const d = dist[idx(nx, ny)];
    if (d < 0 || d >= curD) continue;
    const sq = (nx - tx) * (nx - tx) + (ny - ty) * (ny - ty);
    const key = d * 100000 + sq * 2 + (dx !== 0 && dy !== 0 ? 1 : 0);
    if (key < bestKey) { bestKey = key; bestD = d; best = { dx, dy }; }
  }
  if (!best) return [];
  return movePlayer(state, best.dx, best.dy);
}

/* deterministic snapshot for tests/debug */
function snapshot(state) {
  const p = state.player;
  return {
    depth: state.depth, status: state.status, turn: state.turn,
    player: { x: p.x, y: p.y, hp: p.hp, maxhp: p.maxhp, level: p.level, xp: p.xp, atkBase: p.atkBase, defBase: p.defBase, gold: p.gold, tapes: p.tapes, weapon: p.weapon, armor: p.armor, potions: p.potions },
    enemies: state.enemies.map(e => ({ id: e.id, kind: e.kind, name: e.name, x: e.x, y: e.y, hp: e.hp, atk: e.atk, elite: !!e.elite, awake: e.awake, enraged: !!e.enraged })),
    items: state.items.map(it => ({ ...it })),
    archive: { ...state.archive },
    pages: [...(state.pages || [])],
    pageChoices: [...(state.pageChoices || [])],
    snapshotDepth: state.snapshot ? state.snapshot.data.depth : null,
    rewinds: state.stats.rewinds || 0,
    score: score(state)
  };
}

const C = { W, H, MAX_DEPTH, FOV_RADIUS, T, POTIONS, ENEMIES, WEAPONS, ARMORS, PAGES, rollPageChoices, choosePage, idx, inBounds, chebyshev, hashSeed, makeRng, tileAt, walkable, enemyAt, getAttack, getDefense, xpToNext, score, log, newGame, reachableCount, generateFloor, computeFov, waitTurn, movePlayer, takeSnapshot, restoreSnapshot, saveSnapshot, usePotion, stepToward, snapshot };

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
  worm: SPR.worm, moth: SPR.moth, spore: SPR.spore, wraith: SPR.wraith, golem: SPR.golem, boss: SPR.boss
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
let meta = { archive: {}, keepPage: null };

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
  boss() { tone(110, 0.3, "sawtooth", 0.055, 70); setTimeout(() => tone(82, 0.4, "square", 0.05, 55), 140); }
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
const PAL_VIS = {
  floorA: "#122b20", floorB: "#0f251b", floorDot: "#1a3d2d", floorLine: "#0c1f17",
  wall: "#294f3d", wallTop: "#3e735a", wallShade: "#152c22", wallInner: "#1f3e30",
  stairA: "#6be6a5", stairB: "#4fc492", stairC: "#3fa77a", stairD: "#2f805f",
  stone: "#3a5547", stoneHi: "#567a67", water: "#2f7f97", waterHi: "#8ad7f2"
};
const PAL_MEM = {
  floorA: "#091711", floorB: "#08140f", floorDot: "#0c1f17", floorLine: "#07120d",
  wall: "#132a1f", wallTop: "#1b3a2c", wallShade: "#0a1711", wallInner: "#0f2119",
  stairA: "#2b6049", stairB: "#255440", stairC: "#1f4837", stairD: "#183b2d",
  stone: "#1d3329", stoneHi: "#29473a", water: "#1d4554", waterHi: "#336e82"
};

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >>> 13)) * 1274126177 >>> 0;
  return h ^ (h >>> 16);
}

function drawTile(t, x, y, px, py, vis) {
  const pal = vis ? PAL_VIS : PAL_MEM;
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
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#050d0a";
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
      drawTile(state.tiles[i], x, y, px, py, vis);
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
    if (e.kind === "boss") {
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
    // hp bar when damaged or boss
    if (e.hp < e.maxhp || e.kind === "boss") {
      const bw = TILE - 8;
      const ratio = Math.max(0, e.hp / e.maxhp);
      ctx.fillStyle = "rgba(5,13,10,.85)";
      ctx.fillRect(px + 4, py + 1, bw, 3);
      ctx.fillStyle = e.kind === "boss" ? "#c98bff" : "#ff8f7a";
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
    drawSprite(SPR.rat, px + 1, py + 1, TILE - 2);
  }

  // radial light around player
  {
    const p = state.player;
    const cx = p.x * TILE - camera.x + TILE / 2;
    const cy = p.y * TILE - camera.y + TILE / 2;
    const g = ctx.createRadialGradient(cx, cy, TILE, cx, cy, TILE * 6.5);
    g.addColorStop(0, "rgba(107,230,165,.09)");
    g.addColorStop(1, "rgba(107,230,165,0)");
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
      if (t === C.T.WALL) mctx.fillStyle = vis ? "#22463a" : "#13261d";
      else if (t === C.T.STAIRS) mctx.fillStyle = vis ? "#6be6a5" : "#2c6650";
      else if (t === C.T.FOUNTAIN) mctx.fillStyle = vis ? "#5ec8e8" : "#2a5866";
      else mctx.fillStyle = vis ? "#394a3c" : "#1a2a21";
      mctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  // items / enemies seen now
  for (const it of game.items) {
    if (!game.visible.has(C.idx(it.x, it.y))) continue;
    mctx.fillStyle = it.kind === "gold" ? "#e8c96b" : it.kind === "potion" ? "#ffb86c" : "#8ad7f2";
    mctx.fillRect(it.x * cell + 1, it.y * cell + 1, cell - 2, cell - 2);
  }
  for (const e of game.enemies) {
    if (!game.visible.has(C.idx(e.x, e.y))) continue;
    mctx.fillStyle = e.kind === "boss" ? "#c98bff" : "#ff8f7a";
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
  // touch quick counts
  $("qcHeal").textContent = "×" + p.potions.heal;
  $("qcStrength").textContent = "×" + p.potions.strength;
  $("qcArmor").textContent = "×" + p.potions.armor;
  for (const btn of document.querySelectorAll(".qbtn[data-potion]")) {
    const k = btn.dataset.potion;
    btn.disabled = !p.potions[k] || phase !== "play" || game.status !== "playing";
  }
  // snapshot panel (unique mechanic)
  const snap = game.snapshot;
  const canPlay = phase === "play" && game.status === "playing";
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
    ? `Картотека ${archNames.length}/6 (вічна) · +1 шкоди: ${archNames.join(", ")}`
    : "Картотека 0/6 (вічна) · перший запис виду дає +1 шкоди";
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
  { spr: SPR.rat, label: "Ти, щур-архівіст" },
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
  { spr: SPR.tape, label: "Котушка зліпка [X]" }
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
      case "enemyAttack":
        addFloat(p.x, p.y, "−" + ev.damage, "#ff8f7a", ev.crit);
        if (ev.damage >= 6 || ev.crit) effect.shakeUntil = now + 260;
        effect.flashUntil = now + 240;
        sfx.hurt();
        if (navigator.vibrate) { try { navigator.vibrate(ev.damage >= 6 ? 30 : 14); } catch { /* ignore */ } }
        break;
      case "enemyDies": {
        addFloat(ev.x, ev.y, "+" + (ev.xp || 0) + " XP", "#ffd166");
        if (ev.elite) addFloat(ev.x, ev.y - 0.35, "ЕЛІТ ✕", "#ffd166", true);
        sfx.kill();
        break;
      }
      case "bossPhase":
        sfx.boss();
        effect.shakeUntil = now + 520;
        showBanner("ПАТРІАРХ ЛЮТИТЬСЯ · +2 СПОРОВИКИ");
        addFloat(ev.x, ev.y, "ЛЮТЬ!", "#ff8f7a", true);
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
        else if (ev.kind !== "heal") addFloat(p.x, p.y, ev.kind === "strength" ? "+АТК" : "+ЗАХ", "#ffb86c");
        sfx.potion();
        break;
      case "fountain":
        if (ev.amount > 0) addFloat(p.x, p.y, "+" + ev.amount, "#8ad7f2");
        sfx.potion();
        break;
      case "descend":
        sfx.stairs();
        didDescend = true;
        showBanner(`ПОВЕРХ ${ev.depth} / ${C.MAX_DEPTH}`);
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
  game = C.newGame(seed, { archive: meta.archive, keepPage: meta.keepPage });
  phase = "play";
  effect = { floats: [], flashUntil: 0, shakeUntil: 0 };
  hover = null;
  hideOverlay($("startOverlay"));
  hideOverlay($("endOverlay"));
  hideOverlay($("helpOverlay"));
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
  parts.push(`Картотека: ${known}/6`);
  const kp = meta.keepPage ? C.PAGES.find(x => x.id === meta.keepPage) : null;
  parts.push(kp ? `стартова сторінка: «${kp.name}»` : "сторінка в Архіві: не обрана");
  return parts.join(" · ");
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
    ? "Ти пройшла крізь вісім поверхів гнилі й винесла Останній Том. Пам'ять витримала — і ти теж."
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
const POTION_KEYS = { Digit1: "heal", Digit2: "strength", Digit3: "armor" };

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
  $("muteBtn").textContent = muted ? "×" : "♪";
  $("muteBtn").setAttribute("aria-pressed", muted ? "true" : "false");
  best = loadBest();
  meta = loadMeta();
  buildSidePanels();
  buildLegends();
  $("startBest").textContent = buildStartLine();

  const seedParam = getSeedFromURL();
  game = C.newGame(seedParam || randomSeed());
  phase = "start";
  fitCanvas();
  updateHUD();
  renderLog();
  drawMinimap();
  if (seedParam) {
    // a shared link with ?seed= starts that run straight away
    startRun(seedParam);
  } else {
    showOverlay($("startOverlay"));
  }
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
  version: "2.0.0",
  snapshot() { return game ? C.snapshot(game) : null; }
};

})();
