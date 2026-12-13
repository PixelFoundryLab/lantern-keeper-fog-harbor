// Fog-of-war harbor chart: the minimap starts as dark water and fills in alley
// by alley as the keeper's lantern passes. Explored cells stay charted; the
// beacon and the exit only appear once their corner of the harbor is known.

import { CELL } from './mazeGenerator.js';
import { PALETTE } from './config.js';

export class FogOfWarMap {
  constructor(maze) {
    this.maze = maze;
    this.explored = new Set();
    this.totalFloor = 0;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (maze.grid[y][x] !== CELL.WALL) this.totalFloor++;
      }
    }
  }

  revealAround(cx, cy, radiusCells) {
    const r = Math.ceil(radiusCells);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= this.maze.cols || y >= this.maze.rows) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d <= radiusCells) this.explored.add(`${x},${y}`);
      }
    }
  }

  isExplored(x, y) {
    return this.explored.has(`${x},${y}`);
  }

  chartedPercent() {
    let floor = 0;
    for (const key of this.explored) {
      const [x, y] = key.split(',').map(Number);
      if (this.maze.grid[y][x] !== CELL.WALL) floor++;
    }
    return Math.min(100, Math.round((floor / Math.max(1, this.totalFloor)) * 100));
  }

  // Draws the chart into a panel; returns nothing. Player, beacon and exit are
  // plotted only where the fog has lifted (the keeper always knows his own spot).
  drawChart(ctx, px, py, pw, ph, state) {
    const { maze } = this;
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pw, ph, 10);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('HARBOR CHART', px + 12, py + 22);
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(`${this.chartedPercent()}% charted`, px + pw - 12, py + 22);

    const mapX = px + 12, mapY = py + 32;
    const mapW = pw - 24, mapH = ph - 46;
    const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
    const ox = mapX + (mapW - cell * maze.cols) / 2;
    const oy = mapY + (mapH - cell * maze.rows) / 2;

    // Uncharted water.
    ctx.fillStyle = '#0d1b2a';
    ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);

    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (!this.isExplored(x, y)) continue;
        const kind = maze.grid[y][x];
        if (kind === CELL.WALL) ctx.fillStyle = '#46617d';
        else if (kind === CELL.DOOR) ctx.fillStyle = '#c98a3d';
        else ctx.fillStyle = state.tide.isFlooded(x, y) ? '#2e86ab' : '#274b63';
        ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    const dot = (cx, cy, color, r) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
      ctx.fill();
    };
    if (this.isExplored(maze.beacon.x, maze.beacon.y)) {
      dot(maze.beacon.x, maze.beacon.y, state.beaconLit ? PALETTE.beacon : '#8a6d2f', Math.max(3, cell * 0.42));
    }
    if (this.isExplored(maze.exit.x, maze.exit.y)) {
      dot(maze.exit.x, maze.exit.y, PALETTE.exit, Math.max(3, cell * 0.42));
    }
    for (const key of maze.keys) {
      if (!key.taken && this.isExplored(key.x, key.y)) dot(key.x, key.y, '#ffd166', Math.max(2, cell * 0.3));
    }
    // The keeper: a bright lantern dot with a halo.
    const p = state.player;
    ctx.fillStyle = 'rgba(255, 200, 87, 0.35)';
    ctx.beginPath();
    ctx.arc(ox + (p.x + 0.5) * cell, oy + (p.y + 0.5) * cell, cell * 1.1, 0, Math.PI * 2);
    ctx.fill();
    dot(p.x, p.y, '#fff3c4', Math.max(3, cell * 0.45));

    ctx.strokeStyle = 'rgba(148, 196, 228, 0.35)';
    ctx.strokeRect(ox, oy, cell * maze.cols, cell * maze.rows);
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
