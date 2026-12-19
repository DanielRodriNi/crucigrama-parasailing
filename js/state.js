import { normalizeWord } from './validate.js';

export const state = {
  puzzle: null,
  cells: new Map(),      // "r,c" -> celda
  words: [],             // ordenadas por número
  wordById: new Map(),
  golden: [],            // [{ key, letter, idx }]
  goldenEarned: [],      // índices de golden en orden de obtención
  active: { wordId: null, index: 0 },
  screen: 'game',        // game | anagram | finale
  zoom: 'width',         // width | fit
  stats: { startedAt: 0, finishedAt: 0, hintsUsed: 0, drops: 0, catches: 0, jumps: 0, riddleFails: 0, anagramTries: 0 },
  flags: { introSeen: false, anagramSolved: false },
  ui: { modalOpen: 0, falling: 0, busy: 0 },
};

export const key = (r, c) => `${r},${c}`;

export function initState(puzzle) {
  state.puzzle = puzzle;
  for (const w of puzzle.words) {
    const word = {
      ...w,
      answer: normalizeWord(w.answer),
      cells: [],
      validated: false, riddleSolved: false, extraHintUsed: false,
      jumpsUsed: 0, stabilized: false, holdMs: 0, rabbitDone: false,
    };
    const [dr, dc] = w.dir === 'H' ? [0, 1] : [1, 0];
    for (let i = 0; i < word.answer.length; i++) {
      const r = w.row + dr * i, c = w.col + dc * i, k = key(r, c);
      let cell = state.cells.get(k);
      if (!cell) {
        cell = { key: k, r, c, answer: word.answer[i], letter: '', locked: false, fellOnce: false, golden: null, words: {}, number: null, el: null };
        state.cells.set(k, cell);
      } else if (cell.answer !== word.answer[i]) {
        throw new Error(`Cruce incoherente en ${k}`);
      }
      cell.words[w.dir] = w.id;
      word.cells.push(k);
    }
    state.words.push(word);
    state.wordById.set(word.id, word);
  }
  // Numeración clásica: orden de lectura de las casillas que inician palabra
  const starts = [...new Set(state.words.map(w => w.cells[0]))]
    .map(k => state.cells.get(k))
    .sort((a, b) => a.r - b.r || a.c - b.c);
  starts.forEach((cell, i) => { cell.number = i + 1; });
  for (const w of state.words) w.number = state.cells.get(w.cells[0]).number;
  state.words.sort((a, b) => a.number - b.number || (a.dir === 'H' ? -1 : 1));

  puzzle.golden.forEach((g, i) => {
    const k = key(g.row, g.col);
    const cell = state.cells.get(k);
    if (!cell || cell.answer !== g.letter) throw new Error(`Casilla dorada incorrecta en ${k}`);
    cell.golden = i;
    state.golden.push({ key: k, letter: g.letter, idx: i });
  });
}
