// El perro usa los movimientos del gato y les suma lo suyo: mueve la cola, jadea con la lengua fuera y ladra.
import * as cat from './animations.js';
import { sin, kf } from './motion.js';
import { clamp } from './space.js';

const wag = (p, k, amp) => { p.ty += amp * k; p.tyc += amp * 0.8 * k; };
/** Copia una animación del gato y le aplica un retoque a la pose. */
const from = (id, name, tweak, dur = cat.ANIMS[id].dur) => ({
  ...cat.ANIMS[id], name, dur,
  fn(t, c = {}) { const r = cat.ANIMS[id].fn(t, c), pose = { ...r.pose }; tweak(pose, t, c); return { ...r, pose }; },
});
const pant = (t) => 0.62 + 0.16 * sin(t / 0.42);

export const locomotion = (phase, g, amp = 1) => {
  const p = { ...cat.locomotion(phase, g, amp) };
  wag(p, sin(phase * 2), 20 * (1 - g)); wag(p, sin(phase), 9 * g);
  p.mouth = 0.6 + 0.3 * g + 0.1 * sin(phase); p.ear = 0.35 * g * (0.6 + 0.4 * sin(phase + 0.2));
  return p;
};
const loco = (id, name, g) => ({ ...cat.ANIMS[id], name, fn: (t) => ({ pose: locomotion(t / cat.ANIMS[id].dur, g) }) });
const barks = (t) => Math.max(0, sin(t / 0.38 - 0.1)); // un ladrido cada 0,38 s
// Se acuesta con las patas delanteras hacia delante y la cabeza encima.
const REST_PAWS = { flx: 52, fly: 13, flz: 9, frx: 52, fry: -13, frz: 9 };
const settle = (p, k) => { for (const q in REST_PAWS) p[q] += (REST_PAWS[q] - p[q]) * k; p.hx += 7 * k; p.tp -= 70 * k; p.tc -= 60 * k; };
const S0 = { k: 0 }, S1 = { k: 1 };

export const ANIMS = {
  idle: from('idle', 'Quieto, feliz', (p, t) => { p.mouth = pant(t); wag(p, sin(t / 0.4), 17); }),
  walk: loco('walk', 'Caminar', 0),
  run: loco('run', 'Correr', 1),
  sit: from('sit', 'Sentarse', (p, t) => { const k = clamp(t / 0.3, 0, 1); p.mouth = pant(t); p.ty *= 0.3; p.tyc *= 0.3; wag(p, sin(t / 0.5), 15 * k); }),
  loading: from('loading', 'Cargando', (p) => { p.hroll += 9; p.ty *= 0.3; p.tyc *= 0.3; }), // ladea la cabeza, curioso
  lieDown: from('lieDown', 'Acostarse', (p, t) => settle(p, kf(t, [[0, S0], [0.8, S0], [1.35, S1], [1.9, S1]]).k)),
  sleep: from('sleep', 'Dormir', (p) => settle(p, 1)),
  wakeUp: from('wakeUp', 'Despertar', (p, t) => settle(p, kf(t, [[0, S1], [0.5, S1], [0.8, S0], [2.05, S0]]).k)),
  leftPaw: from('leftPaw', 'Patita izquierda', (p) => { p.mouth = 0.5; }),
  rightPaw: from('rightPaw', 'Patita derecha', (p) => { p.mouth = 0.5; }),
  bothPaws: from('bothPaws', 'Ambas patitas', (p) => { p.mouth = 0.6; }),
  spinFall: from('spinFall', 'Girar y caer', (p, t) => { p.mouth = 0.8 * clamp(t / 0.3, 0, 1); }),
  purrTurn: from('purrTurn', 'Dar vueltas de alegría', (p, t) => { p.mouth = 0.85; wag(p, sin(t / 0.3), 24 * clamp(t / 0.2, 0, 1)); }),
  stretch: from('stretch', 'Estirarse', (p, t) => wag(p, sin(t / 0.4), 10)),
  meow: from('meow', 'Ladrar', (p, t) => { const b = barks(t); p.happy = 0; p.mouth *= 0.25 + 0.75 * b; p.hpitch *= 0.4 + b; p.hz += 3 * b; p.ear *= b; wag(p, sin(t / 0.4), 15); }),
  roll: from('roll', 'Rodar', () => {}),
  drag: from('drag', 'Tirar', (p, t) => wag(p, sin(t / 0.4), 14)),
};
