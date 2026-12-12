// Keyboard + mouse input: arrows/WASD step, click a cell to walk there (BFS path),
// R restarts the level, M toggles sound, Enter starts / advances.
export class Input {
  constructor(canvas, onMove, onAction, onClickCell) {
    this.onMove = onMove;
    this.onAction = onAction;
    this.onClickCell = onClickCell;
    this.keys = new Set();
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      const dirMap = {
        arrowup: { dx: 0, dy: -1 }, w: { dx: 0, dy: -1 },
        arrowdown: { dx: 0, dy: 1 }, s: { dx: 0, dy: 1 },
        arrowleft: { dx: -1, dy: 0 }, a: { dx: -1, dy: 0 },
        arrowright: { dx: 1, dy: 0 }, d: { dx: 1, dy: 0 },
      };
      if (dirMap[k]) this.onMove(dirMap[k].dx, dirMap[k].dy);
      else if (k === 'enter' || k === ' ') this.onAction('start');
      else if (k === 'r') this.onAction('restart');
      else if (k === 'm') this.onAction('mute');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.onClickCell(e.clientX - rect.left, e.clientY - rect.top);
    });
  }
}
