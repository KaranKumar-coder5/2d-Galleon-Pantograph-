import { DESIGN_HEIGHT as H, DESIGN_WIDTH as W } from './config.js';
import { clamp01 } from './math.js';
import { normalizeAngle } from './mirrors.js';
import { AmbientParticles, SparkField } from './particles.js';
import { floodWaterY } from './ballast.js';
import { paintScenery } from './scenery.js';

function withAlpha(hex, alpha) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const value = parseInt(full, 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function brassStroke(ctx, x1, y1, x2, y2) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, '#7a5622');
  g.addColorStop(0.28, '#e2b865');
  g.addColorStop(0.55, '#f7dfa1');
  g.addColorStop(0.8, '#b7843a');
  g.addColorStop(1, '#65461c');
  return g;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.view = { scale: 1, offsetX: 0, offsetY: 0, dpr: 1 };
    this.background = document.createElement('canvas');
    this.bgCtx = this.background.getContext('2d');
    this.bgKey = '';
    this.bgScale = 1;
    this.time = 0;
    this.ambient = new AmbientParticles(1308, 52);
    this.sparks = new SparkField(240);
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(width / W, height / H);
    this.view = {
      scale,
      offsetX: (width - W * scale) / 2,
      offsetY: (height - H * scale) / 2,
      dpr,
      cssWidth: width,
      cssHeight: height,
    };
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.background = document.createElement('canvas');
    this.bgCtx = this.background.getContext('2d');
    this.bgKey = '';
  }

  setLevel(level) {
    const key = `${level.id}:${this.view.dpr}`;
    if (this.bgKey === key && this.background.width) return;
    const bgScale = Math.min(2, Math.max(1, this.view.dpr));
    this.background.width = Math.round(W * bgScale);
    this.background.height = Math.round(H * bgScale);
    this.bgCtx.setTransform(bgScale, 0, 0, bgScale, 0, 0);
    this.bgCtx.clearRect(0, 0, W, H);
    paintScenery(this.bgCtx, level);
    this.bgScale = bgScale;
    this.bgKey = key;
  }

  burst(x, y, color, count = 14, power = 180) {
    this.sparks.burst(x, y, color, count, power);
  }

  clearEffects() {
    this.sparks.clear();
  }

  draw(game, rawDt) {
    const dt = game.state === 'paused' ? 0 : rawDt;
    this.time += dt;
    this.ambient.update(dt, this.time);
    if (game.state !== 'paused') this.sparks.update(rawDt);

    if (game.level) this.setLevel(game.level);

    const ctx = this.ctx;
    const { dpr, scale, offsetX, offsetY } = this.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#020b0e';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    let shakeX = 0;
    let shakeY = 0;
    if (game.shake > 0.2) {
      const amp = Math.min(13, game.shake);
      shakeX = Math.sin(this.time * 91.7) * amp;
      shakeY = Math.cos(this.time * 73.1) * amp * 0.7;
    }

    ctx.setTransform(
      dpr * scale,
      0,
      0,
      dpr * scale,
      dpr * (offsetX + shakeX * scale),
      dpr * (offsetY + shakeY * scale),
    );

    if (this.background.width) {
      ctx.drawImage(this.background, 0, 0, W, H);
    }

    this.drawUnderwaterLight(ctx, game);

    if (game.level) {
      for (const target of game.targets) {
        this.drawWallTarget(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawBlueprint(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawRailWarning(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawLinkage(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawProjectionBeam(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawBallast(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawMirror(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawSwitch(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawStylus(ctx, target, game);
      }
      for (const target of game.targets) {
        this.drawHandle(ctx, target, game);
      }
      this.drawPopups(ctx, game);
    }

    this.drawFlood(ctx, game);
    this.ambient.draw(ctx, this.time);
    this.sparks.draw(ctx);
    this.drawPressureVignette(ctx, game);
  }

  drawUnderwaterLight(ctx, game) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const sweep = (Math.sin(this.time * 0.14) + 1) / 2;
    const rays = [
      { x: 300 + sweep * 90, width: 110, alpha: 0.045 },
      { x: 900 - sweep * 120, width: 160, alpha: 0.03 },
      { x: 1340 + sweep * 60, width: 90, alpha: 0.04 },
    ];
    for (const ray of rays) {
      const g = ctx.createLinearGradient(ray.x, 0, ray.x + 180, 760);
      g.addColorStop(0, `rgba(140, 246, 230, ${ray.alpha})`);
      g.addColorStop(0.5, `rgba(86, 190, 180, ${ray.alpha * 0.45})`);
      g.addColorStop(1, 'rgba(40, 110, 110, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ray.x, 0);
      ctx.lineTo(ray.x + ray.width, 0);
      ctx.lineTo(ray.x + ray.width + 230, 700);
      ctx.lineTo(ray.x + 80, 700);
      ctx.closePath();
      ctx.fill();
    }

    if (game.level) {
      const wall = game.level.wall;
      const caustic = ctx.createRadialGradient(
        wall.x + wall.w * (0.4 + sweep * 0.15),
        wall.y + wall.h * 0.3,
        20,
        wall.x + wall.w * 0.5,
        wall.y + wall.h * 0.5,
        wall.w * 0.7,
      );
      caustic.addColorStop(0, 'rgba(86, 218, 208, 0.05)');
      caustic.addColorStop(1, 'rgba(86, 218, 208, 0)');
      ctx.fillStyle = caustic;
      ctx.fillRect(wall.x - 80, wall.y - 80, wall.w + 160, wall.h + 160);
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.055;
    ctx.strokeStyle = '#a5fff3';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      const baseY = 140 + i * 92;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 40) {
        const y = baseY + Math.sin(x * 0.008 + this.time * 0.5 + i) * 7;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWallTarget(ctx, target, game) {
    const lane = target.def;
    const points = lane.targetPoints;
    const accent = lane.accent;
    const complete = target.complete;
    const pulse = 0.65 + Math.sin(this.time * 2.2 + lane.blueprintCenter.x) * 0.35;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = withAlpha(accent, complete ? 0.13 : 0.05 + pulse * 0.04);
    ctx.lineWidth = complete ? 34 : 24;
    this.strokePolyline(ctx, points);
    ctx.globalCompositeOperation = 'source-over';

    ctx.strokeStyle = withAlpha(accent, complete ? 0.72 : 0.3);
    ctx.lineWidth = complete ? 7 : 5;
    this.strokePolyline(ctx, points);

    ctx.setLineDash([11, 9]);
    ctx.lineDashOffset = -this.time * 26;
    ctx.strokeStyle = withAlpha(lane.accentSoft, complete ? 0.95 : 0.72);
    ctx.lineWidth = 1.7;
    this.strokePolyline(ctx, points);
    ctx.setLineDash([]);

    // Live engraving from the pantograph, replayed on the giant wall.
    if (target.trace.drawn.length > 1) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = complete ? 'rgba(255, 226, 138, 0.22)' : withAlpha(accent, 0.2);
      ctx.lineWidth = complete ? 16 : 12;
      ctx.beginPath();
      let started = false;
      for (const p of target.trace.drawn) {
        const mapped = lane.pantograph.map(p);
        if (!started) {
          ctx.moveTo(mapped.x, mapped.y);
          started = true;
        } else {
          ctx.lineTo(mapped.x, mapped.y);
        }
      }
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';

      ctx.strokeStyle = complete ? '#ffe6a3' : lane.accentSoft;
      ctx.lineWidth = complete ? 4.2 : 3.2;
      ctx.beginPath();
      started = false;
      for (const p of target.trace.drawn) {
        const mapped = lane.pantograph.map(p);
        if (!started) {
          ctx.moveTo(mapped.x, mapped.y);
          started = true;
        } else {
          ctx.lineTo(mapped.x, mapped.y);
        }
      }
      ctx.stroke();
    }

    // Start and end glyphs.
    drawMarker(ctx, lane.targetStart.x, lane.targetStart.y, 13, lane.accentSoft, 'start', this.time);
    drawMarker(ctx, lane.targetEnd.x, lane.targetEnd.y, 10, lane.accent, 'end', this.time);

    if (complete) {
      ctx.save();
      const cx = lane.targetCenter.x;
      const cy = lane.targetCenter.y;
      ctx.translate(cx, cy);
      ctx.rotate(-0.16);
      ctx.font = 'bold 24px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 225, 146, 0.14)';
      ctx.fillText('ENGRAVED', 0, 6);
      ctx.strokeStyle = 'rgba(255, 225, 146, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeText('ENGRAVED', 0, 0);
      ctx.fillStyle = 'rgba(255, 240, 190, 0.5)';
      ctx.fillText('ENGRAVED', 0, 0);
      ctx.restore();
    } else {
      const bboxRight = Math.max(...points.map((p) => p.x));
      const bboxBottom = Math.max(...points.map((p) => p.y));
      ctx.fillStyle = withAlpha(lane.accent, 0.65);
      ctx.font = '9px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(
        `${Math.round(target.trace.stats.coverage * 100)}% COVERAGE`,
        bboxRight + 6,
        bboxBottom + 24,
      );
    }

    // Completion flash.
    if (target.completeFlash > 0) {
      const a = clamp01(target.completeFlash);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 239, 178, ${a * 0.5})`;
      ctx.lineWidth = 20 * a;
      this.strokePolyline(ctx, points);
    }
    ctx.restore();
  }

  drawBlueprint(ctx, target, game) {
    const lane = target.def;
    const trace = target.trace;
    const points = lane.blueprintPoints;
    const accent = lane.accent;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.strokeStyle = 'rgba(23, 50, 58, 0.16)';
    ctx.lineWidth = 7;
    this.strokePolyline(ctx, points);

    ctx.strokeStyle = 'rgba(23, 50, 58, 0.75)';
    ctx.lineWidth = 2.2;
    this.strokePolyline(ctx, points);

    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = withAlpha(accent, 0.45);
    ctx.lineWidth = 1.3;
    ctx.lineDashOffset = this.time * 10;
    this.strokePolyline(ctx, points);
    ctx.setLineDash([]);

    // Inked coverage highlights.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < trace.coveragePoints.length; i += 1) {
      if (!trace.covered[i]) continue;
      const p = trace.coveragePoints[i];
      ctx.fillStyle = withAlpha(lane.accentSoft, 0.12);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = withAlpha(accent, 0.9);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    drawMarker(ctx, lane.start.x, lane.start.y, 11, lane.accent, 'start', this.time);
    drawMarker(ctx, lane.end.x, lane.end.y, 8, 'rgba(23, 50, 58, 0.9)', 'end', this.time);

    // Drawn ink on the miniature sheet.
    if (trace.drawn.length > 1) {
      ctx.strokeStyle = 'rgba(20, 60, 63, 0.26)';
      ctx.lineWidth = 6;
      this.strokePolyline(ctx, trace.drawn);
      ctx.strokeStyle = lane.accentSoft;
      ctx.lineWidth = 2.1;
      this.strokePolyline(ctx, trace.drawn);
    }

    if (target.completeFlash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 245, 200, ${clamp01(target.completeFlash) * 0.4})`;
      ctx.lineWidth = 10;
      this.strokePolyline(ctx, points);
    }

    // "Drag" callout for a fresh sheet.
    if (!target.complete && trace.drawn.length === 0 && game.state === 'playing') {
      const hx = target.handle.x;
      const hy = target.handle.y;
      const pulse = 0.5 + Math.sin(this.time * 3.2) * 0.5;
      ctx.strokeStyle = withAlpha(accent, 0.25 + pulse * 0.35);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(hx, hy, 28 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = withAlpha(accent, 0.85);
      ctx.font = '8px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG THE TRACER', lane.blueprintCenter.x, lane.board.y - 9);
    }

    ctx.restore();
  }

  drawLinkage(ctx, target, game) {
    const lane = target.def;
    const { anchor } = lane.pantograph;
    const ratio = lane.pantograph.ratio;
    const t = target.handle;
    const d = lane.pantograph.map(t);
    const dx = d.x - anchor.x;
    const dy = d.y - anchor.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const offset = 9;

    const ax1 = anchor.x + px * offset;
    const ay1 = anchor.y + py * offset;
    const ax2 = anchor.x - px * offset;
    const ay2 = anchor.y - py * offset;

    ctx.save();
    ctx.lineCap = 'round';

    // Shadow of the linkage.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(ax1 + 4, ay1 + 7);
    ctx.lineTo(d.x + px * offset + 4, d.y + py * offset + 7);
    ctx.moveTo(ax2 + 4, ay2 + 7);
    ctx.lineTo(d.x - px * offset + 4, d.y - py * offset + 7);
    ctx.stroke();

    // Twin brass rails.
    ctx.strokeStyle = brassStroke(ctx, anchor.x, anchor.y, d.x, d.y);
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(ax1, ay1);
    ctx.lineTo(d.x + px * offset, d.y + py * offset);
    ctx.moveTo(ax2, ay2);
    ctx.lineTo(d.x - px * offset, d.y - py * offset);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 249, 223, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax1 - 1, ay1 - 1);
    ctx.lineTo(d.x + px * offset - 1, d.y + py * offset - 1);
    ctx.moveTo(ax2 - 1, ay2 - 1);
    ctx.lineTo(d.x - px * offset - 1, d.y - py * offset - 1);
    ctx.stroke();

    // Cross braces, with the tracer pivot at the 1/ratio point.
    const braceAt = (f) => {
      const bx = anchor.x + dx * f;
      const by = anchor.y + dy * f;
      ctx.strokeStyle = 'rgba(150, 108, 52, 0.9)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(bx + px * (offset + 2), by + py * (offset + 2));
      ctx.lineTo(bx - px * (offset + 2), by - py * (offset + 2));
      ctx.stroke();
      ctx.fillStyle = '#3a2a12';
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    };
    braceAt(0.5);
    braceAt(0.76);

    // Tracer joint.
    const tOnRail = { x: anchor.x + dx / ratio, y: anchor.y + dy / ratio };
    ctx.strokeStyle = 'rgba(83, 60, 26, 0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(tOnRail.x + px * 14, tOnRail.y + py * 14);
    ctx.lineTo(tOnRail.x - px * 14, tOnRail.y - py * 14);
    ctx.stroke();

    // Anchor mount.
    drawJoint(ctx, anchor.x, anchor.y, 17, true);
    // Tracer carriage.
    drawJoint(ctx, tOnRail.x, tOnRail.y, 9, false);
    // Stylus carriage.
    drawJoint(ctx, d.x, d.y, 10, false, lane.accent);

    // Ratio plaque on the arm.
    const mx = anchor.x + dx * 0.34;
    const my = anchor.y + dy * 0.34;
    ctx.save();
    ctx.translate(mx, my);
    let angle = Math.atan2(dy, dx);
    if (angle > Math.PI / 2) angle -= Math.PI;
    if (angle < -Math.PI / 2) angle += Math.PI;
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(13, 28, 29, 0.9)';
    const label = `×${ratio}`;
    ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
    const textWidth = ctx.measureText(label).width;
    ctx.beginPath();
    ctx.roundRect(-textWidth / 2 - 7, -9, textWidth + 14, 18, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 151, 63, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f4d48b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
    ctx.restore();
  }

  drawProjectionBeam(ctx, target, game) {
    const lane = target.def;
    const t = target.handle;
    const d = lane.pantograph.map(t);
    const mirror = target.mirror;
    const aligned = mirror.aligned;
    const accent = lane.accent;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    if (aligned) {
      const g = ctx.createLinearGradient(t.x, t.y, d.x, d.y);
      g.addColorStop(0, withAlpha(accent, 0.08));
      g.addColorStop(0.5, withAlpha(accent, 0.34));
      g.addColorStop(1, withAlpha(accent, 0.14));
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 10]);
      ctx.lineDashOffset = -this.time * 90;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = withAlpha(accent, 0.6);
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const m = lane.mirror;
      ctx.strokeStyle = 'rgba(255, 120, 84, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 8]);
      ctx.lineDashOffset = this.time * 70;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Deflected spill.
      ctx.strokeStyle = 'rgba(255, 122, 89, 0.26)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x + 54, m.y - 54);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 122, 89, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 150, 120, 0.5)';
      ctx.font = '8px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NO PROJECTION', d.x, d.y + 34);
    }
    ctx.restore();
  }

  drawMirror(ctx, target, game) {
    const lane = target.def;
    const mirror = target.mirror;
    const { x, y } = lane.mirror;
    const aligned = mirror.aligned;
    const angle = normalizeAngle(mirror.angle);
    const color = aligned ? lane.accent : '#ff7a59';
    const pulse = 0.55 + Math.sin(this.time * (aligned ? 2 : 5)) * 0.25;

    ctx.save();
    ctx.translate(x, y);

    // Halo.
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(0, 0, 14, 0, 0, 92);
    halo.addColorStop(0, withAlpha(color, aligned ? 0.16 : 0.1));
    halo.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Brass ring.
    ctx.strokeStyle = brassStroke(ctx, -46, -46, 46, 46);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 + pulse * 0.2})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating glass.
    ctx.save();
    ctx.rotate((angle * Math.PI) / 180);
    const glass = ctx.createLinearGradient(-36, 0, 36, 0);
    glass.addColorStop(0, 'rgba(86, 214, 207, 0.24)');
    glass.addColorStop(0.3, 'rgba(218, 255, 249, 0.92)');
    glass.addColorStop(0.55, 'rgba(110, 195, 193, 0.55)');
    glass.addColorStop(1, 'rgba(34, 108, 114, 0.25)');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.ellipse(0, 0, 37, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 151, 63, 0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 33, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(-12, -3, 8, 2.4, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Angle pointer on the ring.
    const pointerAngle = ((angle - 90) * Math.PI) / 180;
    ctx.fillStyle = aligned ? lane.accentSoft : '#ffb09a';
    ctx.beginPath();
    ctx.arc(Math.cos(pointerAngle) * 50, Math.sin(pointerAngle) * 50, 3.4, 0, Math.PI * 2);
    ctx.fill();

    if (!aligned) {
      ctx.strokeStyle = 'rgba(255, 122, 89, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-28, -28);
      ctx.lineTo(28, 28);
      ctx.moveTo(28, -28);
      ctx.lineTo(-28, 28);
      ctx.stroke();
    }

    if (mirror.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = withAlpha(color, mirror.flash * 0.65);
      ctx.lineWidth = 10 * mirror.flash;
      ctx.beginPath();
      ctx.arc(0, 0, 48 + (1 - mirror.flash) * 30, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Readout.
    ctx.fillStyle = aligned ? withAlpha(lane.accent, 0.92) : 'rgba(255, 150, 120, 0.92)';
    ctx.font = '9px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${angle}° ${aligned ? 'OPEN' : 'BLOCKED'}`, 0, 56);

    ctx.restore();
  }

  drawSwitch(ctx, target, game) {
    const lane = target.def;
    const mirror = target.mirror;
    const { x, y } = lane.switch;
    const aligned = mirror.aligned;
    const color = aligned ? lane.accent : '#ff9a70';
    const pulse = 0.5 + Math.sin(this.time * 4.2) * 0.5;

    ctx.save();
    // Click affordance for blocked gates.
    if (!aligned && !target.complete) {
      ctx.strokeStyle = `rgba(255, 122, 89, ${0.2 + pulse * 0.4})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.roundRect(x - 45, y - 30, 90, 54, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 170, 140, 0.85)';
      ctx.font = '8px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('CLICK · ROTATE 45°', x, y - 36);
    }

    // Lever.
    const leverAngle = aligned ? -0.72 : 0.58;
    const bob = mirror.flash * Math.sin(this.time * 30) * 0.06;
    ctx.save();
    ctx.translate(x, y - 2);
    ctx.rotate(leverAngle + bob);
    ctx.strokeStyle = brassStroke(ctx, 0, 0, 0, -24);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -25);
    ctx.stroke();
    ctx.fillStyle = aligned ? '#d8fff8' : '#ffd0bd';
    ctx.beginPath();
    ctx.arc(0, -27, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 35, 32, 0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(8, 20, 22, 0.9)';
    ctx.beginPath();
    ctx.arc(x, y - 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = brassStroke(ctx, x - 8, y - 8, x + 8, y + 8);
    ctx.lineWidth = 2;
    ctx.stroke();

    // Status LED.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 23, y + 9, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = withAlpha(color, aligned ? 0.3 : 0.2 + pulse * 0.3);
    ctx.beginPath();
    ctx.arc(x + 23, y + 9, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawStylus(ctx, target, game) {
    const lane = target.def;
    const d = lane.pantograph.map(target.handle);
    const aligned = target.mirror.aligned;
    const color = target.complete ? '#ffe6a3' : aligned ? lane.accent : '#ff8c6d';
    const pulse = 0.5 + Math.sin(this.time * 5.4) * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(d.x, d.y, 2, d.x, d.y, aligned ? 30 : 20);
    glow.addColorStop(0, withAlpha(color, aligned ? 0.45 : 0.2));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(d.x, d.y, aligned ? 30 : 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    ctx.strokeStyle = withAlpha(color, 0.65);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 12 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair.
    ctx.strokeStyle = withAlpha(color, 0.5);
    ctx.beginPath();
    ctx.moveTo(d.x - 19, d.y);
    ctx.lineTo(d.x - 7, d.y);
    ctx.moveTo(d.x + 7, d.y);
    ctx.lineTo(d.x + 19, d.y);
    ctx.moveTo(d.x, d.y - 19);
    ctx.lineTo(d.x, d.y - 7);
    ctx.moveTo(d.x, d.y + 7);
    ctx.lineTo(d.x, d.y + 19);
    ctx.stroke();

    ctx.fillStyle = aligned ? '#f7fff9' : 'rgba(255, 170, 145, 0.7)';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 3, 0, Math.PI * 2);
    ctx.fill();

    // Fine "drawn by" caption only when aligned.
    if (aligned && !target.complete) {
      ctx.fillStyle = withAlpha(lane.accent, 0.5);
      ctx.font = '7px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`STYLUS ×${lane.ratio}`, d.x + 18, d.y + 20);
    }
    ctx.restore();
  }

  drawHandle(ctx, target, game) {
    const lane = target.def;
    const h = target.handle;
    const active = game.activeIndex === game.targets.indexOf(target);
    const engaged = target.trace.penDown;
    const stunned = target.stun > 0;
    const color = stunned ? '#ff5a4d' : engaged ? '#fff3cf' : lane.accentSoft;
    const pulse = 0.5 + Math.sin(this.time * 3.6) * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, 34);
    glow.addColorStop(0, withAlpha(color, stunned ? 0.3 : 0.26));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    if (active && !target.complete) {
      ctx.strokeStyle = withAlpha(color, 0.35 + pulse * 0.25);
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 6]);
      ctx.lineDashOffset = -this.time * 16;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(h.x + 3, h.y + 5, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Knob.
    const knob = ctx.createRadialGradient(h.x - 4, h.y - 5, 1, h.x, h.y, 13);
    knob.addColorStop(0, '#fff6d5');
    knob.addColorStop(0.35, '#e4b764');
    knob.addColorStop(0.8, '#9b6c28');
    knob.addColorStop(1, '#4e3413');
    ctx.fillStyle = knob;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = stunned ? 'rgba(255, 90, 77, 0.9)' : 'rgba(50, 34, 13, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 235, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = stunned ? '#ff8e7a' : color;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 2.8, 0, Math.PI * 2);
    ctx.fill();

    if (stunned) {
      ctx.strokeStyle = 'rgba(255, 90, 77, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 20 + Math.sin(this.time * 22) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 160, 140, 0.9)';
      ctx.font = '8px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('STUNNED', h.x, h.y - 24);
    }
    ctx.restore();
  }

  drawRailWarning(ctx, target, game) {
    const lane = target.def;
    const ballast = target.ballast;
    const c = lane.ballast;
    const y = c.railY;
    if (!ballast.active) return;

    if (ballast.warningActive) {
      const t = ballast.warningProgress;
      const pulse = 0.45 + Math.sin(this.time * 15) * 0.2 + t * 0.35;
      const left = lane.table.x - 60;
      const right = lane.table.x + lane.table.w + 60;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 92, 58, ${0.06 + t * 0.12})`;
      ctx.fillRect(left, y - 14, right - left, 28);
      ctx.strokeStyle = `rgba(255, 150, 90, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 190, 140, ${0.65 + t * 0.3})`;
      ctx.font = '8px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BALLAST INBOUND · LIFT TO DODGE', (left + right) / 2, y - 20);

      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        const cx = lane.table.x + lane.table.w / 2 + Math.cos(a) * 100;
        const cy = y + Math.sin(a) * 9;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawBallast(ctx, target, game) {
    const ballast = target.ballast;
    const lane = target.def;
    if (!ballast.active) return;
    const c = lane.ballast;

    for (const ball of ballast.balls) {
      const y = ball.y;
      const r = ball.r;
      ctx.save();

      if (ball.age < 0.22) {
        const a = 1 - ball.age / 0.22;
        ctx.globalCompositeOperation = 'lighter';
        const flash = ctx.createRadialGradient(c.fromX, y, 2, c.fromX, y, 55);
        flash.addColorStop(0, `rgba(255, 226, 160, ${a * 0.65})`);
        flash.addColorStop(1, 'rgba(255, 150, 60, 0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(c.fromX, y, 55, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }

      // Speed shadow.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(ball.x + 8, y + r * 0.9, r * 1.15, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 160, 100, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ball.x - Math.sign(ball.vx) * r * 2.6, y - 3);
      ctx.lineTo(ball.x - Math.sign(ball.vx) * r * 0.8, y - 3);
      ctx.stroke();

      const iron = ctx.createRadialGradient(
        ball.x - r * 0.35,
        y - r * 0.42,
        r * 0.1,
        ball.x,
        y,
        r,
      );
      iron.addColorStop(0, '#9f9c8b');
      iron.addColorStop(0.3, '#5d5f57');
      iron.addColorStop(0.7, '#2b302e');
      iron.addColorStop(1, '#0b0f0f');
      ctx.fillStyle = iron;
      ctx.beginPath();
      ctx.arc(ball.x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(ball.x, y);
      ctx.rotate(ball.spin);
      ctx.strokeStyle = 'rgba(12, 14, 13, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, -0.5, 1.4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(10, 12, 11, 0.9)';
      ctx.beginPath();
      ctx.arc(r * 0.42, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255, 255, 240, 0.42)';
      ctx.beginPath();
      ctx.ellipse(ball.x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.1, -0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPopups(ctx, game) {
    if (!game.popups) return;
    ctx.save();
    ctx.textAlign = 'center';
    for (const popup of game.popups) {
      const t = popup.life / popup.maxLife;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = popup.color;
      ctx.font = `${popup.big ? 'bold 18px' : '12px'} "Cascadia Code", Consolas, monospace`;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 5;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.restore();
  }

  drawFlood(ctx, game) {
    const pressure = game.pressure || 0;
    const surfaceY = floodWaterY(pressure, H);
    const amp = 5 + pressure * 0.04;

    ctx.save();
    const water = ctx.createLinearGradient(0, surfaceY, 0, H);
    water.addColorStop(0, `rgba(32, 111, 120, ${0.16 + pressure * 0.0025})`);
    water.addColorStop(0.35, `rgba(11, 63, 73, ${0.3 + pressure * 0.003})`);
    water.addColorStop(1, 'rgba(2, 17, 22, 0.86)');
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, surfaceY);
    for (let x = 0; x <= W; x += 24) {
      const y = surfaceY + Math.sin(x * 0.015 + this.time * 1.15) * amp + Math.sin(x * 0.031 - this.time * 0.8) * 2.5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(126, 240, 226, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 18) {
      const y = surfaceY + Math.sin(x * 0.015 + this.time * 1.15) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (pressure > 55) {
      ctx.strokeStyle = `rgba(255, 108, 80, ${(pressure - 55) / 300 + Math.sin(this.time * 5) * 0.03})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 18) {
        const y = surfaceY + 7 + Math.sin(x * 0.021 - this.time * 1.5) * (amp * 0.7);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPressureVignette(ctx, game) {
    const pressure = game.pressure || 0;
    if (pressure < 45) return;
    const intensity = (pressure - 45) / 55;
    const pulse = 0.6 + Math.sin(this.time * 4.2) * 0.4;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.78);
    g.addColorStop(0, 'rgba(120, 20, 10, 0)');
    g.addColorStop(1, `rgba(150, 32, 18, ${intensity * (0.16 + pulse * 0.1)})`);
    ctx.fillStyle = g;
    ctx.fillRect(-30, -30, W + 60, H + 60);
  }

  strokePolyline(ctx, points) {
    if (!points || points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }
}

function drawJoint(ctx, x, y, radius, large = false, accent = '#f4d48b') {
  ctx.save();
  ctx.fillStyle = '#1a150d';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = brassStroke(ctx, x - radius, y - radius, x + radius, y + radius);
  ctx.lineWidth = large ? 5 : 3.5;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(x, y, large ? 4 : 2.4, 0, Math.PI * 2);
  ctx.fill();
  if (large) {
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.fillStyle = '#6f5125';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * (radius - 5), y + Math.sin(a) * (radius - 5), 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMarker(ctx, x, y, radius, color, kind, time) {
  ctx.save();
  const pulse = 0.6 + Math.sin(time * 3.2) * 0.4;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  if (kind === 'start') {
    ctx.globalAlpha = 0.35 + pulse * 0.45;
    ctx.beginPath();
    ctx.arc(x, y, radius + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.globalAlpha = 0.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-radius * 0.5, -radius * 0.5, radius, radius);
    ctx.restore();
  }
  ctx.restore();
}
