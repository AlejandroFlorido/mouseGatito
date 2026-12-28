// Animaciones del pato. Mismos nombres que las del gato (cat.js los usa), con gestos propios.
import { REST } from './duck-rig.js';
import { mix, lerp, clamp } from './space.js';
import { ease, sin, cos, kf, blink, step } from './motion.js';
const S = (o = {}) => ({ ...REST, ...o });
const wings = (a, e) => ({ wla: a, wle: e, wra: a, wre: e });

const STAND = S();
// Echado como en un nido, con las puntas de las patas asomando.
export const SIT = S({ cz: 39, rz: 38, cr: 39.5, rr: 38, hx: 22, hz: 91, flx: 24, fly: 15, frx: 24, fry: -15, tz: 3 });
// Patas recogidas dentro del plumón: no se ven desde ningún lado.
const TUCK = { flx: -14, fly: 11, flz: 17, frx: -14, fry: -11, frz: 17 };
const HALF = { flx: 6, fly: 13, flz: 9, frx: 6, fry: -13, frz: 9 };
const NEST = { ...SIT, ...TUCK };
// Dormido: la cabeza vuelta hacia atrás, apoyada en el lomo. sd = lado hacia el que la gira.
const nap = (sd) => ({ ...NEST, hx: 2, hy: 8 * sd, hz: 83, hyaw: 84 * sd, hpitch: 5, eye: 0 });
const STRETCH = S({ cz: 56, rz: 50, lean: 12, hx: 24, hz: 116, hpitch: 12, tz: 8, ...wings(92, 48) });
const BALL = S({
  cx: 4, cz: 40, cr: 40, rx: -4, rz: 40, rr: 40, hx: 22, hz: 58, hpitch: -30, pivot: 40, tl: 0.35,
  flx: 12, fly: 13, flz: 14, flp: 30, frx: 12, fry: -13, frz: 14, frp: 30, ...wings(0, -22),
});
// Panza arriba, patitas al aire y alas abiertas; sd = lado que mira hacia el usuario.
const onBack = (sd) => S({
  roll: 180 - 24 * sd, pivot: 40, z: -5, cx: 12, cz: 42, rx: -18, rz: 42, hx: 56, hz: 50, hpitch: -48, hyaw: -30 * sd,
  flx: 6, flz: -6, flp: -65, frx: 2, frz: -8, frp: -70, ...wings(100, 8), tz: -10,
});

/** Paso de pato: el peso cae sobre la pata apoyada y la cabeza se queda casi nivelada. */
function walkPose(c, amp = 1) {
  const p = S();
  for (const [k, off] of [['fl', 0], ['fr', 0.5]]) {
    const [x, z] = step(c + off, 13 * amp, 10 * amp), ph = (((c + off) % 1) + 1) % 1;
    p[k + 'x'] += x; p[k + 'z'] += z; p[k + 'p'] = ph < 0.5 ? 0 : -26 * sin(ph * 2 - 1) * amp;
  }
  p.sway = -7.5 * sin(c) * amp; p.twist = -6 * cos(c) * amp; p.hroll = 5 * sin(c - 0.03) * amp; p.hyaw = 4 * cos(c) * amp;
  const up = -cos(c * 2) * amp;
  p.cz += 1.6 * up; p.rz += 1.6 * up; p.hz += 1.4 * up; p.hx += 2.6 * sin(c * 2 + 0.1) * amp;
  p.ty = 15 * sin(c - 0.12) * amp;
  return p;
}
/** Carrera: inclinado hacia delante, cuello estirado, pasitos rápidos y dos aleteos por zancada. */
function runPose(c) {
  const p = S({ lean: -13, hx: 33, hz: 102, hpitch: 9, mouth: 0.3, tz: 6 });
  for (const [k, off] of [['fl', 0], ['fr', 0.5]]) {
    const [x, z] = step(c + off, 24, 17), ph = (((c + off) % 1) + 1) % 1;
    p[k + 'x'] += x; p[k + 'z'] += z; p[k + 'p'] = ph < 0.5 ? 0 : -45 * sin(ph * 2 - 1);
  }
  const f = sin(c * 2), e = 18 + 44 * f;
  p.wla = p.wra = 92 + 8 * cos(c * 2); p.wle = p.wre = e; // las alas bajan y el cuerpo sube
  p.z = 4 - 4 * sin(c * 2 + 0.12); p.sway = -4 * sin(c); p.hroll = 3 * sin(c); p.ty = 9 * sin(c - 0.1);
  return p;
}
/** Mezcla continua de paso a carrera: las alitas se abren y aletean más cuanto más rápido va. */
export const locomotion = (phase, g, amp = 1) => (g <= 0.001 ? walkPose(phase, amp) : g >= 0.999 ? runPose(phase) : mix(walkPose(phase, amp), runPose(phase), g));
const walk = (t) => ({ pose: walkPose(t / 0.7) });
const run = (t) => ({ pose: runPose(t / 0.38) });

