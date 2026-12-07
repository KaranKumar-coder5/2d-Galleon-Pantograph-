import { catmullRom, pathLength } from './math.js';
import { Pantograph } from './pantograph.js';

const CRESCENT = [
  { x: -46, y: 34 },
  { x: -58, y: 6 },
  { x: -46, y: -28 },
  { x: -12, y: -47 },
  { x: 26, y: -40 },
  { x: 52, y: -14 },
  { x: 48, y: 16 },
  { x: 27, y: 39 },
];

const TRIDENT = [
  { x: -58, y: -38 },
  { x: -30, y: -12 },
  { x: -52, y: 12 },
  { x: -26, y: 12 },
  { x: -14, y: 42 },
  { x: 0, y: 12 },
  { x: 14, y: 42 },
  { x: 26, y: 12 },
  { x: 52, y: 12 },
  { x: 30, y: -12 },
  { x: 58, y: -38 },
];

const WAVE_SIGIL = [
  { x: -66, y: 30 },
  { x: -52, y: -4 },
  { x: -26, y: -28 },
  { x: 4, y: -34 },
  { x: 32, y: -20 },
  { x: 46, y: 4 },
  { x: 38, y: 28 },
  { x: 18, y: 40 },
  { x: -2, y: 34 },
  { x: -12, y: 20 },
  { x: -3, y: 9 },
];

function makeLane(definition) {
  const pantograph = new Pantograph({
    anchor: definition.anchor,
    ratio: definition.ratio,
  });
  const localPoints = catmullRom(definition.controls, 26, false);
  const blueprintPoints = localPoints.map((p) => ({
    x: definition.blueprintCenter.x + p.x,
    y: definition.blueprintCenter.y + p.y,
  }));
  const targetPoints = blueprintPoints.map((p) => pantograph.map(p));
  const coveragePoints = blueprintPoints.filter((_, i) => i % 2 === 0);
  if (coveragePoints[coveragePoints.length - 1] !== blueprintPoints[blueprintPoints.length - 1]) {
    coveragePoints.push(blueprintPoints[blueprintPoints.length - 1]);
  }

  const board = {
    x: definition.table.x + 16,
    y: definition.table.y + 14,
    w: definition.table.w - 32,
    h: definition.table.h - 28,
  };

  return {
    ...definition,
    pantograph,
    blueprintPoints,
    targetPoints,
    coveragePoints,
    start: blueprintPoints[0],
    end: blueprintPoints[blueprintPoints.length - 1],
    targetStart: targetPoints[0],
    targetEnd: targetPoints[targetPoints.length - 1],
    blueprintLength: pathLength(blueprintPoints),
    targetLength: pathLength(targetPoints),
    board,
    drawZone: {
      x: board.x + 6,
      y: board.y + 6,
      w: board.w - 12,
      h: board.h - 12,
    },
    targetCenter: pantograph.map(definition.blueprintCenter),
  };
}

