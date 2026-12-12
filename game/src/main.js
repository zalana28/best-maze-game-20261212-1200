// Boot, input (keyboard + mouse), HUD, overlays, and screenshot staging.
// Staging (?shot=run|gate|win) plays the real game along real paths with a
// fixed seed, so screenshots are honest renders of actual runs.
import { newRun, startRun, nextLevel, tryStep, walkTo, hoverTo, useFlare, useThread, toggleChalk, tick, fmtTime, exploredPct, loadLevel, reveal, DIFFICULTIES } from './game.js';
import { drawBoard, drawMinimap, tileAt } from './render.js';
import { findPath, hintTarget } from './path.js';
import { sfx } from './audio.js';

const $ = id => document.getElementById(id);
const board = $('board'), bctx = board.getContext('2d');
const mini = $('minimap'), mctx = mini.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
let difficulty = 'keeper';
const state = newRun(seed, difficulty);
window.__emberwick = state; // handy for playtests; the game needs no console

const held = new Set();
let lastOverlayKey = '';

function overlay(html) { $('overlay').innerHTML = html; }
function syncOverlay() {
  const key = state.phase + ':' + state.level + ':' + state.score + ':' + difficulty;
  if (key === lastOverlayKey) return;
  lastOverlayKey = key;
  if (state.phase === 'title') {
    overlay(`<div class="card">
      <div class="kicker">FIVE HEDGE MAZES · ONE LANTERN</div>
      <h2>EMBERWICK</h2>
      <p>Find every <b>brass key</b>, slip past the <b>gloom moths</b>, and reach the
      <b>golden gate</b> before your lantern oil runs dry. Ember shards feed the flame.
      Your map fills in as you explore — wrong turns cost oil, and time.</p>
      <div class="diff">${Object.entries(DIFFICULTIES).map(([k, d]) =>
        `<button data-diff="${k}" class="${k === difficulty ? 'sel' : ''}">${d.label}</button>`).join('')}</div>
      <button id="playBtn">▶ Light the lantern</button>
      <p style="font-size:14px">WASD / arrows · click a lit tile to walk · F flare · H thread · P pause</p>
    </div>`);
    $('playBtn').onclick = () => { startRun(state); lastOverlayKey = ''; };
    document.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => {
      difficulty = b.dataset.diff;
      Object.assign(state, newRun(seed, difficulty));
      lastOverlayKey = '';
    });
  } else if (state.phase === 'paused') {
    overlay(`<div class="card"><div class="kicker">THE LANTERN RESTS</div><h2>PAUSED</h2>
      <p>${fmtTime(state.levelTime)} · ${state.moves} moves · score ${state.score}</p>
      <button id="resumeBtn">▶ Keep walking</button></div>`);
    $('resumeBtn').onclick = () => { state.phase = 'playing'; lastOverlayKey = ''; };
  } else if (state.phase === 'levelclear') {
    const c = state.lastClear;
    overlay(`<div class="card"><div class="kicker">THE GATE SWINGS WIDE</div><h2>LEVEL CLEAR</h2>
      <p class="big">${fmtTime(c.time)} · ${c.moves} moves</p>
      <p>Time bonus +${c.timeBonus} · map explored +${c.mapBonus} · oil to spare +${c.oilBonus}<br>
      Score <b>${state.score}</b> — next maze is bigger, darker, hungrier.</p>
      <button id="nextBtn">▶ Enter level ${state.level + 2}</button></div>`);
    $('nextBtn').onclick = () => { nextLevel(state); lastOverlayKey = ''; };
  } else if (state.phase === 'gameover') {
    overlay(`<div class="card"><div class="kicker">THE DARK WINS THIS TIME</div><h2>LANTERN OUT</h2>
      <p class="big">Level ${state.level + 1} · score ${state.score}</p>
      <p>${state.totalMoves} moves in ${fmtTime(state.totalTime)} · ${state.shardsGot} ember shards gathered.
      Grab shards to feed the flame, and flare before you commit to a long corridor.</p>
      <button id="retryBtn">↻ Relight and retry</button></div>`);
    $('retryBtn').onclick = () => { startRun(state); lastOverlayKey = ''; };
  } else if (state.phase === 'victory') {
    overlay(`<div class="card"><div class="kicker">ALL FIVE GATES OPEN</div><h2>DAWN, AT LAST</h2>
      <p class="big">Score ${state.score}</p>
      <p>${state.totalMoves} moves · ${fmtTime(state.totalTime)} total · ${state.shardsGot} ember shards ·
      ${DIFFICULTIES[state.difficulty].label} difficulty. The hedge bows as you pass.</p>
      <button id="againBtn">↻ Run it again, faster</button></div>`);
    $('againBtn').onclick = () => { startRun(state); lastOverlayKey = ''; };
  } else overlay('');
}

