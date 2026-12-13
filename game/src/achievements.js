// Achievements and the keeper's logbook: best run (time + steps) kept in
// localStorage, plus one-night honors that reward clean, curious, brave routes.

const BEST_KEY = 'fog-harbor-best-run';

export const ACHIEVEMENTS = [
  { id: 'first-light', name: 'First Light', hint: 'Light your first beacon' },
  { id: 'dry-boots', name: 'Dry Boots', hint: 'Finish a district without wading' },
  { id: 'ghost', name: 'Harbor Ghost', hint: 'Finish a district never caught' },
  { id: 'chartmaker', name: 'Chartmaker', hint: 'Chart 90% of a district' },
  { id: 'oil-baron', name: 'Oil Baron', hint: 'Collect every oil flask in a district' },
  { id: 'tide-beater', name: 'Tide Beater', hint: 'Reach the ferry with a minute to spare' },
];

export class AchievementLog {
  constructor() {
    this.unlocked = new Set();
    this.toasts = [];
  }

  unlock(id) {
    if (this.unlocked.has(id)) return false;
    const found = ACHIEVEMENTS.find((a) => a.id === id);
    if (!found) return false;
    this.unlocked.add(id);
    this.toasts.push({ text: `Achievement — ${found.name}: ${found.hint}`, age: 0 });
    return true;
  }

  update(dt) {
    for (const toast of this.toasts) toast.age += dt;
    this.toasts = this.toasts.filter((t) => t.age < 4.5);
  }

  drawToasts(ctx, viewW) {
    ctx.save();
    ctx.textAlign = 'center';
    this.toasts.forEach((toast, i) => {
      const fade = toast.age > 3.8 ? Math.max(0, 1 - (toast.age - 3.8) / 0.7) : 1;
      ctx.globalAlpha = fade;
      ctx.font = 'bold 19px Georgia, serif';
      const w = ctx.measureText(toast.text).width + 44;
      const x = (viewW - w) / 2;
      const y = 108 + i * 46;
      ctx.fillStyle = 'rgba(20, 38, 58, 0.94)';
      ctx.strokeStyle = '#ffc857';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, 38, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(toast.text, viewW / 2, y + 25);
    });
    ctx.restore();
  }
}

export function loadBestRun() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveBestRun(run) {
  try {
    const best = loadBestRun();
    if (!best || run.score > best.score) {
      localStorage.setItem(BEST_KEY, JSON.stringify(run));
      return true;
    }
  } catch { /* private mode: the logbook stays blank */ }
  return false;
}
