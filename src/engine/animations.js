// Cada animación es una función del tiempo (segundos) que devuelve { pose, fx }.
// Los tiempos están tomados del video de referencia (24 cuadros por segundo).
import { REST, KEYS, mix, lerp, clamp } from './rig.js';
const S = (o = {}) => ({ ...REST, ...o });
const ease = (t) => t * t * (3 - 2 * t);
const sin = (x) => Math.sin(x * Math.PI * 2);
const cos = (x) => Math.cos(x * Math.PI * 2);

/** Fotogramas clave: [[segundo, pose], ...] */
function kf(t, frames) {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, b] = frames[i], [t0, a] = frames[i - 1];
    if (t <= t1) return mix(a, b, ease((t - t0) / (t1 - t0)));
  }
  return frames[frames.length - 1][1];
}
const blink = (t) => { const m = t % 3.7; return m < 0.14 ? Math.abs(m - 0.07) / 0.07 : 1; };

const STAND = S();
export const SIT = S({
  cx: 10, cz: 66, cr: 28, rx: -11, rz: 38, rr: 36, hx: 20, hz: 110,
  flx: 27, fly: 9, frx: 27, fry: -9, blx: 10, bly: 21, brx: 10, bry: -21,
  tp: 0, tc: 8, ty: 30, tyc: 30, tl: 0.85, tz: -34,
});
export const LOAF = S({
  cx: 14, cz: 27, cr: 26, rx: -22, rz: 28, rr: 28, hx: 30, hz: 45,
  flx: 24, fly: 10, flz: 12, frx: 24, fry: -10, frz: 12, blx: -14, bly: 14, blz: 12, brx: -14, bry: -14, brz: 12,
  leg: 0.8, tp: -10, tc: 0, ty: 75, tyc: 95, tl: 0.75, pivot: 25,
});
const STRETCH = S({
  cx: 28, cz: 34, cr: 24, rx: -36, rz: 66, sag: -4, hx: 52, hz: 60, hpitch: -6,
  flx: 82, fly: 13, frx: 82, fry: -13, blx: -38, brx: -38, tp: 50, tc: 85,
});
const BALL = S({
  cx: 5, cz: 39, cr: 37, rx: -7, rz: 38, rr: 37, hx: 9, hz: 44, hpitch: -4,
  flx: 8, fly: 5, flz: 26, frx: 8, fry: -5, frz: 26, blx: -4, bly: 5, blz: 26, brx: -4, bry: -5, brz: 26,
  leg: 0.55, tl: 0, pivot: 39,
});
// Panza arriba; sd = lado del gato que mira hacia el usuario, para que siempre se le vea la cara.
const onBack = (sd) => S({
  roll: 180 - 24 * sd, pivot: 36, z: -6, cx: 26, cz: 46, rx: -32, rz: 46, hx: 64, hz: 48, hpitch: -52, hyaw: -34 * sd,
  flx: 24, fly: 13, flz: -20, frx: 22, fry: -13, frz: -16, blx: -34, bly: 15, blz: -16, brx: -34, bry: -15, brz: -20,
  tp: 2, tc: -6,
});

