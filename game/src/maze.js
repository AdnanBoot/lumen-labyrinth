// Maze generation (recursive backtracker) and grid helpers.
// A cell: { x, y, walls: { n, e, s, w }, visited, coin, key, door, exit }
import { mulberry32, shuffle } from './random.js';

export function generateMaze(cols, rows, seed) {
  const rand = mulberry32(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      row.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
    cells.push(row);
  }
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  const dirs = [
    { dx: 0, dy: -1, wall: 'n', opposite: 's' },
    { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
    { dx: 0, dy: 1, wall: 's', opposite: 'n' },
    { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
  ];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = shuffle(dirs.slice(), rand).filter((d) => {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      return nx >= 0 && nx < cols && ny >= 0 && ny < rows && !cells[ny][nx].visited;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const d = options[0];
    const next = cells[current.y + d.dy][current.x + d.dx];
    current.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  for (const row of cells) for (const c of row) c.visited = false;
  return cells;
}

// Extra loops: knock down a few interior walls so wrong turns are not always dead ends.
export function addLoops(cells, cols, rows, count, rand) {
  let added = 0;
  let guard = 0;
  while (added < count && guard < count * 40) {
    guard++;
    const x = 1 + Math.floor(rand() * (cols - 2));
    const y = 1 + Math.floor(rand() * (rows - 2));
    const c = cells[y][x];
    const opts = [];
    if (c.walls.e && x + 1 < cols) opts.push(['e', 'w', cells[y][x + 1]]);
    if (c.walls.s && y + 1 < rows) opts.push(['s', 'n', cells[y + 1][x]]);
    if (opts.length === 0) continue;
    const [w, o, n] = opts[Math.floor(rand() * opts.length)];
    c.walls[w] = false;
    n.walls[o] = false;
    added++;
  }
}

// Breadth-first shortest path between two cells; returns a list of cells.
export function findPath(cells, cols, rows, from, to) {
  const key = (x, y) => y * cols + x;
  const prev = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const queue = [from];
  while (queue.length > 0) {
    const c = queue.shift();
    if (c.x === to.x && c.y === to.y) break;
    const cell = cells[c.y][c.x];
    const moves = [];
    if (!cell.walls.n) moves.push({ x: c.x, y: c.y - 1 });
    if (!cell.walls.e) moves.push({ x: c.x + 1, y: c.y });
    if (!cell.walls.s) moves.push({ x: c.x, y: c.y + 1 });
    if (!cell.walls.w) moves.push({ x: c.x - 1, y: c.y });
    for (const m of moves) {
      if (m.x < 0 || m.x >= cols || m.y < 0 || m.y >= rows) continue;
      const k = key(m.x, m.y);
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, c);
      queue.push(m);
    }
  }
  const path = [];
  let cur = to;
  let guard = 0;
  while (cur && guard < cols * rows + 2) {
    guard++;
    path.unshift(cur);
    if (cur.x === from.x && cur.y === from.y) break;
    cur = prev.get(key(cur.x, cur.y));
  }
  return path.length > 0 && path[0].x === from.x && path[0].y === from.y ? path : [];
}

// Distance (in steps) from start to every cell, for placing coins/keys far from the start.
export function distancesFrom(cells, cols, rows, start) {
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  dist[start.y][start.x] = 0;
  const queue = [start];
  while (queue.length > 0) {
    const c = queue.shift();
    const cell = cells[c.y][c.x];
    const moves = [];
    if (!cell.walls.n) moves.push({ x: c.x, y: c.y - 1 });
    if (!cell.walls.e) moves.push({ x: c.x + 1, y: c.y });
    if (!cell.walls.s) moves.push({ x: c.x, y: c.y + 1 });
    if (!cell.walls.w) moves.push({ x: c.x - 1, y: c.y });
    for (const m of moves) {
      if (m.x < 0 || m.x >= cols || m.y < 0 || m.y >= rows) continue;
      if (dist[m.y][m.x] !== -1) continue;
      dist[m.y][m.x] = dist[c.y][c.x] + 1;
      queue.push(m);
    }
  }
  return dist;
}
