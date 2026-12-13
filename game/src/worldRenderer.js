// World renderer: the rain-slick stone alleys themselves. Walls are drawn as
// harbor stonework with lit tops, floors glisten, floodwater creeps in with a
// bright waterline, and the keeper's lantern carves a warm pool out of the fog.
// The beacon throws a beam into the sky; the exit dock glows green across the
// water. Everything is vector shapes — no emoji, no image files.

import { CELL } from './mazeGenerator.js';
import { PALETTE, mulberry32 } from './config.js';

export class WorldRenderer {
  constructor() {
    this.rain = [];
    const rng = mulberry32(777);
    for (let i = 0; i < 150; i++) {
      this.rain.push({ x: rng(), y: rng(), speed: 0.55 + rng() * 0.5, len: 10 + rng() * 14 });
    }
  }

  layout(maze, viewW, viewH) {
    // Maze board leaves the right rail for chart + objective, top for the HUD.
    const boardX = 18, boardY = 96;
    const boardW = viewW - 18 - 330;
    const boardH = viewH - boardY - 18;
    const cell = Math.floor(Math.min(boardW / maze.cols, boardH / maze.rows));
    const w = cell * maze.cols, h = cell * maze.rows;
    return {
      cell,
      ox: boardX + (boardW - w) / 2,
      oy: boardY + (boardH - h) / 2,
      w, h,
    };
  }

  draw(ctx, state, viewW, viewH, time) {
    const { maze, district } = state;
    const L = this.layout(maze, viewW, viewH);
    state.layout = L;

    // Night harbor backdrop with a distant skyline of masts and rooftops.
    const sky = ctx.createLinearGradient(0, 0, 0, viewH);
    sky.addColorStop(0, '#0a1626');
    sky.addColorStop(0.6, '#0e2036');
    sky.addColorStop(1, '#0a1a2c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, viewH);
    this.drawSkyline(ctx, viewW, time);

    // Board shadow + frame.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(L.ox - 6, L.oy - 2, L.w + 12, L.h + 14);
    ctx.strokeStyle = 'rgba(148,196,228,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(L.ox - 3, L.oy - 3, L.w + 6, L.h + 6);

    this.drawFloors(ctx, state, L, time);
    this.drawWalls(ctx, state, L);
    this.drawDoorsAndPickups(ctx, state, L, time);
    state.routePreview.drawChalkRoute(ctx, L.cell, L.ox, L.oy, time);
    this.drawBeacon(ctx, state, L, time);
    this.drawExit(ctx, state, L, time);
    for (const patrol of state.patrols) this.drawPatrol(ctx, state, L, patrol, time);
    this.drawKeeper(ctx, state, L, time);
    this.drawFogAndLantern(ctx, state, L);
    this.drawRain(ctx, viewW, viewH, time);
  }

  drawSkyline(ctx, viewW, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 34, 54, 0.9)';
    const rng = mulberry32(42);
    for (let x = 0; x < viewW; x += 46) {
      const h = 26 + rng() * 44;
      ctx.fillRect(x, 96 - h, 40, h);
      if (rng() < 0.5) { // a mast
        ctx.fillRect(x + 18, 96 - h - 34, 3, 34);
        ctx.beginPath();
        ctx.moveTo(x + 20, 96 - h - 32);
        ctx.lineTo(x + 34, 96 - h - 6);
        ctx.lineTo(x + 20, 96 - h - 6);
        ctx.closePath();
        ctx.fill();
      }
      // Lit windows.
      ctx.fillStyle = 'rgba(255, 200, 87, 0.55)';
      for (let i = 0; i < 3; i++) {
        if (rng() < 0.6) ctx.fillRect(x + 6 + rng() * 28, 96 - h + 6 + rng() * (h - 14), 4, 5);
      }
      ctx.fillStyle = 'rgba(16, 34, 54, 0.9)';
    }
    // Moon behind thin cloud.
    ctx.fillStyle = 'rgba(240, 246, 255, 0.9)';
    ctx.beginPath(); ctx.arc(viewW - 120, 52, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10, 22, 38, 0.55)';
    ctx.beginPath(); ctx.ellipse(viewW - 104 + Math.sin(time * 0.1) * 6, 48, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawFloors(ctx, state, L, time) {
    const { maze, district, tide } = state;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (maze.grid[y][x] === CELL.WALL) continue;
        const px = L.ox + x * L.cell, py = L.oy + y * L.cell;
        ctx.fillStyle = (x + y) % 2 === 0 ? district.floor : district.floorAlt;
        ctx.fillRect(px, py, L.cell, L.cell);
        // Cobble sheen.
        ctx.fillStyle = 'rgba(190, 220, 245, 0.05)';
        ctx.fillRect(px + 2, py + 2, L.cell - 4, 3);
        const depth = tide.waterDepth(x, y);
        if (depth > 0.03) {
          const wh = L.cell * Math.min(1, depth);
          const grad = ctx.createLinearGradient(0, py + L.cell - wh, 0, py + L.cell);
          grad.addColorStop(0, 'rgba(84, 172, 214, 0.55)');
          grad.addColorStop(1, 'rgba(24, 84, 120, 0.85)');
          ctx.fillStyle = grad;
          ctx.fillRect(px, py + L.cell - wh, L.cell, wh);
          // Animated waterline.
          ctx.strokeStyle = 'rgba(190, 235, 255, 0.8)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          const wy = py + L.cell - wh + Math.sin(time * 3 + x * 1.7 + y) * 1.2;
          ctx.moveTo(px, wy);
          ctx.lineTo(px + L.cell, wy + Math.cos(time * 2.6 + x) * 1.2);
          ctx.stroke();
        }
      }
    }
  }

