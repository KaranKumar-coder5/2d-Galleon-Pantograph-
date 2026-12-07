import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIRROR_STEP,
  MirrorGate,
  isMirrorAligned,
  mirrorLabel,
  mirrorStepIndex,
  normalizeAngle,
} from '../js/mirrors.js';

test('angles normalise into a single revolution', () => {
  assert.equal(normalizeAngle(0), 0);
  assert.equal(normalizeAngle(405), 45);
  assert.equal(normalizeAngle(-45), 315);
  assert.equal(normalizeAngle(720), 0);
});

test('every toggle advances the glass exactly 45 degrees', () => {
  const mirror = new MirrorGate(0);
  const seen = [];
  for (let i = 0; i < 8; i += 1) {
    seen.push(mirror.toggle());
  }
  assert.deepEqual(seen, [45, 90, 135, 180, 225, 270, 315, 0]);
  assert.equal(mirror.toggles, 8);
});

test('odd steps open the gate and even steps block it', () => {
  const expected = [
    [0, false],
    [45, true],
    [90, false],
    [135, true],
    [180, false],
    [225, true],
    [270, false],
    [315, true],
  ];
  for (const [angle, aligned] of expected) {
    assert.equal(isMirrorAligned(angle), aligned, `angle ${angle}`);
    assert.equal(mirrorLabel(angle), aligned ? 'OPEN' : 'BLOCKED');
  }
});

test('step index wraps cleanly at 360 degrees', () => {
  assert.equal(MIRROR_STEP, 45);
  assert.equal(mirrorStepIndex(315), 7);
  assert.equal(mirrorStepIndex(360), 0);
  assert.equal(mirrorStepIndex(359), 0);
});

test('a gate can start blocked at a diagonal-adjacent angle', () => {
  const mirror = new MirrorGate(90);
  assert.equal(mirror.angle, 90);
  assert.equal(mirror.aligned, false);
  mirror.toggle();
  assert.equal(mirror.angle, 135);
  assert.equal(mirror.aligned, true);
});

test('reset restores the requested angle and clears the toggle count', () => {
  const mirror = new MirrorGate(45);
  mirror.toggle();
  mirror.toggle();
  mirror.reset(270);
  assert.equal(mirror.angle, 270);
  assert.equal(mirror.toggles, 0);
  assert.equal(mirror.aligned, false);
});

test('mirror flash decays but never goes negative', () => {
  const mirror = new MirrorGate(0);
  mirror.toggle();
  assert.equal(mirror.flash, 1);
  mirror.update(0.25);
  assert.ok(mirror.flash > 0 && mirror.flash < 1);
  mirror.update(5);
  assert.equal(mirror.flash, 0);
});
