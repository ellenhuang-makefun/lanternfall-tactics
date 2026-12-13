// Lanternfall Tactics — canvas renderer: night map, hand-drawn units, HUD and overlays.
// Everything is drawn with code; there are no image assets.


const W = 1280;
const H = 800;
const PANEL_X = 848;
const PANEL_W = 416;

const BUTTONS = [
  { id: 'skill', label: 'Skill (Q)', x: PANEL_X + 16, y: 594, w: 184, h: 40 },
  { id: 'wait', label: 'Wait', x: PANEL_X + 216, y: 594, w: 184, h: 40 },
  { id: 'undo', label: 'Undo move', x: PANEL_X + 16, y: 640, w: 184, h: 40 },
  { id: 'end', label: 'END TURN (E)', x: PANEL_X + 216, y: 640, w: 184, h: 40 },
  { id: 'sound', label: 'Sound: on', x: 1088, y: 12, w: 84, h: 34 },
  { id: 'restart', label: 'Restart', x: 1180, y: 12, w: 84, h: 34 },
];

const tileCenter = (x, y) => ({ cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 });

// Small deterministic hash so grass tufts and stones stay put between frames.
function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const ch = terrainChar(x, y);
    const v = hash(x, y, 1);
    if (ch === '~' || ch === 's') {
      const g = ctx.createLinearGradient(px, py, px, py + TILE);
      g.addColorStop(0, ch === 's' ? '#2e6f8e' : '#1d4e6e');
      g.addColorStop(1, ch === 's' ? '#3a87a8' : '#27648a');
      ctx.fillStyle = g;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(190,230,255,0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const wy = py + 14 + i * 20 + Math.sin(time / 600 + x + i) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 8 + hash(x, y, i) * 18, wy);
        ctx.quadraticCurveTo(px + 30, wy - 5, px + 46 + hash(x, y, i + 9) * 14, wy);
        ctx.stroke();
      }
      if (ch === 's') {
        ctx.fillStyle = 'rgba(220,200,160,0.55)';
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.ellipse(px + 10 + hash(x, y, i + 20) * 48, py + 10 + hash(x, y, i + 30) * 48, 7, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      continue;
    }
    ctx.fillStyle = v > 0.5 ? '#2c5a3a' : '#275234';
    if (ch === 'H') ctx.fillStyle = '#4a5a34';
    if (ch === 'R' || ch === '=') ctx.fillStyle = '#6e5a3e';
    ctx.fillRect(px, py, TILE, TILE);
    // Grass tufts and flowers.
    ctx.strokeStyle = 'rgba(140,220,150,0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + hash(x, y, i + 40) * 52;
      const gy = py + 12 + hash(x, y, i + 50) * 48;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8);
      ctx.stroke();
    }
    if (hash(x, y, 60) > 0.72 && ch === '.') {
      ctx.fillStyle = hash(x, y, 61) > 0.5 ? '#ffd166' : '#ff9ecb';
      ctx.beginPath();
      ctx.arc(px + 14 + hash(x, y, 62) * 40, py + 14 + hash(x, y, 63) * 40, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ch === 'R') {
      ctx.fillStyle = 'rgba(90,70,45,0.8)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(px + 10 + hash(x, y, i + 70) * 48, py + 12 + hash(x, y, i + 80) * 44, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (ch === '=') {
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(px, py + 6, TILE, TILE - 12);
      ctx.strokeStyle = '#5e452a';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(px + i * (TILE / 4), py + 6);
        ctx.lineTo(px + i * (TILE / 4), py + TILE - 6);
        ctx.stroke();
      }
      ctx.fillStyle = '#6e5232';
      ctx.fillRect(px, py + 2, TILE, 7);
      ctx.fillRect(px, py + TILE - 9, TILE, 7);
    }
    if (ch === 'H') {
      ctx.fillStyle = '#5d6e42';
      ctx.beginPath();
      ctx.moveTo(px + 6, py + TILE - 8);
      ctx.lineTo(px + TILE / 2, py + 12);
      ctx.lineTo(px + TILE - 6, py + TILE - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7d8f5a';
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 12);
      ctx.lineTo(px + TILE - 6, py + TILE - 8);
      ctx.lineTo(px + TILE / 2, py + TILE - 8);
      ctx.closePath();
      ctx.fill();
      drawLantern(ctx, px + TILE / 2, py + 26, time, 0.8);
    }
    if (ch === 'F') {
      drawTree(ctx, px + 20, py + 44, 1);
      drawTree(ctx, px + 46, py + 38, 0.85);
      drawTree(ctx, px + 34, py + 56, 0.7);
    }
    if (ch === 'V') drawHouse(ctx, px, py, time);
  }
  // Board frame and grid lines.
  ctx.strokeStyle = 'rgba(10,20,16,0.55)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X + x * TILE, BOARD_Y);
    ctx.lineTo(BOARD_X + x * TILE, BOARD_Y + ROWS * TILE);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X, BOARD_Y + y * TILE);
    ctx.lineTo(BOARD_X + COLS * TILE, BOARD_Y + y * TILE);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c9a45c';
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, COLS * TILE + 4, ROWS * TILE + 4);
}

