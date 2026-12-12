// Emberwick screenshot + playtest driver (dev helper, not part of the game).
// Serves game/ locally, drives headless Playwright Chromium at 1280x720,
// captures the four staged shots as JPEGs, then playtests the real flow:
// start, keyboard walk, click-to-walk, flare, thread, chalk, pause.
// Usage: node shots.mjs   (non-zero exit on any console/network failure)
import { spawn } from 'node:child_process';
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/.dev-browser/node_modules/playwright');
const here = fileURLToPath(new URL('.', import.meta.url));
const port = 8917;
const base = `http://127.0.0.1:${port}`;

const SHOTS = [
  { name: '1-run.jpg', shot: 'run' }, // cover: maze, key, thread, filling map, timer+moves
  { name: '2-title.jpg', shot: 'title' },
  { name: '3-gate.jpg', shot: 'gate' },
  { name: '4-win.jpg', shot: 'win' },
];

const server = spawn('node', ['-e', `
  const { createServer } = require('node:http');
  const { readFileSync, existsSync } = require('node:fs');
  const { join, extname } = require('node:path');
  const root = ${JSON.stringify(join(here, 'game'))};
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  createServer((req, res) => {
    const rel = req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0].slice(1);
    const file = join(root, rel);
    if (!existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[extname(file)] || 'text/plain' });
    res.end(readFileSync(file));
  }).listen(${port}, '127.0.0.1');
`], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));

const errors = [], failed = [];
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('requestfailed', r => failed.push(r.url()));
  for (const { name, shot } of SHOTS) {
    await page.goto(`${base}/?shot=${shot}`, { waitUntil: 'load' });
    await page.waitForTimeout(650);
    const info = await page.evaluate(() => {
      const s = window.__emberwick;
      return { phase: s.phase, level: s.level + 1, moves: s.moves, keys: s.keysHeld + '/' + s.maze.keys.length,
        explored: s.explored.size, time: s.levelTime.toFixed(1), score: s.score };
    });
    await page.screenshot({ path: join(here, 'screenshots', name), type: 'jpeg', quality: 82 });
    console.log(name, statSync(join(here, 'screenshots', name)).size, 'bytes', JSON.stringify(info));
  }
  // Real-flow playtest, no staging.
  await page.goto(`${base}/`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.click('#playBtn');
  await page.waitForTimeout(250);
  const before = await page.evaluate(() => ({ ...window.__emberwick.player, moves: window.__emberwick.moves }));
  // Walk right/down alternately until a move lands (hedges may block one axis).
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowRight']) {
    await page.keyboard.down(key); await page.waitForTimeout(420); await page.keyboard.up(key);
  }
  await page.keyboard.press('f'); // flare
  await page.keyboard.press('h'); // thread
  await page.keyboard.press('c'); // chalk
  await page.waitForTimeout(300);
  const mid = await page.evaluate(() => {
    const s = window.__emberwick;
    return { phase: s.phase, player: s.player, moves: s.moves, flares: s.flares,
      chalk: s.chalk.size, explored: s.explored.size, oil: Math.round(s.oil), log: s.log[0] };
  });
  console.log('playtest before', JSON.stringify(before), 'after', JSON.stringify(mid));
  // Click-to-walk on an explored neighbour tile via board coordinates.
  const click = await page.evaluate(() => {
    const s = window.__emberwick;
    const tile = Math.floor(Math.min(880 / s.maze.cols, 640 / s.maze.rows));
    const ox = Math.floor((880 - tile * s.maze.cols) / 2), oy = Math.floor((640 - tile * s.maze.rows) / 2);
    // find an explored floor a few cells away
    for (const k of s.explored) {
      const [x, y] = k.split(',').map(Number);
      if (!s.maze.wall.has(k) && Math.abs(x - s.player.x) + Math.abs(y - s.player.y) >= 3)
        return { px: 14 + ox + x * tile + tile / 2, py: 14 + oy + y * tile + tile / 2, tile: { x, y } };
    }
    return null;
  });
  if (click) {
    await page.mouse.click(click.px, click.py);
    await page.waitForTimeout(1600);
    const after = await page.evaluate(() => ({ player: window.__emberwick.player, moves: window.__emberwick.moves }));
    console.log('click-walk to', JSON.stringify(click.tile), '->', JSON.stringify(after));
  }
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  console.log('paused phase', await page.evaluate(() => window.__emberwick.phase));
  console.log('console errors', errors.length, JSON.stringify(errors));
  console.log('failed requests', failed.length, JSON.stringify(failed));
  if (errors.length || failed.length) process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
