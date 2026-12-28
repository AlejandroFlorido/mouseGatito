// Cerebro de la mascota, igual para todos los modelos: persigue al puntero con inercia y traduce el mouse en animaciones.
// Todo se mueve con resortes amortiguados: nunca hay saltos de posición, de rumbo ni de pose.
// Cada modelo (ver models.js) aporta su pose neutra, sus animaciones y su vaivén.
import { facing } from './motion.js';
import { clamp } from './space.js';
import { MODELS } from './models.js';

export const TUNING = {
  chase: 12.5, dragChase: 32, turn: 13, maxTurn: 1000, reach: 74,
  walk: 22, run: 430, sitAfter: 7, lieAfter: 13,
  shakeWindow: 0.75, shakeTurns: 4, hardShake: 2600,
};
const GROUND = 0.7; // cuánto se achata el suelo en pantalla al calcular el rumbo
export const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const ANGLES = new Set(['yaw', 'pitch', 'roll']);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Resorte con amortiguación crítica (solución exacta: estable a cualquier dt). */
export function spring(s, target, w, dt) {
  const x = s.x - target, e = Math.exp(-w * dt), q = (s.v + w * x) * dt;
  s.x = target + (x + q) * e; s.v = (s.v - w * q) * e;
}

export class Cat {
  constructor({ scale = 0.5, x = 0, y = 0, model = MODELS.cat } = {}) {
    Object.assign(this, {
      scale, px: { x, v: 0 }, py: { x, v: 0 }, ptr: null, now: 0, t: 0, anim: 'idle', ctx: {}, fx: {}, phase: 0,
      head: { x: -135, v: 0 }, target: -135, moving: false, still: 0, speed: 0, gait: 0,
      look: { x: 0, v: 0 }, nod: { x: 0, v: 0 }, bend: { x: 0, v: 0 }, tail: { x: 0, v: 0 }, lean: { x: 0, v: 0 }, lift: { x: 0, v: 0 },
      busy: false, held: false, dragging: false, dist: 0, rollAngle: 0, rollV: 0, lastWheel: -9,
      turns: [], dirX: 0, dirY: 0, accX: 0, accY: 0, fast: 0, cool: 0,
      off: null, w: 20,
    });
    this.py.x = y; this.setModel(model);
  }
  /** Cambia de animal sin moverlo de su sitio. */
  setModel(model) {
    if (this.model === model) return;
    const { REST } = model;
    Object.assign(this, { model, keys: Object.keys(REST), tune: { ...TUNING, ...model.tuning }, pose: { ...REST }, base: { ...REST }, vel: Object.fromEntries(Object.keys(REST).map((k) => [k, 0])), off: null, pending: false, anim: 'idle', t: 0, fx: {} });
  }
  get x() { return this.px.x; }
  get y() { return this.py.x; }
  get heading() { return this.head.x; }
  get oneShot() { return !this.model.ANIMS[this.anim].loop; }

  /** blend = segundos aproximados que tarda en fundirse con la pose anterior, conservando su inercia. */
  play(anim, { restart = true, blend = 0.22, ctx } = {}) {
    if (this.anim === anim && !restart) return;
    this.anim = anim; this.t = 0; this.w = 4.5 / blend; this.pending = true; if (ctx) Object.assign(this.ctx, ctx);
  }

  // --- entradas ---
  pointer(x, y) {
    if (this.ptr) { this.accX += x - this.ptr.x; this.accY += y - this.ptr.y; } else { this.px.x = x + 60 * this.scale; this.py.x = y + 20 * this.scale; }
    this.ptr = { x, y };
  }
  down(b) {
    this.still = 0; if (b === 'left') { this.held = true; this.dist = 0; }
    this.play({ left: 'leftPaw', right: 'rightPaw' }[b] ?? 'bothPaws', { blend: 0.08 });
  }
  up(b) { if (b === 'left') this.held = this.dragging = false; }
  wheel(d) { this.lastWheel = this.now; this.still = 0; this.rollV = clamp(this.rollV - Math.sign(d) * 240, -900, 900); if (this.anim !== 'roll') { this.rollAngle = 0; this.play('roll', { blend: 0.2 }); } }
  volume(dir) {
    this.still = 0;
    const again = this.anim === 'meow', size = clamp((again ? this.ctx.meowSize : 0.85) + dir * 0.12, 0.55, 1.3);
    if (again && this.t < this.ctx.meowDur) { this.ctx.meowSize = size; this.ctx.meowDur = Math.max(this.ctx.meowDur, this.t + 0.9); } else this.play('meow', { ctx: { meowSize: size, meowDur: 1.15 } });
  }

