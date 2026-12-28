// Cómo se pinta cada pieza del pato: plumas blancas, pico y patas naranjas.
import { TAU, chainPath, tint, drawSpinner } from './paint.js';
const ORANGE = '#f79a1f';

export function paintDuck(ctx, m, g, { cat: skin, fill, pose, fx }) {
  const p = new Path2D();
  for (const c of g.chains) chainPath(p, c);
  const beak = skin.beak ?? ORANGE, feet = skin.feet ?? beak;
  const horn = { beak, jaw: tint(beak, -0.18), fl: feet, fr: feet, sl: feet, sr: feet }[g.name];
  if (horn) {
    ctx.strokeStyle = tint(beak, -0.42); ctx.lineWidth = 2.4; ctx.stroke(p);
    ctx.fillStyle = horn; ctx.fill(p);
    if (g.joint) { const j = new Path2D(); chainPath(j, g.joint, -0.6); ctx.fill(j); } // une la caña con el pie, sin línea en el tobillo
    if (g.name === 'beak') { ctx.save(); ctx.clip(p); drawBeak(ctx, m, skin); ctx.restore(); }
    return;
  }
  // El contorno interior aparece poco a poco: al girar, la alita pasa de detrás a delante sin salto.
  const edge = g.name === 'head' ? 0.55 : g.over != null ? Math.min(1, Math.max(0, g.over / 14)) : 0;
  if (edge) { ctx.save(); ctx.globalAlpha = edge; ctx.strokeStyle = skin.line; ctx.lineWidth = 2.2; ctx.stroke(p); ctx.restore(); }
  ctx.fillStyle = fill; ctx.fill(p);
  volume(ctx, m, g, p, skin);
  if (g.name === 'head') { ctx.save(); ctx.clip(p); drawFace(ctx, m, skin, pose, fx); ctx.restore(); }
}

/** Sombra suave hacia abajo a la derecha: redondea sin ensuciar el blanco. */
function volume(ctx, m, g, path, skin) {
  if (!skin.shade) return;
  const ball = (q, r, a) => {
    const [x, y] = q.s, k = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.55, x - r * 0.15, y - r * 0.2, r * 1.3);
    k.addColorStop(0, skin.shade + '00'); k.addColorStop(1, skin.shade);
    ctx.globalAlpha = a; ctx.fillStyle = k; ctx.fill(path);
  };
  ctx.save();
  if (g.name === 'head') ball(m.headPt, 28, 0.6);
  else if (g.name === 'body') ball(m.spine[2], 46, 0.75);
  ctx.restore();
}

const on = (ctx, f, fn) => { if (f.vis < 0.04) return; ctx.save(); ctx.transform(f.u[0], f.u[1], -f.v[0], -f.v[1], f.s[0], f.s[1]); fn(); ctx.restore(); };
function drawBeak(ctx, m, skin) {
  const col = skin.beak ?? ORANGE;
  ctx.strokeStyle = tint(col, 0.5); ctx.lineWidth = 3; ctx.globalAlpha = 0.8; // brillo del lomo
  const a = m.pt(m.head([28, 2, 0]), 1).s, b = m.pt(m.head([37, 2, -3.5]), 1).s;
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = tint(col, -0.5);
  for (const s of [1, -1]) {
    if (m.near(m.dir([0, s, 0.9])) < 0.1) continue;
    const [x, y] = m.pt(m.head([33, s * 5.5, -3.5]), 1).s; ctx.beginPath(); ctx.ellipse(x, y, 1.5, 1.1, 0, 0, TAU); ctx.fill();
  }
}
function drawFace(ctx, m, skin, pose, fx) {
  ctx.lineCap = 'round';
  if (skin.cheek) for (const s of [1, -1]) on(ctx, m.face(s * 60, -8), () => {
    const k = ctx.createRadialGradient(0, 0, 0, 0, 0, 8.5); k.addColorStop(0, skin.cheek); k.addColorStop(1, skin.cheek + '00');
    ctx.fillStyle = k; ctx.fillRect(-9, -9, 18, 18);
  });
  for (const s of [1, -1]) on(ctx, m.face(s * 54, 27), () => {
    ctx.strokeStyle = skin.eyeFill; ctx.lineWidth = 3; ctx.beginPath();
    if (pose.happy > 0.5) { ctx.arc(0, 3, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); return; }
    if (pose.eye < 0.25) { ctx.arc(0, -4, 6, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); return; }
    ctx.ellipse(0, 0, 5.8, 7.4 * pose.eye, 0, 0, TAU); ctx.fillStyle = skin.eyeFill; ctx.fill(); // ojos lisos, sin brillo
  });
  if (fx.spinner != null) on(ctx, m.face(0, 48), () => drawSpinner(ctx, skin, fx.spinner));
}