// Pasos: ph = 0..1. Apoyo en el suelo durante medio ciclo, vuelo en la otra mitad.
const step = (ph, len, lift) => {
  ph = ((ph % 1) + 1) % 1;
  return ph < 0.5 ? [lerp(len, -len, ph * 2), 0] : [lerp(-len, len, ease(ph * 2 - 1)), Math.sin((ph - 0.5) * 2 * Math.PI) * lift];
};
function walk(t) {
  const p = S(), c = t / 0.62;
  for (const [k, off] of [['fl', 0], ['br', 0.05], ['fr', 0.5], ['bl', 0.55]]) {
    const [x, z] = step(c + off, 17, 11);
    p[k + 'x'] += x; p[k + 'z'] += z;
  }
  p.cz += 1.6 * cos(c * 2); p.rz -= 1.6 * cos(c * 2); p.hz += 1.4 * sin(c * 2);
  p.tp += 6 * sin(c); p.tc += 14 * cos(c); p.tyc = 14 * sin(c);
  return { pose: p };
}
function run(t) {
  const c = t / 0.36, k = 0.5 + 0.5 * cos(c), up = Math.max(0, sin(c)); // k = 1 estirado, 0 recogido
  const p = S({
    z: 7 * up + 2, pitch: 7 * sin(c), cx: lerp(20, 32, k), rx: lerp(-22, -42, k), cz: 50, rz: 52,
    hx: lerp(42, 54, k), hz: 90, hpitch: -4, tp: lerp(28, 14, k), tc: 14, tyc: 6 * sin(c),
    flx: lerp(8, 70, k), frx: lerp(2, 58, k), blx: lerp(4, -66, k), brx: lerp(10, -56, k),
    flz: 10 + 6 * k, frz: 10 + 4 * k, blz: 10 + 7 * k, brz: 10 + 5 * k,
  });
  return { pose: p };
}
function idle(t) {
  const b = sin(t / 2.4);
  return { pose: S({ cz: 55 + b * 0.8, hz: 96 + b * 1.4, tc: 78 + 12 * sin(t / 1.9), tyc: 10 * sin(t / 2.7), eye: blink(t), hyaw: 5 * sin(t / 6.1) }) };
}
const sitLoop = (t, c) => ({ ...SIT, ty: 30 * (c.side ?? 1), hz: SIT.hz + 0.9 * sin(t / 2.6), tyc: (30 + 16 * sin(t / 1.7)) * (c.side ?? 1), tc: 8 + 8 * Math.max(0, sin(t / 1.7)), eye: blink(t) });
const sit = (t, c) => ({ pose: t < 0.3 ? kf(t, [[0, STAND], [0.3, sitLoop(0.3, c)]]) : sitLoop(t, c) });
const loading = (t, c) => ({ pose: sit(t, c).pose, fx: { spinner: t } });
const lieDown = (t, c) => ({ pose: kf(t, [[0, STAND], [0.35, sitLoop(0.35, c)], [0.7, sitLoop(0.7, c)], [1.2, { ...LOAF, hz: 52 }], [1.5, LOAF], [1.9, { ...LOAF, eye: 0 }]]) });
const sleep = (t) => {
  const b = sin(t / 3.2);
  return { pose: { ...LOAF, eye: 0, cr: 26 + b * 0.9, rr: 28 + b * 1.1, hz: 43 + b * 0.9, hroll: 6 }, fx: { zzz: t } };
};
const SLEEPY = { ...LOAF, eye: 0 };
const wakeUp = (t) => ({
  pose: kf(t, [
    [0, SLEEPY], [0.14, { ...LOAF, eye: 0.45 }], [0.28, LOAF], [0.5, LOAF],
    [0.72, S({ cz: 40, rz: 42, hz: 72, tp: 20, tc: 10 })], [0.9, { ...STRETCH, eye: 0 }], [1.35, { ...STRETCH, eye: 0, tc: 100 }],
    [1.6, S({ eye: 0.3 })], [1.7, S({ eye: 0.4, hroll: 12 })], [1.8, S({ eye: 0.4, hroll: -12 })], [1.9, S({ hroll: 8 })], [2.05, STAND],
  ]),
});
const stretch = (t) => ({ pose: kf(t, [[0, STAND], [0.28, STRETCH], [1.0, { ...STRETCH, tc: 45, tp: 62, flx: 86, frx: 86 }], [1.25, STRETCH], [1.5, STAND]]) });