  // Sacudir = muchos cambios de sentido seguidos del puntero.
  shake(dx, dy, dt) {
    for (const [k, d] of [['dirX', dx], ['dirY', dy]]) {
      if (Math.abs(d) < 3) continue;
      const s = Math.sign(d);
      if (this[k] && s !== this[k]) this.turns.push({ at: this.now, k });
      this[k] = s;
    }
    this.turns = this.turns.filter((q) => this.now - q.at < this.tune.shakeWindow);
    this.fast += (Math.hypot(dx, dy) / dt - this.fast) * (1 - Math.exp(-dt * 7)); // rapidez, no velocidad neta
    const n = Math.max(...['dirX', 'dirY'].map((k) => this.turns.filter((q) => q.k === k).length));
    if (n >= this.tune.shakeTurns && this.now > this.cool && !this.held) {
      const hard = this.fast > this.tune.hardShake;
      this.turns = []; this.cool = this.now + 2.8; this.still = 0;
      if (hard) this.target = Math.abs(wrap(this.target)) > 90 ? 180 : 0; // cae de lado, para que se le vea la cara
      this.play(hard ? 'spinFall' : 'purrTurn');
    }
  }

  chase(dt) {
    const p = this.ptr ?? { x: this.x, y: this.y }, A = this.anim, S = this.scale;
    let gx = p.x - this.x, gy = p.y - this.y;
    const flat = Math.hypot(gx, gy / GROUND), reach = this.tune.reach * S;
    this.far = flat / S;
    // Durante estas animaciones se queda en su sitio.
    const stay = A === 'lieDown' || A === 'sleep' || A === 'wakeUp' || A === 'spinFall' || A === 'purrTurn';
    // Histéresis: ignora los movimientos pequeños y solo gira la cabeza.
    if (flat > reach * 1.3) this.going = true; else if (flat <= reach * 1.03) this.going = false;
    const go = !stay && (this.going || this.dragging), k = go ? Math.max(0, 1 - reach / (flat || 1)) : 0;
    gx *= k; gy *= k;
    const w = this.dragging ? this.tune.dragChase : this.tune.chase, v0 = this.speed;
    spring(this.px, this.x + gx, w, dt); spring(this.py, this.y + gy, w, dt);
    this.speed = Math.hypot(this.px.v, this.py.v) / S;
    this.moving = this.speed > this.tune.walk;

    // Rumbo continuo: mezcla de hacia dónde va y hacia dónde quiere ir.
    if (go && Math.hypot(gx, gy) > 2 * S) this.target = this.angle(this.px.v * 0.6 + gx * w * 0.4, this.py.v * 0.6 + gy * w * 0.4);
    else if (!stay && !this.oneShot && this.still < 1 && flat > reach * 0.55 && A !== 'sit' && A !== 'loading') this.target = this.angle(p.x - this.x, p.y - this.y);
    let err = wrap(this.target - this.head.x);
    if (Math.abs(err) > 150 && Math.abs(this.head.v) > 40 && Math.sign(err) !== Math.sign(this.head.v)) err -= Math.sign(err) * 360; // no duda en las medias vueltas
    spring(this.head, this.head.x + err, this.tune.turn, dt);
    this.head.v = clamp(this.head.v, -this.tune.maxTurn, this.tune.maxTurn);

    // Movimiento secundario: la cabeza va primero, la columna se curva y la cola llega tarde.
    const om = this.head.v, acc = clamp((this.speed - v0) / dt / 4500, -1, 1);
    const see = flat > 12 * S ? wrap(this.angle(p.x - this.x, p.y - this.y) - this.head.x) : 0;
    const calm = A === 'idle' || A === 'sit' || A === 'loading';
    let watch = (calm || this.moving) && Math.abs(see) < 125 ? clamp(see * 0.5, -24, 24) : 0;
    if (calm && this.still > 0.35) { // en reposo, si está de lado o de espaldas, voltea a verte
      const toView = wrap(-90 - this.head.x), side = Math.abs(toView);
      if (side > 60) watch = clamp(watch * 0.3 + Math.sign(toView) * Math.min(62, (side - 60) * 0.9 + 14), -66, 66);
    }
    spring(this.look, calm ? watch : clamp(watch + om * 0.02, -32, 32), this.moving ? 11 : 6.5, dt);
    spring(this.nod, A === 'idle' || A === 'sit' ? clamp((this.y - 45 * S - p.y) / S / 9, -10, 12) : 0, 8, dt);
    spring(this.bend, clamp(om * 0.055, -20, 20), 15, dt);
    spring(this.tail, clamp(-om * 0.13, -75, 75), 8, dt);
    spring(this.lean, clamp(om * this.speed * 0.00003, -11, 11), 10, dt);
    spring(this.lift, acc * 7, 12, dt);
  }
  angle(dx, dy) { return (Math.atan2(-dy / GROUND, dx) * 180) / Math.PI; }