function idle(t) {
  const b = sin(t / 2.4), w = t % 4.8, shake = w > 3 && w < 3.7 ? Math.sin(((w - 3) / 0.7) * Math.PI) : 0; // de vez en cuando menea la colita
  return { pose: S({ cz: 53 + b * 0.7, cr: 39 + b * 0.5, hz: 106 + b * 1.3, hroll: 4 * sin(t / 4.8), hyaw: 5 * sin(t / 6.1), ty: 24 * shake * sin(t * 5), eye: blink(t) }) };
}
const sitLoop = (t) => {
  const b = sin(t / 2.6);
  return { ...SIT, cr: 39.5 + b * 0.5, hz: 91 + b, hyaw: 9 * sin(t / 3.4), ty: 10 * sin(t / 1.7), eye: blink(t) };
};
// Al echarse se acomoda meneando la cola.
const sit = (t) => ({ pose: t < 0.4 ? kf(t, [[0, STAND], [0.4, sitLoop(0.4)]]) : sitLoop(t) });
/** Espera de pie, golpeando el suelo con la punta de una pata. */
const loading = (t) => {
  const tap = Math.max(0, sin(t / 0.425)), look = sin(t / 3.4);
  return { pose: S({ frx: 12, frp: 30 * tap, sway: 3, hroll: 7 * look, hyaw: 10 * look, cz: 52.5 + 0.6 * tap, ty: 6 * sin(t / 0.85), eye: blink(t) }), fx: { spinner: t } };
};
const lieDown = (t, c) => {
  const sd = c.side ?? 1; // con cada meneo mete un poco más las patas
  return { pose: kf(t, [[0, STAND], [0.4, SIT], [0.66, { ...SIT, ...HALF, sway: 5, ty: 20 }], [0.92, { ...NEST, sway: -5, ty: -20 }], [1.12, { ...NEST, eye: 0.5 }], [1.65, { ...nap(sd), hz: 87, eye: 0.4 }], [1.9, nap(sd)]]) };
};
const sleep = (t, c) => {
  const b = sin(t / 3.2), n = nap(c.side ?? 1);
  return { pose: { ...n, cr: 39.5 + b, rr: 38 + b, hz: n.hz + b * 1.1 }, fx: { zzz: t } };
};
/** Despierta, estira las alas y se sacude las plumas. */
const wakeUp = (t, c) => {
  const pose = kf(t, [
    [0, nap(c.side ?? 1)], [0.16, { ...nap(c.side ?? 1), eye: 0.5 }], [0.55, NEST], [0.72, NEST], [1.0, S({ eye: 0.6 })],
    [1.25, { ...STRETCH, eye: 0 }], [1.5, { ...STRETCH, eye: 0, ...wings(96, 58) }], [1.72, S({ ...wings(18, -6), eye: 0.4 })], [1.95, S({ ...wings(18, -6), eye: 0.4 })], [2.15, STAND],
  ]);
  const k = Math.sin(clamp((t - 1.6) / 0.5, 0, 1) * Math.PI), q = sin((t - 1.6) * 8);
  return { pose: { ...pose, sway: pose.sway + 7 * k * q, ty: pose.ty + 28 * k * q, hroll: pose.hroll - 11 * k * q } };
};
const stretch = (t) => ({ pose: kf(t, [[0, STAND], [0.35, STRETCH], [0.7, { ...STRETCH, ...wings(98, 60), hz: 119 }], [1.05, STRETCH], [1.5, STAND]]) });