// Zarpazo: l = pata izquierda del gato (click izquierdo), r = pata derecha (click derecho)
const paw = (l, r) => (t, c) => {
  const v = clamp(c.toView ?? 45, -50, 50); // giro hacia el usuario mientras levanta la pata
  const w = (c.sideways ?? 0.7) ** 6, X = lerp(44, 80, w), Y = lerp(58, 20, w), Z = lerp(86, 78, w); // de lado, la pata sale hacia delante
  const raise = { cx: 17, cz: 63, hx: 31, hz: 110, hpitch: 4, tp: 48, tc: 50, yaw: v * (l && r ? 0.85 : 0.55) };
  const slap = { cx: 31, cz: 44, hx: 57, hz: 79, hpitch: -8, tp: 44, tc: 66, yaw: 0 };
  if (l && r) Object.assign(raise, { rz: 50, pitch: 6, z: 4 });
  if (l) { Object.assign(raise, { flx: X, fly: Y, flz: Z }); Object.assign(slap, { flx: 82, fly: r ? 15 : 8, flz: 9 }); }
  if (r) { Object.assign(raise, { frx: X, fry: -Y, frz: Z }); Object.assign(slap, { frx: 82, fry: l ? -15 : -8, frz: 9 }); }
  if (l && !r) { raise.hroll = -6; slap.frx = 30; }
  if (r && !l) { raise.hroll = 6; slap.flx = 30; }
  return {
    pose: kf(t, [[0, STAND], [0.09, S(raise)], [0.12, S(raise)], [0.19, S(slap)], [0.29, S(slap)], [0.45, STAND]]),
    fx: { impact: t > 0.17 && t < 0.36 ? { l, r, k: (t - 0.17) / 0.19 } : null },
  };
};
function drag(t, c) {
  const m = c.moving ?? 1, w = t / 0.4;
  const p = { ...STRETCH, cz: 38, rz: 55, hx: 54, hz: 70, hpitch: -4, flx: 80, frx: 76, tp: 34, tc: 55 + 10 * sin(t / 1.1) };
  const [x1, z1] = step(w, 16, 9), [x2, z2] = step(w + 0.5, 16, 9);
  p.blx += x1 * m; p.blz += z1 * m; p.brx += x2 * m; p.brz += z2 * m;
  return { pose: p };
}
const HAPPY = { happy: 1 };
const purrTurn = (t) => {
  const p = walk(t * 0.8).pose, k = clamp(t / 0.15, 0, 1) * clamp((1.75 - t) / 0.15, 0, 1);
  return { pose: { ...p, ...HAPPY, yaw: 360 * ease(clamp((t - 0.05) / 1.6, 0, 1)), tp: 55, tc: 48, hroll: 3 * sin(t * 6) }, fx: { hearts: t, vibrate: k } };
};
const spinFall = (t, c) => {
  const sd = c.side ?? 1, B = { ...onBack(sd), yaw: 720 };
  return {
  pose: kf(t, [
    [0, STAND], [0.55, S({ yaw: 720, hroll: 10, tp: 15, tc: 10 })], [0.74, S({ yaw: 720, roll: 90 * Math.sign(B.roll), z: 4, tp: 10, tc: 5, cz: 48, rz: 48, hz: 66, hx: 58, hpitch: -20 })],
    [0.92, B], [1.75, B], [1.98, S({ yaw: 720, roll: 40, cz: 42, rz: 42, hz: 76 })],
    [2.12, S({ yaw: 720, eye: 0.35 })], [2.2, S({ yaw: 720, eye: 0.35, hroll: 14 })], [2.3, S({ yaw: 720, eye: 0.35, hroll: -14 })], [2.4, S({ yaw: 720, eye: 0.6, hroll: 7 })], [2.55, S({ yaw: 720 })],
  ]),
  fx: { stars: t > 0.7 && t < 2.1 ? { t, k: clamp((t - 0.7) / 0.15, 0, 1) * clamp((2.1 - t) / 0.2, 0, 1) } : null },
  };
};
const meow = (t, c) => {
  const o = S({ happy: 1, mouth: 1, ear: 0.55, hpitch: 10, hz: 99, tc: 62 });
  const k = clamp(t / 0.12, 0, 1) * clamp(((c.meowDur ?? 1.15) - t) / 0.14, 0, 1);
  return { pose: kf(t, [[0, STAND], [0.12, o], [(c.meowDur ?? 1.15) - 0.15, o], [c.meowDur ?? 1.15, STAND]]), fx: { meow: { k, size: c.meowSize ?? 1 } } };
};
const roll = (t, c) => ({ pose: { ...BALL, pitch: c.rollAngle ?? -t * 520 } });

export const ANIMS = {
  idle: { name: 'Quieto', fn: idle, dur: 4.8, loop: true },
  walk: { name: 'Caminar', fn: walk, dur: 0.62, loop: true },
  run: { name: 'Correr', fn: run, dur: 0.36, loop: true },
  sit: { name: 'Sentarse', fn: sit, dur: 3.4, loop: true },
  loading: { name: 'Cargando', fn: loading, dur: 3.4, loop: true },
  lieDown: { name: 'Acostarse', fn: lieDown, dur: 1.9 },
  sleep: { name: 'Dormir', fn: sleep, dur: 3.2, loop: true },
  wakeUp: { name: 'Despertar', fn: wakeUp, dur: 2.05 },
  leftPaw: { name: 'Pata izquierda', fn: paw(true, false), dur: 0.45 },
  rightPaw: { name: 'Pata derecha', fn: paw(false, true), dur: 0.45 },
  bothPaws: { name: 'Ambas patas', fn: paw(true, true), dur: 0.45 },
  spinFall: { name: 'Girar y caer', fn: spinFall, dur: 2.55 },
  purrTurn: { name: 'Ronronear y girar', fn: purrTurn, dur: 1.75 },
  stretch: { name: 'Estirarse', fn: stretch, dur: 1.5 },
  meow: { name: 'Maullar', fn: meow, dur: 1.15 },
  roll: { name: 'Rodar', fn: roll, dur: 360 / 520, loop: true },
  drag: { name: 'Arrastrar', fn: drag, dur: 0.4, loop: true },
};
/** Datos que algunas animaciones necesitan según hacia dónde mira el gato. */
export function facing(heading) {
  const toView = ((((-90 - heading + 180) % 360) + 360) % 360) - 180;
  return { toView: Math.abs(toView) > 100 ? 0 : toView, sideways: Math.abs(Math.cos((heading * Math.PI) / 180)), side: Math.cos((heading * Math.PI) / 180) > 0 ? -1 : 1 };
}
export { KEYS };
