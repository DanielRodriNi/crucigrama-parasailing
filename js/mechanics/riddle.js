// Acertijo: la pista real está bajo llave hasta resolver un modal.
import { state } from '../state.js';
import { api } from '../api.js';
import { openModal } from '../ui.js';
import { sfx } from '../fx/audio.js';
import { buzz } from '../fx/haptics.js';

const autoShown = new Set();

export async function openRiddle(word, params) {
  if (word.riddleSolved || state.ui.modalOpen) return;
  const r = state.puzzle.riddles[params.riddleId];
  if (!r) return;
  const node = document.createElement('div');
  const q = document.createElement('p');
  q.className = 'riddle-q';
  q.textContent = r.q;
  const fb = document.createElement('p');
  fb.className = 'riddle-feedback';
  fb.setAttribute('aria-live', 'polite');
  node.append(q, fb);
  let cooling = false;
  const res = await openModal({
    title: '🔐 Pista bajo llave',
    node,
    className: 'riddle-modal',
    actions: [
      ...r.options.map((o, i) => ({ label: o, value: i })),
      { label: 'Ahora no', value: 'later', ghost: true },
    ],
    onAction: (v, { box, buttons }) => {
      if (v === 'later' || v === r.correct) return true;
      if (cooling) return false;
      cooling = true;
      state.stats.riddleFails++;
      box.classList.remove('shake');
      void box.offsetWidth;
      box.classList.add('shake');
      fb.textContent = r.fail;
      sfx.boing();
      buzz([60, 40, 60]);
      buttons.forEach(b => { b.disabled = true; });
      setTimeout(() => { cooling = false; buttons.forEach(b => { b.disabled = false; }); }, 3000);
      return false;
    },
  });
  if (res === r.correct) {
    word.riddleSolved = true;
    sfx.correct();
    buzz(30);
    api.refresh();
    api.typewriter();
    api.persist();
  }
}

export default {
  onWordFocus({ word }, params) {
    if (word.riddleSolved || autoShown.has(word.id)) return;
    autoShown.add(word.id);
    setTimeout(() => openRiddle(word, params), 350);
  },
  renderClue({ word, text }, params) {
    if (word.riddleSolved) return;
    text.textContent = '🔒 Pista bajo llave: toca aquí para resolver el acertijo';
    text.classList.add('clue-locked');
    text.setAttribute('role', 'button');
    text.tabIndex = 0;
    const open = e => { e.stopPropagation(); openRiddle(word, params); };
    text.addEventListener('click', open);
    text.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') open(e); });
  },
};
