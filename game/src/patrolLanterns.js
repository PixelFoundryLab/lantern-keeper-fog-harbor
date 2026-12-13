// Patrol lanterns: harbor watchmen walking the alleys with a swinging lantern.
// Their light cone is honest — walls block it — so a wrong turn into the beam
// costs you: caught keepers are marched back to the district gate with a time
// penalty. Watch the cone, time the crossing, or take the long way round.

import { CELL, findRoute } from './mazeGenerator.js';
import { TUNING } from './config.js';

export class PatrolLantern {
  constructor(maze, homeCell, rng) {
    this.maze = maze;
    this.x = homeCell.x;
    this.y = homeCell.y;
    this.home = homeCell;
    this.rng = rng;
    this.path = [];
    this.facing = { x: 1, y: 0 };
    this.waitFor = rng() * 2;
    this.swing = rng() * Math.PI * 2;
  }

  cell() {
    return { x: Math.round(this.x), y: Math.round(this.y) };
  }

  update(dt, passable) {
    this.swing += dt * 2.4;
    if (this.waitFor > 0) { this.waitFor -= dt; return; }
    if (!this.path.length) this.pickNextBeat(passable);
    if (!this.path.length) { this.waitFor = 1; return; }
    const target = this.path[0];
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.hypot(dx, dy);
    const step = TUNING.patrolCellsPerSecond * dt;
    if (dist <= step) {
      this.x = target.x; this.y = target.y;
      this.path.shift();
      if (!this.path.length) this.waitFor = 0.6 + this.rng() * 1.4;
    } else {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.facing = { x: dx / dist, y: dy / dist };
    }
  }

  pickNextBeat(passable) {
    // Walk to a random reachable alley a few turns away, then pause and look.
    for (let tries = 0; tries < 12; tries++) {
      const tx = 1 + Math.floor(this.rng() * (this.maze.cols - 2));
      const ty = 1 + Math.floor(this.rng() * (this.maze.rows - 2));
      if (this.maze.grid[ty][tx] === CELL.WALL) continue;
      const route = findRoute(this.maze, this.cell(), { x: tx, y: ty }, passable);
      if (route && route.length >= 4 && route.length <= 16) {
        this.path = route;
        return;
      }
    }
  }

  // Can this patrol see the keeper? Cone + range + line of sight through alleys.
  seesPlayer(player) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.65) return true;
    if (dist > TUNING.patrolConeCells) return false;
    const dot = (dx * this.facing.x + dy * this.facing.y) / Math.max(0.001, dist);
    if (dot < 0.55) return false;
    const steps = Math.ceil(dist * 4);
    for (let i = 1; i < steps; i++) {
      const sx = Math.round(this.x + (dx * i) / steps);
      const sy = Math.round(this.y + (dy * i) / steps);
      if (this.maze.grid[sy] && this.maze.grid[sy][sx] === CELL.WALL) return false;
    }
    return true;
  }
}

export function spawnPatrols(maze, count, rng) {
  const patrols = [];
  const far = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.grid[y][x] === CELL.FLOOR &&
          Math.hypot(x - maze.start.x, y - maze.start.y) > maze.cols * 0.4) {
        far.push({ x, y });
      }
    }
  }
  for (let i = 0; i < count && far.length; i++) {
    const home = far[Math.floor(rng() * far.length)];
    patrols.push(new PatrolLantern(maze, home, rng));
  }
  return patrols;
}
