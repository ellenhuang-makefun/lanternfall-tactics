// Lanternfall Tactics — rules engine: movement, combat, skills, enemy AI and a bot player.
// The renderer and input layers read this state; nothing here touches the DOM.


const G = {
  units: [], round: 1, phase: 'player', villageHp: VILLAGE_HP, villageMax: VILLAGE_HP,
  selectedId: null, hover: { x: 4, y: 4 }, cursor: { x: 4, y: 4 }, mode: 'idle',
  log: [], effects: [], floats: [], projectiles: [], shake: 0, busy: false,
  result: null, resultReason: '', instant: false, freezeFx: false, banner: '', bannerUntil: 0,
  undo: null, reinforcementsSent: false, kills: 0, rng: Math.random, startedAt: 0,
};

function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let nextId = 1;
function makeUnit(spec) {
  const c = CLASSES[spec.cls];
  return {
    id: nextId++, side: spec.side, cls: spec.cls, name: spec.name, x: spec.x, y: spec.y,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move, minR: c.minR, maxR: c.maxR,
    skillCd: 0, acted: false, moved: false, buff: 0, howled: false, flash: 0, dead: false,
    px: spec.x, py: spec.y, facing: spec.side === 'player' ? 1 : -1,
  };
}

function newGame(seed = null) {
  nextId = 1;
  G.units = ROSTER.map(makeUnit);
  G.round = 1; G.phase = 'player'; G.villageHp = VILLAGE_HP;
  G.selectedId = G.units[0].id; G.mode = 'idle'; G.log = []; G.effects = [];
  G.floats = []; G.projectiles = []; G.result = null; G.resultReason = '';
  G.undo = null; G.reinforcementsSent = false; G.kills = 0; G.freezeFx = false;
  G.rng = seed === null ? Math.random : seededRng(seed);
  G.startedAt = Date.now();
  logMsg('Night falls. The shadow pack crosses the river!');
  logMsg('Defeat every enemy. Keep the village standing.');
  setBanner('Round 1 — Your phase');
}

function setBanner(text) {
  G.banner = text;
  G.bannerUntil = performance.now() + 1600;
}

function logMsg(text) {
  G.log.push(text);
  if (G.log.length > 30) G.log.shift();
}

const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const terrainChar = (x, y) => MAP[y][x];
const terrainAt = (x, y) => TERRAIN[terrainChar(x, y)];
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const unitAt = (x, y) => G.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
const byId = (id) => G.units.find((u) => u.id === id) || null;
const alive = (side) => G.units.filter((u) => !u.dead && u.side === side);
const key = (x, y) => `${x},${y}`;

function maxRangeAt(unit, x, y) {
  let r = unit.maxR;
  if ((unit.cls === 'archer' || unit.cls === 'darkarcher') && terrainChar(x, y) === 'H') r += 1;
  return r;
}

