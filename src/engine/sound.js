// Sonidos generados por código (Web Audio), sin archivos: un toque suave por click y la voz de cada mascota.
// Son pocos y bajitos a propósito.
import { clamp } from './space.js';
import { kf } from './motion.js';

const MASTER = 0.5, SLEEP_AFTER = 20; // segundos sin sonar antes de soltar la salida de audio
const lineTo = (param, t0, points) => { param.setValueAtTime(points[0][1], t0); for (const [t, v] of points.slice(1)) param.linearRampToValueAtTime(v, t0 + t); };
/** Como lineTo, pero sin esquinas: una garganta no cambia de tono en línea recta. */
const curve = (param, t0, points) => { const end = points[points.length - 1][0], ks = points.map(([t, v]) => [t, { v }]); param.setValueCurveAtTime(Float32Array.from({ length: 96 }, (_, i) => kf((i / 95) * end, ks).v), t0, end); };
const noiseBuffers = new WeakMap();
function noise(ac) {
  let b = noiseBuffers.get(ac);
  if (!b) { b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseBuffers.set(ac, b); }
  const s = ac.createBufferSource(); s.buffer = b; s.loop = true; return s;
}

/** Almohadilla contra la mesa: golpe grave muy corto y un roce apagado. */
export function tap(ac, out, t, { side = 'left', soft = false } = {}) {
  const f = ({ left: 1, right: 1.12 }[side] ?? 0.88) * (soft ? 1.18 : 1) * (0.97 + Math.random() * 0.06), a = soft ? 0.16 : 0.34;
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(330 * f, t); o.frequency.exponentialRampToValueAtTime(150 * f, t + 0.05);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.09);
  const n = noise(ac), lp = ac.createBiquadFilter(), ng = ac.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 1500 * f;
  ng.gain.setValueAtTime(a * 0.55, t); ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.022);
  n.connect(lp).connect(ng).connect(out); n.start(t, Math.random() * 0.5); n.stop(t + 0.03);
  return 0.09;
}

/**
 * Una sílaba: cuerdas vocales (diente de sierra) que pasan por la boca (filtros de vocal).
 * pitch, amp y formants son curvas [segundos, valor]; breath = aire; rough = aspereza en Hz.
 * smooth = curvas suaves; soft = apaga los agudos (Hz); wobble = temblor irregular del tono (Hz); trill = [hasta, Hz], el «mrr» del principio.
 */
function syllable(ac, out, t, { dur, pitch, amp, formants, breath = 0, rough = 0, smooth, soft, wobble, trill }, k, level) {
  const go = smooth ? curve : lineTo;
  const src = ac.createOscillator(), env = ac.createGain(), end = t + dur + 0.02;
  src.type = 'sawtooth'; go(src.frequency, t, pitch.map(([a, f]) => [a, f * k]));
  go(env.gain, t, amp.map(([a, v]) => [a, v * level]));
  if (wobble) { const n = noise(ac), lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 14; g.gain.value = wobble * k * 22; n.connect(lp).connect(g).connect(src.frequency); n.start(t, Math.random() * 0.3); n.stop(end); }
  let voice = src;
  if (rough) { const am = ac.createGain(), r = ac.createOscillator(), g = ac.createGain(); am.gain.value = 0.62; g.gain.value = 0.38; r.type = 'square'; r.frequency.value = rough; r.connect(g).connect(am.gain); src.connect(am); r.start(t); r.stop(end); voice = am; }
  if (trill) { const am = ac.createGain(), o = ac.createOscillator(), g = ac.createGain(); am.gain.value = 0.6; o.frequency.value = trill[1]; lineTo(g.gain, t, [[0, 0.4], [trill[0] * 0.8, 0.4], [trill[0], 0]]); lineTo(am.gain, t, [[0, 0.6], [trill[0] * 0.8, 0.6], [trill[0], 1]]); o.connect(g).connect(am.gain); voice.connect(am); o.start(t); o.stop(end); voice = am; }
  if (soft) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = soft; voice.connect(lp); voice = lp; }
  const air = breath ? noise(ac) : null, ag = air && ac.createGain();
  if (air) { ag.gain.value = breath; air.connect(ag); air.start(t, Math.random() * 0.4); air.stop(end); }
  for (const { f, q, gain } of formants) {
    const b = ac.createBiquadFilter(), g = ac.createGain();
    b.type = 'bandpass'; b.Q.value = q; go(b.frequency, t, f); g.gain.value = gain;
    voice.connect(b); ag?.connect(b); b.connect(g).connect(env);
  }
  env.connect(out); src.start(t); src.stop(end);
}

