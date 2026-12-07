export const TAU = Math.PI * 2;

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function clamp01(value) {
  return clamp(value, 0, 1);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function hypot(dx, dy) {
  return Math.sqrt(dx * dx + dy * dy);
}

export function dist(ax, ay, bx, by) {
  return hypot(ax - bx, ay - by);
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

export function moveTowards(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return function random() {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function catmullRom(points, samplesPerSegment = 22, closed = false) {
  if (points.length < 2) return points.map((p) => ({ x: p.x, y: p.y }));
  const out = [];
  const count = points.length;
  const segments = closed ? count : count - 1;

  const get = (index) => {
    if (closed) return points[(index + count) % count];
    return points[clamp(index, 0, count - 1)];
  };

  for (let i = 0; i < segments; i += 1) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    for (let s = 0; s < samplesPerSegment; s += 1) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  out.push(closed ? { ...points[0] } : { ...points[count - 1] });
  return out;
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += dist(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
  }
  return total;
}

export function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSq = abx * abx + aby * aby;
  if (lengthSq === 0) return dist(px, py, ax, ay);
  let t = ((px - ax) * abx + (py - ay) * aby) / lengthSq;
  t = clamp01(t);
  return dist(px, py, ax + abx * t, ay + aby * t);
}

export function polylineDistance(px, py, points) {
  if (!points || points.length === 0) return Infinity;
  if (points.length === 1) return dist(px, py, points[0].x, points[0].y);
  let best = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const d = pointSegmentDistance(px, py, points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
    if (d < best) best = d;
  }
  return best;
}

export function nearestPathIndex(px, py, points) {
  let bestIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const dx = points[i].x - px;
    const dy = points[i].y - py;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  }
  return bestIndex;
}

export function rectContains(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function rectCenter(rect) {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function nearestDrawLane(px, py, lanes) {
  let best = null;
  let bestDist = Infinity;
  for (const lane of lanes) {
    const d = dist(px, py, lane.handle.x, lane.handle.y);
    if (d < bestDist) {
      best = lane;
      bestDist = d;
    }
  }
  return { lane: best, distance: bestDist };
}
