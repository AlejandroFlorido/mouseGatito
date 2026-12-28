import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { Cat, wrap } from '../src/engine/cat.js';
import { ANIMS, facing } from '../src/engine/animations.js';
import { KEYS, build, REST } from '../src/engine/rig.js';
import { MODELS, modelOf } from '../src/engine/models.js';
import { Yarn } from '../src/engine/yarn.js';
import { Sounds } from '../src/engine/sound.js';
import { loadCats, validateCat } from '../src/main/cats.js';

const mk = () => { const c = new Cat({ scale: 0.5 }); c.pointer(500, 500); run(c, 0.8); return c; };
/** Avanza s segundos; path(t) = posición del puntero. */
function run(c, s, path, each = () => {}) {
  const seen = new Set(), dt = 1 / 60;
  for (let i = 0; i < s * 60; i++) { if (path) c.pointer(...path(i * dt)); c.update(dt); seen.add(c.anim); each(i * dt); }
  return seen;
}

test('todas las animaciones dan poses finitas en cualquier dirección', () => {
  for (const [k, a] of Object.entries(ANIMS)) for (let h = -180; h < 180; h += 15) for (let i = 0; i <= 20; i++) {
    const { pose } = a.fn((i / 20) * a.dur, facing(h));
    for (const q of KEYS) assert.ok(Number.isFinite(pose[q]), `${k}.${q}`);
    for (const g of build(pose, h).groups) for (const c of g.chains) for (const p of c) assert.ok(p.s.every(Number.isFinite) && p.r > 0, k);
  }
});
test('gira de forma continua: en un círculo pasa por muchos ángulos y sin saltos', () => {
  const c = mk(), bins = new Set(); let prev = c.heading, max = 0;
  run(c, 6, (t) => [500 + 260 * Math.cos(t * 2), 500 + 260 * Math.sin(t * 2)], () => { bins.add(Math.round(wrap(c.heading) / 5)); max = Math.max(max, Math.abs(wrap(c.heading - prev))); prev = c.heading; });
  assert.ok(bins.size > 60, `solo ${bins.size} de 72 ángulos`); assert.ok(max < 17, `salto de ${max}°`);
});
test('persigue con inercia, llega al puntero y frena sin pasarse', () => {
  const c = mk(); let maxX = 0, prev = c.x, jump = 0;
  run(c, 1.5, () => [1300, 500], () => { maxX = Math.max(maxX, c.x); jump = Math.max(jump, Math.abs(c.x - prev)); prev = c.x; });
  assert.ok(Math.abs(1300 - c.x) < 74 * 0.5 * 1.35, `quedó a ${1300 - c.x}`); assert.ok(maxX < 1300); assert.ok(jump < 90); assert.equal(c.anim, 'idle');
});
test('ninguna transición da tirones en la pose', () => {
  const c = mk(); let prev = { ...c.pose }, worst = [0];
  const watch = () => { for (const k of ['cz', 'rz', 'hx', 'hz', 'cx', 'rx', 'tp', 'tc', 'bend', 'hyaw']) { const d = Math.abs(c.pose[k] - prev[k]); if (d > worst[0]) worst = [d, k, c.anim]; } prev = { ...c.pose }; };
  run(c, 2, (t) => [500 + 900 * Math.min(1, t / 0.8), 500], watch); run(c, 21, null, watch); run(c, 3, (t) => [1400 - 150 * Math.min(1, t), 500], watch);
  assert.ok(worst[0] < 9, `tirón: ${worst}`);
});
test('cada click usa su pata, también corriendo', () => {
  for (const [b, anim, foot, other] of [['left', 'leftPaw', 'flz', 'frz'], ['right', 'rightPaw', 'frz', 'flz']]) {
    const c = mk(); c.down(b); c.up(b); let up = 0, up2 = 0;
    assert.equal(c.anim, anim); run(c, 0.4, null, () => { up = Math.max(up, c.pose[foot]); up2 = Math.max(up2, c.pose[other]); });
    assert.ok(up > 60, `sube ${up}`); assert.ok(up2 < 22, `la otra sube ${up2}`); run(c, 0.4); assert.equal(c.anim, 'idle');
  }
  const c = mk(); c.down('middle'); assert.equal(c.anim, 'bothPaws');
  const r = mk(); run(r, 0.4, (t) => [500 + 1500 * t, 500]); assert.equal(r.anim, 'run'); r.down('right'); assert.equal(r.anim, 'rightPaw');
});
test('la pata izquierda queda a la derecha de la pantalla cuando el gato te mira', () => {
  const m = build(REST, -90); assert.ok(m.feet.fl.s[0] > 0 && m.feet.fr.s[0] < 0);
});
test('despacio camina y rápido corre', () => {
  const slow = run(mk(), 1.5, (t) => [500 + 110 * t, 500]); assert.ok(slow.has('walk') && !slow.has('run'));
  assert.ok(run(mk(), 0.6, (t) => [500 + 1400 * t, 500]).has('run'));
});
test('descansa, duerme y despierta', () => {
  const c = mk(), s = run(c, 21); for (const a of ['idle', 'sit', 'lieDown', 'sleep']) assert.ok(s.has(a), a);
  assert.equal(c.anim, 'sleep'); run(c, 0.1, () => [505, 505]); assert.equal(c.anim, 'wakeUp'); run(c, 2.4); assert.equal(c.anim, 'idle');
});
test('rueda, volumen, carga y arrastre', () => {
  let c = mk(); c.wheel(1); run(c, 0.2); assert.equal(c.anim, 'roll'); assert.notEqual(c.rollAngle, 0); run(c, 0.8); assert.equal(c.anim, 'idle');
  c = mk(); c.volume(1); const a = c.ctx.meowSize; run(c, 0.2); c.volume(1); assert.ok(c.ctx.meowSize > a); run(c, 2); assert.equal(c.anim, 'idle');
  c = mk(); c.busy = true; run(c, 0.5); assert.equal(c.anim, 'loading'); c.busy = false; run(c, 0.2); assert.equal(c.anim, 'idle');
  c = mk(); c.down('left'); run(c, 0.6, (t) => [500 - 350 * t, 500]); assert.equal(c.anim, 'drag'); c.up('left'); run(c, 0.6); assert.equal(c.anim, 'idle');
});
test('sacudir suave ronronea, fuerte se cae, mover normal no hace nada', () => {
  const tri = (a, f) => (t) => [500 + a * (Math.abs(((t * f) % 1) * 2 - 1) - 0.5), 500];
  assert.ok(run(mk(), 1.2, tri(80, 6)).has('purrTurn')); assert.ok(!run(mk(), 1.2, tri(80, 6)).has('spinFall')); assert.ok(run(mk(), 1.2, tri(450, 6)).has('spinFall'));
  const s = run(mk(), 4, tri(500, 0.5)); assert.ok(!s.has('purrTurn') && !s.has('spinFall'));
});
test('mascotas: vienen los tres gatos, el pato y el yorkshire, y se rechazan archivos malos', () => {
  const cats = loadCats(path.join(import.meta.dirname, '../cats')); assert.deepEqual(cats.map((c) => c.id), ['negro', 'blanco', 'gris', 'pato', 'yorkshire']);
  for (const c of cats) assert.equal(validateCat(c), null);
  assert.deepEqual(cats.map((c) => modelOf(c)), [MODELS.cat, MODELS.cat, MODELS.cat, MODELS.duck, MODELS.dog]); // sin "model", es un gato
  for (const model of ['cow', 'toString', ['duck'], 3]) assert.ok(validateCat({ ...cats[0], model }), String(model));
  assert.ok(validateCat({ ...cats[0], body: 'red' })); assert.ok(validateCat({ ...cats[0], id: '../x' })); assert.ok(validateCat(null));
});

