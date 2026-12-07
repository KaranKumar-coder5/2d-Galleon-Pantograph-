import { clamp01, dist } from './math.js';

/**
 * One iron ballast rail. The lane telegraphs a warning, launches a cannonball
 * from the starboard side, and rolls it across the blueprint lane.
 */
export class BallastLane {
  constructor(config) {
    this.config = {
      railY: 0,
      fromX: 1500,
      toX: -60,
      speed: 320,
      interval: 4.2,
      warning: 1.1,
      ballRadius: 22,
      handleRadius: 16,
      startDelay: 0.4,
      startDirection: -1,
      ...config,
    };
    this.reset();
  }

  reset() {
    this.active = false;
    this.activeTime = 0;
    this.phase = 'idle';
    this.warningLeft = 0;
    this.nextIn = this.config.startDelay || 0.35;
    this.balls = [];
    this.events = [];
    this.launchCount = 0;
  }

  activate(immediate = false) {
    this.active = true;
    this.phase = 'idle';
    if (immediate) this.nextIn = 0.15;
  }

  get warningProgress() {
    if (this.phase !== 'warn') return 0;
    const total = this.config.warning || 1;
    return clamp01(1 - this.warningLeft / total);
  }

  get warningActive() {
    return this.phase === 'warn';
  }

  launch() {
    const c = this.config;
    this.launchCount += 1;
    this.balls.push({
      x: c.fromX,
      y: c.railY,
      vx: (c.startDirection || -1) * c.speed,
      r: c.ballRadius,
      spin: 0,
      age: 0,
      hit: false,
    });
    this.events.push({ type: 'launch', x: c.fromX, y: c.railY });
  }

  update(dt, { handle = null, canHit = true } = {}) {
    if (!this.active) {
      for (const ball of this.balls) ball.age += dt;
      this.balls = this.balls.filter((ball) => this.ballInBounds(ball));
      return;
    }

    this.activeTime += dt;
    const c = this.config;

    if (this.phase === 'idle') {
      this.nextIn -= dt;
      if (this.nextIn <= 0) {
        this.phase = 'warn';
        this.warningLeft = c.warning;
        this.events.push({ type: 'warning', y: c.railY });
      }
    } else if (this.phase === 'warn') {
      this.warningLeft -= dt;
      if (this.warningLeft <= 0) {
        this.launch();
        this.phase = 'idle';
        this.nextIn = c.interval;
      }
    }

    for (const ball of this.balls) {
      ball.x += ball.vx * dt;
      ball.spin += (ball.vx / Math.max(1, ball.r)) * dt;
      ball.age += dt;
    }

    if (handle && canHit) {
      for (const ball of this.balls) {
        if (ball.hit) continue;
        const reach = ball.r + c.handleRadius + 3;
        if (dist(ball.x, ball.y, handle.x, handle.y) <= reach) {
          ball.hit = true;
          this.events.push({ type: 'hit', x: ball.x, y: ball.y, ball });
          break;
        }
      }
    }

    this.balls = this.balls.filter((ball) => this.ballInBounds(ball));
  }

  ballInBounds(ball) {
    const c = this.config;
    if (ball.vx < 0) return ball.x >= c.toX;
    return ball.x <= c.toX;
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }
}

export function ballastPressureDelta(baseRate, pressure, dt, config = {}) {
  const rate = config.rateOverride ?? baseRate;
  return rate * dt;
}

export function floodWaterY(pressure, designHeight) {
  const t = clamp01(pressure / 100);
  return designHeight - 18 - t * 235;
}
