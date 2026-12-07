import { DESIGN_HEIGHT, DESIGN_WIDTH } from './config.js';
import { seededRandom } from './math.js';

export class AmbientParticles {
  constructor(seed = 1308, count = 54) {
    this.random = seededRandom(seed);
    this.items = [];
    this.spawn(count);
  }

  spawn(count) {
    for (let i = 0; i < count; i += 1) {
      this.items.push(this.make(true));
    }
  }

  make(initial = false) {
    const r = this.random;
    const bubble = r() > 0.42;
    return {
      x: r() * DESIGN_WIDTH,
      y: initial ? r() * DESIGN_HEIGHT : DESIGN_HEIGHT + 20 + r() * 80,
      r: bubble ? 1.5 + r() * 5.5 : 0.8 + r() * 2.4,
      speed: bubble ? 10 + r() * 26 : 4 + r() * 9,
      drift: 6 + r() * 18,
      phase: r() * Math.PI * 2,
      alpha: 0.1 + r() * 0.35,
      bubble,
    };
  }

  update(dt, time) {
    for (const p of this.items) {
      p.y -= p.speed * dt;
      p.x += Math.sin(time * 0.4 + p.phase) * p.drift * dt;
      if (p.y < -20) {
        Object.assign(p, this.make(false));
      }
    }
  }

  draw(ctx, time) {
    for (const p of this.items) {
      if (p.bubble) {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(160, 247, 236, ${p.alpha})`;
        ctx.lineWidth = 1;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = `rgba(220, 255, 250, ${p.alpha * 0.5})`;
        ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, Math.max(0.5, p.r * 0.25), 0, Math.PI * 2);
        ctx.fill();
      } else {
        const glow = 0.4 + Math.sin(time * 1.6 + p.phase) * 0.25;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 224, 150, ${p.alpha * glow})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export class SparkField {
  constructor(max = 220) {
    this.max = max;
    this.items = [];
  }

  clear() {
    this.items = [];
  }

  burst(x, y, color, count = 14, power = 180) {
    for (let i = 0; i < count; i += 1) {
      if (this.items.length >= this.max) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.25 + Math.random() * 0.9);
      const life = 0.35 + Math.random() * 0.55;
      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life,
        maxLife: life,
        size: 1 + Math.random() * 2.8,
        color,
        gravity: 120 + Math.random() * 120,
      });
    }
  }

  update(dt) {
    for (const p of this.items) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.4 * dt;
    }
    this.items = this.items.filter((p) => p.life > 0);
  }

  draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.items) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
