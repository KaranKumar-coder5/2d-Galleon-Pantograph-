import { DESIGN_HEIGHT, DESIGN_WIDTH, SCORE, STORAGE_KEYS, TRACE, VIEW } from './config.js';
import { LEVELS, levelCount, materializeLevel } from './levels.js';
import { BallastLane } from './ballast.js';
import { clamp, dist } from './math.js';
import { MirrorGate } from './mirrors.js';
import { TraceSession, gradeFromStats } from './tracing.js';
import { Renderer } from './renderer.js';
import { AudioEngine } from './audio.js';
import { Hud } from './hud.js';
import { Input } from './input.js';

function storageGet(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* private browsing — progress stays in-memory */
  }
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.progress = this.loadProgress();
    this.audio = new AudioEngine({ muted: this.progress.muted });
    this.hud = new Hud({ onAction: (action, el) => this.handleAction(action, el) });
    this.hud.setMuted(this.progress.muted);
    this.input = new Input({ canvas, game: this });

    this.state = 'menu';
    this.selectedIndex = Math.min(this.progress.unlocked, levelCount() - 1);
    this.levelIndex = this.selectedIndex;
    this.pendingNewRun = true;
    this.levelStartScore = 0;
    this.score = 0;
    this.displayScore = 0;
    this.best = this.progress.best;
    this.timeLeft = 0;
    this.timeLimit = 0;
    this.pressure = 0;
    this.elapsed = 0;
    this.hits = 0;
    this.shake = 0;
    this.popups = [];
    this.targets = [];
    this.activeIndex = 0;
    this.dragging = false;
    this.dragTarget = null;
    this.dragOffset = { x: 0, y: 0 };
    this.ballastActive = false;
    this.finishTimer = 0;
    this.evalTimer = 0;
    this.hasDrawn = false;
    this.hasDragged = false;
    this.hintFlags = { mirror: false, open: false, low: false };
    this.lastResultWon = false;
    this.level = materializeLevel(this.selectedIndex);

    this.audio.setAmbient(0.3);
    this.showMenu();
  }

  get view() {
    return this.renderer.view;
  }

  loadProgress() {
    const unlocked = clamp(Number(storageGet(STORAGE_KEYS.unlocked, 0)) || 0, 0, levelCount() - 1);
    const best = Math.max(0, Number(storageGet(STORAGE_KEYS.best, 0)) || 0);
    const muted = storageGet(STORAGE_KEYS.muted, '0') === '1';
    let cleared = [];
    try {
      const parsed = JSON.parse(storageGet(STORAGE_KEYS.cleared, '[]'));
      if (Array.isArray(parsed)) cleared = parsed.map(Boolean);
    } catch {
      cleared = [];
    }
    while (cleared.length < levelCount()) cleared.push(false);
    return { unlocked, best, muted, cleared };
  }

  saveProgress() {
    storageSet(STORAGE_KEYS.unlocked, this.progress.unlocked);
    storageSet(STORAGE_KEYS.best, Math.round(this.progress.best));
    storageSet(STORAGE_KEYS.muted, this.progress.muted ? '1' : '0');
    storageSet(STORAGE_KEYS.cleared, JSON.stringify(this.progress.cleared));
  }

  boot() {
    this.showMenu();
  }

  showMenu() {
    this.state = 'menu';
    this.dragging = false;
    this.dragTarget = null;
    this.input.cancelPointer();
    this.targets = [];
    this.selectedIndex = clamp(this.selectedIndex, 0, levelCount() - 1);
    this.levelIndex = this.selectedIndex;
    this.level = materializeLevel(this.selectedIndex);
    this.pressure = 0;
    this.timeLeft = 0;
    this.finishTimer = 0;
    this.ballastActive = false;
    this.popups = [];
    this.hud.hideToast();
    this.hud.hideBanner();
    this.renderer.clearEffects();
    this.hud.showMenu({
      levels: LEVELS,
      unlocked: this.progress.unlocked,
      selectedIndex: this.selectedIndex,
      best: this.progress.best,
      cleared: this.progress.cleared,
    });
    this.audio.setAmbient(0.32);
  }

  beginBriefing(index, { newRun = false } = {}) {
    this.unlockAudio();
    this.selectedIndex = clamp(index, 0, levelCount() - 1);
    this.pendingNewRun = newRun;
    this.levelIndex = this.selectedIndex;
    this.level = materializeLevel(this.selectedIndex);
    this.targets = [];
    this.state = 'briefing';
    this.hud.hideBanner();
    this.hud.hideToast();
    this.renderer.clearEffects();
    this.hud.showBriefing(LEVELS[this.selectedIndex], { isRetry: false });
    this.audio.uiClick();
    this.audio.setAmbient(0.22);
  }

  beginSelectedLevel() {
    this.startLevel(this.selectedIndex, this.pendingNewRun ? 'new' : 'continue');
  }

  startLevel(index, mode = 'continue') {
    const level = materializeLevel(index);
    if (mode === 'new') {
      this.score = 0;
    } else if (mode === 'retry') {
      this.score = this.levelStartScore;
    }
    this.levelStartScore = this.score;
    this.displayScore = this.score;
    this.level = level;
    this.levelIndex = index;
    this.selectedIndex = index;
    this.timeLimit = level.timeLimit;
    this.timeLeft = level.timeLimit;
    this.pressure = 0;
    this.elapsed = 0;
    this.hits = 0;
    this.shake = 0;
    this.popups = [];
    this.activeIndex = 0;
    this.dragging = false;
    this.dragTarget = null;
    this.ballastActive = false;
    this.finishTimer = 0;
    this.evalTimer = 0;
    this.hasDrawn = false;
    this.hasDragged = false;
    this.hintFlags = { mirror: false, open: false, low: false };
    this.lastResultWon = false;

    this.targets = level.lanes.map((lane, laneIndex) => ({
      index: laneIndex,
      def: lane,
      mirror: new MirrorGate(lane.mirror.initialAngle),
      trace: new TraceSession({
        blueprintPoints: lane.blueprintPoints,
        coveragePoints: lane.coveragePoints,
      }),
      ballast: new BallastLane(lane.ballast),
      handle: { x: lane.start.x, y: lane.start.y },
      complete: false,
      completeFlash: 0,
      stun: 0,
      hits: 0,
      result: null,
    }));

    this.state = 'playing';
    this.hud.hideScreens();
    this.hud.setHudVisible(true);
    this.hud.setLevelInfo(level);
    this.hud.hideBanner();
    this.hud.hideToast();
    this.hud.showToast(level.guide.drag, { duration: 5.2 });
    this.updateHudTargets();
    this.hud.update(this);
    this.renderer.clearEffects();
    this.renderer.setLevel(level);
    this.audio.setAmbient(0.62);
  }

  update(dt) {
    const step = Math.min(0.05, Math.max(0, dt));
    this.shake = Math.max(0, this.shake - step * 26);
    this.updatePopups(step);
    this.displayScore += (this.score - this.displayScore) * Math.min(1, step * 8);
    if (Math.abs(this.score - this.displayScore) < 0.6) this.displayScore = this.score;

    this.hud.update(this);

    if (this.state !== 'playing') return;

    this.elapsed += step;
    for (const target of this.targets) {
      target.mirror.update(step);
      target.stun = Math.max(0, target.stun - step);
      target.completeFlash = Math.max(0, target.completeFlash - step * 0.8);
    }

    if (this.finishTimer > 0) {
      this.finishTimer -= step;
      this.updateHudTargets();
      if (this.finishTimer <= 0) this.finalizeWin();
      return;
    }

    this.timeLeft = Math.max(0, this.timeLeft - step);
    if (this.timeLeft <= 0) {
      this.failLevel('tide');
      return;
    }

    if (!this.dragging) {
      const vector = this.input.nudgeVector;
      if (vector.x !== 0 || vector.y !== 0) {
        const length = Math.hypot(vector.x, vector.y) || 1;
        const speed = this.input.shift ? 34 : 96;
        this.moveActiveHandle(
          (vector.x / length) * speed * step,
          (vector.y / length) * speed * step,
        );
      }
    }

    if (!this.ballastActive) {
      if (this.level.ballastStart !== null) {
        if (this.elapsed >= this.level.ballastStart) this.activateBallast();
      } else if (this.hasDrawn && (this.elapsed > 13 || this.maxCoverage() >= 0.12)) {
        this.activateBallast();
      }
    }

    if (this.ballastActive) {
      this.pressure = clamp(this.pressure + this.level.pressureRate * step, 0, 100);
      for (const target of this.targets) {
        target.ballast.update(step, {
          handle: target.handle,
          canHit: target.stun <= 0 && !target.complete,
        });
        const events = target.ballast.drainEvents();
        for (const event of events) {
          if (event.type === 'warning') this.audio.warning();
          if (event.type === 'launch') {
            this.audio.cannon();
            this.shake = Math.max(this.shake, 3.2);
          }
          if (event.type === 'hit') this.handleBallastHit(target, event);
        }
      }
    }

    this.evalTimer -= step;
    if (this.evalTimer <= 0) {
      this.evalTimer = 0.18;
      this.evaluateTargets();
    }

    if (this.finishTimer > 0) return;

    this.updateHints();
    this.updateHudTargets();

    if (this.pressure >= 100) this.failLevel('pressure');
  }

  render(dt) {
    this.renderer.draw(this, dt);
  }

  resize() {
    this.renderer.resize();
  }

  handleVisibility() {
    if (document.hidden) {
      this.input.clearHeld();
      if (this.state === 'playing') this.requestPause();
    }
  }

  activeTarget() {
    const active = this.targets[this.activeIndex];
    if (active && !active.complete) return active;
    return this.targets.find((target) => !target.complete) || null;
  }

  handlePointerDown(point, event) {
    if (this.state !== 'playing' || this.finishTimer > 0) return;
    this.unlockAudio();
    this.hud.hideToast();

    const isTouch = event?.pointerType === 'touch';
    const switchRadius = isTouch ? 100 : 60;
    for (const target of this.targets) {
      if (target.complete) continue;
      if (dist(point.x, point.y, target.def.switch.x, target.def.switch.y) <= switchRadius) {
        this.toggleMirror(target);
        return;
      }
    }

    const grabRadius = isTouch ? 130 : TRACE.grabRadius;
    let chosen = null;
    let chosenDistance = Infinity;
    for (const target of this.targets) {
      if (target.complete || target.stun > 0) continue;
      const d = dist(point.x, point.y, target.handle.x, target.handle.y);
      if (d <= grabRadius && d < chosenDistance) {
        chosen = target;
        chosenDistance = d;
      }
    }
    if (!chosen) return;

    this.dragging = true;
    this.dragTarget = chosen;
    this.activeIndex = chosen.index;
    this.hasDragged = true;
    this.dragOffset = {
      x: chosen.handle.x - point.x,
      y: chosen.handle.y - point.y,
    };
    this.tryEngage(chosen);
  }

  handlePointerMove(point) {
    if (this.state !== 'playing' || !this.dragging || !this.dragTarget) return;
    const target = this.dragTarget;
    if (target.complete) return;
    const zone = target.def.drawZone;
    const x = clamp(point.x + this.dragOffset.x, zone.x, zone.x + zone.w);
    const y = clamp(point.y + this.dragOffset.y, zone.y, zone.y + zone.h);
    target.handle.x = x;
    target.handle.y = y;

    if (target.stun > 0) return;
    if (target.trace.penDown) {
      if (target.mirror.aligned && target.trace.addPoint(x, y)) {
        this.hasDrawn = true;
      }
    } else {
      this.tryEngage(target);
    }
  }

  handlePointerUp() {
    if (!this.dragging) {
      this.dragTarget = null;
      return;
    }
    const target = this.dragTarget;
    this.dragging = false;
    if (target) {
      const hadPen = target.trace.penDown;
      target.trace.endStroke();
      if (hadPen) {
        this.audio.disengage();
        this.evaluateTargets();
      }
    }
    this.dragTarget = null;
  }

  tryEngage(target) {
    if (
      target.complete ||
      target.stun > 0 ||
      target.trace.penDown ||
      !target.mirror.aligned
    ) {
      return false;
    }
    if (dist(target.handle.x, target.handle.y, target.def.start.x, target.def.start.y) > TRACE.engageRadius) {
      return false;
    }
    target.trace.beginStroke(target.handle.x, target.handle.y);
    this.hasDrawn = true;
    this.audio.engage();
    if (navigator.vibrate) navigator.vibrate(8);
    return true;
  }

  togglePen() {
    if (this.state !== 'playing' || this.finishTimer > 0 || this.dragging) return;
    const target = this.activeTarget();
    if (!target || target.stun > 0) return;
    if (target.trace.penDown) {
      target.trace.endStroke();
      this.audio.disengage();
      this.evaluateTargets();
      this.updateHudTargets();
      return;
    }
    if (!target.mirror.aligned) {
      this.hud.showToast(this.level.guide.mirror, { warn: true, duration: 3.4 });
      return;
    }
    if (dist(target.handle.x, target.handle.y, target.def.start.x, target.def.start.y) > TRACE.engageRadius * 1.6) {
      this.hud.showToast('Move the tracer to the glowing start point, then press Space to ink.', {
        duration: 3.2,
      });
      return;
    }
    target.trace.beginStroke(target.handle.x, target.handle.y);
    this.hasDrawn = true;
    this.audio.engage();
  }

  nudgeFromKey(code, shift = false) {
    if (this.state !== 'playing' || this.dragging || this.finishTimer > 0) return;
    const step = shift ? 2 : 6;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[code];
    if (!delta) return;
    this.moveActiveHandle(delta[0], delta[1]);
  }

  moveActiveHandle(dx, dy) {
    const target = this.activeTarget();
    if (!target || target.stun > 0) return;
    this.activeIndex = target.index;
    const zone = target.def.drawZone;
    target.handle.x = clamp(target.handle.x + dx, zone.x, zone.x + zone.w);
    target.handle.y = clamp(target.handle.y + dy, zone.y, zone.y + zone.h);
    if (target.trace.penDown && target.mirror.aligned) {
      if (target.trace.addPoint(target.handle.x, target.handle.y)) this.hasDrawn = true;
    }
  }

  toggleMirror(target) {
    if (target.complete) return;
    this.activeIndex = target.index;
    const angle = target.mirror.toggle();
    const aligned = target.mirror.aligned;
    this.audio.ensure();
    this.audio.switchClick();
    if (aligned) {
      this.audio.mirrorAlign();
      this.renderer.burst(target.def.mirror.x, target.def.mirror.y, target.def.accent, 12, 160);
    } else {
      this.renderer.burst(target.def.mirror.x, target.def.mirror.y, '#ff8a6b', 7, 100);
    }
    this.pushPopup(
      target.def.mirror.x,
      target.def.mirror.y - 68,
      `${angle}° ${aligned ? 'OPEN' : 'BLOCKED'}`,
      aligned ? target.def.accentSoft : '#ffb29c',
      1.1,
    );
    if (aligned) this.hintFlags.open = true;
    if (navigator.vibrate) navigator.vibrate(7);
  }

  activateBallast() {
    if (this.ballastActive) return;
    this.ballastActive = true;
    for (const target of this.targets) target.ballast.activate();
    this.audio.warning();
    this.shake = Math.max(this.shake, 4);
    this.hud.showBanner('BALLAST RELEASED · MIND THE RAILS', { danger: true, duration: 2.6 });
    this.hud.showToast(this.level.guide.ballast, { warn: true, duration: 4.8 });
    for (const target of this.targets) {
      this.renderer.burst(target.def.switch.x, target.def.switch.y, '#ffb08a', 8, 90);
    }
  }

  handleBallastHit(target, event) {
    if (target.complete || target.stun > 0) return;
    target.stun = VIEW.stunSeconds;
    target.hits += 1;
    this.hits += 1;
    this.pressure = clamp(this.pressure + 9, 0, 100);
    this.shake = Math.max(this.shake, 12);
    if (this.dragTarget === target) {
      this.dragging = false;
      this.dragTarget = null;
    }
    target.trace.endStroke();
    this.audio.hit();
    this.renderer.burst(event.x, event.y, '#ffb48a', 22, 260);
    this.pushPopup(event.x, event.y - 30, 'IRON HIT', '#ffb29c', 1.3);
    this.hud.showToast('Iron hit — tracer jammed. Lift clear, then resume your ink.', {
      warn: true,
      duration: 3.4,
    });
    if (navigator.vibrate) navigator.vibrate([24, 40, 24]);
  }

  evaluateTargets() {
    for (const target of this.targets) {
      if (target.complete || target.trace.drawn.length === 0) continue;
      const stats = target.trace.finishIfComplete();
      if (stats.complete) this.completeTarget(target);
      if (this.finishTimer > 0) break;
    }
    this.updateHudTargets();
  }

  completeTarget(target) {
    if (target.complete) return;
    const stats = target.trace.finishIfComplete();
    target.trace.lock();
    target.complete = true;
    target.completeFlash = 1;
    const grade = gradeFromStats(stats);
    const laneScore =
      Math.round(SCORE.targetBase * stats.accuracy) +
      SCORE.completionBonus +
      (target.hits === 0 ? SCORE.untouchedBonus : 0);
    target.result = {
      coverage: stats.coverage,
      precision: stats.precision,
      accuracy: stats.accuracy,
      grade,
      score: laneScore,
    };
    this.score += laneScore;
    this.pressure = Math.max(0, this.pressure - this.level.relief);
    this.hasDrawn = true;

    this.audio.targetComplete();
    this.renderer.burst(
      target.def.targetCenter.x,
      target.def.targetCenter.y,
      target.def.accentLight || target.def.accentSoft,
      28,
      260,
    );
    this.renderer.burst(target.handle.x, target.handle.y, '#ffe9a8', 16, 150);
    this.pushPopup(
      target.def.targetCenter.x,
      target.def.targetCenter.y - 40,
      `+${laneScore.toLocaleString('en-US')}`,
      '#ffe6a3',
      1.8,
      true,
    );
    this.hud.showBanner(`${target.def.shortName} PLATE ETCHED · +${laneScore.toLocaleString('en-US')}`, {
      duration: 2.2,
    });
    this.hud.hideToast();

    const next = this.targets.find((candidate) => !candidate.complete);
    if (next) {
      this.activeIndex = next.index;
      this.dragging = false;
      this.dragTarget = null;
      this.input.cancelPointer();
    } else {
      this.beginFinish();
    }
    this.updateHudTargets();
  }

  beginFinish() {
    this.finishTimer = 1.9;
    this.dragging = false;
    this.dragTarget = null;
    this.input.cancelPointer();
    this.ballastActive = false;
    for (const target of this.targets) {
      target.ballast.active = false;
      target.trace.endStroke();
    }
    this.hud.showBanner('ALL PLATES ETCHED · HOLD SECURED', { duration: 2.6 });
    this.hud.hideToast();
    this.renderer.burst(DESIGN_WIDTH / 2, DESIGN_HEIGHT * 0.42, '#ffe9a8', 34, 300);
  }

  finalizeWin() {
    this.finishTimer = 0;
    const tideBonus = Math.round(this.timeLeft) * SCORE.timeBonusPerSecond;
    this.score += tideBonus;
    this.displayScore = this.score;
    this.lastResultWon = true;
    this.progress.best = Math.max(this.progress.best, Math.round(this.score));
    this.progress.cleared[this.levelIndex] = true;
    this.progress.unlocked = Math.max(
      this.progress.unlocked,
      Math.min(levelCount() - 1, this.levelIndex + 1),
    );
    this.saveProgress();
    this.state = 'won';
    this.hud.setHudVisible(false);
    this.hud.hideToast();
    this.hud.hideBanner();
    this.hud.showResult({
      won: true,
      level: this.level,
      totalScore: this.score,
      best: this.progress.best,
      timeLeft: this.timeLeft,
      pressure: this.pressure,
      hits: this.hits,
      targets: this.targetSummaries(),
      hasNext: this.levelIndex + 1 < levelCount(),
      isLast: this.levelIndex + 1 >= levelCount(),
    });
    this.audio.success();
    this.audio.setAmbient(0.24);
  }

  failLevel(type) {
    if (this.state !== 'playing') return;
    const reasons = {
      tide: {
        title: 'The tide wins',
        copy: 'The hold flooded before every plate was cut. Keep your strokes tight and finish before the tide runs out.',
      },
      pressure: {
        title: 'Ballast crushed the deck',
        copy: 'Pressure reached 100%. Lift clear of the rolling iron and finish a plate to vent the hold.',
      },
    };
    this.state = 'lost';
    this.lastResultWon = false;
    this.dragging = false;
    this.dragTarget = null;
    this.finishTimer = 0;
    this.ballastActive = false;
    this.input.cancelPointer();
    for (const target of this.targets) {
      target.trace.endStroke();
      target.ballast.active = false;
    }
    this.progress.best = Math.max(this.progress.best, Math.round(this.score));
    this.saveProgress();
    this.hud.setHudVisible(false);
    this.hud.hideToast();
    this.hud.hideBanner();
    this.hud.showResult({
      won: false,
      level: this.level,
      reason: reasons[type] || reasons.tide,
      totalScore: this.score,
      best: this.progress.best,
      timeLeft: this.timeLeft,
      pressure: this.pressure,
      hits: this.hits,
      targets: this.targetSummaries(),
      hasNext: false,
      isLast: false,
    });
    this.audio.fail();
    this.audio.setAmbient(0.2);
  }

  targetSummaries() {
    return this.targets.map((target) => {
      const stats = target.result || target.trace.stats;
      return {
        shortName: target.def.shortName,
        coverage: stats.coverage || 0,
        precision: stats.precision || 0,
        grade: target.result?.grade || gradeFromStats(stats),
      };
    });
  }

  updateHudTargets() {
    this.hud.updateTargets(
      this.targets.map((target) => ({
        name: target.def.name,
        coverage: target.trace.stats.coverage,
        precision: target.trace.stats.precision,
        complete: target.complete,
        mirrorAngle: target.mirror.angle,
      })),
    );
  }

  updateHints() {
    if (!this.hintFlags.mirror) {
      const hasBlocked = this.targets.some((target) => !target.complete && !target.mirror.aligned);
      if (hasBlocked && (this.hasDragged || this.elapsed > 4.5)) {
        this.hud.showToast(this.level.guide.mirror, { warn: true, duration: 4.6 });
        this.hintFlags.mirror = true;
      }
    }
    if (!this.hintFlags.open && this.targets.some((target) => target.mirror.aligned)) {
      this.hintFlags.open = true;
      if (!this.hasDrawn) this.hud.showToast(this.level.guide.open, { duration: 3.8 });
    }
    if (!this.hintFlags.low && this.timeLeft <= 25) {
      this.hintFlags.low = true;
      this.hud.showToast(this.level.guide.low, { warn: true, duration: 4 });
    }
  }

  maxCoverage() {
    return this.targets.reduce(
      (max, target) => (target.complete ? max : Math.max(max, target.trace.stats.coverage)),
      0,
    );
  }

  pushPopup(x, y, text, color, life = 1.4, big = false) {
    this.popups.push({ x, y, text, color, life, maxLife: life, big });
  }

  updatePopups(dt) {
    for (const popup of this.popups) {
      popup.life -= dt;
      popup.y -= dt * 26;
    }
    this.popups = this.popups.filter((popup) => popup.life > 0);
  }

  requestPause() {
    if (this.state === 'paused') {
      this.resumeLevel();
      return;
    }
    if (this.state !== 'playing' || this.finishTimer > 0) return;
    this.dragging = false;
    this.dragTarget = null;
    this.input.cancelPointer();
    this.input.clearHeld();
    for (const target of this.targets) target.trace.endStroke();
    this.state = 'paused';
    this.hud.showPause();
    this.audio.setAmbient(0.12);
  }

  resumeLevel() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hud.hideScreens();
    this.hud.setHudVisible(true);
    this.audio.setAmbient(0.62);
  }

  requestRestart() {
    if (!['playing', 'paused', 'won', 'lost'].includes(this.state)) return;
    this.restartLevel();
  }

  restartLevel() {
    this.unlockAudio();
    this.hud.hideScreens();
    this.hud.setHudVisible(true);
    this.audio.uiClick();
    this.startLevel(this.levelIndex, 'retry');
  }

  returnToMenu() {
    this.showMenu();
  }

  acceptPrimary() {
    switch (this.state) {
      case 'menu':
        this.handleAction('start');
        break;
      case 'briefing':
        this.handleAction('begin');
        break;
      case 'howto':
        this.returnToMenu();
        break;
      case 'paused':
        this.resumeLevel();
        break;
      case 'won':
        this.handleAction(this.levelIndex + 1 < levelCount() ? 'next' : 'menu');
        break;
      case 'lost':
        this.restartLevel();
        break;
      default:
        break;
    }
  }

  handleAction(action, element) {
    this.unlockAudio();
    switch (action) {
      case 'start':
        this.beginBriefing(this.selectedIndex, { newRun: true });
        break;
      case 'select-level': {
        if (this.state !== 'menu' || !element) break;
        const index = Number(element.dataset.level);
        if (!Number.isInteger(index) || index > this.progress.unlocked) break;
        this.selectedIndex = index;
        this.levelIndex = index;
        this.level = materializeLevel(index);
        this.hud.selectDeck(index);
        this.audio.uiClick();
        break;
      }
      case 'how-to':
        this.state = 'howto';
        this.hud.showHowTo();
        this.audio.uiClick();
        break;
      case 'begin':
        this.beginSelectedLevel();
        break;
      case 'resume':
        this.resumeLevel();
        break;
      case 'pause':
        this.requestPause();
        break;
      case 'restart':
        this.requestRestart();
        break;
      case 'menu':
        this.returnToMenu();
        break;
      case 'next':
        if (this.state === 'won' && this.levelIndex + 1 < levelCount()) {
          this.beginBriefing(this.levelIndex + 1, { newRun: false });
        } else {
          this.returnToMenu();
        }
        break;
      case 'mute':
        this.toggleMute();
        break;
      default:
        break;
    }
  }

  toggleMute() {
    this.unlockAudio();
    const muted = this.audio.toggleMuted();
    this.progress.muted = muted;
    this.hud.setMuted(muted);
    this.saveProgress();
  }

  unlockAudio() {
    this.audio.ensure();
  }

  // Deterministic hooks used by the automated browser test suite.
  debugStart(index = 0) {
    this.selectedIndex = clamp(index, 0, levelCount() - 1);
    this.startLevel(this.selectedIndex, 'new');
  }

  debugCompleteTarget(index = 0) {
    const target = this.targets[index];
    if (!target) return false;
    target.mirror.reset(45);
    const trace = target.trace;
    trace.reset();
    const lane = target.def;
    trace.beginStroke(lane.blueprintPoints[0].x, lane.blueprintPoints[0].y);
    for (const point of lane.blueprintPoints) trace.addPoint(point.x, point.y, true);
    trace.finishIfComplete();
    this.hasDrawn = true;
    this.completeTarget(target);
    return target.complete;
  }

  debugSnapshot() {
    return {
      state: this.state,
      levelIndex: this.levelIndex,
      timeLeft: this.timeLeft,
      pressure: this.pressure,
      score: this.score,
      targets: this.targets.map((target) => ({
        complete: target.complete,
        coverage: target.trace.stats.coverage,
        precision: target.trace.stats.precision,
        mirrorAngle: target.mirror.angle,
        stun: target.stun,
        hits: target.hits,
      })),
    };
  }
}
