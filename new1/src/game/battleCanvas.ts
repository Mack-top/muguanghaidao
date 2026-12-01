import type { Frame } from './battleEngine';

export interface SceneShip {
  id: string;
  name: string;
  side: 'player' | 'enemy';
  hp: number;
  maxHp: number;
}

interface Projectile {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0: number;
  dur: number;
  onArrive: () => void;
}

interface Ring {
  x: number;
  y: number;
  t0: number;
  dur: number;
  color: string;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  t0: number;
  dur: number;
  big: boolean;
  color: string;
}

const C = {
  seaTop: '#143550',
  seaBottom: '#0a1a2a',
  wave: 'rgba(150,200,220,0.14)',
  hullPlayer: '#6a4628',
  hullEnemy: '#2d323b',
  sailPlayer: '#e0a63c',
  sailEnemy: '#c34b3a',
  mast: '#d9c9a6',
  hpPlayer: '#5cc0d0',
  hpEnemy: '#e8796a',
  text: 'rgba(222,230,238,0.9)',
  crit: '#f1c361',
  heal: '#7fd3a0',
  shot: '#f3d28b',
};

const SANS = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';

/** 纯 Canvas 2D 的海战场景：海面、舰船、弹道、命中特效与伤害飘字 */
export class BattleScene {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private running = false;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private ships: SceneShip[] = [];
  private projectiles: Projectile[] = [];
  private rings: Ring[] = [];
  private floaters: Floater[] = [];
  private hitAt = new Map<string, number>();
  private ultAt = new Map<string, number>();
  private shakeUntil = 0;
  private reduced: boolean;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D 不可用');
    this.ctx = ctx;
    this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  resize(width: number, height: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, Math.floor(width));
    this.h = Math.max(1, Math.floor(height));
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.draw(performance.now());
  }

  setShips(ships: SceneShip[]) {
    this.ships = ships;
    this.projectiles = [];
    this.rings = [];
    this.floaters = [];
    this.hitAt.clear();
    this.ultAt.clear();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private loop = (now: number) => {
    if (!this.running) return;
    this.draw(now);
    this.raf = requestAnimationFrame(this.loop);
  };

  private slot(id: string) {
    const ship = this.ships.find((s) => s.id === id);
    if (!ship) return null;
    const same = this.ships.filter((s) => s.side === ship.side);
    const i = same.indexOf(ship);
    const n = Math.max(1, same.length);
    const narrow = this.w < 560;
    const x = this.w * (ship.side === 'player' ? (narrow ? 0.22 : 0.27) : narrow ? 0.78 : 0.73);
    const spacing = Math.min(58, (this.h - 48) / n);
    const y = this.h / 2 + (i - (n - 1) / 2) * spacing;
    return { x, y };
  }

  /** 应用一帧：发射弹道，命中后结算血量与特效 */
  applyFrame(frame: Frame) {
    const now = performance.now();
    const a = this.slot(frame.actorId);
    const t = this.slot(frame.targetId);
    if (!a || !t) {
      this.impact(frame, now);
      return;
    }
    if (frame.ultimate) this.ultAt.set(frame.actorId, now);
    const dur = this.reduced ? 60 : 280;
    this.projectiles.push({
      x0: a.x,
      y0: a.y - 16,
      x1: t.x,
      y1: t.y - 8,
      t0: now,
      dur,
      onArrive: () => this.impact(frame, now + dur),
    });
  }

  private impact(frame: Frame, now: number) {
    this.setHp(frame.targetId, frame.targetHp);
    this.hitAt.set(frame.targetId, now);
    const t = this.slot(frame.targetId);
    if (t) {
      this.rings.push({ x: t.x, y: t.y - 6, t0: now, dur: 360, color: frame.side === 'player' ? C.crit : C.hpEnemy });
      this.floaters.push({ x: t.x, y: t.y - 48, text: frame.sunk ? `-${frame.damage} 击沉` : `-${frame.damage}`, t0: now, dur: 850, big: frame.crit || frame.ultimate, color: frame.crit ? C.crit : '#ffffff' });
    }
    if (frame.crit && !this.reduced) this.shakeUntil = now + 140;
    if (frame.splash) {
      this.setHp(frame.splash.targetId, frame.splash.targetHp);
      const s = this.slot(frame.splash.targetId);
      if (s) {
        this.rings.push({ x: s.x, y: s.y - 6, t0: now, dur: 360, color: C.crit });
        this.floaters.push({ x: s.x, y: s.y - 48, text: `-${frame.splash.damage}`, t0: now, dur: 850, big: false, color: '#ffffff' });
      }
    }
    if (frame.heal) {
      this.setHp(frame.heal.targetId, frame.heal.hpAfter);
      const h = this.slot(frame.heal.targetId);
      if (h) {
        this.rings.push({ x: h.x, y: h.y - 6, t0: now, dur: 420, color: C.heal });
        this.floaters.push({ x: h.x, y: h.y - 48, text: `+${frame.heal.amount}`, t0: now, dur: 900, big: false, color: C.heal });
      }
    }
  }

  private setHp(id: string, hp: number) {
    const s = this.ships.find((x) => x.id === id);
    if (s) s.hp = Math.max(0, Math.min(s.maxHp, hp));
  }

  private draw(now: number) {
    const { ctx, w, h } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (now < this.shakeUntil) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.seaTop);
    g.addColorStop(1, C.seaBottom);
    ctx.fillStyle = g;
    ctx.fillRect(-4, -4, w + 8, h + 8);

    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += 48) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 0; y < h; y += 48) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    ctx.strokeStyle = C.wave;
    ctx.lineWidth = 1.5;
    for (let b = 0; b < 4; b++) {
      const baseY = h * (0.18 + b * 0.22);
      ctx.beginPath();
      for (let x = -10; x <= w + 10; x += 10) {
        const y = baseY + Math.sin(x * 0.025 + now * 0.001 + b * 1.7) * 3 + Math.sin(x * 0.06 - now * 0.0007) * 1.5;
        if (x === -10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    this.ships.forEach((ship, i) => this.drawShip(ship, i, now));

    this.projectiles = this.projectiles.filter((p) => {
      const t = (now - p.t0) / p.dur;
      if (t >= 1) {
        p.onArrive();
        return false;
      }
      const pos = (k: number) => [p.x0 + (p.x1 - p.x0) * k, p.y0 + (p.y1 - p.y0) * k - Math.sin(Math.PI * k) * 36] as const;
      const [x, y] = pos(t);
      const [px, py] = pos(Math.max(0, t - 0.15));
      ctx.strokeStyle = 'rgba(243,210,139,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = C.shot;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });

    this.rings = this.rings.filter((r) => {
      const t = (now - r.t0) / r.dur;
      if (t >= 1) return false;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 6 + 28 * t, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = r.color;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const rr = 8 + 30 * t;
        ctx.beginPath();
        ctx.arc(r.x + Math.cos(ang) * rr, r.y + Math.sin(ang) * rr, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return true;
    });

    this.floaters = this.floaters.filter((f) => {
      const t = (now - f.t0) / f.dur;
      if (t >= 1) return false;
      ctx.globalAlpha = 1 - t * t;
      ctx.font = `${f.big ? '700 18px' : '600 14px'} ${SANS}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(8,16,26,0.85)';
      const y = f.y - 30 * t;
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
      ctx.globalAlpha = 1;
      return true;
    });
  }

  private drawShip(ship: SceneShip, index: number, now: number) {
    const { ctx } = this;
    const pos = this.slot(ship.id);
    if (!pos) return;
    const sunk = ship.hp <= 0;
    const bob = this.reduced ? 0 : Math.sin(now * 0.0022 + index * 1.3) * 2;
    const dir = ship.side === 'player' ? 1 : -1;
    const scale = this.w < 560 ? 0.82 : 0.95;
    const player = ship.side === 'player';

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    if (sunk) {
      ctx.globalAlpha = 0.38;
      ctx.rotate(0.22 * dir);
    }
    ctx.scale(dir * scale, scale);
    ctx.fillStyle = player ? C.hullPlayer : C.hullEnemy;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-18, 10);
    ctx.lineTo(16, 10);
    ctx.lineTo(28, 0);
    ctx.lineTo(14, -4);
    ctx.lineTo(-16, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(-14, -1, 28, 2);
    ctx.strokeStyle = C.mast;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, -36);
    ctx.stroke();
    ctx.fillStyle = player ? C.sailPlayer : C.sailEnemy;
    ctx.beginPath();
    ctx.moveTo(1, -35);
    if (sunk) {
      ctx.lineTo(10, -22);
      ctx.lineTo(1, -14);
    } else {
      ctx.quadraticCurveTo(22, -24, 1, -10);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = player ? '#f1c361' : '#e8796a';
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(10, -33);
    ctx.lineTo(0, -30);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    const hit = now - (this.hitAt.get(ship.id) ?? -1e9);
    if (hit < 160 && !sunk) {
      ctx.globalAlpha = 0.55 * (1 - hit / 160);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -14, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const ult = now - (this.ultAt.get(ship.id) ?? -1e9);
    if (ult < 500) {
      ctx.globalAlpha = 0.8 * (1 - ult / 500);
      ctx.strokeStyle = C.crit;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -14, 20 + 30 * (ult / 500), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const bw = 52;
    const bx = -bw / 2;
    const by = -46;
    ctx.fillStyle = 'rgba(5,12,20,0.7)';
    ctx.fillRect(bx, by, bw, 6);
    ctx.fillStyle = player ? C.hpPlayer : C.hpEnemy;
    ctx.fillRect(bx, by, bw * Math.max(0, ship.hp / ship.maxHp), 6);
    ctx.font = `12px ${SANS}`;
    ctx.textAlign = player ? 'right' : 'left';
    ctx.fillStyle = C.text;
    ctx.fillText(sunk ? `${ship.name}（击沉）` : ship.name, player ? -34 : 34, -42);
    ctx.restore();
  }
}
