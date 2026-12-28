// Cómo se pinta cada pieza del perro: lomo gris plateado, cara, pecho y patas crema, y pelo largo a mechones.
import { TAU, chainPath, tint, drawSpinner } from './paint.js';

export function paintDog(ctx, m, g, { cat: k, pose, fx }) {
  const tan = k.tan ?? '#e2cba8', C = { gray: k.body, grayD: k.shade ?? tint(k.body, -0.2), grayL: k.light ?? tint(k.body, 0.35), tan, tanD: k.tanShade ?? tint(tan, -0.18), tanL: tint(tan, 0.5), line: k.line };
  const p = new Path2D(); for (const c of g.chains) chainPath(p, c);
  const leg = /^[fb][lr]$/.test(g.name), ear = g.name[0] === 'e';

  // Línea interior suave: separa las piezas sin endurecer el pelo.
  const edge = g.name === 'head' ? 0.6 : ear ? Math.min(1, Math.max(0, g.over * 4)) * 0.55 : g.name === 'tail' ? 0.45 : 0;
  if (edge) { ctx.save(); ctx.globalAlpha = edge; ctx.strokeStyle = C.line; ctx.lineWidth = 2.2; if (ear) { const e = new Path2D(); chainPath(e, g.chains[0], 0, 1); chainPath(e, g.chains[1]); ctx.stroke(e); } else ctx.stroke(p); ctx.restore(); }
  if (leg && g.line) { const ln = new Path2D(); chainPath(ln, g.chains[0], 1.1, 4); for (const c of g.chains.slice(1)) chainPath(ln, c, 1.1); ctx.save(); ctx.globalAlpha = 0.6; ctx.fillStyle = C.line; ctx.fill(ln); ctx.restore(); }

  ctx.fillStyle = leg ? legFill(ctx, g, C) : g.name === 'body' ? bodyFill(ctx, m, C) : g.name === 'head' ? headFill(ctx, m, C) : ear ? earFill(ctx, g, C, k) : lin(ctx, g.chains[0][0].s, g.chains[0][14].s, [[0, C.gray], [0.4, C.gray], [1, C.grayL]]);
  ctx.fill(p);
  ctx.save(); ctx.clip(p);
  if (g.name === 'body') { shadeBody(ctx, m, C); coat(ctx, m, C); if (m.collar > 0.5) collar(ctx, m, k); }
  if (leg || g.name === 'tail' || ear) strands(ctx, g, leg ? [C.tanD, C.tanL] : ear ? [tint(k.ear ?? '#a08c78', -0.3), C.tanL] : [C.grayD, C.grayL]);
  if (g.name === 'head') { headFur(ctx, m, C); drawFace(ctx, m, k, C, pose, fx); }
  ctx.restore();
}

