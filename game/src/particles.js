// Sunset Slipstream — sparks, dust, boost flames and skid marks: the visible
// speed. One clear job: make motion read without sound.

export class Particles {
  constructor() {
    this.list = [];
    this.skids = [];
  }

  spark(x, y, color = '#ffd166', n = 10) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 220;
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.25, max: 0.6, size: 2 + Math.random() * 2, color, kind: 'spark' });
    }
  }

  dust(x, y, n = 2) {
    for (let i = 0; i < n; i += 1) {
      this.list.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.5 + Math.random() * 0.3, max: 0.8, size: 5 + Math.random() * 7, color: '#d9b380', kind: 'dust' });
    }
  }

  flame(x, y, angle, n = 3) {
    for (let i = 0; i < n; i += 1) {
      const back = angle + Math.PI + (Math.random() - 0.5) * 0.5;
      const s = 140 + Math.random() * 120;
      this.list.push({ x, y, vx: Math.cos(back) * s, vy: Math.sin(back) * s, life: 0.22 + Math.random() * 0.14, max: 0.36, size: 4 + Math.random() * 4, color: Math.random() < 0.5 ? '#22d3ee' : '#ff9a3d', kind: 'flame' });
    }
  }

  skid(x, y, angle, strength) {
    if (this.skids.length > 420) this.skids.shift();
    this.skids.push({ x, y, angle, life: 6, strength });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i -= 1) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.2 * dt;
      p.vy *= 1 - 2.2 * dt;
    }
    for (let i = this.skids.length - 1; i >= 0; i -= 1) {
      this.skids[i].life -= dt;
      if (this.skids[i].life <= 0) this.skids.splice(i, 1);
    }
  }

  draw(ctx) {
    for (const s of this.skids) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = Math.min(0.5, (s.life / 6) * 0.5) * s.strength;
      ctx.fillStyle = '#1c1420';
      ctx.fillRect(-7, -8, 14, 3);
      ctx.fillRect(-7, 5, 14, 3);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      if (p.kind === 'dust') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }
}
