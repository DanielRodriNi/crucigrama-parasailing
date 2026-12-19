// Teclado traicionero: tras una vocal, el cursor salta a una casilla vacía al azar de la palabra.
import { state } from '../state.js';
import { api } from '../api.js';
import { sfx } from '../fx/audio.js';
import { buzz } from '../fx/haptics.js';

const VOWELS = 'AEIOU';

export default {
  afterInput(ctx, params) {
    const { word, letter, index } = ctx;
    if (!VOWELS.includes(letter)) return;
    if (word.jumpsUsed >= (params.maxJumps ?? 6)) return;
    const empties = word.cells
      .map((k, i) => [state.cells.get(k), i])
      .filter(([c, i]) => i !== index && i !== ctx.nextIndex && !c.locked && !c.letter)
      .map(([, i]) => i);
    if (!empties.length) return;
    const j = empties[Math.floor(Math.random() * empties.length)];
    ctx.nextIndex = j;
    word.jumpsUsed++;
    state.stats.jumps++;
    sfx.ups();
    buzz(15);
    const target = state.cells.get(word.cells[j]).el;
    api.toast('¡Ups! El viento te empuja 🌬️', target.getBoundingClientRect());
    api.pulse([word.cells[j]], 'jumped', 600);
  },
};
