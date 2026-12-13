// Maze generation for the harbor alleys: recursive backtracker over odd cells,
// then a handful of walls knocked through so wrong turns loop instead of dead-ending
// every time. Doors, keys, oil and the beacon are placed by BFS distance from the
// start so the route always asks for a detour: key first, copper door, then beacon.

import { mulberry32 } from './config.js';

export const CELL = { WALL: 0, FLOOR: 1, DOOR: 2 };

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function generateMaze(district, seed) {
  const rng = mulberry32(seed + district.seedSalt);
  const { cols, rows } = district;
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(CELL.WALL));

  // Carve passages between odd-coordinate rooms.
  const stack = [[1, 1]];
  grid[1][1] = CELL.FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx * 2, ny = cy + dy * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === CELL.WALL) {
        options.push([nx, ny, cx + dx, cy + dy]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[Math.floor(rng() * options.length)];
    grid[wy][wx] = CELL.FLOOR;
    grid[ny][nx] = CELL.FLOOR;
    stack.push([nx, ny]);
  }

  // Knock through extra walls: loops make route choice (and patrol dodging) real.
  const loops = Math.floor(cols * rows / 26);
  for (let i = 0; i < loops; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (grid[y][x] === CELL.WALL &&
        ((grid[y][x - 1] !== CELL.WALL && grid[y][x + 1] !== CELL.WALL) ||
         (grid[y - 1][x] !== CELL.WALL && grid[y + 1][x] !== CELL.WALL))) {
      grid[y][x] = CELL.FLOOR;
    }
  }

  const start = { x: 1, y: rows - 2 };
  const exit = { x: cols - 2, y: 1 };
  grid[start.y][start.x] = CELL.FLOOR;
  grid[exit.y][exit.x] = CELL.FLOOR;

  const dist = bfsDistances(grid, start, () => true);
  const floorsByDistance = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] === CELL.FLOOR && dist[y][x] > 4) floorsByDistance.push({ x, y, d: dist[y][x] });
    }
  }
  floorsByDistance.sort((a, b) => a.d - b.d);
  const pickAt = (fraction, taken) => {
    const from = Math.floor(floorsByDistance.length * fraction);
    for (let i = from; i < floorsByDistance.length; i++) {
      const c = floorsByDistance[i];
      if (!taken.has(`${c.x},${c.y}`)) { taken.add(`${c.x},${c.y}`); return { x: c.x, y: c.y }; }
    }
    return { x: start.x + 2, y: start.y };
  };

  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  // Beacon sits deep in the maze, off the direct line to the exit.
  const beacon = pickAt(0.72, taken);
  // Copper doors guard shortcuts; their keys wait in nearer dead ends.
  const doors = [];
  const keys = [];
  for (let i = 0; i < district.doors; i++) {
    const doorCell = pickAt(0.45 + i * 0.18, taken);
    grid[doorCell.y][doorCell.x] = CELL.DOOR;
    doors.push({ ...doorCell, open: false });
    keys.push({ ...pickAt(0.18 + i * 0.12, taken), taken: false });
  }
  const oil = [];
  for (let i = 0; i < district.oilFlasks; i++) {
    oil.push({ ...pickAt(0.25 + i * 0.14, taken), taken: false });
  }
  // Low cells flood first: a scattered set of floor cells near the waterline.
  const lowCells = new Set();
  for (const c of floorsByDistance) {
    if (rng() < 0.16 && !taken.has(`${c.x},${c.y}`)) lowCells.add(`${c.x},${c.y}`);
  }

  return { grid, cols, rows, start, exit, beacon, doors, keys, oil, lowCells, rng };
}

export function bfsDistances(grid, from, passable) {
  const rows = grid.length, cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [[from.x, from.y]];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (dist[ny][nx] !== -1 || !passable(nx, ny)) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest path as a list of cells (excluding the start, including the goal),
// or null when the tide / a locked door cuts the route.
export function findRoute(maze, from, to, passable) {
  const { cols, rows } = maze;
  const prev = new Map();
  const seen = new Set([`${from.x},${from.y}`]);
  const queue = [[from.x, from.y]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === to.x && y === to.y) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      const key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen.has(key)) continue;
      if (!passable(nx, ny)) continue;
      seen.add(key);
      prev.set(key, `${x},${y}`);
      queue.push([nx, ny]);
    }
  }
  const goalKey = `${to.x},${to.y}`;
  if (!seen.has(goalKey)) return null;
  const path = [];
  let cur = goalKey;
  while (cur !== `${from.x},${from.y}`) {
    const [x, y] = cur.split(',').map(Number);
    path.push({ x, y });
    cur = prev.get(cur);
  }
  return path.reverse();
}
