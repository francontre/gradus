// __tests__/gradeCalc.test.js

import {
  calcCurrentGrade,
  calcNeededGrade,
  calcNeededForMH,
  getGradeColor,
  passThreshold,
  getMaxGrade,
  isPass,
} from '../src/utils/gradeCalc';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const part = (grade, weight) => ({ grade, weight });
const pending = (weight) => ({ grade: null, weight });

const mockPalette = {
  success:     '#4ADE80',
  warning:     '#F59E0B',
  danger:      '#F87171',
  textPrimary: '#EFEFE9',
};

// ─── passThreshold ────────────────────────────────────────────────────────────

describe('passThreshold', () => {
  test('escala 10 → 5',   () => expect(passThreshold('10')).toBe(5));
  test('escala 100 → 50', () => expect(passThreshold('100')).toBe(50));
  test('sin escala → 5',  () => expect(passThreshold()).toBe(5));
});

// ─── getMaxGrade ──────────────────────────────────────────────────────────────

describe('getMaxGrade', () => {
  test('escala 10 → 10',   () => expect(getMaxGrade('10')).toBe(10));
  test('escala 100 → 100', () => expect(getMaxGrade('100')).toBe(100));
});

// ─── calcCurrentGrade ─────────────────────────────────────────────────────────

describe('calcCurrentGrade — promedio simple (weighted=false)', () => {
  test('sin notas → null', () => {
    expect(calcCurrentGrade([pending(50), pending(50)], false)).toBeNull();
  });

  test('una nota → esa nota', () => {
    expect(calcCurrentGrade([part(7, 60), pending(40)], false)).toBe(7);
  });

  test('dos notas iguales → esa nota', () => {
    expect(calcCurrentGrade([part(6, 50), part(6, 50)], false)).toBe(6);
  });

  test('dos notas distintas → media simple', () => {
    expect(calcCurrentGrade([part(4, 50), part(8, 50)], false)).toBe(6);
  });

  test('ignora el peso en modo promedio', () => {
    // 4 con peso 10% y 8 con peso 90% → media simple es (4+8)/2 = 6, no 7.6
    expect(calcCurrentGrade([part(4, 10), part(8, 90)], false)).toBe(6);
  });

  test('tres partes, una pendiente → media de las dos introducidas', () => {
    expect(calcCurrentGrade([part(5, 33), part(9, 33), pending(34)], false)).toBe(7);
  });
});

describe('calcCurrentGrade — ponderado (weighted=true)', () => {
  test('sin notas → null', () => {
    expect(calcCurrentGrade([pending(60), pending(40)], true)).toBeNull();
  });

  test('una parte al 100% → contribución directa', () => {
    expect(calcCurrentGrade([part(7, 100)], true)).toBe(7);
  });

  test('60/40 con notas distintas → contribución ponderada', () => {
    // 8×0.6 + 6×0.4 = 4.8 + 2.4 = 7.2
    expect(calcCurrentGrade([part(8, 60), part(6, 40)], true)).toBe(7.2);
  });

  test('parte pendiente no suma', () => {
    // Solo 8×0.6 = 4.8 acumulado
    expect(calcCurrentGrade([part(8, 60), pending(40)], true)).toBe(4.8);
  });

  test('escala 100: nota grande ponderada', () => {
    // 75×0.6 + 50×0.4 = 45 + 20 = 65
    expect(calcCurrentGrade([part(75, 60), part(50, 40)], true)).toBe(65);
  });
});

// ─── calcNeededGrade ──────────────────────────────────────────────────────────

describe('calcNeededGrade — promedio simple', () => {
  const scale = '10';

  test('objetivo ya alcanzado → achieved true', () => {
    const parts  = [part(8, 50), part(8, 50)];
    const result = calcNeededGrade(parts, 7, scale, false);
    expect(result.achieved).toBe(true);
    expect(result.impossible).toBe(false);
  });

  test('objetivo imposible → impossible true', () => {
    // Con 2/3, 0/10 ya es imposible para objetivo 9
    const parts  = [part(0, 33), part(0, 33), pending(34)];
    const result = calcNeededGrade(parts, 9, scale, false);
    expect(result.impossible).toBe(true);
  });

  test('calcula nota necesaria correctamente', () => {
    // Objetivo 7, 3 partes, 2 con 6 → necesito (7×3 - 12) / 1 = 9
    const parts  = [part(6, 33), part(6, 33), pending(34)];
    const result = calcNeededGrade(parts, 7, scale, false);
    expect(result.needed).toBe(9);
    expect(result.pendingCount).toBe(1);
  });

  test('sin partes pendientes y media baja → impossible', () => {
    const parts  = [part(4, 50), part(4, 50)];
    const result = calcNeededGrade(parts, 5, scale, false);
    expect(result.impossible).toBe(true);
    expect(result.needed).toBeNull();
  });
});