const VOICES = {
  // «miu» de gatito: corto; la boca se abre en la a y se cierra mientras el tono cae.
  meow: { gain: 0.75, at: [0.02], dur: 0.36, s: {
    dur: 0.34, smooth: true, soft: 2000, wobble: 7, breath: 0.08,
    pitch: [[0, 700], [0.06, 860], [0.14, 840], [0.25, 720], [0.34, 600]], amp: [[0, 0], [0.03, 0.4], [0.09, 1], [0.17, 0.75], [0.26, 0.3], [0.34, 0]],
    formants: [{ q: 3, gain: 1, f: [[0, 500], [0.04, 650], [0.11, 1250], [0.2, 1050], [0.34, 620]] }, { q: 5, gain: 0.7, f: [[0, 2100], [0.04, 2800], [0.12, 2150], [0.34, 1150]] }, { q: 5, gain: 0.18, f: [[0, 3600], [0.34, 3200]] }],
  } },
  // Dos ladridos de perro chico, a la vez que abre la boca.
  bark: { at: [0.07, 0.45], dur: 0.62, s: {
    dur: 0.15, breath: 0.3,
    pitch: [[0, 430], [0.035, 760], [0.09, 600], [0.15, 330]], amp: [[0, 0], [0.012, 1], [0.06, 0.75], [0.15, 0]],
    formants: [{ q: 3, gain: 1, f: [[0, 700], [0.04, 1150], [0.15, 600]] }, { q: 5, gain: 0.55, f: [[0, 1700], [0.15, 1300]] }, { q: 5, gain: 0.15, f: [[0, 3000], [0.15, 2700]] }],
  } },
  // «cuac cuac»: grave, nasal y áspero.
  quack: { gain: 1.7, at: [0.05, 0.36], dur: 0.6, s: {
    dur: 0.2, breath: 0.08, rough: 62,
    pitch: [[0, 215], [0.04, 265], [0.12, 240], [0.2, 185]], amp: [[0, 0], [0.018, 1], [0.12, 0.8], [0.2, 0]],
    formants: [{ q: 5, gain: 1, f: [[0, 700], [0.05, 1250], [0.2, 1000]] }, { q: 8, gain: 0.8, f: [[0, 1700], [0.05, 2300], [0.2, 1900]] }, { q: 7, gain: 0.25, f: [[0, 3300], [0.2, 3000]] }],
  } },
};
/** size = tamaño del globo (0,55 a 1,3): más grande suena más fuerte y un poco más grave. */
export function voice(ac, out, t, kind, size = 1) {
  const v = VOICES[kind]; if (!v) return 0;
  const k = clamp(size, 0.5, 1.4) ** -0.3 * (0.97 + Math.random() * 0.06), level = 0.5 * (v.gain ?? 1) * (0.35 + 0.65 * size);
  v.at.forEach((d, i) => syllable(ac, out, t + d, v.s, k * (i ? 0.95 : 1), level * (i ? 0.85 : 1)));
  return v.dur;
}

/** Decide cuándo suena algo: nada se amontona, y la salida de audio se suelta al rato. */
export class Sounds {
  constructor(make = () => new AudioContext({ latencyHint: 'interactive' })) { this.make = make; this.ac = null; this.free = 0; this.lastTap = -1; this.played = 0; }
  play(fn) {
    if (!this.ac) { this.ac = this.make(); this.out = this.ac.createGain(); this.out.gain.value = MASTER; this.out.connect(this.ac.destination); }
    clearTimeout(this.timer); this.timer = setTimeout(() => this.ac?.suspend(), SLEEP_AFTER * 1000); this.timer.unref?.();
    if (this.ac.state !== 'running') this.ac.resume();
    this.played++; return fn(this.ac, this.out, this.ac.currentTime + 0.005);
  }
  tap(side, soft, now = performance.now() / 1000) {
    if (now - this.lastTap < 0.045) return; // rebotes
    this.lastTap = now; this.play((ac, out, t) => tap(ac, out, t, { side, soft }));
  }
  /** Mantener apretada la tecla de volumen no encima voces: espera a que termine la anterior. */
  voice(kind, size, now = performance.now() / 1000) {
    if (now < this.free) return;
    this.free = now + this.play((ac, out, t) => voice(ac, out, t, kind, size)) + 0.25;
  }
}