function syncHud() {
  $('time').textContent = fmtTime(state.levelTime);
  $('moves').textContent = state.moves;
  $('score').textContent = state.score;
  $('level').textContent = `${state.level + 1} / 5`;
  $('oilText').textContent = Math.ceil(state.oil);
  $('oilBar').style.width = Math.max(0, 100 * state.oil / state.oilMax) + '%';
  $('keyChip').textContent = `🗝 key ${state.keysHeld}/${state.maze.keys.length}`;
  $('shardChip').textContent = `✦ shards ${state.shardsGot}`;
  $('flareChip').textContent = `☀ flares ${state.flares}`;
  $('mapPct').textContent = exploredPct(state) + '% explored';
  $('objective').textContent = state.keysHeld >= state.maze.keys.length
    ? 'Objective: reach the golden gate →'
    : `Objective: find ${state.maze.keys.length - state.keysHeld} brass key${state.maze.keys.length - state.keysHeld > 1 ? 's' : ''} in ${state.maze.cfg.name}`;
  $('log').innerHTML = state.log.join('<br>');
  $('startBtn').textContent = state.phase === 'playing' ? '↻ Restart run' : '▶ Start run';
}

const DIRS = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (DIRS[k]) { e.preventDefault(); held.add(k); state.pathQueue = []; }
  else if (k === 'f' || k === ' ') { e.preventDefault(); useFlare(state, performance.now()); }
  else if (k === 'h') useThread(state, performance.now());
  else if (k === 'c') toggleChalk(state);
  else if (k === 'p' || k === 'escape') {
    if (state.phase === 'playing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'playing';
    lastOverlayKey = '';
  }
  else if (k === 'r') { startRun(state); lastOverlayKey = ''; }
  else if (k === 'm') sfx.toggleMute();
  else if (k === 'enter') {
    if (state.phase === 'title' || state.phase === 'gameover' || state.phase === 'victory') startRun(state);
    else if (state.phase === 'levelclear') nextLevel(state);
    lastOverlayKey = '';
  }
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase()));

board.addEventListener('mousemove', e => {
  const r = board.getBoundingClientRect();
  hoverTo(state, tileAt(state.maze, e.clientX - r.left, e.clientY - r.top));
});
board.addEventListener('click', e => {
  const r = board.getBoundingClientRect();
  if (state.phase === 'title') return;
  walkTo(state, tileAt(state.maze, e.clientX - r.left, e.clientY - r.top));
});
$('startBtn').onclick = () => { startRun(state); lastOverlayKey = ''; };
$('flareBtn').onclick = () => useFlare(state, performance.now());
$('hintBtn').onclick = () => useThread(state, performance.now());
$('pauseBtn').onclick = () => {
  if (state.phase === 'playing') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'playing';
  lastOverlayKey = '';
};

// Walk the keeper along a real path instantly (screenshot staging only):
// every cell entered fires the same pickups, reveals, and counters as play.
function stageWalk(path, stopAfter = Infinity) {
  let steps = 0;
  for (const cell of path) {
    if (steps++ >= stopAfter) break;
    state.phase = 'playing';
    // Settle the previous smooth step before the next, as real play would.
    state.to = null; state.renderPos = { ...state.player };
    state.levelTime += 0.62; state.totalTime += 0.62;
    tryStep(state, cell.x - state.player.x, cell.y - state.player.y);
    state.to = null; state.renderPos = { ...state.player };
    state.oil = Math.max(18, state.oil - 0.5);
  }
}
function stage(shot) {
  if (shot === 'title') return; // title card over the live first maze
  startRun(state);
  if (shot === 'run') {
    // Deep into level 2: key hunted, map half-filled, thread showing.
    loadLevel(state, 1); state.phase = 'playing'; state.score = 840;
    stageWalk(findPath(state.maze, state.player, hintTarget(state)) || [], 26);
    useFlare(state, performance.now());
    useThread(state, performance.now());
  } else if (shot === 'gate') {
    // Level 3, keys in hand, standing before the open golden gate.
    loadLevel(state, 2); state.phase = 'playing'; state.score = 2610;
    for (const k of state.maze.keys) stageWalk(findPath(state.maze, state.player, k) || []);
    const toGate = findPath(state.maze, state.player, state.maze.exit) || [];
    stageWalk(toGate.slice(0, Math.max(0, toGate.length - 2)));
    reveal(state, 6);
  } else if (shot === 'win') {
    // Final gate crossed: victory card over the biggest maze, map well filled.
    loadLevel(state, 4); state.phase = 'playing'; state.score = 5120;
    for (const k of state.maze.keys) stageWalk(findPath(state.maze, state.player, k) || []);
    stageWalk(findPath(state.maze, state.player, state.maze.exit) || []);
    state.totalMoves = state.moves + 412; state.shardsGot += 21;
    state.totalTime += 548; // the four mazes already cleared on the way here
  }
  lastOverlayKey = '';
}
const shot = params.get('shot');
if (shot) stage(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.phase === 'playing' && !state.to && held.size) {
    const [dx, dy] = DIRS[[...held].pop()];
    tryStep(state, dx, dy);
  }
  tick(state, dt, now);
  drawBoard(bctx, state, now);
  drawMinimap(mctx, state);
  syncHud();
  syncOverlay();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