describe('calcNeededGrade — ponderado', () => {
  const scale = '10';

  test('peso restante 0 y objetivo alcanzado → achieved', () => {
    const parts  = [part(8, 60), part(7, 40)];
    // 8×0.6 + 7×0.4 = 4.8 + 2.8 = 7.6 ≥ 7
    const result = calcNeededGrade(parts, 7, scale, true);
    expect(result.achieved).toBe(true);
  });

  test('peso restante 0 y objetivo no alcanzado → impossible', () => {
    const parts  = [part(4, 60), part(4, 40)];
    const result = calcNeededGrade(parts, 5, scale, true);
    expect(result.impossible).toBe(true);
  });

  test('calcula nota necesaria en peso restante', () => {
    // Tengo 6×0.6 = 3.6 acumulado. Necesito 5 total. Queda 40%.
    // needed = (5 - 3.6) / 0.4 = 3.5
    const parts  = [part(6, 60), pending(40)];
    const result = calcNeededGrade(parts, 5, scale, true);
    expect(result.needed).toBe(3.5);
    expect(result.remainingWeight).toBe(40);
  });

  test('nota necesaria > maxGrade → impossible', () => {
    // Tengo 0×0.90 = 0. Necesito 9 total. Queda 10%.
    // needed = 9 / 0.1 = 90 > 10
    const parts  = [part(0, 90), pending(10)];
    const result = calcNeededGrade(parts, 9, scale, true);
    expect(result.impossible).toBe(true);
  });

  test('escala 100 — nota necesaria correcta', () => {
    // 60×0.6 = 36. Necesito 50. Queda 40%.
    // needed = (50 - 36) / 0.4 = 35
    const parts  = [part(60, 60), pending(40)];
    const result = calcNeededGrade(parts, 50, '100', true);
    expect(result.needed).toBe(35);
  });
});

// ─── calcNeededForMH ─────────────────────────────────────────────────────────

describe('calcNeededForMH', () => {
  test('escala 10: umbral MH = 9', () => {
    const parts  = [part(9.5, 60), pending(40)];
    const result = calcNeededForMH(parts, '10');
    // needed = (9 - 9.5×0.6) / 0.4 = (9 - 5.7) / 0.4 = 8.25
    expect(result.needed).toBe(8.25);
  });

  test('escala 100: umbral MH = 90', () => {
    const parts  = [part(95, 60), pending(40)];
    const result = calcNeededForMH(parts, '100');
    // needed = (90 - 95×0.6) / 0.4 = (90 - 57) / 0.4 = 82.5
    expect(result.needed).toBe(82.5);
  });

  test('MH ya alcanzada → achieved', () => {
    const parts  = [part(9.5, 60), part(9.5, 40)];
    const result = calcNeededForMH(parts, '10');
    expect(result.achieved).toBe(true);
  });
});

// ─── getGradeColor ────────────────────────────────────────────────────────────

describe('getGradeColor', () => {
  test('null → success',         () => expect(getGradeColor(null, mockPalette, 10)).toBe(mockPalette.success));
  test('0 → success (logrado)',  () => expect(getGradeColor(0, mockPalette, 10)).toBe(mockPalette.success));
  test('>maxGrade → danger',     () => expect(getGradeColor(11, mockPalette, 10)).toBe(mockPalette.danger));
  test('≤50% → success',         () => expect(getGradeColor(5, mockPalette, 10)).toBe(mockPalette.success));
  test('≤75% → warning',         () => expect(getGradeColor(7, mockPalette, 10)).toBe(mockPalette.warning));
  test('>75% → textPrimary',     () => expect(getGradeColor(8, mockPalette, 10)).toBe(mockPalette.textPrimary));
});

// ─── isPass ──────────────────────────────────────────────────────────────────

describe('isPass', () => {
  test('null → false',                    () => expect(isPass(null)).toBe(false));
  test('4.9 en escala 10 → false',        () => expect(isPass(4.9, '10')).toBe(false));
  test('5 en escala 10 → true',           () => expect(isPass(5, '10')).toBe(true));
  test('49 en escala 100 → false',        () => expect(isPass(49, '100')).toBe(false));
  test('50 en escala 100 → true',         () => expect(isPass(50, '100')).toBe(true));
  test('sin escala, 5 → true (default)',  () => expect(isPass(5)).toBe(true));
});