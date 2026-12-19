// Normaliza una tecla o texto a letras A-Z / Ñ en mayúsculas, sin tildes.
export function normalizeLetter(k) {
  if (!k || k.length !== 1) return null;
  const up = k.toUpperCase();
  if (up === 'Ñ') return 'Ñ';
  const base = up.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /^[A-Z]$/.test(base) ? base : null;
}

export function normalizeWord(s) {
  return s.toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'Ñ').replace(/[^A-ZÑ]/g, '');
}
