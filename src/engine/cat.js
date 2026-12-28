// Cerebro del gato: traduce lo que hace el mouse en animaciones.
import { ANIMS, facing } from './animations.js';
import { REST, mix, clamp } from './rig.js';

export const TUNING = { walk: 25, run: 620, sitAfter: 7, lieAfter: 13, shakeWindow: 0.75, shakeTurns: 4, hardShake: 2600 };
const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

export class Cat {
  constructor(o = {}) {
    Object.assign(this, { heading: -135, target: -135, anim: 'idle', t: 0, ctx: {}, vx: 0, vy: 0, still: 0, pose: { ...REST }, fx: {}, blend: 1, from: { ...REST }, busy: false, held: false, dragging: false, rollAngle: 0, rollV: 0, lastWheel: -9, now: 0, turns: [], dirX: 0, dirY: 0, accX: 0, accY: 0, dist: 0, lag: 0, cool: 0 }, o);
  }
  play(anim, { restart = true, blend = 0.09, ctx } = {}) {
    if (this.anim === anim && !restart) return;
    this.from = { ...this.pose, yaw: wrap(this.pose.yaw), pitch: wrap(this.pose.pitch) }; this.blend = 0; this.blendDur = blend;
    this.anim = anim; this.t = 0; if (ctx) Object.assign(this.ctx, ctx);
  }
  get oneShot() { return !ANIMS[this.anim].loop; }

  // --- entradas ---
  move(dx, dy) { this.accX += dx; this.accY += dy; }
  down(b) {
    this.still = 0; if (b === 'left') { this.held = true; this.dist = 0; }
    this.play({ left: 'leftPaw', right: 'rightPaw' }[b] ?? 'bothPaws', { blend: 0.04 });
  }
  up(b) { if (b === 'left') { this.held = this.dragging = false; } }
  wheel(d) { this.lastWheel = this.now; this.still = 0; this.rollV = clamp(this.rollV - Math.sign(d) * 260, -900, 900); if (this.anim !== 'roll') { this.rollAngle = 0; this.play('roll', { blend: 0.1 }); } }
  volume(dir) {
    this.still = 0;
    const again = this.anim === 'meow', size = clamp((again ? this.ctx.meowSize : 0.85) + dir * 0.12, 0.55, 1.3);
    if (again && this.t < this.ctx.meowDur) { this.ctx.meowSize = size; this.ctx.meowDur = Math.max(this.ctx.meowDur, this.t + 0.9); } else this.play('meow', { ctx: { meowSize: size, meowDur: 1.15 } });
  }

  // Sacudir = muchos cambios de sentido seguidos.
  shake(dx, dy, dt) {
    for (const [k, d] of [['dirX', dx], ['dirY', dy]]) {
      if (Math.abs(d) < 3) continue;
      const s = Math.sign(d);
      if (this[k] && s !== this[k]) this.turns.push({ at: this.now, k, v: Math.hypot(dx, dy) / dt });
      this[k] = s;
    }
    this.turns = this.turns.filter((q) => this.now - q.at < TUNING.shakeWindow);
    this.fast = (this.fast ?? 0) + (Math.hypot(dx, dy) / dt - (this.fast ?? 0)) * (1 - Math.exp(-dt * 7)); // rapidez, no velocidad neta
    const n = Math.max(...['dirX', 'dirY'].map((k) => this.turns.filter((q) => q.k === k).length));
    if (n >= TUNING.shakeTurns && this.now > this.cool && !this.held) {
      const v = this.fast; this.turns = []; this.cool = this.now + 2.8;
      const hard = v > TUNING.hardShake; if (hard) this.target = Math.abs(wrap(this.target)) > 90 ? 180 : 0; // cae de lado, como en el video
      this.play(hard ? 'spinFall' : 'purrTurn'); this.still = 0;
    }
  }

