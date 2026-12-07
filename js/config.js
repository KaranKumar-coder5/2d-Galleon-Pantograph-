export const DESIGN_WIDTH = 1600;
export const DESIGN_HEIGHT = 900;

export const STORAGE_KEYS = {
  best: 'g1308.best',
  unlocked: 'g1308.unlocked',
  cleared: 'g1308.cleared',
  muted: 'g1308.muted',
};

export const PALETTE = {
  abyss: '#04141a',
  deep: '#08262e',
  deepLight: '#0d3c45',
  timber: '#3a2418',
  timberLight: '#5c3a24',
  timberDark: '#21140d',
  brass: '#c9973f',
  brassLight: '#f4d48b',
  brassDark: '#7a5622',
  parchment: '#e9d7ad',
  parchmentDark: '#c4ad7e',
  ink: '#17323a',
  cyan: '#6df3e4',
  cyanSoft: '#9ff8ee',
  amber: '#ffc65c',
  coral: '#ff7a59',
  red: '#ff5a4d',
  green: '#8be28b',
  violet: '#b58cff',
  water: '#0b4b59',
  white: '#f7f2e2',
};

export const TRACE = {
  tolerance: 12,
  sampleSpacing: 3.2,
  engageRadius: 20,
  grabRadius: 62,
  requiredCoverage: 0.85,
  requiredPrecision: 0.56,
  accuracyWeights: { coverage: 0.65, precision: 0.35 },
};

export const SCORE = {
  targetBase: 1500,
  timeBonusPerSecond: 6,
  untouchedBonus: 300,
  completionBonus: 250,
};

export const VIEW = {
  pressureLoss: 100,
  stunSeconds: 1.15,
  shakeDecay: 5.2,
  hintCooldown: 2.4,
};

export function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export function formatClock(seconds) {
  const safe = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
