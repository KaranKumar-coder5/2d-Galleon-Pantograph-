import test from 'node:test';
import assert from 'node:assert/strict';
import { TraceSession, gradeFromStats } from '../js/tracing.js';

function straightBlueprint(count = 20, spacing = 30) {
  return Array.from({ length: count }, (_, i) => ({ x: i * spacing, y: 100 }));
}

function traceThrough(points) {
  const blueprint = straightBlueprint();
  const session = new TraceSession({ blueprintPoints: blueprint, coveragePoints: blueprint });
  session.beginStroke(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    session.addPoint(points[i].x, points[i].y);
  }
  session.endStroke();
  return { session, blueprint };
}

test('a stroke along the blueprint scores full coverage and precision', () => {
  const blueprint = straightBlueprint();
  const { session } = traceThrough(blueprint);
  const stats = session.finishIfComplete();
  assert.equal(stats.coverage, 1);
  assert.equal(stats.precision, 1);
  assert.equal(stats.accuracy, 1);
  assert.equal(stats.complete, true);
});

test('coverage grows only as far as the stroke reaches', () => {
  const blueprint = straightBlueprint();
  const { session } = traceThrough(blueprint.slice(0, 11));
  const stats = session.evaluate();
  assert.equal(stats.coverage, 11 / 20);
  assert.equal(stats.precision, 1);
  assert.equal(session.finishIfComplete().complete, false);
});

test('exactly the required 85% coverage completes the engraving', () => {
  const blueprint = straightBlueprint();
  const { session } = traceThrough(blueprint.slice(0, 17));
  const stats = session.finishIfComplete();
  assert.equal(stats.coverage, 0.85);
  assert.equal(stats.complete, true);
});

test('one sample short of 85% is rejected', () => {
  const blueprint = straightBlueprint();
  const { session } = traceThrough(blueprint.slice(0, 16));
  assert.equal(session.finishIfComplete().complete, false);
});

test('a scribble far from the target has no coverage and no precision', () => {
  const blueprint = straightBlueprint();
  const session = new TraceSession({ blueprintPoints: blueprint, coveragePoints: blueprint });
  session.beginStroke(0, 700);
  for (let x = 30; x <= 900; x += 30) session.addPoint(x, 700);
  session.endStroke();
  const stats = session.finishIfComplete();
  assert.equal(stats.coverage, 0);
  assert.equal(stats.precision, 0);
  assert.equal(stats.complete, false);
});

test('stray ink reduces precision even with full coverage', () => {
  const blueprint = straightBlueprint();
  const { session } = traceThrough(blueprint);
  session.beginStroke(0, 700);
  for (let x = 30; x <= 570; x += 30) session.addPoint(x, 700);
  session.endStroke();
  const stats = session.evaluate();
  assert.equal(stats.coverage, 1);
  assert.ok(stats.precision < 1);
  assert.ok(stats.precision > 0);
});

test('ink outside the tolerance band does not count towards precision', () => {
  const blueprint = straightBlueprint();
  const { session } = traceThrough(blueprint.map((p) => ({ x: p.x, y: p.y + 20 })));
  const stats = session.evaluate();
  assert.equal(stats.precision, 0);
  assert.equal(stats.coverage, 0);
});

test('sample spacing suppresses duplicate points unless forced', () => {
  const blueprint = straightBlueprint();
  const session = new TraceSession({ blueprintPoints: blueprint, coveragePoints: blueprint });
  session.beginStroke(0, 100);
  assert.equal(session.addPoint(1, 100), false);
  assert.equal(session.addPoint(10, 100), true);
  assert.equal(session.addPoint(10.5, 100), false);
  assert.equal(session.addPoint(10.5, 100, true), true);
  assert.equal(session.drawn.length, 3);
});

test('ending and locking a stroke stops further capture', () => {
  const blueprint = straightBlueprint();
  const session = new TraceSession({ blueprintPoints: blueprint, coveragePoints: blueprint });
  session.beginStroke(0, 100);
  session.endStroke();
  assert.equal(session.addPoint(300, 100), false);
  session.beginStroke(0, 100);
  session.lock();
  assert.equal(session.penDown, false);
  assert.equal(session.beginStroke(0, 100), false);
  assert.equal(session.addPoint(300, 100), false);
});

test('sessions require at least two blueprint points', () => {
  assert.throws(() => new TraceSession({ blueprintPoints: [{ x: 0, y: 0 }] }), /polyline/);
});

test('grades step down with coverage and precision', () => {
  assert.equal(gradeFromStats({ coverage: 0.99, precision: 0.95 }), 'S');
  assert.equal(gradeFromStats({ coverage: 0.97, precision: 0.9 }), 'S');
  assert.equal(gradeFromStats({ coverage: 0.96, precision: 0.89 }), 'A');
  assert.equal(gradeFromStats({ coverage: 0.94, precision: 0.8 }), 'A');
  assert.equal(gradeFromStats({ coverage: 0.9, precision: 0.7 }), 'B');
  assert.equal(gradeFromStats({ coverage: 0.88, precision: 0.68 }), 'B');
  assert.equal(gradeFromStats({ coverage: 0.87, precision: 0.99 }), 'C');
  assert.equal(gradeFromStats({ coverage: 1, precision: 0.5 }), 'C');
});