const roll = (b, s, ptr, cat, each = () => {}) => { for (let i = 0; i < s * 60; i++) { b.update(1 / 60, ptr?.(i / 60), cat?.(i / 60)); each(); } };
test('ovillo: lanzado rueda, rebota dentro del área y se detiene', () => {
  const area = { x: 0, y: 0, width: 800, height: 600 }, b = new Yarn({ x: 400, y: 300, area }); let hop = 0;
  b.grab(); roll(b, 0.3, (t) => ({ x: 400 + 1500 * t, y: 300 })); b.drop(); const axis = [...b.axes[0]];
  roll(b, 8, null, null, () => { hop = Math.max(hop, b.z); assert.ok(b.x >= 0 && b.x <= 800 && b.y >= 0 && b.y <= 600); });
  assert.ok(hop > 3, 'salta'); assert.ok(b.asleep, 'se detiene'); assert.notDeepEqual(b.axes[0], axis);
  const [X, Y] = b.axes; assert.ok(Math.abs(Math.hypot(...X) - 1) < 1e-6 && Math.abs(X[0] * Y[0] + X[1] * Y[1] + X[2] * Y[2]) < 1e-6);
});
test('ovillo: una vuelta completa al recorrer su circunferencia', () => {
  const b = new Yarn({ x: 0, y: 0, r: 17 }), z0 = [...b.axes[2]]; b.vx = 400;
  let ang = 0, prev = z0; roll(b, 0.6, null, null, () => { ang += Math.acos(Math.min(1, prev.reduce((s, c, i) => s + c * b.axes[2][i], 0))); prev = [...b.axes[2]]; });
  assert.ok(Math.abs(ang - b.x / 17) < 0.1, `${ang} vs ${b.x / 17}`);
});
test('ovillo: el gato lo empuja al pasar, quieto no, y la hebra no se estira', () => {
  const b = new Yarn({ x: 300, y: 300 }); roll(b, 1, null, () => ({ x: 290, y: 300, vx: 0, vy: 0, scale: 0.5 })); assert.equal(b.x, 300);
  roll(b, 0.8, null, (t) => ({ x: 150 + 350 * t, y: 310, vx: 350, vy: 0, scale: 0.5 }), () => { for (let i = 1; i < b.rope.length; i++) assert.ok(Math.hypot(b.rope[i].x - b.rope[i - 1].x, b.rope[i].y - b.rope[i - 1].y) < b.r * 0.8); });
  assert.ok(b.x > 340, `x=${b.x}`);
});