  update(dt) {
    dt = clamp(dt, 0.001, 0.05); this.now += dt; this.t += dt;
    const dx = this.accX, dy = this.accY; this.accX = this.accY = 0;
    const k = 1 - Math.exp(-dt * 16);
    this.vx += (dx / dt - this.vx) * k; this.vy += (dy / dt - this.vy) * k;
    const speed = Math.hypot(this.vx, this.vy), moving = speed > TUNING.walk;
    this.shake(dx, dy, dt);
    this.still = moving ? 0 : this.still + dt;

    if (moving && speed > 60) {
      const a = (Math.atan2(-this.vy, this.vx) * 180) / Math.PI; // ocho direcciones, con histéresis
      if (Math.abs(wrap(a - this.target)) > 30) this.target = wrap(Math.round(a / 45) * 45);
    }
    if (this.held && moving) { this.dist += Math.hypot(dx, dy); if (this.dist > 14) this.dragging = true; }

    const A = this.anim, resting = A === 'lieDown' || A === 'sleep', busyShot = this.oneShot && this.t < (A === 'meow' ? this.ctx.meowDur : ANIMS[A].dur);
    const loco = speed > TUNING.run ? 'run' : 'walk';
    if (this.dragging && A !== 'drag' && !(A === 'leftPaw' && this.t < 0.2)) this.play('drag', { restart: false });
    else if (A === 'drag') { if (!this.dragging) this.play(moving ? loco : 'idle'); }
    else if (A === 'roll') { if (this.now - this.lastWheel > 0.35) this.play(moving ? loco : 'idle', { blend: 0.18 }); }
    else if (resting && moving) this.play(speed > 900 ? 'run' : 'wakeUp');
    else if (A === 'wakeUp' && busyShot) { if (speed > 500) this.play('run'); }
    else if (resting) { if (A === 'lieDown' && !busyShot) this.play('sleep', { blend: 0.3 }); }
    else if (!busyShot) {
      if (moving) this.play(loco, { restart: false });
      else if (this.busy) { this.face(); this.play('loading', { restart: false, blend: 0.15 }); }
      else if (this.still > TUNING.lieAfter) { this.face(); this.play('lieDown', { blend: 0.25 }); }
      else if (this.still > TUNING.sitAfter) { this.face(); this.play('sit', { restart: false, blend: 0.2 }); }
      else if (this.still > 0.08 || A !== 'run') this.play('idle', { restart: false, blend: 0.14 });
    }

    const turn = wrap(this.target - this.heading) * (1 - Math.exp(-dt * 13));
    this.heading = wrap(this.heading + turn);
    this.lag += ((turn / dt) * 0.09 - this.lag) * (1 - Math.exp(-dt * 9)); // la cola llega tarde a los giros

    this.rollV *= Math.exp(-dt * (this.now - this.lastWheel > 0.12 ? 5 : 1)); this.rollAngle += this.rollV * dt;
    Object.assign(this.ctx, { moving: moving ? 1 : 0, rollAngle: this.rollAngle }, facing(this.heading));
    const tt = A === 'walk' || A === 'run' ? (this.phase = (this.phase ?? 0) + dt * clamp(speed / (A === 'run' ? 1100 : 260), 0.75, 1.6)) : this.t;
    const r = ANIMS[this.anim].fn(tt, this.ctx);
    this.blend = Math.min(1, this.blend + dt / (this.blendDur ?? 0.1));
    this.pose = this.blend < 1 ? mix(this.from, r.pose, this.blend) : { ...r.pose };
    this.pose.tyc += clamp(this.lag, -70, 70);
    this.fx = r.fx ?? {};
  }
  /** Al descansar mira hacia el usuario, como en el video. */
  face() { this.target = Math.abs(wrap(this.target)) > 90 ? -135 : -45; }
  /** Vector del gato al puntero: las patas delanteras quedan en el puntero. */
  offset(reach = 74) { const a = (this.heading * Math.PI) / 180; return [Math.cos(a) * reach, -Math.sin(a) * reach * Math.sin((25 * Math.PI) / 180)]; }
}