  choose() {
    const A = this.anim, { moving, still } = this;
    const loco = this.speed > this.tune.run ? 'run' : 'walk';
    const active = this.oneShot && this.t < (A === 'meow' ? this.ctx.meowDur : this.model.ANIMS[A].dur);
    const isLoco = A === 'walk' || A === 'run';
    if (this.dragging && A !== 'drag' && !(A === 'leftPaw' && this.t < 0.22)) return this.play('drag', { restart: false });
    if (A === 'drag') { if (!this.dragging) this.play(moving ? loco : 'idle', { blend: 0.3 }); return; }
    if (A === 'roll') { if (this.now - this.lastWheel > 0.35) this.play(moving ? loco : 'idle', { blend: 0.35 }); return; }
    if (A === 'lieDown' || A === 'sleep') {
      if (still < 0.05) this.play('wakeUp', { blend: 0.3 }); else if (A === 'lieDown' && !active) this.play('sleep', { blend: 0.5 });
      return;
    }
    if (A === 'wakeUp' && active) { if (this.far > 420 && this.t > 0.25) this.play('walk', { blend: 0.4 }); return; }
    if (active) return;
    if (moving || (this.going && isLoco)) { // caminar y correr comparten fase: el paso cambia sin costuras
      if (isLoco) this.anim = loco; else this.play(loco, { blend: 0.24 });
    } else if (this.busy) { this.face(); this.play('loading', { restart: false, blend: 0.4 }); }
    else if (still > this.tune.lieAfter) { this.face(); this.play('lieDown', { blend: 0.4 }); }
    else if (still > this.tune.sitAfter) { this.face(); this.play('sit', { restart: false, blend: 0.45 }); }
    else this.play('idle', { restart: false, blend: 0.34 });
  }

  update(dt) {
    dt = clamp(dt, 0.001, 0.05); this.now += dt; this.t += dt;
    const dx = this.accX, dy = this.accY; this.accX = this.accY = 0;
    const nudge = Math.hypot(dx, dy);
    this.shake(dx, dy, dt);
    this.still = nudge > 0.5 || this.speed > this.tune.walk ? 0 : this.still + dt;
    if (this.held && nudge) { this.dist += nudge; if (this.dist > 14) this.dragging = true; }
    this.chase(dt);
    this.choose();

    this.rollV *= Math.exp(-dt * (this.now - this.lastWheel > 0.12 ? 5 : 1)); this.rollAngle += this.rollV * dt;
    this.phase += dt * this.model.cadence(this.speed);
    this.gait += (smooth(this.tune.run * 0.65, this.tune.run * 1.7, this.speed) - this.gait) * (1 - Math.exp(-dt * 7));
    Object.assign(this.ctx, { moving: this.moving ? 1 : 0, rollAngle: this.rollAngle }, facing(this.heading));
    const loco = this.anim === 'walk' || this.anim === 'run';
    const r = loco ? { pose: this.model.locomotion(this.phase, this.gait, clamp(this.speed / 130, 0.25, 1)) } : this.model.ANIMS[this.anim].fn(this.t, this.ctx);
    this.settle(r.pose, dt);
    this.fx = r.fx ?? {};
  }

  /** Inercialización: al cambiar de animación, la diferencia (y su velocidad) se disuelve como un resorte. */
  settle(next, dt) {
    if (this.pending) {
      this.pending = false;
      this.off = this.keys.map((k) => { let x = this.base[k] - next[k]; if (ANGLES.has(k)) x = wrap(x); return { x, v: ANGLES.has(k) ? clamp(this.vel[k], -400, 400) : this.vel[k] }; });
    }
    const out = {};
    this.keys.forEach((k, i) => {
      let v = next[k];
      if (this.off) { spring(this.off[i], 0, this.w, dt); v += this.off[i].x; }
      let d = v - this.base[k]; if (ANGLES.has(k)) d = wrap(d);
      this.vel[k] += (d / dt - this.vel[k]) * 0.5; out[k] = v;
    });
    if (this.off?.every((o) => Math.abs(o.x) < 0.01 && Math.abs(o.v) < 0.1)) this.off = null;
    this.base = out;
    const tiny = this.anim === 'roll' || this.anim === 'spinFall' ? 0 : 1, p = { ...out };
    this.model.sway(p, this, tiny);
    this.pose = p;
  }
  /** Al descansar mira hacia el usuario, como en el video. */
  face() { this.target = Math.abs(wrap(this.head.x)) > 90 ? -135 : -45; }
}