function drawTree(ctx, cx, baseY, s) {
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(cx - 3 * s, baseY - 12 * s, 6 * s, 12 * s);
  for (let i = 0; i < 3; i++) {
    const w = (30 - i * 7) * s;
    const top = baseY - (44 - i * 11) * s;
    ctx.fillStyle = ['#1d4a2e', '#25603a', '#2e7346'][i];
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, top + 22 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w / 2, top + 22 * s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLantern(ctx, cx, cy, time, s = 1) {
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30 * s);
  const flicker = 0.85 + Math.sin(time / 180 + cx) * 0.15;
  glow.addColorStop(0, `rgba(255,205,110,${0.55 * flicker})`);
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 30 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(cx - 5 * s, cy - 8 * s, 10 * s, 14 * s);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(cx - 3 * s, cy - 5 * s, 6 * s, 8 * s);
}

function drawHouse(ctx, px, py, time) {
  ctx.fillStyle = '#7a5c3e';
  ctx.fillRect(px + 8, py + 28, TILE - 16, TILE - 34);
  ctx.fillStyle = '#8a4a34';
  ctx.beginPath();
  ctx.moveTo(px + 2, py + 32);
  ctx.lineTo(px + TILE / 2, py + 6);
  ctx.lineTo(px + TILE - 2, py + 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(px + TILE / 2 - 7, py + TILE - 26, 14, 20);
  const lit = G.villageHp > 0;
  ctx.fillStyle = lit ? '#ffd98a' : '#2c2c34';
  ctx.fillRect(px + 14, py + 38, 11, 11);
  ctx.fillRect(px + TILE - 25, py + 38, 11, 11);
  if (lit) drawLantern(ctx, px + TILE / 2 + 14, py + 34, time, 0.75);
}

function drawOverlays(ctx, time) {
  const sel = byId(G.selectedId);
  if (G.phase !== 'player' || !sel || sel.dead || sel.acted || G.result) {
    drawCursor(ctx, time);
    return;
  }
  if (G.mode === 'skill') {
    const tiles = skillTargetValid(sel, G.hover.x, G.hover.y)
      ? skillTiles(sel, G.hover.x, G.hover.y) : [];
    for (const t of tiles) {
      ctx.fillStyle = 'rgba(255,140,60,0.45)';
      ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#ffb35c';
      ctx.lineWidth = 2;
      ctx.strokeRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
    }
    drawCursor(ctx, time);
    return;
  }
  if (!sel.moved) {
    const reach = reachable(sel);
    for (const node of reach.values()) {
      if (node.x === sel.x && node.y === sel.y) continue;
      ctx.fillStyle = 'rgba(80,170,255,0.25)';
      ctx.fillRect(BOARD_X + node.x * TILE + 2, BOARD_Y + node.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(190,230,255,0.85)';
      ctx.beginPath();
      ctx.arc(BOARD_X + node.x * TILE + TILE / 2, BOARD_Y + node.y * TILE + TILE / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    const hoverNode = reach.get(key(G.hover.x, G.hover.y));
    if (hoverNode && hoverNode.path.length > 1) {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      hoverNode.path.forEach((p, i) => {
        const { cx, cy } = tileCenter(p.x, p.y);
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Attack range from where the unit stands (or would stand, when hovering a move tile).
  const reach = sel.moved ? null : reachable(sel);
  const from = reach && reach.has(key(G.hover.x, G.hover.y)) ? G.hover : sel;
  for (const t of tilesInRange(sel, from.x, from.y)) {
    const target = unitAt(t.x, t.y);
    ctx.strokeStyle = target && target.side === 'enemy' ? '#ff5c4c' : 'rgba(255,92,76,0.5)';
    ctx.lineWidth = target && target.side === 'enemy' ? 3.5 : 2;
    ctx.strokeRect(BOARD_X + t.x * TILE + 4, BOARD_Y + t.y * TILE + 4, TILE - 8, TILE - 8);
    if (target && target.side === 'enemy') {
      ctx.fillStyle = 'rgba(255,70,50,0.22)';
      ctx.fillRect(BOARD_X + t.x * TILE + 4, BOARD_Y + t.y * TILE + 4, TILE - 8, TILE - 8);
    }
  }
  drawCursor(ctx, time);
}

function drawCursor(ctx, time) {
  const px = BOARD_X + G.cursor.x * TILE, py = BOARD_Y + G.cursor.y * TILE;
  ctx.strokeStyle = `rgba(255,233,168,${0.7 + Math.sin(time / 220) * 0.3})`;
  ctx.lineWidth = 3;
  const c = 14;
  for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * c, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * c);
    ctx.stroke();
  }
}

function drawUnit(ctx, u, time) {
  const c = CLASSES[u.cls];
  const cx = BOARD_X + u.px * TILE + TILE / 2;
  const cy = BOARD_Y + u.py * TILE + TILE / 2;
  const bob = G.freezeFx ? 0 : Math.sin(time / 420 + u.id * 1.7) * 1.6;
  const scale = u.cls === 'boss' ? 1.28 : u.cls === 'brute' ? 1.14 : 1;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale * u.facing, scale);
  // Shadow and side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? 'rgba(255,205,110,0.9)' : 'rgba(255,92,110,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 24, 21, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (u.cls === 'wolf') drawWolf(ctx, c);
  else drawFigure(ctx, u, c, time);
  ctx.restore();
  if (u.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${u.flash * 0.35})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  if (u.id === G.selectedId && G.phase === 'player') {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 24, 26 + Math.sin(time / 200) * 2, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // HP bar, number and class badge.
  const bw = 46, bx = cx - bw / 2, by = cy - 40 * scale;
  ctx.fillStyle = 'rgba(8,12,20,0.82)';
  roundRect(ctx, bx - 2, by - 2, bw + 4, 13, 4);
  ctx.fill();
  ctx.fillStyle = '#3a2028';
  ctx.fillRect(bx, by, bw, 9);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === 'player' ? (frac > 0.35 ? '#5ad06e' : '#ffb35c') : '#ff5c6e';
  ctx.fillRect(bx, by, bw * frac, 9);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, cx, by + 9);
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.arc(cx + 24, cy - 30 * scale, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,12,20,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#14100a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(c.glyph, cx + 24, cy - 30 * scale + 4);
  if (u.acted && u.side === 'player' && G.phase === 'player') {
    ctx.fillStyle = 'rgba(10,16,28,0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfe3ff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('✓', cx, cy + 6);
  }
}

function drawWolf(ctx, c) {
  ctx.fillStyle = c.cloak;
  ctx.beginPath();
  ctx.ellipse(-2, 8, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#453d63';
  ctx.beginPath();
  ctx.ellipse(16, 0, 12, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // ears
  ctx.moveTo(8, -8); ctx.lineTo(11, -18); ctx.lineTo(15, -8);
  ctx.moveTo(17, -9); ctx.lineTo(21, -18); ctx.lineTo(24, -7);
  ctx.fill();
  ctx.strokeStyle = c.cloak; // tail and legs
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-22, 4); ctx.quadraticCurveTo(-32, -4, -30, -14);
  ctx.stroke();
  ctx.lineWidth = 5;
  for (const lx of [-14, -6, 8, 16]) {
    ctx.beginPath();
    ctx.moveTo(lx, 16); ctx.lineTo(lx, 27);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff5c6e'; // glowing eyes
  ctx.beginPath(); ctx.arc(20, -2, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e4ff'; // fangs
  ctx.beginPath();
  ctx.moveTo(24, 4); ctx.lineTo(26, 10); ctx.lineTo(28, 4);
  ctx.fill();
}

function drawFigure(ctx, u, c, time) {
  // Cloak body.
  ctx.fillStyle = c.cloak;
  ctx.beginPath();
  ctx.moveTo(-15, 26);
  ctx.quadraticCurveTo(-17, -4, -8, -14);
  ctx.lineTo(8, -14);
  ctx.quadraticCurveTo(17, -4, 15, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.color; // chest plate / sash
  ctx.beginPath();
  ctx.moveTo(-9, -12); ctx.lineTo(9, -12); ctx.lineTo(6, 8); ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  // Head.
  ctx.fillStyle = u.side === 'player' ? '#f2c79b' : '#b8a8c8';
  ctx.beginPath();
  ctx.arc(0, -22, 10, 0, Math.PI * 2);
  ctx.fill();
  if (u.cls === 'mage' || u.cls === 'cleric') { // pointed hat / hood
    ctx.fillStyle = c.cloak;
    ctx.beginPath();
    ctx.moveTo(-13, -27); ctx.lineTo(2, -48); ctx.lineTo(13, -27);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-14, -29, 28, 4);
  } else if (u.cls === 'knight' || u.cls === 'brute' || u.cls === 'boss') { // helm + horns
    ctx.fillStyle = u.cls === 'boss' ? '#2c1420' : '#9fb4cc';
    ctx.beginPath();
    ctx.arc(0, -24, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-11, -25, 22, 4);
    if (u.cls !== 'knight') {
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, -30); ctx.quadraticCurveTo(-20, -38, -18, -46);
      ctx.moveTo(10, -30); ctx.quadraticCurveTo(20, -38, 18, -46);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#8fc3ff';
      ctx.fillRect(-2, -42, 5, 14);
    }
  } else { // hair / hood band
    ctx.fillStyle = u.side === 'player' ? '#5a3a22' : '#241c38';
    ctx.beginPath();
    ctx.arc(0, -25, 10.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
  }
  // Eyes.
  ctx.fillStyle = u.side === 'player' ? '#241a10' : '#ff5c6e';
  ctx.beginPath(); ctx.arc(4, -22, 1.8, 0, Math.PI * 2); ctx.fill();
  // Weapon by class, held to the facing side.
  ctx.save();
  ctx.translate(15, -2);
  ctx.rotate(-0.5);
  if (u.cls === 'sword' || u.cls === 'knight' || u.cls === 'boss' || u.cls === 'brute') {
    ctx.fillStyle = '#dfe9f5';
    ctx.fillRect(-2, -30, 5, 30);
    ctx.beginPath(); ctx.moveTo(-2, -30); ctx.lineTo(0.5, -38); ctx.lineTo(3, -30); ctx.fill();
    ctx.fillStyle = '#c9a45c';
    ctx.fillRect(-7, -2, 15, 4);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(-1.5, 2, 4, 9);
  } else if (u.cls === 'archer' || u.cls === 'darkarcher') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -8, 20, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -26); ctx.lineTo(6, 10);
    ctx.stroke();
  } else { // staff with glowing orb
    ctx.fillStyle = '#6e4a2a';
    ctx.fillRect(-2, -34, 4.5, 48);
    const orb = ctx.createRadialGradient(0, -38, 1, 0, -38, 13);
    orb.addColorStop(0, '#ffffff');
    orb.addColorStop(0.4, c.color);
    orb.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(0, -38, 13, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (u.side === 'player') drawLantern(ctx, -17, 6, time, 0.62);
}

function drawTopBar(ctx, time) {
  ctx.fillStyle = '#101a2c';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏮 Lanternfall Tactics', 16, 32);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#aebfd8';
  const phaseText = G.result ? 'Battle over' : G.phase === 'player' ? 'YOUR PHASE' : 'ENEMY PHASE';
  ctx.fillText(`Round ${G.round}/14 · ${phaseText} · Enemies left ${alive('enemy').length} · Village ${Math.max(0, G.villageHp)}/${G.villageMax} HP`, 16, 55);
  // Turn order chips: keepers first, then the pack; acted units dim, the dead are crossed out.
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c0';
  ctx.fillText('TURN ORDER', 452, 20);
  const ordered = [...alive('player'), ...G.units.filter((u) => u.side === 'player' && u.dead),
    ...alive('enemy'), ...G.units.filter((u) => u.side === 'enemy' && u.dead)];
  ordered.forEach((u, i) => {
    const x = 452 + i * 38, y = 26;
    const c = CLASSES[u.cls];
    ctx.globalAlpha = u.dead ? 0.35 : (u.acted && G.phase === 'player' && u.side === 'player') ? 0.55 : 1;
    ctx.fillStyle = u.side === 'player' ? '#1d2c46' : '#341c2c';
    roundRect(ctx, x, y, 34, 32, 7);
    ctx.fill();
    ctx.strokeStyle = u.id === G.selectedId ? '#ffe9a8' : c.color;
    ctx.lineWidth = u.id === G.selectedId ? 2.6 : 1.4;
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.glyph, x + 17, y + 19);
    ctx.fillStyle = '#3a2028';
    ctx.fillRect(x + 4, y + 24, 26, 4);
    ctx.fillStyle = u.side === 'player' ? '#5ad06e' : '#ff5c6e';
    ctx.fillRect(x + 4, y + 24, 26 * Math.max(0, u.hp / u.maxHp), 4);
    if (u.dead) {
      ctx.strokeStyle = '#ff5c6e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 5); ctx.lineTo(x + 29, y + 27);
      ctx.moveTo(x + 29, y + 5); ctx.lineTo(x + 5, y + 27);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'left';
}

function drawPanel(ctx) {
  const x = PANEL_X, y = BOARD_Y;
  ctx.fillStyle = '#121e33';
  roundRect(ctx, x, y, PANEL_W, ROWS * TILE, 12);
  ctx.fill();
  ctx.strokeStyle = '#2c4266';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('Hold the village until dawn', x + 16, y + 28);
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillStyle = '#c4d2e8';
  ctx.fillText('Defeat the whole shadow pack. If the houses', x + 16, y + 50);
  ctx.fillText('fall or every keeper falls, the night is lost.', x + 16, y + 68);
  // Village HP bar.
  ctx.fillStyle = '#8fa3c0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`VILLAGE ${Math.max(0, G.villageHp)}/${G.villageMax}`, x + 16, y + 92);
  ctx.fillStyle = '#33241a';
  roundRect(ctx, x + 16, y + 98, PANEL_W - 32, 13, 6);
  ctx.fill();
  ctx.fillStyle = G.villageHp > 10 ? '#ffb35c' : '#ff5c4c';
  roundRect(ctx, x + 16, y + 98, (PANEL_W - 32) * Math.max(0, G.villageHp / G.villageMax), 13, 6);
  ctx.fill();
  drawUnitCard(ctx, x, y + 124);
  drawForecastOrTerrain(ctx, x, y + 316);
  // Combat log.
  ctx.fillStyle = '#8fa3c0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('BATTLE LOG', x + 16, y + 436);
  ctx.font = '13px system-ui, sans-serif';
  const lines = G.log.slice(-4);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#eef3ff' : '#9fb2cc';
    ctx.fillText(line.length > 56 ? `${line.slice(0, 55)}…` : line, x + 16, y + 456 + i * 18);
  });
}

function drawUnitCard(ctx, x, y) {
  const hoverUnit = unitAt(G.hover.x, G.hover.y);
  const u = hoverUnit || byId(G.selectedId);
  ctx.fillStyle = '#182740';
  roundRect(ctx, x + 12, y, PANEL_W - 24, 178, 10);
  ctx.fill();
  if (!u) {
    ctx.fillStyle = '#c4d2e8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(G.phase === 'enemy' ? 'The pack is moving…' : 'Select a lantern keeper.', x + 24, y + 40);
    return;
  }
  const c = CLASSES[u.cls];
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.arc(x + 42, y + 34, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14100a';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(c.glyph, x + 42, y + 41);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${u.name}`, x + 72, y + 30);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = u.side === 'player' ? '#ffd98a' : '#ff9aa8';
  ctx.fillText(`${c.label}${u.side === 'enemy' ? ' · ENEMY' : ''}${u.buff ? ` · +${u.buff} ATK` : ''}`, x + 72, y + 52);
  ctx.fillStyle = '#33241a';
  roundRect(ctx, x + 24, y + 66, PANEL_W - 48, 15, 7);
  ctx.fill();
  ctx.fillStyle = u.side === 'player' ? '#5ad06e' : '#ff5c6e';
  roundRect(ctx, x + 24, y + 66, (PANEL_W - 48) * Math.max(0, u.hp / u.maxHp), 15, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${u.hp} / ${u.maxHp}`, x + PANEL_W / 2, y + 78);
  ctx.textAlign = 'left';
  ctx.font = '14.5px system-ui, sans-serif';
  ctx.fillStyle = '#dbe6f7';
  const range = u.minR === u.maxR ? `${u.minR}` : `${u.minR}-${u.maxR}`;
  ctx.fillText(`ATK ${u.atk + u.buff}    DEF ${u.def}    MOVE ${u.move}    RANGE ${range}`, x + 24, y + 106);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 14.5px system-ui, sans-serif';
  ctx.fillText(`★ ${c.skill}${u.side === 'player' ? (u.skillCd > 0 ? ` — ready in ${u.skillCd}` : ' — READY (Q)') : ''}`, x + 24, y + 132);
  ctx.fillStyle = '#aebfd8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(c.skillNote, x + 24, y + 154);
}

function drawForecastOrTerrain(ctx, x, y) {
  const sel = byId(G.selectedId);
  const hoverUnit = unitAt(G.hover.x, G.hover.y);
  ctx.fillStyle = '#14223a';
  roundRect(ctx, x + 12, y, PANEL_W - 24, 104, 10);
  ctx.fill();
  if (sel && hoverUnit && hoverUnit.side === 'enemy' && G.phase === 'player' && !sel.acted && G.mode !== 'skill') {
    const reach = sel.moved ? null : reachable(sel);
    const from = reach && reach.has(key(G.hover.x, G.hover.y)) ? null : sel;
    const canNow = canHitFrom(sel, sel.x, sel.y, hoverUnit);
    const f = forecast(sel, hoverUnit);
    ctx.fillStyle = '#ffb35c';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`⚔ COMBAT FORECAST — ${sel.name} → ${hoverUnit.name}`, x + 24, y + 26);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#eef3ff';
    if (canNow) {
      ctx.fillText(`Damage ${f.dmg} · Hit ${f.hit}% · Enemy HP ${hoverUnit.hp} → ${Math.max(0, hoverUnit.hp - f.dmg)}${f.kills ? '  ☠ KILL' : ''}`, x + 24, y + 52);
      ctx.fillStyle = f.counterDmg ? '#ff9aa8' : '#8affa1';
      ctx.fillText(f.counterDmg
        ? `Counter: ${f.counterDmg} damage · ${f.counterHit}% hit`
        : 'No counterattack — safe shot!', x + 24, y + 76);
    } else {
      ctx.fillText('Out of range from here — move into the red', x + 24, y + 52);
      ctx.fillText('tiles first, then click the enemy to strike.', x + 24, y + 76);
    }
    return;
  }
  if (G.mode === 'skill' && sel) {
    ctx.fillStyle = '#ffb35c';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`★ ${CLASSES[sel.cls].skill}: choose a target tile`, x + 24, y + 26);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#eef3ff';
    ctx.fillText('Orange tiles are caught in the skill.', x + 24, y + 52);
    ctx.fillText('Click to unleash · Esc to cancel.', x + 24, y + 76);
    return;
  }
  const t = terrainAt(G.hover.x, G.hover.y);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`Terrain: ${t.name}`, x + 24, y + 26);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#dbe6f7';
  ctx.fillText(t.note, x + 24, y + 52);
  ctx.fillStyle = '#8fa3c0';
  ctx.fillText('Blue = move · Red = attack range · Orange = skill', x + 24, y + 76);
}

function drawButtons(ctx, muted) {
  const sel = byId(G.selectedId);
  for (const b of BUTTONS) {
    let enabled = true;
    let label = b.label;
    if (b.id === 'sound') label = muted ? 'Sound: off' : 'Sound: on';
    if (b.id === 'skill') {
      enabled = G.phase === 'player' && sel && !sel.acted && sel.skillCd === 0 && !G.busy;
      if (sel) label = sel.skillCd > 0 ? `Skill in ${sel.skillCd}` : `★ ${CLASSES[sel.cls].skill} (Q)`;
      if (G.mode === 'skill') label = 'Cancel skill (Esc)';
    }
    if (b.id === 'wait') enabled = G.phase === 'player' && sel && !sel.acted && !G.busy;
    if (b.id === 'undo') enabled = !!G.undo && !G.busy;
    if (b.id === 'end') enabled = G.phase === 'player' && !G.busy && !G.result;
    ctx.fillStyle = !enabled ? '#1a2639' : b.id === 'end' ? '#8a5a1d' : b.id === 'skill' && G.mode === 'skill' ? '#7a3a1d' : '#24395c';
    roundRect(ctx, b.x, b.y, b.w, b.h, 9);
    ctx.fill();
    ctx.strokeStyle = enabled ? '#c9a45c' : '#33455f';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = enabled ? '#ffffff' : '#7186a3';
    ctx.font = `bold ${b.h > 40 ? 16 : 13}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 6);
    ctx.textAlign = 'left';
  }
}

function drawBottomBar(ctx) {
  ctx.fillStyle = '#101a2c';
  ctx.fillRect(0, 696, W, H - 696);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('How to play', 16, 724);
  ctx.fillStyle = '#c4d2e8';
  ctx.font = '14.5px system-ui, sans-serif';
  ctx.fillText('Click a keeper → blue tiles move, red tiles strike. Each keeper moves once and acts once per round.', 16, 748);
  ctx.fillText('Forest +2 DEF · Hill +1 archer range · Bridge and ford are the only crossings · Wolves hunt the houses!', 16, 772);
  ctx.fillStyle = '#8fa3c0';
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillText('Keys: WASD cursor · Enter confirm · Tab next · Q skill · E end turn', PANEL_X + 16, 748);
  ctx.fillText('Tip: check the combat forecast before every strike.', PANEL_X + 16, 772);
}

function drawEffects(ctx, time) {
  for (const p of G.projectiles) {
    const t = G.freezeFx ? 0.55 : Math.min(1, (time - p.born) / 260);
    const x = BOARD_X + (p.x0 + (p.x1 - p.x0) * t) * TILE + TILE / 2;
    const y = BOARD_Y + (p.y0 + (p.y1 - p.y0) * t) * TILE + TILE / 2 - Math.sin(t * Math.PI) * 26;
    if (p.kind === 'ember') {
      const g = ctx.createRadialGradient(x, y, 1, x, y, 18);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#ffb35c'); g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 5); ctx.lineTo(x + 10, y - 4);
      ctx.stroke();
      ctx.fillStyle = '#dfe9f5';
      ctx.beginPath(); ctx.arc(x + 11, y - 4, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const e of G.effects) {
    const age = G.freezeFx ? 340 : time - e.born;
    const t = Math.min(1, age / 620);
    const { cx, cy } = tileCenter(e.x, e.y);
    ctx.save();
    ctx.globalAlpha = 1 - t * 0.75;
    if (e.type === 'explosion' || e.type === 'burst') {
      const r = 16 + t * 52;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, 'rgba(255,255,230,0.95)');
      g.addColorStop(0.35, 'rgba(255,170,70,0.85)');
      g.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + t;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85, 4 - t * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'slash' || e.type === 'arc' || e.type === 'charge') {
      ctx.strokeStyle = e.color || '#ffe9a8';
      ctx.lineWidth = 6 - t * 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 30, -2.4 + t * 2.6, -0.9 + t * 2.6);
      ctx.stroke();
    } else if (e.type === 'heal' || e.type === 'radiance') {
      ctx.strokeStyle = '#8affa1';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 18, 14 + t * 30, 7 + t * 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#c9ffd2';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', cx - 14, cy - 16 - t * 22);
      ctx.fillText('+', cx + 14, cy - 6 - t * 26);
      ctx.textAlign = 'left';
    } else if (e.type === 'howl' || e.type === 'volley') {
      ctx.strokeStyle = e.type === 'howl' ? '#ff5c6e' : '#ffd166';
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, 18 + t * 46 + i * 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  for (const f of G.floats) {
    const age = G.freezeFx ? 260 : time - f.born;
    const t = Math.min(1, age / 1100);
    const { cx, cy } = tileCenter(f.x, f.y);
    ctx.globalAlpha = 1 - t * 0.85;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8,12,20,0.9)';
    const yy = cy - 46 - t * 34;
    ctx.strokeText(f.text, cx, yy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, yy);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

function drawBannerAndEnd(ctx, time) {
  if (G.banner && (G.freezeFx || time < G.bannerUntil) && !G.result) {
    ctx.fillStyle = 'rgba(10,16,28,0.78)';
    roundRect(ctx, BOARD_X + 150, BOARD_Y + 14, COLS * TILE - 300, 46, 12);
    ctx.fill();
    ctx.strokeStyle = '#c9a45c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 23px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(G.banner, BOARD_X + COLS * TILE / 2, BOARD_Y + 45);
    ctx.textAlign = 'left';
  }
  if (!G.result) return;
  ctx.fillStyle = 'rgba(6,10,18,0.72)';
  ctx.fillRect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);
  const cx = BOARD_X + COLS * TILE / 2, cy = BOARD_Y + ROWS * TILE / 2;
  ctx.fillStyle = '#14223a';
  roundRect(ctx, cx - 270, cy - 140, 540, 280, 18);
  ctx.fill();
  ctx.strokeStyle = G.result === 'win' ? '#ffd166' : '#ff5c6e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = G.result === 'win' ? '#ffd166' : '#ff8a96';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(G.result === 'win' ? 'DAWN BREAKS — VICTORY!' : 'THE LANTERNS FALL', cx, cy - 62);
  ctx.fillStyle = '#eef3ff';
  ctx.font = '17px system-ui, sans-serif';
  const words = G.resultReason.split(' ');
  let line = '', ly = cy - 18;
  for (const w of words) {
    if ((line + w).length > 52) { ctx.fillText(line, cx, ly); ly += 24; line = ''; }
    line += `${w} `;
  }
  ctx.fillText(line, cx, ly);
  ctx.fillStyle = '#8a5a1d';
  roundRect(ctx, cx - 110, cy + 52, 220, 52, 11);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Play again', cx, cy + 86);
  ctx.textAlign = 'left';
}

function draw(ctx, time, muted) {
  ctx.save();
  if (G.shake > 0.2 && !G.freezeFx) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(-12, -12, W + 24, H + 24);
  // Stars and moon over the night map.
  ctx.fillStyle = 'rgba(220,235,255,0.8)';
  for (let i = 0; i < 46; i++) {
    ctx.globalAlpha = 0.25 + hash(i, 7, 3) * 0.6;
    ctx.fillRect(hash(i, 1, 2) * W, hash(i, 2, 2) * 60, 2, 2);
  }
  ctx.globalAlpha = 1;
  drawTerrain(ctx, time);
  drawOverlays(ctx, time);
  const sorted = [...G.units].filter((u) => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, time);
  drawEffects(ctx, time);
  drawTopBar(ctx, time);
  drawPanel(ctx);
  drawButtons(ctx, muted);
  drawBottomBar(ctx);
  drawBannerAndEnd(ctx, time);
  ctx.restore();
}
