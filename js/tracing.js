import { TRACE } from './config.js';
import { dist, polylineDistance } from './math.js';

/**
 * Captures a stroke in blueprint space and grades it against the intended ink.
 *
 * Coverage: how much of the blueprint is within tolerance of the drawn stroke.
 * Precision: how much of the drawn stroke is within tolerance of the blueprint.
 * A trace is complete only when both are healthy, which blocks scribbling.
 */
export class TraceSession {
  constructor({ blueprintPoints, coveragePoints, tolerance = TRACE.tolerance }) {
    if (!blueprintPoints || blueprintPoints.length < 2) {
      throw new Error('TraceSession requires a blueprint polyline.');
    }
    this.blueprintPoints = blueprintPoints;
    this.coveragePoints = coveragePoints || blueprintPoints;
    this.tolerance = tolerance;
    this.sampleSpacing = TRACE.sampleSpacing;
    this.reset();
  }

  reset() {
    this.penDown = false;
    this.drawn = [];
    this.lastPoint = null;
    this.locked = false;
    this.covered = new Uint8Array(this.coveragePoints.length);
    this.stats = {
      coverage: 0,
      precision: 0,
      accuracy: 0,
      coveredCount: 0,
      drawnCount: 0,
      complete: false,
    };
  }

  beginStroke(x, y) {
    if (this.locked) return false;
    this.penDown = true;
    this.lastPoint = { x, y };
    this.addPoint(x, y, true);
    return true;
  }

  addPoint(x, y, force = false) {
    if (!this.penDown || this.locked) return false;
    if (!force && this.lastPoint && dist(x, y, this.lastPoint.x, this.lastPoint.y) < this.sampleSpacing) {
      return false;
    }
    this.drawn.push({ x, y });
    this.lastPoint = { x, y };
    return true;
  }

  endStroke() {
    this.penDown = false;
    this.lastPoint = null;
  }

  lock() {
    this.locked = true;
    this.penDown = false;
  }

  evaluate() {
    const { coveragePoints, drawn, tolerance } = this;

    let coveredCount = 0;
    for (let i = 0; i < coveragePoints.length; i += 1) {
      const covered = drawn.length > 0 && polylineDistance(coveragePoints[i].x, coveragePoints[i].y, drawn) <= tolerance;
      this.covered[i] = covered ? 1 : 0;
      if (covered) coveredCount += 1;
    }

    let preciseCount = 0;
    for (let i = 0; i < drawn.length; i += 1) {
      if (polylineDistance(drawn[i].x, drawn[i].y, this.blueprintPoints) <= tolerance) {
        preciseCount += 1;
      }
    }

    const coverage = coveragePoints.length ? coveredCount / coveragePoints.length : 0;
    const precision = drawn.length ? preciseCount / drawn.length : 0;
    const accuracy =
      coverage * TRACE.accuracyWeights.coverage + precision * TRACE.accuracyWeights.precision;

    this.stats = {
      coverage,
      precision,
      accuracy,
      coveredCount,
      drawnCount: drawn.length,
      complete: this.stats.complete,
    };
    return this.stats;
  }

  finishIfComplete() {
    const stats = this.evaluate();
    stats.complete =
      stats.coverage >= TRACE.requiredCoverage && stats.precision >= TRACE.requiredPrecision;
    this.stats = stats;
    return stats;
  }

  get accuracyPercent() {
    return Math.round(this.stats.accuracy * 100);
  }
}

export function traceIsComplete(stats, overrides = {}) {
  const coverage = overrides.requiredCoverage ?? TRACE.requiredCoverage;
  const precision = overrides.requiredPrecision ?? TRACE.requiredPrecision;
  return stats.coverage >= coverage && stats.precision >= precision;
}

export function gradeFromStats(stats) {
  if (stats.coverage >= 0.97 && stats.precision >= 0.9) return 'S';
  if (stats.coverage >= 0.94 && stats.precision >= 0.8) return 'A';
  if (stats.coverage >= 0.88 && stats.precision >= 0.68) return 'B';
  return 'C';
}