  drawWalls(ctx, state, L) {
    const { maze, district } = state;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (maze.grid[y][x] !== CELL.WALL) continue;
        const px = L.ox + x * L.cell, py = L.oy + y * L.cell;
        ctx.fillStyle = district.wall;
        ctx.fillRect(px, py, L.cell, L.cell);
        // Lit top edge where the rain catches the stone.
        ctx.fillStyle = district.wallTop;
        ctx.fillRect(px, py, L.cell, Math.max(3, L.cell * 0.22));
        // Stone joints.
        ctx.strokeStyle = 'rgba(8, 18, 30, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, L.cell - 1, L.cell - 1);
        if ((x * 7 + y * 13) % 5 === 0) {
          ctx.fillStyle = 'rgba(255, 200, 87, 0.16)';
          ctx.fillRect(px + L.cell * 0.3, py + L.cell * 0.45, L.cell * 0.22, L.cell * 0.28);
        }
      }
    }
  }

  drawDoorsAndPickups(ctx, state, L, time) {
    const { maze } = state;
    for (const door of maze.doors) {
      if (door.open) continue;
      const px = L.ox + door.x * L.cell, py = L.oy + door.y * L.cell;
      ctx.fillStyle = '#8a5a24';
      ctx.fillRect(px + 2, py + 2, L.cell - 4, L.cell - 4);
      ctx.strokeStyle = '#e8b25e';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 4, py + 4, L.cell - 8, L.cell - 8);
      ctx.beginPath();
      ctx.moveTo(px + L.cell / 2, py + 3);
      ctx.lineTo(px + L.cell / 2, py + L.cell - 3);
      ctx.stroke();
      // Keyhole.
      ctx.fillStyle = '#2a1a08';
      ctx.beginPath();
      ctx.arc(px + L.cell / 2, py + L.cell / 2, Math.max(2.5, L.cell * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const key of maze.keys) {
      if (key.taken) continue;
      const cx = L.ox + (key.x + 0.5) * L.cell;
      const cy = L.oy + (key.y + 0.5) * L.cell + Math.sin(time * 3 + key.x) * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.6);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = Math.max(2, L.cell * 0.09);
      ctx.beginPath(); ctx.arc(-L.cell * 0.14, 0, L.cell * 0.15, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(L.cell * 0.3, 0);
      ctx.moveTo(L.cell * 0.2, 0); ctx.lineTo(L.cell * 0.2, L.cell * 0.14);
      ctx.moveTo(L.cell * 0.3, 0); ctx.lineTo(L.cell * 0.3, L.cell * 0.18);
      ctx.stroke();
      ctx.restore();
    }
    for (const flask of maze.oil) {
      if (flask.taken) continue;
      const cx = L.ox + (flask.x + 0.5) * L.cell;
      const cy = L.oy + (flask.y + 0.5) * L.cell;
      ctx.fillStyle = 'rgba(255, 170, 60, 0.28)';
      ctx.beginPath(); ctx.arc(cx, cy, L.cell * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d98a2b';
      ctx.beginPath();
      ctx.roundRect(cx - L.cell * 0.13, cy - L.cell * 0.2, L.cell * 0.26, L.cell * 0.4, 4);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.fillRect(cx - L.cell * 0.05, cy - L.cell * 0.3, L.cell * 0.1, L.cell * 0.12);
    }
  }

  drawBeacon(ctx, state, L, time) {
    const { maze } = state;
    const cx = L.ox + (maze.beacon.x + 0.5) * L.cell;
    const cy = L.oy + (maze.beacon.y + 0.5) * L.cell;
    const lit = state.beaconLit;
    if (lit) {
      // Beam sweeping the fog + a pillar of light so the goal reads at a glance.
      const grad = ctx.createLinearGradient(0, cy - L.cell * 6, 0, cy);
      grad.addColorStop(0, 'rgba(255, 209, 102, 0)');
      grad.addColorStop(1, 'rgba(255, 209, 102, 0.5)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - L.cell * 0.16, cy);
      ctx.lineTo(cx - L.cell * 0.55, cy - L.cell * 6);
      ctx.lineTo(cx + L.cell * 0.55, cy - L.cell * 6);
      ctx.lineTo(cx + L.cell * 0.16, cy);
      ctx.closePath();
      ctx.fill();
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, L.cell * 2.6);
      glow.addColorStop(0, 'rgba(255, 220, 140, 0.75)');
      glow.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, L.cell * 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // Stone tower with a lamp room.
    ctx.fillStyle = '#5b7186';
    ctx.beginPath();
    ctx.moveTo(cx - L.cell * 0.3, cy + L.cell * 0.42);
    ctx.lineTo(cx - L.cell * 0.18, cy - L.cell * 0.2);
    ctx.lineTo(cx + L.cell * 0.18, cy - L.cell * 0.2);
    ctx.lineTo(cx + L.cell * 0.3, cy + L.cell * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = lit ? '#ffe9b0' : '#7d8fa3';
    ctx.fillRect(cx - L.cell * 0.17, cy - L.cell * 0.44, L.cell * 0.34, L.cell * 0.26);
    ctx.fillStyle = '#33475e';
    ctx.beginPath();
    ctx.moveTo(cx - L.cell * 0.26, cy - L.cell * 0.44);
    ctx.lineTo(cx, cy - L.cell * 0.68);
    ctx.lineTo(cx + L.cell * 0.26, cy - L.cell * 0.44);
    ctx.closePath(); ctx.fill();
    if (!lit) {
      // Unlit beacon still advertises itself: pulsing ring + label.
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.55 + Math.sin(time * 3) * 0.3})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy, L.cell * (0.55 + Math.sin(time * 3) * 0.06), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = lit ? '#ffe9b0' : '#ffd166';
    ctx.font = `bold ${Math.max(12, L.cell * 0.4)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(lit ? 'BEACON LIT' : 'BEACON', cx, cy - L.cell * 0.82);
  }

  drawExit(ctx, state, L, time) {
    const { maze } = state;
    const cx = L.ox + (maze.exit.x + 0.5) * L.cell;
    const cy = L.oy + (maze.exit.y + 0.5) * L.cell;
    const open = state.beaconLit;
    const pulse = 0.5 + Math.sin(time * 3.2) * 0.5;
    ctx.fillStyle = open ? `rgba(123, 241, 168, ${0.3 + pulse * 0.25})` : 'rgba(120, 140, 160, 0.25)';
    ctx.beginPath(); ctx.arc(cx, cy, L.cell * (0.62 + pulse * 0.1), 0, Math.PI * 2); ctx.fill();
    // Dock posts + gangway + ferry lantern.
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(cx - L.cell * 0.42, cy + L.cell * 0.12, L.cell * 0.84, L.cell * 0.16);
    ctx.fillRect(cx - L.cell * 0.36, cy + L.cell * 0.28, L.cell * 0.12, L.cell * 0.24);
    ctx.fillRect(cx + L.cell * 0.24, cy + L.cell * 0.28, L.cell * 0.12, L.cell * 0.24);
    ctx.strokeStyle = open ? PALETTE.exit : '#8fa5b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + L.cell * 0.12);
    ctx.lineTo(cx, cy - L.cell * 0.42);
    ctx.stroke();
    ctx.fillStyle = open ? '#c9ffe0' : '#aebfd0';
    ctx.beginPath(); ctx.arc(cx, cy - L.cell * 0.48, L.cell * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = open ? PALETTE.exit : '#aebfd0';
    ctx.font = `bold ${Math.max(12, L.cell * 0.42)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(state.districtIndex === 2 ? 'FERRY DOCK' : 'EXIT GATE', cx, cy - L.cell * 0.78);
  }

  drawPatrol(ctx, state, L, patrol, time) {
    const cx = L.ox + (patrol.x + 0.5) * L.cell;
    const cy = L.oy + (patrol.y + 0.5) * L.cell;
    // Light cone first, under the figure.
    const coneLen = L.cell * 3.6;
    const baseAngle = Math.atan2(patrol.facing.y, patrol.facing.x);
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, coneLen);
    grad.addColorStop(0, 'rgba(255, 214, 120, 0.42)');
    grad.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, coneLen, baseAngle - 0.52, baseAngle + 0.52);
    ctx.closePath();
    ctx.fill();
    // Watchman: oilskin coat, sou'wester hat, swinging lantern.
    const bob = Math.sin(time * 7 + patrol.swing) * 1.4;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + L.cell * 0.4, L.cell * 0.3, L.cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#274b63';
    ctx.beginPath();
    ctx.moveTo(cx - L.cell * 0.24, cy + L.cell * 0.4 + bob * 0.3);
    ctx.lineTo(cx - L.cell * 0.15, cy - L.cell * 0.12);
    ctx.lineTo(cx + L.cell * 0.15, cy - L.cell * 0.12);
    ctx.lineTo(cx + L.cell * 0.24, cy + L.cell * 0.4 + bob * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(cx, cy - L.cell * 0.24, L.cell * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c98a3d';
    ctx.beginPath(); ctx.ellipse(cx, cy - L.cell * 0.34, L.cell * 0.27, L.cell * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    const lx = cx + patrol.facing.x * L.cell * 0.34 + Math.sin(patrol.swing) * 3;
    const ly = cy + L.cell * 0.08 + Math.cos(patrol.swing) * 2;
    ctx.strokeStyle = '#3a2c14';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - L.cell * 0.05); ctx.lineTo(lx, ly - L.cell * 0.14); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(lx, ly, L.cell * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a24';
    ctx.strokeRect(lx - L.cell * 0.11, ly - L.cell * 0.14, L.cell * 0.22, L.cell * 0.28);
  }

  drawKeeper(ctx, state, L, time) {
    const p = state.player;
    const cx = L.ox + (p.x + 0.5) * L.cell;
    const cy = L.oy + (p.y + 0.5) * L.cell;
    const moving = state.playerMoving;
    const bob = moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2.2) * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(cx, cy + L.cell * 0.42, L.cell * 0.32, L.cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
    // Mustard oilskin coat with a bright scarf — the hero reads instantly.
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.moveTo(cx - L.cell * 0.26, cy + L.cell * 0.42);
    ctx.lineTo(cx - L.cell * 0.16, cy - L.cell * 0.1 + bob * 0.4);
    ctx.lineTo(cx + L.cell * 0.16, cy - L.cell * 0.1 + bob * 0.4);
    ctx.lineTo(cx + L.cell * 0.26, cy + L.cell * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b57f2a';
    ctx.fillRect(cx - L.cell * 0.26, cy + L.cell * 0.3, L.cell * 0.52, L.cell * 0.08);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(cx - L.cell * 0.17, cy - L.cell * 0.16 + bob * 0.4, L.cell * 0.34, L.cell * 0.1);
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(cx, cy - L.cell * 0.3 + bob * 0.4, L.cell * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a24';
    ctx.beginPath(); ctx.ellipse(cx, cy - L.cell * 0.42 + bob * 0.4, L.cell * 0.28, L.cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - L.cell * 0.15, cy - L.cell * 0.58 + bob * 0.4, L.cell * 0.3, L.cell * 0.18);
    // Raised lantern arm.
    const lx = cx + L.cell * 0.4;
    const ly = cy - L.cell * 0.12 + Math.sin(time * 5) * 2;
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = Math.max(3, L.cell * 0.13);
    ctx.beginPath(); ctx.moveTo(cx + L.cell * 0.14, cy - L.cell * 0.02); ctx.lineTo(lx, ly - L.cell * 0.1); ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(lx, ly, L.cell * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx - L.cell * 0.13, ly - L.cell * 0.16, L.cell * 0.26, L.cell * 0.32);
  }

  drawFogAndLantern(ctx, state, L) {
    const p = state.player;
    const cx = L.ox + (p.x + 0.5) * L.cell;
    const cy = L.oy + (p.y + 0.5) * L.cell;
    const radius = state.lanternRadius * L.cell;
    // Warm pool around the keeper.
    const warm = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
    warm.addColorStop(0, 'rgba(255, 196, 92, 0.30)');
    warm.addColorStop(0.7, 'rgba(255, 176, 72, 0.10)');
    warm.addColorStop(1, 'rgba(255, 176, 72, 0)');
    ctx.fillStyle = warm;
    ctx.fillRect(L.ox, L.oy, L.w, L.h);
    // Fog closes in beyond the lantern, but never hides the maze outright:
    // explored alleys stay readable, the unknown is merely dimmer.
    const fog = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius * 2.1);
    fog.addColorStop(0, 'rgba(8, 18, 32, 0)');
    fog.addColorStop(1, 'rgba(8, 18, 32, 0.52)');
    ctx.fillStyle = fog;
    ctx.fillRect(L.ox, L.oy, L.w, L.h);
    // Beacon beam punches through fog when lit (drawn again, faint).
    if (state.beaconLit) {
      const bx = L.ox + (state.maze.beacon.x + 0.5) * L.cell;
      const by = L.oy + (state.maze.beacon.y + 0.5) * L.cell;
      const glow = ctx.createRadialGradient(bx, by, 2, bx, by, L.cell * 2.2);
      glow.addColorStop(0, 'rgba(255, 220, 140, 0.4)');
      glow.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(bx, by, L.cell * 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawRain(ctx, viewW, viewH, time) {
    ctx.save();
    ctx.strokeStyle = 'rgba(174, 205, 230, 0.34)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const drop of this.rain) {
      const x = ((drop.x + time * 0.03) % 1) * viewW;
      const y = ((drop.y + time * drop.speed) % 1) * viewH;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + drop.len);
    }
    ctx.stroke();
    ctx.restore();
  }
}
