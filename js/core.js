/* ГЛИБИНИ АРХІВУ — core roguelike logic. Pure JS, no DOM, deterministic per seed. */

export const W = 34;
export const H = 22;
export const MAX_DEPTH = 12;
export const FLOOR_ALARM = 50;
export const FOV_RADIUS = 8;

export const T = { WALL: 0, FLOOR: 1, STAIRS: 2, FOUNTAIN: 3, SEALED: 4 };

export const POTIONS = {
  heal:     { key: "heal",     name: "Настій життя",   desc: "Відновлює 12 HP",       hotkey: "1" },
  strength: { key: "strength", name: "Сік сили",       desc: "Назавжди +1 до атаки",  hotkey: "2" },
  armor:    { key: "armor",    name: "Відвар броні",   desc: "Назавжди +1 до захисту", hotkey: "3" },
  ink:      { key: "ink",      name: "Сльоза чорнила", desc: "Телепортує в інше місце поверху", hotkey: "4" }
};

export const ENEMIES = {
  worm:   { kind: "worm",   name: "Хробак",             hp: 6,  atk: 3, def: 0, xp: 3,  aggro: 6 },
  moth:   { kind: "moth",   name: "Міль",               hp: 5,  atk: 3, def: 0, xp: 4,  aggro: 7, speed: 2 },
  spore:  { kind: "spore",  name: "Споровик",           hp: 9,  atk: 4, def: 1, xp: 6,  aggro: 6, ranged: { min: 2, max: 4, cd: 3, atkMod: -1 } },
  wraith: { kind: "wraith", name: "Чорнильна тінь",     hp: 12, atk: 5, def: 1, xp: 9,  aggro: 7, blink: true },
  golem:  { kind: "golem",  name: "Пилоголем",          hp: 22, atk: 7, def: 2, xp: 15, aggro: 6 },
  beetle: { kind: "beetle", name: "Короїд",             hp: 14, atk: 4, def: 3, xp: 8,  aggro: 6 },
  wisp:   { kind: "wisp",   name: "Чорнильний вогник",  hp: 7,  atk: 4, def: 1, xp: 10, aggro: 7, ranged: { min: 2, max: 5, cd: 2, atkMod: 0 } },
  warden: { kind: "warden", name: "Іржавий Доглядач",   hp: 38, atk: 8, def: 2, xp: 35, aggro: 12, boss: true, summon: "beetle", summonCount: 2, enrageAtk: 1 },
  brood:  { kind: "brood",  name: "Матка Хробаків",     hp: 70, atk: 12, def: 2, xp: 55, aggro: 12, boss: true, summon: "moth", summonCount: 2, enrageAtk: 2 },
  boss:   { kind: "boss",   name: "Пліснявий Патріарх", hp: 120, atk: 15, def: 3, xp: 90, aggro: 14, boss: true, summon: "spore", summonCount: 2, enrageAtk: 3 }
};
export const ENEMY_COUNT = Object.keys(ENEMIES).length;

export const WEAPONS = [
  { tier: 1, name: "Зламана лінійка",  bonus: 1 },
  { tier: 2, name: "Сталевий корінець", bonus: 2 },
  { tier: 3, name: "Різак палітурника", bonus: 3 },
  { tier: 4, name: "Голка вартового",   bonus: 4 },
  { tier: 5, name: "Скалка титана",     bonus: 5 },
  { tier: 6, name: "Кинджал цензора",    bonus: 6 },
  { tier: 7, name: "Спис архіваріуса",   bonus: 7 },
  { tier: 8, name: "Клинок Тому",        bonus: 8 }
];

export const ARMORS = [
  { tier: 1, name: "Картонна палітурка",     bonus: 1 },
  { tier: 2, name: "Шкіряний футляр",        bonus: 2 },
  { tier: 3, name: "Кольчужна обкладинка",   bonus: 3 },
  { tier: 4, name: "Лати з фольги",          bonus: 4 },
  { tier: 5, name: "Панцир переплетінь",     bonus: 5 },
  { tier: 6, name: "Панцир з палітурок",     bonus: 6 },
  { tier: 7, name: "Кіраса архівіста",       bonus: 7 },
  { tier: 8, name: "Броня Тому",             bonus: 8 }
];

export const PAGES = [
  { id: "hp",     glyph: "♥", name: "Шкіра палітурника", desc: "+8 макс. HP і +8 HP одразу.", color: "#6be6a5" },
  { id: "atk",    glyph: "⚔", name: "Точило", desc: "+1 до атаки.", color: "#f2e8c9" },
  { id: "def",    glyph: "⛨", name: "Щитень", desc: "+1 до захисту.", color: "#8ad7f2" },
  { id: "heal",   glyph: "✚", name: "Поживний настій", desc: "Настої життя лікують на +5 HP (12 → 17).", color: "#6be6a5" },
  { id: "crit",   glyph: "◈", name: "Гостре око", desc: "Шанс критичного удару +10% (10% → 20%).", color: "#e8c96b" },
  { id: "tape",   glyph: "▣", name: "Запасна котушка", desc: "+1 котушка зліпка одразу.", color: "#8ad7f2" },
  { id: "quiet",  glyph: "≈", name: "Тихий крок", desc: "Гниль помічає тебе на 2 клітинки пізніше.", color: "#c7d3c0" },
  { id: "hunter", glyph: "✦", name: "Мисливець за гниллю", desc: "Записи Картотеки дають +2 шкоди (1 → 3) по записаних видах.", color: "#b77be8" },
  { id: "second", glyph: "↺", name: "Друга спроба", desc: "Наступний відкат зліпка не лишить шраму.", color: "#ffb86c" },
  { id: "leech",  glyph: "❦", name: "Кривавий шов", desc: "Після кожного вбивства відновлює 2 HP.", color: "#ff8f7a" },
  { id: "thorns", glyph: "✸", name: "Шипаста палітурка", desc: "Ворог, який ударив тебе в ближньому бою, отримує 2 шкоди.", color: "#e8c96b" },
  { id: "fov",    glyph: "◉", name: "Скляний погляд", desc: "Радіус огляду +2.", color: "#8ad7f2" },
  { id: "xp",     glyph: "✧", name: "Кристалічна пам'ять", desc: "Отримуєш +25% досвіду.", color: "#b77be8" },
  { id: "descend",glyph: "❖", name: "Дружня полиця", desc: "Кожен спуск на новий поверх лікує 6 HP.", color: "#6be6a5" },
  { id: "scar",   glyph: "⛓", name: "Залізна воля", desc: "Шрам відкату менший на 2 (−3 → −1 макс. HP).", color: "#c7d3c0" },
  { id: "gold",   glyph: "◈", name: "Срібний ключ", desc: "Збираєш +25% металу.", color: "#e8c96b" }
];

