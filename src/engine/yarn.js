// Ovillo 3D: una esfera cubierta de vueltas de hilo que rueda de verdad, con una hebra suelta.
import { PITCH, clamp } from './rig.js';
const CP = Math.cos(PITCH), SP = Math.sin(PITCH), TAU = Math.PI * 2;
const GROUND = 0.7; // el mismo achatado del suelo que usa el gato
const NODES = 13;

const norm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = (v, u, c, s) => { const d = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) * (1 - c), k = cross(u, v); return [0, 1, 2].map((i) => v[i] * c + k[i] * s + u[i] * d); };

// Madejas: cada una da vueltas alrededor de un eje; las últimas tapan a las primeras.
const SKEINS = [[1, 0.2, 0.1], [-0.2, 1, 0.3], [0.1, -0.3, 1], [1, 1, 0.6], [-1, 0.8, 0.9], [0.7, -1, 0.8], [0.9, 0.5, -1]].map((n) => {
  const a = norm(n), u = norm(cross(a, Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]));
  return { a, u, v: cross(a, u) };
});
const STRANDS = 6, GAP = 0.165, SEG = 30;

export class Yarn {
  constructor({ x = 0, y = 0, r = 17, area = null } = {}) {
    Object.assign(this, { x, y, r, area, vx: 0, vy: 0, z: 0, vz: 0, held: false, quiet: 0, acc: 0 });
    this.axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; // orientación
    this.rope = Array.from({ length: NODES }, (_, i) => { const px = x + r * 0.5 + i * r * 0.36, py = y + r * 0.8 + Math.sin(i * 0.8) * r * 0.16; return { x: px, y: py, ox: px, oy: py }; });
  }
  over(p, extra = 1.25) { return !!p && Math.hypot(p.x - this.x, p.y - (this.y - this.z)) < this.r * extra; }
  grab() { this.held = true; this.quiet = 0; }
  drop() {
    if (!this.held) return;
    this.held = false;
    const v = Math.hypot(this.vx, this.vy), k = Math.min(1, 2600 / (v || 1)); this.vx *= k; this.vy *= k;
    if (v > 350) this.vz = Math.min(300, v * 0.16); // al lanzarlo, da saltitos
  }
  get asleep() { return !this.held && this.quiet > 0.7; }

