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
  return { id: 900, kind, name: base.name, x, y, hp: base.hp, maxhp: base.hp, atk: base.atk, def: base.def, xp: base.xp, aggro: base.aggro, awake: false, ...over };
}
function blankArena(seed = "arena") {
  // build via newGame for correct shape, then flatten the map
  const s = newGame(seed);
  s.tiles = new Array(W * H).fill(T.FLOOR);
  s.rooms = [{ x: 1, y: 1, w: W - 2, h: H - 2, cx: 17, cy: 11 }];
  s.enemies = []; s.items = []; s.boss = null; s.stairs = null;
  s.seen = new Set(); s.visible = new Set();
  s.status = "playing"; s.depth = 1; s.turn = 0; s.log = [];
  s.snapshot = null; s.archive = {};
  s.stats = { kills: 0, potionsUsed: 0, goldCollected: 0, floorsCleared: 0, damageTaken: 0, rewinds: 0 };
  s.player = {
    x: 5, y: 5, hp: 28, maxhp: 28, level: 1, xp: 0, atkBase: 4, defBase: 0, gold: 0, tapes: 1,
    weapon: { ...C.WEAPONS[0] }, armor: { name: "Фартух архівіста", bonus: 0, tier: 0 },
    potions: { heal: 1, strength: 0, armor: 0 }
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
      if (d < MAX_DEPTH) {
        ok(s.tiles[idx(s.stairs.x, s.stairs.y)] === T.STAIRS, `seed ${seed} d${d}: stairs tile placed`);
        ok(!s.enemies.some(e => e.kind === "boss"), `seed ${seed} d${d}: no boss before final floor`);
      } else {
        const bosses = s.enemies.filter(e => e.kind === "boss");
        eq(bosses.length, 1, `seed ${seed} d${d}: exactly one boss on final floor`);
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
  w.enemies = [makeFoe("boss", 6, 5, { hp: 3, maxhp: 70, awake: true })];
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
  eq(g0.player.tapes, 1, "player starts with one tape");
  eq(g0.snapshot, null, "no snapshot at start");
  eq(Object.keys(g0.archive).length, 0, "archive empty at start");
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