// ---------- pato ----------
const DUCK = MODELS.duck, duck = () => { const c = new Cat({ scale: 0.5, model: DUCK }); c.pointer(500, 500); run(c, 0.8); return c; };
test('pato: tiene todas las acciones y da poses finitas en cualquier dirección', () => {
  assert.deepEqual(Object.keys(DUCK.ANIMS), Object.keys(ANIMS));
  const keys = Object.keys(DUCK.REST);
  const check = (pose, h, k) => {
    assert.deepEqual(Object.keys(pose), keys, k); for (const q of keys) assert.ok(Number.isFinite(pose[q]), `${k}.${q}`);
    for (const g of DUCK.build(pose, h).groups) { assert.ok(Number.isFinite(g.key)); for (const c of g.chains) for (const p of c) assert.ok(p.s.every(Number.isFinite) && p.r > 0, k); }
  };
  for (let h = -180; h < 180; h += 15) {
    for (const [k, a] of Object.entries(DUCK.ANIMS)) for (let i = 0; i <= 20; i++) check(a.fn((i / 20) * a.dur, facing(h)).pose, h, k);
    for (const g of [0, 0.3, 0.7, 1]) for (let i = 0; i < 8; i++) check(DUCK.locomotion(i / 8, g), h, `paso ${g}`);
  }
});
test('pato: gira de forma continua, también en la imagen', () => {
  const c = duck(), bins = new Set(); let prev = c.heading, max = 0;
  run(c, 6, (t) => [500 + 260 * Math.cos(t * 2), 500 + 260 * Math.sin(t * 2)], () => { bins.add(Math.round(wrap(c.heading) / 5)); max = Math.max(max, Math.abs(wrap(c.heading - prev))); prev = c.heading; });
  assert.ok(bins.size > 60, `solo ${bins.size} de 72 ángulos`); assert.ok(max < 17, `salto de ${max}°`);
  let last = null;
  for (let h = -180; h <= 180; h++) { const m = DUCK.build(DUCK.REST, h), q = [m.headPt.s, m.hit.l.s, m.hit.r.s, m.feet.fl.s, m.top.s].flat(); if (last) q.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 2, `rumbo ${h}`)); last = q; }
});
test('pato: ninguna transición da tirones', () => {
  const c = duck(); let prev = { ...c.pose }, worst = [0];
  const limit = { cz: 9, rz: 9, hx: 9, hz: 9, cx: 9, lean: 9, sway: 9, hyaw: 9, bend: 9, wla: 30, wra: 30, wle: 32, wre: 32 };
  const watch = () => { for (const k in limit) { const d = Math.abs(c.pose[k] - prev[k]) / limit[k]; if (d > worst[0]) worst = [d, k, c.anim]; } prev = { ...c.pose }; };
  run(c, 2, (t) => [500 + 900 * Math.min(1, t / 0.8), 500], watch); run(c, 21, null, watch); run(c, 3, (t) => [1400 - 150 * Math.min(1, t), 500], watch);
  assert.ok(worst[0] < 1, `tirón: ${worst}`);
});
test('pato: cada click usa su alita y la otra se queda pegada al cuerpo', () => {
  for (const [b, anim, wing, other] of [['left', 'leftPaw', 'wle', 'wre'], ['right', 'rightPaw', 'wre', 'wle']]) {
    const c = duck(); c.down(b); c.up(b); let up = -99, up2 = -99;
    assert.equal(c.anim, anim); run(c, 0.4, null, () => { up = Math.max(up, c.pose[wing]); up2 = Math.max(up2, c.pose[other]); });
    assert.ok(up > 45, `sube ${up}`); assert.ok(up2 < 0, `la otra sube ${up2}`); run(c, 0.4); assert.equal(c.anim, 'idle');
  }
  const c = duck(); c.down('middle'); assert.equal(c.anim, 'bothPaws');
  const m = DUCK.build(DUCK.ANIMS.leftPaw.fn(0.2, facing(-90)).pose, -90); assert.ok(m.hit.l.s[0] > 0, 'si te mira, su izquierda queda a tu derecha');
});
test('pato: despacio camina con las alitas plegadas; rápido aletea, con paso gradual', () => {
  const at = (px) => { const c = duck(); let open = 0, lo = 99, hi = -99; run(c, 1, (t) => [500 + px * t, 500]); run(c, 1, (t) => [500 + px * (1 + t), 500], () => { open = Math.max(open, c.pose.wla, c.pose.wra); lo = Math.min(lo, c.pose.wle); hi = Math.max(hi, c.pose.wle); }); return { open, beat: hi - lo, anim: c.anim }; };
  const slow = at(120), mid = at(270), fast = at(700);
  assert.equal(slow.anim, 'walk'); assert.ok(slow.open < 1 && slow.beat < 1, JSON.stringify(slow));
  assert.ok(mid.open > 10 && mid.open < 80 && mid.beat > slow.beat + 5 && mid.beat < fast.beat - 20, JSON.stringify({ mid, fast }));
  assert.equal(fast.anim, 'run'); assert.ok(fast.open > 85 && fast.beat > 70, JSON.stringify(fast));
});
test('pato: descansa, despierta y responde a rueda, volumen, carga, arrastre y sacudidas', () => {
  let c = duck(); const s = run(c, 21); for (const a of ['idle', 'sit', 'lieDown', 'sleep']) assert.ok(s.has(a), a);
  run(c, 0.1, () => [505, 505]); assert.equal(c.anim, 'wakeUp'); run(c, 2.6); assert.equal(c.anim, 'idle');
  for (const [act, anim] of [[(d) => d.wheel(1), 'roll'], [(d) => d.volume(1), 'meow'], [(d) => { d.busy = true; }, 'loading']]) { c = duck(); act(c); run(c, 0.2); assert.equal(c.anim, anim); }
  c = duck(); c.down('left'); run(c, 0.6, (t) => [500 - 350 * t, 500]); assert.equal(c.anim, 'drag'); c.up('left'); run(c, 0.6); assert.equal(c.anim, 'idle');
  const tri = (a) => (t) => [500 + a * (Math.abs(((t * 6) % 1) * 2 - 1) - 0.5), 500];
  assert.ok(run(duck(), 1.2, tri(80)).has('purrTurn')); assert.ok(run(duck(), 1.2, tri(450)).has('spinFall'));
});
/** Cuánto asoman las patas fuera de la silueta del tronco (<= 0: ocultas). */
const feetOut = (pose, h) => {
  const { groups, spine } = DUCK.build(pose, h), body = groups.find((g) => g.name === 'body'); let out = -99;
  for (const g of groups) if (['fl', 'fr', 'sl', 'sr'].includes(g.name)) {
    if (g.key > body.key) return 99;
    for (const p of g.chains.flat()) out = Math.max(out, Math.min(...spine.map((q) => Math.hypot(p.s[0] - q.s[0], p.s[1] - q.s[1]) + p.r + 1.2 - q.r)));
  }
  return out;
};
test('pato: duerme con las patas ocultas bajo el cuerpo, y las mete y saca poco a poco', () => {
  const { sleep, lieDown, wakeUp, sit } = DUCK.ANIMS;
  for (let h = -180; h < 180; h += 5) {
    for (let i = 0; i <= 20; i++) { const { pose } = sleep.fn((i / 20) * sleep.dur, facing(h)); assert.ok(feetOut(pose, h) <= 0, `rumbo ${h}: ${feetOut(pose, h)}`); assert.ok(Math.abs(pose.cz - pose.cr) < 2, 'apoyado en el suelo'); }
    assert.ok(feetOut(lieDown.fn(1.9, facing(h)).pose, h) <= 0); assert.ok(feetOut(wakeUp.fn(0, facing(h)).pose, h) <= 0);
    for (const a of [lieDown, wakeUp]) { let last = null; for (let t = 0; t <= a.dur; t += 1 / 60) { const o = Math.max(0, feetOut(a.fn(t, facing(h)).pose, h)); if (last != null) assert.ok(Math.abs(o - last) < 5, `${a.name} ${t.toFixed(2)} rumbo ${h}: ${last} -> ${o}`); last = o; } }
  }
  assert.ok(feetOut(sit.fn(1, facing(-90)).pose, -90) > 5, 'echado y despierto, las puntas siguen asomando');
  const c = duck(); run(c, 21); assert.equal(c.anim, 'sleep'); run(c, 4, null, () => assert.ok(feetOut(c.pose, c.heading) <= 0));
});
test('cambiar de mascota en marcha conserva el sitio y no mezcla poses', () => {
  const c = mk(); run(c, 0.3, (t) => [500 + 900 * t, 500]); c.down('left'); const { x, heading } = c;
  c.setModel(DUCK); assert.equal(c.x, x); assert.equal(c.heading, heading); run(c, 1);
  assert.deepEqual(Object.keys(c.pose), Object.keys(DUCK.REST)); assert.ok(Object.values(c.pose).every(Number.isFinite));
  c.setModel(MODELS.cat); run(c, 0.5); assert.deepEqual(Object.keys(c.pose), KEYS); assert.ok(Object.values(c.pose).every(Number.isFinite));
});

