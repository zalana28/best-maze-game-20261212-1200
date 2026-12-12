// Canvas rendering: lantern-lit hedge maze on the board, and the explored
// map (which fills in as you walk) on the minimap. No images, all drawn.
import { keyOf } from './maze.js';

export function boardGeom(maze) {
  const tile = Math.floor(Math.min(880 / maze.cols, 640 / maze.rows));
  return { tile, ox: Math.floor((880 - tile * maze.cols) / 2), oy: Math.floor((640 - tile * maze.rows) / 2) };
}
export function tileAt(maze, px, py) {
  const { tile, ox, oy } = boardGeom(maze);
  return { x: Math.floor((px - ox) / tile), y: Math.floor((py - oy) / tile) };
}
function hash(x, y) { let h = (x * 374761393 + y * 668265263) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

export function drawBoard(c, s, now) {
  const { maze } = s, { tile, ox, oy } = boardGeom(maze);
  const px = ox + s.renderPos.x * tile + tile / 2, py = oy + s.renderPos.y * tile + tile / 2;
  const grad = c.createRadialGradient(px, py, 40, 440, 320, 720);
  grad.addColorStop(0, '#1c2748'); grad.addColorStop(1, '#0a0f22');
  c.fillStyle = grad; c.fillRect(0, 0, 880, 640);
  // Floors first, then hedge walls, so corridors read instantly.
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (maze.wall.has(keyOf(x, y))) continue;
    const seen = s.explored.has(keyOf(x, y));
    const d = Math.hypot(x - s.renderPos.x, y - s.renderPos.y);
    const lit = Math.max(0, 1 - d / (s.flareUntil > now ? 8.5 : 4.6));
    c.fillStyle = seen
      ? `rgb(${96 + lit * 104 | 0},${80 + lit * 72 | 0},${54 + lit * 30 | 0})`
      : '#141b33';
    c.fillRect(ox + x * tile, oy + y * tile, tile, tile);
    if (seen && hash(x, y) > 0.72) { // worn flagstone speckle
      c.fillStyle = 'rgba(255,233,176,0.10)';
      c.fillRect(ox + x * tile + tile * hash(y, x), oy + y * tile + tile * 0.6, 3, 3);
    }
  }
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!maze.wall.has(keyOf(x, y))) continue;
    const seen = s.explored.has(keyOf(x, y));
    const d = Math.hypot(x - s.renderPos.x, y - s.renderPos.y);
    const lit = Math.max(0, 1 - d / (s.flareUntil > now ? 8.5 : 4.6));
    const inset = Math.max(1, tile * 0.06);
    // Unexplored hedges are faint silhouettes: the maze is visible, its
    // secrets are not. Explored hedges are deep teal with a lit rim.
    c.fillStyle = seen
      ? `rgb(${26 + lit * 30 | 0},${92 + lit * 58 | 0},${82 + lit * 42 | 0})`
      : 'rgba(44,60,104,0.62)';
    rr(c, ox + x * tile + inset, oy + y * tile + inset, tile - inset * 2, tile - inset * 2, tile * 0.24);
    c.fill();
    if (seen) {
      c.fillStyle = `rgba(168,230,190,${0.10 + lit * 0.22})`;
      rr(c, ox + x * tile + inset, oy + y * tile + inset, tile - inset * 2, tile * 0.34, tile * 0.18);
      c.fill();
      if (hash(x * 3, y * 7) > 0.8) { // ember berries in the hedge
        c.fillStyle = '#e86a2d';
        c.beginPath(); c.arc(ox + x * tile + tile * (0.3 + hash(y, x) * 0.4), oy + y * tile + tile * 0.55, Math.max(1.6, tile * 0.07), 0, 7); c.fill();
      }
    }
  }
  // Chalk crosses the keeper left on dead ends.
  c.strokeStyle = 'rgba(255,243,214,0.85)'; c.lineWidth = Math.max(2, tile * 0.09);
  for (const k of s.chalk) {
    const [cx, cy] = k.split(',').map(Number);
    const x = ox + cx * tile + tile / 2, y = oy + cy * tile + tile / 2, r = tile * 0.22;
    c.beginPath();
    c.moveTo(x - r, y - r); c.lineTo(x + r, y + r);
    c.moveTo(x + r, y - r); c.lineTo(x - r, y + r);
    c.stroke();
  }
  drawGate(c, s, ox, oy, tile, now);
  for (const sh of maze.shards) if (!sh.taken && s.explored.has(keyOf(sh.x, sh.y))) drawShard(c, ox, oy, tile, sh, now);
  for (const k of maze.keys) if (!k.taken && s.explored.has(keyOf(k.x, k.y))) drawKey(c, ox, oy, tile, k, now);
  if (s.hintPath && s.hintUntil > now) drawThread(c, s, ox, oy, tile);
  if (s.hoverPath && s.phase === 'playing') {
    c.fillStyle = 'rgba(255,233,176,0.75)';
    for (const p of s.hoverPath) { c.beginPath(); c.arc(ox + p.x * tile + tile / 2, oy + p.y * tile + tile / 2, Math.max(2, tile * 0.09), 0, 7); c.fill(); }
  }
  for (const m of s.moths) if (s.explored.has(keyOf(Math.round(m.x), Math.round(m.y)))) drawMoth(c, ox, oy, tile, m, now);
  drawKeeper(c, px, py, tile, now, s);
  // Lantern glow + vignette: the dark presses in beyond the light.
  const glow = c.createRadialGradient(px, py, tile * 0.4, px, py, tile * (s.flareUntil > now ? 8.5 : 4.8));
  glow.addColorStop(0, 'rgba(255,196,86,0.20)'); glow.addColorStop(0.7, 'rgba(255,160,60,0.05)'); glow.addColorStop(1, 'rgba(4,6,16,0.42)');
  c.fillStyle = glow; c.fillRect(0, 0, 880, 640);
  for (const p of s.particles) {
    c.globalAlpha = Math.max(0, p.life);
    c.fillStyle = p.color;
    c.beginPath(); c.arc(ox + p.x * tile + tile / 2, oy + p.y * tile + tile / 2, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // Level banner ribbon across the top of the board.
  c.fillStyle = 'rgba(10,14,30,0.78)'; rr(c, 14, 12, 618, 40, 10); c.fill();
  c.strokeStyle = 'rgba(201,164,92,0.7)'; c.stroke();
  c.fillStyle = '#ffe9b0'; c.font = 'bold 19px Georgia,serif'; c.textAlign = 'left';
  c.fillText(`Level ${s.level + 1} · ${maze.cfg.name}`, 28, 38);
  c.fillStyle = '#cfc3a5'; c.font = '15px Georgia,serif'; c.textAlign = 'right';
  c.fillText(s.keysHeld >= maze.keys.length ? 'The golden gate is open →' : `Find ${maze.keys.length - s.keysHeld} brass key${maze.keys.length - s.keysHeld > 1 ? 's' : ''}, then the gate →`, 618, 38);
  c.textAlign = 'left';
}

function drawGate(c, s, ox, oy, tile, now) {
  const { exit } = s.maze;
  const x = ox + exit.x * tile, y = oy + exit.y * tile;
  const open = s.keysHeld >= s.maze.keys.length;
  const pulse = 0.6 + 0.4 * Math.sin(now / 320);
  c.save();
  c.shadowColor = open ? '#ffd873' : '#8a6a35'; c.shadowBlur = open ? 26 * pulse : 10;
  c.fillStyle = open ? '#f4c95d' : '#7a5c28';
  rr(c, x + 1, y - tile * 0.32, tile - 2, tile * 1.32, tile * 0.42); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = open ? '#fff3d6' : '#2a2118';
  rr(c, x + tile * 0.18, y - tile * 0.14, tile * 0.64, tile * 1.14, tile * 0.3); c.fill();
  if (!open) { // bars + padlock until every key is held
    c.strokeStyle = '#c9a45c'; c.lineWidth = Math.max(2, tile * 0.08);
    for (const f of [0.34, 0.5, 0.66]) { c.beginPath(); c.moveTo(x + tile * f, y - tile * 0.1); c.lineTo(x + tile * f, y + tile); c.stroke(); }
    c.fillStyle = '#f4c95d'; rr(c, x + tile * 0.36, y + tile * 0.34, tile * 0.28, tile * 0.3, 3); c.fill();
  }
  c.fillStyle = '#ffe9b0'; c.font = `bold ${Math.max(11, tile * 0.42)}px Georgia,serif`; c.textAlign = 'center';
  c.fillText(open ? 'EXIT →' : 'GATE', x + tile / 2, y - tile * 0.48);
  c.restore();
}
function drawShard(c, ox, oy, tile, sh, now) {
  const cx = ox + sh.x * tile + tile / 2, cy = oy + sh.y * tile + tile / 2 + Math.sin(now / 300 + sh.x) * 2;
  const r = tile * 0.24;
  c.save(); c.shadowColor = '#ff9a3d'; c.shadowBlur = 14;
  c.fillStyle = '#ffb347';
  c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r * 0.7, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r * 0.7, cy); c.closePath(); c.fill();
  c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(cx, cy, r * 0.32, 0, 7); c.fill();
  c.restore();
}
function drawKey(c, ox, oy, tile, k, now) {
  const cx = ox + k.x * tile + tile / 2, cy = oy + k.y * tile + tile / 2 + Math.sin(now / 260) * 2;
  c.save(); c.shadowColor = '#7ee0c3'; c.shadowBlur = 16;
  c.strokeStyle = '#ffd873'; c.lineWidth = Math.max(2.5, tile * 0.11);
  c.beginPath(); c.arc(cx - tile * 0.14, cy, tile * 0.17, 0, 7); c.stroke();
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + tile * 0.34, cy);
  c.moveTo(cx + tile * 0.24, cy); c.lineTo(cx + tile * 0.24, cy + tile * 0.18);
  c.moveTo(cx + tile * 0.34, cy); c.lineTo(cx + tile * 0.34, cy + tile * 0.24); c.stroke();
  c.fillStyle = '#7ee0c3'; c.font = `bold ${Math.max(10, tile * 0.36)}px Georgia,serif`; c.textAlign = 'center';
  c.fillText('KEY', cx, cy - tile * 0.42);
  c.restore();
}
function drawThread(c, s, ox, oy, tile) {
  c.save();
  c.strokeStyle = '#ff6b6b'; c.lineWidth = 3; c.setLineDash([7, 6]);
  c.beginPath();
  c.moveTo(ox + s.renderPos.x * tile + tile / 2, oy + s.renderPos.y * tile + tile / 2);
  for (const p of s.hintPath) c.lineTo(ox + p.x * tile + tile / 2, oy + p.y * tile + tile / 2);
  c.stroke(); c.restore();
}
function drawMoth(c, ox, oy, tile, m, now) {
  const cx = ox + m.x * tile + tile / 2, cy = oy + m.y * tile + tile / 2 + Math.sin(now / 180 + m.phase) * 2;
  const flap = Math.sin(now / 55 + m.phase) * tile * 0.16;
  c.save(); c.shadowColor = '#b388ff'; c.shadowBlur = 12;
  c.fillStyle = 'rgba(179,136,255,0.85)';
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(cx + side * tile * 0.24, cy - flap * 0.4, tile * 0.26, tile * 0.15, side * -0.6, 0, 7);
    c.fill();
  }
  c.fillStyle = '#2c1e4a';
  c.beginPath(); c.ellipse(cx, cy, tile * 0.13, tile * 0.24, 0, 0, 7); c.fill();
  c.fillStyle = '#ff8fa3';
  c.beginPath(); c.arc(cx - tile * 0.06, cy - tile * 0.1, 2, 0, 7); c.arc(cx + tile * 0.06, cy - tile * 0.1, 2, 0, 7); c.fill();
  c.restore();
}
function drawKeeper(c, px, py, tile, now, s) {
  const bob = s.moving ? Math.abs(Math.sin(now / 90)) * tile * 0.06 : Math.sin(now / 600) * 1.2;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.ellipse(px, py + tile * 0.34, tile * 0.3, tile * 0.12, 0, 0, 7); c.fill();
  // Cloak
  c.fillStyle = '#b8432f';
  c.beginPath();
  c.moveTo(px, py - tile * 0.42 - bob);
  c.quadraticCurveTo(px + tile * 0.36, py - tile * 0.05 - bob, px + tile * 0.3, py + tile * 0.36);
  c.quadraticCurveTo(px, py + tile * 0.46, px - tile * 0.3, py + tile * 0.36);
  c.quadraticCurveTo(px - tile * 0.36, py - tile * 0.05 - bob, px, py - tile * 0.42 - bob);
  c.fill();
  // Hood + face
  c.fillStyle = '#8f3122'; c.beginPath(); c.arc(px, py - tile * 0.3 - bob, tile * 0.24, 0, 7); c.fill();
  c.fillStyle = '#f2c894'; c.beginPath(); c.arc(px, py - tile * 0.27 - bob, tile * 0.16, 0, 7); c.fill();
  c.fillStyle = '#2a1a05';
  c.beginPath(); c.arc(px - tile * 0.06, py - tile * 0.28 - bob, 1.8, 0, 7); c.arc(px + tile * 0.06, py - tile * 0.28 - bob, 1.8, 0, 7); c.fill();
  // Lantern in hand, swinging
  const lx = px + tile * 0.42 + Math.sin(now / 240) * 2, ly = py + tile * 0.08 - bob;
  c.strokeStyle = '#f2c894'; c.lineWidth = Math.max(2, tile * 0.09);
  c.beginPath(); c.moveTo(px + tile * 0.18, py - tile * 0.02 - bob); c.lineTo(lx, ly - tile * 0.14); c.stroke();
  c.shadowColor = '#ffc456'; c.shadowBlur = 22;
  c.fillStyle = '#3a2c14'; rr(c, lx - tile * 0.13, ly - tile * 0.16, tile * 0.26, tile * 0.34, 4); c.fill();
  c.fillStyle = '#ffd873'; rr(c, lx - tile * 0.08, ly - tile * 0.1, tile * 0.16, tile * 0.22, 3); c.fill();
  c.restore();
}

