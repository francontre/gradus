// src/theme/palette.js
// Paleta "viva": cada lectura (palette.accent, palette.black...) devuelve el
// color del tema ACTIVO en ese momento. Las pantallas siguen escribiendo
// `palette.xxx` como siempre; ThemeProvider actualiza los colores al cambiar
// de tema (ver setCurrentColors).

import { buildColors } from './colors';

let current = buildColors();
let version = 0;

export function setCurrentColors(colors) {
  current = colors;
  version += 1;
}

// Número que sube cada vez que cambia el tema (lo usa themedStyles).
export function getThemeVersion() {
  return version;
}

const palette = new Proxy(
  {},
  {
    get: (_target, key) => current[key],
    has: (_target, key) => key in current,
    ownKeys: () => Reflect.ownKeys(current),
    getOwnPropertyDescriptor: (_target, key) => {
      if (!(key in current)) return undefined;
      return { value: current[key], enumerable: true, configurable: true, writable: false };
    },
  },
);

export default palette;
