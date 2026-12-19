// Conejo hambriento (RAFFAELLA): la primera vez que la palabra se completa bien, no se valida.
// Entra un conejo corriendo, las L se convierten en zanahorias, se las come y se va. Hay que reescribirlas.
import { state } from '../state.js';
import { api } from '../api.js';
import { sfx } from '../fx/audio.js';
import { buzz } from '../fx/haptics.js';

const SIZE = 64;
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Centra en el tablero las casillas que se va a comer, para que el conejo no corra fuera de la vista. */
function scrollCellsIntoView(cells) {
  const wrap = document.getElementById('board-wrap');
  const wr = wrap.getBoundingClientRect();
  const rs = cells.map(c => c.el.getBoundingClientRect());
  const cx = (Math.min(...rs.map(r => r.left)) + Math.max(...rs.map(r => r.right))) / 2;
  const cy = (Math.min(...rs.map(r => r.top)) + Math.max(...rs.map(r => r.bottom))) / 2;
  wrap.scrollTo({
    left: wrap.scrollLeft + cx - (wr.left + wr.width / 2),
    top: wrap.scrollTop + cy - (wr.top + wr.height / 2),
    behavior: 'auto',
  });
}

/** Posición (esquina sup. izq. del conejo) para quedar sentado sobre una casilla. */
function seatOn(cell) {
  const r = cell.el.getBoundingClientRect();
  return { x: r.left + r.width / 2 - SIZE / 2, y: r.top + r.height / 2 - SIZE * 0.85 };
}

/** El emoji 🐇 mira a la izquierda: al moverse a la derecha se voltea. */
const tf = (x, y, dir, extra = '') => `translate(${x}px, ${y}px) scaleX(${dir > 0 ? -1 : 1}) ${extra}`;

async function run(el, from, to, duration, hops) {
  const dir = Math.sign(to.x - from.x) || 1;
  const frames = [];
  for (let i = 0; i <= hops * 2; i++) {
    const t = i / (hops * 2);
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t - (i % 2 ? 22 : 0);
    frames.push({ transform: tf(x, y, dir) });
  }
  await el.animate(frames, { duration, easing: 'linear', fill: 'forwards' }).finished;
  return dir;
}

async function munch(el, pos, dir, cell) {
  sfx.munch();
  buzz([20, 40, 20, 40, 20]);
  const wiggle = el.animate([
    { transform: tf(pos.x, pos.y, dir, 'rotate(0deg)') },
    { transform: tf(pos.x, pos.y + 4, dir, 'rotate(-10deg)') },
    { transform: tf(pos.x, pos.y, dir, 'rotate(8deg)') },
    { transform: tf(pos.x, pos.y + 4, dir, 'rotate(-6deg)') },
    { transform: tf(pos.x, pos.y, dir, 'rotate(0deg)') },
  ], { duration: 520, fill: 'forwards' });
  await cell.chEl.animate([
    { transform: 'scale(1)' }, { transform: 'scale(1.2) rotate(-10deg)', offset: 0.3 }, { transform: 'scale(0)' },
  ], { duration: 520, easing: 'ease-in' }).finished;
  await wiggle.finished;
  cell.carrot = false;
  cell.letter = '';
  api.refresh();
}

async function feast(word, params) {
  const cells = params.eat.map(i => state.cells.get(word.cells[i]));
  const layer = document.getElementById('fx-layer');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    await wait(450);
    scrollCellsIntoView(cells);
    await wait(80);
    api.toast('¿Qué es ese ruido…? 👀', cells[0].el.getBoundingClientRect());
    await wait(500);

    // Las L se convierten en zanahorias
    for (const c of cells) {
      c.carrot = true;
      c.el.classList.add('carrot');
    }
    api.refresh();
    sfx.hop();

    const el = document.createElement('span');
    el.className = 'rabbit';
    el.textContent = '🐇';
    layer.append(el);

    const first = seatOn(cells[0]);
    const fromLeft = first.x + SIZE / 2 < innerWidth / 2;
    const start = { x: fromLeft ? -SIZE - 10 : innerWidth + 10, y: first.y };
    let dir;
    if (reduce) {
      dir = fromLeft ? 1 : -1;
      el.style.transform = tf(first.x, first.y, dir);
    } else {
      dir = await run(el, start, first, 900, 4);
    }
    await munch(el, first, dir, cells[0]);
    for (let i = 1; i < cells.length; i++) {
      const prev = seatOn(cells[i - 1]);
      const next = seatOn(cells[i]);
      sfx.hop();
      dir = reduce ? dir : await run(el, prev, next, 350, 1);
      if (reduce) el.style.transform = tf(next.x, next.y, dir);
      await munch(el, next, dir, cells[i]);
    }
    // Se va corriendo por donde vino
    const last = seatOn(cells[cells.length - 1]);
    if (!reduce) await run(el, last, { x: start.x, y: last.y - 30 }, 750, 3);
    el.remove();
  } finally {
    for (const c of cells) { c.carrot = false; c.el.classList.remove('carrot'); }
    word.rabbitDone = true;
    state.ui.busy = Math.max(0, state.ui.busy - 1);
    if (state.active.wordId === word.id) state.active.index = params.eat[0];
    api.refresh();
    api.persist();
    api.toast('¡Rafaella tenía hambre! 🥕 Vuelve a escribir las L', cells[0].el.getBoundingClientRect());
  }
}

export default {
  beforeValidate(ctx, params) {
    const { word } = ctx;
    if (word.rabbitDone) return;
    ctx.cancel = true;
    state.ui.busy++;
    feast(word, params);
  },
};
