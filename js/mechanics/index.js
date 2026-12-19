// Registro de mecánicas de troleo. Cada una expone hooks opcionales:
// onWordFocus(ctx), beforeInput(ctx) (puede poner ctx.consumed = true),
// afterInput(ctx) (puede cambiar ctx.nextIndex), renderClue(ctx).
import riddle from './riddle.js';
import gravity from './gravity.js';
import treacherous from './treacherous.js';
import unstableClue from './unstableClue.js';

const registry = { riddle, gravity, treacherous, unstableClue };

export function runHook(word, name, ctx) {
  const type = word?.mechanic?.type;
  const m = type && registry[type];
  if (m && typeof m[name] === 'function') m[name](ctx, word.mechanic.params || {});
}
