// Lanternfall Tactics — input, animation loop, phase flow and screenshot scenarios.


const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function announce(text) { statusEl.textContent = text; }

function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (W / rect.width);
  const y = (ev.clientY - rect.top) * (H / rect.height);
  return { px: x, py: y, tx: Math.floor((x - BOARD_X) / TILE), ty: Math.floor((y - BOARD_Y) / TILE) };
}

async function animatePath(unit, path) {
  for (const step of path.slice(1)) {
    unit.facing = step.x >= unit.px ? 1 : -1;
    const x0 = unit.px, y0 = unit.py;
    const t0 = performance.now();
    while (performance.now() - t0 < 150) {
      const t = (performance.now() - t0) / 150;
      unit.px = x0 + (step.x - x0) * t;
      unit.py = y0 + (step.y - y0) * t;
      await wait(16);
    }
    unit.px = step.x; unit.py = step.y;
    sfx.move();
  }
}

function selectUnit(unit) {
  G.selectedId = unit.id;
  G.cursor = { x: unit.x, y: unit.y };
  G.mode = 'idle';
  sfx.select();
  announce(`${unit.name}, ${CLASSES[unit.cls].label}, ${unit.hp} HP. Blue tiles move, red tiles strike.`);
}

function afterPlayerAction(unit) {
  G.mode = 'idle';
  G.undo = null;
  if (G.result) { finishSound(); return; }
  const next = alive('player').find((u) => !u.acted);
  if (next) selectUnit(next);
  else announce('Every keeper has acted. Press E or END TURN.');
}

function finishSound() {
  if (G.result === 'win') sfx.win();
  else if (G.result === 'lose') sfx.lose();
}

async function playerMove(unit, tx, ty) {
  const node = reachable(unit).get(key(tx, ty));
  if (!node) return;
  G.busy = true;
  G.undo = { unitId: unit.id, x: unit.x, y: unit.y };
  unit.x = tx; unit.y = ty; unit.moved = true;
  await animatePath(unit, node.path);
  G.busy = false;
  announce(`${unit.name} moved. Click a red-marked enemy to strike, Q for skill, or Wait.`);
}

function playerAttack(unit, target) {
  const before = target.hp;
  const result = strike(unit, target);
  if (unit.cls === 'archer') sfx.bow();
  else if (unit.cls === 'mage' || unit.cls === 'cleric') sfx.fire();
  else sfx.slash();
  if (!result.hit) sfx.miss();
  else if (target.dead) sfx.death();
  else if (before - target.hp >= 8) { G.shake = 7; sfx.hurt(); }
  unit.acted = true;
  afterPlayerAction(unit);
}

function playerSkill(unit, tx, ty) {
  useSkill(unit, tx, ty);
  if (unit.cls === 'mage') { sfx.fire(); G.shake = 8; }
  else if (unit.cls === 'cleric') sfx.heal();
  else if (unit.cls === 'archer') sfx.bow();
  else sfx.slash();
  afterPlayerAction(unit);
}

async function runEnemyPhase() {
  if (G.phase !== 'player' || G.busy || G.result) return;
  G.busy = true;
  startEnemyPhase();
  sfx.turn();
  await wait(650);
  for (const unit of alive('enemy')) {
    if (G.result) break;
    const fromX = unit.x, fromY = unit.y;
    const villageBefore = G.villageHp;
    const path = enemyAct(unit);
    // Rewind the logical move so the walk animates tile by tile.
    const endX = unit.x, endY = unit.y;
    unit.px = fromX; unit.py = fromY;
    await animatePath(unit, path.length ? path : [{ x: endX, y: endY }]);
    unit.px = endX; unit.py = endY;
    if (G.villageHp < villageBefore) { sfx.village(); G.shake = 8; }
    else if (unit.cls === 'boss' && unit.howled) sfx.howl();
    else sfx.slash();
    await wait(340);
  }
  G.busy = false;
  if (G.result) { finishSound(); return; }
  startPlayerPhase();
  sfx.turn();
  const first = alive('player').find((u) => !u.acted);
  if (first) selectUnit(first);
  announce(`Round ${G.round}. Your phase.`);
}

function handleTileClick(tx, ty) {
  if (G.busy || G.result || G.phase !== 'player') return;
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return;
  G.cursor = { x: tx, y: ty };
  G.hover = { x: tx, y: ty };
  const sel = byId(G.selectedId);
  const clicked = unitAt(tx, ty);
  if (G.mode === 'skill' && sel && !sel.acted && sel.skillCd === 0) {
    if (skillTargetValid(sel, tx, ty)) { playerSkill(sel, tx, ty); return; }
    announce('That tile is out of skill range.');
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) { selectUnit(clicked); return; }
  if (!sel || sel.acted) return;
  if (clicked && clicked.side === 'enemy' && canHitFrom(sel, sel.x, sel.y, clicked)) {
    playerAttack(sel, clicked);
    return;
  }
  if (sel.cls === 'cleric' && clicked && clicked.side === 'player' && clicked.hp < clicked.maxHp
      && Math.abs(clicked.x - sel.x) + Math.abs(clicked.y - sel.y) <= 2 && clicked.id !== sel.id) {
    healUnit(clicked, 8);
    sfx.heal();
    logMsg(`${sel.name} heals ${clicked.name}.`);
    sel.acted = true;
    afterPlayerAction(sel);
    return;
  }
  if (!sel.moved && reachable(sel).has(key(tx, ty)) && !(tx === sel.x && ty === sel.y)) {
    playerMove(sel, tx, ty);
  }
}

