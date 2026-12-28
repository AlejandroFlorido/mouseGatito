import { drawYarn } from '../engine/yarn.js';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let spin = 0;
function draw() {
  const d = devicePixelRatio; cv.width = innerWidth * d; cv.height = innerHeight * d; ctx.scale(d, d);
  drawYarn(ctx, innerWidth / 2 - 5, innerHeight / 2 - 2, 17, spin);
}
draw();
window.gatito.onYarn((dx) => { spin += dx / 17; draw(); });
addEventListener('pointerdown', (e) => { document.body.setPointerCapture(e.pointerId); window.gatito.yarn('grab'); });
addEventListener('pointerup', () => window.gatito.yarn('drop'));
