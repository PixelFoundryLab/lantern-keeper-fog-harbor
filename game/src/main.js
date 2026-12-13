// Lantern Keeper of Fog Harbor — main loop and game state.
// A timed, counted maze run across three harbor districts: find the copper
// key, light the beacon, reach the gate before the tide seals the alleys.
// Keyboard walks cell to cell; the mouse chalks a route preview and click
// follows it. Patrol lanterns send you back to the gate; the chart fills in.

import { DISTRICTS, TUNING, VIEW_W, VIEW_H, mulberry32 } from './config.js';
import { CELL, generateMaze, findRoute } from './mazeGenerator.js';
import { FogOfWarMap } from './fogOfWarMap.js';
import { TideSystem } from './tideSystem.js';
import { spawnPatrols } from './patrolLanterns.js';
import { RoutePreview } from './routePreview.js';
import { UpgradeShop } from './upgradeShop.js';
import { AchievementLog, loadBestRun, saveBestRun } from './achievements.js';
import { AudioSynth } from './audioSynth.js';
import { WorldRenderer } from './worldRenderer.js';
import { HudRenderer } from './hudRenderer.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261213);
const shotMode = params.get('shot');

const world = new WorldRenderer();
const hud = new HudRenderer();
const audio = new AudioSynth();

const state = {
  phase: 'title', // title | play | upgrade | finale
  districtIndex: 0,
  district: DISTRICTS[0],
  maze: null,
  chart: null,
  tide: null,
  patrols: [],
  player: { x: 1, y: 1 },
  playerMoving: false,
  moveTarget: null,
  keysHeld: 0,
  beaconLit: false,
  beaconsLit: 0,
  runSeconds: 0,
  steps: 0,
  score: 0,
  timesCaught: 0,
  lanternRadius: TUNING.lanternRadiusCells,
  hasBoots: false,
  watchCharges: 0,
  routePreview: new RoutePreview(),
  shop: new UpgradeShop(),
  achievements: new AchievementLog(),
  bestRun: loadBestRun(),
  message: '',
  messageAge: 0,
  layout: null,
  districtStats: null,
  muted: false,
  objectiveText() {
    if (this.phase === 'finale') return 'The ferry is away. The harbor sleeps.';
    if (!this.beaconLit) {
      return this.keysHeld > 0
        ? 'Key in hand — open a copper door, then light the beacon.'
        : 'Find a copper key and light the district beacon.';
    }
    return this.districtIndex === 2
      ? 'Beacon lit! Run for the ferry dock — the green lantern!'
      : 'Beacon lit! Reach the green exit gate.';
  },
};

function passableForKeeper(x, y) {
  const { maze } = state;
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return false;
  const kind = maze.grid[y][x];
  if (kind === CELL.WALL) return false;
  if (kind === CELL.DOOR) {
    const door = maze.doors.find((d) => d.x === x && d.y === y);
    return door.open || state.keysHeld > 0;
  }
  if (state.tide.isDeep(x, y) && !state.hasBoots) return false;
  return true;
}

function dangerCells() {
  const set = new Set();
  for (const patrol of state.patrols) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = Math.round(patrol.x) + dx;
        const y = Math.round(patrol.y) + dy;
        if (patrol.seesPlayer({ x, y })) set.add(`${x},${y}`);
      }
    }
  }
  return set;
}

function startDistrict(index) {
  state.districtIndex = index;
  state.district = DISTRICTS[index];
  state.maze = generateMaze(state.district, seed + index * 1000);
  state.chart = new FogOfWarMap(state.maze);
  state.tide = new TideSystem(state.maze, state.district.tideSeconds);
  const rng = mulberry32(seed + index * 77 + 5);
  state.patrols = spawnPatrols(state.maze, state.district.patrols, rng);
  state.player = { x: state.maze.start.x, y: state.maze.start.y };
  state.moveTarget = null;
  state.keysHeld = 0;
  state.beaconLit = false;
  state.routePreview = new RoutePreview();
  state.districtStats = { caught: 0, waded: false, oilTaken: 0, oilTotal: state.maze.oil.length };
  state.chart.revealAround(state.player.x, state.player.y, state.lanternRadius + 0.6);
  showMessage(state.district.name);
  statusEl.textContent = `${state.district.name}. ${state.objectiveText()}`;
}

function startRun() {
  state.runSeconds = 0;
  state.steps = 0;
  state.score = 0;
  state.beaconsLit = 0;
  state.timesCaught = 0;
  state.lanternRadius = TUNING.lanternRadiusCells;
  state.hasBoots = false;
  state.watchCharges = 0;
  state.shop = new UpgradeShop();
  state.achievements = new AchievementLog();
  startDistrict(0);
  state.phase = 'play';
}

