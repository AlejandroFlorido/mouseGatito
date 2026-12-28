// Cómo se pinta cada pieza del gato: pelaje, rayas y cara.
import { TAU, chainPath, tint, drawSpinner } from './paint.js';

export function paintCat(ctx, m, g, { cat, fill, pose, fx }) {
  if (g.name !== 'tail') {
    const ln = new Path2D();
    if (g.name === 'body') { /* el tronco se funde con el resto, sin contorno interior */ }
    else if (g.line) for (const c of g.chains) chainPath(ln, c, 1.1, g.line > 1 ? g.line : 0);
    ctx.fillStyle = cat.line; ctx.fill(ln);
  }
  const p = new Path2D();
  for (const c of g.chains) chainPath(p, c);
  ctx.fillStyle = fill; ctx.fill(p);
  if (cat.light && g.name !== 'tail') sheen(ctx, m, g, p, cat);
  if (cat.stripes) stripes(ctx, m, g, cat);
  if (g.name === 'head') { ctx.save(); ctx.clip(p); drawFace(ctx, m, cat, pose, fx); ctx.restore(); }
}

/** Luz suave desde arriba a la izquierda: da volumen sin perder el aspecto de sticker. */
function sheen(ctx, m, g, path, cat) {
  const spot = (x, y, r, a) => {
    const k = ctx.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, cat.light); k.addColorStop(0.45, cat.light + '88'); k.addColorStop(1, cat.light + '00');
    ctx.globalAlpha = a; ctx.fillStyle = k; ctx.fill(path);
  };
  ctx.save();
  // Tronco, cuello y patas comparten las mismas luces: donde se solapan no queda costura.
  spot(m.headPt.s[0] - 7, m.headPt.s[1] - 17, 40, 1);
  if (g.name !== 'head') for (const i of [2, 5]) { const q = m.spine[i]; spot(q.s[0] - 4, q.s[1] - q.r * 0.55, q.r * 1.15, 0.5); }
  ctx.restore();
}
function stripes(ctx, m, g, cat) {
  ctx.save();
  ctx.strokeStyle = cat.stripes; ctx.lineWidth = 4;
  const line = (pts) => {
    let on = false; ctx.beginPath();
    for (const q of pts) { if (q.vis > 0.12) { on ? ctx.lineTo(...q.s) : ctx.moveTo(...q.s); on = true; } else on = false; }
    ctx.stroke();
  };
  if (g.name === 'body') {
    const { cx, cz, rx, rz } = m.p, L = Math.hypot(cx - rx, cz - rz) || 1;
    const up = [-(cz - rz) / L, 0, (cx - rx) / L];
    for (let i = 2; i < m.spine.length; i++) {
      const c = m.spine[i], pts = [];
      for (let a = -78; a <= 78; a += 12) {
        const s = Math.sin(a * TAU / 360), k = Math.cos(a * TAU / 360);
        const n = m.dir([up[0] * k, s, up[2] * k], cx + ((rx - cx) * i) / 6);
        pts.push({ s: m.proj([c.w[0] + n[0] * c.r * 0.97, c.w[1] + n[1] * c.r * 0.97, c.w[2] + n[2] * c.r * 0.97]), vis: m.near(n) });
      }
      line(pts);
    }
  } else if (g.name === 'head') {
    for (const y of [-15, 0, 15]) {
      const pts = [];
      for (let p = 34; p <= (y ? 66 : 80); p += 8) { const f = m.face(y / Math.cos((p * TAU) / 420), p, 35); pts.push({ s: f.s, vis: f.vis }); }
      line(pts);
    }
  } else if (g.name === 'tail') {
    for (const i of [4, 7, 10, 13]) {
      const a = m.tail[i - 1].s, b = m.tail[i].s, r = m.tail[i].r * 0.85, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = (-(b[1] - a[1]) / d) * r, ny = ((b[0] - a[0]) / d) * r;
      ctx.beginPath(); ctx.moveTo(b[0] - nx, b[1] - ny); ctx.lineTo(b[0] + nx, b[1] + ny); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFace(ctx, m, cat, pose, fx) {
  if (cat.innerEar) for (const [i, e] of m.ears.entries()) {
    const f = m.head([1, 0, 0]), b = m.head([0, 0, 0]);
    const vis = m.near(m.dir([f[0] - b[0], f[1] - b[1], f[2] - b[2]]));
    if (vis < 0.25) continue;
    const s = i ? -1 : 1;
    const tip = e[1].s, l = m.pt(m.head([12, s * 9, 34]), 1).s, r = m.pt(m.head([10, s * 27, 30]), 1).s;
    const c = [(tip[0] + l[0] + r[0]) / 3, (tip[1] + l[1] + r[1]) / 3], k = 0.72;
    ctx.beginPath();
    for (const q of [tip, l, r]) ctx.lineTo(c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k);
    ctx.closePath(); ctx.fillStyle = cat.innerEar; ctx.fill();
    ctx.strokeStyle = cat.innerEar; ctx.lineWidth = 2; ctx.stroke();
  }
  const on = (f, fn) => { if (f.vis < 0.04) return; ctx.save(); ctx.transform(f.u[0], f.u[1], -f.v[0], -f.v[1], f.s[0], f.s[1]); fn(); ctx.restore(); };
  ctx.lineCap = 'round';
  for (const s of [1, -1]) on(m.face(s * 23, -1, 36), () => {
    ctx.strokeStyle = cat.eyeRing; ctx.lineWidth = 3.2;
    ctx.beginPath();
    if (pose.happy > 0.5) { ctx.arc(0, 4, 8, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else if (pose.eye < 0.25) { ctx.arc(0, -4, 8, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
    else {
      const e = pose.eye, iris = ctx.createRadialGradient(0, 4, 1, 0, 0, 11);
      iris.addColorStop(0, tint(cat.eyeRing, 0.45)); iris.addColorStop(0.6, cat.eyeRing); iris.addColorStop(1, tint(cat.eyeRing, -0.35));
      ctx.ellipse(0, 0, 8.8, 9.8 * e, 0, 0, TAU);
      ctx.fillStyle = iris; ctx.fill(); ctx.strokeStyle = tint(cat.eyeRing, -0.45); ctx.lineWidth = 1; ctx.stroke(); ctx.clip();
      const gx = Math.max(-1.8, Math.min(1.8, pose.hyaw / 18)); // la pupila acompaña a la mirada
      ctx.beginPath(); ctx.ellipse(gx, 0, 5.4, 7 * e, 0, 0, TAU); ctx.fillStyle = cat.eyeFill; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx - 2.2, -3.2 * e, 2.1 * Math.min(1, e + 0.2), 0, TAU); ctx.fill();
    }
  });
  if (cat.nose) on(m.face(0, -14, 38), () => {
    ctx.fillStyle = cat.nose; ctx.beginPath(); ctx.moveTo(-3.6, -2); ctx.lineTo(3.6, -2); ctx.lineTo(0, 2.6); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.strokeStyle = cat.nose; ctx.stroke();
  });
  if (pose.mouth <= 0.1) on(m.face(0, -20, 38), () => {
    ctx.strokeStyle = cat.mouth ?? cat.line; ctx.lineWidth = 1.7; ctx.beginPath();
    ctx.arc(-3, 0, 3, 0.1 * Math.PI, 0.95 * Math.PI); ctx.moveTo(5.8, 1); ctx.arc(3, 0, 3, 0.05 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  });
  if (pose.mouth > 0.1) on(m.face(0, -21, 37), () => {
    const k = pose.mouth;
    ctx.fillStyle = '#d6455d'; ctx.beginPath(); ctx.moveTo(-9, -5); ctx.quadraticCurveTo(0, -1, 9, -5); ctx.quadraticCurveTo(9, 12 * k, 0, 13 * k); ctx.quadraticCurveTo(-9, 12 * k, -9, -5); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const x of [-5, 5]) { ctx.beginPath(); ctx.moveTo(x - 2, -4); ctx.lineTo(x + 2, -4); ctx.lineTo(x, 2); ctx.fill(); }
  });
  if (fx.spinner != null) on(m.face(0, 26), () => drawSpinner(ctx, cat, fx.spinner));
}
