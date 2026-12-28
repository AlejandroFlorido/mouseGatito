// Esqueleto 3D del gato y su proyección a 2D.
// Ejes locales: x = hacia delante, y = izquierda del gato, z = arriba. Suelo en z = 0.
export const PITCH = (25 * Math.PI) / 180;
const CP = Math.cos(PITCH), SP = Math.sin(PITCH);
const D = Math.PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Pose neutra: cualquier animación solo indica lo que cambia respecto de esto.
export const REST = {
  z: 0, yaw: 0, pitch: 0, roll: 0, pivot: 45,
  cx: 25, cz: 54, cr: 28, rx: -33, rz: 55, rr: 28, sag: 0,
  hx: 44, hy: 0, hz: 96, hyaw: 0, hpitch: 0, hroll: 0,
  flx: 34, fly: 14, flz: 10, frx: 34, fry: -14, frz: 10,
  blx: -38, bly: 15, blz: 10, brx: -38, bry: -15, brz: 10,
  leg: 1,
  tp: 38, tc: 78, ty: 0, tyc: 0, tl: 1, tz: 0, bend: 0,
  ear: 0, eye: 1, happy: 0, mouth: 0,
};
export const KEYS = Object.keys(REST);
export const mix = (a, b, t) => {
  const o = {};
  for (const k of KEYS) o[k] = lerp(a[k], b[k], t);
  return o;
};

function rot(v, yaw, pitch, roll) {
  let [x, y, z] = v;
  let c = Math.cos(roll * D), s = Math.sin(roll * D);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(pitch * D); s = Math.sin(pitch * D);
  [x, z] = [x * c - z * s, x * s + z * c]; // positivo = nariz arriba
  c = Math.cos(yaw * D); s = Math.sin(yaw * D);
  return [x * c - y * s, x * s + y * c, z];
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/** Convierte una pose + rumbo (grados; 180 = izquierda, -90 = hacia ti) en piezas listas para dibujar. */
export function build(p, heading) {
  // Columna flexible: cada punto gira en proporción a lo adelante o atrás que esté.
  const curve = (x) => clamp(x / 45, -1.6, 1.6) * p.bend;
  const world = (v) => {
    const a = curve(v[0]) * D, c = Math.cos(a), s = Math.sin(a);
    const r = rot([v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2] - p.pivot], p.yaw + heading, p.pitch, p.roll);
    return [r[0], r[1], r[2] + p.pivot + p.z];
  };
  const dir = (v, x = 0) => rot(rot(v, curve(x), 0, 0), p.yaw + heading, p.pitch, p.roll);
  const proj = (w) => [w[0], -w[2] * CP - w[1] * SP];
  const near = (w) => -w[1] * CP + w[2] * SP;
  const pt = (v, r) => { const w = world(v); return { w, s: proj(w), n: near(w), r }; };

  const chest = [p.cx, 0, p.cz], rump = [p.rx, 0, p.rz], head = [p.hx, p.hy, p.hz];
  const groups = [];
  const G = (name, chains, key, line = 1) => groups.push({ name, chains, key, line });

  // Tronco: tubo entre pecho y cadera, más el cuello.
  const spine = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6, bow = Math.sin(t * Math.PI);
    spine.push(pt([lerp(chest[0], rump[0], t), 0, lerp(chest[2], rump[2], t) + bow * p.sag], lerp(p.cr, p.rr, t) - bow * 1.5));
  }
  const neck = [pt([head[0] - 3, head[1], head[2]], 30), pt([lerp(head[0], chest[0], 0.55), p.hy * 0.4, lerp(head[2], chest[2], 0.55)], 28.5), pt(chest, p.cr)];
  G('body', [spine, neck], (spine[0].n + spine[6].n) / 2);

  // Patas: cadena curva y corta, ancha arriba para fundirse con el tronco.
  const feet = {};
  const leg = (id, root, side, foot, front) => {
    const hip = [root[0] + (front ? 4 : -2), side * 10, root[2] - 6];
    const reach = Math.hypot(foot[0] - hip[0], foot[1] - hip[1], foot[2] - hip[2]);
    const mid = [lerp(hip[0], foot[0], 0.5) - (front ? 1 : 2), lerp(hip[1], foot[1], 0.6), lerp(hip[2], foot[2], 0.5) + (reach > 60 ? -4 : 0)];
    const c = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, a = (1 - t) ** 2, b = 2 * t * (1 - t), d = t * t;
      const v = [0, 1, 2].map((k) => a * hip[k] + b * mid[k] + d * foot[k]);
      c.push(pt(v, lerp(front ? 16 : 19, 10.8, Math.min(1, t * 1.6)) * p.leg));
    }
    c.push(pt([foot[0] + 4 * p.leg, foot[1], foot[2]], 10.8 * p.leg));
    feet[id] = c[7];
    G(id, [c], c[5].n, p.leg < 0.7 ? 0 : 3);
  };
  leg('fl', chest, 1, [p.flx, p.fly, p.flz], true);
  leg('fr', chest, -1, [p.frx, p.fry, p.frz], true);
  leg('bl', rump, 1, [p.blx, p.bly, p.blz], false);
  leg('br', rump, -1, [p.brx, p.bry, p.brz], false);

  // Cola
  const tail = [];
  let q = [p.rx - p.rr * 0.62, 0, p.rz + p.rr * 0.3 + p.tz];
  const N = 14, step = (88 * p.tl) / N;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    tail.push(pt(q, lerp(8.5, 4.6, Math.min(1, t * 1.6))));
    const e = (p.tp + p.tc * t) * D, y = (p.ty + p.tyc * t) * D;
    q = [q[0] - Math.cos(e) * Math.cos(y) * step, q[1] + Math.cos(e) * Math.sin(y) * step + (Math.sin(y) * Math.sin(e) * step) * 0.6, q[2] + Math.sin(e) * step];
  }
  if (p.tl > 0.05) G('tail', [tail], tail[9].n);

  // Cabeza y orejas
  // De tres cuartos, la cara se gira un poco hacia quien mira.
  const toView = ((((-90 - heading - p.yaw + 180) % 360) + 360) % 360) - 180;
  const hy = p.hyaw + (Math.abs(toView) < 90 ? Math.sin(2 * toView * D) * 13 * Math.cos(p.roll * D) : 0);
  const hl = (v) => add(head, rot(v, hy, p.hpitch, p.hroll));
  const hd = (v) => dir(rot(v, hy, p.hpitch, p.hroll), p.hx);
  const R = 36;
  const skull = [pt(hl([-2, 0, 3]), R - 1), pt(hl([6, 0, -5]), 31)];
  const ears = [1, -1].map((s) => [
    pt(hl([-3 - p.ear * 3, s * 14, 13]), 22.5),
    pt(hl([-3 - p.ear * 20, s * (25 + p.ear * 12), 66 - p.ear * 14]), 3.4),
  ]);
  const hw = pt(head, R);
  G('head', [skull, ...ears], hw.n + 14);

  // Punto sobre la cara: posición, tangentes y visibilidad
  const face = (yawDeg, pitchDeg, r = 37.5) => {
    const a = yawDeg * D, b = pitchDeg * D;
    const n = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
    const u = [-Math.sin(a), Math.cos(a), 0];
    const v = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)];
    const w = world(hl(add([1, 0, -1], mul(n, r))));
    return { s: proj(w), u: proj(hd(u)), v: proj(hd(v)), vis: near(hd(n)) };
  };
  groups.sort((a, b) => a.key - b.key);
  return { groups, face, feet, spine, tail, ears, headPt: hw, dir, near, proj, world, pt, p, head: hl };
}
