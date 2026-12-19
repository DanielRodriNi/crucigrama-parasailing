// Controlador del crucigrama: selección, escritura, validación.
import { state } from './state.js';
import { api } from './api.js';
import { persist } from './storage.js';
import { renderBoard, ensureVisible, pulse, fitBoard } from './board.js';
import { renderClueBar, renderClueList } from './clues.js';
import { renderTray, flyToTray } from './tray.js';
import { runHook } from './mechanics/index.js';
import { sfx } from './fx/audio.js';
import { buzz } from './fx/haptics.js';
import { announce, toast } from './ui.js';

const cellAt = k => state.cells.get(k);
const isEmpty = c => !c.locked && !c.letter;
const DIR_NAME = { H: 'horizontal', V: 'vertical' };

export const activeWord = () => state.wordById.get(state.active.wordId) || null;
export const allSolved = () => state.words.every(w => w.validated);

export function refresh({ scroll = false } = {}) {
  renderBoard();
  renderClueBar();
  renderClueList();
  renderTray();
  const solved = state.words.filter(w => w.validated).length;
  document.getElementById('progress').textContent = `${solved}/${state.words.length}`;
  if (scroll) requestAnimationFrame(ensureVisible);
}

function firstEditable(w) {
  const i = w.cells.findIndex(k => isEmpty(cellAt(k)));
  if (i >= 0) return i;
  const j = w.cells.findIndex(k => !cellAt(k).locked);
  return j >= 0 ? j : 0;
}

/** Siguiente casilla tras escribir en idx: la siguiente vacía (con vuelta), si no, la siguiente editable. */
function nextIndexAfter(w, idx) {
  for (let i = idx + 1; i < w.cells.length; i++) if (isEmpty(cellAt(w.cells[i]))) return i;
  for (let i = 0; i < idx; i++) if (isEmpty(cellAt(w.cells[i]))) return i;
  for (let i = idx + 1; i < w.cells.length; i++) if (!cellAt(w.cells[i]).locked) return i;
  return idx;
}

export function selectWord(id, index = null) {
  const w = state.wordById.get(id);
  if (!w) return;
  const changed = state.active.wordId !== id;
  state.active.wordId = id;
  state.active.index = index ?? firstEditable(w);
  refresh({ scroll: true });
  if (changed) {
    announce(`${w.number} ${DIR_NAME[w.dir]}, ${w.answer.length} letras`);
    runHook(w, 'onWordFocus', { word: w });
  }
  persist();
}

export function tapCell(key) {
  const cell = cellAt(key);
  if (!cell || state.screen !== 'game') return;
  if (state.zoom === 'fit' && !matchMedia('(min-width: 900px)').matches) {
    state.zoom = 'width';
    fitBoard();
  }
  const cur = activeWord();
  if (cur && cur.cells.includes(key)) {
    const idx = cur.cells.indexOf(key);
    if (idx === state.active.index) {
      const otherId = cell.words[cur.dir === 'H' ? 'V' : 'H'];
      if (otherId) { selectWord(otherId, state.wordById.get(otherId).cells.indexOf(key)); return; }
    }
    state.active.index = idx;
    refresh({ scroll: true });
    return;
  }
  const options = [cell.words.H, cell.words.V].filter(Boolean).map(id => state.wordById.get(id));
  const pick = options.find(w => !w.validated && cur && w.dir === cur.dir)
    || options.find(w => !w.validated)
    || options.find(w => cur && w.dir === cur.dir)
    || options[0];
  selectWord(pick.id, pick.cells.indexOf(key));
}

export function typeLetter(L) {
  if (state.screen !== 'game' || state.ui.modalOpen || state.ui.busy) return;
  const w = activeWord();
  if (!w) return;
  if (w.validated) { cycleWord(1); return; }
  let idx = state.active.index;
  while (idx < w.cells.length && cellAt(w.cells[idx]).locked) idx++;
  if (idx >= w.cells.length) { idx = w.cells.findIndex(k => !cellAt(k).locked); if (idx < 0) return; }
  state.active.index = idx;
  const cell = cellAt(w.cells[idx]);
  const ctx = { word: w, cell, index: idx, letter: L, consumed: false, nextIndex: null };
  runHook(w, 'beforeInput', ctx);
  if (ctx.consumed) { refresh(); persist(); return; }
  cell.letter = L;
  sfx.tick();
  ctx.nextIndex = nextIndexAfter(w, idx);
  runHook(w, 'afterInput', ctx);
  state.active.index = ctx.nextIndex;
  const result = checkWordsAt(cell, w);
  refresh({ scroll: true });
  afterCheck(result);
  persist();
}

