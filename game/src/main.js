// Lumen Labyrinth: game state, level setup, movement, timer, and screenshot modes.
// Play: guide the lantern bearer from the top-left to the glowing exit. Coins add score,
// golden keys open locked doors, the minimap fills in as you explore, and every level is
// a bigger, darker maze than the last.
import { generateMaze, addLoops, findPath, distancesFrom } from './maze.js';
import { mulberry32 } from './random.js';
import { LEVELS, TOTAL_LEVELS } from './levels.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot') || '';
const seedBase = Number(params.get('seed') || '7');

const renderer = new Renderer(canvas);
const sounds = new SoundBank();

const state = {
  screen: 'title', // title | playing | levelDone | gameDone | paused
  levelIndex: 0,
  level: LEVELS[0],
  cells: null,
  cols: 0,
  rows: 0,
  player: { x: 0, y: 0 },
  exit: { x: 0, y: 0 },
  keys: 0,
  coins: 0,
  moves: 0,
  elapsed: 0,
  totalTime: 0,
  totalCoins: 0,
  totalMoves: 0,
  levelSummary: '',
  walkQueue: [],
  lastTick: 0,
  walkTimer: 0,
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function setupLevel(index) {
  const level = LEVELS[index];
  const seed = seedBase * 1000 + index * 97 + 13;
  const rand = mulberry32(seed);
  const cells = generateMaze(level.cols, level.rows, seed);
  addLoops(cells, level.cols, level.rows, level.loops, rand);
  const dist = distancesFrom(cells, level.cols, level.rows, { x: 0, y: 0 });
  // Exit: the farthest cell from the start.
  let exit = { x: level.cols - 1, y: level.rows - 1 };
  let best = -1;
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      if (dist[y][x] > best) { best = dist[y][x]; exit = { x, y }; }
    }
  }
  // Coins on far cells, never on the start or the exit.
  const farCells = [];
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      if ((x === 0 && y === 0) || (x === exit.x && y === exit.y)) continue;
      farCells.push({ x, y, d: dist[y][x] });
    }
  }
  farCells.sort((a, b) => b.d - a.d);
  const coinCells = farCells.slice(0, level.coins);
  for (const c of coinCells) cells[c.y][c.x].coin = true;
  // Keys, then locked doors: a door cell is one step before the exit on the shortest path.
  const path = findPath(cells, level.cols, level.rows, { x: 0, y: 0 }, exit);
  const doorCells = [];
  for (let i = 0; i < level.keys; i++) {
    const doorAt = path[Math.max(1, Math.floor(path.length * (0.55 + i * 0.18)) - 1)];
    if (doorAt && !(doorAt.x === 0 && doorAt.y === 0)) {
      cells[doorAt.y][doorAt.x].door = true;
      doorCells.push(doorAt);
    }
  }
  const keyCells = farCells.filter((c) => !cells[c.y][c.x].coin && !cells[c.y][c.x].door).slice(0, level.keys);
  for (const c of keyCells) cells[c.y][c.x].key = true;

  state.levelIndex = index;
  state.level = level;
  state.cells = cells;
  state.cols = level.cols;
  state.rows = level.rows;
  state.player = { x: 0, y: 0 };
  state.exit = exit;
  state.keys = 0;
  state.coins = 0;
  state.moves = 0;
  state.elapsed = 0;
  state.walkQueue = [];
  cells[0][0].visited = true;
  renderer.layout(state);
  setStatus(`Level ${index + 1}: ${level.name}. ${level.hint}`);
}

function tryStep(dx, dy) {
  if (state.screen !== 'playing') return;
  const cell = state.cells[state.player.y][state.player.x];
  const wall = dx === 1 ? 'e' : dx === -1 ? 'w' : dy === 1 ? 's' : 'n';
  if (cell.walls[wall]) return;
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  if (nx < 0 || nx >= state.cols || ny < 0 || ny >= state.rows) return;
  const next = state.cells[ny][nx];
  if (next.door) {
    if (state.keys > 0) {
      state.keys--;
      next.door = false;
      sounds.door();
      setStatus('The locked door swings open.');
    } else {
      sounds.locked();
      setStatus('Locked! Find a golden key first.');
      return;
    }
  }
  state.player.x = nx;
  state.player.y = ny;
  state.moves++;
  next.visited = true;
  sounds.step();
  if (next.coin) {
    next.coin = false;
    state.coins++;
    state.totalCoins++;
    sounds.coin();
    setStatus(`Coin! ${state.coins} of ${state.level.coins} on this level.`);
  }
  if (next.key) {
    next.key = false;
    state.keys++;
    sounds.key();
    setStatus('Golden key found — a locked door can open now.');
  }
  if (nx === state.exit.x && ny === state.exit.y) finishLevel();
}

