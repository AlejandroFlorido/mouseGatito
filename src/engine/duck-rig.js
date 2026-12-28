// Esqueleto 3D del pato: cuerpo redondo, cuello corto, pico, dos patas y dos alitas.
import { D, lerp, rot, add, mul, view, onSphere, cheat } from './space.js';

// Pose neutra: cualquier animación solo indica lo que cambia respecto de esto.
export const REST = {
  z: 0, yaw: 0, pitch: 0, roll: 0, pivot: 50, bend: 0,
  sway: 0, twist: 0, lean: 0, // el cuerpo se ladea, gira o se inclina sobre las patas, que no se mueven
  cx: 9, cz: 53, cr: 39, rx: -17, rz: 51, rr: 37,
  hx: 23, hy: 0, hz: 106, hyaw: 0, hpitch: 0, hroll: 0,
  flx: 4, fly: 16, flz: 4, flp: 0, frx: 4, fry: -16, frz: 4, frp: 0, // patas; p = punta arriba o abajo
  wla: 0, wle: -10, wra: 0, wre: -10, // alitas: a = apertura (0 plegada, 90 de lado, 150 al frente), e = altura en grados
  ty: 0, tz: 0, tl: 1, // colita: lado, altura y largo
  eye: 1, happy: 0, mouth: 0,
};
const HINGE = [0, 0, 14]; // sobre las patas: el eje del balanceo

