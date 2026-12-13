// Between districts the keeper stops at a chandler's stall and picks one tool.
// Each tool rewrites the route maths of the next district: a wider lantern
// charts more fog, wading boots turn flooded alleys back into streets, and the
// pocket watch holds the tide itself. Choose for the maze you fear most.

import { PALETTE } from './config.js';
import { roundRect } from './fogOfWarMap.js';

export const UPGRADES = [
  {
    id: 'storm-lantern',
    name: 'Storm Lantern',
    tag: 'Wider light',
    blurb: 'Lantern radius +1.2 cells. The harbor chart fills far faster and patrol cones show sooner.',
    apply(state) { state.lanternRadius += 1.2; },
  },
  {
    id: 'wading-boots',
    name: 'Wading Boots',
    tag: 'Flood-proof',
    blurb: 'Flooded alleys no longer slow you, and deep water stays walkable at full pace.',
    apply(state) { state.hasBoots = true; },
  },
  {
    id: 'pocket-watch',
    name: 'Pocket Watch',
    tag: 'Hold the tide',
    blurb: 'Press SPACE to freeze the rising tide for 8 seconds. Two charges per district.',
    apply(state) { state.watchCharges += 2; },
  },
];

export class UpgradeShop {
  constructor() {
    this.open = false;
    this.hoverIndex = -1;
    this.owned = [];
  }

  offer() {
    this.open = true;
    this.hoverIndex = -1;
  }

  choose(index, state) {
    const upgrade = UPGRADES[index];
    if (!upgrade) return null;
    upgrade.apply(state);
    this.owned.push(upgrade.id);
    this.open = false;
    return upgrade;
  }

  // Card rectangles, shared by drawing and mouse hit-testing.
  cardRects(viewW, viewH) {
    const w = 300, h = 210, gap = 28;
    const total = w * 3 + gap * 2;
    const x0 = (viewW - total) / 2;
    const y = viewH / 2 - h / 2 + 30;
    return UPGRADES.map((_, i) => ({ x: x0 + i * (w + gap), y, w, h }));
  }

  draw(ctx, viewW, viewH, districtName) {
    if (!this.open) return;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 14, 24, 0.72)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('The Chandler\u2019s Stall', viewW / 2, viewH / 2 - 150);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '19px Georgia, serif';
    ctx.fillText(`Beacon lit. Choose one tool before ${districtName}.`, viewW / 2, viewH / 2 - 116);

    const rects = this.cardRects(viewW, viewH);
    rects.forEach((r, i) => {
      const u = UPGRADES[i];
      const hover = i === this.hoverIndex;
      ctx.fillStyle = hover ? 'rgba(38, 64, 92, 0.97)' : PALETTE.panel;
      ctx.strokeStyle = hover ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = hover ? 3 : 1.5;
      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      ctx.fill(); ctx.stroke();
      drawUpgradeIcon(ctx, u.id, r.x + r.w / 2, r.y + 52);
      ctx.fillStyle = PALETTE.ink;
      ctx.font = 'bold 24px Georgia, serif';
      ctx.fillText(u.name, r.x + r.w / 2, r.y + 108);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(u.tag.toUpperCase(), r.x + r.w / 2, r.y + 132);
      ctx.fillStyle = PALETTE.dim;
      ctx.font = '16px Georgia, serif';
      wrapText(ctx, u.blurb, r.x + r.w / 2, r.y + 158, r.w - 36, 21);
      ctx.fillStyle = PALETTE.dim;
      ctx.font = '14px Georgia, serif';
      ctx.fillText(`press ${i + 1} or click`, r.x + r.w / 2, r.y + r.h - 14);
    });
    ctx.restore();
  }
}

function drawUpgradeIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = PALETTE.gold;
  ctx.fillStyle = 'rgba(255, 200, 87, 0.25)';
  ctx.lineWidth = 3;
  if (id === 'storm-lantern') {
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeRect(-11, -16, 22, 32);
    ctx.beginPath(); ctx.arc(0, -22, 8, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'wading-boots') {
    ctx.beginPath();
    ctx.moveTo(-16, -24); ctx.lineTo(2, -24); ctx.lineTo(2, 8);
    ctx.lineTo(20, 16); ctx.lineTo(20, 24); ctx.lineTo(-16, 24);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, 28); ctx.quadraticCurveTo(0, 20, 24, 28); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(0, 4, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, -18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -10); ctx.moveTo(0, 4); ctx.lineTo(11, 9); ctx.stroke();
  }
  ctx.restore();
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, ly);
      line = word;
      ly += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, ly);
}
