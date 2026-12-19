// Registro de mecánicas de troleo. Cada una expone hooks opcionales:
// onWordFocus(ctx), beforeInput(ctx) (puede poner ctx.consumed = true),
// afterInput(ctx) (puede cambiar ctx.nextIndex), renderClue(ctx),
// beforeValidate(ctx) (puede poner ctx.cancel = true para no validar todavía).
import riddle from './riddle.js';
import gravity from './gravity.js';
import treacherous from './treacherous.js';
import unstableClue from './unstableClue.js';
import rabbit from './rabbit.js';

const registry = { riddle, gravity, treacherous, unstableClue, rabbit };

export function runHook(word, name, ctx) {
  const type = word?.mechanic?.type;
  const m = type && registry[type];
  if (m && typeof m[name] === 'function') m[name](ctx, word.mechanic.params || {});
}
