// ─────────────────────────────────────────────
// GRADUS · Theme System v3
// Paletas base + accents intercambiables
// Importar siempre a través de useTheme(),
// NO importar COLORS directamente en pantallas.
// ─────────────────────────────────────────────

// ── Paletas de fondo ─────────────────────────
// Contraste del texto (WCAG AA = 4.5): textSecondary >= 6.5 y textTertiary >= 4.7 sobre
// el fondo más claro (elevated), así que pasan sobre black, surface y elevated.
// __tests__/contrast.test.js lo vigila.
export const PALETTES = {
  darkOLED: {
    id: 'darkOLED',
    label: 'Dark OLED',
    black: '#000000',
    surface: '#0D0D0D',
    elevated: '#1A1A1A',
    border: 'rgba(255,255,255,0.07)',
    borderStrong: 'rgba(255,255,255,0.13)',
    textPrimary: '#EFEFE9',
    textSecondary: '#9E9EA2',
    textTertiary: '#84848F',
    preview: ['#000000', '#0D0D0D', '#1A1A1A'],
  },
  navy: {
    id: 'navy',
    label: 'Navy',
    black: '#020818',
    surface: '#08112A',
    elevated: '#101E3F',
    border: 'rgba(100,150,255,0.10)',
    borderStrong: 'rgba(100,150,255,0.20)',
    textPrimary: '#E8EEFF',
    textSecondary: '#98A3C3',
    textTertiary: '#7C87BF',
    preview: ['#020818', '#08112A', '#101E3F'],
  },
  espresso: {
    id: 'espresso',
    label: 'Espresso',
    black: '#0A0500',
    surface: '#160D00',
    elevated: '#231500',
    border: 'rgba(255,180,80,0.08)',
    borderStrong: 'rgba(255,180,80,0.16)',
    textPrimary: '#F5EEE0',
    textSecondary: '#AE988B',
    textTertiary: '#A47C47',
    preview: ['#0A0500', '#160D00', '#231500'],
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    black: '#010A04',
    surface: '#071410',
    elevated: '#0E231C',
    border: 'rgba(80,200,130,0.08)',
    borderStrong: 'rgba(80,200,130,0.16)',
    textPrimary: '#E4F0E8',
    textSecondary: '#87AB9C',
    textTertiary: '#569772',
    preview: ['#010A04', '#071410', '#0E231C'],
  },
};

// ── Accents intercambiables ───────────────────
export const ACCENTS = {
  lavender: {
    id: 'lavender',
    label: 'Lavanda',
    accent: '#C8C6F0',
    accentDim: 'rgba(200,198,240,0.12)',
    hex: '#C8C6F0',
  },
  mint: {
    id: 'mint',
    label: 'Menta',
    accent: '#6EE7B7',
    accentDim: 'rgba(110,231,183,0.12)',
    hex: '#6EE7B7',
  },
  coral: {
    id: 'coral',
    label: 'Coral',
    accent: '#FCA5A5',
    accentDim: 'rgba(252,165,165,0.12)',
    hex: '#FCA5A5',
  },
  sky: {
    id: 'sky',
    label: 'Cielo',
    accent: '#93C5FD',
    accentDim: 'rgba(147,197,253,0.12)',
    hex: '#93C5FD',
  },
  gold: {
    id: 'gold',
    label: 'Oro',
    accent: '#FCD34D',
    accentDim: 'rgba(252,211,77,0.12)',
    hex: '#FCD34D',
  },
};

// ── Semánticos (siempre fijos, no cambian con el tema) ──
export const SEMANTIC = {
  success: '#4ADE80',
  successDim: 'rgba(74,222,128,0.10)',
  warning: '#F59E0B',
  warningDim: 'rgba(245,158,11,0.10)',
  danger: '#F87171',
  dangerDim: 'rgba(248,113,113,0.10)',
  white: '#FFFFFF',
};

// ── Builder: combina paleta + accent + semánticos ──
export function buildColors(paletteId = 'darkOLED', accentId = 'lavender') {
  const p = PALETTES[paletteId] ?? PALETTES.darkOLED;
  const a = ACCENTS[accentId] ?? ACCENTS.lavender;
  return {
    // Paleta
    black: p.black,
    surface: p.surface,
    elevated: p.elevated,
    border: p.border,
    borderStrong: p.borderStrong,
    textPrimary: p.textPrimary,
    textSecondary: p.textSecondary,
    textTertiary: p.textTertiary,
    // Accent
    accent: a.accent,
    accentDim: a.accentDim,
    // Semánticos
    ...SEMANTIC,
  };
}

// ── Fallback estático (retrocompatibilidad temporal) ──
// Úsalo SOLO en archivos que aún no migraron a useTheme()
export const COLORS = buildColors('darkOLED', 'lavender');
export default COLORS;