/** Coloca una letra desde fuera del flujo de teclado (p. ej. letra atrapada en caída). */
export function placeLetter(cell, L) {
  if (!cell.letter && !cell.locked) cell.letter = L;
  const w = activeWord();
  if (w && w.cells[state.active.index] === cell.key) state.active.index = nextIndexAfter(w, state.active.index);
  const result = checkWordsAt(cell, w);
  refresh();
  afterCheck(result);
  persist();
}

export function backspace() {
  if (state.screen !== 'game' || state.ui.modalOpen || state.ui.busy) return;
  const w = activeWord();
  if (!w) return;
  const c = cellAt(w.cells[state.active.index]);
  if (c.letter && !c.locked) {
    c.letter = '';
  } else {
    let j = state.active.index - 1;
    while (j >= 0 && cellAt(w.cells[j]).locked) j--;
    if (j >= 0) { state.active.index = j; cellAt(w.cells[j]).letter = ''; }
  }
  refresh({ scroll: true });
  persist();
}

export function moveArrow(dr, dc) {
  const w = activeWord();
  if (!w) return;
  const c = cellAt(w.cells[state.active.index]);
  const dir = dr ? 'V' : 'H';
  if (w.dir !== dir && c.words[dir]) {
    selectWord(c.words[dir], state.wordById.get(c.words[dir]).cells.indexOf(c.key));
    return;
  }
  const n = cellAt(`${c.r + dr},${c.c + dc}`);
  if (!n) return;
  const id = n.words[dir] || n.words.H || n.words.V;
  selectWord(id, state.wordById.get(id).cells.indexOf(n.key));
}

export function toggleDirection() {
  const w = activeWord();
  if (!w) return;
  const c = cellAt(w.cells[state.active.index]);
  const other = c.words[w.dir === 'H' ? 'V' : 'H'];
  if (other) selectWord(other, state.wordById.get(other).cells.indexOf(c.key));
  else toast('Aquí no hay cruce', c.el.getBoundingClientRect());
}

export function cycleWord(delta) {
  const all = state.words;
  const pending = new Set(all.filter(w => !w.validated));
  const n = all.length;
  const i = Math.max(0, all.indexOf(activeWord()));
  for (let step = 1; step <= n; step++) {
    const cand = all[(((i + delta * step) % n) + n) % n];
    if (!pending.size || pending.has(cand)) { selectWord(cand.id); return; }
  }
}

function checkWordsAt(cell, typedWord) {
  const acc = { validated: [], golden: [], wrong: null };
  for (const id of Object.values(cell.words)) {
    const w = state.wordById.get(id);
    if (w.validated) continue;
    if (!w.cells.every(k => cellAt(k).letter)) continue;
    if (w.cells.every(k => cellAt(k).letter === cellAt(k).answer)) {
      const vctx = { word: w, cancel: false };
      runHook(w, 'beforeValidate', vctx);
      if (!vctx.cancel) validateWord(w, acc);
    } else if (w === typedWord) acc.wrong = w;
  }
  return acc;
}

function validateWord(w, acc) {
  w.validated = true;
  acc.validated.push(w);
  for (const k of w.cells) {
    const c = cellAt(k);
    if (c.locked) continue;
    c.locked = true;
    if (c.golden != null && !state.goldenEarned.includes(c.golden)) {
      state.goldenEarned.push(c.golden);
      acc.golden.push(c.golden);
    }
  }
  // En cascada: palabras cuyas casillas ya quedaron todas fijadas por cruces
  for (const o of state.words) {
    if (!o.validated && o.cells.every(k => cellAt(k).locked)) validateWord(o, acc);
  }
}

function afterCheck({ validated, golden, wrong }) {
  if (wrong) {
    pulse(wrong.cells, 'shake', 500);
    sfx.wrong();
    buzz([40, 30, 40]);
    const mid = cellAt(wrong.cells[Math.floor(wrong.cells.length / 2)]).el.getBoundingClientRect();
    toast('Mmm… no 🤨', mid);
  }
  if (!validated.length) return;
  pulse(validated.flatMap(w => w.cells), 'ok', 800);
  sfx.correct();
  buzz(30);
  announce(`¡Correcto! ${validated.map(w => w.answer).join(', ')}`);
  if (golden.length) flyToTray(golden);
  if (allSolved()) {
    setTimeout(() => api.onAllSolved(), 1500);
  } else {
    const w = activeWord();
    if (w?.validated) setTimeout(() => { if (activeWord() === w) cycleWord(1); }, 750);
  }
}

/** Solo para depuración/tests (?debug). */
export function debugSolve(id) {
  const w = state.wordById.get(id);
  if (!w || w.validated) return;
  for (const k of w.cells) cellAt(k).letter = cellAt(k).answer;
  const acc = { validated: [], golden: [], wrong: null };
  validateWord(w, acc);
  refresh();
  afterCheck(acc);
  persist();
}
