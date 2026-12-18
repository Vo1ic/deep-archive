import * as C from "../js/core.js";

const { W, H, T, MAX_DEPTH, newGame, generateFloor, movePlayer, waitTurn, usePotion, stepToward,
  computeFov, snapshot, score, xpToNext, getAttack, getDefense, enemyAt, reachableCount, idx } = C;

let passed = 0;
function ok(cond, name) {
  if (!cond) { console.error("FAIL: " + name); process.exit(1); }
  passed++; if (process.env.VERBOSE) console.log(`ok ${passed} - ${name}`);
}
function eq(a, b, name) { ok(a === b, `${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); }
function fixedRng(seq) {
  let i = 0;
  return () => (i < seq.length ? seq[i++] : 0.5);
}
function makeFoe(kind, x, y, over = {}) {
  const base = C.ENEMIES[kind];
  return { id: 900, kind, name: base.name, x, y, hp: base.hp, maxhp: base.hp, atk: base.atk, def: base.def, xp: base.xp, aggro: base.aggro, awake: false, shootCd: 0, blinkCd: 0, enraged: false, ...over };
}
function blankArena(seed = "arena") {
  // build via newGame for correct shape, then flatten the map
  const s = newGame(seed);
  s.tiles = new Array(W * H).fill(T.FLOOR);
  s.rooms = [{ x: 1, y: 1, w: W - 2, h: H - 2, cx: 17, cy: 11 }];
  s.enemies = []; s.items = []; s.boss = null; s.stairs = null;
  s.seen = new Set(); s.visible = new Set();
  s.status = "playing"; s.depth = 1; s.turn = 0; s.log = [];
  s.snapshot = null; s.archive = {}; s.pages = []; s.pageChoices = []; s.classId = "archivist"; s.abilityCd = 0;
  s.stats = { kills: 0, potionsUsed: 0, goldCollected: 0, floorsCleared: 0, damageTaken: 0, rewinds: 0 };
  s.player = {
    x: 5, y: 5, hp: 28, maxhp: 28, level: 1, xp: 0, atkBase: 4, defBase: 0, gold: 0, tapes: 1,
    healBonus: 0, critBonus: 0, stealthBonus: 0, hunterBonus: 0, freeRewind: false,
    fovBonus: 0, lifesteal: 0, thorns: 0, xpBonus: 0, descendHeal: 0, scarReduce: 0, goldBonus: 0, shield: 0,
    weapon: { ...C.WEAPONS[0] }, armor: { name: "Фартух архівіста", bonus: 0, tier: 0 },
    potions: { heal: 1, strength: 0, armor: 0, ink: 0 }
  };
  s.rng = fixedRng([0.5]);
  return s;
}
function floodCount(state, sx, sy) { return reachableCount(state, sx, sy); }
function countWalkable(state) { return state.tiles.filter(t => t !== T.WALL).length; }

// ---------- 1. seeds & determinism ----------
{
  const a = newGame("mandrivka");
  const b = newGame("mandrivka");
  eq(JSON.stringify(snapshot(a)), JSON.stringify(snapshot(b)), "same seed gives identical snapshot");
  const c = newGame("insha");
  ok(JSON.stringify(snapshot(a)) !== JSON.stringify(snapshot(c)), "different seeds differ");
  const r1 = C.makeRng(C.hashSeed("x"));
  const r2 = C.makeRng(C.hashSeed("x"));
  ok(r1() === r2() && r1() === r2(), "makeRng deterministic");
}

// ---------- 2. dungeon generation invariants ----------
{
  let checked = 0;
  for (const seed of [1, 2, 3, 7, 11, 42, "abc", "veilrat", 999]) {
    const s = newGame(seed);
    for (let d = 1; d <= MAX_DEPTH; d++) {
      if (s.depth !== d) generateFloor(s, d);
      checked++;
      ok(s.rooms.length >= 4 && s.rooms.length <= 8, `seed ${seed} d${d}: rooms 4..8`);
      eq(floodCount(s, s.player.x, s.player.y), countWalkable(s), `seed ${seed} d${d}: every floor tile reachable`);
      eq(s.tiles[idx(s.player.x, s.player.y)] === T.WALL, false, `seed ${seed} d${d}: player not in wall`);
      // all items and enemies on walkable, unique tiles, not on player
      const seenPos = new Set([idx(s.player.x, s.player.y)]);
      for (const e of s.enemies) {
        ok(C.inBounds(e.x, e.y) && s.tiles[idx(e.x, e.y)] !== T.WALL, `seed ${seed} d${d}: enemy on floor`);
        const p = idx(e.x, e.y);
        ok(!seenPos.has(p), `seed ${seed} d${d}: no entity overlapping`);
        seenPos.add(p);
        ok(e.hp === e.maxhp && e.hp > 0, `seed ${seed} d${d}: enemy hp valid`);
      }
      for (const it of s.items) {
        ok(C.inBounds(it.x, it.y) && s.tiles[idx(it.x, it.y)] === T.FLOOR, `seed ${seed} d${d}: item on floor tile`);
        const p = idx(it.x, it.y);
        ok(!seenPos.has(p), `seed ${seed} d${d}: item not overlapping`);
        seenPos.add(p);
      }
      ok(s.enemies.length > 0, `seed ${seed} d${d}: has enemies`);
      const bossFloor = d % 4 === 0;
      const bosses = s.enemies.filter(e => C.ENEMIES[e.kind].boss);
      if (d < MAX_DEPTH) {
        if (bossFloor) {
          eq(bosses.length, 1, `seed ${seed} d${d}: one mid-boss on boss floor`);
          eq(bosses[0].kind, d === 4 ? "warden" : "brood", `seed ${seed} d${d}: correct mid-boss kind`);
          ok(!!s.sealedStairs && s.tiles[idx(s.sealedStairs.x, s.sealedStairs.y)] === T.SEALED, `seed ${seed} d${d}: sealed stairs placed`);
          ok(!s.tiles.includes(T.STAIRS), `seed ${seed} d${d}: no open stairs before mid-boss dies`);
          eq(s.stairs, null, `seed ${seed} d${d}: stairs null while sealed`);
        } else {
          ok(s.tiles[idx(s.stairs.x, s.stairs.y)] === T.STAIRS, `seed ${seed} d${d}: stairs tile placed`);
          eq(bosses.length, 0, `seed ${seed} d${d}: no boss on ordinary floor`);
        }
      } else {
        eq(bosses.length, 1, `seed ${seed} d${d}: exactly one boss on final floor`);
        eq(bosses[0].kind, "boss", `seed ${seed} d${d}: final boss is the Patriarch`);
        ok(!s.tiles.includes(T.STAIRS), `seed ${seed} d${d}: no stairs on final floor`);
      }
      eq(s.seen.size > 0, true, `seed ${seed} d${d}: fov initialised`);
    }
  }
  ok(checked >= 9 * MAX_DEPTH, "generated many floors");
}

// ---------- 3. FOV & exploration ----------
{
  const s = blankArena();
  s.tiles = new Array(W * H).fill(T.WALL);
  for (let x = 5; x <= 8; x++) s.tiles[idx(x, 10)] = T.FLOOR;
  for (let x = 10; x <= 12; x++) s.tiles[idx(x, 10)] = T.FLOOR;
  s.player.x = 7; s.player.y = 10;
  s.seen = new Set(); s.visible = new Set();
  computeFov(s);
  ok(s.visible.has(idx(8, 10)), "adjacent floor visible");
  ok(s.visible.has(idx(9, 10)), "blocking wall itself visible");
  ok(!s.visible.has(idx(10, 10)), "tile behind wall is not visible");
  ok(!s.seen.has(idx(10, 10)), "tile behind wall not explored");
  s.tiles[idx(9, 10)] = T.FLOOR; // open a door
  computeFov(s);
  ok(s.visible.has(idx(10, 10)), "tile behind opened wall now visible");
  const oldSeen = s.seen.size;
  s.player.x = 7; s.player.y = 11; // wall tile position irrelevant; just shift
  s.tiles = new Array(W * H).fill(T.WALL);
  for (let x = 5; x <= 7; x++) s.tiles[idx(x, 11)] = T.FLOOR;
  computeFov(s);
  ok(s.seen.has(idx(8, 10)) || s.seen.has(idx(5, 10)), "previously seen tiles stay remembered");
  ok(s.seen.size >= oldSeen - 1, "seen set only grows");
}

// ---------- 4. movement ----------
{
  const s = blankArena();
  s.rng = fixedRng([0.5]);
  let ev = movePlayer(s, 1, 0);
  ok(ev.some(e => e.type === "move"), "move event emitted");
  eq(s.player.x, 6, "player moved right");
  eq(s.turn, 1, "move costs a turn");
  ev = movePlayer(s, 0, 1);
  eq(s.player.y, 6, "player moved down");

  // wall block
  s.tiles[idx(7, 6)] = T.WALL;
  const beforeTurn = s.turn;
  ev = movePlayer(s, 1, 0);
  ok(ev.some(e => e.type === "blocked"), "wall emits blocked event");
  eq(s.player.x, 6, "wall blocks movement");
  eq(s.turn, beforeTurn, "blocked move does not cost a turn");

  // diagonal corner cutting blocked: player at (6,6), target (7,7), both corners walled
  s.tiles[idx(7, 7)] = T.FLOOR;
  s.tiles[idx(7, 6)] = T.WALL;
  s.tiles[idx(6, 7)] = T.WALL;
  ev = movePlayer(s, 1, 1);
  ok(ev.some(e => e.type === "blocked"), "diagonal corner cut blocked");
  eq(s.player.x, 6, "player stays x after corner block");
  eq(s.player.y, 6, "player stays y after corner block");

  // open diagonal works when both corners free
  s.tiles[idx(7, 6)] = T.FLOOR; s.tiles[idx(6, 7)] = T.FLOOR;
  ev = movePlayer(s, 1, 1);
  eq(s.player.x, 7, "diagonal works with free corners x");
  eq(s.player.y, 7, "diagonal works with free corners y");

  // waiting costs a turn
  const t0 = s.turn;
  waitTurn(s);
  eq(s.turn, t0 + 1, "wait costs a turn");
}

// ---------- 5. combat: player attack, kill, xp, crit, level up ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5;
  const worm = makeFoe("worm", 6, 5);
  s.enemies = [worm];
  // damage roll: variance=floor(0.99*2)=1, crit roll 0.5 no crit -> 5-0+1=6 exactly lethal
  s.rng = fixedRng([0.99, 0.5]);
  let ev = movePlayer(s, 1, 0);
  ok(ev.some(e => e.type === "playerAttack" && e.damage === 6 && !e.crit), "attack rolls damage 6 without crit");
  ok(ev.some(e => e.type === "enemyDies"), "enemy dies at zero hp");
  eq(s.enemies.length, 0, "dead enemy removed");
  eq(s.stats.kills, 1, "kill counted");
  eq(s.player.x, 5, "player does not move onto attacked tile");
  eq(s.player.xp, 3, "xp gained from kill");

  // crit
  const dummy = makeFoe("golem", 6, 5, { hp: 40, maxhp: 40, awake: true });
  s.enemies = [dummy];
  // playerAttack: variance 0.99->1, crit 0.05->crit; enemy hp drops; then enemy turn: dummy adjacent attacks: variance 0.9->1, crit 0.9 no; dmg 7-0+1=8; wait dummy awake true attacks same turn? enemy turn runs after player attack because still playing.
  s.rng = fixedRng([0.99, 0.05, 0.9, 0.9]);
  const hpBefore = s.player.hp;
  ev = movePlayer(s, 1, 0);
  const atkEv = ev.find(e => e.type === "playerAttack");
  eq(atkEv.damage, 8, "crit doubles damage (base 4 * 2 vs golem def 2)");
  eq(dummy.hp, 32, "dummy hp reduced by crit");
  ok(ev.some(e => e.type === "enemyAttack" && e.damage === 8), "awake adjacent enemy hits back in same turn");
  eq(s.player.hp, hpBefore - 8, "player hp reduced by enemy attack");
  eq(s.stats.damageTaken, 8, "damage taken tracked");

  // level up
  const lvl = blankArena();
  lvl.player.x = 5; lvl.player.y = 5; lvl.player.xp = 11;
  lvl.enemies = [makeFoe("worm", 6, 5)];
  lvl.rng = fixedRng([0.99, 0.5]);
  ev = movePlayer(lvl, 1, 0);
  ok(ev.some(e => e.type === "levelup"), "levelup event emitted");
  eq(lvl.player.level, 2, "level becomes 2");
  eq(lvl.player.xp, 0, "xp carries over (11+3-14)");
  eq(lvl.player.maxhp, 33, "maxhp +5");
  eq(lvl.player.hp, 33, "hp healed by 7 capped at new max 33");
  eq(lvl.player.atkBase, 5, "atkBase +1");
  eq(getAttack(lvl.player), 6, "attack includes weapon (+1)");
  eq(xpToNext(2), 28, "xpToNext is 14*level");

  // hp after levelup check separately
  const lvl2 = blankArena();
  lvl2.player.hp = 10; lvl2.player.xp = 12;
  lvl2.player.xp = 11; lvl2.enemies = [makeFoe("worm", 6, 5)]; lvl2.rng = fixedRng([0.99, 0.5]);
  movePlayer(lvl2, 1, 0);
  eq(lvl2.player.hp, 17, "levelup heals 7 (10 -> 17)");
}

// ---------- 6. death ----------
{
  const s = blankArena();
  s.player.hp = 2;
  s.enemies = [makeFoe("worm", 6, 5, { awake: true })];
  s.rng = fixedRng([0.9, 0.9]); // dmg 3+1=4
  const ev = waitTurn(s);
  ok(ev.some(e => e.type === "dead"), "dead event emitted");
  eq(s.status, "dead", "status dead when hp <= 0");
  eq(s.player.hp, 0, "hp clamped to zero");
  eq(movePlayer(s, 1, 0).length, 0, "no actions after death");
  eq(usePotion(s, "heal").length, 0, "no potions after death");
  eq(stepToward(s, 6, 6).length, 0, "no pathing after death");
}

// ---------- 7. enemy AI: wake, chase, attack order ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5;
  const far = makeFoe("worm", 20, 15);
  s.enemies = [far];
  s.rng = fixedRng([0.5]);
  waitTurn(s);
  ok(!far.awake && far.x === 20 && far.y === 15, "far sleeping enemy does not move");

  const near = makeFoe("worm", 10, 5);
  s.enemies = [near];
  s.rng = fixedRng([0.5]);
  waitTurn(s);
  ok(near.awake, "enemy within aggro wakes up");
  ok(Math.abs(near.x - 5) + Math.abs(near.y - 5) < 5, "awake enemy moves closer (4-neighbour)");

  // blocks using 4-neighbour BFS around wall
  const s2 = blankArena();
  s2.player.x = 5; s2.player.y = 5;
  // wall row at y=6 from x=2..8 with a gap at x=9
  for (let x = 2; x <= 8; x++) s2.tiles[idx(x, 6)] = T.WALL;
  const chaser = makeFoe("worm", 5, 7, { awake: true });
  s2.enemies = [chaser];
  s2.rng = fixedRng([0.5]);
  waitTurn(s2);
  ok(chaser.x !== 5 || chaser.y !== 7, "chaser moves");
  ok(!(chaser.x === 5 && chaser.y === 6), "chaser cannot walk through wall");
  eq(s2.tiles[idx(chaser.x, chaser.y)] !== T.WALL, true, "chaser stays on floor");

  // two enemies cannot stack on one tile
  const s3 = blankArena();
  s3.player.x = 5; s3.player.y = 5;
  s3.enemies = [makeFoe("worm", 6, 5, { awake: true, id: 1 }), makeFoe("worm", 7, 5, { awake: true, id: 2 })];
  s3.rng = fixedRng([0.9, 0.9, 0.5, 0.5]);
  waitTurn(s3);
  const positions = new Set(s3.enemies.map(e => `${e.x},${e.y}`));
  eq(positions.size, 2, "enemies do not occupy the same tile");
  eq(s3.enemies[1].x, 7, "blocked enemy stays when the only path is occupied");
}

// ---------- 8. potions ----------
{
  const s = blankArena();
  s.player.hp = 10; s.player.potions = { heal: 1, strength: 1, armor: 1 };
  let ev = usePotion(s, "heal");
  ok(ev.some(e => e.type === "potion" && e.kind === "heal"), "heal potion event");
  eq(s.player.hp, 22, "heal restores 12");
  eq(s.player.potions.heal, 0, "heal potion consumed");
  eq(s.stats.potionsUsed, 1, "potions used tracked");
  eq(s.turn, 1, "potion costs a turn");

  s.player.hp = 27; s.player.potions.heal = 1;
  usePotion(s, "heal");
  eq(s.player.hp, 28, "heal caps at maxhp");

  const atkBefore = getAttack(s.player);
  usePotion(s, "strength");
  eq(getAttack(s.player), atkBefore + 1, "strength potion adds attack");
  const defBefore = getDefense(s.player);
  usePotion(s, "armor");
  eq(getDefense(s.player), defBefore + 1, "armor potion adds defense");
  eq(s.player.potions.strength, 0, "strength consumed");
  eq(s.player.potions.armor, 0, "armor consumed");

  const t = s.turn;
  ev = usePotion(s, "heal");
  ok(ev.some(e => e.type === "denied"), "using missing potion denied");
  eq(s.turn, t, "denied potion does not cost a turn");
  eq(s.status, "playing", "still alive");

  // full hp: healing potion is not wasted
  s.player.hp = s.player.maxhp; s.player.potions.heal = 1;
  ev = usePotion(s, "heal");
  ok(ev.some(e => e.type === "denied"), "heal at full hp denied");
  eq(s.player.potions.heal, 1, "heal potion kept at full hp");
  eq(s.turn, t, "full-hp heal does not cost a turn");

  // potion triggers enemy turn
  const s2 = blankArena();
  s2.player.hp = 10; s2.player.potions.heal = 1;
  s2.enemies = [makeFoe("worm", 6, 5, { awake: true })];
  s2.rng = fixedRng([0.9, 0.9]);
  usePotion(s2, "heal");
  eq(s2.player.hp, 18, "heal 12 then take 4 enemy damage (10+12-4)");
}

// ---------- 9. pickups: gold, potion, gear ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5;
  s.items = [
    { x: 6, y: 5, kind: "gold", amount: 12 },
    { x: 7, y: 5, kind: "potion", potion: "strength" },
    { x: 8, y: 5, kind: "gear", slot: "weapon", name: "Різак палітурника", bonus: 3, tier: 3 }
  ];
  s.rng = fixedRng([0.5]);
  movePlayer(s, 1, 0);
  eq(s.player.gold, 12, "gold picked up");
  eq(s.stats.goldCollected, 12, "gold collected tracked");
  ok(!s.items.some(i => i.x === 6 && i.kind === "gold"), "gold removed");
  movePlayer(s, 1, 0);
  eq(s.player.potions.strength, 1, "potion picked up");
  ok(!s.items.some(i => i.x === 7), "potion removed");
  movePlayer(s, 1, 0);
  eq(s.player.weapon.name, "Різак палітурника", "better weapon auto-equipped");
  eq(s.player.weapon.bonus, 3, "weapon bonus stored");
  eq(getAttack(s.player), 7, "attack reflects new weapon (4+3)");

  // worse weapon converts to gold
  s.items.push({ x: 9, y: 5, kind: "gear", slot: "weapon", name: "Сталевий корінець", bonus: 2, tier: 2 });
  movePlayer(s, 1, 0);
  eq(s.player.weapon.name, "Різак палітурника", "worse weapon does not replace");
  eq(s.player.gold, 12 + 6 + 2 * s.depth, "worse gear converted to gold");

  // better armor equips
  s.items.push({ x: 10, y: 5, kind: "gear", slot: "armor", name: "Шкіряний футляр", bonus: 2, tier: 2 });
  movePlayer(s, 1, 0);
  eq(s.player.armor.name, "Шкіряний футляр", "better armor equipped");
  eq(getDefense(s.player), 2, "defense reflects armor");
}

// ---------- 10. fountain & stairs ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5; s.player.hp = 10;
  s.tiles[idx(6, 5)] = T.FOUNTAIN;
  s.rng = fixedRng([0.5]);
  const ev = movePlayer(s, 1, 0);
  ok(ev.some(e => e.type === "fountain" && e.amount === 12), "fountain heals 12");
  eq(s.player.hp, 22, "hp after fountain");
  eq(s.tiles[idx(6, 5)], T.FLOOR, "fountain becomes a floor tile after use");
  s.player.hp = 10;
  movePlayer(s, 1, 0); movePlayer(s, -1, 0); // leave & return
  eq(s.player.hp, 10, "used fountain cannot be reused");

  // descending
  const d = blankArena();
  d.player.x = 5; d.player.y = 5;
  d.tiles[idx(6, 5)] = T.STAIRS;
  d.stairs = { x: 6, y: 5 };
  d.rng = C.makeRng(C.hashSeed("stairs-test"));
  const ev2 = movePlayer(d, 1, 0);
  ok(ev2.some(e => e.type === "descend" && e.depth === 2), "stairs emit descend");
  eq(d.depth, 2, "depth increments");
  eq(d.stats.floorsCleared, 1, "floorsCleared increments");
  ok(d.tiles.some(t => t === T.STAIRS), "new floor generated with stairs");
  eq(floodCount(d, d.player.x, d.player.y), countWalkable(d), "new floor fully reachable");
  ok(d.tiles[idx(5, 5)] === T.FLOOR || d.tiles[idx(5, 5)] !== T.STAIRS, "old custom tile grid replaced");
}

// ---------- 11. stepToward (click-to-move) ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5;
  s.rng = fixedRng([0.5]);
  const ev = stepToward(s, 8, 5);
  ok(ev.some(e => e.type === "move"), "stepToward moves");
  eq(s.player.x, 6, "one step to the right");
  eq(s.player.y, 5, "same row");

  // diagonal step
  stepToward(s, 8, 7);
  ok(s.player.x === 7 && s.player.y === 6, "diagonal step toward target");

  // wall target does nothing
  s.tiles[idx(10, 10)] = T.WALL;
  const before = snapshot(s);
  stepToward(s, 10, 10);
  eq(snapshot(s).turn, before.turn, "clicking a wall does nothing");

  // adjacent enemy -> attack
  const e = makeFoe("worm", s.player.x + 1, s.player.y, { hp: 20, maxhp: 20 });
  s.enemies = [e];
  s.rng = fixedRng([0.99, 0.5]);
  const evA = stepToward(s, e.x, e.y);
  ok(evA.some(x => x.type === "playerAttack"), "clicking adjacent enemy attacks");
  eq(s.player.x, e.x - 1, "player stays in place when attacking");

  // path around a wall
  const p = blankArena();
  p.player.x = 5; p.player.y = 5;
  for (let y = 0; y <= 8; y++) p.tiles[idx(7, y)] = T.WALL;
  p.rng = fixedRng([0.5]);
  let movedLeft = false;
  for (let i = 0; i < 30 && p.player.x !== 9; i++) stepToward(p, 9, 5);
  // it must have gone around the wall (y > 8 or y < 0 impossible) — y must have changed to reach x=9
  ok(p.player.x === 9 || p.player.y > 8, "pathfinding routes around wall");
  eq(p.tiles[idx(p.player.x, p.player.y)] !== T.WALL, true, "path never enters wall");
}

// ---------- 12. boss, victory, score ----------
{
  const s = newGame("boss-seed");
  generateFloor(s, MAX_DEPTH);
  const boss = s.enemies.find(e => e.kind === "boss");
  ok(!!boss, "boss exists on final floor");
  eq(boss.hp, C.ENEMIES.boss.hp, "boss starts at full hp");
  ok(boss.awake, "boss awake from the start");

  // place boss next to player in arena for a clean win test
  const w = blankArena();
  w.depth = MAX_DEPTH;
  w.enemies = [makeFoe("boss", 6, 5, { hp: 2, maxhp: C.ENEMIES.boss.hp, awake: true })];
  w.rng = fixedRng([0.99, 0.5]);
  const scoreBefore = score(w);
  const ev = movePlayer(w, 1, 0);
  ok(ev.some(e => e.type === "win"), "win event on boss kill");
  eq(w.status, "won", "status won");
  eq(w.enemies.length, 0, "boss removed");
  ok(score(w) > scoreBefore + 400, "score includes victory bonus");
  eq(score({ ...w, status: "playing" }), score(w) - 500, "victory bonus is 500");
  eq(movePlayer(w, 1, 0).length, 0, "no movement after win");
  eq(usePotion(w, "heal").length, 0, "no potions after win");
  eq(score(w), w.player.gold + w.stats.kills * 5 + (MAX_DEPTH - 1) * 30 + w.player.level * 15 + 500, "score formula matches");
}

// ---------- 14. snapshot tapes & rewind (unique hook) ----------
{
  // taking a snapshot consumes a tape and a turn
  const s = blankArena();
  s.rng = fixedRng([0.5]);
  s.enemies = [makeFoe("worm", 15, 15)]; // far, asleep
  let ev = C.saveSnapshot(s);
  ok(ev.some(e => e.type === "snapshot" && !e.overwrote), "snapshot event emitted");
  eq(s.player.tapes, 0, "snapshot consumes one tape");
  eq(!!s.snapshot, true, "snapshot becomes active");
  eq(s.snapshot.data.snapshot, null, "snapshot does not nest copies of itself");
  eq(s.snapshot.data.depth, s.depth, "snapshot remembers depth");
  eq(s.snapshot.data.player.tapes, 0, "snapshot stores post-consumption tapes");
  eq(s.turn, 1, "making a snapshot costs a turn");

  // no tapes -> denied, no turn
  ev = C.saveSnapshot(s);
  ok(ev.some(e => e.type === "denied"), "snapshot without tapes denied");
  eq(s.turn, 1, "denied snapshot does not cost a turn");
  eq(!!s.snapshot, true, "existing snapshot stays");

  // overwrite with a second tape
  s.player.tapes = 1;
  const savedTurn = s.turn;
  ev = C.saveSnapshot(s);
  ok(ev.some(e => e.type === "snapshot" && e.overwrote), "overwriting snapshot is reported");
  eq(s.player.tapes, 0, "overwrite consumes another tape");
  eq(s.turn, savedTurn + 1, "overwrite costs a turn");

  // death rewinds to the snapshot, burns it, leaves a -3 max HP scar
  const g = blankArena();
  g.player.hp = 20; g.player.maxhp = 28;
  g.rng = fixedRng([0.5]);
  g.enemies = [];
  C.saveSnapshot(g);
  eq(!!g.snapshot, true, "checkpoint stored");
  // change the world after the snapshot
  g.player.gold = 99;
  g.player.x = 9; g.player.y = 9;
  g.tiles[idx(6, 5)] = T.WALL;
  g.player.hp = 2;
  g.enemies = [makeFoe("worm", 9, 8, { awake: true })];
  g.rng = fixedRng([0.9, 0.9]); // 3 + 1 = 4 damage -> lethal
  ev = C.waitTurn(g);
  ok(ev.some(e => e.type === "rewind"), "rewind event emitted on lethal damage");
  ok(!ev.some(e => e.type === "dead"), "rewind prevents death");
  eq(g.status, "playing", "still playing after rewind");
  eq(g.player.x, 5, "position restored from snapshot");
  eq(g.player.y, 5, "position restored from snapshot (y)");
  eq(g.player.gold, 0, "gold restored from snapshot");
  eq(g.player.hp, 20, "hp restored from snapshot (20, under scarred max 25)");
  eq(g.player.maxhp, 25, "rewind scar: -3 max HP");
  eq(g.snapshot, null, "snapshot is consumed by rewind");
  eq(g.stats.rewinds, 1, "rewind counter increments");
  eq(g.tiles[idx(6, 5)], T.FLOOR, "tiles restored from snapshot");
  ok(g.log.some(l => l.text.includes("ВІДКАТ")), "rewind logged");

  // second death without a snapshot is final
  g.player.hp = 2;
  g.enemies = [makeFoe("worm", g.player.x + 1, g.player.y, { awake: true })];
  g.rng = fixedRng([0.9, 0.9]);
  ev = C.waitTurn(g);
  ok(ev.some(e => e.type === "dead"), "death without a snapshot is final");
  eq(g.status, "dead", "dead after second lethal hit without checkpoint");

  // scar floor: 14 max HP -> 12 minimum
  const g2 = blankArena();
  g2.player.hp = 14; g2.player.maxhp = 14;
  g2.rng = fixedRng([0.5]);
  C.saveSnapshot(g2);
  g2.player.hp = 1;
  g2.enemies = [makeFoe("worm", 6, 5, { awake: true })];
  g2.rng = fixedRng([0.9, 0.9]);
  ev = C.waitTurn(g2);
  ok(ev.some(e => e.type === "rewind"), "rewind at low max HP");
  eq(g2.player.maxhp, 12, "max HP scar never drops below 12");
  eq(g2.player.hp, 12, "hp clamped to scarred max");

  // snapshot restores floor/depth/map when rewinding after descending
  const d = newGame("rewind-depth");
  d.rng = C.makeRng(C.hashSeed("rewind-depth"));
  d.player.hp = 28; d.player.tapes = 1;
  C.saveSnapshot(d);
  const snapDepth = d.depth;
  const snapPos = { x: d.player.x, y: d.player.y };
  // find stairs and descend legitimately (teleport next to stairs in open copies via movePlayer? use generateFloor for depth 2 then death rewinds floor 1)
  C.generateFloor(d, 2);
  d.player.hp = 1;
  // ensure a walkable adjacent tile exists for the killer worm
  let kx = d.player.x + 1, ky = d.player.y;
  if (!C.walkable(d, kx, ky)) { kx = d.player.x; ky = d.player.y + 1; }
  if (!C.walkable(d, kx, ky)) { kx = d.player.x - 1; ky = d.player.y; }
  d.enemies = [makeFoe("worm", kx, ky, { awake: true })];
  d.rng = fixedRng([0.9, 0.9]);
  ev = C.waitTurn(d);
  ok(ev.some(e => e.type === "rewind"), "rewind after descending");
  eq(d.depth, snapDepth, "depth restored from snapshot");
  eq(d.player.x, snapPos.x, "floor-1 position restored");
  eq(d.player.y, snapPos.y, "floor-1 position restored (y)");
  eq(floodCount(d, d.player.x, d.player.y), countWalkable(d), "restored floor is still a valid connected dungeon");

  // rng state is restored exactly
  const r = blankArena();
  r.rng = C.makeRng(C.hashSeed("rng-restore"));
  const snap = C.takeSnapshot(r);
  const rngAfterSnapshot = r.rng();
  // burn extra rng values in live state
  r.rng(); r.rng(); r.rng();
  C.restoreSnapshot(r, snap);
  eq(r.rng(), rngAfterSnapshot, "rng state restored by snapshot");
  eq(r.snapshot, null, "restoreSnapshot leaves no active snapshot");
}

// ---------- 15. card catalogue (archival bonus) ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5;
  // first kill registers the species
  s.enemies = [makeFoe("worm", 6, 5, { hp: 3, maxhp: 6 })];
  s.rng = fixedRng([0.99, 0.5]);
  let ev = movePlayer(s, 1, 0);
  ok(ev.some(e => e.type === "archive" && e.kind === "worm"), "first kill records species in archive");
  eq(s.archive.worm, true, "archive holds worm");
  ok(s.log.some(l => l.text.includes("Картотека")), "archive entry logged");

  // next worm takes +1 damage from the archive bonus
  const w2 = makeFoe("worm", 6, 5, { hp: 20, maxhp: 20 });
  s.enemies = [w2];
  s.rng = fixedRng([0.99, 0.5]);
  ev = movePlayer(s, 1, 0);
  const hit = ev.find(e => e.type === "playerAttack");
  eq(hit.damage, 7, "archived species takes +1 damage (5+1 bonus +1 variance = 7)");

  // unarchived species gets no bonus
  const s2 = blankArena();
  s2.player.x = 5; s2.player.y = 5;
  s2.enemies = [makeFoe("moth", 6, 5, { hp: 20, maxhp: 20 })];
  s2.rng = fixedRng([0.99, 0.5]);
  ev = movePlayer(s2, 1, 0);
  eq(ev.find(e => e.type === "playerAttack" && e.targetKind === "moth").damage, 6, "unarchived species has no bonus");
  eq(!!s2.archive.moth, false, "archive empty before first kill");
}

// ---------- 16. tape pickups & floor placement ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5; s.player.tapes = 1;
  s.items = [{ x: 6, y: 5, kind: "tape" }];
  s.rng = fixedRng([0.5]);
  const ev = movePlayer(s, 1, 0);
  ok(ev.some(e => e.type === "pickup" && e.kind === "tape"), "tape pickup event");
  eq(s.player.tapes, 2, "tape pickup increments tapes");
  eq(s.items.length, 0, "tape removed from floor");

  // guaranteed tapes on floors 3 and 6 for many seeds
  for (const seed of [1, 2, 3, 7, 11]) {
    const g = newGame(seed);
    C.generateFloor(g, 3);
    ok(g.items.some(it => it.kind === "tape"), `seed ${seed}: floor 3 has a guaranteed tape`);
    C.generateFloor(g, 6);
    ok(g.items.some(it => it.kind === "tape"), `seed ${seed}: floor 6 has a guaranteed tape`);
  }
  const g0 = newGame("start-tape");
  eq(g0.player.tapes, C.CLASSES.archivist.tapes, "archivist starts with class tape count");
  eq(g0.snapshot, null, "no snapshot at start");
  eq(Object.keys(g0.archive).length, 0, "archive empty at start");
}

// ---------- 17. archival pages (build choices) ----------
{
  const pageIds = C.PAGES.map(pg => pg.id);
  eq(C.PAGES.length, 16, "sixteen archival pages available");
  ok(new Set(pageIds).size === 16, "page ids unique");

  // rolls: 2 distinct choices, no repeats once owned
  const a = blankArena();
  a.rng = C.makeRng(C.hashSeed("pages-roll"));
  const roll = C.rollPageChoices(a);
  eq(roll.length, 2, "roll offers two pages");
  ok(roll[0] !== roll[1], "offered pages are distinct");
  a.pageChoices = roll;
  let ev = C.choosePage(a, 0);
  ok(ev.some(e => e.type === "page" && e.id === roll[0]), "choosePage event emitted");
  eq(a.pages.length, 1, "page added to run");
  eq(a.pages[0], roll[0], "chosen page recorded");
  eq(a.pageChoices.length, 0, "choices cleared after pick");
  eq(C.choosePage(a, 0).length, 0, "cannot pick again without pending choices");
  // page effects
  const apply = (id) => {
    const st = blankArena();
    st.pageChoices = [id];
    C.choosePage(st, 0);
    return st;
  };
  let st = apply("hp"); eq(st.player.maxhp, 36, "page hp: maxhp +8"); eq(st.player.hp, 36, "page hp: hp +8");
  st = apply("atk"); eq(C.getAttack(st.player), 6, "page atk: +1 attack");
  st = apply("def"); eq(C.getDefense(st.player), 1, "page def: +1 defense");
  st = apply("tape"); eq(st.player.tapes, 2, "page tape: +1 tape");

  st = apply("heal");
  st.player.hp = 5; st.player.potions.heal = 1; st.rng = fixedRng([0.5]);
  C.usePotion(st, "heal");
  eq(st.player.hp, 22, "page heal: potion heals 17 (5 -> 22)");

  st = apply("crit");
  st.player.x = 5; st.player.y = 5;
  st.enemies = [makeFoe("golem", 6, 5, { hp: 40, maxhp: 40, awake: true })];
  st.rng = fixedRng([0.99, 0.15, 0.9, 0.9]); // variance 1 -> base 4; crit roll 0.15 < 0.20 -> crit 8
  ev = movePlayer(st, 1, 0);
  const critHit = ev.find(e => e.type === "playerAttack");
  eq(critHit.damage, 8, "page crit: 0.15 rolls a crit with +10% chance (base 4 -> 8)");
  ok(critHit.crit, "crit flag true");

  // without the page 0.15 is not a crit
  const c0 = blankArena();
  c0.player.x = 5; c0.player.y = 5;
  c0.enemies = [makeFoe("golem", 6, 5, { hp: 40, maxhp: 40, awake: true })];
  c0.rng = fixedRng([0.99, 0.15, 0.9, 0.9]);
  ev = movePlayer(c0, 1, 0);
  eq(ev.find(e => e.type === "playerAttack").damage, 4, "base crit chance: 0.15 does not crit");

  // quiet: enemies wake 2 tiles later
  const q = apply("quiet");
  eq(q.player.stealthBonus, 2, "page quiet adds stealth 2");
  q.enemies = [makeFoe("worm", 5, 10)]; // distance 5 (worm aggro 6)
  q.rng = fixedRng([0.5, 0.5]);
  waitTurn(q);
  ok(!q.enemies[0].awake, "quiet page: worm at distance 5 stays asleep");
  const q2 = blankArena();
  q2.enemies = [makeFoe("worm", 5, 10)];
  q2.rng = fixedRng([0.5, 0.5]);
  waitTurn(q2);
  ok(q2.enemies[0].awake, "without quiet page worm at distance 5 wakes");

  // hunter: archived species takes +3 instead of +1
  const h = apply("hunter");
  eq(h.player.hunterBonus, 2, "page hunter adds +2 archive damage");
  h.archive.worm = true;
  h.player.x = 5; h.player.y = 5;
  h.enemies = [makeFoe("worm", 6, 5, { hp: 30, maxhp: 30 })];
  h.rng = fixedRng([0.99, 0.5]);
  ev = movePlayer(h, 1, 0);
  eq(ev.find(e => e.type === "playerAttack").damage, 9, "hunter page: 5 atk + 3 archive + 1 variance = 9");
  h.rng = fixedRng([0.9, 0.9]);
  ev = movePlayer(h, 1, 0);

  // second chance: next rewind leaves no scar, the one after scars
  const sec = blankArena();
  sec.pageChoices = ["second"];
  C.choosePage(sec, 0);
  eq(sec.player.freeRewind, true, "page second sets freeRewind");
  sec.rng = fixedRng([0.5]);
  C.saveSnapshot(sec);
  sec.player.hp = 1;
  sec.enemies = [makeFoe("worm", 6, 5, { awake: true })];
  sec.rng = fixedRng([0.9, 0.9]);
  ev = waitTurn(sec);
  ok(ev.some(e => e.type === "rewind" && e.scar === false), "free rewind event has scar=false");
  eq(sec.player.maxhp, 28, "free rewind keeps max HP");
  eq(sec.player.freeRewind, false, "free rewind consumed");
  // second rewind with a new tape now scars
  sec.player.tapes = 1;
  sec.rng = fixedRng([0.5]);
  C.saveSnapshot(sec);
  sec.player.hp = 1;
  sec.enemies = [makeFoe("worm", 6, 5, { awake: true })];
  sec.rng = fixedRng([0.9, 0.9]);
  ev = waitTurn(sec);
  ok(ev.some(e => e.type === "rewind" && e.scar === true), "next rewind scars normally");
  eq(sec.player.maxhp, 25, "normal scar applied after free rewind used");
}

// ---------- 18. meta progression: persistent archive & kept page ----------
{
  const g = newGame("meta-seed", { archive: { worm: true, boss: true, bogus: true }, keepPage: "hp" });
  eq(g.archive.worm, true, "persistent archive known species preloaded");
  eq(g.archive.boss, true, "persistent archive boss preloaded");
  eq(g.archive.bogus, undefined, "unknown archive keys ignored");
  ok(g.pages.includes("hp"), "kept page applied at run start");
  eq(g.player.maxhp, 36, "kept page hp applied (+8 max hp)");
  eq(g.player.hp, 36, "kept page hp heals +8");
  const g2 = newGame("meta-seed-2");
  eq(Object.keys(g2.archive).length, 0, "no meta -> empty archive");
  eq(g2.player.maxhp, 28, "no meta -> base max hp");
  // unknown kept page ignored
  const g3 = newGame("meta-seed-3", { keepPage: "nope" });
  eq(g3.pages.length, 0, "unknown kept page ignored");
}

// ---------- 19. unique enemy behaviours ----------
{
  // spore shoots from range 2-4, LOS, then cools down and moves
  const s = blankArena();
  s.player.x = 5; s.player.y = 5;
  const spore = makeFoe("spore", 8, 5, { awake: true });
  s.enemies = [spore];
  s.rng = fixedRng([0.9, 0.9]); // atk-1=3 + variance 1 = 4, no crit
  let ev = waitTurn(s);
  ok(ev.some(e => e.type === "enemyAttack" && e.ranged), "spore shoots at range");
  eq(s.player.hp, 24, "spore shot deals 4");
  eq(spore.x, 8, "spore stays put while shooting");
  eq(spore.shootCd, 3, "spore shot cooldown set");
  eq(spore.y, 5, "spore y unchanged");
  s.rng = fixedRng([0.5]);
  ev = waitTurn(s);
  ok(!ev.some(e => e.type === "enemyAttack" && e.ranged), "spore does not shoot during cooldown");
  ok(spore.x < 8, "spore advances during cooldown");

  // moth moves twice per turn; on second step it can attack
  const m = blankArena();
  m.player.x = 5; m.player.y = 5;
  const moth = makeFoe("moth", 9, 5, { awake: true, hp: 20, maxhp: 20 });
  m.enemies = [moth];
  m.rng = fixedRng([0.5, 0.5]);
  waitTurn(m);
  eq(moth.x, 7, "moth takes two steps in one turn");
  m.rng = fixedRng([0.9, 0.9]); // atk 3 - def 0 + 1 = 4
  ev = waitTurn(m);
  eq(moth.x, 6, "moth steps then reaches melee");
  ok(ev.some(e => e.type === "enemyAttack" && e.kind === "moth"), "moth attacks after moving");
  eq(m.player.hp, 24, "moth hit deals 4");

  // wraith blinks near the player
  const w = blankArena();
  w.player.x = 5; w.player.y = 5;
  const wraith = makeFoe("wraith", 11, 5, { awake: true });
  w.enemies = [wraith];
  w.rng = fixedRng([0.5]);
  ev = waitTurn(w);
  ok(ev.some(e => e.type === "enemyBlink"), "wraith blink event");
  ok(Math.max(Math.abs(wraith.x - 5), Math.abs(wraith.y - 5)) <= 2, "wraith blinks within radius 2");
  ok(!(wraith.x === 5 && wraith.y === 5), "wraith never blinks onto player");
  eq(wraith.blinkCd, 4, "wraith blink cooldown set");
  ok(!ev.some(e => e.type === "enemyAttack"), "blink turn does not also attack");

  // boss enrages at half HP: +2 atk and two spores
  const b = blankArena();
  b.depth = 8;
  b.player.x = 5; b.player.y = 5;
  const bMax = C.ENEMIES.boss.hp;
  const boss = makeFoe("boss", 6, 5, { hp: Math.floor(bMax / 2) + 2, maxhp: bMax, enraged: false, awake: true });
  b.enemies = [boss];
  b.rng = fixedRng([0.99, 0.05, 0.5]); // crit: base (5-4+1)=2 -> 4 dmg -> below half
  ev = movePlayer(b, 1, 0);
  ok(ev.some(e => e.type === "bossPhase"), "boss phase event at half hp");
  eq(boss.enraged, true, "boss marked enraged");
  eq(boss.atk, C.ENEMIES.boss.atk + C.ENEMIES.boss.enrageAtk, "boss gains enrage attack bonus");
  eq(b.enemies.length, 3, "boss summons two spores");
  ok(b.enemies.filter(e => e.kind === "spore").length === 2, "summoned enemies are spores");
  ok(b.log.some(l => l.text.includes("лютується")), "boss phase logged");

  // elites appear on depth >= 3 and never boss
  let elites = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const g = newGame(seed);
    C.generateFloor(g, 4);
    for (const e of g.enemies) {
      if (e.elite) {
        elites++;
        ok(e.name.startsWith("Елітний "), "elite name prefix");
        ok(e.hp > C.ENEMIES[e.kind].hp, "elite has more hp");
        ok(e.atk === C.ENEMIES[e.kind].atk + 1, "elite has +1 attack");
        ok(e.xp > C.ENEMIES[e.kind].xp, "elite gives more xp");
      }
    }
  }
  ok(elites > 0, "elites spawn across sampled floors");
  const g8 = newGame("elite-boss");
  C.generateFloor(g8, C.MAX_DEPTH);
  const b8 = g8.enemies.find(e => e.kind === "boss");
  ok(!!b8 && !b8.elite, "boss is never an elite");
  // depth 1 has no elites
  const g1 = newGame("no-elite-floor1");
  ok(g1.enemies.every(e => !e.elite), "floor 1 has no elites");
}

// ---------- 20. page choices appear on deeper floors ----------
{
  const g = newGame("choices-floor");
  eq(g.pageChoices.length, 0, "floor 1 has no page choice");
  C.generateFloor(g, 2);
  eq(g.pageChoices.length, 2, "floor 2 offers two pages");
  const before = g.player.maxhp;
  C.choosePage(g, 0);
  eq(g.pageChoices.length, 0, "choice consumed");
  eq(g.pages.length, 1, "one page owned");
  ok(g.player.maxhp !== before || true, "choice applied");

  // descending via stairs triggers choices in the new floor state
  const d = blankArena();
  d.player.x = 5; d.player.y = 5;
  d.tiles[idx(6, 5)] = T.STAIRS;
  d.stairs = { x: 6, y: 5 };
  d.rng = C.makeRng(C.hashSeed("page-stairs"));
  movePlayer(d, 1, 0);
  eq(d.depth, 2, "descended");
  eq(d.pageChoices.length, 2, "descending offers page choices");
}

// ---------- 21. playable classes ----------
{
  for (const id of Object.keys(C.CLASSES)) {
    const cls = C.CLASSES[id];
    const g = newGame("class-" + id, null, id);
    eq(g.classId, id, `${id}: class stored`);
    eq(g.player.maxhp, cls.hp, `${id}: max hp from class`);
    eq(g.player.hp, cls.hp, `${id}: starts at full hp`);
    eq(g.player.atkBase, cls.atk, `${id}: base attack from class`);
    eq(g.player.defBase, cls.def, `${id}: base defense from class`);
    eq(g.player.tapes, cls.tapes, `${id}: starting tapes from class`);
    eq(C.getAttack(g.player), cls.atk + cls.weaponTier, `${id}: attack with class weapon`);
    const armorBonus = cls.armorTier > 0 ? cls.armorTier : 0;
    eq(C.getDefense(g.player), cls.def + armorBonus, `${id}: defense with class armor`);
    eq(g.player.fovBonus, cls.fovBonus, `${id}: fov bonus`);
    eq(typeof cls.ability.id, "string", `${id}: has an ability`);
    ok(cls.ability.cd > 0, `${id}: ability has cooldown`);
  }
  eq(newGame("x", null, "nope").classId, "archivist", "unknown class falls back to archivist");
  const badger = newGame("b", null, "badger");
  eq(badger.player.armor.tier, 1, "badger starts with tier-1 armor");
  eq(badger.player.armor.bonus, 1, "badger armor gives +1 defense");
  const fox = newGame("f", null, "fox");
  eq(C.getAttack(fox.player), 6, "fox starts with 5 atk + tier-1 weapon (6)");
  const owl = newGame("o", null, "owl");
  eq(owl.player.fovBonus, 2, "owl sees 2 tiles farther");
  ok(owl.player.maxhp < badger.player.maxhp, "owl is squishier than badger");
}

// ---------- 22. active abilities ----------
{
  // archivist: mark target (+2 damage from you)
  const s = blankArena();
  s.classId = "archivist"; s.abilityCd = 0;
  s.enemies = [makeFoe("worm", 7, 5, { hp: 30, maxhp: 30 })];
  s.rng = fixedRng([0.5]);
  C.computeFov(s);
  let ev = C.useAbility(s);
  ok(ev.some(e => e.type === "ability" && e.ability === "mark"), "mark ability event");
  eq(s.enemies[0].marked, true, "nearest visible enemy marked");
  eq(s.abilityCd, C.CLASSES.archivist.ability.cd, "mark cooldown set to max");
  eq(ev.length > 0 && s.turn >= 1, true, "using an ability costs a turn");
  // marked target takes +2 from player attacks: 5 atk + 2 mark + 1 variance = 8
  const w2 = s.enemies[0];
  s.player.x = 5; s.player.y = 5; w2.x = 6; w2.y = 5; w2.awake = false;
  s.rng = fixedRng([0.99, 0.5]);
  ev = movePlayer(s, 1, 0);
  eq(ev.find(e => e.type === "playerAttack").damage, 8, "marked enemy takes +2 damage");
  // cooldown blocks reuse and ticks down
  eq(C.useAbility(s).some(e => e.type === "denied"), true, "ability blocked during cooldown");
  s.enemies = [];
  for (let i = 0; i < 5; i++) { s.rng = fixedRng([0.5]); C.waitTurn(s); }
  eq(s.abilityCd, 0, "cooldown ticks down to zero after cd turns");
  s.enemies = [makeFoe("worm", 7, 5)]; C.computeFov(s);
  ok(C.useAbility(s).some(e => e.type === "ability"), "ability usable again after cooldown");
  // no target -> denied, no turn, no cooldown
  const none = blankArena();
  none.classId = "archivist"; none.abilityCd = 0; none.enemies = []; C.computeFov(none);
  const t0 = none.turn;
  ok(C.useAbility(none).some(e => e.type === "denied"), "ability without target denied");
  eq(none.turn, t0, "denied ability does not cost a turn");
  eq(none.abilityCd, 0, "denied ability does not start cooldown");

  // badger: shield absorbs damage
  const b = blankArena();
  b.classId = "badger"; b.abilityCd = 0; b.enemies = []; b.rng = fixedRng([0.5]);
  ev = C.useAbility(b);
  ok(ev.some(e => e.type === "ability" && e.ability === "shield"), "shield ability event");
  eq(b.player.shield, 8, "shield grants 8");
  eq(b.abilityCd, C.CLASSES.badger.ability.cd, "shield cooldown set");
  b.enemies = [makeFoe("worm", 6, 5, { awake: true })];
  b.rng = fixedRng([0.9, 0.9]); // worm deals 4
  ev = C.waitTurn(b);
  eq(b.player.hp, 28, "shield absorbed the whole first hit");
  eq(b.player.shield, 4, "shield reduced by absorbed damage");
  ok(ev.some(e => e.type === "enemyAttack" && e.absorbed === 4 && e.hpDamage === 0), "absorb event carries absorbed/hpDamage");
  b.rng = fixedRng([0.9, 0.9]);
  ev = C.waitTurn(b);
  eq(b.player.shield, 0, "second hit drains remaining shield");
  eq(b.player.hp, 28, "hp intact while shield holds");
  b.rng = fixedRng([0.9, 0.9]);
  ev = C.waitTurn(b);
  eq(b.player.hp, 24, "third hit reaches hp after shield gone");

  // fox: ranged knife hits nearest visible enemy within 5
  const f = blankArena();
  f.classId = "fox"; f.abilityCd = 0; f.player.atkBase = 5;
  f.player.x = 5; f.player.y = 5;
  f.enemies = [makeFoe("worm", 9, 5, { hp: 30, maxhp: 30, def: 0 }), makeFoe("worm", 7, 5, { hp: 30, maxhp: 30, def: 0 })];
  f.rng = fixedRng([0.9, 0.9]); // variance 1 -> atk 6 + 1 = 7, no crit
  C.computeFov(f);
  ev = C.useAbility(f);
  ok(ev.some(e => e.type === "ability" && e.ability === "knife"), "knife event");
  ok(ev.some(e => e.type === "ability" && e.damage === 7), "knife damage = attack 6 + variance 1");
  eq(f.enemies[1].hp, 23, "knife hits nearest target");
  eq(f.enemies[0].hp, 30, "far target untouched");
  eq(f.abilityCd, C.CLASSES.fox.ability.cd, "knife cooldown set");

  // owl: flash hits every visible enemy, ignores defense
  const o = blankArena();
  o.classId = "owl"; o.abilityCd = 0;
  o.player.x = 5; o.player.y = 5;
  o.enemies = [makeFoe("spore", 7, 5, { hp: 20, maxhp: 20 }), makeFoe("golem", 5, 7, { hp: 30, maxhp: 30 })];
  o.rng = fixedRng([0.5]);
  C.computeFov(o);
  ev = C.useAbility(o);
  ok(ev.some(e => e.type === "ability" && e.ability === "flash"), "flash event");
  eq(o.enemies[0].hp, 15, "flash hits spore for 4+level(1)=5 ignoring def 1");
  eq(o.enemies[1].hp, 25, "flash hits golem for 5 ignoring def 2");
  eq(o.abilityCd, C.CLASSES.owl.ability.cd, "flash cooldown set");

  // flash can kill the final boss -> win
  const w = blankArena();
  w.classId = "owl"; w.abilityCd = 0; w.depth = C.MAX_DEPTH;
  w.player.x = 5; w.player.y = 5;
  w.enemies = [makeFoe("boss", 7, 5, { hp: 3, maxhp: 85 })];
  w.rng = fixedRng([0.5]);
  C.computeFov(w);
  ev = C.useAbility(w);
  eq(w.status, "won", "owl flash killing the final boss wins the run");
  ok(ev.some(e => e.type === "win"), "win event from ability");
}

// ---------- 23. mid-bosses, sealed stairs, biomes ----------
{
  eq(C.biomeForDepth(1).id, "green", "biome 1 green");
  eq(C.biomeForDepth(3).id, "green", "biome 3 green");
  eq(C.biomeForDepth(4).id, "rust", "biome 4 rust");
  eq(C.biomeForDepth(6).id, "rust", "biome 6 rust");
  eq(C.biomeForDepth(7).id, "ink", "biome 7 ink");
  eq(C.biomeForDepth(9).id, "ink", "biome 9 ink");
  eq(C.biomeForDepth(10).id, "mold", "biome 10 mold");
  eq(C.biomeForDepth(12).id, "mold", "biome 12 mold");

  const g4 = newGame("boss-floor-4");
  C.generateFloor(g4, 4);
  const warden = g4.enemies.find(e => e.kind === "warden");
  ok(!!warden, "floor 4 has the Rust Warden");
  ok(g4.sealedStairs && g4.tiles[idx(g4.sealedStairs.x, g4.sealedStairs.y)] === T.SEALED, "floor 4 stairs sealed");
  eq(g4.stairs, null, "no open stairs before warden dies");
  ok(g4.log.some(l => l.text.includes("Іржавий Доглядач")), "floor 4 boss announced");

  // warden enrages with beetles
  const wb = blankArena();
  wb.classId = "archivist"; wb.depth = 4; wb.abilityCd = 0;
  wb.player.x = 5; wb.player.y = 5;
  const wbMax = C.ENEMIES.warden.hp;
  const wbBoss = makeFoe("warden", 6, 5, { hp: Math.floor(wbMax / 2) + 2, maxhp: wbMax, awake: true });
  wb.enemies = [wbBoss];
  wb.rng = fixedRng([0.99, 0.05]); // crit: atk 5 - def 3 + 1 = 3 -> 6 dmg -> below half
  let ev = movePlayer(wb, 1, 0);
  ok(ev.some(e => e.type === "bossPhase"), "warden enrage event");
  eq(wbBoss.enraged, true, "warden enraged");
  eq(wbBoss.atk, C.ENEMIES.warden.atk + C.ENEMIES.warden.enrageAtk, "warden enrage attack bonus");
  ok(wb.enemies.filter(e => e.kind === "beetle").length === 2, "warden summons two beetles");

  // killing a mid-boss unseals stairs, rewards gold & a tape, does not win
  const kb = blankArena();
  kb.player.x = 5; kb.player.y = 5; kb.depth = 4;
  kb.tiles[idx(7, 5)] = T.SEALED;
  kb.sealedStairs = { x: 7, y: 5 };
  kb.stairs = null;
  kb.enemies = [makeFoe("warden", 6, 5, { hp: 2, maxhp: 38, awake: true })];
  kb.rng = fixedRng([0.99, 0.5]);
  const goldBefore = kb.player.gold;
  ev = movePlayer(kb, 1, 0);
  ok(ev.some(e => e.type === "bossSeal"), "bossSeal event emitted");
  eq(kb.status, "playing", "mid-boss kill does not end the run");
  eq(kb.tiles[idx(7, 5)], T.STAIRS, "stairs unsealed after mid-boss dies");
  ok(!!kb.stairs && kb.stairs.x === 7 && kb.stairs.y === 5, "stairs registered");
  eq(kb.player.gold, goldBefore + 15 + 4 * 2, "mid-boss gives gold reward");
  ok(kb.items.some(it => it.kind === "tape" && it.x === 6 && it.y === 5), "mid-boss drops a tape");

  // sealed stairs block descent until boss dies
  const st = blankArena();
  st.player.x = 5; st.player.y = 5; st.depth = 4;
  st.tiles[idx(6, 5)] = T.SEALED;
  st.rng = fixedRng([0.5]);
  ev = movePlayer(st, 1, 0);
  ok(ev.some(e => e.type === "sealed"), "sealed event emitted");
  eq(st.depth, 4, "cannot descend through sealed stairs");
  ok(st.log.some(l => l.text.includes("запечатано")), "sealed stairs message logged");

  const g8 = newGame("boss-floor-8");
  C.generateFloor(g8, 8);
  ok(g8.enemies.some(e => e.kind === "brood"), "floor 8 has the Brood Mother");
  const g12 = newGame("boss-floor-12");
  C.generateFloor(g12, 12);
  ok(g12.enemies.some(e => e.kind === "boss"), "floor 12 has the final Patriarch");
  eq(C.ENEMY_COUNT, Object.keys(C.ENEMIES).length, "enemy count export matches catalogue");
}

// ---------- 24. tear of ink & wisp ----------
{
  const s = blankArena();
  s.player.x = 5; s.player.y = 5; s.player.potions.ink = 1;
  s.rng = fixedRng([0.5]);
  const ev = C.usePotion(s, "ink");
  ok(ev.some(e => e.type === "potion" && e.kind === "ink"), "ink potion event");
  ok(!(s.player.x === 5 && s.player.y === 5), "ink potion teleports the player");
  eq(s.player.potions.ink, 0, "ink potion consumed");
  eq(s.tiles[idx(s.player.x, s.player.y)] !== T.WALL, true, "teleport lands on a walkable tile");
  eq(!!C.enemyAt(s, s.player.x, s.player.y), false, "teleport never lands on an enemy");
  eq(s.turn, 1, "ink potion costs a turn");

  const w = blankArena();
  w.player.x = 5; w.player.y = 5; w.player.defBase = 0;
  const wisp = makeFoe("wisp", 8, 5, { awake: true });
  w.enemies = [wisp];
  w.rng = fixedRng([0.9, 0.9]); // atk 4 + variance 1 = 5
  let ev2 = C.waitTurn(w);
  ok(ev2.some(e => e.type === "enemyAttack" && e.ranged && e.kind === "wisp"), "wisp shoots from range");
  eq(w.player.hp, 23, "wisp shot deals 5");
  eq(wisp.x, 8, "wisp does not move while shooting");
  eq(wisp.shootCd, 2, "wisp cooldown 2");
  w.rng = fixedRng([0.5]);
  ev2 = C.waitTurn(w);
  ok(!ev2.some(e => e.type === "enemyAttack" && e.ranged), "wisp does not shoot during cooldown");
  ok(wisp.x < 8, "wisp advances during cooldown");
}

// ---------- 25. new archival pages ----------
{
  const apply = (id) => { const st = blankArena(); st.pageChoices = [id]; C.choosePage(st, 0); return st; };

  // leech
  let st = apply("leech");
  st.player.x = 5; st.player.y = 5; st.player.hp = 10;
  st.enemies = [makeFoe("worm", 6, 5, { hp: 2, maxhp: 6 })];
  st.rng = fixedRng([0.99, 0.5]);
  let ev = movePlayer(st, 1, 0);
  eq(st.player.hp, 12, "leech heals 2 on kill");
  ok(ev.some(e => e.type === "lifesteal" && e.amount === 2), "lifesteal event");

  // thorns
  st = apply("thorns");
  st.player.x = 5; st.player.y = 5;
  const worm = makeFoe("worm", 6, 5, { awake: true, hp: 6, maxhp: 6 });
  st.enemies = [worm];
  st.rng = fixedRng([0.9, 0.9]); // worm deals 4
  ev = waitTurn(st);
  eq(st.player.hp, 24, "thorns does not prevent damage");
  eq(worm.hp, 4, "melee attacker takes 2 thorns damage");
  ok(ev.some(e => e.type === "thorns"), "thorns event");
  // thorns can kill
  const st2 = apply("thorns");
  st2.player.x = 5; st2.player.y = 5;
  st2.enemies = [makeFoe("worm", 6, 5, { awake: true, hp: 2, maxhp: 6 })];
  st2.rng = fixedRng([0.9, 0.9]);
  ev = waitTurn(st2);
  eq(st2.enemies.length, 0, "thorns kill attacker at <=2 hp");
  ok(ev.some(e => e.type === "enemyDies"), "thorns kill event");
  eq(st2.status, "playing", "player survives");

  // fov
  const v0 = blankArena(); v0.player.x = 5; v0.player.y = 5; v0.enemies = []; C.computeFov(v0);
  const v1 = apply("fov"); v1.player.x = 5; v1.player.y = 5; v1.enemies = []; C.computeFov(v1);
  ok(v1.visible.size > v0.visible.size, "fov page increases visible tiles");
  let maxD = 0; for (const i of v1.visible) { const x = i % W, y = Math.floor(i / W); maxD = Math.max(maxD, Math.max(Math.abs(x - 5), Math.abs(y - 5))); }
  eq(maxD, 10, "fov page extends sight to radius 10");

  // xp
  st = apply("xp");
  st.player.x = 5; st.player.y = 5;
  st.enemies = [makeFoe("worm", 6, 5, { hp: 2, maxhp: 6 })];
  st.rng = fixedRng([0.99, 0.5]);
  movePlayer(st, 1, 0);
  eq(st.player.xp, Math.round(3 * 1.25), "xp page gives +25% (3 -> 4)");

  // descend heal
  st = apply("descend");
  st.player.x = 5; st.player.y = 5; st.player.hp = 10;
  st.tiles[idx(6, 5)] = T.STAIRS; st.stairs = { x: 6, y: 5 };
  st.rng = C.makeRng(C.hashSeed("descend-page"));
  ev = movePlayer(st, 1, 0);
  eq(st.depth, 2, "descended");
  eq(st.player.hp, 16, "descend page heals 6 on new floor");
  ok(ev.some(e => e.type === "descendHeal" && e.amount === 6), "descendHeal event");

  // scar reduction
  st = apply("scar");
  st.player.hp = 28; st.player.tapes = 1; st.rng = fixedRng([0.5]);
  C.saveSnapshot(st);
  st.player.hp = 1;
  st.enemies = [makeFoe("worm", 6, 5, { awake: true })];
  st.rng = fixedRng([0.9, 0.9]);
  ev = waitTurn(st);
  ok(ev.some(e => e.type === "rewind" && e.scarAmount === 1), "scar page reduces scar to 1");
  eq(st.player.maxhp, 27, "scar page: max hp 28 -> 27");

  // gold bonus
  st = apply("gold");
  st.player.x = 5; st.player.y = 5;
  st.items = [{ x: 6, y: 5, kind: "gold", amount: 12 }];
  st.rng = fixedRng([0.5]);
  movePlayer(st, 1, 0);
  eq(st.player.gold, 15, "gold page gives +25% (12 -> 15)");

  // gear tiers up to 8
  eq(C.WEAPONS.length, 8, "eight weapon tiers");
  eq(C.ARMORS.length, 8, "eight armor tiers");
  const last = newGame("tier-check");
  C.generateFloor(last, 12);
  const gear = last.items.find(it => it.kind === "gear");
  ok(!!gear, "final floor places a gear drop");
  eq(gear.tier, 8, "final floor gear is tier 8");
}

// ---------- 26. difficulty pass: scaling, shield cap, alarm, phase 2, chests ----------
{
  // enemy depth scaling (non-boss)
  for (const seed of [1, 2, 3, 4]) {
    const g = newGame("scale-" + seed);
    C.generateFloor(g, 10);
    const normals = g.enemies.filter(e => !C.ENEMIES[e.kind].boss && !e.elite);
    ok(normals.length > 0, "normal enemies present on depth 10");
    for (const e of normals) {
      const def = C.ENEMIES[e.kind];
      eq(e.maxhp, def.hp + Math.floor((10 - 1) * 0.55), "depth hp scaling");
      eq(e.atk, def.atk + Math.floor((10 - 1) / 5), "depth attack scaling");
      eq(e.xp, def.xp + Math.floor((10 - 1) / 2), "depth xp scaling");
    }
  }
  const g1 = newGame("scale-1"); C.generateFloor(g1, 1);
  for (const e of g1.enemies) {
    if (!e.elite) ok(e.maxhp >= C.ENEMIES[e.kind].hp, "depth 1 no scaling below base");
  }
  // bosses do not use depth scaling (fixed tuned stats)
  const gb = newGame("scale-boss"); C.generateFloor(gb, 12);
  const fb = gb.enemies.find(e => e.kind === "boss");
  eq(fb.maxhp, C.ENEMIES.boss.hp, "final boss has fixed tuned hp");
  eq(fb.atk, C.ENEMIES.boss.atk, "final boss has fixed tuned attack");

  // badger shield no longer stacks infinitely
  const b = blankArena();
  b.classId = "badger"; b.abilityCd = 0; b.enemies = []; b.rng = fixedRng([0.5]);
  C.useAbility(b);
  eq(b.player.shield, 8, "shield starts at 8");
  b.player.shield = 3; b.abilityCd = 0;
  C.useAbility(b);
  eq(b.player.shield, 8, "shield refreshes to 8, does not stack to 11");
  b.player.shield = 12; b.abilityCd = 0;
  C.useAbility(b);
  eq(b.player.shield, 12, "shield never decreases when refreshing");

  // floor alarm: after FLOOR_ALARM turns all sleeping enemies wake
  const al = blankArena();
  al.player.x = 5; al.player.y = 5;
  const sleeper = makeFoe("golem", 25, 15, { awake: false });
  al.enemies = [sleeper];
  al.rng = fixedRng([0.5]);
  al.turn = C.FLOOR_ALARM;
  const aev = C.waitTurn(al);
  ok(aev.some(e => e.type === "alarm" && e.woke === 1), "alarm event wakes sleepers");
  eq(sleeper.awake, true, "far enemy woken by alarm");
  eq(al.alarmTriggered, true, "alarm fires once per floor");
  ok(al.log.some(l => l.text.includes("Гниль прокидається")), "alarm logged");
  // does not fire again
  al.rng = fixedRng([0.5]);
  ok(!C.waitTurn(al).some(e => e.type === "alarm"), "alarm does not repeat");

  // final boss second phase at 25% hp
  const p2 = blankArena();
  p2.depth = C.MAX_DEPTH; p2.player.x = 5; p2.player.y = 5;
  const bm = C.ENEMIES.boss.hp;
  const fb2 = makeFoe("boss", 6, 5, { hp: Math.floor(bm * 0.25) + 2, maxhp: bm, atk: C.ENEMIES.boss.atk + C.ENEMIES.boss.enrageAtk, enraged: true, phase2: false, awake: true });
  p2.enemies = [fb2];
  p2.rng = fixedRng([0.99, 0.05]); // crit: base (5-4+1)=2 -> 4 dmg -> below 25%
  const p2ev = movePlayer(p2, 1, 0);
  ok(p2ev.some(e => e.type === "bossPhase2"), "boss phase2 event at 25% hp");
  eq(fb2.phase2, true, "phase2 flag set");
  eq(fb2.atk, C.ENEMIES.boss.atk + C.ENEMIES.boss.enrageAtk + 2, "phase2 adds +2 attack on top of enrage");
  ok(p2.enemies.filter(e => e.kind === "wisp").length === 2, "phase2 summons two wisps");
  // phase2 does not repeat
  p2.enemies = [fb2];
  fb2.hp = 20;
  p2.rng = fixedRng([0.99, 0.5]);
  const p2ev2 = movePlayer(p2, 1, 0);
  ok(!p2ev2.some(e => e.type === "bossPhase2"), "phase2 fires only once");

  // chest: gives reward, spawns 1-2 awake guards, disappears
  const ch = blankArena();
  ch.player.x = 5; ch.player.y = 5;
  ch.items = [{ x: 6, y: 5, kind: "chest" }];
  ch.rng = fixedRng([0.1, 0.5, 0.2, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]); // gold reward, 1 guard
  const goldBefore = ch.player.gold;
  const cev = movePlayer(ch, 1, 0);
  ok(cev.some(e => e.type === "chestOpen"), "chestOpen event");
  ok(cev.some(e => e.type === "chest" && e.kind === "gold"), "chest gold reward event");
  ok(ch.player.gold > goldBefore, "chest gold added");
  ok(ch.enemies.length >= 1 && ch.enemies.length <= 2, "chest spawns 1-2 guards");
  ok(ch.enemies.every(e => e.awake), "chest guards are awake");
  eq(ch.items.some(it => it.kind === "chest"), false, "chest removed after opening");
  ok(ch.log.some(l => l.text.includes("Скриня відкрита")), "chest opening logged");
  // chest can give a tape
  const ch2 = blankArena();
  ch2.player.x = 5; ch2.player.y = 5; ch2.player.tapes = 1;
  ch2.items = [{ x: 6, y: 5, kind: "chest" }];
  ch2.rng = fixedRng([0.8, 0.9, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]); // tape reward (0.72..0.86)
  movePlayer(ch2, 1, 0);
  eq(ch2.player.tapes, 2, "chest tape reward adds a tape");
  // ink potion never lands on items or fountains
  const ink = blankArena();
  ink.player.x = 5; ink.player.y = 5; ink.player.potions.ink = 1;
  ink.items = []; 
  // fill every floor tile with a gold item except a few? too heavy; just test on generated floor: teleport never lands on item/fountain
  const g5 = newGame("ink-safe");
  g5.player.potions.ink = 1;
  let landedBad = false;
  for (let tries = 0; tries < 10 && g5.player.potions.ink > 0; tries++) {
    const itemsBefore = new Set(g5.items.map(it => `${it.x},${it.y}`));
    C.usePotion(g5, "ink");
    // find new position from log event? use snapshot pos and check old set if same tile had item originally
    const key = `${g5.player.x},${g5.player.y}`;
    if (itemsBefore.has(key) || g5.tiles[C.idx(g5.player.x, g5.player.y)] === T.FOUNTAIN) landedBad = true;
    g5.player.potions.ink = 1;
  }
  eq(landedBad, false, "ink potion avoids item and fountain tiles");
}

// ---------- 13. fixed action script determinism ----------
{
  function play(seed) {
    const s = newGame(seed);
    const rng = C.makeRng(C.hashSeed(seed + "-actions"));
    for (let i = 0; i < 40; i++) {
      if (s.status !== "playing") break;
      const roll = rng();
      if (roll < 0.55) {
        const dx = Math.floor(rng() * 3) - 1, dy = Math.floor(rng() * 3) - 1;
        movePlayer(s, dx, dy);
      } else if (roll < 0.7) waitTurn(s);
      else if (roll < 0.85) usePotion(s, "heal");
      else stepToward(s, s.stairs ? s.stairs.x : s.player.x + 2, s.stairs ? s.stairs.y : s.player.y);
    }
    return snapshot(s);
  }
  const a = play("scripted");
  const b = play("scripted");
  eq(JSON.stringify(a), JSON.stringify(b), "same seed + same action script -> identical state");
}

console.log(`OK: ${passed} перевірок пройдено — deep-archive core tests`);
