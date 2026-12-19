// Sonidos sintetizados con Web Audio (sin archivos). iOS exige desbloquear en un gesto.
const MUTE_KEY = 'parasailing:muted';
let ctx = null;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* nada */ }

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* nada */ }
}

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, slide = null } = {}) {
  if (muted || !ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.18, from = 300, to = 1800 } = {}) {
  if (muted || !ctx) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur * 0.45);
  f.frequency.exponentialRampToValueAtTime(from * 0.8, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  tick: () => tone(880, 0.04, { type: 'triangle', vol: 0.04 }),
  correct: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: 'triangle', at: i * 0.07, vol: 0.1 })),
  wrong: () => tone(170, 0.28, { type: 'sawtooth', vol: 0.06, slide: 90 }),
  boing: () => tone(320, 0.4, { slide: 110, vol: 0.14 }),
  ups: () => tone(600, 0.14, { type: 'square', vol: 0.04, slide: 1100 }),
  drop: () => tone(700, 0.6, { slide: 90, vol: 0.09 }),
  catch: () => { tone(700, 0.08, { type: 'square', vol: 0.05 }); tone(1050, 0.14, { type: 'square', vol: 0.05, at: 0.07 }); },
  whoosh: () => noise(0.9),
  hint: () => [880, 660].forEach((f, i) => tone(f, 0.15, { type: 'sine', at: i * 0.1, vol: 0.08 })),
  munch: () => [0, 0.11, 0.22].forEach(at => tone(140 + Math.random() * 60, 0.07, { type: 'square', vol: 0.06, at, slide: 70 })),
  hop: () => tone(420, 0.12, { type: 'sine', vol: 0.06, slide: 720 }),
  gold: () => tone(1320, 0.25, { type: 'sine', vol: 0.07, slide: 1760 }),
  win: () => [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'triangle', at: i * 0.12, vol: 0.1 })),
};
