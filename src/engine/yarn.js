export function drawYarn(ctx, x, y, r, spin) {
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r * 0.3, r * 0.85); ctx.bezierCurveTo(r * 0.9, r * 1.3, r * 1.1, r * 0.7, r * 1.7, r * 1.05);
  ctx.strokeStyle = '#d99a2b'; ctx.lineWidth = r * 0.13; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#dda032'; ctx.fill(); ctx.clip();
  ctx.rotate(spin); ctx.strokeStyle = '#b57b1c'; ctx.lineWidth = r * 0.09;
  // Tres madejas de hilos paralelos; cada una tapa parte de la anterior.
  for (const [a, y0, y1] of [[0.5, -1, 1], [2.3, 0.05, 1], [-1.2, 0.25, 1]]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.rect(-r, y0 * r, 2 * r, (y1 - y0) * r); ctx.clip(); ctx.fill();
    for (let y = y0; y < y1; y += 0.24) { ctx.beginPath(); ctx.moveTo(-r, y * r); ctx.quadraticCurveTo(0, (y + 0.22) * r, r, y * r); ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
}
