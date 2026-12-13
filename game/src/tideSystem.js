// The rising tide: a clock that floods the low alleys first, then the rest.
// Flooded cells are wading-slow (or impassable without boots once fully under),
// so every minute of dawdling rewrites the route home. The pocket-watch upgrade
// can hold the water back for a few precious seconds.

export class TideSystem {
  constructor(maze, tideSeconds) {
    this.maze = maze;
    this.tideSeconds = tideSeconds;
    this.elapsed = 0;
    this.frozenFor = 0;
  }

  update(dt) {
    if (this.frozenFor > 0) {
      this.frozenFor = Math.max(0, this.frozenFor - dt);
      return;
    }
    this.elapsed += dt;
  }

  freeze(seconds) {
    this.frozenFor += seconds;
  }

  // 0 = low water, 1 = the harbor has taken the alleys.
  level() {
    return Math.min(1, this.elapsed / this.tideSeconds);
  }

  secondsLeft() {
    return Math.max(0, this.tideSeconds - this.elapsed);
  }

  isLowCell(x, y) {
    return this.maze.lowCells.has(`${x},${y}`);
  }

  // Low cells go under at 35% tide; ordinary alleys at 85%.
  isFlooded(x, y) {
    const level = this.level();
    if (this.isLowCell(x, y)) return level >= 0.35;
    return level >= 0.85;
  }

  isDeep(x, y) {
    return this.isLowCell(x, y) && this.level() >= 0.75;
  }

  // Waterline height inside a cell, 0..1, for drawing the flood edge.
  waterDepth(x, y) {
    const level = this.level();
    if (this.isLowCell(x, y)) return clamp01((level - 0.2) / 0.55);
    return clamp01((level - 0.7) / 0.3);
  }

  phaseLabel() {
    const level = this.level();
    if (this.frozenFor > 0) return 'Tide held by the pocket watch';
    if (level < 0.35) return 'Tide rising — low alleys still dry';
    if (level < 0.75) return 'Low alleys flooded — wade or reroute';
    if (level < 1) return 'The harbor is taking the streets';
    return 'Full tide — every alley under water';
  }
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
