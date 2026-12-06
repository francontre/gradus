// Vigila la accesibilidad del color: el texto debe tener contraste suficiente (WCAG AA)
// sobre los fondos de CADA tema. Si alguien oscurece un color por estética, falla aquí.

import { PALETTES, ACCENTS, SEMANTIC } from '../src/theme/colors';

const channel = (v) => {
  v /= 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};
const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const AA = 4.5;
const BACKGROUNDS = ['black', 'surface', 'elevated'];

describe.each(Object.values(PALETTES))('contraste del tema $label', (palette) => {
  it.each(['textPrimary', 'textSecondary', 'textTertiary'])(
    '%s llega a 4.5 en todos los fondos',
    (key) => {
      BACKGROUNDS.forEach((bg) => {
        expect({ key, bg, ratio: contrast(palette[key], palette[bg]) >= AA }).toEqual({
          key,
          bg,
          ratio: true,
        });
      });
    },
  );

  it('mantiene la jerarquía: primario > secundario > terciario', () => {
    const r = (key) => contrast(palette[key], palette.surface);
    expect(r('textPrimary')).toBeGreaterThan(r('textSecondary'));
    expect(r('textSecondary')).toBeGreaterThan(r('textTertiary'));
  });

  it.each(Object.values(ACCENTS))('el acento $label se lee sobre el fondo', (accent) => {
    BACKGROUNDS.forEach((bg) =>
      expect(contrast(accent.accent, palette[bg])).toBeGreaterThanOrEqual(AA),
    );
  });

  it.each(['success', 'warning', 'danger'])('el color %s se lee sobre el fondo', (key) => {
    BACKGROUNDS.forEach((bg) =>
      expect(contrast(SEMANTIC[key], palette[bg])).toBeGreaterThanOrEqual(AA),
    );
  });
});

describe('texto sobre botones de acento', () => {
  it.each(Object.values(ACCENTS))('texto negro sobre $label', (accent) => {
    expect(contrast('#000000', accent.accent)).toBeGreaterThanOrEqual(AA);
  });
});
