import { Yarn, drawYarn } from '../engine/yarn.js';
const api = window.gatito, cv = document.getElementById('c'), ctx = cv.getContext('2d');
const st = await api.getState();
let ball = null, ptr = null, cat = null, over = false, sent = '', last = performance.now(), area = null;
api.onInput((type, v) => {
  if (type === 'pointer') ptr = { x: v[0], y: v[1] };
  else if (type === 'area') { area = v; if (ball) { ball.area = v; ball.quiet = 0; } else ball = new Yarn({ x: v.x + v.width * 0.7, y: v.y + v.height * 0.6, r: 36 * st.scale, area: v }); }
  else if (type === 'cat') { const t = performance.now(), dt = Math.max(4, t - (cat?.t ?? t - 16)) / 1000, k = 0.5, vx = cat ? (v[0] - cat.x) / dt : 0, vy = cat ? (v[1] - cat.y) / dt : 0; cat = { x: v[0], y: v[1], t, scale: st.scale, vx: (cat?.vx ?? 0) * (1 - k) + vx * k, vy: (cat?.vy ?? 0) * (1 - k) + vy * k }; }
});
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!ball) return;
  // La ventana solo recibe clicks cuando el puntero está sobre el ovillo.
  const o = ball.held || ball.over(ptr); if (o !== over) { over = o; api.yarn(o ? 'over' : 'out'); }
  if (cat && now - cat.t > 60) cat.vx = cat.vy = 0;
  if (ball.asleep && sent && !(cat && (cat.vx || cat.vy))) return;
  ball.update(dt, ptr, cat);
  const W = innerWidth, H = innerHeight, x = Math.round(ball.x - W / 2), y = Math.round(ball.y - H / 2), key = x + ',' + y;
  if (key !== sent) { sent = key; api.place(x, y); }
  const d = devicePixelRatio, w = Math.round(W * d), h = Math.round(H * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.setTransform(d, 0, 0, d, -x * d, -y * d);
  drawYarn(ctx, ball);
}
requestAnimationFrame(frame);
addEventListener('pointerdown', (e) => { if (e.button === 0 && ball) { document.body.setPointerCapture(e.pointerId); ball.grab(); document.body.style.cursor = 'grabbing'; } });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { ball?.drop(); document.body.style.cursor = ''; });
