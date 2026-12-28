// Dibujo plano estilo sticker: sombra → borde blanco → relleno → cara → efectos.
import { build } from './rig.js';
const TAU = Math.PI * 2;
const GOLD = '#e0a93a';

// Envolvente de dos círculos; siempre en el mismo sentido para que la unión no se cancele.
function hull(path, a, b, ra, rb) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d <= Math.abs(ra - rb) + 0.01) {
    const c = ra > rb ? a : b, r = Math.max(ra, rb);
    path.moveTo(c.x + r, c.y); path.arc(c.x, c.y, r, 0, TAU); path.closePath();
    return;
  }
  const th = Math.atan2(dy, dx), be = Math.acos((ra - rb) / d);
  path.moveTo(a.x + ra * Math.cos(th + be), a.y + ra * Math.sin(th + be));
  path.arc(a.x, a.y, ra, th + be, th - be + TAU);
  path.arc(b.x, b.y, rb, th - be, th + be);
  path.closePath();
}
const xy = (s) => ({ x: s[0], y: s[1] });
function chainPath(path, chain, grow = 0, from = 0) {
  for (let i = from; i < chain.length - 1; i++) hull(path, xy(chain[i].s), xy(chain[i + 1].s), chain[i].r + grow, chain[i + 1].r + grow);
}

