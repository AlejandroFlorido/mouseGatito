// Matemática común a todos los modelos: ejes, cámara y piezas redondas.
// Ejes locales: x = hacia delante, y = izquierda del animal, z = arriba. Suelo en z = 0.
export const PITCH = (25 * Math.PI) / 180;
const CP = Math.cos(PITCH), SP = Math.sin(PITCH);
export const D = Math.PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Mezcla dos poses del mismo modelo. */
export const mix = (a, b, t) => {
  const o = {};
  for (const k in a) o[k] = lerp(a[k], b[k], t);
  return o;
};

export function rot(v, yaw, pitch, roll) {
  let [x, y, z] = v;
  let c = Math.cos(roll * D), s = Math.sin(roll * D);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(pitch * D); s = Math.sin(pitch * D);
  [x, z] = [x * c - z * s, x * s + z * c]; // positivo = nariz arriba
  c = Math.cos(yaw * D); s = Math.sin(yaw * D);
  return [x * c - y * s, x * s + y * c, z];
}
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/** Cámara de una pose con rumbo en grados (180 = izquierda, -90 = hacia ti). La pose aporta z, yaw, pitch, roll, pivot y bend. */
export function view(p, heading) {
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
  return { world, dir, proj, near, pt };
}

/** Punto sobre una superficie esférica (la cara): dirección hacia fuera y sus dos tangentes. */
export function onSphere(yawDeg, pitchDeg) {
  const a = yawDeg * D, b = pitchDeg * D;
  return {
    n: [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)],
    u: [-Math.sin(a), Math.cos(a), 0],
    v: [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)],
  };
}
/** De tres cuartos, la cara se gira un poco hacia quien mira. */
export function cheat(p, heading) {
  const toView = ((((-90 - heading - p.yaw + 180) % 360) + 360) % 360) - 180;
  return Math.abs(toView) < 90 ? Math.sin(2 * toView * D) * 13 * Math.cos(p.roll * D) : 0;
}