function handleButton(id) {
  const sel = byId(G.selectedId);
  if (id === 'sound') { setMuted(!isMuted()); return; }
  if (id === 'restart') { newGame(); announce('New night. Round 1, your phase.'); return; }
  if (G.busy || G.result) return;
  if (id === 'end') { runEnemyPhase(); return; }
  if (!sel || G.phase !== 'player') return;
  if (id === 'skill' && !sel.acted && sel.skillCd === 0) {
    if (sel.cls === 'sword' || sel.cls === 'cleric') {
      G.mode = 'skill';
      G.hover = { x: sel.x, y: sel.y };
      announce(`${CLASSES[sel.cls].skill}: click anywhere to unleash, Esc to cancel.`);
    } else {
      G.mode = G.mode === 'skill' ? 'idle' : 'skill';
      announce(G.mode === 'skill' ? 'Choose a target tile for the skill.' : 'Skill cancelled.');
    }
    sfx.select();
  }
  if (id === 'wait' && !sel.acted) {
    sel.acted = true;
    logMsg(`${sel.name} holds position.`);
    afterPlayerAction(sel);
  }
  if (id === 'undo' && G.undo) {
    const unit = byId(G.undo.unitId);
    if (unit && !unit.acted) {
      unit.x = G.undo.x; unit.y = G.undo.y;
      unit.px = unit.x; unit.py = unit.y;
      unit.moved = false;
      G.undo = null;
      selectUnit(unit);
    }
  }
}

canvas.addEventListener('mousemove', (ev) => {
  const { tx, ty } = tileFromEvent(ev);
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) {
    G.hover = { x: tx, y: ty };
    G.cursor = { x: tx, y: ty };
  }
});

canvas.addEventListener('click', (ev) => {
  const { px, py, tx, ty } = tileFromEvent(ev);
  if (G.result) {
    const cx = BOARD_X + COLS * TILE / 2, cy = BOARD_Y + ROWS * TILE / 2;
    if (px > cx - 110 && px < cx + 110 && py > cy + 52 && py < cy + 104) {
      newGame();
      announce('New night. Round 1, your phase.');
      return;
    }
  }
  for (const b of BUTTONS) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  handleTileClick(tx, ty);
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    ev.preventDefault();
    G.cursor.x = Math.max(0, Math.min(COLS - 1, G.cursor.x + moves[k][0]));
    G.cursor.y = Math.max(0, Math.min(ROWS - 1, G.cursor.y + moves[k][1]));
    G.hover = { ...G.cursor };
  } else if (k === 'enter' || k === ' ') {
    ev.preventDefault();
    handleTileClick(G.cursor.x, G.cursor.y);
  } else if (k === 'tab') {
    ev.preventDefault();
    const ready = alive('player').filter((u) => !u.acted);
    if (ready.length) {
      const idx = ready.findIndex((u) => u.id === G.selectedId);
      selectUnit(ready[(idx + 1) % ready.length]);
    }
  } else if (k === 'q') handleButton('skill');
  else if (k === 'e') handleButton('end');
  else if (k === 'escape') { G.mode = 'idle'; announce('Cancelled.'); }
  else if (k === 'm') handleButton('sound');
  else if (k === 'r' && G.result) { newGame(); }
});

function frame(time) {
  if (!G.freezeFx) {
    G.effects = G.effects.filter((e) => time - e.born < 650);
    G.floats = G.floats.filter((f) => time - f.born < 1150);
    G.projectiles = G.projectiles.filter((p) => time - p.born < 300);
    G.shake *= 0.86;
    for (const u of G.units) u.flash = Math.max(0, u.flash - 0.04);
  }
  draw(ctx, time, isMuted());
  requestAnimationFrame(frame);
}

// ---- Screenshot scenarios: real game states, arranged to show the tactics clearly. ----

function place(cls, x, y, hp = null) {
  const u = G.units.find((unit) => unit.cls === cls && !unit.dead && !unit._placed);
  if (!u) return null;
  u._placed = true;
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== null) u.hp = hp;
  return u;
}

function clearPlaced() { for (const u of G.units) delete u._placed; }