const rgb = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number));
const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()})`; };
const lin = (ctx, a, b, stops) => { const f = ctx.createLinearGradient(...a, ...b); for (const [t, c] of stops) f.addColorStop(t, c); return f; };
/** Del pecho crema al lomo gris. El degradado sigue a la columna, así que nada cambia de golpe al girar. */
function bodyFill(ctx, m, C) {
  const a = m.spine[0].s, b = m.spine[6].s, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], L = Math.max(d, 22);
  const v = Math.min(1, Math.max(0, (m.near(m.dir([1, 0, 0])) + 0.85) / 0.6)), front = blend(C.gray, C.tan, v * v * (3 - 2 * v)); // de espaldas solo se ve la nuca, que es gris
  return lin(ctx, [a[0] - u[0] * L * 0.32, a[1] - u[1] * L * 0.32], [a[0] + u[0] * L * 0.34, a[1] + u[1] * L * 0.34], [[0, front], [0.3, front], [1, C.gray]]);
}
function legFill(ctx, g, C) {
  const c = g.chains[0], front = g.name[0] === 'f';
  return lin(ctx, c[0].s, [c[7].s[0], c[7].s[1] + 6], front ? [[0, C.tan + '00'], [0.3, C.tan], [0.75, C.tan], [1, C.tanD]] : [[0, C.gray], [0.38, C.gray], [0.62, C.tan], [1, C.tanD]]);
}
/** Cara crema y nuca gris: el centro claro sigue a la cara, y de espaldas se apaga poco a poco. */
function headFill(ctx, m, C) {
  const f = m.snout(20, -9), v = Math.min(1, Math.max(0, (f.vis + 0.45) / 0.75)), q = v * v * (3 - 2 * v), face = blend(C.gray, C.tan, q);
  const g = ctx.createRadialGradient(f.s[0], f.s[1], 6, f.s[0], f.s[1], 60);
  g.addColorStop(0, blend(C.gray, tint(C.tan, 0.3), q)); g.addColorStop(0.5, face); g.addColorStop(0.78, blend(C.gray, C.tan, q * 0.45)); g.addColorStop(1, C.gray); return g;
}
// La base de la oreja es transparente: así nace del pelo de la cabeza, sin costura.
const earFill = (ctx, g, C, k) => { const e = k.ear ?? '#8f7c6b', a = g.chains[0][0].s, b = g.chains[0][3].s, solid = Math.min(1, Math.max(0, 1.6 - Math.hypot(b[0] - a[0], b[1] - a[1]) / 22)); return lin(ctx, a, b, [[0, e + Math.round(solid * 255).toString(16).padStart(2, '0')], [0.3, e], [0.65, e], [1, C.tanD]]); };
function shadeBody(ctx, m, C) {
  for (const i of [2, 5]) { // luz sobre el lomo
    const q = m.spine[i], x = q.s[0] - 3, y = q.s[1] - q.r * 0.6, f = ctx.createRadialGradient(x, y, 0, x, y, q.r);
    f.addColorStop(0, C.grayL); f.addColorStop(1, C.grayL + '00'); ctx.globalAlpha = 0.6; ctx.fillStyle = f; ctx.fillRect(x - q.r, y - q.r, q.r * 2, q.r * 2);
  }
  ctx.globalAlpha = 1;
}
const stroke = (ctx, col, w, a, b, c) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...b, ...c); ctx.stroke(); };
/** Pelo del lomo: cae desde la raya central hacia los lados y hacia atrás. */
function coat(ctx, m, C) {
  const at = (i, a) => { const c = m.spine[i], n = m.dir([0, Math.sin(a), Math.cos(a)]); return { s: m.proj([0, 1, 2].map((q) => c.w[q] + n[q] * c.r * 0.98)), vis: m.near(n) }; };
  for (let i = 1; i < 6; i++) for (const s of [1, -1]) [0.2, 0.75, 1.3, 1.85].forEach((a, j) => {
    const p = at(i, s * a), q = at(i, s * (a + 0.32)), r = at(i + 1, s * (a + 0.62)), vis = Math.min(p.vis, r.vis);
    if (vis < 0.03) return;
    const e = [q.s[0] + (r.s[0] - q.s[0]) * 0.45, q.s[1] + (r.s[1] - q.s[1]) * 0.45];
    ctx.globalAlpha = Math.min(1, vis * 3) * 0.75; stroke(ctx, (i + j) % 2 ? C.grayD : C.grayL, 2, p.s, q.s, e);
  });
  ctx.globalAlpha = 1;
}
/** Unas pocas hebras a lo largo de cada mechón. */
function strands(ctx, g, [dark, light]) {
  ctx.globalAlpha = 0.6;
  g.chains.slice(1).forEach((c, i) => {
    const a = c[0].s, b = c[c.length - 1].s, n = [-(b[1] - a[1]) * 0.14, (b[0] - a[0]) * 0.14];
    stroke(ctx, i % 2 ? light : dark, 1.7, a, [(a[0] + b[0]) / 2 + n[0], (a[1] + b[1]) / 2 + n[1]], [a[0] + (b[0] - a[0]) * 0.85, a[1] + (b[1] - a[1]) * 0.85]);
  });
  ctx.globalAlpha = 1;
}
/** Pañuelo a rayas alrededor del cuello. */
function collar(ctx, m, k) {
  const [a, b] = [m.head([0, 0, 0]), [m.p.cx, 0, m.p.cz]], ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...ax) || 1, z = ax.map((v) => v / L);
  const fwd = [-z[2], 0, z[0]].map((v) => -v), F = Math.hypot(...fwd) || 1, f = fwd.map((v) => v / F), c = [0, 1, 2].map((i) => a[i] + ax[i] * 0.8), pts = [];
  for (let i = -12; i <= 12; i++) {
    const t = (i / 12) * Math.PI, n = [f[0] * Math.cos(t), Math.sin(t), f[2] * Math.cos(t)], r = 29.5, q = (w) => m.pt([0, 1, 2].map((j) => c[j] + n[j] * r + z[j] * w), 1).s;
    pts.push({ s: q(0), u: q(-3.8), d: q(3.8), vis: m.near(m.dir(n)) });
  }
  const run = (w, col) => { let on = false; ctx.beginPath(); for (const q of pts) { if (q.vis > -0.05) { on ? ctx.lineTo(...q.s) : ctx.moveTo(...q.s); on = true; } else on = false; } ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  run(10.5, tint(k.collar ?? '#6d2436', -0.45)); run(8.6, k.collar ?? '#6d2436');
  ctx.lineCap = 'butt'; ctx.strokeStyle = k.collarStripe ?? '#f4eff0'; ctx.lineWidth = 2.6;
  for (const q of pts) if (q.vis > 0.05) { ctx.beginPath(); ctx.moveTo(...q.u); ctx.lineTo(...q.d); ctx.stroke(); }
  ctx.lineCap = 'round';
}
/** Pelo de la cabeza: raya al medio, cejas y bigotes largos hacia abajo. */
function headFur(ctx, m, C) {
  const line = (pts, col, w = 1.8) => {
    const f = pts.map(([y, p]) => m.face(y, p, 33)); const vis = Math.min(...f.map((q) => q.vis)); if (vis < 0.03) return;
    ctx.globalAlpha = Math.min(1, vis * 3) * 0.7; stroke(ctx, col, w, f[0].s, f[1].s, f[2].s);
  };
  for (const s of [1, -1]) {
    line([[s * 5, 72], [s * 22, 52], [s * 40, 34]], C.gray); line([[s * 20, 78], [s * 52, 56], [s * 66, 26]], C.tanL); line([[s * 4, 58], [s * 12, 44], [s * 24, 32]], C.tanL);
    line([[s * 56, 14], [s * 62, -8], [s * 60, -32]], C.tanD); line([[s * 44, -8], [s * 50, -26], [s * 48, -46]], C.tanL); line([[s * 74, 20], [s * 80, -4], [s * 78, -26]], C.tanL);
    line([[s * 100, 40], [s * 112, 14], [s * 112, -14]], C.grayL); line([[s * 132, 46], [s * 140, 16], [s * 138, -14]], C.grayD); line([[s * 160, 40], [s * 165, 12], [s * 164, -18]], C.grayL);
  }
  ctx.globalAlpha = 1;
}
function drawFace(ctx, m, k, C, pose, fx) {
  const on = (f, fn, min = 0.04) => { if (f.vis < min) return; ctx.save(); ctx.transform(f.u[0], f.u[1], -f.v[0], -f.v[1], f.s[0], f.s[1]); fn(); ctx.restore(); };
  ctx.lineCap = 'round';
  // Hocico: algo más claro, para que se note que sale de la cara.
  on(m.snout(34, -8), () => { const f = ctx.createRadialGradient(0, 0, 3, 0, 2, 21); f.addColorStop(0, tint(C.tan, 0.45)); f.addColorStop(1, C.tan + '00'); ctx.fillStyle = f; ctx.fillRect(-22, -20, 44, 44); });
  for (const s of [1, -1]) on(m.face(s * 27, 13, 33), () => {
    ctx.strokeStyle = k.eyeFill; ctx.lineWidth = 3; ctx.beginPath();
    if (pose.happy > 0.5) { ctx.arc(0, 3, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); return; }
    if (pose.eye < 0.25) { ctx.arc(0, -3, 6, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); return; }
    ctx.ellipse(0, 0, 5.8, 6.4 * pose.eye, 0, 0, TAU); ctx.fillStyle = k.eyeFill; ctx.fill(); // ojos lisos, sin brillo
  });
  const dark = tint(k.nose ?? '#1b1a1c', 0), a = Math.min(1, pose.mouth / 0.25);
  // De perfil la boca se abre hacia la mejilla, para que la lengua también se vea al correr de lado.
  const mouth = m.snout(41, -15), back = m.proj(m.hd([-1, 0, 0])), w = Math.max(0, 0.8 - mouth.vis), sg = mouth.u[0] * back[0] < 0 ? -1 : 1;
  mouth.s = mouth.s.map((v, i) => v + back[i] * 7 * w); mouth.u = mouth.u.map((v, i) => v + back[i] * sg * 0.75 * w);
  on(mouth, () => {
    ctx.strokeStyle = dark; ctx.lineWidth = 1.9; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, -1); // surco y sonrisa
    ctx.moveTo(-9, -2); ctx.quadraticCurveTo(-5, 3, 0, -1); ctx.quadraticCurveTo(5, 3, 9, -2); ctx.stroke();
    if (pose.mouth <= 0.05) return;
    const h = 13 * pose.mouth;
    ctx.fillStyle = '#4a1f28'; ctx.beginPath(); ctx.moveTo(-8, -1); ctx.quadraticCurveTo(-5, 3, 0, -1); ctx.quadraticCurveTo(5, 3, 8, -1); ctx.quadraticCurveTo(8, h, 0, h + 1); ctx.quadraticCurveTo(-8, h, -8, -1); ctx.fill();
    ctx.globalAlpha = a; ctx.fillStyle = k.tongue ?? '#e58a9b'; ctx.beginPath(); ctx.moveTo(-5, h * 0.35); ctx.quadraticCurveTo(0, h * 0.1, 5, h * 0.35); ctx.quadraticCurveTo(6, h + 5, 0, h + 5.5); ctx.quadraticCurveTo(-6, h + 5, -5, h * 0.35); ctx.fill();
    ctx.strokeStyle = tint(k.tongue ?? '#e58a9b', -0.22); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, h * 0.45); ctx.lineTo(0, h + 1); ctx.stroke();
  }, -0.2);
  const n = m.snout(43, -5);
  if (n.vis > -0.3) { ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(...n.s, 3.8 + 2 * Math.max(0, n.vis), 4.3, 0, 0, TAU); ctx.fill(); }
  if (fx.spinner != null) on(m.face(0, 48), () => drawSpinner(ctx, k, fx.spinner));
}
