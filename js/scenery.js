import { DESIGN_HEIGHT as H, DESIGN_WIDTH as W, PALETTE as C } from './config.js';
import { roundRectPath, seededRandom, TAU } from './math.js';

function withAlpha(hex, alpha) {
  const clean = hex.replace('#', '');
  const value = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function gradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

function radial(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

export function paintScenery(ctx, level) {
  const random = seededRandom(1308 + level.id * 37);
  paintHull(ctx, random);
  paintDeck(ctx, random);
  paintHangingGear(ctx, random);
  paintWall(ctx, level);
  paintForeground(ctx, random);
  for (const lane of level.lanes) {
    paintTable(ctx, lane, level);
    paintRail(ctx, lane);
    paintCannon(ctx, lane);
    paintSwitchBase(ctx, lane);
    paintMirrorRig(ctx, lane);
  }
}

function paintHull(ctx, random) {
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#0b313a');
  base.addColorStop(0.34, '#07232a');
  base.addColorStop(0.72, '#051a20');
  base.addColorStop(1, '#020d11');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  const beam = ctx.createRadialGradient(W * 0.42, 120, 40, W * 0.42, 180, 900);
  beam.addColorStop(0, 'rgba(84, 186, 181, 0.18)');
  beam.addColorStop(0.4, 'rgba(30, 100, 103, 0.08)');
  beam.addColorStop(1, 'rgba(4, 18, 22, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, W, H);

  // God rays through the water above the hold.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 6; i += 1) {
    const x = 170 + i * 250 + random() * 70;
    const width = 50 + random() * 90;
    const ray = ctx.createLinearGradient(x, 0, x + 160, 620);
    ray.addColorStop(0, 'rgba(126, 236, 223, 0.12)');
    ray.addColorStop(0.55, 'rgba(76, 170, 166, 0.045)');
    ray.addColorStop(1, 'rgba(20, 70, 75, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, -20);
    ctx.lineTo(x + width, -20);
    ctx.lineTo(x + width + 220, 680);
    ctx.lineTo(x + 120, 680);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Heavy hull ribs.
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i += 1) {
    const x = -80 + i * 270;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(61, 39, 24, 0.55)' : 'rgba(45, 28, 17, 0.45)';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(x, 610);
    ctx.quadraticCurveTo(x + 140, 40, x + 380, -40);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126, 90, 52, 0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 7, 585);
    ctx.quadraticCurveTo(x + 132, 48, x + 366, -28);
    ctx.stroke();
  }
  ctx.restore();

  // Ceiling planking and joists.
  ctx.fillStyle = 'rgba(37, 23, 14, 0.82)';
  ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = 'rgba(77, 48, 27, 0.6)';
  ctx.fillRect(0, 58, W, 12);
  ctx.strokeStyle = 'rgba(150, 105, 58, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 20; x < W; x += 118) {
    ctx.beginPath();
    ctx.moveTo(x, 58);
    ctx.lineTo(x - 14, 0);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(18, 11, 6, 0.7)';
  for (let x = 90; x < W; x += 220) ctx.fillRect(x, 0, 16, 70);

  // Planked side walls.
  ctx.save();
  for (let y = 80; y < 660; y += 46) {
    ctx.fillStyle = y % 92 === 80 ? 'rgba(48, 31, 19, 0.35)' : 'rgba(37, 25, 16, 0.24)';
    ctx.fillRect(0, y, 300, 40);
    ctx.fillRect(W - 260, y, 260, 40);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.21)';
    ctx.beginPath();
    ctx.moveTo(0, y + 40);
    ctx.lineTo(300, y + 40);
    ctx.moveTo(W - 260, y + 40);
    ctx.lineTo(W, y + 40);
    ctx.stroke();
  }
  for (let i = 0; i < 22; i += 1) {
    const y = 100 + random() * 520;
    ctx.fillStyle = 'rgba(160, 120, 70, 0.12)';
    ctx.beginPath();
    ctx.arc(18 + random() * 250, y, 1.4 + random(), 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W - 18 - random() * 220, y, 1.4 + random(), 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Portholes on the port side.
  drawPorthole(ctx, 96, 212, 38);
  drawPorthole(ctx, 980, 74, 26, 0.65);
  drawPorthole(ctx, 148, 72, 23, 0.6);

  // Ladder to the upper deck.
  ctx.save();
  ctx.strokeStyle = 'rgba(112, 75, 40, 0.62)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(300, 0);
  ctx.lineTo(258, 304);
  ctx.moveTo(352, 0);
  ctx.lineTo(310, 304);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i += 1) {
    const y = 24 + i * 36;
    const lean = (y / 304) * 42;
    ctx.beginPath();
    ctx.moveTo(299 - lean, y);
    ctx.lineTo(351 - lean, y);
    ctx.stroke();
  }
  ctx.restore();

  // Back cargo silhouettes.
  ctx.fillStyle = 'rgba(10, 20, 20, 0.65)';
  ctx.beginPath();
  ctx.ellipse(560, 668, 120, 30, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 32, 30, 0.5)';
  ctx.beginPath();
  ctx.ellipse(1180, 672, 190, 26, 0, 0, TAU);
  ctx.fill();
}

function drawPorthole(ctx, x, y, r, depth = 1) {
  ctx.save();
  ctx.globalAlpha = depth;
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.7);
  glow.addColorStop(0, 'rgba(113, 229, 216, 0.18)');
  glow.addColorStop(1, 'rgba(60, 160, 158, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.7, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#031014';
  ctx.beginPath();
  ctx.arc(x, y, r + 12, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#7a5622';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(x, y, r + 7, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244, 212, 139, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x - 1, y - 1, r + 10, Math.PI * 1.05, Math.PI * 1.82);
  ctx.stroke();

  const glass = ctx.createRadialGradient(x - r * 0.28, y - r * 0.34, r * 0.1, x, y, r);
  glass.addColorStop(0, 'rgba(151, 245, 236, 0.9)');
  glass.addColorStop(0.45, 'rgba(39, 128, 137, 0.7)');
  glass.addColorStop(1, 'rgba(4, 27, 35, 0.95)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();

  // Distant fish.
  ctx.fillStyle = 'rgba(3, 18, 22, 0.48)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.2, y + r * 0.2, r * 0.32, r * 0.12, -0.25, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + r * 0.5, y + r * 0.2);
  ctx.lineTo(x + r * 0.68, y + r * 0.1);
  ctx.lineTo(x + r * 0.68, y + r * 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();

  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    ctx.fillStyle = 'rgba(244, 212, 139, 0.5)';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8), 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function paintDeck(ctx, random) {
  const deckTop = 650;
  const deck = ctx.createLinearGradient(0, deckTop, 0, H);
  deck.addColorStop(0, '#24160d');
  deck.addColorStop(0.35, '#392316');
  deck.addColorStop(1, '#1a0f08');
  ctx.fillStyle = deck;
  ctx.fillRect(0, deckTop, W, H - deckTop);

  ctx.save();
  ctx.fillStyle = 'rgba(234, 176, 92, 0.08)';
  ctx.fillRect(0, deckTop, W, 6);
  ctx.strokeStyle = 'rgba(7, 5, 3, 0.55)';
  ctx.lineWidth = 2;
  const vanishX = W / 2;
  for (let i = -10; i <= 10; i += 1) {
    const x = vanishX + i * 128;
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 62, deckTop + 8);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let band = 0; band < 6; band += 1) {
    const y = deckTop + 14 + band * band * 7 + band * 24;
    ctx.strokeStyle = 'rgba(9, 6, 4, 0.38)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i += 1) {
    const x = random() * W;
    const y = deckTop + 20 + random() * (H - deckTop - 30);
    ctx.fillStyle = random() > 0.5 ? 'rgba(0, 0, 0, 0.25)' : 'rgba(180, 130, 74, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + random() * 2.2, 0.8 + random() * 1.4, random(), 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Deck beams.
  ctx.fillStyle = 'rgba(16, 10, 6, 0.75)';
  ctx.fillRect(0, 668, W, 18);
  ctx.fillStyle = 'rgba(120, 82, 46, 0.18)';
  ctx.fillRect(0, 668, W, 2);

  // Mooring rings.
  for (const x of [220, 1380]) {
    ctx.strokeStyle = 'rgba(201, 151, 63, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, 748, 11, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(8, 13, 14, 0.8)';
    ctx.beginPath();
    ctx.arc(x, 748, 8, 0, TAU);
    ctx.fill();
  }
}

function paintHangingGear(ctx, random) {
  const ropes = [
    { x: 360, y0: 58, y1: 300, sag: 14 },
    { x: 760, y0: 58, y1: 150, sag: 8 },
    { x: 1210, y0: 58, y1: 236, sag: 12 },
    { x: 1540, y0: 58, y1: 352, sag: 18 },
  ];
  for (const rope of ropes) {
    ctx.save();
    ctx.strokeStyle = 'rgba(122, 94, 54, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rope.x, rope.y0);
    ctx.quadraticCurveTo(rope.x + rope.sag, (rope.y0 + rope.y1) / 2, rope.x, rope.y1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(196, 154, 94, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rope.x - 1.5, rope.y0);
    ctx.quadraticCurveTo(rope.x + rope.sag - 1.5, (rope.y0 + rope.y1) / 2, rope.x - 1.5, rope.y1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(201, 151, 63, 0.55)';
    ctx.beginPath();
    ctx.ellipse(rope.x, rope.y1, 7, 10, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Lantern hanging above the table.
  drawLantern(ctx, 760, 158, 0.9);

  // Chain loop in the upper right.
  ctx.save();
  ctx.strokeStyle = 'rgba(106, 107, 94, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 13; i += 1) {
    ctx.beginPath();
    ctx.ellipse(1330 + i * 2, 90 + i * 13, 5, 8, 0.35, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // Hanging tackle block.
  ctx.save();
  ctx.translate(360, 304);
  ctx.fillStyle = '#1e1710';
  roundRectPath(ctx, -19, -8, 38, 52, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 110, 61, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(201, 151, 63, 0.4)';
  ctx.beginPath();
  ctx.arc(0, 18, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0a1213';
  ctx.beginPath();
  ctx.arc(0, 18, 4, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Dust seams in the water.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i += 1) {
    const x = 300 + i * 420 + random() * 120;
    const haze = radial(ctx, x, 420, 10, 260, [
      [0, 'rgba(108, 226, 212, 0.035)'],
      [1, 'rgba(108, 226, 212, 0)'],
    ]);
    ctx.fillStyle = haze;
    ctx.fillRect(x - 260, 160, 520, 520);
  }
  ctx.restore();
}

function drawLantern(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const glow = radial(ctx, 0, 22, 4, 130, [
    [0, 'rgba(255, 200, 92, 0.3)'],
    [0.4, 'rgba(255, 170, 60, 0.08)'],
    [1, 'rgba(255, 150, 40, 0)'],
  ]);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 22, 130, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = 'rgba(201, 151, 63, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(0, -4);
  ctx.stroke();
  ctx.fillStyle = '#342316';
  roundRectPath(ctx, -17, -6, 34, 12, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 193, 92, 0.82)';
  ctx.beginPath();
  ctx.moveTo(-14, 5);
  ctx.lineTo(14, 5);
  ctx.lineTo(9, 38);
  ctx.lineTo(-9, 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 247, 201, 0.9)';
  ctx.beginPath();
  ctx.ellipse(0, 21, 4, 10, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#876027';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-11, 6);
  ctx.lineTo(-8, 37);
  ctx.moveTo(11, 6);
  ctx.lineTo(8, 37);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 37);
  ctx.stroke();
  ctx.fillStyle = '#3a2718';
  ctx.beginPath();
  ctx.ellipse(0, 42, 12, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function paintWall(ctx, level) {
  const wall = level.wall;
  const r = 10;
  ctx.save();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 45;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#1a231f';
  roundRectPath(ctx, wall.x, wall.y, wall.w, wall.h, r);
  ctx.fill();
  ctx.restore();

  // Bronze frame.
  const frameGrad = gradient(ctx, wall.x, wall.y, wall.x + wall.w, wall.y + wall.h, [
    [0, '#8f6a2f'],
    [0.25, '#d3a650'],
    [0.5, '#6e4d20'],
    [0.75, '#c09240'],
    [1, '#5c3f1d'],
  ]);
  ctx.fillStyle = frameGrad;
  roundRectPath(ctx, wall.x, wall.y, wall.w, wall.h, r);
  ctx.fill();

  ctx.fillStyle = '#d9c294';
  ctx.globalAlpha = 0.16;
  roundRectPath(ctx, wall.x + 5, wall.y + 4, wall.w - 10, 4, 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const inner = { x: wall.x + 17, y: wall.y + 17, w: wall.w - 34, h: wall.h - 34 };
  const plate = ctx.createLinearGradient(inner.x, inner.y, inner.x + inner.w * 0.5, inner.y + inner.h);
  plate.addColorStop(0, '#173a3c');
  plate.addColorStop(0.38, '#0f2b2e');
  plate.addColorStop(0.72, '#0a2225');
  plate.addColorStop(1, '#07191c');
  ctx.fillStyle = plate;
  roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, 5);
  ctx.fill();

  // Faint chiselled grid.
  ctx.save();
  roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, 5);
  ctx.clip();
  ctx.strokeStyle = 'rgba(121, 189, 178, 0.06)';
  ctx.lineWidth = 1;
  for (let x = inner.x + 30; x < inner.x + inner.w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, inner.y);
    ctx.lineTo(x, inner.y + inner.h);
    ctx.stroke();
  }
  for (let y = inner.y + 26; y < inner.y + inner.h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(inner.x, y);
    ctx.lineTo(inner.x + inner.w, y);
    ctx.stroke();
  }

  // Age cracks and water stains.
  const random = seededRandom(88 + level.id);
  ctx.strokeStyle = 'rgba(2, 8, 9, 0.38)';
  for (let i = 0; i < 9; i += 1) {
    let x = inner.x + random() * inner.w;
    let y = inner.y + random() * inner.h;
    ctx.lineWidth = 0.8 + random() * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s += 1) {
      x += (random() - 0.5) * 55;
      y += 14 + random() * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 4; i += 1) {
    const sx = inner.x + random() * inner.w;
    const sy = inner.y + random() * inner.h * 0.6;
    const stain = radial(ctx, sx, sy, 6, 110, [
      [0, 'rgba(52, 104, 94, 0.12)'],
      [1, 'rgba(52, 104, 94, 0)'],
    ]);
    ctx.fillStyle = stain;
    ctx.fillRect(sx - 110, sy - 110, 220, 220);
  }

  // Coral / verdigris along the bottom.
  ctx.fillStyle = 'rgba(55, 100, 77, 0.16)';
  for (let i = 0; i < 14; i += 1) {
    const x = inner.x + random() * inner.w;
    const y = inner.y + inner.h - random() * 45;
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + random() * 28, 4 + random() * 9, random() * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Rivets around the frame.
  for (let x = wall.x + 26; x < wall.x + wall.w - 10; x += 48) {
    drawRivet(ctx, x, wall.y + 9);
    drawRivet(ctx, x, wall.y + wall.h - 9);
  }
  for (let y = wall.y + 32; y < wall.y + wall.h - 16; y += 48) {
    drawRivet(ctx, wall.x + 9, y);
    drawRivet(ctx, wall.x + wall.w - 9, y);
  }

  // Corner brackets.
  drawCornerBracket(ctx, wall.x + 8, wall.y + 8, 1, 1);
  drawCornerBracket(ctx, wall.x + wall.w - 8, wall.y + 8, -1, 1);
  drawCornerBracket(ctx, wall.x + 8, wall.y + wall.h - 8, 1, -1);
  drawCornerBracket(ctx, wall.x + wall.w - 8, wall.y + wall.h - 8, -1, -1);

  // Wall plaque.
  const plaqueW = Math.min(wall.w - 150, 360);
  const plaqueX = wall.x + wall.w / 2 - plaqueW / 2;
  ctx.fillStyle = 'rgba(14, 35, 37, 0.92)';
  roundRectPath(ctx, plaqueX, wall.y + 27, plaqueW, 30, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(244, 212, 139, 0.72)';
  ctx.font = '10px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(level.id === 1 ? 'G I A N T   T R A C I N G   W A L L' : 'T H E   S P L I T   P L A T E S', wall.x + wall.w / 2, wall.y + 43);

  // Sconces.
  drawSconce(ctx, wall.x + 26, wall.y + wall.h / 2);
  drawSconce(ctx, wall.x + wall.w - 26, wall.y + wall.h / 2);

  // Divider between split lanes.
  if (level.lanes.length > 1) {
    const dividerY = (level.lanes[0].targetCenter.y + level.lanes[1].targetCenter.y) / 2;
    const div = gradient(ctx, wall.x, dividerY, wall.x + wall.w, dividerY, [
      [0, 'rgba(201, 151, 63, 0.1)'],
      [0.5, 'rgba(201, 151, 63, 0.65)'],
      [1, 'rgba(201, 151, 63, 0.1)'],
    ]);
    ctx.fillStyle = div;
    ctx.fillRect(wall.x + 20, dividerY - 2, wall.w - 40, 4);
    ctx.fillStyle = 'rgba(6, 20, 22, 0.65)';
    ctx.fillRect(wall.x + 20, dividerY + 2, wall.w - 40, 3);
  }

  // Per-lane target plate glow.
  for (const lane of level.lanes) {
    const bbox = lane.targetPoints.reduce(
      (acc, p) => ({
        minX: Math.min(acc.minX, p.x),
        maxX: Math.max(acc.maxX, p.x),
        minY: Math.min(acc.minY, p.y),
        maxY: Math.max(acc.maxY, p.y),
      }),
      { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
    );
    const pad = 30;
    const px = bbox.minX - pad;
    const py = bbox.minY - pad;
    const pw = bbox.maxX - bbox.minX + pad * 2;
    const ph = bbox.maxY - bbox.minY + pad * 2;
    const halo = radial(ctx, px + pw / 2, py + ph / 2, 20, Math.max(pw, ph) * 0.8, [
      [0, withAlpha(lane.accent, 0.055)],
      [1, withAlpha(lane.accent, 0)],
    ]);
    ctx.fillStyle = halo;
    ctx.fillRect(px - 40, py - 40, pw + 80, ph + 80);

    ctx.strokeStyle = withAlpha(lane.accent, 0.14);
    ctx.lineWidth = 1;
    roundRectPath(ctx, px, py, pw, ph, 4);
    ctx.stroke();

    ctx.fillStyle = withAlpha(lane.accent, 0.6);
    ctx.font = '9px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(lane.wallLabel, px + 4, py - 10);
  }

  // Bottom ledge.
  ctx.fillStyle = gradient(ctx, wall.x, wall.y + wall.h - 18, wall.x, wall.y + wall.h, [
    [0, '#6e4d20'],
    [1, '#2b1d0e'],
  ]);
  ctx.fillRect(wall.x + 10, wall.y + wall.h - 14, wall.w - 20, 8);
  ctx.restore();
}

function drawSconce(ctx, x, y) {
  ctx.save();
  const glow = radial(ctx, x, y - 16, 4, 72, [
    [0, 'rgba(255, 190, 88, 0.2)'],
    [1, 'rgba(255, 140, 40, 0)'],
  ]);
  ctx.fillStyle = glow;
  ctx.fillRect(x - 72, y - 88, 144, 144);
  ctx.fillStyle = '#5a3d20';
  roundRectPath(ctx, x - 4, y - 6, 8, 26, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 188, 92, 0.75)';
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 20);
  ctx.quadraticCurveTo(x, y - 42, x + 8, y - 20);
  ctx.quadraticCurveTo(x, y - 10, x - 8, y - 20);
  ctx.fill();
  ctx.restore();
}

function drawRivet(ctx, x, y) {
  ctx.fillStyle = 'rgba(52, 35, 16, 0.8)';
  ctx.beginPath();
  ctx.arc(x, y, 2.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 212, 139, 0.5)';
  ctx.beginPath();
  ctx.arc(x - 0.7, y - 0.7, 1.1, 0, TAU);
  ctx.fill();
}

function drawCornerBracket(ctx, x, y, sx, sy) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.fillStyle = 'rgba(201, 151, 63, 0.5)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(36, 0);
  ctx.lineTo(36, 5);
  ctx.lineTo(10, 5);
  ctx.lineTo(5, 10);
  ctx.lineTo(5, 36);
  ctx.lineTo(0, 36);
  ctx.closePath();
  ctx.fill();
  drawRivet(ctx, 9, 9);
  ctx.restore();
}

function paintTable(ctx, lane, level) {
  const table = lane.table;
  const board = lane.board;
  ctx.save();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  const wood = gradient(ctx, table.x, table.y, table.x + table.w, table.y + table.h, [
    [0, '#5c3c22'],
    [0.4, '#452b18'],
    [1, '#2c1a0f'],
  ]);
  ctx.fillStyle = wood;
  roundRectPath(ctx, table.x, table.y, table.w, table.h, 6);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Table legs and apron.
  const legW = 12;
  ctx.fillStyle = '#2a190e';
  ctx.fillRect(table.x + 12, table.y + table.h - 6, legW, (level.id === 1 ? 70 : 38));
  ctx.fillRect(table.x + table.w - 24, table.y + table.h - 6, legW, (level.id === 1 ? 70 : 38));
  ctx.fillStyle = 'rgba(126, 86, 48, 0.3)';
  ctx.fillRect(table.x + 8, table.y + table.h - 9, table.w - 16, 4);

  // Parchment board.
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  const paper = ctx.createLinearGradient(board.x, board.y, board.x + board.w, board.y + board.h);
  paper.addColorStop(0, '#e6d9b5');
  paper.addColorStop(0.45, '#d8c69a');
  paper.addColorStop(1, '#b9a274');
  ctx.fillStyle = paper;
  roundRectPath(ctx, board.x, board.y, board.w, board.h, 3);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  ctx.save();
  roundRectPath(ctx, board.x, board.y, board.w, board.h, 3);
  ctx.clip();

  // Fiber flecks.
  const random = seededRandom(level.id * 19 + lane.blueprintCenter.x);
  for (let i = 0; i < 110; i += 1) {
    const x = board.x + random() * board.w;
    const y = board.y + random() * board.h;
    ctx.fillStyle = random() > 0.5 ? 'rgba(90, 70, 38, 0.08)' : 'rgba(255, 255, 240, 0.08)';
    ctx.fillRect(x, y, 1 + random() * 5, 1);
  }
  const shade = radial(ctx, board.x + board.w * 0.2, board.y + board.h * 0.12, 10, board.w * 0.9, [
    [0, 'rgba(255, 252, 232, 0.24)'],
    [0.6, 'rgba(255, 248, 220, 0.04)'],
    [1, 'rgba(75, 56, 25, 0.22)'],
  ]);
  ctx.fillStyle = shade;
  ctx.fillRect(board.x, board.y, board.w, board.h);

  // Ruled grid.
  ctx.strokeStyle = 'rgba(58, 80, 80, 0.12)';
  ctx.lineWidth = 0.8;
  const gridSize = 22;
  for (let x = board.x + gridSize; x < board.x + board.w; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, board.y + 6);
    ctx.lineTo(x, board.y + board.h - 6);
    ctx.stroke();
  }
  for (let y = board.y + gridSize; y < board.y + board.h; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(board.x + 6, y);
    ctx.lineTo(board.x + board.w - 6, y);
    ctx.stroke();
  }

  // Compass rose in the corner.
  const cx = board.x + 26;
  const cy = board.y + 26;
  ctx.strokeStyle = 'rgba(42, 74, 76, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
    ctx.stroke();
  }
  ctx.fillStyle = withAlpha(lane.accent, 0.35);
  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, TAU);
  ctx.fill();

  // Title strip and ratio stamp.
  ctx.fillStyle = 'rgba(30, 58, 61, 0.7)';
  ctx.font = '9px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`MINIATURE COPY · ${lane.blueprintLabel}`, board.x + 46, board.y + 12);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(30, 58, 61, 0.55)';
  ctx.font = '9px "Cascadia Code", Consolas, monospace';
  ctx.fillText(`RATIO ×${lane.ratio}`, board.x + board.w - 12, board.y + board.h - 20);

  // Border lines.
  ctx.strokeStyle = 'rgba(42, 62, 60, 0.28)';
  ctx.strokeRect(board.x + 7.5, board.y + 7.5, board.w - 15, board.h - 15);
  ctx.restore();

  // Brass corner brackets.
  const corners = [
    [board.x, board.y, 1, 1],
    [board.x + board.w, board.y, -1, 1],
    [board.x, board.y + board.h, 1, -1],
    [board.x + board.w, board.y + board.h, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.fillStyle = '#b98a3f';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(17, 0);
    ctx.lineTo(17, 3);
    ctx.lineTo(3, 3);
    ctx.lineTo(3, 17);
    ctx.lineTo(0, 17);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Inkwell and stylus rest.
  ctx.fillStyle = '#101e1d';
  ctx.beginPath();
  ctx.ellipse(board.x + board.w - 24, board.y + 26, 8, 5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(board.x + board.w - 24, board.y + 26, 8, 5, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160, 112, 51, 0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(board.x + 18, board.y + board.h - 12);
  ctx.lineTo(board.x + 54, board.y + board.h - 12);
  ctx.stroke();

  // Brass nameplate on the table apron.
  ctx.fillStyle = 'rgba(24, 17, 9, 0.8)';
  roundRectPath(ctx, table.x + table.w / 2 - 56, table.y + table.h - 12, 112, 22, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = withAlpha(lane.accent, 0.8);
  ctx.font = '9px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lane.shortName, table.x + table.w / 2, table.y + table.h);
  ctx.restore();
}

function paintRail(ctx, lane) {
  const c = lane.ballast;
  const y = c.railY;
  const fromX = 168;
  const toX = 1552;
  ctx.save();

  // Sleepers.
  ctx.fillStyle = 'rgba(28, 19, 12, 0.75)';
  for (let x = fromX; x < toX; x += 86) {
    roundRectPath(ctx, x, y - 7, 38, 16, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(144, 104, 62, 0.14)';
    ctx.fillRect(x + 3, y - 5, 32, 1.5);
    ctx.fillStyle = 'rgba(28, 19, 12, 0.75)';
  }

  // Iron rail.
  ctx.fillStyle = gradient(ctx, 0, y - 5, 0, y + 5, [
    [0, '#8d8b7f'],
    [0.35, '#4a4c47'],
    [0.7, '#282c2a'],
    [1, '#101413'],
  ]);
  ctx.fillRect(fromX, y - 5, toX - fromX, 10);
  ctx.fillStyle = 'rgba(255, 238, 190, 0.18)';
  ctx.fillRect(fromX, y - 5, toX - fromX, 1.5);

  // Warning chevrons near the lanes.
  const left = lane.table.x - 30;
  const right = lane.table.x + lane.table.w + 30;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, y - 7, right - left, 14);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 150, 70, 0.12)';
  ctx.fillRect(left, y - 7, right - left, 14);
  ctx.strokeStyle = 'rgba(255, 154, 70, 0.22)';
  ctx.lineWidth = 5;
  for (let x = left - 40; x < right + 40; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, y + 9);
    ctx.lineTo(x + 18, y - 9);
    ctx.stroke();
  }
  ctx.restore();

  // Rivets along the rail.
  for (let x = fromX + 30; x < toX; x += 120) {
    drawRivet(ctx, x, y + 1);
  }

  // Rail label.
  ctx.fillStyle = 'rgba(255, 180, 100, 0.5)';
  ctx.font = '8px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${lane.shortName} BALLAST RAIL`, fromX + 4, y - 14);
  ctx.restore();
}

function paintCannon(ctx, lane) {
  const c = lane.ballast;
  const y = c.railY;
  const x = 1558;

  ctx.save();
  // Carriage.
  ctx.fillStyle = '#3a2516';
  roundRectPath(ctx, x - 44, y - 24, 62, 34, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wheels.
  for (const wx of [x - 34, x - 4]) {
    ctx.fillStyle = '#20150c';
    ctx.beginPath();
    ctx.arc(wx, y + 16, 15, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 100, 55, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, y + 16, 15, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140, 100, 55, 0.4)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      ctx.beginPath();
      ctx.moveTo(wx, y + 16);
      ctx.lineTo(wx + Math.cos(a) * 12, y + 16 + Math.sin(a) * 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#6f5228';
    ctx.beginPath();
    ctx.arc(wx, y + 16, 3, 0, TAU);
    ctx.fill();
  }

  // Barrel.
  const barrel = gradient(ctx, 0, y - 16, 0, y + 4, [
    [0, '#4d514c'],
    [0.4, '#252a28'],
    [1, '#0c1110'],
  ]);
  ctx.fillStyle = barrel;
  roundRectPath(ctx, x - 100, y - 18, 78, 23, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 190, 168, 0.16)';
  roundRectPath(ctx, x - 96, y - 16, 70, 4, 3);
  ctx.fill();
  ctx.fillStyle = '#7e5a28';
  ctx.fillRect(x - 94, y - 19, 5, 25);
  ctx.fillRect(x - 30, y - 19, 5, 25);
  ctx.fillStyle = '#05090a';
  ctx.beginPath();
  ctx.ellipse(x - 101, y - 7, 4, 10, 0, 0, TAU);
  ctx.fill();

  // Rope loops.
  ctx.strokeStyle = 'rgba(170, 137, 84, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 28, y + 7);
  ctx.quadraticCurveTo(x - 20, y + 24, x - 6, y + 8);
  ctx.stroke();
  ctx.restore();
}

function paintSwitchBase(ctx, lane) {
  const { x, y } = lane.switch;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = gradient(ctx, x, y - 20, x, y + 22, [
    [0, '#24474a'],
    [1, '#0c2327'],
  ]);
  roundRectPath(ctx, x - 31, y - 17, 62, 39, 4);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = 'rgba(233, 215, 173, 0.5)';
  ctx.font = '7px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(lane.switch.label, x, y + 11);

  for (const dx of [-23, 23]) {
    drawRivet(ctx, x + dx, y - 11);
    drawRivet(ctx, x + dx, y + 15);
  }

  // Lever pivot plate.
  ctx.fillStyle = '#0a1719';
  ctx.beginPath();
  ctx.arc(x, y - 2, 9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 212, 139, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function paintMirrorRig(ctx, lane) {
  const { x, y } = lane.mirror;
  ctx.save();
  // Chains from the ceiling.
  ctx.strokeStyle = 'rgba(112, 104, 84, 0.5)';
  ctx.lineWidth = 2;
  for (const dx of [-38, 38]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.7, 66);
    ctx.quadraticCurveTo(x + dx * 0.8, y - 120, x + dx, y - 58);
    ctx.stroke();
    for (let yy = 84; yy < y - 60; yy += 16) {
      ctx.beginPath();
      ctx.ellipse(x + dx * 0.8, yy, 3, 5, 0.2, 0, TAU);
      ctx.stroke();
    }
  }

  // Backplate / gimbal.
  ctx.fillStyle = 'rgba(10, 25, 27, 0.85)';
  ctx.beginPath();
  ctx.arc(x, y, 54, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(102, 76, 35, 0.8)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(x, y, 52, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 57, 0, TAU);
  ctx.stroke();

  // Tick marks around the gimbal.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const r0 = 61;
    const r1 = i % 2 === 0 ? 67 : 64;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 212, 139, 0.5)' : 'rgba(244, 212, 139, 0.2)';
    ctx.lineWidth = i % 2 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Hanging counterweight.
  ctx.strokeStyle = 'rgba(112, 104, 84, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y + 55);
  ctx.lineTo(x, y + 80);
  ctx.stroke();
  ctx.fillStyle = '#5c4522';
  ctx.beginPath();
  ctx.arc(x, y + 87, 8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 212, 139, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Pedestal label.
  ctx.fillStyle = 'rgba(201, 151, 63, 0.35)';
  ctx.font = '7px "Cascadia Code", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PROJECTION GATE', x, y + 106);
  ctx.restore();
}

function paintForeground(ctx, random) {
  // Barrels.
  drawBarrel(ctx, 132, 806, 46);
  drawBarrel(ctx, 202, 838, 38);
  drawBarrel(ctx, 1470, 802, 40);

  // Crates.
  ctx.save();
  ctx.translate(1372, 768);
  ctx.rotate(-0.06);
  ctx.fillStyle = '#3d2a18';
  roundRectPath(ctx, -40, -34, 80, 68, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 105, 58, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-40, -34);
  ctx.lineTo(40, 34);
  ctx.moveTo(40, -34);
  ctx.lineTo(-40, 34);
  ctx.stroke();
  ctx.restore();

  // Coiled rope.
  ctx.save();
  ctx.strokeStyle = 'rgba(139, 108, 63, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.ellipse(360, 838, 45 - i * 8, 14 - i * 2, 0.1, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // Seaweed / kelp at the edges.
  ctx.save();
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 11; i += 1) {
    const x = i < 6 ? 10 + random() * 120 : W - 10 - random() * 120;
    const y = 780 + random() * 100;
    const h = 50 + random() * 130;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(92, 143, 97, 0.7)' : 'rgba(52, 107, 84, 0.6)';
    ctx.lineWidth = 3 + random() * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (random() - 0.5) * 50, y - h * 0.5, x + (random() - 0.5) * 34, y - h);
    ctx.stroke();
  }
  ctx.restore();

  // Foreground anchors.
  drawAnchor(ctx, 58, 742, 0.9);

  // Ambient floor glow reflection.
  const floorGlow = radial(ctx, 1100, 790, 20, 400, [
    [0, 'rgba(88, 214, 202, 0.06)'],
    [1, 'rgba(88, 214, 202, 0)'],
  ]);
  ctx.fillStyle = floorGlow;
  ctx.fillRect(700, 640, 800, 260);
}

function drawBarrel(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  const body = gradient(ctx, -r, 0, r, 0, [
    [0, '#25180e'],
    [0.35, '#5a3a20'],
    [0.7, '#3b2615'],
    [1, '#1b1109'],
  ]);
  ctx.fillStyle = body;
  roundRectPath(ctx, -r, -r * 1.15, r * 2, r * 2.3, r * 0.45);
  ctx.fill();
  ctx.strokeStyle = 'rgba(17, 17, 14, 0.9)';
  ctx.lineWidth = 3;
  for (const oy of [-r * 0.7, 0, r * 0.7]) {
    ctx.beginPath();
    ctx.moveTo(-r + 1, oy);
    ctx.lineTo(r - 1, oy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(151, 113, 65, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -r * 1.15, r, r * 0.26, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawAnchor(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.18);
  ctx.strokeStyle = 'rgba(64, 66, 59, 0.8)';
  ctx.fillStyle = 'rgba(57, 59, 53, 0.8)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(0, 44);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 46, 30, Math.PI * 1.15, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20, -30);
  ctx.lineTo(20, -30);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -50, 7, 0, TAU);
  ctx.stroke();
  ctx.restore();
}