// Dijkstra over terrain costs; occupied tiles block movement (allies may be passed, not stopped on).
function reachable(unit) {
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const queue = [best.get(start)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(nx, ny);
      if (!t.passable) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of best) {
    const occ = unitAt(node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

function tilesInRange(unit, fromX, fromY) {
  const out = [];
  const maxR = maxRangeAt(unit, fromX, fromY);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= unit.minR && d <= maxR) out.push({ x, y });
  }
  return out;
}

function canHitFrom(unit, fromX, fromY, target) {
  const d = Math.abs(target.x - fromX) + Math.abs(target.y - fromY);
  return d >= unit.minR && d <= maxRangeAt(unit, fromX, fromY);
}

function hitChance(att, def) {
  return Math.max(55, Math.min(100, 92 - terrainAt(def.x, def.y).evade));
}

function baseDamage(att, def) {
  return Math.max(1, att.atk + att.buff - def.def - terrainAt(def.x, def.y).defense);
}

function forecast(att, def) {
  const dmg = baseDamage(att, def);
  const counter = canHitFrom(def, def.x, def.y, att) && def.cls !== 'cleric';
  return {
    dmg, hit: hitChance(att, def), kills: dmg >= def.hp,
    counterDmg: counter ? Math.max(1, Math.floor(baseDamage(def, att) * 0.7)) : 0,
    counterHit: counter ? hitChance(def, att) : 0,
  };
}

function addFloat(x, y, text, color) {
  if (G.instant) return;
  G.floats.push({ x, y, text, color, born: performance.now() });
}

function addEffect(type, x, y, extra = {}) {
  if (G.instant) return;
  G.effects.push({ type, x, y, born: performance.now(), ...extra });
}

function damageUnit(target, amount, sourceName) {
  target.hp -= amount;
  target.flash = 1;
  addFloat(target.x, target.y, `-${amount}`, target.side === 'player' ? '#ff7a6e' : '#ffd166');
  if (target.hp <= 0 && !target.dead) {
    target.hp = 0;
    target.dead = true;
    addEffect('burst', target.x, target.y, { color: CLASSES[target.cls].color });
    logMsg(`${target.name} (${CLASSES[target.cls].label}) falls!`);
    if (target.side === 'enemy') G.kills++;
  }
  if (target.cls === 'boss' && !target.dead && !target.howled && target.hp <= target.maxHp / 2) {
    target.howled = true;
    for (const e of alive('enemy')) e.buff += 2;
    addEffect('howl', target.x, target.y);
    logMsg('Varg howls! The whole pack hits harder (+2 ATK).');
  }
  checkEnd();
  return target.dead;
}

function healUnit(target, amount) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  addFloat(target.x, target.y, `+${healed}`, '#8affa1');
  addEffect('heal', target.x, target.y);
  return healed;
}

// One strike, with the defender's counterattack when it survives and can reach back.
function strike(att, def, opts = {}) {
  const scale = opts.scale ?? 1;
  const hit = G.rng() * 100 < hitChance(att, def);
  att.facing = def.x >= att.x ? 1 : -1;
  if (!G.instant && dist(att, def) > 1) {
    G.projectiles.push({
      x0: att.x, y0: att.y, x1: def.x, y1: def.y, born: performance.now(),
      kind: att.cls === 'mage' || att.cls === 'cleric' ? 'ember' : 'arrow',
    });
  }
  addEffect('slash', def.x, def.y, { color: CLASSES[att.cls].color });
  if (!hit) {
    addFloat(def.x, def.y, 'MISS', '#cfe3ff');
    logMsg(`${att.name} attacks ${def.name} — miss! (${terrainAt(def.x, def.y).name} cover)`);
    return { hit: false, killed: false };
  }
  const dmg = Math.max(1, Math.round((baseDamage(att, def) + Math.floor(G.rng() * 3)) * scale));
  const killed = damageUnit(def, dmg, att.name);
  logMsg(`${att.name} hits ${def.name} for ${dmg}${killed ? ' — defeated!' : ` (${def.hp} HP left)`}`);
  if (!opts.noCounter && !killed && def.cls !== 'cleric' && canHitFrom(def, def.x, def.y, att)) {
    if (G.rng() * 100 < hitChance(def, att)) {
      const cd = Math.max(1, Math.round(baseDamage(def, att) * 0.7));
      damageUnit(att, cd, def.name);
      logMsg(`${def.name} counters ${att.name} for ${cd}.`);
    } else {
      addFloat(att.x, att.y, 'MISS', '#cfe3ff');
      logMsg(`${def.name}'s counterattack misses.`);
    }
  }
  return { hit: true, killed, dmg };
}

function skillTiles(unit, tx, ty) {
  const tiles = [];
  if (unit.cls === 'sword') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) tiles.push({ x: unit.x + dx, y: unit.y + dy });
  } else if (unit.cls === 'mage') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.push({ x: tx + dx, y: ty + dy });
  } else if (unit.cls === 'archer') {
    tiles.push({ x: tx, y: ty }, { x: tx + 1, y: ty }, { x: tx - 1, y: ty }, { x: tx, y: ty + 1 }, { x: tx, y: ty - 1 });
  } else if (unit.cls === 'knight') {
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    for (let i = 1; i <= 3; i++) tiles.push({ x: unit.x + dx * i, y: unit.y + dy * i });
  } else if (unit.cls === 'cleric') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= 2) tiles.push({ x, y });
    }
  }
  return tiles.filter((t) => inBounds(t.x, t.y));
}

