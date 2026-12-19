import { state } from './state.js';
import { api } from './api.js';
import { runHook } from './mechanics/index.js';
import { requestExtraHint } from './hints.js';

const DIR = { H: '→', V: '↓' };
let barSig = '';
let listSig = '';

const wordSig = w => [w.id, +w.validated, +w.riddleSolved, +w.extraHintUsed, +w.stabilized].join(':');

/** Contenido de una pista; las mecánicas pueden alterarlo (candado, desenfoque…). */
export function buildClueContent(word, mode) {
  const wrap = document.createElement('div');
  wrap.className = 'clue-content';
  const text = document.createElement('p');
  text.className = 'clue-text';
  text.textContent = word.clue;
  wrap.append(text);
  let extra = null;
  if (word.extraHintUsed) {
    extra = document.createElement('p');
    extra.className = 'clue-extra';
    extra.textContent = `💡 ${word.extraHint}`;
    wrap.append(extra);
  }
  runHook(word, 'renderClue', { word, wrap, text, extra, mode });
  return wrap;
}

export function renderClueBar(force = false) {
  const w = state.wordById.get(state.active.wordId);
  const sig = w ? wordSig(w) : '';
  if (!force && sig === barSig) return;
  barSig = sig;
  const label = document.getElementById('clue-label');
  const body = document.getElementById('clue-body');
  const hintBtn = document.getElementById('btn-hint');
  body.innerHTML = '';
  if (!w) { label.textContent = ''; return; }
  label.textContent = `${w.number}${DIR[w.dir]} · ${w.answer.length} letras${w.validated ? ' · ✓' : ''}`;
  body.append(buildClueContent(w, 'bar'));
  hintBtn.disabled = w.extraHintUsed || w.validated;
  hintBtn.title = w.extraHintUsed ? 'Pista extra ya usada' : 'Pedir pista extra';
}

export function renderClueList(force = false) {
  const list = document.getElementById('clue-list');
  if (!list || getComputedStyle(list).display === 'none') return;
  const sig = state.words.map(wordSig).join('|') + '#' + state.active.wordId;
  if (!force && sig === listSig) return;
  const structural = state.words.map(wordSig).join('|');
  if (force || listSig.split('#')[0] !== structural) {
    list.innerHTML = '';
    for (const dir of ['H', 'V']) {
      const h = document.createElement('h3');
      h.textContent = dir === 'H' ? 'Horizontales →' : 'Verticales ↓';
      list.append(h);
      const ol = document.createElement('ol');
      for (const w of state.words.filter(x => x.dir === dir)) {
        const li = document.createElement('li');
        li.dataset.word = w.id;
        li.className = 'clue-item' + (w.validated ? ' done' : '');
        const n = document.createElement('span');
        n.className = 'clue-num';
        n.textContent = w.number;
        li.append(n, buildClueContent(w, 'list'));
        li.addEventListener('click', () => api.selectWord(w.id));
        ol.append(li);
      }
      list.append(ol);
    }
  }
  listSig = sig;
  list.querySelectorAll('.clue-item').forEach(li => li.classList.toggle('current', li.dataset.word === state.active.wordId));
}

export function bindClueBar() {
  document.getElementById('btn-prev').addEventListener('click', () => api.cycleWord(-1));
  document.getElementById('btn-next').addEventListener('click', () => api.cycleWord(1));
  document.getElementById('btn-hint').addEventListener('click', () => requestExtraHint(state.wordById.get(state.active.wordId)));
}

/** Efecto máquina de escribir sobre la pista activa (al desbloquear el acertijo). */
export function typewriter() {
  const el = document.querySelector('#clue-body .clue-text');
  if (!el) return;
  const full = el.textContent;
  el.textContent = '';
  let i = 0;
  const id = setInterval(() => {
    el.textContent = full.slice(0, ++i);
    if (i >= full.length) clearInterval(id);
  }, 35);
}
