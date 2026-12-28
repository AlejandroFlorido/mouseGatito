import { Cat } from '../engine/cat.js';
import { drawPet } from '../engine/draw.js';
import { modelOf } from '../engine/models.js';
import { Sounds } from '../engine/sound.js';

const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let st = await window.gatito.getState();
const skin = () => st.cats.find((c) => c.id === st.cat) ?? st.cats[0];
const cat = new Cat({ scale: st.scale, model: modelOf(skin()) });
window.gatito.onState((s) => { st = s; cat.setModel(modelOf(skin())); });
const sounds = new Sounds();
window.gatito.onInput((type, v) => {
  if (type === 'pointer') cat.pointer(...v);
  else if (type === 'busy') cat.busy = v;
  else cat[type]?.(v);
  // Apretar y soltar: tap, tap.
  if (st.tapSound && (type === 'down' || type === 'up')) sounds.tap(v, type === 'up');
  if (st.voiceSound && type === 'volume') sounds.voice(cat.model.voice, cat.ctx.meowSize);
});

const FOOT = 0.7; // altura de los pies dentro de la ventana
let last = performance.now(), skip = 0, sent = '';
function frame(now) {
  requestAnimationFrame(frame);
  // Quieto: menos cuadros por segundo para no gastar batería.
  const rest = cat.still > 1.5 && !cat.oneShot && !cat.off && cat.accX === 0 && cat.accY === 0;
  if (rest && now - skip < (cat.anim === 'sleep' ? 48 : 30)) return;
  skip = now;
  cat.update((now - last) / 1000); last = now;
  if (!cat.ptr) return;
  // Main mueve la ventana en píxeles enteros; la fracción que falta se compensa al dibujar.
  const W = innerWidth, H = innerHeight, x = Math.round(cat.x - W / 2), y = Math.round(cat.y - H * FOOT), key = x + ',' + y;
  if (key !== sent) { sent = key; window.gatito.place(x, y); }
  const d = devicePixelRatio, w = Math.round(W * d), h = Math.round(H * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
  const k = st.scale * d;
  ctx.setTransform(k, 0, 0, k, (cat.x - x) * d, (cat.y - y) * d);
  drawPet(ctx, { pose: cat.pose, fx: cat.fx, heading: cat.heading, cat: skin() });
}
requestAnimationFrame(frame);