  /** ptr = puntero; cat = { x, y, vx, vy, scale } o null. */
  update(dt, ptr, cat) {
    this.acc = Math.min(this.acc + dt, 0.05);
    for (const h = 1 / 120; this.acc >= h; this.acc -= h) this.step(h, ptr, cat);
  }
  step(h, ptr, cat) {
    const x0 = this.x, y0 = this.y, r = this.r;
    if (this.held && ptr) {
      const w = 26; // resorte sin rebote hacia el puntero
      this.vx += (w * w * (ptr.x - this.x) - 2 * w * this.vx) * h; this.vy += (w * w * (ptr.y - this.y) - 2 * w * this.vy) * h;
    } else {
      if (cat) this.bump(cat);
      const v = Math.hypot(this.vx, this.vy), air = this.z > 0.5;
      const k = v > 0 ? Math.max(0, v - (air ? 0 : 45 * h)) / v * Math.exp(-(air ? 0.3 : 1.35) * h) : 0;
      this.vx *= k; this.vy *= k; if (v < 3 && !air) this.vx = this.vy = 0;
    }
    this.x += this.vx * h; this.y += this.vy * h;
    this.vz -= 1500 * h; this.z += this.vz * h;
    if (this.z < 0) { this.z = 0; this.vz = this.vz < -70 ? -this.vz * 0.52 : 0; }
    const A = this.area;
    if (A && !this.held) for (const [p, v, lo, hi] of [['x', 'vx', A.x + r, A.x + A.width - r], ['y', 'vy', A.y + r, A.y + A.height - r]]) {
      if (this[p] < lo || this[p] > hi) {
        const out = this[p] < lo ? this[v] < 0 : this[v] > 0;
        this[p] = clamp(this[p], lo, hi);
        if (out) { if (Math.abs(this[v]) > 260 && !this.z) this.vz = Math.min(170, Math.abs(this[v]) * 0.12); this[v] *= -0.62; }
      }
    }
    // Rodar sin patinar: gira sobre el eje perpendicular al avance.
    const dx = this.x - x0, dy = -(this.y - y0) / GROUND, d = Math.hypot(dx, dy);
    if (d > 1e-4) {
      const u = [-dy / d, dx / d, 0], a = d / r, c = Math.cos(a), s = Math.sin(a);
      const m = this.axes.map((v) => turn(v, u, c, s)), X = norm(m[0]), Z = norm(cross(X, m[1])); this.axes = [X, cross(Z, X), Z];
    }
    this.pull();
    this.quiet = d > 0.01 || this.z > 0 || this.vz ? 0 : this.quiet + h;
  }
  /** El gato lo empuja con el cuerpo cuando va hacia él. */
  bump(cat) {
    const S = cat.scale, a = Math.atan2(cat.vy, cat.vx), v = Math.hypot(cat.vx, cat.vy); if (v < 25) return;
    const px = cat.x + Math.cos(a) * 34 * S, py = cat.y + Math.sin(a) * 34 * S * GROUND; // a la altura de las patas delanteras
    const nx = this.x - px, ny = (this.y + this.r * 0.6 - py) / GROUND, d = Math.hypot(nx, ny), R = this.r + 26 * S;
    if (d >= R || this.z > this.r) return;
    const ux = d ? nx / d : Math.cos(a), uy = d ? ny / d : Math.sin(a), rel = (cat.vx - this.vx) * ux + ((cat.vy - this.vy) / GROUND) * uy;
    if (rel <= 0) return;
    // Mitad rebote, mitad hacia donde va el gato: así lo lleva por delante en vez de apartarlo.
    const wx = ux + Math.cos(a), wy = uy + Math.sin(a), w = Math.hypot(wx, wy) || 1;
    this.vx += (wx / w) * rel * 1.3; this.vy += (wy / w) * rel * 1.3 * GROUND;
    const s = Math.hypot(this.vx, this.vy); if (s > 1500) { this.vx *= 1500 / s; this.vy *= 1500 / s; }
    if (rel > 380 && !this.z) this.vz = Math.min(190, rel * 0.16);
  }
  /** La hebra se arrastra por el suelo: solo se mueve si algo tira de ella. */
  pull() {
    const L = this.r * 0.36, q = this.rope;
    for (const n of q) { const vx = (n.x - n.ox) * 0.86, vy = (n.y - n.oy) * 0.86; n.ox = n.x; n.oy = n.y; n.x += vx; n.y += vy; }
    q[0].x = this.x; q[0].y = this.y + this.r * 0.72;
    for (let k = 0; k < 6; k++) for (let i = 1; i < q.length; i++) {
      const a = q[i - 1], b = q[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
      if (d <= L) continue; // el hilo se puede aflojar, pero no estirar
      const e = (d - L) / d; if (i === 1) { b.x -= dx * e; b.y -= dy * e; } else { a.x += dx * e * 0.5; a.y += dy * e * 0.5; b.x -= dx * e * 0.5; b.y -= dy * e * 0.5; }
    }
  }
}

const COLOR = { base: '#c98a1f', dark: '#9c6512', thread: '#e6ad3c', light: '#ffd980' };

/** Dibuja en coordenadas de pantalla; el contexto debe estar trasladado al origen de esas coordenadas. */
export function drawYarn(ctx, b) {
  const r = b.r, cx = b.x, cy = b.y - b.z, px = Math.abs(ctx.getTransform().a);
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  // sombra: se separa y se aclara cuando salta
  const lift = b.z / r;
  ctx.save(); ctx.filter = `blur(${r * (0.13 + lift * 0.08) * px}px)`; ctx.fillStyle = `rgba(0,0,0,${0.24 / (1 + lift)})`;
  ctx.beginPath(); ctx.ellipse(b.x + r * (0.32 + lift * 0.4), b.y + r * 0.86, r * 1.02, r * 0.42, 0, 0, TAU); ctx.fill(); ctx.restore();

  // hebra, con una ondulación suave para que no parezca un cable
  const q = b.rope, path = new Path2D(), pts = q.map((n, i) => {
    const p = q[Math.max(0, i - 1)], s = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(s.x - p.x, s.y - p.y) || 1, w = Math.sin(i * 1.05) * r * 0.1 * Math.min(1, i / 3);
    return [n.x - ((s.y - p.y) / l) * w, n.y + ((s.x - p.x) / l) * w];
  });
  path.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) path.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  path.lineTo(...pts[pts.length - 1]);
  for (const [w, c] of [[0.44, '#fff'], [0.21, COLOR.dark], [0.145, COLOR.thread]]) { ctx.lineWidth = r * w; ctx.strokeStyle = c; ctx.stroke(path); }

  ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); // borde sticker
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = COLOR.base; ctx.fill(); ctx.save(); ctx.clip();
  const [X, Y, Z] = b.axes, W = (v) => [0, 1, 2].map((i) => X[i] * v[0] + Y[i] * v[1] + Z[i] * v[2]);
  for (const sk of SKEINS) {
    const a = W(sk.a), u = W(sk.u), v = W(sk.v), lines = [];
    for (let i = 0; i < STRANDS; i++) {
      const o = (i - (STRANDS - 1) / 2) * GAP, k = Math.sqrt(1 - o * o), line = new Path2D(); let on = false;
      for (let j = 0; j <= SEG; j++) {
        const t = (j / SEG) * TAU, c = Math.cos(t) * k, s = Math.sin(t) * k, p = [0, 1, 2].map((n) => a[n] * o + u[n] * c + v[n] * s);
        if (-p[1] * CP + p[2] * SP < -0.04) { on = false; continue; }
        const sx = p[0] * r, sy = -(p[2] * CP + p[1] * SP) * r; on ? line.lineTo(sx, sy) : line.moveTo(sx, sy); on = true;
      }
      lines.push(line);
    }
    for (const [w, c] of [[0.215, COLOR.dark], [0.135, COLOR.thread]]) { ctx.lineWidth = r * w; ctx.strokeStyle = c; for (const l of lines) ctx.stroke(l); }
  }
  // volumen: luz arriba a la izquierda, sombra en el borde opuesto
  let g = ctx.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.15, -r * 0.1, -r * 0.12, r * 1.12);
  g.addColorStop(0, 'rgba(90,45,0,0)'); g.addColorStop(0.55, 'rgba(90,45,0,.06)'); g.addColorStop(1, 'rgba(80,38,0,.55)'); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r);
  g = ctx.createRadialGradient(-r * 0.38, -r * 0.45, 0, -r * 0.38, -r * 0.45, r * 0.6);
  g.addColorStop(0, COLOR.light + 'aa'); g.addColorStop(1, COLOR.light + '00'); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore(); ctx.restore();
}
