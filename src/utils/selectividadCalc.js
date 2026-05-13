// src/utils/selectividadCalc.js

/**
 * CÁLCULO DE NOTA DE ACCESO A LA UNIVERSIDAD (EBAU / EvAU)
 *
 * Fórmula oficial española:
 *
 * Nota de Acceso = 0.6 × NMB + 0.4 × Nota_Fase_General
 *   — NMB: Nota Media de Bachillerato (0–10)
 *   — Fase General: media de 4 exámenes (0–10)
 *   — Nota de Acceso máxima: 10
 *   — Mínimo para acceder: 5
 *
 * Nota de Admisión = Nota de Acceso + α × MatFaseEsp1 + β × MatFaseEsp2
 *   — α y β: coeficientes de ponderación (0.1 o 0.2 según universidad y grado)
 *   — Fase Específica: hasta 2 materias optativas
 *   — Nota de Admisión máxima: 14
 */

/**
 * Calcula la media de la Fase General.
 * @param {Array} exams - Array de notas (null si no introducida)
 */
export const calcFaseGeneralMedia = (exams) => {
  const graded = exams.filter(e => e !== null && e !== undefined && e !== '');
  if (graded.length === 0) return null;
  const sum = graded.reduce((s, e) => s + parseFloat(e), 0);
  return parseFloat((sum / graded.length).toFixed(4));
};

/**
 * Calcula la Nota de Acceso.
 * @param {number|null} nmb         - Nota Media de Bachillerato
 * @param {number|null} faseGeneral - Media de la Fase General
 */
export const calcNotaAcceso = (nmb, faseGeneral) => {
  if (nmb === null || faseGeneral === null) return null;
  const result = 0.6 * nmb + 0.4 * faseGeneral;
  return parseFloat(Math.min(result, 10).toFixed(4));
};

/**
 * Calcula la Nota de Admisión.
 * @param {number|null} notaAcceso  - Nota de Acceso (0–10)
 * @param {Array}       faseEsp     - [{ grade, alpha }, { grade, alpha }] hasta 2 materias
 */
export const calcNotaAdmision = (notaAcceso, faseEsp) => {
  if (notaAcceso === null) return null;
  const bonus = faseEsp.reduce((sum, m) => {
    if (m.grade === null || m.grade === undefined || m.grade === '') return sum;
    return sum + (parseFloat(m.alpha) * parseFloat(m.grade));
  }, 0);
  const result = notaAcceso + bonus;
  return parseFloat(Math.min(result, 14).toFixed(4));
};

/**
 * Nota mínima necesaria en la Fase General para llegar a nota de acceso 5.
 * @param {number|null} nmb - Nota Media de Bachillerato
 */
export const minFaseGeneralToPass = (nmb) => {
  if (nmb === null) return null;
  // 5 = 0.6 × nmb + 0.4 × x  →  x = (5 - 0.6×nmb) / 0.4
  const needed = (5 - 0.6 * nmb) / 0.4;
  if (needed <= 0)  return 0;
  if (needed > 10)  return null; // imposible
  return parseFloat(needed.toFixed(2));
};

/**
 * Nota mínima necesaria en la Fase General para alcanzar una nota de acceso objetivo.
 * @param {number|null} nmb      - Nota Media de Bachillerato
 * @param {number}      objetivo - Nota de acceso objetivo
 */
export const minFaseGeneralForObjective = (nmb, objetivo) => {
  if (nmb === null) return null;
  const needed = (objetivo - 0.6 * nmb) / 0.4;
  if (needed <= 0)  return 0;
  if (needed > 10)  return null;
  return parseFloat(needed.toFixed(2));
};

/**
 * Comprueba si la nota de admisión supera la nota de corte.
 */
export const superaCorte = (notaAdmision, notaCorte) => {
  if (notaAdmision === null || notaCorte === null) return null;
  return notaAdmision >= notaCorte;
};