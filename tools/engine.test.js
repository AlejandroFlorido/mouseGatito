import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { Cat } from '../src/engine/cat.js';
import { ANIMS, facing } from '../src/engine/animations.js';
import { KEYS, build, REST } from '../src/engine/rig.js';
import { loadCats, validateCat } from '../src/main/cats.js';

const run = (cat, s, fn = () => {}) => { const seen = new Set(); for (let i = 0; i < s * 60; i++) { fn(i); cat.update(1 / 60); seen.add(cat.anim); } return seen; };

test('todas las animaciones dan poses finitas en las 8 direcciones', () => {
  for (const [k, a] of Object.entries(ANIMS)) for (let h = -180; h < 180; h += 45) for (let i = 0; i <= 40; i++) {
    const { pose } = a.fn((i / 40) * a.dur, facing(h));
    for (const q of KEYS) assert.ok(Number.isFinite(pose[q]), `${k}.${q}`);
    for (const g of build(pose, h).groups) for (const c of g.chains) for (const p of c) assert.ok(p.s.every(Number.isFinite) && p.r > 0, k);
  }
});
test('cada click usa su pata', () => {
  for (const [b, anim, foot, other] of [['left', 'leftPaw', 'flz', 'frz'], ['right', 'rightPaw', 'frz', 'flz']]) {
    const c = new Cat(); run(c, 0.2); c.down(b); c.up(b); let up = 0, up2 = 0;
    run(c, 0.4, () => { up = Math.max(up, c.pose[foot]); up2 = Math.max(up2, c.pose[other]); });
    assert.equal(c.anim, anim); assert.ok(up > 60, `sube ${up}`); assert.ok(up2 < 20, 'la otra pata no sube');
    run(c, 0.3); assert.equal(c.anim, 'idle');
  }
  const c = new Cat(); c.down('middle'); assert.equal(c.anim, 'bothPaws');
});
test('la pata izquierda queda a la derecha de la pantalla cuando el gato te mira', () => {
  const m = build(REST, -90); assert.ok(m.feet.fl.s[0] > 0 && m.feet.fr.s[0] < 0);
});
test('click con el gato corriendo también golpea', () => {
  const c = new Cat(); run(c, 0.5, () => c.move(15, 0)); assert.equal(c.anim, 'run'); c.down('right'); assert.equal(c.anim, 'rightPaw');
});
test('caminar, correr y ocho direcciones', () => {
  const c = new Cat(); run(c, 0.5, () => c.move(3, 0)); assert.equal(c.anim, 'walk'); assert.ok(Math.abs(c.heading) < 5);
  run(c, 0.5, () => c.move(0, -20)); assert.equal(c.anim, 'run'); assert.ok(Math.abs(c.heading - 90) < 5);
});
test('descansa, duerme y despierta', () => {
  const c = new Cat(); const s = run(c, 20); for (const a of ['idle', 'sit', 'lieDown', 'sleep']) assert.ok(s.has(a), a);
  assert.equal(c.anim, 'sleep'); run(c, 0.1, () => c.move(3, 0)); assert.equal(c.anim, 'wakeUp'); run(c, 2.4); assert.equal(c.anim, 'idle');
});
test('rueda, volumen, carga y arrastre', () => {
  let c = new Cat(); c.wheel(1); run(c, 0.2); assert.equal(c.anim, 'roll'); assert.notEqual(c.rollAngle, 0); run(c, 0.6); assert.equal(c.anim, 'idle');
  c = new Cat(); c.volume(1); const a = c.ctx.meowSize; run(c, 0.2); c.volume(1); assert.ok(c.ctx.meowSize > a); run(c, 2); assert.equal(c.anim, 'idle');
  c = new Cat(); c.busy = true; run(c, 0.5); assert.equal(c.anim, 'loading'); c.busy = false; run(c, 0.2); assert.equal(c.anim, 'idle');
  c = new Cat(); c.down('left'); run(c, 0.6, () => c.move(-6, 0)); assert.equal(c.anim, 'drag'); c.up('left'); run(c, 0.3); assert.equal(c.anim, 'idle');
});
test('sacudir suave ronronea, fuerte se cae, mover normal no hace nada', () => {
  const shake = (v) => { const c = new Cat(); return run(c, 1.2, (i) => c.move(Math.floor(i / 5) % 2 ? v : -v, 0)); };
  assert.ok(shake(15).has('purrTurn')); assert.ok(!shake(15).has('spinFall')); assert.ok(shake(75).has('spinFall'));
  const c = new Cat(); const s = run(c, 3, (i) => c.move(Math.floor(i / 60) % 2 ? 12 : -12, 0)); assert.ok(!s.has('purrTurn') && !s.has('spinFall'));
});
test('colores: vienen los tres y se rechazan archivos malos', () => {
  const cats = loadCats(path.join(import.meta.dirname, '../cats')); assert.deepEqual(cats.map((c) => c.id), ['negro', 'blanco', 'gris']);
  for (const c of cats) assert.equal(validateCat(c), null);
  assert.ok(validateCat({ ...cats[0], body: 'red' })); assert.ok(validateCat({ ...cats[0], id: '../x' })); assert.ok(validateCat(null));
});
