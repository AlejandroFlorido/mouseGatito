// Pinceles comunes a todos los modelos.
export const TAU = Math.PI * 2;

// Envolvente de dos círculos; siempre en el mismo sentido para que la unión no se cancele.
export function hull(path, a, b, ra, rb) {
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
export const xy = (s) => ({ x: s[0], y: s[1] });
/** Contorno de una cadena de esferas; grow la engorda y from salta sus primeros puntos. */
export function chainPath(path, chain, grow = 0, from = 0) {
  for (let i = from; i < chain.length - 1; i++) hull(path, xy(chain[i].s), xy(chain[i + 1].s), chain[i].r + grow, chain[i + 1].r + grow);
}

/** Aclara (k > 0) u oscurece (k < 0) un color. */
export const tint = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (t - c) * a)).join()})`; };
export const luma = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };

/** Rueda de carga; el contexto ya está colocado sobre la frente. */
export function drawSpinner(ctx, cat, t) {
  const c = cat.spinner ?? (luma(cat.body) > 0.6 ? '#4b5563' : '#ffffff');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, k = (((t * 8 - i) % 8) + 8) % 8;
    ctx.globalAlpha = 1 - k / 9; ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 1.9, 0, TAU); ctx.fill();
  }
}
