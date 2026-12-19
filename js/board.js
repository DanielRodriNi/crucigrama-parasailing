import { state } from './state.js';
import { api } from './api.js';

const boardEl = () => document.getElementById('board');
const wrapEl = () => document.getElementById('board-wrap');
const GAP = 3;
const PAD = 12;

export function buildBoard() {
  const b = boardEl();
  const { cols, rows } = state.puzzle.size;
  b.style.setProperty('--cols', cols);
  b.style.setProperty('--rows', rows);
  b.innerHTML = '';
  for (const cell of state.cells.values()) {
    const el = document.createElement('div');
    el.className = 'cell';
    el.style.gridRow = cell.r + 1;
    el.style.gridColumn = cell.c + 1;
    el.dataset.key = cell.key;
    if (cell.number) {
      const n = document.createElement('span');
      n.className = 'num';
      n.textContent = cell.number;
      el.append(n);
    }
    const ch = document.createElement('span');
    ch.className = 'ch';
    el.append(ch);
    if (cell.golden != null) el.classList.add('golden');
    el.addEventListener('click', () => api.tapCell(cell.key));
    cell.el = el;
    cell.chEl = ch;
    b.append(el);
  }
}

export function renderBoard() {
  const w = state.wordById.get(state.active.wordId);
  const inWord = new Set(w ? w.cells : []);
  const activeKey = w ? w.cells[state.active.index] : null;
  for (const c of state.cells.values()) {
    const el = c.el;
    el.classList.toggle('in-word', inWord.has(c.key));
    el.classList.toggle('active', c.key === activeKey);
    el.classList.toggle('locked', c.locked);
    el.classList.toggle('filled', !!c.letter);
    const text = c.carrot ? '🥕' : c.letter;
    if (c.chEl.textContent !== text) c.chEl.textContent = text;
  }
}

/** Calcula el tamaño de casilla según el modo de zoom y el espacio disponible. */
export function fitBoard() {
  const wrap = wrapEl();
  const b = boardEl();
  if (!wrap || !b) return;
  const { cols, rows } = state.puzzle.size;
  const W = wrap.clientWidth - PAD * 2;
  const H = wrap.clientHeight - PAD * 2;
  const byW = (W - GAP * (cols - 1)) / cols;
  const byH = (H - GAP * (rows - 1)) / rows;
  let s;
  if (state.zoom === 'fit') s = Math.max(14, Math.min(48, byW, byH));
  else s = Math.max(32, Math.min(48, byW));
  b.style.setProperty('--cell', `${Math.floor(s)}px`);
  b.style.setProperty('--gap', `${GAP}px`);
  wrap.classList.toggle('zoom-fit', state.zoom === 'fit');
}

/** Desplaza el contenedor para que la palabra activa (o al menos su casilla activa) se vea. */
export function ensureVisible() {
  const w = state.wordById.get(state.active.wordId);
  const wrap = wrapEl();
  if (!w || !wrap) return;
  const wr = wrap.getBoundingClientRect();
  const box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
  for (const k of w.cells) {
    const r = state.cells.get(k).el.getBoundingClientRect();
    box.l = Math.min(box.l, r.left); box.t = Math.min(box.t, r.top);
    box.r = Math.max(box.r, r.right); box.b = Math.max(box.b, r.bottom);
  }
  const act = state.cells.get(w.cells[state.active.index]).el.getBoundingClientRect();
  const toScroll = (v, axis) => v - (axis === 'x' ? wr.left : wr.top) + (axis === 'x' ? wrap.scrollLeft : wrap.scrollTop);
  const M = 10;
  let left = wrap.scrollLeft;
  let top = wrap.scrollTop;
  const fitsX = box.r - box.l <= wrap.clientWidth - M * 2;
  const fitsY = box.b - box.t <= wrap.clientHeight - M * 2;
  const [x0, x1] = fitsX ? [box.l, box.r] : [act.left, act.right];
  const [y0, y1] = fitsY ? [box.t, box.b] : [act.top, act.bottom];
  if (x0 < wr.left + M || x1 > wr.right - M) left = toScroll((x0 + x1) / 2, 'x') - wrap.clientWidth / 2;
  if (y0 < wr.top + M || y1 > wr.bottom - M) top = toScroll((y0 + y1) / 2, 'y') - wrap.clientHeight / 2;
  if (left !== wrap.scrollLeft || top !== wrap.scrollTop) {
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    wrap.scrollTo({ left, top, behavior: smooth ? 'smooth' : 'auto' });
  }
}

/** Animación puntual (ok, shake, jumped…) sobre varias casillas. */
export function pulse(keys, cls, ms = 700) {
  for (const k of keys) {
    const el = state.cells.get(k)?.el;
    if (!el) continue;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }
}
