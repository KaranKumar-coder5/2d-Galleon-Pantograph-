import { Game } from './game.js';

const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);
window.__g1308 = game;
game.boot();

let last = performance.now();
let resizeFrame = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt);
  game.render(dt);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  if (resizeFrame) cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    game.resize();
  });
});

window.addEventListener('orientationchange', () => {
  setTimeout(() => game.resize(), 220);
});

document.addEventListener('visibilitychange', () => {
  game.handleVisibility();
});
