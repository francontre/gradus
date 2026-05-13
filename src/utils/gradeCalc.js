// src/utils/gradeCalc.js

export const getMaxGrade = (scale) => scale === '100' ? 100 : 10;
export const passThreshold = (scale = '10') => scale === '100' ? 50 : 5;

/**
 * Calcula la nota actual según el modo de evaluación.
 *
 * Modo PONDERADO (universidad/FP con porcentajes):
 *   Suma la contribución real de cada parte: nota × (peso/100)
 *   Refleja cuántos puntos llevas acumulados sobre la nota final.
 *
 * Modo PROMEDIO (resto de niveles):
 *   Media simple de las notas introducidas hasta ahora.
 *   Refleja tu nota media actual, independientemente del peso.
 */
export const calcCurrentGrade = (parts, weighted = false) => {
  const graded = parts.filter(p => p.grade !== null && p.grade !== undefined);
  if (graded.length === 0) return null;

  if (weighted) {
    // Suma de contribuciones ponderadas
    const contribution = graded.reduce(
      (sum, p) => sum + (p.grade * (p.weight / 100)), 0
    );
    return parseFloat(contribution.toFixed(2));
  } else {
    // Promedio simple
    const sum = graded.reduce((s, p) => s + p.grade, 0);
    return parseFloat((sum / graded.length).toFixed(2));
  }
};

/**
 * Calcula la nota mínima necesaria en las partes pendientes
 * para alcanzar el objetivo.
 *
 * Modo PONDERADO: usa los pesos para el cálculo.
 * Modo PROMEDIO: calcula qué media necesitas en las partes que quedan.
 */
export const calcNeededGrade = (parts, objective, scale = '10', weighted = false) => {
  const maxGrade = getMaxGrade(scale);
  const graded   = parts.filter(p => p.grade !== null && p.grade !== undefined);
  const pending  = parts.filter(p => p.grade === null || p.grade === undefined);

  if (weighted) {
    // ── Modo ponderado ──────────────────────────────────────────
    const currentContribution = graded.reduce(
      (sum, p) => sum + (p.grade * (p.weight / 100)), 0
    );
    const remainingWeight = pending.reduce((sum, p) => sum + p.weight, 0);

    if (remainingWeight === 0) {
      return {
        needed:              null,
        achieved:            currentContribution >= objective,
        impossible:          currentContribution < objective,
        currentContribution: parseFloat(currentContribution.toFixed(2)),
        remainingWeight:     0,
        weighted:            true,
      };
    }

    const needed = (objective - currentContribution) / (remainingWeight / 100);

    return {
      needed:              parseFloat(needed.toFixed(2)),
      achieved:            needed <= 0,
      impossible:          needed > maxGrade,
      currentContribution: parseFloat(currentContribution.toFixed(2)),
      remainingWeight:     parseFloat(remainingWeight.toFixed(2)),
      weighted:            true,
    };

  } else {
    // ── Modo promedio simple ────────────────────────────────────
    const totalParts   = parts.length;
    const gradedCount  = graded.length;
    const pendingCount = pending.length;
    const currentSum   = graded.reduce((sum, p) => sum + p.grade, 0);

    if (pendingCount === 0) {
      const currentAvg = gradedCount > 0 ? currentSum / gradedCount : 0;
      return {
        needed:          null,
        achieved:        currentAvg >= objective,
        impossible:      currentAvg < objective,
        currentSum:      parseFloat(currentSum.toFixed(2)),
        pendingCount:    0,
        weighted:        false,
      };
    }

    // Media necesaria en las partes pendientes:
    // (objetivo × total - suma_actual) / pendientes
    const needed = (objective * totalParts - currentSum) / pendingCount;

    return {
      needed:       parseFloat(needed.toFixed(2)),
      achieved:     needed <= 0,
      impossible:   needed > maxGrade,
      currentSum:   parseFloat(currentSum.toFixed(2)),
      pendingCount,
      weighted:     false,
    };
  }
};

/**
 * Nota necesaria para Matrícula de Honor (solo universidad ponderada).
 */
export const calcNeededForMH = (parts, scale = '10') => {
  const mhThreshold = scale === '100' ? 90 : 9;
  return calcNeededGrade(parts, mhThreshold, scale, true);
};

export const calcProgress = (parts, objective, weighted = false) => {
  const current = calcCurrentGrade(parts, weighted);
  if (current === null || objective === 0) return 0;
  return Math.min(current / objective, 1);
};

export const getGradeColor = (needed, palette, maxGrade = 10) => {
  if (needed === null)           return palette.success;
  if (needed <= 0)               return palette.success;
  if (needed > maxGrade)         return palette.danger;
  if (needed <= maxGrade * 0.5)  return palette.success;
  if (needed <= maxGrade * 0.75) return palette.warning;
  return palette.textPrimary;
};

export const isPass = (grade, scale = '10') => {
  if (grade === null || grade === undefined) return false;
  return scale === '100' ? grade >= 50 : grade >= 5;
};