function finishLevel() {
  sounds.win();
  state.totalTime += state.elapsed;
  state.totalMoves += state.moves;
  const underPar = state.elapsed <= state.level.par;
  state.levelSummary = `Level ${state.levelIndex + 1} “${state.level.name}” in ${fmt(state.elapsed)} · ${state.moves} moves · ${state.coins}/${state.level.coins} coins${underPar ? ' · under par!' : ` · par was ${fmt(state.level.par)}`}`;
  if (state.levelIndex + 1 >= TOTAL_LEVELS) {
    state.screen = 'gameDone';
    state.levelSummary = `All ${TOTAL_LEVELS} levels lit in ${fmt(state.totalTime)} · ${state.totalMoves} moves · ${state.totalCoins} coins found.`;
    setStatus('You lit the whole labyrinth. Game complete!');
  } else {
    state.screen = 'levelDone';
    setStatus(`Level ${state.levelIndex + 1} complete!`);
  }
}

function fmt(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startGame() {
  if (state.screen === 'title' || state.screen === 'gameDone') {
    state.totalTime = 0;
    state.totalCoins = 0;
    state.totalMoves = 0;
    setupLevel(0);
    state.screen = 'playing';
  } else if (state.screen === 'levelDone') {
    setupLevel(state.levelIndex + 1);
    state.screen = 'playing';
  } else if (state.screen === 'paused') {
    state.screen = 'playing';
  }
}

function onAction(action) {
  if (action === 'start') startGame();
  else if (action === 'restart') { setupLevel(state.levelIndex); state.screen = 'playing'; }
  else if (action === 'mute') { sounds.muted = !sounds.muted; }
}

function onClickCell(px, py) {
  if (state.screen !== 'playing') { startGame(); return; }
  const cell = renderer.cellAt(px, py);
  if (cell.x < 0 || cell.x >= state.cols || cell.y < 0 || cell.y >= state.rows) return;
  const path = findPath(state.cells, state.cols, state.rows, state.player, cell);
  if (path.length > 1) state.walkQueue = path.slice(1);
}

new Input(canvas, tryStep, onAction, onClickCell);

window.addEventListener('resize', () => renderer.resize(state));

// ---- Screenshot modes (deterministic, for the maker's own screenshots) ----
// ?shot=start  -> the title screen
// ?shot=play   -> mid-level: the player has walked a while, the minimap is filling in
// ?shot=end    -> the level-complete overlay after reaching the exit
// ?shot=map    -> deep in level 3, most of the minimap explored
function applyShot() {
  if (shot === 'start') { state.screen = 'title'; return; }
  if (shot === 'play') {
    setupLevel(0);
    state.screen = 'playing';
    const path = findPath(state.cells, state.cols, state.rows, { x: 0, y: 0 }, state.exit);
    for (let i = 1; i < Math.min(path.length - 4, 14); i++) {
      const c = path[i];
      state.player = { x: c.x, y: c.y };
      state.cells[c.y][c.x].visited = true;
      state.moves++;
      if (state.cells[c.y][c.x].coin) { state.cells[c.y][c.x].coin = false; state.coins++; }
    }
    state.elapsed = 42;
    return;
  }
  if (shot === 'end') {
    setupLevel(0);
    state.screen = 'playing';
    const path = findPath(state.cells, state.cols, state.rows, { x: 0, y: 0 }, state.exit);
    for (let i = 1; i < path.length; i++) {
      const c = path[i];
      state.player = { x: c.x, y: c.y };
      state.cells[c.y][c.x].visited = true;
      state.moves++;
      if (state.cells[c.y][c.x].coin) { state.cells[c.y][c.x].coin = false; state.coins++; }
    }
    state.elapsed = 57;
    finishLevel();
    return;
  }
  if (shot === 'map') {
    setupLevel(2);
    state.screen = 'playing';
    const path = findPath(state.cells, state.cols, state.rows, { x: 0, y: 0 }, state.exit);
    for (let i = 1; i < Math.min(path.length - 6, 26); i++) {
      const c = path[i];
      state.player = { x: c.x, y: c.y };
      state.cells[c.y][c.x].visited = true;
      state.moves++;
      if (state.cells[c.y][c.x].coin) { state.cells[c.y][c.x].coin = false; state.coins++; }
      if (state.cells[c.y][c.x].key) { state.cells[c.y][c.x].key = false; state.keys++; }
    }
    state.elapsed = 96;
    return;
  }
  setupLevel(0);
}

setupLevel(0);
applyShot();
renderer.resize(state);

function loop(now) {
  const dt = state.lastTick ? (now - state.lastTick) / 1000 : 0;
  state.lastTick = now;
  if (state.screen === 'playing') {
    state.elapsed += dt;
    if (state.walkQueue.length > 0) {
      state.walkTimer += dt;
      if (state.walkTimer > 0.14) {
        state.walkTimer = 0;
        const next = state.walkQueue.shift();
        tryStep(next.x - state.player.x, next.y - state.player.y);
      }
    }
  }
  renderer.draw(state, now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