function setShot(n) {
  newGame(7);
  clearPlaced();
  G.freezeFx = true;
  G.banner = '';
  if (n === 1) {
    // Archer on the hill: move tiles, attack range and the forecast panel all visible.
    place('knight', 5, 4); place('sword', 5, 3);
    const archer = place('archer', 3, 2);
    place('mage', 4, 5); place('cleric', 2, 4);
    place('brute', 6, 3, 24); place('wolf', 6, 2); place('wolf', 8, 5);
    place('darkarcher', 9, 1); place('boss', 10, 4);
    G.round = 3;
    G.selectedId = archer.id;
    G.hover = { x: 6, y: 3 };
    G.cursor = { x: 6, y: 3 };
    G.log = ['Round 3: the brute reaches the bridge.', 'Tilo holds the lantern hill (+1 range).', 'Forecast: check damage before you strike.'];
  } else if (n === 2) {
    // Emberlyn's fireball catches the pack on the bridge.
    place('knight', 4, 4); place('sword', 5, 5);
    place('archer', 3, 2);
    const mage = place('mage', 5, 4);
    place('cleric', 3, 4);
    place('brute', 7, 4, 19); place('wolf', 8, 4, 8); place('wolf', 7, 3, 11);
    place('darkarcher', 9, 6); place('boss', 10, 4);
    G.round = 4;
    G.selectedId = mage.id;
    G.mode = 'skill';
    G.hover = { x: 7, y: 4 };
    G.cursor = { x: 7, y: 4 };
    addEffect('explosion', 7, 4);
    G.floats.push(
      { x: 7, y: 4, text: '-9', color: '#ffd166', born: 0 },
      { x: 8, y: 4, text: '-11', color: '#ffd166', born: 0 },
      { x: 7, y: 3, text: '-10', color: '#ffd166', born: 0 },
    );
    G.log = ['Emberlyn readies Fireball (3x3).', 'Three enemies caught on the bridge!', 'Friendly fire is real — mind the orange tiles.'];
  } else if (n === 3) {
    // Enemy phase: wolves at the houses, Varg howling behind them.
    place('knight', 3, 4, 21); place('sword', 3, 3, 18);
    place('archer', 3, 2); place('mage', 4, 6, 13); place('cleric', 2, 4, 15);
    place('wolf', 1, 3, 9); place('wolf', 1, 5, 12); place('wolf', 5, 4);
    place('brute', 6, 4, 22); place('boss', 8, 4, 24);
    place('darkarcher', 9, 2);
    G.round = 6;
    G.phase = 'enemy';
    G.selectedId = null;
    G.hover = { x: 8, y: 4 };
    G.cursor = { x: 8, y: 4 };
    G.villageHp = 17;
    G.banner = 'Round 6 — Enemy phase';
    G.bannerUntil = Infinity;
    addEffect('howl', 8, 4);
    addEffect('explosion', 0, 3);
    G.floats.push({ x: 0, y: 3, text: '-5', color: '#ffb35c', born: 0 });
    G.log = ['Varg howls! The pack hits harder (+2 ATK).', 'A wolf tears at a village house for 5!', 'Village 17/30 HP — fall back and defend!'];
  } else {
    // Mid-battle overview: knight lining up a piercing charge.
    place('sword', 5, 3, 20);
    const knight = place('knight', 4, 4, 26);
    place('archer', 3, 2); place('mage', 4, 5); place('cleric', 2, 4);
    place('wolf', 6, 4, 10); place('brute', 7, 4, 28); place('wolf', 8, 4, 13);
    place('darkarcher', 9, 1); place('boss', 10, 4);
    for (const u of alive('player')) if (u.id !== knight.id && u.cls !== 'sword') u.acted = true;
    G.round = 5;
    G.selectedId = knight.id;
    G.mode = 'skill';
    G.hover = { x: 7, y: 4 };
    G.cursor = { x: 7, y: 4 };
    G.log = ['Bram lines up Piercing Charge.', 'Three enemies in one straight line!', 'Sella waits in the forest (+2 DEF).'];
  }
  clearPlaced();
}

const params = new URLSearchParams(location.search);
newGame(params.has('seed') ? Number(params.get('seed')) : null);
if (params.has('shot')) setShot(Number(params.get('shot')));
announce('Lanternfall Tactics. Round 1, your phase. Click a keeper to move and strike.');
requestAnimationFrame(frame);

// Hooks for automated playtests (not used by the game itself).
window.__game = {
  G, newGame, setShot, botPlayGame,
  state: () => ({
    round: G.round, phase: G.phase, result: G.result, villageHp: G.villageHp,
    players: alive('player').length, enemies: alive('enemy').length,
    selected: G.selectedId, busy: G.busy,
  }),
  botBatch: (count, startSeed) => {
    const results = [];
    for (let i = 0; i < count; i++) results.push(botPlayGame(startSeed + i));
    newGame();
    return results;
  },
};
