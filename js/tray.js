import { state } from './state.js';
import { api } from './api.js';
import { sfx } from './fx/audio.js';

const flying = new Set();

export function buildTray() {
  const tray = document.getElementById('tray');
  tray.innerHTML = '';
  state.golden.forEach(() => {
    const s = document.createElement('span');
    s.className = 'tray-slot';
    s.textContent = '?';
    tray.append(s);
  });
  tray.addEventListener('click', () => {
    if (state.words.every(w => w.validated)) api.goAnagram();
    else api.toast(`Letras doradas: ${state.goldenEarned.length}/${state.golden.length}. Completa el crucigrama para usarlas.`, tray.getBoundingClientRect());
  });
}

export function renderTray() {
  const slots = document.querySelectorAll('#tray .tray-slot');
  slots.forEach((s, i) => {
    const gi = state.goldenEarned[i];
    const show = gi != null && !flying.has(gi);
    s.textContent = show ? state.golden[gi].letter : '?';
    s.classList.toggle('filled', show);
  });
  const tray = document.getElementById('tray');
  tray.classList.toggle('complete', state.words.every(w => w.validated));
}

/** Las letras doradas recién ganadas vuelan desde su casilla hasta la bandeja. */
export function flyToTray(goldIdxs) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  goldIdxs.forEach((gi, n) => {
    flying.add(gi);
    const slotIndex = state.goldenEarned.indexOf(gi);
    const slot = document.querySelectorAll('#tray .tray-slot')[slotIndex];
    const cell = state.cells.get(state.golden[gi].key);
    if (!slot || !cell) { flying.delete(gi); return; }
    const from = cell.el.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const f = document.createElement('span');
    f.className = 'flyer';
    f.textContent = state.golden[gi].letter;
    f.style.width = `${from.width}px`;
    f.style.height = `${from.height}px`;
    document.getElementById('fx-layer').append(f);
    const a = f.animate([
      { transform: `translate(${from.left}px, ${from.top}px) scale(1)` },
      { transform: `translate(${(from.left + to.left) / 2}px, ${Math.min(from.top, to.top) - 60}px) scale(1.4)`, offset: 0.5 },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${to.width / from.width})` },
    ], { duration: reduce ? 10 : 850, delay: reduce ? 0 : 250 + n * 180, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    a.onfinish = () => {
      f.remove();
      flying.delete(gi);
      renderTray();
      slot.classList.remove('pop');
      void slot.offsetWidth;
      slot.classList.add('pop');
      sfx.gold();
    };
  });
  renderTray();
}