function skillTargetValid(unit, tx, ty) {
  const d = Math.abs(tx - unit.x) + Math.abs(ty - unit.y);
  if (unit.cls === 'sword' || unit.cls === 'cleric') return true;
  if (unit.cls === 'mage') return d >= 1 && d <= 3;
  if (unit.cls === 'archer') return d >= 2 && d <= 4;
  if (unit.cls === 'knight') return (tx === unit.x) !== (ty === unit.y) && d <= 3;
  return false;
}

function useSkill(unit, tx, ty) {
  const c = CLASSES[unit.cls];
  unit.skillCd = c.skillCd;
  unit.acted = true;
  const tiles = skillTiles(unit, tx, ty);
  logMsg(`${unit.name} uses ${c.skill}!`);
  if (unit.cls === 'cleric') {
    addEffect('radiance', unit.x, unit.y);
    for (const ally of alive('player')) {
      if (tiles.some((t) => t.x === ally.x && t.y === ally.y)) healUnit(ally, 6);
    }
    return;
  }
  if (unit.cls === 'mage') addEffect('explosion', tx, ty);
  if (unit.cls === 'archer') addEffect('volley', tx, ty);
  if (unit.cls === 'sword') addEffect('arc', unit.x, unit.y);
  if (unit.cls === 'knight') addEffect('charge', tx, ty);
  for (const t of tiles) {
    const target = unitAt(t.x, t.y);
    if (!target || target.id === unit.id) continue;
    if (unit.cls === 'mage') {
      const dmg = Math.max(1, unit.atk + 2 - target.def);
      damageUnit(target, dmg, unit.name);
      logMsg(`Fireball burns ${target.name} for ${dmg}.`);
    } else if (target.side === 'enemy') {
      strike(unit, target, { scale: unit.cls === 'sword' ? 0.7 : 0.85, noCounter: true });
    }
  }
  checkEnd();
}

function checkEnd() {
  if (G.result) return;
  if (alive('enemy').length === 0) {
    G.result = 'win'; G.phase = 'over';
    G.resultReason = `The pack is broken and the village lanterns still burn. ${G.kills} enemies defeated in ${G.round} rounds.`;
  } else if (alive('player').length === 0) {
    G.result = 'lose'; G.phase = 'over';
    G.resultReason = 'The last lantern keeper has fallen.';
  } else if (G.villageHp <= 0) {
    G.result = 'lose'; G.phase = 'over';
    G.resultReason = 'The village houses burn. The pack wins the night.';
  } else if (G.round > MAX_ROUNDS) {
    G.result = 'lose'; G.phase = 'over';
    G.resultReason = 'Dawn comes, but the pack still holds the river.';
  }
}

// ---- Enemy AI: score every reachable tile by what it can hit, then by closing on prey. ----

function villageTiles() {
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (terrainChar(x, y) === 'V') out.push({ x, y });
  }
  return out;
}

function nearestVillageDist(x, y) {
  return Math.min(...villageTiles().map((v) => Math.abs(v.x - x) + Math.abs(v.y - y)));
}

