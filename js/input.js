// Entrada: teclado propio en pantalla (táctil) + teclado físico (escritorio).
// El foco del DOM nunca se mueve a un <input>: el teclado nativo del móvil nunca se abre,
// así que tampoco puede cerrarse al saltar de casilla (requisito del teclado traicionero).
import { state } from './state.js';
import { api } from './api.js';
import { normalizeLetter } from './validate.js';
import { unlockAudio } from './fx/audio.js';

const ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
  ['⇄', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '⌫'],
];

function press(k) {
  if (state.screen === 'anagram') {
    if (k === '⌫') api.anagramBackspace();
    else if (k !== '⇄') api.anagramType(k);
    return;
  }
  if (k === '⌫') api.backspace();
  else if (k === '⇄') api.toggleDirection();
  else api.typeLetter(k);
}

export function buildKeyboard() {
  const kb = document.getElementById('kb');
  kb.innerHTML = '';
  for (const row of ROWS) {
    const r = document.createElement('div');
    r.className = 'kb-row';
    for (const k of row) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key' + (k === '⌫' || k === '⇄' ? ' key-wide' : '');
      b.textContent = k;
      b.setAttribute('aria-label', k === '⌫' ? 'Borrar' : k === '⇄' ? 'Cambiar dirección' : k);
      let handled = false;
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); // evita robar el foco y el doble toque-zoom
        handled = true;
        b.classList.add('pressed');
        setTimeout(() => b.classList.remove('pressed'), 180);
        press(k);
      });
      const release = () => b.classList.remove('pressed');
      b.addEventListener('pointerup', release);
      b.addEventListener('pointerleave', release);
      b.addEventListener('pointercancel', release);
      // Activación por teclado/lectores de pantalla (click sin pointerdown)
      b.addEventListener('click', () => { if (!handled) press(k); handled = false; });
      r.append(b);
    }
    kb.append(r);
  }
}

export function bindPhysicalKeyboard() {
  document.addEventListener('keydown', e => {
    unlockAudio();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (state.ui.modalOpen) return; // el <dialog> gestiona su propio teclado
    if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return;
    const L = normalizeLetter(e.key);
    if (state.screen === 'anagram') {
      if (L) { e.preventDefault(); api.anagramType(L); }
      else if (e.key === 'Backspace') { e.preventDefault(); api.anagramBackspace(); }
      return;
    }
    if (state.screen !== 'game') return;
    if (L) { e.preventDefault(); api.typeLetter(L); return; }
    switch (e.key) {
      case 'Backspace': case 'Delete': e.preventDefault(); api.backspace(); break;
      case 'ArrowLeft': e.preventDefault(); api.moveArrow(0, -1); break;
      case 'ArrowRight': e.preventDefault(); api.moveArrow(0, 1); break;
      case 'ArrowUp': e.preventDefault(); api.moveArrow(-1, 0); break;
      case 'ArrowDown': e.preventDefault(); api.moveArrow(1, 0); break;
      case 'Tab': e.preventDefault(); api.cycleWord(e.shiftKey ? -1 : 1); break;
      case 'Enter': e.preventDefault(); api.cycleWord(1); break;
      case ' ': e.preventDefault(); api.toggleDirection(); break;
      default: break;
    }
  });
}
