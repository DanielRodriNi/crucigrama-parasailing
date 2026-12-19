// Comprueba la coherencia del tablero: node tests/layout.test.cjs
const fs = require('fs');
const path = require('path');
const p = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'puzzle.json'), 'utf8'));

const errors = [];
const cells = new Map(); // "r,c" -> { ch, H, V }
for (const w of p.words) {
  const [dr, dc] = w.dir === 'H' ? [0, 1] : [1, 0];
  [...w.answer].forEach((ch, i) => {
    const r = w.row + dr * i, c = w.col + dc * i, k = `${r},${c}`;
    if (r < 0 || c < 0 || r >= p.size.rows || c >= p.size.cols) errors.push(`${w.id} se sale del tablero en ${k}`);
    const cell = cells.get(k) || { ch, H: null, V: null };
    if (cell.ch !== ch) errors.push(`Cruce incoherente en ${k}: ${cell.ch} vs ${ch} (${w.id})`);
    if (cell[w.dir]) errors.push(`Dos palabras ${w.dir} en ${k}`);
    cell[w.dir] = w.id;
    cells.set(k, cell);
  });
}
// Adyacencias: dos casillas contiguas deben pertenecer a la misma palabra en esa dirección
for (const [k, cell] of cells) {
  const [r, c] = k.split(',').map(Number);
  const right = cells.get(`${r},${c + 1}`);
  if (right && (!cell.H || cell.H !== right.H)) errors.push(`Adyacencia horizontal indebida ${k}`);
  const down = cells.get(`${r + 1},${c}`);
  if (down && (!cell.V || cell.V !== down.V)) errors.push(`Adyacencia vertical indebida ${k}`);
}
// Conectividad
const keys = [...cells.keys()];
const seen = new Set([keys[0]]);
const stack = [keys[0]];
while (stack.length) {
  const [r, c] = stack.pop().split(',').map(Number);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = `${r + a},${c + b}`;
    if (cells.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
  }
}
if (seen.size !== cells.size) errors.push('El tablero no está conectado');
// Casillas doradas
const sortStr = s => [...s].sort().join('');
const goldLetters = p.golden.map(g => {
  const cell = cells.get(`${g.row},${g.col}`);
  if (!cell) errors.push(`Dorada fuera de casilla ${g.row},${g.col}`);
  else if (cell.ch !== g.letter) errors.push(`Dorada ${g.row},${g.col} es ${cell.ch}, no ${g.letter}`);
  return g.letter;
}).join('');
if (sortStr(goldLetters) !== sortStr(p.anagram.answer)) errors.push(`Doradas ${goldLetters} no forman ${p.anagram.answer}`);
if (new Set(p.golden.map(g => `${g.row},${g.col}`)).size !== p.golden.length) errors.push('Doradas repetidas');
for (const w of p.words) {
  const has = p.golden.some(g => { const c = cells.get(`${g.row},${g.col}`); return c && (c.H === w.id || c.V === w.id); });
  if (!has) errors.push(`${w.id} no aporta ninguna dorada`);
}
// Casillas que se come el conejo: ni cruces ni doradas, y deben ser L
for (const w of p.words.filter(x => x.mechanic?.type === 'rabbit')) {
  const [dr, dc] = w.dir === 'H' ? [0, 1] : [1, 0];
  for (const i of w.mechanic.params.eat) {
    const k = `${w.row + dr * i},${w.col + dc * i}`;
    const cell = cells.get(k);
    if (cell.ch !== 'L') errors.push(`Conejo: ${k} no es una L`);
    if (cell.H && cell.V) errors.push(`Conejo: ${k} es un cruce`);
    if (p.golden.some(g => `${g.row},${g.col}` === k)) errors.push(`Conejo: ${k} es dorada`);
  }
}
const crossings = [...cells.values()].filter(c => c.H && c.V).length;
if (errors.length) { console.error('✗ ' + errors.join('\n✗ ')); process.exit(1); }
console.log(`✓ Tablero OK: ${p.words.length} palabras, ${cells.size} casillas, ${crossings} cruces, doradas = ${p.anagram.answer}`);