/** Convierte una pose + rumbo en piezas listas para dibujar. */
export function build(p, heading) {
  const { world, dir, proj, near, pt } = view(p, heading);
  const tilt = (v) => rot(v, p.twist, p.lean, p.sway);
  const body = (v) => add(tilt([v[0], v[1], v[2] - HINGE[2]]), HINGE); // lo que va montado sobre las patas
  const bp = (v, r) => pt(body(v), r);
  const groups = [], G = (name, chains, key, more) => groups.push({ name, chains, key, ...more });

  // Tronco redondo, cuello corto y colita respingona.
  const chest = [p.cx, 0, p.cz], rump = [p.rx, 0, p.rz], head = [p.hx, p.hy, p.hz];
  const spine = [];
  for (let i = 0; i <= 4; i++) spine.push(bp([0, 1, 2].map((k) => lerp(chest[k], rump[k], i / 4)), lerp(p.cr, p.rr, i / 4)));
  const neck = [0, 0.35, 0.7, 1].map((t) => bp([lerp(head[0] - 3, chest[0] + 4, t), p.hy * (1 - t), lerp(head[2] - 4, chest[2] + 8, t)], lerp(24, 31, t * t)));
  const wag = p.ty * D, tail = [[8, 3, 25], [28, 11, 14], [41, 22, 6]].map(([b, h, r]) => bp([rump[0] - b * p.tl * Math.cos(wag), b * p.tl * Math.sin(wag) * 1.2, rump[2] + 4 + (h + p.tz * (b / 41)) * p.tl], r));
  const core = (spine[0].n + spine[4].n) / 2;
  G('body', [spine, neck, tail], core, { every: 1 });

  // Patas palmeadas: caña fina y tres dedos.
  const feet = {}, upright = dir([0, 0, 1])[2] > 0.2;
  for (const [id, s] of [['fl', 1], ['fr', -1]]) {
    const f = [p[id + 'x'], p[id + 'y'], p[id + 'z']], hip = body([-2, s * 14, p.cz - 24]);
    const toe = (a, len) => pt(add(f, rot([len, 0, 0], a, p[id + 'p'], 0)), 4.4);
    const heel = pt(f, 5), web = pt(add(f, rot([9, 0, 0], 0, p[id + 'p'], 0)), 7.5);
    feet[id] = toe(s * 6, 14);
    const shank = [pt(hip, 6.2), heel], mid = pt(hip.map((c, k) => lerp(f[k], c, 0.4)), 5.4);
    const key = upright ? core - 20 + web.n * 0.05 : web.n; // de pie, la panza tapa la caña
    G('s' + id[1], [shank], key - 0.01, { every: 1 });
    G(id, [[heel, web], ...[-24, 0, 24].map((a) => [web, toe(a + s * 8, 20)])], key, { every: 1, joint: [heel, mid] });
  }

  // Alitas: un brazo con tres plumas que apuntan hacia abajo (plegada) o hacia atrás (abierta).
  const hit = {};
  for (const [id, s] of [['wl', 1], ['wr', -1]]) {
    const a = p[id + 'a'] * D, e = p[id + 'e'] * D, open = Math.min(1, Math.max(0, p[id + 'a'] / 80));
    const root = [lerp(p.cx + 3, p.cx, open), s * lerp(29, 27, open), p.cz + 13];
    const d = [-Math.cos(a) * Math.cos(e), s * Math.sin(a) * Math.cos(e), Math.sin(e)];
    const flat = [-Math.sin(a), -s * Math.cos(a) * 0.4, 0]; // borde de salida de las plumas
    const down = [0, 0, -1], f = add(mul(flat, open), mul(down, 1 - open * 0.75));
    const n = Math.hypot(...f), out = lerp(2, 0, open);
    const at = (t, k, r) => bp(add(add(root, mul(d, 45 * t)), add(mul(f, k / n), [0, s * out * t, 0])), r);
    const arm = [at(0, 0, 13), at(0.4, 0, 13), at(0.8, 0, 10), at(1.08, 0, 6.5)];
    G(id, [arm, [arm[1], at(0.45, 15, 6.5)], [arm[2], at(0.78, 13, 6)], [arm[2], at(1.02, 7, 6)]], (arm[1].n + arm[2].n) / 2 + 2, { every: 1, over: arm[1].n - core });
    hit[id[1]] = arm[3];
  }

  // Cabeza, copete y pico.
  const hy = p.hyaw + cheat(p, heading);
  const hl = (v) => body(add(head, rot(v, hy, p.hpitch, p.hroll)));
  const hd = (v) => dir(tilt(rot(v, hy, p.hpitch, p.hroll)), p.hx);
  const hp = (v, r) => pt(hl(v), r), R = 28.5;
  const skull = [hp([-1, 0, 3], R), hp([5, 0, -4], 26)];
  const tuft = [[-2, 0, 27, 5], [-7, 0, 36, 3.6], [-14, 0, 39, 2.2]].map(([x, y, z, r]) => hp([x, y, z], r));
  const curl = [[1, 0, 27, 5], [1, 0, 35, 3.4], [-3, 0, 42, 2.1]].map(([x, y, z, r]) => hp([x, y, z], r));
  const hw = pt(body(head), R), front = near(hd([1, 0, 0]));
  G('head', [skull, tuft, curl], hw.n + 14, { every: 1 });
  // El pico es ancho y plano: tres tiras juntas. La parte de abajo gira al abrirse.
  const strip = (pts, open) => {
    const rows = [-1, 0, 1].map((s) => pts.map(([x, y, z, r], i) => {
    const v = rot([x - 22 + (s || i < 2 ? 0 : 3.5), 0, z + 9], 0, -open, 0);
    return hp([v[0] + 22, s * y, v[2] - 9], r);
  }));
    return [...rows, ...pts.map((_, i) => rows.map((q) => q[i]))]; // travesaños: borde liso
  };
  const jaw = p.mouth * 30, side = front > -0.05 ? 1 : -1, bk = hw.n + 14 + side; // de espaldas queda tapado por la cabeza
  G('jaw', strip([[22, 5, -12, 5], [32, 5.5, -12.5, 4.4], [38, 4, -12, 4]], jaw), bk + 0.1 * side, { every: 1 });
  G('beak', strip([[22, 5.5, -6, 6.6], [33, 7.5, -8.5, 5.4], [41, 5.5, -7.5, 4.8]], -p.mouth * 8), bk + 0.2 * side, { every: 1 });

  const face = (yawDeg, pitchDeg, r = R) => {
    const { n, u, v } = onSphere(yawDeg, pitchDeg);
    return { s: proj(world(hl(add([1, 0, 1], mul(n, r))))), u: proj(hd(u)), v: proj(hd(v)), vis: near(hd(n)) };
  };
  groups.sort((a, b) => a.key - b.key);
  return { groups, face, feet, hit, top: curl[2], spine, headPt: hw, dir, near, proj, world, pt, p, head: hl };
}
