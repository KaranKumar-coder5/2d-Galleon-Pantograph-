import test from 'node:test';
import assert from 'node:assert/strict';
import { Pantograph, solvePantographAnchor } from '../js/pantograph.js';

const close = (actual, expected, epsilon = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} !== ${expected}`);

test('pantograph maps a point by scaling about the anchor', () => {
  const panto = new Pantograph({ anchor: { x: 100, y: 200 }, ratio: 3 });
  assert.deepEqual(panto.map({ x: 140, y: 260 }), { x: 220, y: 380 });
  assert.deepEqual(panto.map({ x: 100, y: 200 }), { x: 100, y: 200 });
});

test('inverse mapping round-trips the original point', () => {
  const panto = new Pantograph({ anchor: { x: 130, y: 630 }, ratio: 2.7 });
  const point = { x: 486.25, y: 512.5 };
  const restored = panto.inverse(panto.map(point));
  close(restored.x, point.x);
  close(restored.y, point.y);
});

test('mapPolyline scales every point and preserves point count', () => {
  const panto = new Pantograph({ anchor: { x: 0, y: 0 }, ratio: 2 });
  const points = [
    { x: 10, y: 10 },
    { x: 20, y: -5 },
    { x: -8, y: 12 },
  ];
  const mapped = panto.mapPolyline(points);
  assert.equal(mapped.length, points.length);
  assert.deepEqual(mapped[1], { x: 40, y: -10 });
});

test('distance helpers measure from the anchor and scale with the ratio', () => {
  const panto = new Pantograph({ anchor: { x: 10, y: 10 }, ratio: 4 });
  const stylus = { x: 16, y: 18 };
  close(panto.distanceFromAnchor(stylus), 10);
  close(panto.stylusDistance(stylus), 40);
});

test('pantograph rejects invalid geometry', () => {
  assert.throws(() => new Pantograph({ anchor: { x: 0, y: 0 }, ratio: 1 }), /greater than 1/);
  assert.throws(() => new Pantograph({ anchor: null, ratio: 2 }), /numeric anchor/);
});

test('solved anchors place the blueprint centre on the wall centre', () => {
  const blueprintCenter = { x: 540, y: 526 };
  const targetCenter = { x: 700, y: 300 };
  const ratio = 2.7;
  const anchor = solvePantographAnchor(blueprintCenter, targetCenter, ratio);
  const panto = new Pantograph({ anchor, ratio });
  const projected = panto.map(blueprintCenter);
  close(projected.x, targetCenter.x, 1e-9);
  close(projected.y, targetCenter.y, 1e-9);
});
