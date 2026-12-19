// Pantalla final: contenido desde puzzle.finale (vídeo + info que se añadirá más adelante).
import { state } from './state.js';

function fmtTime(ms) {
  if (!ms || ms < 0) return '—';
  const m = Math.floor(ms / 60000);
  if (m < 1) return '< 1 min';
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

export function renderFinale() {
  const f = state.puzzle.finale;
  document.getElementById('finale-title').textContent = f.title;
  document.getElementById('finale-subtitle').textContent = f.subtitle || '';
  const media = document.getElementById('finale-media');
  media.innerHTML = '';
  if (f.videoSrc) {
    const v = document.createElement('video');
    v.src = f.videoSrc;
    v.controls = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'metadata';
    if (f.poster) v.poster = f.poster;
    if (f.autoplay) {
      // iOS solo permite autoplay si el vídeo está silenciado; los controles permiten activar el sonido
      v.muted = true;
      v.setAttribute('muted', '');
      v.autoplay = true;
      v.loop = true;
      v.play?.().catch(() => { /* el usuario puede darle al play */ });
    }
    media.append(v);
  } else {
    const ph = document.createElement('div');
    ph.className = 'video-placeholder';
    ph.textContent = '🎬 Aquí irá el vídeo';
    media.append(ph);
  }
  document.getElementById('finale-info').innerHTML = f.html || '';
  const s = state.stats;
  const rows = [
    ['⏱️ Tiempo', fmtTime((s.finishedAt || Date.now()) - s.startedAt)],
    ['💡 Pistas extra', s.hintsUsed],
    ['🫳 Letras caídas', `${s.drops} (atrapadas: ${s.catches})`],
    ['🌬️ Empujones del viento', s.jumps],
    ['🔐 Fallos en el acertijo', s.riddleFails],
    ['🔤 Intentos de anagrama', s.anagramTries],
  ];
  const dl = document.getElementById('finale-stats');
  dl.innerHTML = '';
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    dl.append(dt, dd);
  }
}