function showMessage(text) {
  state.message = text;
  state.messageAge = 0;
}

function playerCell() {
  return { x: Math.round(state.player.x), y: Math.round(state.player.y) };
}

const keysDown = new Set();
let mousePos = null;

function tryStep(dx, dy) {
  if (state.moveTarget) return;
  const cell = playerCell();
  const nx = cell.x + dx, ny = cell.y + dy;
  if (!passableForKeeper(nx, ny)) {
    const kind = state.maze.grid[ny] && state.maze.grid[ny][nx];
    if (kind === CELL.DOOR) showMessage('Locked copper door — find a key first');
    else if (state.tide.isDeep(nx, ny) && !state.hasBoots) showMessage('Too deep to wade — reroute or find boots');
    return;
  }
  state.routePreview.cancelWalk();
  state.moveTarget = { x: nx, y: ny };
}

function onEnterCell(cell) {
  state.steps++;
  state.chart.revealAround(cell.x, cell.y, state.lanternRadius + 0.6);
  const { maze } = state;
  if (state.tide.isFlooded(cell.x, cell.y)) state.districtStats.waded = true;
  audio.footstep(state.tide.isFlooded(cell.x, cell.y));

  const door = maze.doors.find((d) => d.x === cell.x && d.y === cell.y && !d.open);
  if (door && state.keysHeld > 0) {
    door.open = true;
    state.keysHeld--;
    audio.doorCreak();
    showMessage('Copper door creaks open');
  }
  for (const key of maze.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      state.keysHeld++;
      state.score += TUNING.keyScore;
      audio.pickupKey();
      showMessage('Copper key found!');
    }
  }
  for (const flask of maze.oil) {
    if (!flask.taken && flask.x === cell.x && flask.y === cell.y) {
      flask.taken = true;
      state.districtStats.oilTaken++;
      state.score += TUNING.oilScore;
      audio.pickupOil();
      showMessage('Lamp oil +40');
    }
  }
  if (!state.beaconLit && cell.x === maze.beacon.x && cell.y === maze.beacon.y) {
    state.beaconLit = true;
    state.beaconsLit++;
    state.score += TUNING.beaconScore;
    audio.beaconLit();
    state.achievements.unlock('first-light');
    showMessage('Beacon lit! Now reach the exit gate');
    statusEl.textContent = 'Beacon lit. Reach the exit gate.';
  }
  if (cell.x === maze.exit.x && cell.y === maze.exit.y) {
    if (!state.beaconLit) {
      showMessage('The gate keeper shakes his head — light the beacon first');
    } else {
      finishDistrict();
    }
  }
}

function finishDistrict() {
  state.score += TUNING.districtScore;
  const stats = state.districtStats;
  if (!stats.waded) state.achievements.unlock('dry-boots');
  if (stats.caught === 0) state.achievements.unlock('ghost');
  if (state.chart.chartedPercent() >= 90) state.achievements.unlock('chartmaker');
  if (stats.oilTaken >= stats.oilTotal) state.achievements.unlock('oil-baron');
  if (state.districtIndex >= 2) {
    if (state.tide.secondsLeft() >= 60) state.achievements.unlock('tide-beater');
    state.phase = 'finale';
    audio.ferryHorn();
    saveBestRun({ score: state.score, seconds: Math.round(state.runSeconds), steps: state.steps });
    state.bestRun = loadBestRun();
    statusEl.textContent = 'The ferry casts off. Run complete.';
  } else {
    state.phase = 'upgrade';
    state.shop.offer();
    statusEl.textContent = 'District complete. Choose an upgrade.';
  }
}

function caughtByPatrol() {
  state.timesCaught++;
  state.districtStats.caught++;
  state.runSeconds += TUNING.caughtTimePenaltySeconds;
  state.player = { x: state.maze.start.x, y: state.maze.start.y };
  state.moveTarget = null;
  state.routePreview.cancelWalk();
  audio.caught();
  showMessage(`Caught in the lantern light! +${TUNING.caughtTimePenaltySeconds}s — back to the gate`);
}

