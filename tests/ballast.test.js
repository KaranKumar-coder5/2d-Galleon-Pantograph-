import test from 'node:test';
import assert from 'node:assert/strict';
import { BallastLane, floodWaterY } from '../js/ballast.js';

const CONFIG = {
  railY: 300,
  fromX: 1000,
  toX: -100,
  speed: 300,
  interval: 2,
  warning: 1,
  ballRadius: 20,
  handleRadius: 16,
  startDelay: 0.5,
  startDirection: -1,
};

function drainTypes(lane) {
  return lane.drainEvents().map((event) => event.type);
}

test('an inactive lane schedules nothing', () => {
  const lane = new BallastLane(CONFIG);
  const events = lane.update(10, { handle: { x: 500, y: 300 } });
  assert.equal(events, undefined);
  assert.equal(lane.phase, 'idle');
  assert.equal(lane.balls.length, 0);
  assert.deepEqual(drainTypes(lane), []);
});

test('activation waits out the start delay, then telegraphs a launch', () => {
  const lane = new BallastLane(CONFIG);
  lane.activate();
  lane.update(0.49);
  assert.equal(lane.phase, 'idle');
  assert.deepEqual(drainTypes(lane), []);

  lane.update(0.02);
  assert.equal(lane.phase, 'warn');
  assert.deepEqual(drainTypes(lane), ['warning']);
  assert.equal(lane.warningActive, true);

  lane.update(0.5);
  assert.equal(lane.warningProgress, 0.5);

  lane.update(0.51);
  assert.equal(lane.phase, 'idle');
  assert.equal(lane.balls.length, 1);
  assert.deepEqual(drainTypes(lane), ['launch']);
  assert.equal(lane.balls[0].x, 1000 + -300 * 0.51);
  assert.equal(lane.launchCount, 1);
});

test('immediate activation shortens the first delay', () => {
  const lane = new BallastLane(CONFIG);
  lane.activate(true);
  lane.update(0.2);
  assert.equal(lane.phase, 'warn');
});

test('rolling iron advances at the configured speed and spin', () => {
  const lane = new BallastLane(CONFIG);
  lane.activate();
  lane.update(1.6);
  lane.update(1.1);
  const ball = lane.balls[0];
  assert.ok(ball);
  const startX = ball.x;
  const startSpin = ball.spin;
  lane.update(0.25);
  assert.equal(ball.x, startX - 300 * 0.25);
  assert.ok(ball.spin < startSpin);
  assert.ok(ball.age >= 0.25);
});

test('a ball within reach of the handle reports a single hit', () => {
  const lane = new BallastLane(CONFIG);
  lane.activate();
  lane.launch();
  lane.drainEvents();
  const ball = lane.balls[0];
  ball.x = 500;
  const handle = { x: 500, y: 300 };
  lane.update(0.016, { handle, canHit: true });
  let events = lane.drainEvents();
  assert.deepEqual(events.map((event) => event.type), ['hit']);
  assert.equal(ball.hit, true);

  lane.update(0.016, { handle, canHit: true });
  events = lane.drainEvents();
  assert.equal(events.some((event) => event.type === 'hit'), false);
});

test('stunned or protected handles are not hit', () => {
  const lane = new BallastLane(CONFIG);
  lane.activate();
  lane.launch();
  lane.balls[0].x = 500;
  lane.update(0.016, { handle: { x: 500, y: 300 }, canHit: false });
  assert.equal(lane.balls[0].hit, false);
  assert.equal(lane.drainEvents().some((event) => event.type === 'hit'), false);
});

test('balls are discarded once they pass the far end of the rail', () => {
  const lane = new BallastLane(CONFIG);
  lane.activate();
  lane.launch();
  assert.equal(lane.balls.length, 1);
  lane.update(4);
  assert.equal(lane.balls.length, 0);
});

test('reset clears phase, balls, events and launch count', () => {
  const lane = new BallastLane(CONFIG);
  lane.activate();
  lane.launch();
  lane.phase = 'warn';
  lane.reset();
  assert.equal(lane.active, false);
  assert.equal(lane.phase, 'idle');
  assert.equal(lane.balls.length, 0);
  assert.equal(lane.launchCount, 0);
  assert.deepEqual(drainTypes(lane), []);
  assert.equal(lane.nextIn, CONFIG.startDelay);
});

test('the flood line rises with ballast pressure and clamps at the ends', () => {
  assert.equal(floodWaterY(0, 900), 882);
  assert.equal(floodWaterY(100, 900), 647);
  assert.equal(floodWaterY(-50, 900), 882);
  assert.equal(floodWaterY(150, 900), 647);
  assert.ok(floodWaterY(50, 900) < floodWaterY(25, 900));
});
