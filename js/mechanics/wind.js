// Ráfagas de viento: cada X segundos aleatorios, las casillas no validadas se desplazan.
import { state } from '../state.js';
import { sfx } from '../fx/audio.js';

let timer = 0;
const rand = (a, b) => a + Math.random() * (b - a);
const cfg = () => state.puzzle.global.wind;

function paused() {
  return state.screen !== 'game' || state.ui.modalOpen > 0 || state.ui.falling > 0 || state.ui.busy > 0 || document.hidden;
}

function schedule(ms) {
  clearTimeout(timer);
  timer = setTimeout(() => { gust(); schedule(rand(cfg().minDelayMs, cfg().maxDelayMs)); }, ms);
}

export function gust(force = false) {
  if (!force && paused()) return false;
  const c = cfg();
  const amp = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
  const sign = Math.random() < 0.5 ? -1 : 1;
  const board = document.getElementById('board');
  board.style.setProperty('--gust-dur', `${c.durationMs}ms`);
  for (const cell of state.cells.values()) {
    const s = cell.el.style;
    if (cell.locked) { s.removeProperty('--dx'); continue; }
    s.setProperty('--dx', `${sign * rand(0.4, 1) * c.maxPx * amp}px`);
    s.setProperty('--dy', `${rand(-0.6, 0.6) * c.maxPx * amp}px`);
    s.setProperty('--rot', `${rand(-1, 1) * c.maxDeg * amp}deg`);
  }
  board.classList.remove('gust');
  void board.offsetWidth;
  board.classList.add('gust');
  setTimeout(() => board.classList.remove('gust'), c.durationMs + 50);
  windLines(sign);
  sfx.whoosh();
  return true;
}

function windLines(sign) {
  const layer = document.getElementById('wind-layer');
  layer.style.transform = sign < 0 ? 'scaleX(-1)' : '';
  for (let i = 0; i < 7; i++) {
    const l = document.createElement('span');
    l.className = 'windline';
    l.style.top = `${rand(10, 85)}%`;
    l.style.width = `${rand(18, 40)}vw`;
    layer.append(l);
    l.animate([
      { transform: 'translateX(-45vw)', opacity: 0 },
      { opacity: 0.8, offset: 0.3 },
      { transform: 'translateX(130vw)', opacity: 0 },
    ], { duration: rand(700, 1100), delay: rand(0, 200), easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => l.remove();
  }
}

export function startWind() {
  schedule(rand(cfg().minDelayMs, cfg().maxDelayMs));
}
