// Level definitions: each level is a bigger, darker maze with more to find.
// name, maze size, coins, keys/locked doors, torch radius (in cells), par time.
export const LEVELS = [
  {
    name: 'First Light',
    cols: 9, rows: 9, coins: 5, keys: 0, loops: 2, torch: 3.8,
    par: 60, hint: 'Find the glowing green exit. WASD or arrows to move, click a cell to walk there.',
  },
  {
    name: 'Deeper Dark',
    cols: 11, rows: 11, coins: 7, keys: 1, loops: 3, torch: 3.4,
    par: 90, hint: 'A locked door blocks the way — find the golden key first.',
  },
  {
    name: 'Twisting Halls',
    cols: 13, rows: 13, coins: 9, keys: 1, loops: 4, torch: 3.1,
    par: 120, hint: 'The maze twists back on itself. Watch the minimap fill in as you explore.',
  },
  {
    name: 'Lantern Low',
    cols: 15, rows: 15, coins: 11, keys: 2, loops: 5, torch: 2.8,
    par: 150, hint: 'Your lantern barely reaches now. Two keys, two doors — plan your route.',
  },
  {
    name: 'The Heart',
    cols: 17, rows: 17, coins: 13, keys: 2, loops: 6, torch: 2.5,
    par: 180, hint: 'The final maze. Every wrong turn costs time — the exit is far from the start.',
  },
];

export const TOTAL_LEVELS = LEVELS.length;