function enemyPlan(unit) {
  const reach = reachable(unit);
  let best = null;
  for (const node of reach.values()) {
    for (const target of alive('player')) {
      if (!canHitFrom(unit, node.x, node.y, target)) continue;
      const f = forecast({ ...unit, x: node.x, y: node.y }, target);
      let score = f.dmg * 3 + (f.kills ? 60 : 0) + (target.cls === 'cleric' ? 14 : 0)
        + (target.maxHp - target.hp) * 0.6 - node.cost;
      if (f.counterDmg >= unit.hp) score -= 25;
      if (!best || score > best.score) best = { score, node, target };
    }
    if (unit.minR === 1 && nearestVillageDist(node.x, node.y) === 1) {
      const score = 34 + unit.atk - node.cost;
      if (!best || score > best.score) best = { score, node, village: true };
    }
  }
  if (best) return best;
  // No attack available: advance toward the nearest keeper or the village.
  let bestNode = null, bestScore = -Infinity;
  for (const node of reach.values()) {
    const prey = Math.min(...alive('player').map((p) => Math.abs(p.x - node.x) + Math.abs(p.y - node.y)));
    const score = -Math.min(prey, nearestVillageDist(node.x, node.y) + 1) * 4
      + terrainAt(node.x, node.y).defense * 2 - node.cost * 0.2 + G.rng() * 1.5;
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { node: bestNode, target: null };
}

// Acts for one enemy. Returns the path walked so the UI can animate it.
function enemyAct(unit) {
  if (unit.dead || G.result) return [];
  const plan = enemyPlan(unit);
  const path = plan.node ? plan.node.path : [{ x: unit.x, y: unit.y }];
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.moved = true;
  if (plan.village && nearestVillageDist(unit.x, unit.y) === 1) {
    const dmg = Math.max(2, unit.atk + unit.buff - 2);
    G.villageHp -= dmg;
    addFloat(0, unit.y, `-${dmg}`, '#ffb35c');
    addEffect('explosion', 0, unit.y);
    logMsg(`${unit.name} tears at a village house for ${dmg}! Village ${Math.max(0, G.villageHp)}/${G.villageMax} HP.`);
    checkEnd();
  } else if (plan.target && !plan.target.dead && canHitFrom(unit, unit.x, unit.y, plan.target)) {
    strike(unit, plan.target);
  }
  unit.acted = true;
  return path;
}

function startEnemyPhase() {
  G.phase = 'enemy';
  G.selectedId = null;
  G.mode = 'idle';
  G.undo = null;
  setBanner(`Round ${G.round} — Enemy phase`);
  logMsg(`— Round ${G.round}: the pack moves —`);
}

function startPlayerPhase() {
  if (G.result) return;
  G.round++;
  if (G.round === 4 && !G.reinforcementsSent) {
    G.reinforcementsSent = true;
    for (const spec of [
      { side: 'enemy', cls: 'wolf', name: 'Wolf', x: 11, y: 1 },
      { side: 'enemy', cls: 'wolf', name: 'Wolf', x: 11, y: 8 },
    ]) {
      if (!unitAt(spec.x, spec.y)) G.units.push(makeUnit(spec));
    }
    logMsg('Howls from the east bank — two more wolves arrive!');
    setBanner('Reinforcements! Two wolves join the pack');
  } else {
    setBanner(`Round ${G.round} — Your phase`);
  }
  for (const u of G.units) {
    u.acted = false; u.moved = false;
    if (u.skillCd > 0) u.skillCd--;
  }
  G.phase = 'player';
  const first = alive('player')[0];
  G.selectedId = first ? first.id : null;
  checkEnd();
}

// ---- Bot player: greedy tactics used for balance playtests. ----

function botSkill(unit) {
  if (unit.skillCd > 0) return false;
  const enemies = alive('enemy');
  if (unit.cls === 'sword') {
    const near = enemies.filter((e) => dist(unit, e) === 1);
    if (near.length >= 2) { useSkill(unit, unit.x, unit.y); return true; }
  }
  if (unit.cls === 'cleric') {
    const hurt = alive('player').filter((a) => a.hp < a.maxHp - 3 && dist(unit, a) <= 2);
    if (hurt.length >= 2) { useSkill(unit, unit.x, unit.y); return true; }
  }
  if (unit.cls === 'mage') {
    for (const e of enemies) {
      if (!skillTargetValid(unit, e.x, e.y)) continue;
      const caught = skillTiles(unit, e.x, e.y)
        .map((t) => unitAt(t.x, t.y)).filter(Boolean);
      const foes = caught.filter((u) => u.side === 'enemy').length;
      const friends = caught.filter((u) => u.side === 'player').length;
      if (foes >= 2 && friends === 0) { useSkill(unit, e.x, e.y); return true; }
    }
  }
  if (unit.cls === 'archer') {
    for (const e of enemies) {
      if (!skillTargetValid(unit, e.x, e.y)) continue;
      const foes = skillTiles(unit, e.x, e.y).map((t) => unitAt(t.x, t.y))
        .filter((u) => u && u.side === 'enemy').length;
      if (foes >= 2) { useSkill(unit, e.x, e.y); return true; }
    }
  }
  if (unit.cls === 'knight') {
    for (const e of enemies) {
      if (!skillTargetValid(unit, e.x, e.y)) continue;
      const foes = skillTiles(unit, e.x, e.y).map((t) => unitAt(t.x, t.y))
        .filter((u) => u && u.side === 'enemy').length;
      if (foes >= 2) { useSkill(unit, e.x, e.y); return true; }
    }
  }
  return false;
}

function botAct(unit) {
  if (unit.dead || G.result) return;
  if (botSkill(unit)) return;
  const reach = reachable(unit);
  let best = null;
  for (const node of reach.values()) {
    const threat = alive('enemy').filter((e) => Math.abs(e.x - node.x) + Math.abs(e.y - node.y) <= e.move + e.maxR).length;
    const cover = terrainAt(node.x, node.y).defense * 2;
    if (unit.cls === 'cleric') {
      for (const ally of alive('player')) {
        if (ally.hp >= ally.maxHp - 2) continue;
        const d = Math.abs(ally.x - node.x) + Math.abs(ally.y - node.y);
        if (d < 1 || d > 2) continue;
        const score = (ally.maxHp - ally.hp) * 3 + cover - threat * 4 - node.cost;
        if (!best || score > best.score) best = { score, node, heal: ally };
      }
    }
    for (const target of alive('enemy')) {
      if (!canHitFrom(unit, node.x, node.y, target)) continue;
      const f = forecast({ ...unit, x: node.x, y: node.y }, target);
      let score = f.dmg * 3.2 + (f.kills ? 70 : 0) + cover - threat * 3 - node.cost;
      if (target.cls === 'boss') score += 6;
      if (nearestVillageDist(target.x, target.y) <= 2) score += 18;
      if (!best || score > best.score) best = { score, node, target };
    }
  }
  if (best) {
    unit.x = best.node.x; unit.y = best.node.y; unit.moved = true;
    if (best.heal) healUnit(best.heal, 8);
    else if (best.target && !best.target.dead) strike(unit, best.target);
    unit.acted = true;
    return;
  }
  // Advance toward the bridge / nearest enemy, staying out of the river.
  let bestNode = null, bestScore = -Infinity;
  for (const node of reach.values()) {
    const prey = Math.min(...alive('enemy').map((e) => Math.abs(e.x - node.x) + Math.abs(e.y - node.y)));
    const score = -prey * 4 + terrainAt(node.x, node.y).defense * 2 - node.cost * 0.3 + G.rng();
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  if (bestNode) { unit.x = bestNode.x; unit.y = bestNode.y; }
  unit.moved = true; unit.acted = true;
}

function botPlayGame(seed) {
  const wasInstant = G.instant;
  G.instant = true;
  newGame(seed);
  let guard = 0;
  while (!G.result && guard++ < 40) {
    for (const unit of alive('player')) botAct(unit);
    if (G.result) break;
    startEnemyPhase();
    for (const unit of alive('enemy')) enemyAct(unit);
    if (G.result) break;
    startPlayerPhase();
  }
  const out = {
    result: G.result || 'unfinished', rounds: G.round,
    villageHp: Math.max(0, G.villageHp),
    keepersLeft: alive('player').length, enemiesLeft: alive('enemy').length,
  };
  G.instant = wasInstant;
  return out;
}