export const BIOMES = [
  { id: "green", name: "Зелені стелажі", from: 1, to: 3, accent: "#6be6a5" },
  { id: "rust",  name: "Іржаві підвали", from: 4, to: 6, accent: "#ffb86c" },
  { id: "ink",   name: "Чорнильні глибини", from: 7, to: 9, accent: "#8ad7f2" },
  { id: "mold",  name: "Плісняве ядро", from: 10, to: 12, accent: "#c98bff" }
];

export function biomeForDepth(depth) {
  return BIOMES.find(b => depth >= b.from && depth <= b.to) || BIOMES[BIOMES.length - 1];
}

export const CLASSES = {
  archivist: {
    id: "archivist", name: "Щур-архівіст", title: "зберігач копій", sprite: "rat",
    hp: 28, atk: 4, def: 0, tapes: 2, weaponTier: 1, armorTier: 0, fovBonus: 0,
    ability: { id: "mark", name: "Позначка", desc: "Позначає найближчого видимого ворога: +2 шкоди по ньому до кінця його життя.", cd: 5, glyph: "✎" }
  },
  badger: {
    id: "badger", name: "Борсук-палітурник", title: "живий щит", sprite: "badger",
    hp: 34, atk: 4, def: 1, tapes: 1, weaponTier: 1, armorTier: 1, fovBonus: 0,
    ability: { id: "shield", name: "Щит палітурки", desc: "Оновлює щит до 8 (поглинає удари, не накопичується).", cd: 6, glyph: "⛨" }
  },
  fox: {
    id: "fox", name: "Лисиця-мисливиця", title: "гострий ніж", sprite: "fox",
    hp: 24, atk: 5, def: 0, tapes: 1, weaponTier: 1, armorTier: 0, fovBonus: 0,
    ability: { id: "knife", name: "Ніж цензора", desc: "Кидає ніж у найближчого видимого ворога (до 5 клітинок): шкода від атаки.", cd: 4, glyph: "➶" }
  },
  owl: {
    id: "owl", name: "Сова-архівознавець", title: "око архіву", sprite: "owl",
    hp: 22, atk: 3, def: 0, tapes: 1, weaponTier: 1, armorTier: 0, fovBonus: 2,
    ability: { id: "flash", name: "Спалах знання", desc: "Б'є всіх видимих ворогів на 4 + рівень (крізь захист).", cd: 6, glyph: "✺" }
  }
};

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
  else if (page.id === "leech") p.lifesteal = (p.lifesteal || 0) + 2;
  else if (page.id === "thorns") p.thorns = (p.thorns || 0) + 2;
  else if (page.id === "fov") p.fovBonus = (p.fovBonus || 0) + 2;
  else if (page.id === "xp") p.xpBonus = (p.xpBonus || 0) + 0.25;
  else if (page.id === "descend") p.descendHeal = (p.descendHeal || 0) + 6;
  else if (page.id === "scar") p.scarReduce = (p.scarReduce || 0) + 2;
  else if (page.id === "gold") p.goldBonus = (p.goldBonus || 0) + 0.25;
}

export function rollPageChoices(state) {
  const avail = PAGES.map(pg => pg.id).filter(id => !(state.pages || []).includes(id));
  const out = [];
  while (out.length < 2 && avail.length) {
    const i = Math.floor(state.rng() * avail.length) % avail.length;
    out.push(avail.splice(i, 1)[0]);
  }
  return out;
}

