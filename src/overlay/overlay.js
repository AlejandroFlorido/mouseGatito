import { Cat } from '../engine/cat.js';
import { drawCat } from '../engine/draw.js';

const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const cat = new Cat();
let st = await window.gatito.getState();
window.gatito.onState((s) => { st = s; });
window.gatito.onInput((type, v) => {
  if (type === 'move') cat.move(...v);
  else if (type === 'busy') cat.busy = v;
  else cat[type]?.(v);
});

let last = performance.now(), skip = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // Quieto: menos cuadros por segundo para no gastar batería.
  const rest = cat.still > 1.5 && !cat.oneShot && cat.accX === 0 && cat.accY === 0;
  if (rest && now - skip < (cat.anim === 'sleep' ? 80 : 40)) return;
  skip = now;
  cat.update((now - last) / 1000); last = now;
  const d = devicePixelRatio, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
  const k = st.scale * d, [ox, oy] = cat.offset();
  if (st.showDot) {
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 3 * d, 0, 7); ctx.fillStyle = 'rgba(110,110,110,.85)'; ctx.fill();
    ctx.lineWidth = d; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
  }
  ctx.setTransform(k, 0, 0, k, w / 2 - ox * k, h / 2 - oy * k);
  drawCat(ctx, { pose: cat.pose, fx: cat.fx, heading: cat.heading, cat: st.cats.find((c) => c.id === st.cat) ?? st.cats[0] });
}
requestAnimationFrame(frame);