/** Aletazo: l = alita izquierda del pato (click izquierdo), r = derecha (click derecho). */
const flap = (l, r) => (t, c) => {
  const v = clamp(c.toView ?? 45, -50, 50), both = l && r;
  const raise = { lean: 7, hz: 109, yaw: v * (both ? 0.85 : 0.6), z: both ? 9 : 0 };
  const slap = { lean: -13, hx: 29, hz: 101, mouth: 0.5 };
  if (both) Object.assign(raise, { flp: -30, frp: -30 });
  // La otra alita se queda pegada al cuerpo; el cuerpo se ladea hacia ella.
  if (l) { Object.assign(raise, { wla: 95, wle: 68 }); Object.assign(slap, { wla: 146, wle: -14 }); }
  if (r) { Object.assign(raise, { wra: 95, wre: 68 }); Object.assign(slap, { wra: 146, wre: -14 }); }
  if (!both) { const s = l ? 1 : -1; Object.assign(raise, { sway: 7 * s, hroll: -5 * s }); Object.assign(slap, { sway: -6 * s, twist: -10 * s }); }
  return {
    pose: kf(t, [[0, STAND], [0.09, S(raise)], [0.12, S(raise)], [0.19, S(slap)], [0.29, S(slap)], [0.45, STAND]]),
    fx: { impact: t > 0.17 && t < 0.36 ? { l, r, k: (t - 0.17) / 0.19 } : null },
  };
};
/** Arrastre: tira con todo el cuerpo, cuello estirado y aleteando. */
function drag(t, c) {
  const m = c.moving ?? 1, w = t / 0.4, p = S({ lean: -20, hx: 38, hz: 97, hpitch: 14, tz: 8, ...wings(82, 22 + 34 * sin(w)) });
  for (const [k, off] of [['fl', 0], ['fr', 0.5]]) { const [x, z] = step(w + off, 17, 11); p[k + 'x'] += x * m - 6; p[k + 'z'] += z * m; }
  return { pose: p };
}
/** Contento: da una vuelta con pasitos, alas entreabiertas y temblando. */
const purrTurn = (t) => {
  const k = clamp(t / 0.15, 0, 1) * clamp((1.75 - t) / 0.15, 0, 1);
  return { pose: { ...walkPose(t / 0.42, 0.8), happy: 1, yaw: 360 * ease(clamp((t - 0.05) / 1.6, 0, 1)), hz: 109, hpitch: 8, ...wings(62 * k, -10 + (22 + 16 * sin(t * 7)) * k), ty: 22 * sin(t * 6) * k }, fx: { hearts: t, vibrate: k } };
};
const spinFall = (t, c) => {
  const sd = c.side ?? 1, Y = { yaw: 720 }, B = { ...onBack(sd), ...Y };
  const pose = kf(t, [
    [0, STAND], [0.25, S({ yaw: 260, ...wings(80, 20) })], [0.55, S({ ...Y, hroll: 14, ...wings(92, 35) })], [0.74, S({ ...Y, roll: 90, z: 6, hx: 42, hz: 84, hpitch: -20, ...wings(95, 20) })],
    [0.92, B], [1.75, B], [1.98, S({ ...Y, roll: 40, cz: 46, rz: 45, hz: 94, ...wings(50, 10) })],
    [2.12, S({ ...Y, eye: 0.35 })], [2.2, S({ ...Y, eye: 0.35, hroll: 15 })], [2.3, S({ ...Y, eye: 0.35, hroll: -15 })], [2.4, S({ ...Y, eye: 0.6, hroll: 8 })], [2.55, S(Y)],
  ]);
  const kick = clamp((t - 0.9) / 0.15, 0, 1) * clamp((1.8 - t) / 0.15, 0, 1), q = sin(t * 3.2) * kick; // patalea en el aire
  return {
    pose: { ...pose, flx: pose.flx + 9 * q, frx: pose.frx - 9 * q, flp: pose.flp + 16 * q, frp: pose.frp - 16 * q },
    fx: { stars: t > 0.7 && t < 2.1 ? { t, k: clamp((t - 0.7) / 0.15, 0, 1) * clamp((2.1 - t) / 0.2, 0, 1) } : null },
  };
};
const quack = (t, c) => {
  const dur = c.meowDur ?? 1.15, k = clamp(t / 0.12, 0, 1) * clamp((dur - t) / 0.14, 0, 1);
  const o = S({ happy: 1, mouth: 1, lean: 5, hx: 26, hz: 111, hpitch: 13, tz: 6, ...wings(38, 2) });
  const pose = kf(t, [[0, STAND], [0.12, o], [dur - 0.15, o], [dur, STAND]]);
  return { pose: { ...pose, mouth: pose.mouth * (0.78 + 0.22 * cos(t / 0.36)) }, fx: { meow: { k, size: c.meowSize ?? 1 } } };
};
const roll = (t, c) => ({ pose: { ...BALL, pitch: c.rollAngle ?? -t * 520 } });

export const ANIMS = {
  idle: { name: 'Quieto', fn: idle, dur: 4.8, loop: true },
  walk: { name: 'Caminar', fn: walk, dur: 0.7, loop: true },
  run: { name: 'Correr aleteando', fn: run, dur: 0.38, loop: true },
  sit: { name: 'Echarse', fn: sit, dur: 3.4, loop: true },
  loading: { name: 'Cargando', fn: loading, dur: 3.4, loop: true },
  lieDown: { name: 'Acurrucarse', fn: lieDown, dur: 1.9 },
  sleep: { name: 'Dormir', fn: sleep, dur: 3.2, loop: true },
  wakeUp: { name: 'Despertar', fn: wakeUp, dur: 2.15 },
  leftPaw: { name: 'Alita izquierda', fn: flap(true, false), dur: 0.45 },
  rightPaw: { name: 'Alita derecha', fn: flap(false, true), dur: 0.45 },
  bothPaws: { name: 'Ambas alitas', fn: flap(true, true), dur: 0.45 },
  spinFall: { name: 'Girar y caer', fn: spinFall, dur: 2.55 },
  purrTurn: { name: 'Bailar de gusto', fn: purrTurn, dur: 1.75 },
  stretch: { name: 'Estirar las alas', fn: stretch, dur: 1.5 },
  meow: { name: 'Graznar', fn: quack, dur: 1.15 },
  roll: { name: 'Rodar', fn: roll, dur: 360 / 520, loop: true },
  drag: { name: 'Arrastrar', fn: drag, dur: 0.4, loop: true },
};
