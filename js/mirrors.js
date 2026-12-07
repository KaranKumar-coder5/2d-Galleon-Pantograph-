export const MIRROR_STEP = 45;
export const MIRROR_STEP_COUNT = 360 / MIRROR_STEP;

export function normalizeAngle(angle) {
  const wrapped = angle % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

/** Steps are numbered 0..7. Odd steps (45°, 135°, 225°, 315°) open the gate. */
export function mirrorStepIndex(angle) {
  return Math.round(normalizeAngle(angle) / MIRROR_STEP) % MIRROR_STEP_COUNT;
}

export function isMirrorAligned(angle) {
  return mirrorStepIndex(angle) % 2 === 1;
}

export function mirrorLabel(angle) {
  return isMirrorAligned(angle) ? 'OPEN' : 'BLOCKED';
}

/**
 * Rotating projection gate. Each toggle advances the glass exactly 45°.
 * The gate passes the stylus projection only when its aperture is diagonal.
 */
export class MirrorGate {
  constructor(initialAngle = 0) {
    this.angle = normalizeAngle(initialAngle);
    this.toggles = 0;
    this.flash = 0;
  }

  toggle() {
    this.angle = normalizeAngle(this.angle + MIRROR_STEP);
    this.toggles += 1;
    this.flash = 1;
    return this.angle;
  }

  get step() {
    return mirrorStepIndex(this.angle);
  }

  get aligned() {
    return isMirrorAligned(this.angle);
  }

  get label() {
    return mirrorLabel(this.angle);
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 2.8);
  }

  reset(angle) {
    this.angle = normalizeAngle(angle);
    this.toggles = 0;
    this.flash = 0;
  }
}
