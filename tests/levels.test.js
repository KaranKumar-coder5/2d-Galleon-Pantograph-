import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, levelCount, materializeLevel, wallContainsPoints } from '../js/levels.js';
import { MirrorGate } from '../js/mirrors.js';
import { TraceSession } from '../js/tracing.js';

const levels = LEVELS.map((_, index) => materializeLevel(index));

test('there are two authored decks', () => {
  assert.equal(levelCount(), 2);
  assert.equal(levels.length, 2);
  assert.equal(levels[0].lanes.length, 1);
  assert.equal(levels[1].lanes.length, 2);
  assert.equal(levels[0].ballastStart, null);
  assert.equal(levels[1].ballastStart, 3.5);
});

test('unknown deck indices are rejected', () => {
  assert.throws(() => materializeLevel(2), /Unknown level/);
});

for (const level of levels) {
  for (const lane of level.lanes) {
    test(`${level.tag} ${lane.name} has a solvable pantograph`, () => {
      assert.ok(lane.ratio > 1);
      assert.ok(lane.blueprintPoints.length > 40);
      assert.deepEqual(lane.start, lane.blueprintPoints[0]);
      assert.deepEqual(lane.end, lane.blueprintPoints[lane.blueprintPoints.length - 1]);
      assert.deepEqual(lane.targetStart, lane.pantograph.map(lane.start));
      assert.deepEqual(lane.targetEnd, lane.pantograph.map(lane.end));
      assert.deepEqual(lane.targetCenter, lane.pantograph.map(lane.blueprintCenter));
      assert.ok(lane.blueprintLength > 0);
      assert.ok(lane.targetLength > lane.blueprintLength);
    });

    test(`${level.tag} ${lane.name} prints inside the table and wall`, () => {
      for (const point of lane.blueprintPoints) {
        assert.ok(point.x >= lane.drawZone.x, 'x below draw zone');
        assert.ok(point.x <= lane.drawZone.x + lane.drawZone.w, 'x above draw zone');
        assert.ok(point.y >= lane.drawZone.y, 'y below draw zone');
        assert.ok(point.y <= lane.drawZone.y + lane.drawZone.h, 'y above draw zone');
      }
      assert.ok(wallContainsPoints(level.wall, lane.targetPoints, 12), 'projection escapes the wall');
    });

    test(`${level.tag} ${lane.name} starts with a blocked gate`, () => {
      const mirror = new MirrorGate(lane.mirror.initialAngle);
      assert.equal(mirror.aligned, false);
    });

    test(`${level.tag} ${lane.name} can be fully engraved`, () => {
      const session = new TraceSession({
        blueprintPoints: lane.blueprintPoints,
        coveragePoints: lane.coveragePoints,
      });
      session.beginStroke(lane.start.x, lane.start.y);
      for (const point of lane.blueprintPoints) {
        session.addPoint(point.x, point.y);
      }
      session.endStroke();
      const stats = session.finishIfComplete();
      assert.ok(stats.coverage >= 0.99, `coverage ${stats.coverage}`);
      assert.ok(stats.precision >= 0.99, `precision ${stats.precision}`);
      assert.equal(stats.complete, true);
    });
  }
}

test('level two keeps its two lanes and gates distinct', () => {
  const level = levels[1];
  const [port, starboard] = level.lanes;
  assert.notDeepEqual(port.switch, starboard.switch);
  assert.notDeepEqual(port.mirror, starboard.mirror);
  assert.notEqual(port.ballast.railY, starboard.ballast.railY);
  assert.equal(port.mirror.initialAngle, 90);
  assert.equal(starboard.mirror.initialAngle, 270);
});

test('wall containment reports escapes', () => {
  const wall = { x: 100, y: 100, w: 200, h: 100 };
  assert.equal(wallContainsPoints(wall, [{ x: 150, y: 150 }]), true);
  assert.equal(wallContainsPoints(wall, [{ x: 299, y: 199 }]), true);
  assert.equal(wallContainsPoints(wall, [{ x: 301, y: 150 }]), false);
  assert.equal(wallContainsPoints(wall, [{ x: 150, y: 201 }]), false);
  assert.equal(wallContainsPoints(wall, [{ x: 105, y: 150 }], 10), false);
});
