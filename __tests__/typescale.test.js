// Guarda de la escala tipográfica: las pantallas y componentes deben usar
// `size.xxx` (src/theme/typography.js) en vez de números sueltos para el texto.
// Los tamaños grandes (>= 22: números destacados e iconos) se dejan a propósito
// y ShareCard/ErrorBoundary tienen medidas propias.

const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');
const EXEMPT = ['ShareCard.js', 'ErrorBoundary.js'];

function files() {
  const out = [];
  for (const dir of ['screens', 'components']) {
    for (const f of fs.readdirSync(path.join(SRC, dir))) {
      if (f.endsWith('.js') && !EXEMPT.includes(f)) out.push(path.join(dir, f));
    }
  }
  return out;
}

describe('escala tipográfica', () => {
  it.each(files())('%s no usa tamaños de letra pequeños escritos a mano', (file) => {
    const src = fs.readFileSync(path.join(SRC, file), 'utf8');
    const literal = [...src.matchAll(/fontSize: *(\d+)/g)]
      .map((m) => Number(m[1]))
      .filter((n) => n < 22);
    expect(literal).toEqual([]);
  });

  it('la escala tiene los escalones esperados', () => {
    const { size } = require('../src/theme/typography');
    expect(Object.values(size)).toEqual([10, 11, 12, 13, 15, 17, 20, 28, 42, 54]);
  });
});
