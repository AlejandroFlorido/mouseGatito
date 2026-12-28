import { Cat } from '../engine/cat.js';
import { ANIMS, facing } from '../engine/animations.js';
import { drawCat } from '../engine/draw.js';
import { drawYarn } from '../engine/yarn.js';

const $ = (q) => document.querySelector(q), cv = $('#c'), ctx = cv.getContext('2d');
let st = await window.gatito.getState(), tab = 'mech', anim = 'idle', t = 0, speed = 1, paused = false, bones = false, heading = -135, shown = -135;
const cat = new Cat({ x: 300, y: 250 }), ptr = { x: 300, y: 250 }, ball = { x: 460, y: 300, vx: 0, vy: 0, r: 17, spin: 0, held: false };
const sheet = { cv: document.createElement('canvas'), key: '' }; sheet.ctx = sheet.cv.getContext('2d');
const cur = () => st.cats.find((c) => c.id === st.cat) ?? st.cats[0];
const FPS = 24, frames = () => Math.round(ANIMS[anim].dur * FPS);
const btn = (label, on, fn) => { const b = document.createElement('button'); b.textContent = label; b.classList.toggle('on', on); b.onclick = fn; return b; };

function ui() {
  $('#cats').replaceChildren(...st.cats.map((c) => btn(c.name, c.id === st.cat, () => window.gatito.setCat(c.id))));
  document.querySelectorAll('#tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.tab === tab); b.onclick = () => { tab = b.dataset.tab; ui(); }; });
  $('#mech').hidden = tab !== 'mech'; $('#hint').hidden = tab !== 'play'; cv.style.cursor = '';
  $('#anims').replaceChildren(...Object.entries(ANIMS).map(([k, a]) => btn(a.name, k === anim, () => { anim = k; t = 0; paused = false; ui(); })));
  $('#dirs').replaceChildren(...[['↖', 135], ['↑', 90], ['↗', 45], ['←', 180], ['', null], ['→', 0], ['↙', -135], ['↓', -90], ['↘', -45]].map(([l, h]) => {
    const b = btn(l, h === heading, () => { heading = h; ui(); }); if (h === null) b.style.visibility = 'hidden'; return b;
  }));
  document.querySelectorAll('#speeds [data-s]').forEach((b) => { b.classList.toggle('on', +b.dataset.s === speed); b.onclick = () => { speed = +b.dataset.s; ui(); }; });
  $('#bones').classList.toggle('on', bones); $('#pause').textContent = paused ? 'Seguir' : 'Pausa';
}
$('#bones').onclick = () => { bones = !bones; ui(); };
$('#pause').onclick = () => { paused = !paused; ui(); };
const jump = (d) => { paused = true; t = (((Math.round(t * FPS) + d + frames()) % frames()) + 0.001) / FPS; ui(); };
$('#prev').onclick = () => jump(-1); $('#next').onclick = () => jump(1);
$('#scrub').oninput = (e) => { paused = true; t = e.target.value * ANIMS[anim].dur; ui(); };
window.gatito.onState((s) => { st = s; ui(); });

const playing = () => tab === 'play', B = ['left', 'middle', 'right'];
cv.addEventListener('pointermove', (e) => { if (playing()) cat.pointer(e.offsetX, e.offsetY); ptr.x = e.offsetX; ptr.y = e.offsetY; });
cv.addEventListener('mousedown', (e) => { e.preventDefault(); if (!playing()) return; cat.down(B[e.button]); if (e.button === 0 && Math.hypot(ptr.x - ball.x, ptr.y - ball.y) < 34) ball.held = true; });
addEventListener('mouseup', (e) => { cat.up(B[e.button]); ball.held = false; });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('wheel', (e) => playing() && cat.wheel(e.deltaY), { passive: true });
addEventListener('keydown', (e) => { if (playing() && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) cat.volume(e.key === 'ArrowUp' ? 1 : -1); });

function stepBall(dt, w, h) {
  const ox = ball.x;
  if (ball.held) { const nx = ball.x + (ptr.x - ball.x) * 0.4, ny = ball.y + (ptr.y - ball.y) * 0.4; ball.vx = (nx - ball.x) / dt; ball.vy = (ny - ball.y) / dt; ball.x = nx; ball.y = ny; }
  else { ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.vx *= 0.96; ball.vy *= 0.96; if (ball.x < 20 || ball.x > w - 20) ball.vx *= -0.7; if (ball.y < 20 || ball.y > h - 20) ball.vy *= -0.7; ball.x = Math.max(20, Math.min(w - 20, ball.x)); ball.y = Math.max(20, Math.min(h - 20, ball.y)); }
  ball.spin += (ball.x - ox) / ball.r;
}
const cell = (x, y, k, d, o) => { ctx.setTransform(d * k, 0, 0, d * k, x * d, y * d); drawCat(ctx, { cat: cur(), ...o }); };

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000) || 0.016; last = now;
  const d = devicePixelRatio, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
  if (!paused) t = (t + dt * speed) % ANIMS[anim].dur;
  if (playing()) {
    cat.update(dt); stepBall(dt, w, h); drawYarn(ctx, ball.x, ball.y, ball.r, ball.spin);
    cell(cat.x, cat.y, cat.scale, d, { pose: cat.pose, fx: cat.fx, heading: cat.heading });
  } else if (tab === 'mech') {
    const k = Math.min(w / 420, h / 260, 2.2), { pose, fx } = ANIMS[anim].fn(t, facing(shown));
    shown += (((((heading - shown + 180) % 360) + 360) % 360) - 180) * (1 - Math.exp(-dt * 9));
    ctx.fillStyle = '#dadad6'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.8, 130 * k, 50 * k, 0, 0, 7); ctx.fill();
    cell(w / 2, h * 0.8, k, d, { pose, fx, heading: shown, bones });
    if (!paused) $('#scrub').value = t / ANIMS[anim].dur;
    $('#frame').textContent = `Cuadro ${Math.min(frames(), Math.floor(t * FPS) + 1)} de ${frames()}`;
  } else {
    const list = Object.entries(ANIMS), cols = 2, rows = Math.ceil(list.length / cols), rh = h / rows, cw = w / cols, k = Math.min(rh / 215, cw / 5 / 190);
    const at = (i, j) => [(i % cols) * cw + cw * (0.22 + j * 0.21), Math.floor(i / cols) * rh + rh * 0.88];
    const key = [cv.width, cv.height, st.cat, JSON.stringify(cur())].join();
    if (sheet.key !== key) { // los cuadros no cambian: se dibujan una sola vez
      sheet.key = key; sheet.cv.width = cv.width; sheet.cv.height = cv.height;
      list.forEach(([, a], i) => {
        const s = sheet.ctx; s.setTransform(d, 0, 0, d, 0, 0); s.fillStyle = '#222'; s.font = '600 11px system-ui';
        s.fillText(a.name, (i % cols) * cw + 18, Math.floor(i / cols) * rh + 14);
        for (let j = 0; j < 4; j++) {
          const tt = a.loop ? (j / 4) * a.dur + (a.dur > 3 ? 0.4 : 0) : ((j + 0.45) / 4) * a.dur, [x, y] = at(i, j);
          s.setTransform(d * k, 0, 0, d * k, x * d, y * d); drawCat(s, { cat: cur(), ...a.fn(tt, facing(-135)), heading: -135 });
        }
      });
    }
    ctx.fillStyle = '#e0a93a';
    list.forEach(([, a], i) => { const [x, y] = at(i, Math.floor((((now / 1000) % a.dur) / a.dur) * 4)); ctx.beginPath(); ctx.ellipse(x, y, 60 * k, 23 * k, 0, 0, 7); ctx.fill(); });
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sheet.cv, 0, 0);
  }
}
ui(); requestAnimationFrame(frame);
