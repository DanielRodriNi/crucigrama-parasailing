// Gravedad: la primera letra de cada casilla se cae. Atrápala con un toque o reescríbela.
import { state } from '../state.js';
import { api } from '../api.js';
import { sfx } from '../fx/audio.js';
import { buzz } from '../fx/haptics.js';

const SIZE = 56;

function drop(cell, letter, params) {
  const layer = document.getElementById('fx-layer');
  const from = cell.el.getBoundingClientRect();
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'faller';
  el.textContent = letter;
  el.setAttribute('aria-label', `¡Atrapa la ${letter}!`);
  layer.append(el);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = (params.g || 1500) * (reduce ? 0.35 : 1);
  let x = from.left + from.width / 2 - SIZE / 2;
  let y = from.top + from.height / 2 - SIZE / 2;
  let vx = (Math.random() * 2 - 1) * 140;
  let vy = -280 - Math.random() * 120;
  let rot = 0;
  const vr = (Math.random() * 2 - 1) * 420;
  let last = performance.now();
  let raf = 0;
  let done = false;

  state.ui.falling++;
  state.stats.drops++;
  sfx.drop();
  buzz(25);
  api.toast('¡Se te cae! 🫳', from);

  const place = () => { el.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`; };
  const end = caught => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    state.ui.falling = Math.max(0, state.ui.falling - 1);
    cell.fellOnce = true;
    if (caught) {
      state.stats.catches++;
      sfx.catch();
      buzz(15);
      const to = cell.el.getBoundingClientRect();
      el.classList.add('caught');
      el.animate([
        { transform: `translate(${x}px, ${y}px) rotate(${rot}deg) scale(1.25)` },
        { transform: `translate(${to.left + to.width / 2 - SIZE / 2}px, ${to.top + to.height / 2 - SIZE / 2}px) rotate(0deg) scale(.5)` },
      ], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).onfinish = () => {
        el.remove();
        api.placeLetter(cell, letter);
      };
    } else {
      el.remove();
      api.toast('Se fue al mar 🌊 Escríbela otra vez', cell.el.getBoundingClientRect());
      api.refresh();
      api.persist();
    }
  };
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); end(true); });

  const step = t => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    vy += g * dt;
    x += vx * dt;
    y += vy * dt;
    rot += vr * dt;
    if (x < 0) { x = 0; vx = Math.abs(vx); }
    if (x > innerWidth - SIZE) { x = innerWidth - SIZE; vx = -Math.abs(vx); }
    place();
    if (y > innerHeight + 10) { end(false); return; }
    raf = requestAnimationFrame(step);
  };
  place();
  raf = requestAnimationFrame(step);
}

export default {
  beforeInput(ctx, params) {
    const { cell, letter } = ctx;
    if (cell.fellOnce || cell.letter || cell.locked) return;
    ctx.consumed = true;
    drop(cell, letter, params);
  },
};
