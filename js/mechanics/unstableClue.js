// Pista inestable: desenfocada salvo con el ratón encima (CSS :hover) o manteniendo pulsado «Estabilizar».
import { api } from '../api.js';
import { buzz } from '../fx/haptics.js';

export default {
  renderClue({ word, wrap, mode }, params) {
    if (word.stabilized || word.validated) return;
    wrap.classList.add('unstable');
    wrap.style.setProperty('--blur', `${params.blurPx ?? 7}px`);
    if (mode !== 'bar') return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-stab';
    btn.textContent = '🪂 Mantén pulsado para leer';
    let t0 = 0;
    const start = e => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch { /* nada */ }
      wrap.classList.add('stable');
      t0 = performance.now();
      buzz(10);
    };
    const stop = () => {
      if (!t0) return;
      wrap.classList.remove('stable');
      word.holdMs += performance.now() - t0;
      t0 = 0;
      if (word.holdMs >= (params.mercyAfterMs ?? 20000)) {
        word.stabilized = true;
        api.toast('Vale, vale… la pista ya no se mueve', btn.getBoundingClientRect());
        api.refresh();
      }
      api.persist();
    };
    btn.addEventListener('pointerdown', start);
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, stop);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    // Teclado: mantener Espacio/Enter
    btn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !t0) { e.preventDefault(); wrap.classList.add('stable'); t0 = performance.now(); } });
    btn.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); });
    wrap.append(btn);
  },
};