/** Dibuja el gato con la planta de los pies en (0,0) del contexto. 1 unidad = 1 px antes de escalar. */
export function drawCat(ctx, { pose, heading, cat, fx = {}, bones = false, shadow = true }) {
  const m = build(pose, heading);
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';

  if (shadow) {
    const sh = new Path2D();
    for (const g of m.groups) for (const c of g.chains) {
      const flat = c.map((p) => ({ s: m.proj([p.w[0] + p.w[2] * 0.42, p.w[1] + p.w[2] * 0.12, 0]), r: p.r }));
      for (let i = 0; i < flat.length - 1; i++) hull(sh, xy([flat[i].s[0], flat[i].s[1] / 0.5]), xy([flat[i + 1].s[0], flat[i + 1].s[1] / 0.5]), flat[i].r, flat[i + 1].r);
    }
    ctx.save();
    ctx.scale(1, 0.5);
    ctx.filter = `blur(${5 * Math.abs(ctx.getTransform().a)}px)`;
    ctx.fillStyle = 'rgba(0,0,0,.14)';
    ctx.fill(sh);
    ctx.restore();
  }
  const away = m.near(m.dir([1, 0, 0])) < -0.5; // de espaldas, el golpe queda detrás del cuerpo
  if (fx.impact && away) drawImpact(ctx, m, fx.impact);
  if (fx.vibrate) drawVibrate(ctx, m, fx.vibrate);

  const all = new Path2D();
  for (const g of m.groups) for (const c of g.chains) chainPath(all, c);
  ctx.strokeStyle = ctx.fillStyle = cat.outline;
  ctx.lineWidth = 11; ctx.stroke(all); ctx.fill(all);
  ctx.strokeStyle = cat.line; ctx.lineWidth = 2.2; ctx.stroke(all);

  let fill = cat.body;
  if (cat.shade) {
    fill = ctx.createLinearGradient(0, -110, 0, 12);
    fill.addColorStop(0.35, cat.body); fill.addColorStop(1, cat.shade);
  }
  for (const g of m.groups) {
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
  if (bones) drawBones(ctx, m);
  if (fx.impact && !away) drawImpact(ctx, m, fx.impact);
  if (fx.hearts != null) drawHearts(ctx, fx.hearts);
  if (fx.stars) drawStars(ctx, m, fx.stars);
  if (fx.zzz != null) drawZ(ctx, m, fx.zzz);
  if (fx.meow) drawMeow(ctx, m, fx.meow);
  ctx.restore();
  return m;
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
  if (fx.spinner != null) on(m.face(0, 26), () => {
    const c = cat.spinner ?? (luma(cat.body) > 0.6 ? '#4b5563' : '#ffffff');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, k = (((fx.spinner * 8 - i) % 8) + 8) % 8;
      ctx.globalAlpha = 1 - k / 9; ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 1.9, 0, TAU); ctx.fill();
    }
  });
}
/** Aclara (k > 0) u oscurece (k < 0) un color. */
const tint = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (t - c) * a)).join()})`; };
export const luma = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };

// Trazo oscuro con halo blanco: se lee sobre cualquier fondo.
function ink(ctx, w, col = '#111') { ctx.strokeStyle = '#fff'; ctx.lineWidth = w + 4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }

function drawImpact(ctx, m, { l, r, k }) {
  ctx.save(); ctx.globalAlpha = 1 - k * k;
  for (const id of [l && 'fl', r && 'fr'].filter(Boolean)) {
    const f = m.feet[id], fwd = m.proj(m.dir([1, 0, 0])), a0 = Math.atan2(fwd[1], fwd[0]);
    ctx.beginPath();
    for (const da of [-0.55, 0, 0.55]) {
      const a = a0 + da, r0 = 17 + k * 8, r1 = r0 + 11;
      ctx.moveTo(f.s[0] + Math.cos(a) * r0, f.s[1] + Math.sin(a) * r0); ctx.lineTo(f.s[0] + Math.cos(a) * r1, f.s[1] + Math.sin(a) * r1);
    }
    ink(ctx, 3.4);
  }
  ctx.restore();
}
function drawVibrate(ctx, m, k) {
  ctx.save(); ctx.globalAlpha = k * 0.75;
  const j = Math.sin(performance.now() / 28) * 2.5;
  for (const s of [-1, 1]) for (const [d, h] of [[72, 17], [80, 23]]) {
    ctx.beginPath(); ctx.moveTo(s * (d + j), -42 - h); ctx.quadraticCurveTo(s * (d + 7 + j), -42, s * (d + j), -42 + h); ink(ctx, 2.4, '#777');
  }
  ctx.restore();
}
function heart(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s);
  ctx.bezierCurveTo(x - s * 1.7, y - s * 0.2, x - s * 0.8, y - s * 1.3, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.7, y - s * 0.2, x, y + s); ctx.closePath();
}
function drawHearts(ctx, t) {
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const a = t - 0.12 - i * 0.22; if (a < 0 || a > 0.85) continue;
    const k = a / 0.85, x = [-46, 44, 54, -30, 36, -52][i] + Math.sin(a * 6 + i) * 5;
    ctx.globalAlpha = Math.min(1, k * 6) * Math.min(1, (1 - k) * 3);
    heart(ctx, x, -118 - k * 42, [8, 9, 6, 9, 7, 8][i] * Math.min(1, 0.5 + k * 3));
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = GOLD; ctx.fill();
  }
  ctx.restore();
}
function drawStars(ctx, m, { t, k }) {
  ctx.save(); ctx.globalAlpha = k;
  const [x, y] = m.headPt.s;
  for (let i = 0; i < 6; i++) {
    const a = t * 5 + (i / 6) * TAU, r = i % 2 ? 5 : 3.4, X = x + 10 + Math.cos(a) * 36, Y = y - 52 + Math.sin(a) * 11;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) { const b = (j / 10) * TAU - Math.PI / 2, q = j % 2 ? r * 0.45 : r; ctx.lineTo(X + Math.cos(b) * q, Y + Math.sin(b) * q); }
    ctx.closePath(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = GOLD; ctx.fill();
  }
  ctx.restore();
}
function drawZ(ctx, m, t) {
  ctx.save();
  const [x, y] = m.headPt.s;
  for (let i = 0; i < 3; i++) {
    const k = (t / 2.4 + i / 3) % 1, s = 4 + k * 6, X = x + 24 + k * 16 + Math.sin(k * 7) * 3, Y = y - 52 - k * 40;
    ctx.globalAlpha = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3);
    ctx.beginPath(); ctx.moveTo(X - s, Y - s); ctx.lineTo(X + s, Y - s); ctx.lineTo(X - s, Y + s); ctx.lineTo(X + s, Y + s); ink(ctx, 2.6, '#333');
  }
  ctx.restore();
}
const LETTERS = {
  M: [[0, 10, 1, 0, 4, 6, 7.5, 0, 9, 10]], E: [[7, 0, 0.6, 0.6, 0, 10, 7, 9.4], [0.4, 5, 5.6, 4.6]],
  O: 'O', W: [[0, 0, 2.4, 10, 5, 3.6, 7.4, 10, 10, 0]], '!': [[1.6, -0.8, 0.8, 6.4], [0.4, 10, 0.5, 10]],
};
function drawMeow(ctx, m, { k, size }) {
  if (k <= 0) return;
  const [x, y] = m.ears[1][1].s;
  ctx.save();
  ctx.translate(x - 4, y - 4); ctx.scale(size * (0.6 + 0.4 * k), size * (0.6 + 0.4 * k)); ctx.globalAlpha = k;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0a0a0a';
  for (const [cx, cy, r] of [[2, -4, 4], [-5, -14, 6]]) { ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.15, r * 0.9, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(-18, -45, 52, 21, 0, 0, TAU);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.stroke(); ctx.fill(); ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.translate(-56, -55); ctx.lineWidth = 2.3; ctx.scale(1.75, 1.9);
  let px = 0;
  for (const [c, w, tilt] of [['M', 11, -0.04], ['E', 8.6, 0.04], ['O', 10.6, 0], ['W', 11.6, 0.05], ['!', 3, 0.06]]) {
    ctx.save(); ctx.translate(px, 0); ctx.rotate(tilt); ctx.beginPath();
    if (LETTERS[c] === 'O') ctx.ellipse(4.2, 5, 4, 5, 0.1, 0, TAU);
    else for (const l of LETTERS[c]) for (let i = 0; i < l.length; i += 2) i ? ctx.lineTo(l[i], l[i + 1]) : ctx.moveTo(l[i], l[i + 1]);
    ctx.stroke(); ctx.restore(); px += w;
  }
  ctx.restore();
}
function drawBones(ctx, m) {
  const col = { body: '#f2b33d', head: '#6fd6b0', tail: '#8d7bf0', fl: '#57b6e8', bl: '#57b6e8', fr: '#ef5f78', br: '#ef5f78' };
  for (const g of m.groups) {
    ctx.strokeStyle = col[g.name]; ctx.lineWidth = 2.2;
    const st = g.name === 'tail' ? 1 : g.name[1] === 'l' || g.name[1] === 'r' ? 2 : 3;
    for (const c of g.chains) {
      const pts = c.filter((_, i) => i % st === 0 || i === c.length - 1);
      ctx.beginPath(); for (const q of pts) ctx.lineTo(...q.s); ctx.stroke();
      ctx.fillStyle = '#fff'; for (const q of pts) { ctx.beginPath(); ctx.arc(q.s[0], q.s[1], 2, 0, TAU); ctx.fill(); }
    }
  }
}
