import { state } from './state.js';

const storageKey = () => `parasailing:${state.puzzle.id}`;

export function persist() {
  try {
    const snap = {
      v: 1,
      cells: [...state.cells.values()]
        .filter(c => c.letter || c.locked || c.fellOnce)
        .map(c => [c.key, c.letter, +c.locked, +c.fellOnce]),
      words: state.words.map(w => [w.id, +w.validated, +w.riddleSolved, +w.extraHintUsed, w.jumpsUsed, +w.stabilized, Math.round(w.holdMs), +w.rabbitDone]),
      goldenEarned: state.goldenEarned,
      stats: state.stats,
      flags: state.flags,
      active: state.active,
    };
    localStorage.setItem(storageKey(), JSON.stringify(snap));
  } catch { /* modo privado o cuota: se juega sin guardar */ }
}

export function restore() {
  let snap;
  try { snap = JSON.parse(localStorage.getItem(storageKey()) || 'null'); } catch { snap = null; }
  if (!snap || snap.v !== 1) return false;
  for (const [k, letter, locked, fell] of snap.cells || []) {
    const c = state.cells.get(k);
    if (!c) continue;
    c.letter = letter; c.locked = !!locked; c.fellOnce = !!fell;
  }
  for (const [id, v, r, h, j, s, hold, rab] of snap.words || []) {
    const w = state.wordById.get(id);
    if (!w) continue;
    Object.assign(w, { validated: !!v, riddleSolved: !!r, extraHintUsed: !!h, jumpsUsed: j || 0, stabilized: !!s, holdMs: hold || 0, rabbitDone: !!rab });
  }
  state.goldenEarned = (snap.goldenEarned || []).filter(i => state.golden[i]);
  Object.assign(state.stats, snap.stats || {});
  Object.assign(state.flags, snap.flags || {});
  if (snap.active && state.wordById.has(snap.active.wordId)) state.active = snap.active;
  return true;
}

export function wipe() {
  try { localStorage.removeItem(storageKey()); } catch { /* nada */ }
}
