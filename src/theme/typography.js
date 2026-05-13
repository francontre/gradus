// src/theme/typography.js
// ─────────────────────────────────────────────
// GRADUS · Typography System v3
// Sistema de tokens tipográficos basado en
// fuentes del sistema (SF Pro en iOS, Roboto en
// Android). Sin dependencias extra, compatible
// 100% con Expo Go.
// ─────────────────────────────────────────────

import { Platform } from 'react-native';

// ── Pesos ────────────────────────────────────
// En React Native, fontWeight es la forma
// correcta de variar el peso con fuentes del
// sistema. fontFamily solo se necesita si se
// cargan fuentes personalizadas.
export const weight = {
  regular:  '400',
  medium:   '500',
  semibold: '600',
  bold:     '700',
};

// ── Familias (futura expansión con EAS Build) ─
// Cuando se compile con EAS, cambiar aquí y
// todos los tokens lo heredan automáticamente.
export const family = {
  sans: Platform.select({
    ios:     'System',   // SF Pro
    android: 'Roboto',
    default: 'System',
  }),
};

// ── Escala de tamaños ─────────────────────────
export const size = {
  micro:   10,   // etiquetas de sección, badges internos
  tiny:    11,   // labels uppercase, subtítulos de stat
  caption: 12,   // metadata, fechas, porcentajes
  small:   13,   // texto secundario, comentarios
  body:    15,   // cuerpo principal, filas de ajuste
  title:   17,   // títulos de cabecera
  large:   20,   // números medianos (notas en tarjeta)
  xlarge:  28,   // stats principales
  display: 42,   // nota grande en detalle
  hero:    54,   // nota hero en SummaryCard
};

// ── Espaciado entre letras ────────────────────
export const tracking = {
  tight:   -1.5,  // display/hero — números grandes
  snug:    -0.5,  // títulos
  normal:   0,
  wide:     0.3,  // body secundario
  wider:    0.8,  // labels uppercase
  widest:   1.4,  // sección labels (APARIENCIA, RESUMEN…)
};

// ── Altura de línea ───────────────────────────
export const leading = {
  none:   1,
  tight:  1.2,
  snug:   1.35,
  normal: 1.5,
  relaxed: 1.65,
};

// ── Tokens compuestos ─────────────────────────
// Listos para usar en StyleSheet como spread:
// fontSize: TYPE.hero.fontSize, etc.
// O directamente: style={TYPE.hero}

export const TYPE = {

  // Números hero (nota en SummaryCard)
  hero: {
    fontSize:      size.hero,
    fontWeight:    weight.bold,
    letterSpacing: tracking.tight,
    lineHeight:    size.hero,
  },

  // Números display (stats grandes)
  display: {
    fontSize:      size.display,
    fontWeight:    weight.bold,
    letterSpacing: tracking.tight,
    lineHeight:    size.display * 1.1,
  },

  // Números XL (media en dashboard, stats)
  statValue: {
    fontSize:      size.xlarge,
    fontWeight:    weight.bold,
    letterSpacing: tracking.snug,
    lineHeight:    size.xlarge * 1.1,
  },

  // Número mediano (nota en tarjeta de dashboard)
  gradeCard: {
    fontSize:      size.large,
    fontWeight:    weight.bold,
    letterSpacing: -1.0,
  },

  // Cabeceras de pantalla
  heading: {
    fontSize:      size.title,
    fontWeight:    weight.semibold,
    letterSpacing: -0.3,
  },

  // Nombre de asignatura en detalle
  subjectTitle: {
    fontSize:      32,
    fontWeight:    weight.semibold,
    letterSpacing: -0.8,
  },

  // Nombre de asignatura en tarjeta
  subjectCard: {
    fontSize:      size.body,
    fontWeight:    weight.semibold,
    letterSpacing: -0.3,
  },

  // Cuerpo principal
  body: {
    fontSize:      size.body,
    fontWeight:    weight.regular,
    letterSpacing: tracking.normal,
    lineHeight:    size.body * leading.normal,
  },

  // Texto secundario
  bodySecondary: {
    fontSize:      size.small,
    fontWeight:    weight.regular,
    letterSpacing: tracking.normal,
    lineHeight:    size.small * leading.relaxed,
  },

  // Caption / metadata
  caption: {
    fontSize:      size.caption,
    fontWeight:    weight.regular,
    letterSpacing: tracking.wide,
    lineHeight:    size.caption * leading.snug,
  },

  // Label de sección (APARIENCIA, RESUMEN, etc.)
  sectionLabel: {
    fontSize:      size.tiny,
    fontWeight:    weight.semibold,
    letterSpacing: tracking.widest,
    textTransform: 'uppercase',
  },

  // Label micro (badges, tags internos)
  microLabel: {
    fontSize:      size.micro,
    fontWeight:    weight.semibold,
    letterSpacing: tracking.widest,
    textTransform: 'uppercase',
  },

  // Nota necesaria inline
  neededValue: {
    fontSize:      size.large,
    fontWeight:    weight.bold,
    letterSpacing: -0.5,
  },

  // Contribución de parte ("+2.30 pts")
  contrib: {
    fontSize:      size.tiny,
    fontWeight:    weight.regular,
    letterSpacing: tracking.normal,
  },
};

// ── Export default para compatibilidad ────────
export default TYPE;