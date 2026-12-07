import { hypot } from './math.js';

/**
 * A linear pantograph: the stylus (large point) is the tracing point scaled
 * about a fixed anchor pivot.
 *
 *   D = O + ratio * (T - O)
 *
 * With ratio > 1 the stylus sweeps a larger, congruent copy of the motion.
 */
export class Pantograph {
  constructor({ anchor, ratio }) {
    if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) {
      throw new Error('Pantograph requires a numeric anchor.');
    }
    if (!Number.isFinite(ratio) || ratio <= 1) {
      throw new Error('Pantograph ratio must be greater than 1.');
    }
    this.anchor = { x: anchor.x, y: anchor.y };
    this.ratio = ratio;
  }

  map(point) {
    return {
      x: this.anchor.x + this.ratio * (point.x - this.anchor.x),
      y: this.anchor.y + this.ratio * (point.y - this.anchor.y),
    };
  }

  inverse(point) {
    return {
      x: this.anchor.x + (point.x - this.anchor.x) / this.ratio,
      y: this.anchor.y + (point.y - this.anchor.y) / this.ratio,
    };
  }

  distanceFromAnchor(tracingPoint) {
    return hypot(tracingPoint.x - this.anchor.x, tracingPoint.y - this.anchor.y);
  }

  stylusDistance(tracingPoint) {
    return this.distanceFromAnchor(tracingPoint) * this.ratio;
  }

  mapPolyline(points) {
    return points.map((point) => this.map(point));
  }
}

/**
 * Solve the pivot needed to place a blueprint copy onto a target wall.
 * Returns O for D = O + ratio * (T - O).
 */
export function solvePantographAnchor(blueprintCenter, targetCenter, ratio) {
  return {
    x: (ratio * blueprintCenter.x - targetCenter.x) / (ratio - 1),
    y: (ratio * blueprintCenter.y - targetCenter.y) / (ratio - 1),
  };
}

export function linkageSpread(anchor, tracingPoint, ratio) {
  const dx = tracingPoint.x - anchor.x;
  const dy = tracingPoint.y - anchor.y;
  const length = hypot(dx, dy) || 1;
  return {
    ux: dx / length,
    uy: dy / length,
    smallArm: length,
    largeArm: length * ratio,
  };
}
