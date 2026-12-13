// HUD: the timed-and-counted run, always on screen. Top bar carries the title,
// the run clock, the step counter, beacon progress and score; the right rail
// holds the filling harbor chart, the current objective and the tide gauge.
// Big serif numerals so the numbers survive being shrunk into a contact sheet.

import { PALETTE, formatClock } from './config.js';
import { roundRect } from './fogOfWarMap.js';

export class HudRenderer {
  draw(ctx, state, viewW, viewH) {
    this.drawTopBar(ctx, state, viewW);
    this.drawRightRail(ctx, state, viewW, viewH);
    if (state.message) this.drawMessage(ctx, state, viewW);
  }

  drawTopBar(ctx, state, viewW) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 18, 32, 0.92)';
    ctx.fillRect(0, 0, viewW, 84);
    ctx.strokeStyle = 'rgba(148,196,228,0.4)';
    ctx.beginPath(); ctx.moveTo(0, 84); ctx.lineTo(viewW, 84); ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText('Lantern Keeper of Fog Harbor', 20, 36);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText(state.district.name + ' — light the beacon, beat the tide, catch the ferry', 20, 62);

    const stats = [
      { label: 'TIME', value: formatClock(state.runSeconds), color: PALETTE.ink },
      { label: 'STEPS', value: String(state.steps), color: PALETTE.ink },
      { label: 'BEACONS', value: `${state.beaconsLit} / 3`, color: PALETTE.beacon },
      { label: 'KEYS', value: String(state.keysHeld), color: '#ffd166' },
      { label: 'SCORE', value: String(state.score), color: PALETTE.gold },
    ];
    let x = viewW - 20;
    ctx.textAlign = 'right';
    for (let i = stats.length - 1; i >= 0; i--) {
      const s = stats[i];
      ctx.fillStyle = s.color;
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillText(s.value, x, 42);
      const w = Math.max(ctx.measureText(s.value).width, 74);
      ctx.fillStyle = PALETTE.dim;
      ctx.font = 'bold 12px Georgia, serif';
      ctx.fillText(s.label, x, 64);
      x -= w + 30;
    }
    ctx.restore();
  }

  drawRightRail(ctx, state, viewW, viewH) {
    const railX = viewW - 312;
    const railW = 294;
    state.chart.drawChart(ctx, railX, 96, railW, 252, state);

    ctx.save();
    // Objective panel.
    const oy = 360;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, railX, oy, railW, 132, 10);
    ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('OBJECTIVE', railX + 14, oy + 26);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '17px Georgia, serif';
    wrap(ctx, state.objectiveText(), railX + 14, oy + 52, railW - 28, 22);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '13.5px Georgia, serif';
    wrap(ctx, state.district.story, railX + 14, oy + 100, railW - 28, 17);

    // Tide gauge.
    const ty = oy + 146;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, railX, ty, railW, 104, 10);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8fd0f2';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('RISING TIDE', railX + 14, ty + 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = state.tide.secondsLeft() < 30 ? PALETTE.danger : PALETTE.ink;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(formatClock(state.tide.secondsLeft()), railX + railW - 14, ty + 28);
    ctx.textAlign = 'left';
    const barX = railX + 14, barY = ty + 40, barW = railW - 28, barH = 16;
    ctx.fillStyle = '#12283e';
    roundRect(ctx, barX, barY, barW, barH, 8); ctx.fill();
    const level = state.tide.level();
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, '#2e86ab');
    grad.addColorStop(1, level > 0.75 ? '#ff6b6b' : '#54acd6');
    ctx.fillStyle = grad;
    if (level > 0.01) {
      roundRect(ctx, barX, barY, Math.max(14, barW * level), barH, 8); ctx.fill();
    }
    // Flood thresholds marked on the gauge.
    ctx.fillStyle = 'rgba(234,242,248,0.75)';
    ctx.font = '11px Georgia, serif';
    ctx.fillText('low alleys flood', barX + barW * 0.35 - 30, barY + barH + 15);
    ctx.fillText('all streets', barX + barW * 0.85 - 24, barY + barH + 15);
    ctx.strokeStyle = 'rgba(234,242,248,0.6)';
    for (const mark of [0.35, 0.85]) {
      ctx.beginPath();
      ctx.moveTo(barX + barW * mark, barY - 3);
      ctx.lineTo(barX + barW * mark, barY + barH + 3);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '14px Georgia, serif';
    ctx.fillText(state.tide.phaseLabel(), railX + 14, ty + 92);

    // Controls footer.
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '14.5px Georgia, serif';
    const lines = [
      'WASD / arrows — walk the alleys',
      'Hover — chalk route preview · Click — walk it',
      state.watchCharges > 0 ? `SPACE — hold the tide (${state.watchCharges} charges)` : 'SPACE — pocket watch (none yet)',
      'R — restart district · M — mute rain',
    ];
    lines.forEach((line, i) => ctx.fillText(line, railX + 2, ty + 132 + i * 21));
    ctx.restore();
  }

  drawMessage(ctx, state, viewW) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px Georgia, serif';
    const w = ctx.measureText(state.message).width + 56;
    const x = (viewW - 330 - w) / 2 + 9;
    ctx.fillStyle = 'rgba(16, 34, 54, 0.94)';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 104, w, 46, 12);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(state.message, x + w / 2, 135);
    ctx.restore();
  }

  drawTitle(ctx, state, viewW, viewH) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 14, 24, 0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText('Lantern Keeper of Fog Harbor', viewW / 2, viewH / 2 - 110);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '22px Georgia, serif';
    ctx.fillText('One rainy night. Three beacons. The last ferry leaves at full tide.', viewW / 2, viewH / 2 - 66);
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = PALETTE.dim;
    const lines = [
      'Cross the stone-alley mazes of the Fish Market, the Shipyard and Beacon Cliff.',
      'Find copper keys, light each beacon, dodge the patrol lanterns,',
      'and watch your harbor chart fill in as the tide floods the low streets.',
      '',
      'WASD / arrows to walk · hover to chalk a route · click to follow it',
    ];
    lines.forEach((line, i) => ctx.fillText(line, viewW / 2, viewH / 2 - 18 + i * 28));
    if (state.bestRun) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 19px Georgia, serif';
      ctx.fillText(
        `Best run in the logbook: ${state.bestRun.score} pts · ${formatClock(state.bestRun.seconds)} · ${state.bestRun.steps} steps`,
        viewW / 2, viewH / 2 + 148);
    }
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 26px Georgia, serif';
    const blink = 0.65 + Math.sin(performance.now() / 380) * 0.35;
    ctx.globalAlpha = blink;
    ctx.fillText('Press ENTER or click to light your lantern', viewW / 2, viewH / 2 + 196);
    ctx.restore();
  }

  drawFinale(ctx, state, viewW, viewH) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 14, 24, 0.62)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.exit;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('The Ferry Casts Off!', viewW / 2, viewH / 2 - 150);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '22px Georgia, serif';
    ctx.fillText('All three beacons burn through the fog. Fog Harbor is safe for the night.', viewW / 2, viewH / 2 - 106);
    const rows = [
      ['Run time', formatClock(state.runSeconds)],
      ['Steps counted', String(state.steps)],
      ['Beacons lit', `${state.beaconsLit} / 3`],
      ['Times caught', String(state.timesCaught)],
      ['Harbor charted', `${state.chart.chartedPercent()}% (final district)`],
      ['Achievements', `${state.achievements.unlocked.size} / 6`],
      ['Final score', String(state.score)],
    ];
    ctx.font = '21px Georgia, serif';
    rows.forEach(([label, value], i) => {
      const y = viewH / 2 - 52 + i * 34;
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText(label, viewW / 2 - 16, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = label === 'Final score' ? PALETTE.gold : PALETTE.ink;
      ctx.font = label === 'Final score' ? 'bold 26px Georgia, serif' : '21px Georgia, serif';
      ctx.fillText(value, viewW / 2 + 16, y);
      ctx.font = '21px Georgia, serif';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('Press ENTER to keep the lantern another night', viewW / 2, viewH / 2 + 216);
    ctx.restore();
  }
}

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, ly);
      line = word;
      ly += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, ly);
  return ly;
}
