import { state } from './state.js';
import { api } from './api.js';
import { openModal } from './ui.js';
import { sfx } from './fx/audio.js';

const TROLLS = [
  '¿Seguro? Un parapentista de verdad no pediría ayuda a 50 metros de altura…',
  'La lancha puede esperar. ¿De verdad quieres rendirte tan pronto?',
  'Esta pista quedará registrada para la posteridad. Y para el resumen final.',
  'Se está riendo hasta el viento. ¿La pides igualmente?',
];

export async function requestExtraHint(word) {
  if (!word || word.extraHintUsed || state.ui.modalOpen) return;
  const p = document.createElement('p');
  p.textContent = TROLLS[Math.floor(Math.random() * TROLLS.length)];
  const yes = await openModal({
    title: '💡 ¿Pista extra?',
    node: p,
    className: 'hint-modal',
    actions: [
      { label: 'No, puedo yo solo 💪', value: false, ghost: true },
      { label: 'Sí, soy de tierra firme', value: true, primary: true },
    ],
  });
  if (!yes) return;
  word.extraHintUsed = true;
  state.stats.hintsUsed++;
  sfx.hint();
  api.refresh();
  api.persist();
}