// ---------- perro ----------
const DOG = MODELS.dog, dog = () => { const c = new Cat({ scale: 0.5, model: DOG }); c.pointer(500, 500); run(c, 0.8); return c; };
test('perro: tiene todas las acciones y da poses finitas en cualquier dirección', () => {
  assert.deepEqual(Object.keys(DOG.ANIMS), Object.keys(ANIMS)); const keys = Object.keys(DOG.REST);
  const check = (pose, h, k) => { assert.deepEqual(Object.keys(pose), keys, k); for (const q of keys) assert.ok(Number.isFinite(pose[q]), `${k}.${q}`); for (const g of DOG.build(pose, h).groups) { assert.ok(Number.isFinite(g.key)); for (const c of g.chains) for (const p of c) assert.ok(p.s.every(Number.isFinite) && p.r > 0, `${k} ${g.name}`); } };
  for (let h = -180; h < 180; h += 15) { for (const [k, a] of Object.entries(DOG.ANIMS)) for (let i = 0; i <= 20; i++) check(a.fn((i / 20) * a.dur, facing(h)).pose, h, k); for (const g of [0, 0.5, 1]) for (let i = 0; i < 8; i++) check(DOG.locomotion(i / 8, g), h, `paso ${g}`); }
});
test('perro: gira de forma continua y sin tirones entre animaciones', () => {
  const c = dog(), bins = new Set(); run(c, 6, (t) => [500 + 260 * Math.cos(t * 2), 500 + 260 * Math.sin(t * 2)], () => bins.add(Math.round(wrap(c.heading) / 5))); assert.ok(bins.size > 60);
  let last; for (let h = -180; h <= 180; h++) { const m = DOG.build(DOG.REST, h), q = [m.headPt, m.ears[0][3], m.ears[1][3], m.tail[14], m.feet.fl].flatMap((p) => p.s); if (last) q.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 2.5, `rumbo ${h}`)); last = q; }
  const d = dog(); let prev = { ...d.pose }, worst = [0];
  const watch = () => { for (const k of ['cz', 'rz', 'hx', 'hz', 'cx', 'rx', 'tp', 'tc', 'ty', 'bend', 'hyaw']) { const v = Math.abs(d.pose[k] - prev[k]); if (v > worst[0]) worst = [v, k, d.anim]; } prev = { ...d.pose }; };
  run(d, 2, (t) => [500 + 900 * Math.min(1, t / 0.8), 500], watch); run(d, 21, null, watch); run(d, 3, (t) => [1400 - 150 * Math.min(1, t), 500], watch); assert.ok(worst[0] < 11, `tirón: ${worst}`);
});
test('perro: mueve la cola y jadea despierto, duerme con la boca cerrada, y cada click usa su pata', () => {
  const c = dog(); let lo = 99, hi = -99, mouth = 0; run(c, 1, null, () => { lo = Math.min(lo, c.pose.ty); hi = Math.max(hi, c.pose.ty); mouth = Math.max(mouth, c.pose.mouth); });
  assert.ok(hi - lo > 20, `cola ${hi - lo}`); assert.ok(mouth > 0.5); run(c, 20); assert.equal(c.anim, 'sleep'); assert.ok(c.pose.mouth < 0.05 && c.pose.eye < 0.1);
  for (const [b, foot, other] of [['left', 'flz', 'frz'], ['right', 'frz', 'flz']]) { const d = dog(); d.down(b); d.up(b); let up = 0, up2 = 0; run(d, 0.4, null, () => { up = Math.max(up, d.pose[foot]); up2 = Math.max(up2, d.pose[other]); }); assert.ok(up > 60 && up2 < 22); }
});

// ---------- sonidos ----------
test('sonidos: cada mascota tiene su voz, no se enciman y los toques no rebotan', () => {
  assert.deepEqual([MODELS.cat.voice, MODELS.dog.voice, MODELS.duck.voice], ['meow', 'bark', 'quack']);
  const node = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'getChannelData' ? () => new Float32Array(8) : o[k] ?? (o[k] = node())), set: (o, k, v) => { o[k] = v; return true; }, apply: () => node() });
  const ac = { currentTime: 0, sampleRate: 8, state: 'running', destination: {}, suspend() {}, resume() {}, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createBuffer: node };
  const s = new Sounds(() => ac);
  for (let i = 0; i < 30; i++) s.voice('meow', 1, 10 + i / 30); // tecla apretada 1 s
  assert.equal(s.played, 2); s.tap('left', false, 20); s.tap('left', false, 20.01); assert.equal(s.played, 3); s.tap('left', true, 20.1); assert.equal(s.played, 4);
});
