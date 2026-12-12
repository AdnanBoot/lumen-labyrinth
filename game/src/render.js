// Canvas rendering: the maze, the lantern light, coins/keys/doors, the exit portal,
// the minimap that fills in as you explore, the HUD, and the title/end screens.
import { TOTAL_LEVELS } from './levels.js';

const WALL = '#3a4a6b';
const WALL_TOP = '#5a6f9e';
const FLOOR_A = '#141a2b';
const FLOOR_B = '#10152a';
const FLOOR_SEEN = '#1b2340';
const GOLD = '#f5c542';
const EXIT = '#39d98a';
const PLAYER = '#ffd166';

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cell = 44;
    this.originX = 0;
    this.originY = 0;
  }

  resize(state) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = w;
    this.height = h;
    if (state && state.cells) this.layout(state);
  }

  layout(state) {
    const hudH = 64;
    const availW = this.width - 24;
    const availH = this.height - hudH - 16;
    this.cell = Math.max(18, Math.floor(Math.min(availW / state.cols, availH / state.rows)));
    const mazeW = this.cell * state.cols;
    const mazeH = this.cell * state.rows;
    this.originX = Math.floor((this.width - mazeW) / 2);
    this.originY = hudH + Math.floor((availH - mazeH) / 2);
  }

  cellAt(px, py) {
    const cx = Math.floor((px - this.originX) / this.cell);
    const cy = Math.floor((py - this.originY) / this.cell);
    return { x: cx, y: cy };
  }

  draw(state, now) {
    const ctx = this.ctx;
    const { width: w, height: h } = this;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0a0d16';
    ctx.fillRect(0, 0, w, h);

    if (state.screen === 'title') { this.drawTitle(state, now); return; }
    this.drawHud(state);
    this.drawMaze(state, now);
    this.drawMinimap(state);
    if (state.screen === 'levelDone') this.drawOverlay(state, 'Level Complete!', state.levelSummary, 'Press Enter for the next level');
    if (state.screen === 'gameDone') this.drawOverlay(state, 'The Labyrinth is Lit!', state.levelSummary, 'Press Enter to play again — R restarts');
    if (state.screen === 'paused') this.drawOverlay(state, 'Paused', 'Take a breath. The dark waits.', 'Press Enter to keep going');
  }

  drawHud(state) {
    const ctx = this.ctx;
    ctx.fillStyle = '#11182a';
    ctx.fillRect(0, 0, this.width, 56);
    ctx.fillStyle = '#2a3a5e';
    ctx.fillRect(0, 56, this.width, 2);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8ecf7';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Lumen Labyrinth  ·  Level ${state.levelIndex + 1}/${TOTAL_LEVELS} — ${state.level.name}`, 16, 28);
    ctx.textAlign = 'right';
    ctx.font = '600 18px system-ui, sans-serif';
    const parts = [
      `⏱ ${fmtTime(state.elapsed)}`,
      `Moves ${state.moves}`,
      `Coins ${state.coins}/${state.level.coins}`,
      `Keys ${'🔑'.repeat(state.keys)}${state.keys === 0 ? '—' : ''}`,
    ];
    ctx.fillText(parts.join('   '), this.width - 16, 28);
    // Par-time bar: how close to par you are.
    const frac = Math.min(1, state.elapsed / state.level.par);
    const barW = 180;
    const barX = this.width - 16 - barW;
    ctx.fillStyle = '#22304f';
    ctx.fillRect(barX, 44, barW, 5);
    ctx.fillStyle = frac < 0.7 ? '#39d98a' : frac < 1 ? '#f5c542' : '#e5484d';
    ctx.fillRect(barX, 44, barW * frac, 5);
    ctx.textAlign = 'right';
    ctx.font = '500 11px system-ui, sans-serif';
    ctx.fillStyle = '#8fa0c4';
    ctx.fillText(`par ${fmtTime(state.level.par)}`, barX - 8, 47);
  }

  drawMaze(state, now) {
    const ctx = this.ctx;
    const { cells, cols, rows } = state;
    const cell = this.cell;
    const ox = this.originX;
    const oy = this.originY;
    const px = ox + (state.player.x + 0.5) * cell;
    const py = oy + (state.player.y + 0.5) * cell;

    // Floor.
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = cells[y][x];
        ctx.fillStyle = (x + y) % 2 === 0 ? FLOOR_A : FLOOR_B;
        if (c.visited) ctx.fillStyle = FLOOR_SEEN;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }
    // Exit portal glow on the floor.
    const ex = state.exit;
    const exX = ox + ex.x * cell;
    const exY = oy + ex.y * cell;
    const pulse = 0.6 + 0.4 * Math.sin(now / 350);
    ctx.fillStyle = `rgba(57, 217, 138, ${0.25 * pulse})`;
    ctx.fillRect(exX, exY, cell, cell);
    ctx.strokeStyle = EXIT;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(exX + cell / 2, exY + cell / 2, cell * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = EXIT;
    ctx.font = `${Math.max(12, cell * 0.32)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', exX + cell / 2, exY + cell / 2);

    // Coins, keys, locked doors.
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = cells[y][x];
        const cx = ox + x * cell + cell / 2;
        const cy = oy + y * cell + cell / 2;
        if (c.coin) {
          ctx.fillStyle = GOLD;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#7a5b00';
          ctx.font = `700 ${Math.max(10, cell * 0.2)}px system-ui, sans-serif`;
          ctx.fillText('¢', cx, cy + 1);
        }
        if (c.key) {
          ctx.fillStyle = GOLD;
          ctx.font = `${Math.max(14, cell * 0.42)}px system-ui, sans-serif`;
          ctx.fillText('🔑', cx, cy);
        }
        if (c.door) {
          ctx.fillStyle = '#8a6d1f';
          ctx.fillRect(ox + x * cell + 2, oy + y * cell + 2, cell - 4, cell - 4);
          ctx.fillStyle = '#ffe9a8';
          ctx.font = `${Math.max(12, cell * 0.36)}px system-ui, sans-serif`;
          ctx.fillText('🔒', cx, cy);
        }
      }
    }

    // Walls.
    ctx.strokeStyle = WALL;
    ctx.lineCap = 'square';
    ctx.lineWidth = Math.max(3, cell * 0.09);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = cells[y][x];
        const x0 = ox + x * cell;
        const y0 = oy + y * cell;
        const x1 = x0 + cell;
        const y1 = y0 + cell;
        ctx.beginPath();
        if (c.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
        if (c.walls.s) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
        if (c.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
        if (c.walls.e) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
        ctx.stroke();
      }
    }
    // Wall highlight.
    ctx.strokeStyle = WALL_TOP;
    ctx.lineWidth = 1;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = cells[y][x];
        const x0 = ox + x * cell;
        const y0 = oy + y * cell;
        ctx.beginPath();
        if (c.walls.n) { ctx.moveTo(x0 + 2, y0 + 1.5); ctx.lineTo(x0 + cell - 2, y0 + 1.5); }
        if (c.walls.w) { ctx.moveTo(x0 + 1.5, y0 + 2); ctx.lineTo(x0 + 1.5, y0 + cell - 2); }
        ctx.stroke();
      }
    }

    // Player: a lantern bearer with a soft glow.
    const bob = Math.sin(now / 240) * cell * 0.03;
    ctx.fillStyle = PLAYER;
    ctx.beginPath();
    ctx.arc(px, py + bob, cell * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4d00';
    ctx.beginPath();
    ctx.arc(px - cell * 0.08, py + bob - cell * 0.05, cell * 0.05, 0, Math.PI * 2);
    ctx.arc(px + cell * 0.08, py + bob - cell * 0.05, cell * 0.05, 0, Math.PI * 2);
    ctx.fill();

    // Darkness: everything beyond the lantern fades to black (clipped to the maze area
    // so the HUD and minimap stay fully readable).
    const radius = state.level.torch * cell;
    const dark = ctx.createRadialGradient(px, py, radius * 0.25, px, py, radius);
    dark.addColorStop(0, 'rgba(4, 6, 12, 0)');
    dark.addColorStop(0.75, 'rgba(4, 6, 12, 0.5)');
    dark.addColorStop(1, 'rgba(4, 6, 12, 0.88)');
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, cols * cell, rows * cell);
    ctx.clip();
    ctx.fillStyle = dark;
    ctx.fillRect(ox, oy, cols * cell, rows * cell);
    ctx.restore();
    // A faint warm halo right around the lantern.
    const halo = ctx.createRadialGradient(px, py, 0, px, py, cell * 1.1);
    halo.addColorStop(0, 'rgba(255, 209, 102, 0.22)');
    halo.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(px - cell * 1.2, py - cell * 1.2, cell * 2.4, cell * 2.4);
  }

  drawMinimap(state) {
    const ctx = this.ctx;
    const { cells, cols, rows } = state;
    const mw = 150;
    const mh = Math.max(90, Math.floor((mw * rows) / cols));
    const mx = this.width - mw - 16;
    const my = this.height - mh - 16;
    const cw = mw / cols;
    const ch = mh / rows;
    ctx.fillStyle = 'rgba(10, 13, 22, 0.85)';
    ctx.fillRect(mx - 8, my - 26, mw + 16, mh + 34);
    ctx.strokeStyle = '#2a3a5e';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx - 8, my - 26, mw + 16, mh + 34);
    ctx.fillStyle = '#e8ecf7';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MAP — explored', mx, my - 13);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = cells[y][x];
        if (!c.visited) continue;
        ctx.fillStyle = '#3d5a8a';
        ctx.fillRect(mx + x * cw, my + y * ch, Math.ceil(cw), Math.ceil(ch));
      }
    }
    ctx.fillStyle = EXIT;
    ctx.fillRect(mx + state.exit.x * cw, my + state.exit.y * ch, Math.ceil(cw), Math.ceil(ch));
    ctx.fillStyle = PLAYER;
    ctx.beginPath();
    ctx.arc(mx + (state.player.x + 0.5) * cw, my + (state.player.y + 0.5) * ch, Math.max(3, cw * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  drawTitle(state, now) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const glow = 0.5 + 0.3 * Math.sin(now / 500);
    ctx.fillStyle = '#0a0d16';
    ctx.fillRect(0, 0, w, h);
    // Decorative maze bars.
    ctx.strokeStyle = '#22304f';
    ctx.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      const y = h * 0.12 + i * 26;
      ctx.beginPath();
      ctx.moveTo(w * 0.18, y);
      ctx.lineTo(w * (0.35 + 0.08 * i), y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * (0.65 - 0.08 * i), y);
      ctx.lineTo(w * 0.82, y);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(255, 209, 102, ${glow})`;
    ctx.font = '64px system-ui, sans-serif';
    ctx.fillText('🕯️', cx, h * 0.28);
    ctx.fillStyle = '#f5c542';
    ctx.font = '700 54px system-ui, sans-serif';
    ctx.fillText('LUMEN LABYRINTH', cx, h * 0.42);
    ctx.fillStyle = '#e8ecf7';
    ctx.font = '400 20px system-ui, sans-serif';
    ctx.fillText('A maze game in the dark. Your lantern is all you have.', cx, h * 0.52);
    ctx.fillStyle = '#8fa0c4';
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText('5 levels · coins to gather · locked doors to open · a glowing exit to find', cx, h * 0.58);
    ctx.fillText('Move: WASD / arrow keys — or click a cell to walk there · R restart · M mute', cx, h * 0.63);
    ctx.fillStyle = '#39d98a';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('Press Enter to light your lantern', cx, h * 0.74);
    ctx.fillStyle = '#5a6f9e';
    ctx.font = '400 14px system-ui, sans-serif';
    ctx.fillText('An original game — no borrowed art, music or levels.', cx, h * 0.86);
  }

  drawOverlay(state, title, body, hint) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.fillStyle = 'rgba(4, 6, 12, 0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5c542';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText(title, w / 2, h * 0.4);
    ctx.fillStyle = '#e8ecf7';
    ctx.font = '400 20px system-ui, sans-serif';
    ctx.fillText(body, w / 2, h * 0.5);
    ctx.fillStyle = '#39d98a';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(hint, w / 2, h * 0.6);
  }
}
