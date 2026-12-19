// Anagrama final: ordenar las letras doradas (tocar para colocar o arrastrar con Pointer Events).
import { state } from './state.js';
import { api } from './api.js';
import { sfx } from './fx/audio.js';
import { buzz } from './fx/haptics.js';
import { confetti } from './fx/confetti.js';

let tiles = [];   // [{ id, letter }]
let slots = [];   // id | null
let pool = [];    // ids
let solving = false;

const $ = id => document.getElementById(id);
const answer = () => state.puzzle.anagram.answer;

const TROLLS = [
  'Eso no es un deporte… todavía.',
  'Suena a hechizo de Harry Potter, pero no.',
  'La lancha se ha parado a mirar. Prueba otro orden.',
  'Casi. O no. Quién sabe.',
];

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function openAnagram() {
  const letters = state.golden.map(g => g.letter);
  let order;
  do { order = shuffle(letters.map((l, i) => i)); } while (order.map(i => letters[i]).join('') === answer());
  tiles = order.map((i, id) => ({ id, letter: letters[i] }));
  slots = Array(letters.length).fill(null);
  pool = tiles.map(t => t.id);
  solving = false;
  $('anagram-msg').textContent = '';
  render();
}

function where(id) {
  const i = slots.indexOf(id);
  return i >= 0 ? { type: 'slot', i } : { type: 'pool' };
}

function moveTo(id, target) {
  const from = where(id);
  if (target.type === 'pool') {
    if (from.type === 'slot') { slots[from.i] = null; pool.push(id); }
  } else {
    const occupant = slots[target.i];
    if (from.type === 'slot') {
      slots[from.i] = occupant;
    } else {
      pool = pool.filter(x => x !== id);
      if (occupant != null) pool.push(occupant);
    }
    slots[target.i] = id;
  }
  sfx.tick();
  render();
  check();
}

function tap(id) {
  if (where(id).type === 'pool') {
    const i = slots.indexOf(null);
    if (i >= 0) moveTo(id, { type: 'slot', i });
  } else {
    moveTo(id, { type: 'pool' });
  }
}

export function anagramType(L) {
  if (solving) return;
  const id = pool.find(x => tiles[x].letter === L);
  if (id == null) { buzz(20); return; }
  const i = slots.indexOf(null);
  if (i >= 0) moveTo(id, { type: 'slot', i });
}

export function anagramBackspace() {
  if (solving) return;
  for (let i = slots.length - 1; i >= 0; i--) {
    if (slots[i] != null) { moveTo(slots[i], { type: 'pool' }); return; }
  }
}

function tileEl(id) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tile';
  b.textContent = tiles[id].letter;
  b.dataset.tile = id;
  b.addEventListener('pointerdown', e => {
    if (solving) return;
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch { /* nada */ }
    const sx = e.clientX, sy = e.clientY;
    let dragging = false;
    let hover = null;
    const move = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > 6) { dragging = true; b.classList.add('dragging'); }
      if (!dragging) return;
      b.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
      b.style.pointerEvents = 'none';
      const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.slot');
      b.style.pointerEvents = '';
      if (hover !== t) { hover?.classList.remove('hover'); hover = t; hover?.classList.add('hover'); }
    };
    const finish = (ev, cancelled) => {
      b.removeEventListener('pointermove', move);
      b.removeEventListener('pointerup', onUp);
      b.removeEventListener('pointercancel', onCancel);
      hover?.classList.remove('hover');
      if (cancelled) { render(); return; }
      if (!dragging) { tap(id); return; }
      b.style.pointerEvents = 'none';
      const t = document.elementFromPoint(ev.clientX, ev.clientY);
      b.style.pointerEvents = '';
      const slot = t?.closest('.slot');
      if (slot) moveTo(id, { type: 'slot', i: +slot.dataset.slot });
      else if (t?.closest('#anagram-pool')) moveTo(id, { type: 'pool' });
      else render();
    };
    const onUp = ev => finish(ev, false);
    const onCancel = ev => finish(ev, true);
    b.addEventListener('pointermove', move);
    b.addEventListener('pointerup', onUp);
    b.addEventListener('pointercancel', onCancel);
  });
  return b;
}

function render() {
  const s = $('anagram-slots');
  const p = $('anagram-pool');
  s.innerHTML = '';
  slots.forEach((id, i) => {
    const d = document.createElement('div');
    d.className = 'slot';
    d.dataset.slot = i;
    if (id != null) d.append(tileEl(id));
    s.append(d);
  });
  p.innerHTML = '';
  pool.forEach(id => p.append(tileEl(id)));
}

function check() {
  if (slots.includes(null)) return;
  const word = slots.map(id => tiles[id].letter).join('');
  state.stats.anagramTries++;
  if (word === answer()) { win(); return; }
  const s = $('anagram-slots');
  s.classList.remove('shake');
  void s.offsetWidth;
  s.classList.add('shake');
  sfx.wrong();
  buzz([40, 30, 40]);
  $('anagram-msg').textContent = TROLLS[Math.floor(Math.random() * TROLLS.length)];
}

function win() {
  solving = true;
  state.flags.anagramSolved = true;
  state.stats.finishedAt = Date.now();
  api.persist();
  $('anagram-msg').textContent = '¡Despegando! 🪂';
  $('anagram-slots').classList.add('solved');
  document.querySelectorAll('#anagram-slots .tile').forEach((t, i) => { t.style.animationDelay = `${i * 70}ms`; });
  sfx.win();
  buzz([30, 50, 30, 50, 120]);
  confetti();
  setTimeout(() => api.showScreen('finale'), 2200);
}
