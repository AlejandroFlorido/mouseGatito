// Herramientas de animación comunes a todos los modelos.
import { lerp, clamp } from './space.js';
export const ease = (t) => t * t * (3 - 2 * t);
export const sin = (x) => Math.sin(x * Math.PI * 2);
export const cos = (x) => Math.cos(x * Math.PI * 2);

/** Fotogramas clave [[segundo, pose], ...] unidos con una curva cúbica monótona: no se detiene en cada uno ni se pasa de largo. */
export function kf(t, frames) {
  const n = frames.length;
  if (t <= frames[0][0]) return frames[0][1];
  if (t >= frames[n - 1][0]) return frames[n - 1][1];
  let i = 1; while (t > frames[i][0]) i++;
  const [t0, a] = frames[i - 1], [t1, b] = frames[i], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u, o = {};
  const slope = (k, q) => (q < 1 || q >= n ? 0 : (frames[q][1][k] - frames[q - 1][1][k]) / (frames[q][0] - frames[q - 1][0]));
  const tan = (k, q) => { const l = slope(k, q), g = slope(k, q + 1); return l * g <= 0 ? 0 : (2 * l * g) / (l + g); };
  for (const k in a) o[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * tan(k, i - 1) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * tan(k, i);
  return o;
}
export const blink = (t) => { const m = t % 3.7; return m < 0.14 ? Math.abs(m - 0.07) / 0.07 : 1; };

// Pasos: ph = 0..1. Apoyo en el suelo durante medio ciclo, vuelo en la otra mitad.
export const step = (ph, len, lift) => {
  ph = ((ph % 1) + 1) % 1;
  return ph < 0.5 ? [lerp(len, -len, ph * 2), 0] : [lerp(-len, len, ease(ph * 2 - 1)), Math.sin((ph - 0.5) * 2 * Math.PI) * lift];
};

/** Datos que algunas animaciones necesitan según hacia dónde mira el animal. */
export function facing(heading) {
  const toView = ((((-90 - heading + 180) % 360) + 360) % 360) - 180, c = Math.cos((heading * Math.PI) / 180);
  const back = clamp((130 - Math.abs(toView)) / 45, 0, 1); // de espaldas, el giro hacia el usuario se desvanece
  return { toView: clamp(toView, -90, 90) * ease(back), sideways: Math.abs(c), side: clamp(-c * 4, -1, 1) };
}
