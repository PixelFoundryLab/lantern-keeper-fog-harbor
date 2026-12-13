// Route preview: hover any alley and the keeper chalks the shortest safe way
// there — around locked copper doors, out of deep water, away from patrol
// beams. Click and he walks it. The chalk line is the planning tool: it shows
// the cost of a detour before you commit your steps to it.

import { CELL, findRoute } from './mazeGenerator.js';

export class RoutePreview {
  constructor() {
    this.hoverCell = null;
    this.route = null;
    this.routeCost = 0;
    this.walkQueue = [];
  }

  // passable(x, y) decides what the keeper may step on right now.
  updateHover(maze, playerCell, hoverCell, passable, dangerCells) {
    this.hoverCell = hoverCell;
    this.route = null;
    this.routeCost = 0;
    if (!hoverCell) return;
    if (maze.grid[hoverCell.y][hoverCell.x] === CELL.WALL) return;
    const route = findRoute(maze, playerCell, hoverCell, passable);
    if (!route) return;
    this.route = route;
    this.routeCost = route.length +
      route.filter((c) => dangerCells.has(`${c.x},${c.y}`)).length * 3;
  }

  commitWalk() {
    if (this.route && this.route.length) {
      this.walkQueue = [...this.route];
      return true;
    }
    return false;
  }

  cancelWalk() {
    this.walkQueue = [];
  }

  drawChalkRoute(ctx, cellSize, originX, originY, time) {
    if (!this.route || !this.route.length) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 227, 160, 0.9)';
    ctx.lineWidth = Math.max(2.5, cellSize * 0.11);
    ctx.lineCap = 'round';
    ctx.setLineDash([cellSize * 0.32, cellSize * 0.22]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath();
    this.route.forEach((c, i) => {
      const px = originX + (c.x + 0.5) * cellSize;
      const py = originY + (c.y + 0.5) * cellSize;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    // Destination ring with the step cost chalked beside it.
    const last = this.route[this.route.length - 1];
    const lx = originX + (last.x + 0.5) * cellSize;
    const ly = originY + (last.y + 0.5) * cellSize;
    ctx.strokeStyle = '#ffe3a0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(lx, ly, cellSize * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe3a0';
    ctx.font = `bold ${Math.max(13, cellSize * 0.42)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${this.route.length} steps`, lx, ly + cellSize * 0.78);
    ctx.restore();
  }
}
