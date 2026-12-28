// Esqueleto del perro: el tronco y las patas son los del gato; hocico, orejas dobladas, cola enroscada y mechones son suyos.
import { D, lerp, clamp } from './space.js';
import * as cat from './rig.js';

export const REST = { ...cat.REST, hz: 94 };
export const KEYS = Object.keys(REST);

export function build(p, heading) {
  const m = cat.build(p, heading), { pt, dir, proj, near, head: hl } = m;
  /** Punto desplazado desde otro, en ejes del animal. */
  const off = (q, v, r) => { const d = dir(v), w = [q.w[0] + d[0], q.w[1] + d[1], q.w[2] + d[2]]; return { w, s: proj(w), n: near(w), r }; };
  const o = hl([0, 0, 0]), hd = (v) => { const q = hl(v); return dir([q[0] - o[0], q[1] - o[1], q[2] - o[2]], p.hx); };
  const groups = [];

  for (const g of m.groups) {
    if (g.name === 'tail' || g.name === 'head') continue;
    const c = [...g.chains], core = c.length;
    if (g.name === 'body') {
      const lerpS = (t, y, z) => [lerp(p.cx, p.rx, t), y, lerp(p.cz, p.rz, t) + z];
      for (const s of [1, -1]) {
        for (const t of [0.12, 0.36, 0.6, 0.84]) c.push([pt(lerpS(t, s * 14, -13), 10), pt([lerpS(t, 0, 0)[0] - 6, s * 18, lerpS(t, 0, -33)[2]], 1.6)]); // faldón
        c.push([pt([p.cx + 14, s * 9, p.cz - 2], 13), pt([p.cx + 18, s * 9, p.cz - 27], 1.8)]); // pechera
        c.push([pt([p.rx - 14, s * 11, p.rz + 2], 13), pt([p.rx - 29, s * 14, p.rz - 19], 1.8)]); // muslo
      }
      c.push([pt([p.cx + 17, 0, p.cz], 13), pt([p.cx + 24, 0, p.cz - 31], 1.8)]);
    } else {
      const L = g.chains[0], sd = g.name[1] === 'l' ? 1 : -1, k = p.leg; // flecos
      c.push([{ ...L[4], r: 10 * k }, off(L[5], [-13 * k, sd * 4, -5 * k], 1.6)], [{ ...L[5], r: 10 * k }, off(L[6], [-13 * k, sd * 2, -5 * k], 1.6)], [{ ...L[5], r: 9 * k }, off(L[6], [2, sd * 13 * k, -5 * k], 1.6)]);
    }
    groups.push({ ...g, chains: c, core });
  }

  // Cola: sube y se enrosca sobre el lomo, con pelo largo.
  const tail = [], N = 14, step = (78 * p.tl) / N;
  let q = [p.rx - p.rr * 0.55, 0, p.rz + p.rr * 0.45 + p.tz * 0.6];
  for (let i = 0; i <= N; i++) {
    const t = i / N, e = (62 + (p.tp - 38) * 0.45 + (150 + (p.tc - 78) * 0.5) * t * t) * D, y = (p.ty + p.tyc * t) * D;
    tail.push(pt(q, lerp(7.5, 10.5, Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62)) * (t > 0.8 ? 1 - (t - 0.8) * 1.6 : 1)));
    q = [q[0] - Math.cos(e) * Math.cos(y) * step, q[1] + (Math.cos(e) * 0.5 + Math.sin(e)) * Math.sin(y) * step, q[2] + Math.sin(e) * step];
  }
  if (p.tl > 0.05) groups.push({ name: 'tail', core: 1, key: tail[8].n, chains: [tail, ...[6, 9, 12].map((i) => [{ ...tail[i], r: 8.5 }, off(tail[i], [-13, 0, -9], 1.6)]), [{ ...tail[14], r: 6 }, off(tail[14], [7, 0, -11], 1.6)]] });

  // Cabeza: cráneo, hocico corto, barba, mejillas y flequillo, todo en una sola silueta.
  const base = m.groups.find((g) => g.name === 'head').key, jaw = 6 * p.mouth, H = (v, r) => pt(hl(v), r);
  const chains = [[H([-3, 0, 3], 33), H([5, 0, -4], 30)], [H([16, 0, -9], 21), H([34, 0, -10], 13.5)], [H([20, 0, -17], 14), H([31, 0, -20 - jaw], 9)]];
  for (const s of [1, -1]) chains.push(
    [H([2, s * 22, -6], 13), H([-2, s * 37, -31], 2)], [H([8, s * 17, -14], 13), H([8, s * 28, -40], 2)],
    [H([20, s * 9, -18], 11), H([22, s * 15, -41 - jaw], 1.8)], [H([30, s * 5, -18 - jaw], 8), H([33, s * 6, -36 - jaw], 1.6)],
    [H([4, s * 6, 27], 9), H([9, s * 12, 42], 1.8)],
  );
  chains.push([H([2, 0, 27], 10), H([12, 2, 46], 1.8)]);
  groups.push({ name: 'head', core: 3, key: base, chains });

  // Orejas: suben abiertas y la punta cae hacia fuera; p.ear las echa atrás.
  const ears = [1, -1].map((s) => {
    const b = p.ear, up = s > 0 ? 0 : 5; // una un poco más levantada que la otra
    return [H([-4 - b * 4, s * 19, 20], 12.5), H([-5 - b * 18, s * 31, 45 + up - b * 17], 9.5), H([0 - b * 22, s * 41, 47 + up - b * 24], 6.5), H([5 - b * 22, s * 48, 33 + up - b * 18], 2.4)];
  });
  ears.forEach((e, i) => {
    const s = i ? -1 : 1, over = near(hd([-0.15, s, 0.35]));
    groups.push({ name: i ? 'er' : 'el', core: 1, over, key: base + (over > 0 ? 0.5 : -0.5), chains: [e, [{ ...e[1], r: 8 }, H([-3, s * 42, 17], 1.8)], [{ ...e[0], r: 10 }, H([0, s * 36, 2], 1.8)]] });
  });

  /** Marco sobre el hocico para la nariz y la boca. */
  const snout = (x, z) => ({ s: H([x, 0, z], 1).s, u: proj(hd([0, 1, 0])), v: proj(hd([0, 0, 1])), vis: near(hd([1, 0, 0])) });
  groups.sort((a, b) => a.key - b.key);
  return { ...m, groups, tail, ears, snout, hd, top: ears[1][1], collar: clamp(1 - Math.abs(p.pitch) / 90, 0, 1) };
}