function update(dt) {
  state.achievements.update(dt);
  if (state.message) {
    state.messageAge += dt;
    if (state.messageAge > 3.6) state.message = '';
  }
  if (state.phase !== 'play') return;

  state.runSeconds += dt;
  state.tide.update(dt);

  // Held-key walking.
  if (!state.moveTarget && !state.routePreview.walkQueue.length) {
    if (keysDown.has('arrowup') || keysDown.has('w')) tryStep(0, -1);
    else if (keysDown.has('arrowdown') || keysDown.has('s')) tryStep(0, 1);
    else if (keysDown.has('arrowleft') || keysDown.has('a')) tryStep(-1, 0);
    else if (keysDown.has('arrowright') || keysDown.has('d')) tryStep(1, 0);
  }
  if (!state.moveTarget && state.routePreview.walkQueue.length) {
    const next = state.routePreview.walkQueue[0];
    if (passableForKeeper(next.x, next.y)) {
      state.moveTarget = next;
      state.routePreview.walkQueue.shift();
    } else {
      state.routePreview.cancelWalk();
      showMessage('Route blocked — the tide or a door changed it');
    }
  }

  state.playerMoving = false;
  if (state.moveTarget) {
    const cell = playerCell();
    const flooded = state.tide.isFlooded(cell.x, cell.y);
    const speed = TUNING.playerCellsPerSecond *
      (flooded && !state.hasBoots ? TUNING.wadingSpeedFactor : 1);
    const dx = state.moveTarget.x - state.player.x;
    const dy = state.moveTarget.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    state.playerMoving = true;
    if (dist <= step) {
      state.player.x = state.moveTarget.x;
      state.player.y = state.moveTarget.y;
      const entered = state.moveTarget;
      state.moveTarget = null;
      onEnterCell(entered);
    } else {
      state.player.x += (dx / dist) * step;
      state.player.y += (dy / dist) * step;
    }
  }

  const passablePatrol = (x, y) => state.maze.grid[y][x] !== CELL.WALL;
  for (const patrol of state.patrols) {
    patrol.update(dt, passablePatrol);
    if (patrol.seesPlayer(state.player)) {
      caughtByPatrol();
      break;
    }
  }

  // Route preview follows the mouse.
  if (mousePos && state.layout) {
    const L = state.layout;
    const hx = Math.floor((mousePos.x - L.ox) / L.cell);
    const hy = Math.floor((mousePos.y - L.oy) / L.cell);
    if (hx >= 0 && hy >= 0 && hx < state.maze.cols && hy < state.maze.rows) {
      state.routePreview.updateHover(state.maze, playerCell(), { x: hx, y: hy },
        passableForKeeper, dangerCells());
    } else {
      state.routePreview.updateHover(state.maze, playerCell(), null, passableForKeeper, new Set());
    }
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function toViewCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

canvas.addEventListener('mousemove', (event) => {
  mousePos = toViewCoords(event);
  if (state.phase === 'upgrade') {
    const rects = state.shop.cardRects(VIEW_W, VIEW_H);
    state.shop.hoverIndex = rects.findIndex((r) =>
      mousePos.x >= r.x && mousePos.x <= r.x + r.w && mousePos.y >= r.y && mousePos.y <= r.y + r.h);
  }
});

canvas.addEventListener('click', (event) => {
  audio.ensureStarted();
  const pos = toViewCoords(event);
  if (state.phase === 'title' || state.phase === 'finale') { startRun(); return; }
  if (state.phase === 'upgrade') {
    const rects = state.shop.cardRects(VIEW_W, VIEW_H);
    const index = rects.findIndex((r) =>
      pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h);
    if (index >= 0) chooseUpgrade(index);
    return;
  }
  if (state.phase === 'play') state.routePreview.commitWalk();
});

function chooseUpgrade(index) {
  const upgrade = state.shop.choose(index, state);
  if (!upgrade) return;
  audio.upgradeChosen();
  startDistrict(state.districtIndex + 1);
  state.phase = 'play';
  showMessage(`${upgrade.name} in hand — ${state.district.name}`);
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  audio.ensureStarted();
  if ((state.phase === 'title' || state.phase === 'finale') && key === 'enter') { startRun(); return; }
  if (state.phase === 'upgrade' && ['1', '2', '3'].includes(key)) {
    chooseUpgrade(Number(key) - 1);
    return;
  }
  if (state.phase !== 'play') return;
  if (key === ' ' && state.watchCharges > 0) {
    state.watchCharges--;
    state.tide.freeze(8);
    showMessage('The pocket watch holds the tide for 8 seconds');
    return;
  }
  if (key === 'r') { startDistrict(state.districtIndex); return; }
  if (key === 'm') {
    state.muted = !state.muted;
    if (audio.rainGain) audio.rainGain.gain.value = state.muted ? 0 : 0.05;
    return;
  }
  keysDown.add(key);
  if (key === 'arrowup' || key === 'w') tryStep(0, -1);
  else if (key === 'arrowdown' || key === 's') tryStep(0, 1);
  else if (key === 'arrowleft' || key === 'a') tryStep(-1, 0);
  else if (key === 'arrowright' || key === 'd') tryStep(1, 0);
});
window.addEventListener('keyup', (event) => keysDown.delete(event.key.toLowerCase()));

// --- Screenshot staging: deterministic mid-run states for the dossier shots.
// These are real renders of the game's own code, posed at dramatic moments.
function stageShot(name) {
  startRun();
  if (name === 'cover') {
    // District 2 high tide drama: chart half filled, patrol cone nearby, route chalked.
    state.hasBoots = true;
    startDistrict(1);
    state.phase = 'play';
    state.runSeconds = 214; state.steps = 96; state.score = 740; state.beaconsLit = 1;
    state.keysHeld = 1;
    walkRouteToward(state.maze.beacon, 0.55);
    state.tide.elapsed = state.district.tideSeconds * 0.52;
    chalkRouteTo(state.maze.beacon);
    showMessage('Patrol lantern ahead — time the crossing!');
  } else if (name === 'beacon') {
    startDistrict(0);
    state.phase = 'play';
    state.runSeconds = 118; state.steps = 54; state.score = 420;
    teleportNear(state.maze.beacon);
    state.beaconLit = true; state.beaconsLit = 1; state.score += 300;
    state.tide.elapsed = state.district.tideSeconds * 0.3;
    chalkRouteTo(state.maze.exit);
    showMessage('Beacon lit! Now reach the exit gate');
  } else if (name === 'upgrade') {
    startDistrict(0);
    state.phase = 'play';
    state.runSeconds = 176; state.steps = 88; state.score = 980; state.beaconsLit = 1;
    state.beaconLit = true;
    walkRouteToward(state.maze.exit, 0.7);
    state.tide.elapsed = state.district.tideSeconds * 0.45;
    state.phase = 'upgrade';
    state.shop.offer();
    state.shop.hoverIndex = 1;
  } else if (name === 'finale') {
    state.hasBoots = true;
    state.lanternRadius += 1.2;
    startDistrict(2);
    state.phase = 'play';
    state.runSeconds = 402; state.steps = 231; state.score = 2140; state.beaconsLit = 3;
    state.beaconLit = true;
    walkRouteToward(state.maze.exit, 0.82);
    state.tide.elapsed = state.district.tideSeconds * 0.78;
    chalkRouteTo(state.maze.exit);
    showMessage('The ferry bell rings — run!');
  }
}

function walkRouteToward(goal, fraction) {
  const route = findRoute(state.maze, state.maze.start, goal, () => true);
  if (!route) return;
  const stop = Math.max(1, Math.floor(route.length * fraction));
  for (let i = 0; i < stop; i++) {
    const cell = route[i];
    state.player = { x: cell.x, y: cell.y };
    state.chart.revealAround(cell.x, cell.y, state.lanternRadius + 2.2);
    // Chart some side alleys too, like a real exploring keeper would.
    state.chart.revealAround(cell.x + 3, cell.y - 2, state.lanternRadius + 0.8);
    state.chart.revealAround(cell.x - 3, cell.y + 2, state.lanternRadius + 0.8);
    state.chart.revealAround(cell.x + 1, cell.y + 3, state.lanternRadius + 0.8);
  }
}

function teleportNear(cell) {
  state.player = { x: cell.x, y: cell.y };
  const route = findRoute(state.maze, state.maze.start, cell, () => true) || [];
  for (const step of route) {
    state.chart.revealAround(step.x, step.y, state.lanternRadius + 1.2);
  }
  state.chart.revealAround(cell.x, cell.y, state.lanternRadius + 2);
}

function chalkRouteTo(goal) {
  state.routePreview.updateHover(state.maze, playerCell(), goal, passableForKeeper, dangerCells());
}

if (shotMode) stageShot(shotMode);
else startDistrict(0);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!shotMode) update(dt);
  else state.achievements.update(dt);

  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a121e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);

  world.draw(ctx, state, VIEW_W, VIEW_H, now / 1000);
  hud.draw(ctx, state, VIEW_W, VIEW_H);
  state.achievements.drawToasts(ctx, VIEW_W);
  if (state.phase === 'title') hud.drawTitle(ctx, state, VIEW_W, VIEW_H);
  if (state.phase === 'upgrade') {
    state.shop.draw(ctx, VIEW_W, VIEW_H, DISTRICTS[state.districtIndex + 1].name);
  }
  if (state.phase === 'finale') hud.drawFinale(ctx, state, VIEW_W, VIEW_H);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