export function choosePage(state, index) {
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

export function idx(x, y) { return y * W + x; }
export function inBounds(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
export function chebyshev(ax, ay, bx, by) { return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); }

/* ---------- rng ---------- */
export function hashSeed(seed) {
  const s = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export function makeRng(seedNum) {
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
export function tileAt(state, x, y) {
  if (!inBounds(x, y)) return T.WALL;
  return state.tiles[idx(x, y)];
}

export function walkable(state, x, y) {
  return inBounds(x, y) && state.tiles[idx(x, y)] !== T.WALL;
}

export function enemyAt(state, x, y, ignore) {
  for (const e of state.enemies) {
    if (e !== ignore && e.hp > 0 && e.x === x && e.y === y) return e;
  }
  return null;
}

export function getAttack(player) { return player.atkBase + player.weapon.bonus; }
export function getDefense(player) { return player.defBase + player.armor.bonus; }
export function xpToNext(level) { return 14 * level; }

export function score(state) {
  const won = state.status === "won" ? 500 : 0;
  return state.player.gold + state.stats.kills * 5 + (state.depth - 1) * 30 + state.player.level * 15 + won;
}

export function log(state, text, cls) {
  state.log.push({ text, cls: cls || "dim", depth: state.depth, turn: state.turn });
  if (state.log.length > 120) state.log.splice(0, state.log.length - 120);
}

/* ---------- game setup ---------- */
export function newGame(seed, meta, classId) {
  const cls = CLASSES[classId] || CLASSES.archivist;
  const startWeapon = WEAPONS.find(w => w.tier === cls.weaponTier) || WEAPONS[0];
  const startArmor = cls.armorTier > 0
    ? { ...(ARMORS.find(a => a.tier === cls.armorTier) || ARMORS[0]) }
    : { name: "Фартух архівіста", bonus: 0, tier: 0 };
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
    classId: cls.id,
    abilityCd: 0,
    alarmTriggered: false,
    stats: { kills: 0, potionsUsed: 0, goldCollected: 0, floorsCleared: 0, damageTaken: 0, rewinds: 0 },
    player: {
      x: 0, y: 0,
      hp: cls.hp, maxhp: cls.hp,
      level: 1, xp: 0,
      atkBase: cls.atk, defBase: cls.def,
      gold: 0,
      tapes: cls.tapes,
      healBonus: 0, critBonus: 0, stealthBonus: 0, hunterBonus: 0, freeRewind: false,
      fovBonus: cls.fovBonus || 0, lifesteal: 0, thorns: 0, xpBonus: 0, descendHeal: 0, scarReduce: 0, goldBonus: 0,
      shield: 0,
      weapon: { ...startWeapon },
      armor: startArmor,
      potions: { heal: 1, strength: 0, armor: 0, ink: 0 }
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
  log(state, `Ти — ${cls.name.toLowerCase()}. Унизу, на 12-му поверсі, гниль тримає Останній Том.`, "story");
  log(state, `Здібність «${cls.ability.name}» [F]: ${cls.ability.desc}`, "dim");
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

export function reachableCount(state, sx, sy) {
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
  if (depth <= 2) return r < 0.55 ? "worm" : "moth";
  if (depth <= 4) return r < 0.28 ? "worm" : r < 0.52 ? "moth" : r < 0.8 ? "spore" : "beetle";
  if (depth <= 6) return r < 0.12 ? "worm" : r < 0.27 ? "moth" : r < 0.48 ? "spore" : r < 0.68 ? "beetle" : r < 0.84 ? "wraith" : r < 0.94 ? "golem" : "wisp";
  if (depth <= 9) return r < 0.1 ? "moth" : r < 0.3 ? "spore" : r < 0.5 ? "beetle" : r < 0.72 ? "wraith" : r < 0.88 ? "golem" : "wisp";
  return r < 0.15 ? "spore" : r < 0.35 ? "beetle" : r < 0.58 ? "wraith" : r < 0.78 ? "golem" : r < 0.94 ? "wisp" : "moth";
}

function makeEnemy(state, kind, x, y, elite) {
  const def = ENEMIES[kind];
  const depth = state.depth || 1;
  const depthHp = def.boss ? 0 : Math.floor((depth - 1) * 0.55);
  const depthAtk = def.boss ? 0 : Math.floor((depth - 1) / 5);
  const depthXp = def.boss ? 0 : Math.floor((depth - 1) / 2);
  const baseHp = def.hp + depthHp;
  const baseAtk = def.atk + depthAtk;
  const baseXp = def.xp + depthXp;
  const isElite = !!elite && !def.boss;
  if (isElite) {
    return {
      id: state.nextEnemyId++, kind, name: "Елітний " + def.name.toLowerCase(), x, y,
      hp: Math.round(baseHp * 1.6), maxhp: Math.round(baseHp * 1.6), atk: baseAtk + 1, def: def.def,
      xp: Math.round(baseXp * 2.2), aggro: def.aggro, awake: false, elite: true, marked: false,
      shootCd: 0, blinkCd: 0, enraged: false, phase2: false
    };
  }
  return {
    id: state.nextEnemyId++, kind, name: def.name, x, y,
    hp: baseHp, maxhp: baseHp, atk: baseAtk, def: def.def, xp: baseXp, aggro: def.aggro, awake: false,
    elite: false, marked: false, shootCd: 0, blinkCd: 0, enraged: false, phase2: false
  };
}

function placeEnemy(state, kind, occupied, roomPool) {
  const room = roomPool[Math.floor(state.rng() * roomPool.length)];
  const pos = pickRoomTile(state, room, occupied, [{ x: state.player.x, y: state.player.y }]);
  if (!pos) return false;
  occupied.add(idx(pos.x, pos.y));
  const elite = state.depth >= 3 && state.rng() < 0.2;
  state.enemies.push(makeEnemy(state, kind, pos.x, pos.y, elite));
  return true;
}

export function generateFloor(state, depth) {
  state.depth = depth;
  state.tiles = [];
  state.rooms = [];
  state.enemies = [];
  state.items = [];
  state.seen = new Set();
  state.visible = new Set();
  state.turn = 0;
  state.alarmTriggered = false;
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
  const isBossFloor = depth % 4 === 0;

  // farthest reachable room center for stairs / boss den
  let farRoom = rooms[0];
  let farDist = -1;
  for (const r of rooms) {
    const d = dist[idx(r.cx, r.cy)];
    if (d > farDist) { farDist = d; farRoom = r; }
  }
  state.boss = null;
  state.bossKind = null;
  state.sealedStairs = null;
  state.stairs = null;
  if (isBossFloor) {
    const bossKind = isFinal ? "boss" : depth === 4 ? "warden" : "brood";
    let bossPos = { x: farRoom.cx, y: farRoom.cy };
    if (bossPos.x === state.player.x && bossPos.y === state.player.y) {
      let best = null, bestD = -1;
      for (let i = 0; i < W * H; i++) if (dist[i] > bestD && state.tiles[i] === T.FLOOR) { bestD = dist[i]; best = i; }
      bossPos = { x: best % W, y: Math.floor(best / W) };
    }
    occupied.add(idx(bossPos.x, bossPos.y));
    const boss = makeEnemy(state, bossKind, bossPos.x, bossPos.y);
    boss.awake = true;
    state.enemies.push(boss);
    state.boss = boss;
    state.bossKind = bossKind;
    // sealed stairs: on the same far room if possible, else the farthest free floor tile
    let sealedPos = null;
    const farCells = roomInterior(farRoom).filter(c =>
      dist[idx(c.x, c.y)] >= 0 && state.tiles[idx(c.x, c.y)] === T.FLOOR && !occupied.has(idx(c.x, c.y))
    );
    if (farCells.length) {
      farCells.sort((a, b) => dist[idx(b.x, b.y)] - dist[idx(a.x, a.y)]);
      sealedPos = farCells[0];
    } else {
      let best = -1, bestD = -1;
      for (let i = 0; i < W * H; i++) {
        if (dist[i] > bestD && state.tiles[i] === T.FLOOR && !occupied.has(i)) { bestD = dist[i]; best = i; }
      }
      if (best >= 0) sealedPos = { x: best % W, y: Math.floor(best / W) };
    }
    if (sealedPos) {
      state.tiles[idx(sealedPos.x, sealedPos.y)] = T.SEALED;
      occupied.add(idx(sealedPos.x, sealedPos.y));
      state.sealedStairs = { x: sealedPos.x, y: sealedPos.y };
    }
  } else {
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
    for (const kind of ["spore", "spore", "wraith", "wraith", "golem", "golem", "wisp"]) placeEnemy(state, kind, occupied, enemyRooms);
  } else if (isBossFloor) {
    for (let i = 0; i < 4; i++) placeEnemy(state, pickEnemyKind(depth, state.rng), occupied, enemyRooms);
  } else {
    const count = Math.min(14, 4 + depth);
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
  const potionCount = isFinal ? 3 : isBossFloor ? 2 : 1 + (state.rng() < 0.5 ? 1 : 0);
  for (let i = 0; i < potionCount; i++) {
    const room = rooms[Math.floor(state.rng() * rooms.length)];
    const pos = pickRoomTile(state, room, occupied);
    if (!pos) continue;
    occupied.add(idx(pos.x, pos.y));
    let kind;
    if (isFinal && i === 0) kind = "heal";
    else {
      const r = state.rng();
      kind = r < 0.55 ? "heal" : r < 0.66 ? "strength" : r < 0.77 ? "armor" : "ink";
    }
    state.items.push({ x: pos.x, y: pos.y, kind: "potion", potion: kind });
  }

  // tapes: one to start; guaranteed on floors 3 and 6, sometimes elsewhere
  {
    const guaranteed = depth === 3 || depth === 6 || depth === 9;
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

  // chests: risk/reward containers (one per floor on mid/final floors, otherwise 55%)
  {
    const chestChance = (isBossFloor || depth <= 2) ? 0.65 : 0.55;
    if (state.rng() < chestChance) {
      const room = rooms[Math.floor(state.rng() * rooms.length)];
      const pos = pickRoomTile(state, room, occupied);
      if (pos) {
        occupied.add(idx(pos.x, pos.y));
        state.items.push({ x: pos.x, y: pos.y, kind: "chest" });
      }
    }
  }

  // one guaranteed equipment upgrade per floor, scaling with depth
  {
    const tier = Math.min(8, 1 + Math.ceil((depth + 1) / 2));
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
  const fountainChance = isFinal ? 1 : 0.55;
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
    const bio = biomeForDepth(depth);
    const prevBio = biomeForDepth(depth - 1);
    if (bio.id !== prevBio.id) log(state, `Ти входиш у «${bio.name}».`, "story");
    if (isFinal) log(state, "Поверх 12: тут спить Пліснявий Патріарх із Останнім Томом.", "story");
    else if (isBossFloor) log(state, `Поверх ${depth}: ${depth === 4 ? "тут панує Іржавий Доглядач." : "тут чатує Матка Хробаків."} Сходи запечатано його волею.`, "story");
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

export function computeFov(state) {
  const vis = new Set();
  const p = state.player;
  vis.add(idx(p.x, p.y));
  state.seen.add(idx(p.x, p.y));
  const radius = FOV_RADIUS + (p.fovBonus || 0);
  for (let y = Math.max(0, p.y - radius); y <= Math.min(H - 1, p.y + radius); y++) {
    for (let x = Math.max(0, p.x - radius); x <= Math.min(W - 1, p.x + radius); x++) {
      const d2 = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
      if (d2 > radius * radius + radius) continue;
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
  amount = Math.round(amount * (1 + (p.xpBonus || 0)));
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
  const p = state.player;
  events.push({ type: "enemyDies", kind: enemy.kind, x: enemy.x, y: enemy.y, id: enemy.id, xp: enemy.xp, elite: !!enemy.elite });
  log(state, `${enemy.name} розсипався на пил. +${enemy.xp} XP`, "good");
  if (!state.archive[enemy.kind]) {
    state.archive[enemy.kind] = true;
    log(state, `Картотека: ${enemy.name} — запис додано. Шкода по цьому виду +1.`, "story");
    events.push({ type: "archive", kind: enemy.kind, name: enemy.name, x: enemy.x, y: enemy.y });
  }
  if ((p.lifesteal || 0) > 0 && p.hp > 0 && p.hp < p.maxhp) {
    const heal = Math.min(p.lifesteal, p.maxhp - p.hp);
    p.hp += heal;
    log(state, `Кривавий шов: +${heal} HP.`, "good");
    events.push({ type: "lifesteal", amount: heal, x: enemy.x, y: enemy.y });
  }
  gainXp(state, enemy.xp, events);
  const def = ENEMIES[enemy.kind];
  if (def.boss) {
    if (enemy.kind === "boss") {
      state.status = "won";
      log(state, "Пліснявий Патріарх розпадається! Останній Том у тебе. Архів урятовано.", "story");
      events.push({ type: "win" });
    } else {
      if (state.sealedStairs) {
        state.tiles[idx(state.sealedStairs.x, state.sealedStairs.y)] = T.STAIRS;
        state.stairs = { x: state.sealedStairs.x, y: state.sealedStairs.y };
        log(state, "Печатка знята: сходи вниз відкрито.", "good");
        events.push({ type: "bossSeal", x: state.sealedStairs.x, y: state.sealedStairs.y });
      }
      const reward = 15 + state.depth * 2;
      p.gold += reward;
      state.stats.goldCollected += reward;
      log(state, `Здобич: +${reward} металу. На місці господаря лишилася котушка зліпка.`, "good");
      state.items.push({ x: enemy.x, y: enemy.y, kind: "tape" });
      events.push({ type: "bossReward", gold: reward, x: enemy.x, y: enemy.y });
    }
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
  const def = ENEMIES[boss.kind] || {};
  const summonKind = def.summon || "spore";
  const count = def.summonCount || 2;
  const atkUp = def.enrageAtk || 2;
  boss.enraged = true;
  boss.atk += atkUp;
  const spots = freeTilesNear(state, boss.x, boss.y, 3, count);
  for (const spot of spots) {
    const add = makeEnemy(state, summonKind, spot.x, spot.y, false);
    add.awake = true;
    state.enemies.push(add);
  }
  log(state, `${boss.name} лютується! Кличе підмогу (+${spots.length}) і додає +${atkUp} атаки.`, "story");
  events.push({ type: "bossPhase", x: boss.x, y: boss.y, spawned: spots.length });
}

function triggerBossPhase2(state, boss, events) {
  boss.phase2 = true;
  boss.atk += 2;
  const spots = freeTilesNear(state, boss.x, boss.y, 3, 2);
  for (const spot of spots) {
    const add = makeEnemy(state, "wisp", spot.x, spot.y, false);
    add.awake = true;
    state.enemies.push(add);
  }
  log(state, `${boss.name}: останній спалах! +2 атаки, кличе двох Чорнильних вогників.`, "story");
  events.push({ type: "bossPhase2", x: boss.x, y: boss.y, spawned: spots.length });
}

function checkBossThresholds(state, enemy, events) {
  const def = ENEMIES[enemy.kind];
  if (!def || !def.boss || enemy.hp <= 0) return;
  if (!enemy.enraged && enemy.hp <= enemy.maxhp * 0.5) triggerBossPhase(state, enemy, events);
  if (enemy.kind === "boss" && !enemy.phase2 && enemy.hp <= enemy.maxhp * 0.25) triggerBossPhase2(state, enemy, events);
}

function playerAttack(state, enemy, events) {
  const p = state.player;
  const archivalBonus = state.archive[enemy.kind] ? 1 + (p.hunterBonus || 0) : 0;
  const markBonus = enemy.marked ? 2 : 0;
  const critChance = 0.1 + (p.critBonus || 0);
  const r = rollDamage(state.rng, getAttack(p) + archivalBonus + markBonus, enemy.def, critChance);
  enemy.hp -= r.damage;
  events.push({ type: "playerAttack", damage: r.damage, crit: r.crit, id: enemy.id, x: enemy.x, y: enemy.y, targetKind: enemy.kind });
  if (enemy.hp <= 0) {
    log(state, `Ти б'єш ${enemy.name.toLowerCase()}: −${r.damage}${r.crit ? " КРИТ!" : ""} — вбито!`, "good");
    killEnemy(state, enemy, events);
  } else {
    enemy.awake = true;
    log(state, `Ти б'єш ${enemy.name.toLowerCase()}: −${r.damage}${r.crit ? " КРИТ!" : ""} (у нього ${enemy.hp}/${enemy.maxhp} HP)`, r.crit ? "good" : "meh");
    checkBossThresholds(state, enemy, events);
  }
}

function hurtPlayer(state, amount, events, sourceLabel, uiMeta) {
  const p = state.player;
  let dmg = amount;
  let absorbed = 0;
  if ((p.shield || 0) > 0) {
    absorbed = Math.min(p.shield, dmg);
    p.shield -= absorbed;
    dmg -= absorbed;
  }
  if (dmg > 0) {
    p.hp -= dmg;
    state.stats.damageTaken += dmg;
    log(state, `${sourceLabel}: −${amount}${absorbed > 0 ? ` (щит −${absorbed})` : ""} (у тебе ${Math.max(0, p.hp)}/${p.maxhp} HP)`, "bad");
  } else {
    log(state, `${sourceLabel}: щит витримав удар (−${absorbed})`, "warn");
  }
  if (uiMeta) events.push({ type: "enemyAttack", ...uiMeta, damage: amount, crit: !!uiMeta.crit, absorbed, hpDamage: dmg });
  if (p.hp <= 0) {
    p.hp = 0;
    if (state.snapshot) {
      const snap = state.snapshot;
      log(state, "Ти падаєш… але зліпок горить і повертає тебе.", "story");
      restoreSnapshot(state, snap);
      const np = state.player;
      let scarAmt = Math.max(0, 3 - (np.scarReduce || 0));
      if (np.freeRewind) { np.freeRewind = false; scarAmt = 0; }
      if (scarAmt > 0) {
        np.maxhp = Math.max(12, np.maxhp - scarAmt);
        np.hp = Math.min(np.hp, np.maxhp);
      }
      state.stats.rewinds = (state.stats.rewinds || 0) + 1;
      log(state, `ВІДКАТ: поверх ${state.depth}, ${np.hp}/${np.maxhp} HP.${scarAmt > 0 ? ` Шрам: −${scarAmt} макс. HP.` : " Без шраму."}`, "warn");
      events.push({ type: "rewind", depth: state.depth, hp: np.hp, maxhp: np.maxhp, scar: scarAmt > 0, scarAmount: scarAmt });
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
  const res = hurtPlayer(state, r.damage, events, `${enemy.name} б'є тебе${r.crit ? " КРИТ!" : ""}`,
    { crit: r.crit, id: enemy.id, x: enemy.x, y: enemy.y, kind: enemy.kind });
  // thorns hurt melee attackers
  if (res === "ok" && (p.thorns || 0) > 0 && enemy.hp > 0) {
    const t = p.thorns;
    enemy.hp -= t;
    log(state, `Шипи: ${enemy.name} отримує −${t} HP.`, "good");
    events.push({ type: "thorns", damage: t, x: enemy.x, y: enemy.y });
    if (enemy.hp <= 0) {
      killEnemy(state, enemy, events);
    } else {
      checkBossThresholds(state, enemy, events);
    }
  }
}

/* ---------- enemy AI ---------- */
function enemyTurn(state, events) {
  const p = state.player;
  if (state.status !== "playing") return;
  if ((state.abilityCd || 0) > 0) state.abilityCd--;
  if (!state.alarmTriggered && state.turn >= FLOOR_ALARM) {
    state.alarmTriggered = true;
    let woke = 0;
    for (const e of state.enemies) {
      if (e.hp > 0 && !e.awake) { e.awake = true; woke++; }
    }
    if (woke > 0) {
      log(state, "Гниль прокидається: усі вороги на поверху почули тебе.", "warn");
      events.push({ type: "alarm", woke });
    }
  }
  const dist = bfsDist(state, p.x, p.y, false);
  const stealth = p.stealthBonus || 0;
  const order = state.enemies.slice();
  for (const e of order) {
    if (state.status !== "playing") break;
    if (e.hp <= 0) continue;
    if (state.enemies.indexOf(e) === -1) continue;
    const edef = ENEMIES[e.kind] || {};
    const ed = chebyshev(e.x, e.y, p.x, p.y);
    if (!e.awake) {
      const wakeRange = Math.max(2, e.aggro - stealth);
      if (ed <= wakeRange) {
        e.awake = true;
        if (state.visible.has(idx(e.x, e.y))) log(state, `${e.name} помітив тебе.`, "warn");
      } else continue;
    }

    // Чорнильна тінь: миготить крізь тіні ближче до гравця
    if (edef.blink) {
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

    // далекобійні: Споровик жбурляє спору, Чорнильний вогник плює чорнилом
    if (edef.ranged && !edef.boss) {
      if (e.shootCd > 0) e.shootCd--;
      const rg = edef.ranged;
      if (ed >= rg.min && ed <= rg.max && losClear(state, e.x, e.y, p.x, p.y) && e.shootCd <= 0) {
        const r = rollDamage(state.rng, Math.max(1, e.atk + (rg.atkMod || 0)), getDefense(p));
        e.shootCd = rg.cd;
        hurtPlayer(state, r.damage, events, `${e.name} ${e.kind === "wisp" ? "плює чорнилом" : "жбурляє спору"}${r.crit ? " КРИТ!" : ""}`,
          { crit: r.crit, id: e.id, x: e.x, y: e.y, kind: e.kind, ranged: true });
        if (state._skipEnemyTurn) { delete state._skipEnemyTurn; return; }
        if (state.status !== "playing") break;
        continue;
      }
    }

    const steps = edef.speed || 1;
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
function openChest(state, chest, events) {
  const p = state.player;
  const r = state.rng();
  let reward = "";
  if (r < 0.42) {
    const gold = Math.round((18 + state.depth * 4) * (1 + (p.goldBonus || 0)));
    p.gold += gold;
    state.stats.goldCollected += gold;
    reward = `+${gold} металу`;
    events.push({ type: "chest", kind: "gold", amount: gold, x: chest.x, y: chest.y });
  } else if (r < 0.72) {
    const n = 1 + (state.rng() < 0.4 ? 1 : 0);
    p.potions.heal = (p.potions.heal || 0) + n;
    reward = `Настій життя ×${n}`;
    events.push({ type: "chest", kind: "potion", amount: n, x: chest.x, y: chest.y });
  } else if (r < 0.86) {
    p.tapes = (p.tapes || 0) + 1;
    reward = "Котушка зліпка ×1";
    events.push({ type: "chest", kind: "tape", amount: 1, x: chest.x, y: chest.y });
  } else {
    const tier = Math.min(8, 1 + Math.ceil((state.depth + 1) / 2));
    const slot = state.rng() < 0.5 ? "weapon" : "armor";
    const row = (slot === "weapon" ? WEAPONS : ARMORS).find(x => x.tier === tier) || WEAPONS[0];
    if (slot === "weapon") {
      if (row.bonus > p.weapon.bonus) { p.weapon = { name: row.name, bonus: row.bonus, tier: row.tier }; reward = `${row.name} (+${row.bonus} атк)`; events.push({ type: "equip", slot: "weapon", name: row.name, bonus: row.bonus }); }
      else { const g = 8 + state.depth * 2; p.gold += g; state.stats.goldCollected += g; reward = `+${g} металу (зброя зайва)`; events.push({ type: "chest", kind: "gold", amount: g, x: chest.x, y: chest.y }); }
    } else {
      if (row.bonus > p.armor.bonus) { p.armor = { name: row.name, bonus: row.bonus, tier: row.tier }; reward = `${row.name} (+${row.bonus} зах)`; events.push({ type: "equip", slot: "armor", name: row.name, bonus: row.bonus }); }
      else { const g = 8 + state.depth * 2; p.gold += g; state.stats.goldCollected += g; reward = `+${g} металу (броня зайва)`; events.push({ type: "chest", kind: "gold", amount: g, x: chest.x, y: chest.y }); }
    }
  }
  const guardCount = 1 + (state.rng() < 0.45 ? 1 : 0);
  const spots = freeTilesNear(state, chest.x, chest.y, 2, guardCount);
  for (const spot of spots) {
    const kind = pickEnemyKind(state.depth, state.rng);
    const guard = makeEnemy(state, kind, spot.x, spot.y, state.depth >= 3 && state.rng() < 0.3);
    guard.awake = true;
    state.enemies.push(guard);
  }
  log(state, `Скриня відкрита: ${reward}. Гниль почула тебе — ворогів: ${spots.length}.`, "warn");
  events.push({ type: "chestOpen", reward, guards: spots.length, x: chest.x, y: chest.y });
}

function pickupAt(state, x, y, events) {
  const p = state.player;
  const here = state.items.filter(it => it.x === x && it.y === y);
  if (!here.length) return;
  for (const it of here) {
    if (it.kind === "chest") {
      openChest(state, it, events);
      continue;
    }
    if (it.kind === "gold") {
      const gain = Math.round(it.amount * (1 + (p.goldBonus || 0)));
      p.gold += gain;
      state.stats.goldCollected += gain;
      log(state, `Знайдено +${gain} металу.`, "good");
      events.push({ type: "pickup", kind: "gold", amount: gain, x, y });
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
  const p = state.player;
  if ((p.descendHeal || 0) > 0 && p.hp < p.maxhp) {
    const before = p.hp;
    p.hp = Math.min(p.maxhp, p.hp + p.descendHeal);
    log(state, `Дружня полиця: +${p.hp - before} HP.`, "good");
    events.push({ type: "descendHeal", amount: p.hp - before });
  }
}

/* ---------- player actions ---------- */
export function waitTurn(state) {
  const events = [];
  if (state.status !== "playing") return events;
  state.turn++;
  enemyTurn(state, events);
  computeFov(state);
  return events;
}

export function movePlayer(state, dx, dy) {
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
    } else if (t === T.SEALED) {
      log(state, "Сходи запечатано. Перемани господаря поверху — і печатка впаде.", "warn");
      events.push({ type: "sealed", x: nx, y: ny });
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
export function takeSnapshot(state) {
  const { rng, snapshot, ...rest } = state;
  const data = structuredClone(rest);
  data.snapshot = null;
  return { data, rngState: typeof rng.getState === "function" ? rng.getState() : null };
}

export function restoreSnapshot(state, snap) {
  const rng = state.rng;
  for (const k of Object.keys(state)) delete state[k];
  const data = structuredClone(snap.data);
  for (const k of Object.keys(data)) state[k] = data[k];
  state.rng = rng;
  if (snap.rngState !== null && typeof rng.setState === "function") rng.setState(snap.rngState);
  state.snapshot = null;
  return state;
}

export function saveSnapshot(state) {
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

export function useAbility(state) {
  const events = [];
  if (state.status !== "playing") return events;
  const p = state.player;
  const cls = CLASSES[state.classId] || CLASSES.archivist;
  const ability = cls.ability;
  if ((state.abilityCd || 0) > 0) {
    log(state, `Здібність «${ability.name}» перезаряджається (${state.abilityCd}).`, "dim");
    events.push({ type: "denied" });
    return events;
  }
  const visibleFoes = state.enemies.filter(e => e.hp > 0 && state.visible.has(idx(e.x, e.y)));
  let did = false;
  if (ability.id === "mark") {
    if (!visibleFoes.length) { log(state, "Немає видимої цілі для позначки.", "dim"); events.push({ type: "denied" }); return events; }
    visibleFoes.sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
    const target = visibleFoes[0];
    target.marked = true;
    target.awake = true;
    log(state, `Позначено: ${target.name}. По ньому +2 шкоди.`, "good");
    events.push({ type: "ability", ability: "mark", name: ability.name, x: target.x, y: target.y, targetKind: target.kind });
    did = true;
  } else if (ability.id === "shield") {
    p.shield = Math.max(p.shield || 0, 8);
    log(state, `Щит палітурки: щит оновлено до ${p.shield}.`, "good");
    events.push({ type: "ability", ability: "shield", name: ability.name });
    did = true;
  } else if (ability.id === "knife") {
    const targets = visibleFoes.filter(e => chebyshev(e.x, e.y, p.x, p.y) <= 5 && losClear(state, e.x, e.y, p.x, p.y));
    if (!targets.length) { log(state, "Немає цілі в межах 5 клітинок.", "dim"); events.push({ type: "denied" }); return events; }
    targets.sort((a, b) => chebyshev(a.x, a.y, p.x, p.y) - chebyshev(b.x, b.y, p.x, p.y));
    const t = targets[0];
    const r = rollDamage(state.rng, getAttack(p), t.def, 0.1 + (p.critBonus || 0));
    t.hp -= r.damage;
    t.awake = true;
    log(state, `Ніж цензора влучає в ${t.name.toLowerCase()}: −${r.damage}${r.crit ? " КРИТ!" : ""} (у нього ${Math.max(0, t.hp)}/${t.maxhp} HP).`, r.crit ? "good" : "meh");
    events.push({ type: "ability", ability: "knife", name: ability.name, x: t.x, y: t.y, damage: r.damage, crit: r.crit, targetKind: t.kind });
    if (t.hp <= 0) killEnemy(state, t, events);
    else checkBossThresholds(state, t, events);
    did = true;
  } else if (ability.id === "flash") {
    if (!visibleFoes.length) { log(state, "Немає видимих ворогів для спалаху.", "dim"); events.push({ type: "denied" }); return events; }
    const dmg = 4 + p.level;
    events.push({ type: "ability", ability: "flash", name: ability.name, damage: dmg });
    for (const e of visibleFoes) {
      if (state.status !== "playing") break;
      e.hp -= dmg;
      e.awake = true;
      log(state, `Спалах знання б'є ${e.name.toLowerCase()}: −${dmg}.`, "good");
      events.push({ type: "abilityHit", ability: "flash", x: e.x, y: e.y, damage: dmg, kind: e.kind });
      if (e.hp <= 0) killEnemy(state, e, events);
      else checkBossThresholds(state, e, events);
    }
    did = true;
  }
  if (!did) return events;
  state.abilityCd = (ability.cd || 0) + 1;
  state.turn++;
  if (state.status === "playing") enemyTurn(state, events);
  computeFov(state);
  return events;
}

export function usePotion(state, kind) {
  const events = [];
  if (state.status !== "playing") return events;
  const p = state.player;
  const def = POTIONS[kind];
  if (!def || !((p.potions[kind] || 0) > 0)) {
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
  } else if (kind === "ink") {
    const candidates = [];
    for (let i = 0; i < W * H; i++) {
      const t = state.tiles[i];
      if (t === T.WALL || t === T.STAIRS || t === T.SEALED || t === T.FOUNTAIN) continue;
      const x = i % W, y = Math.floor(i / W);
      if (x === p.x && y === p.y) continue;
      if (enemyAt(state, x, y)) continue;
      if (state.items.some(it => it.x === x && it.y === y)) continue;
      candidates.push({ x, y });
    }
    if (candidates.length) {
      const safe = candidates.filter(c => !state.enemies.some(e => e.hp > 0 && e.awake && chebyshev(c.x, c.y, e.x, e.y) <= 3));
      const pool = safe.length ? safe : candidates;
      const spot = pool[Math.floor(state.rng() * pool.length) % pool.length];
      p.x = spot.x; p.y = spot.y;
      log(state, "Ти розчиняєшся в чорнилі й виринаєш в іншому місці поверху.", "good");
      events.push({ type: "potion", kind: "ink", x: p.x, y: p.y });
    } else {
      events.push({ type: "potion", kind: "ink", x: p.x, y: p.y });
    }
  }
  enemyTurn(state, events);
  computeFov(state);
  return events;
}

/* ---------- click / path step ---------- */
export function stepToward(state, tx, ty) {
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
export function snapshot(state) {
  const p = state.player;
  return {
    depth: state.depth, status: state.status, turn: state.turn, classId: state.classId,
    player: { x: p.x, y: p.y, hp: p.hp, maxhp: p.maxhp, level: p.level, xp: p.xp, atkBase: p.atkBase, defBase: p.defBase, gold: p.gold, tapes: p.tapes, shield: p.shield || 0, abilityCd: state.abilityCd || 0, weapon: p.weapon, armor: p.armor, potions: p.potions },
    enemies: state.enemies.map(e => ({ id: e.id, kind: e.kind, name: e.name, x: e.x, y: e.y, hp: e.hp, atk: e.atk, elite: !!e.elite, marked: !!e.marked, awake: e.awake, enraged: !!e.enraged, phase2: !!e.phase2 })),
    items: state.items.map(it => ({ ...it })),
    archive: { ...state.archive },
    pages: [...(state.pages || [])],
    pageChoices: [...(state.pageChoices || [])],
    snapshotDepth: state.snapshot ? state.snapshot.data.depth : null,
    bossKind: state.bossKind || null,
    sealedStairs: state.sealedStairs ? { ...state.sealedStairs } : null,
    alarmTriggered: !!state.alarmTriggered,
    biome: biomeForDepth(state.depth).id,
    rewinds: state.stats.rewinds || 0,
    score: score(state)
  };
}
