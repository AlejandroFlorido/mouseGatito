// Dibujo plano estilo sticker, igual para todos los modelos: sombra → borde blanco → piezas → efectos.
// Cada modelo aporta su esqueleto (build) y cómo se pinta cada pieza (paint).
import { modelOf } from './models.js';
import { TAU, xy, hull, chainPath } from './paint.js';
const GOLD = '#e0a93a';

/** Dibuja la mascota con la planta de los pies en (0,0) del contexto. 1 unidad = 1 px antes de escalar. */
export function drawPet(ctx, { pose, heading, cat, fx = {}, bones = false, shadow = true }) {
  const model = modelOf(cat), m = model.build(pose, heading);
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
  for (const g of m.groups) model.paint(ctx, m, g, { cat, fill, pose, fx });
  if (bones) drawBones(ctx, m);
  if (fx.impact && !away) drawImpact(ctx, m, fx.impact);
  if (fx.hearts != null) drawHearts(ctx, fx.hearts);
  if (fx.stars) drawStars(ctx, m, fx.stars);
  if (fx.zzz != null) drawZ(ctx, m, fx.zzz);
  if (fx.meow) drawShout(ctx, m, model.shout, fx.meow);
  ctx.restore();
  return m;
}

// Trazo oscuro con halo blanco: se lee sobre cualquier fondo.
function ink(ctx, w, col = '#111') { ctx.strokeStyle = '#fff'; ctx.lineWidth = w + 4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }

function drawImpact(ctx, m, { l, r, k }) {
  ctx.save(); ctx.globalAlpha = 1 - k * k;
  for (const id of [l && 'l', r && 'r'].filter(Boolean)) {
    const f = m.hit[id], fwd = m.proj(m.dir([1, 0, 0])), a0 = Math.atan2(fwd[1], fwd[0]);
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
  G: [[8, 1.8, 5, 0, 1.8, 1.4, 0, 5, 1.8, 8.6, 5, 10, 8, 8.6, 8, 5.4, 5, 5.4]],
  M: [[0, 10, 1, 0, 4, 6, 7.5, 0, 9, 10]], E: [[7, 0, 0.6, 0.6, 0, 10, 7, 9.4], [0.4, 5, 5.6, 4.6]],
  C: [[8, 1.8, 5, 0, 1.8, 1.4, 0, 5, 1.8, 8.6, 5, 10, 8, 8.4]], U: [[0, 0, 0.2, 6.6, 1.8, 9.4, 4, 10, 6.2, 9.4, 7.8, 6.6, 8, 0]], A: [[0, 10, 4.2, 0, 8.4, 10], [1.8, 6.6, 6.6, 6.6]],
  O: 'O', W: [[0, 0, 2.4, 10, 5, 3.6, 7.4, 10, 10, 0]], '!': [[1.6, -0.8, 0.8, 6.4], [0.4, 10, 0.5, 10]],
};
function drawShout(ctx, m, word, { k, size }) {
  if (k <= 0) return;
  const [x, y] = m.top.s;
  ctx.save();
  ctx.translate(x - 4, y - 4); ctx.scale(size * (0.6 + 0.4 * k), size * (0.6 + 0.4 * k)); ctx.globalAlpha = k;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0a0a0a';
  for (const [cx, cy, r] of [[2, -4, 4], [-5, -14, 6]]) { ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.15, r * 0.9, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(-18, -45, 52, 21, 0, 0, TAU);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.stroke(); ctx.fill(); ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.translate(-56, -55); ctx.lineWidth = 2.3; ctx.scale(1.75, 1.9);
  let px = 0;
  for (const [c, w, tilt] of word) {
    ctx.save(); ctx.translate(px, 0); ctx.rotate(tilt); ctx.beginPath();
    if (LETTERS[c] === 'O') ctx.ellipse(4.2, 5, 4, 5, 0.1, 0, TAU);
    else for (const l of LETTERS[c]) for (let i = 0; i < l.length; i += 2) i ? ctx.lineTo(l[i], l[i + 1]) : ctx.moveTo(l[i], l[i + 1]);
    ctx.stroke(); ctx.restore(); px += w;
  }
  ctx.restore();
}
function drawBones(ctx, m) {
  const col = { body: '#f2b33d', head: '#6fd6b0', tail: '#8d7bf0', fl: '#57b6e8', bl: '#57b6e8', fr: '#ef5f78', br: '#ef5f78', beak: '#f2b33d', el: '#6fd6b0', er: '#6fd6b0', wl: '#57b6e8', sl: '#57b6e8', sr: '#ef5f78', wr: '#ef5f78' };
  for (const g of m.groups) {
    ctx.strokeStyle = col[g.name]; ctx.lineWidth = 2.2;
    const st = g.every ?? (g.name === 'tail' ? 1 : g.name[1] === 'l' || g.name[1] === 'r' ? 2 : 3);
    for (const c of g.chains.slice(0, g.core)) { // sin los mechones de pelo
      const pts = c.filter((_, i) => i % st === 0 || i === c.length - 1);
      ctx.beginPath(); for (const q of pts) ctx.lineTo(...q.s); ctx.stroke();
      ctx.fillStyle = '#fff'; for (const q of pts) { ctx.beginPath(); ctx.arc(q.s[0], q.s[1], 2, 0, TAU); ctx.fill(); }
    }
  }
}