const LEVEL_DEFINITIONS = [
  {
    id: 1,
    tag: 'DECK I',
    difficulty: 'TUTORIAL',
    name: 'The Measured Hold',
    subtitle: 'A single engraving, a single gate.',
    objective: 'Trace the Wave Sigil onto the giant wall and keep the hold from flooding.',
    timeLimit: 110,
    ballastStart: null,
    pressureRate: 0.5,
    relief: 12,
    wall: { x: 948, y: 78, w: 584, h: 562 },
    intro: [
      'The brass tracers are linked by a pantograph. Small movements become giant engravings.',
      'The mirror gate in the middle of the deck must sit at a diagonal angle to let your projection through.',
      'Ballast is locked at first. Once you begin drawing, the iron will start rolling.',
    ],
    guide: {
      drag: 'Drag the glowing brass tracer along the miniature blueprint.',
      mirror: 'Projection blocked — click the brass MIRROR switch to rotate its glass 45°.',
      open: 'Mirror open. Every move of your tracer is amplified onto the wall.',
      ballast: 'BALLAST RELEASED — lift your drag to step clear of the iron.',
      low: 'The hold is flooding. Finish before the ballast pressure reaches 100%.',
    },
    lanes: [
      {
        id: 'wave',
        name: 'Wave Sigil',
        shortName: 'WAVE',
        accent: '#6df3e4',
        accentSoft: '#a9fbf1',
        wallLabel: 'GIANT ENGRAVING',
        ratio: 2.7,
        anchor: { x: 130, y: 630 },
        blueprintCenter: { x: 540, y: 526 },
        controls: WAVE_SIGIL,
        table: { x: 405, y: 406, w: 270, h: 240 },
        mirror: { x: 900, y: 386, initialAngle: 0 },
        switch: { x: 766, y: 606, label: 'MIRROR' },
        ballast: {
          railY: 584,
          fromX: 1544,
          toX: -90,
          speed: 302,
          interval: 4.9,
          warning: 1.25,
          ballRadius: 22,
          handleRadius: 16,
          startDelay: 0,
          startDirection: -1,
        },
        blueprintLabel: 'SIGIL · WAVE',
      },
    ],
  },
  {
    id: 2,
    tag: 'DECK II',
    difficulty: 'DUAL TARGET',
    name: 'The Split Lanes',
    subtitle: 'Two gates. Two sigils. One rising tide.',
    objective: 'Complete both lane sigils while the cannon ballast rolls through the split lanes.',
    timeLimit: 155,
    ballastStart: 3.5,
    pressureRate: 0.82,
    relief: 16,
    wall: { x: 965, y: 68, w: 570, h: 668 },
    intro: [
      'The hold is split into two lanes. Each lane owns its own pantograph, mirror and switch.',
      'Both gates begin blocked. Set each mirror to a diagonal before you trace.',
      'The iron rolls more often through both lanes. Toggle, trace, and lift to dodge.',
    ],
    guide: {
      drag: 'Grab either tracer and follow its ink line.',
      mirror: 'A mirror is blocked — click its switch to rotate 45°.',
      open: 'Both beams are open. Complete the brighter target first.',
      ballast: 'BALLAST ROLLING — release your drag to clear the rail.',
      low: 'Pressure is critical. Complete a sigil to vent ballast.',
    },
    lanes: [
      {
        id: 'port',
        name: 'Port Sigil',
        shortName: 'PORT',
        accent: '#6df3e4',
        accentSoft: '#b6fdf5',
        wallLabel: 'PORT PLATE',
        ratio: 3,
        anchor: { x: 280, y: 250 },
        blueprintCenter: { x: 600, y: 250 },
        controls: CRESCENT,
        table: { x: 468, y: 148, w: 264, h: 204 },
        mirror: { x: 910, y: 250, initialAngle: 90 },
        switch: { x: 790, y: 350, label: 'PORT MIRROR' },
        ballast: {
          railY: 325,
          fromX: 1544,
          toX: -90,
          speed: 344,
          interval: 4.2,
          warning: 0.95,
          ballRadius: 22,
          handleRadius: 16,
          startDelay: 0.4,
          startDirection: -1,
        },
        blueprintLabel: 'SIGIL · CRESCENT',
      },
      {
        id: 'starboard',
        name: 'Starboard Sigil',
        shortName: 'STARBOARD',
        accent: '#ffc65c',
        accentSoft: '#ffe4a8',
        wallLabel: 'STARBOARD PLATE',
        ratio: 3,
        anchor: { x: 280, y: 560 },
        blueprintCenter: { x: 600, y: 560 },
        controls: TRIDENT,
        table: { x: 468, y: 458, w: 264, h: 204 },
        mirror: { x: 910, y: 560, initialAngle: 270 },
        switch: { x: 790, y: 624, label: 'STBD MIRROR' },
        ballast: {
          railY: 633,
          fromX: 1544,
          toX: -90,
          speed: 344,
          interval: 4.2,
          warning: 0.95,
          ballRadius: 22,
          handleRadius: 16,
          startDelay: 2.4,
          startDirection: -1,
        },
        blueprintLabel: 'SIGIL · TRIDENT',
      },
    ],
  },
];

export const LEVELS = LEVEL_DEFINITIONS;

export function materializeLevel(index) {
  const definition = LEVEL_DEFINITIONS[index];
  if (!definition) throw new Error(`Unknown level index: ${index}`);
  return {
    ...definition,
    index,
    lanes: definition.lanes.map(makeLane),
  };
}

export function levelCount() {
  return LEVEL_DEFINITIONS.length;
}

export function wallContainsPoints(wall, points, margin = 0) {
  return points.every(
    (p) =>
      p.x >= wall.x + margin &&
      p.x <= wall.x + wall.w - margin &&
      p.y >= wall.y + margin &&
      p.y <= wall.y + wall.h - margin,
  );
}