export function drawMinimap(c, s) {
  const { maze } = s;
  const tile = Math.min(330 / maze.cols, 238 / maze.rows);
  const ox = (330 - tile * maze.cols) / 2, oy = (238 - tile * maze.rows) / 2;
  c.fillStyle = '#0d1226'; c.fillRect(0, 0, 330, 238);
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!s.explored.has(keyOf(x, y))) continue; // blank until walked: the map fills
    c.fillStyle = maze.wall.has(keyOf(x, y)) ? '#1f4a44' : '#d9c08a';
    c.fillRect(ox + x * tile, oy + y * tile, Math.ceil(tile), Math.ceil(tile));
  }
  const dot = (x, y, color, r) => {
    c.fillStyle = color; c.beginPath();
    c.arc(ox + x * tile + tile / 2, oy + y * tile + tile / 2, r, 0, 7); c.fill();
  };
  // The gate is always marked (a way out worth finding); keys/moths only once seen.
  dot(maze.exit.x, maze.exit.y, '#f4c95d', Math.max(4, tile * 0.55));
  c.strokeStyle = '#ffe9b0'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(ox + maze.exit.x * tile + tile / 2, oy + maze.exit.y * tile + tile / 2, Math.max(6, tile * 0.8), 0, 7); c.stroke();
  for (const k of maze.keys) if (!k.taken && s.explored.has(keyOf(k.x, k.y))) dot(k.x, k.y, '#2fae8f', Math.max(3.5, tile * 0.45));
  for (const sh of maze.shards) if (!sh.taken && s.explored.has(keyOf(sh.x, sh.y))) dot(sh.x, sh.y, '#e86a2d', 2.2);
  for (const m of s.moths) if (s.explored.has(keyOf(Math.round(m.x), Math.round(m.y)))) dot(m.x, m.y, '#b388ff', 3.5);
  for (const k of s.chalk) { const [cx, cy] = k.split(',').map(Number); dot(cx, cy, '#ffffff', 2); }
  dot(s.renderPos.x, s.renderPos.y, '#ffffff', Math.max(4, tile * 0.5));
  c.strokeStyle = '#b8432f'; c.lineWidth = 2;
  c.beginPath(); c.arc(ox + s.renderPos.x * tile + tile / 2, oy + s.renderPos.y * tile + tile / 2, Math.max(5.5, tile * 0.7), 0, 7); c.stroke();
}
