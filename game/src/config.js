// Lantern Keeper of Fog Harbor — district definitions, palette and tuning.
// One rainy night, three harbor districts between the keeper and the last ferry:
// the Fish Market, the Shipyard, and Beacon Cliff. The tide is coming in.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const DISTRICTS = [
  {
    id: 'fish-market',
    name: 'District 1 · Fish Market',
    story: 'Rain hammers the awnings. Light the market beacon, then slip to the east gate.',
    cols: 21, rows: 13,
    patrols: 1, doors: 1, oilFlasks: 3,
    tideSeconds: 150, seedSalt: 101,
    wall: '#4d6f92', wallTop: '#8fb4d6', floor: '#12202e', floorAlt: '#162838',
    accent: '#ffb454',
  },
  {
    id: 'shipyard',
    name: 'District 2 · The Shipyard',
    story: 'Hull ribs loom in the fog. The patrol boats sweep their lanterns between the keels.',
    cols: 25, rows: 15,
    patrols: 2, doors: 2, oilFlasks: 4,
    tideSeconds: 165, seedSalt: 202,
    wall: '#546e8f', wallTop: '#93b4d4', floor: '#111f2d', floorAlt: '#152737',
    accent: '#ffd166',
  },
  {
    id: 'beacon-cliff',
    name: 'District 3 · Beacon Cliff',
    story: 'The last beacon, the last ferry. The tide is at the steps — run the cliff alleys home.',
    cols: 29, rows: 17,
    patrols: 3, doors: 2, oilFlasks: 5,
    tideSeconds: 180, seedSalt: 303,
    wall: '#47688a', wallTop: '#84a9c9', floor: '#0f1d2a', floorAlt: '#132635',
    accent: '#ffe29a',
  },
];

export const PALETTE = {
  ink: '#eaf2f8',
  dim: '#9db8cc',
  gold: '#ffc857',
  beacon: '#ffd166',
  exit: '#7bf1a8',
  danger: '#ff6b6b',
  water: '#2e86ab',
  panel: 'rgba(10, 22, 36, 0.88)',
  panelEdge: 'rgba(148, 196, 228, 0.45)',
};

export const TUNING = {
  playerCellsPerSecond: 5.2,
  wadingSpeedFactor: 0.45,
  lanternRadiusCells: 3.4,
  patrolCellsPerSecond: 2.1,
  patrolConeCells: 3.6,
  caughtTimePenaltySeconds: 15,
  oilScore: 40,
  beaconScore: 300,
  districtScore: 500,
  keyScore: 60,
};

// Deterministic RNG so a seed always builds the same harbor (screenshots, replays).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
