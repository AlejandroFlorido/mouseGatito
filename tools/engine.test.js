import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { Cat, wrap } from '../src/engine/cat.js';
import { ANIMS, facing } from '../src/engine/animations.js';
import { KEYS, build, REST } from '../src/engine/rig.js';
import { Yarn } from '../src/engine/yarn.js';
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
test('colores: vienen los tres y se rechazan archivos malos', () => {
  const cats = loadCats(path.join(import.meta.dirname, '../cats')); assert.deepEqual(cats.map((c) => c.id), ['negro', 'blanco', 'gris']);
  for (const c of cats) assert.equal(validateCat(c), null);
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
