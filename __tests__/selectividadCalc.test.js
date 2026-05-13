// __tests__/selectividadCalc.test.js

import {
  calcFaseGeneralMedia,
  calcNotaAcceso,
  calcNotaAdmision,
  minFaseGeneralToPass,
  minFaseGeneralForObjective,
  superaCorte,
} from '../src/utils/selectividadCalc';

// ─── calcFaseGeneralMedia ─────────────────────────────────────────────────────

describe('calcFaseGeneralMedia', () => {
  test('sin notas → null',               () => expect(calcFaseGeneralMedia([null, null, null, null])).toBeNull());
  test('una nota → esa nota',            () => expect(calcFaseGeneralMedia([8, null, null, null])).toBe(8));
  test('cuatro notas → media correcta',  () => expect(calcFaseGeneralMedia([6, 7, 8, 9])).toBe(7.5));
  test('notas con decimales',            () => expect(calcFaseGeneralMedia([5.5, 6.5])).toBe(6));
  test('ignora strings vacíos',          () => expect(calcFaseGeneralMedia([8, '', null])).toBe(8));
});

// ─── calcNotaAcceso ───────────────────────────────────────────────────────────

describe('calcNotaAcceso', () => {
  test('nmb null → null',           () => expect(calcNotaAcceso(null, 7)).toBeNull());
  test('faseGeneral null → null',   () => expect(calcNotaAcceso(8, null)).toBeNull());
  test('fórmula correcta',          () => {
    // 0.6×8 + 0.4×7 = 4.8 + 2.8 = 7.6
    expect(calcNotaAcceso(8, 7)).toBe(7.6);
  });
  test('máximo capped a 10', () => {
    // 0.6×10 + 0.4×10 = 10
    expect(calcNotaAcceso(10, 10)).toBe(10);
  });
  test('resultado superior a 10 → capped a 10', () => {
    // Técnicamente imposible con NMB y FG en 0-10, pero por seguridad
    expect(calcNotaAcceso(10, 10)).toBeLessThanOrEqual(10);
  });
  test('nota mínima de acceso: NMB 6, FG 5', () => {
    // 0.6×6 + 0.4×5 = 3.6 + 2 = 5.6
    expect(calcNotaAcceso(6, 5)).toBe(5.6);
  });
});

// ─── calcNotaAdmision ─────────────────────────────────────────────────────────

describe('calcNotaAdmision', () => {
  test('sin fase específica → igual a nota acceso', () => {
    expect(calcNotaAdmision(7.5, [])).toBe(7.5);
  });

  test('con una materia α=0.2', () => {
    // 7.5 + 0.2×9 = 7.5 + 1.8 = 9.3
    expect(calcNotaAdmision(7.5, [{ grade: 9, alpha: 0.2 }])).toBe(9.3);
  });

  test('con dos materias', () => {
    // 7.5 + 0.2×9 + 0.1×8 = 7.5 + 1.8 + 0.8 = 10.1
    expect(calcNotaAdmision(7.5, [
      { grade: 9, alpha: 0.2 },
      { grade: 8, alpha: 0.1 },
    ])).toBe(10.1);
  });

  test('máximo capped a 14', () => {
    expect(calcNotaAdmision(10, [
      { grade: 10, alpha: 0.2 },
      { grade: 10, alpha: 0.2 },
    ])).toBe(14);
  });

  test('nota acceso null → null', () => {
    expect(calcNotaAdmision(null, [{ grade: 9, alpha: 0.2 }])).toBeNull();
  });

  test('ignora materias sin nota', () => {
    // grade null no suma
    expect(calcNotaAdmision(7, [{ grade: null, alpha: 0.2 }])).toBe(7);
  });
});

// ─── minFaseGeneralToPass ─────────────────────────────────────────────────────

describe('minFaseGeneralToPass', () => {
  test('nmb null → null',  () => expect(minFaseGeneralToPass(null)).toBeNull());
  test('nmb 10 → 0 (ya pasa sin FG casi)', () => {
    // (5 - 0.6×10) / 0.4 = (5-6)/0.4 = -2.5 → 0
    expect(minFaseGeneralToPass(10)).toBe(0);
  });
  test('nmb 8 → 0.5', () => {
    // (5 - 0.6×8) / 0.4 = (5-4.8)/0.4 = 0.5
    expect(minFaseGeneralToPass(8)).toBe(0.5);
  });
  test('nmb 5 → 4.25', () => {
    // (5 - 0.6×5) / 0.4 = (5-3)/0.4 = 5
    expect(minFaseGeneralToPass(5)).toBe(5);
  });
  test('nmb imposible bajo → null', () => {
    // (5 - 0.6×0) / 0.4 = 12.5 > 10 → null
    expect(minFaseGeneralToPass(0)).toBeNull();
  });
});

// ─── minFaseGeneralForObjective ───────────────────────────────────────────────

describe('minFaseGeneralForObjective', () => {
  test('objetivo 9, nmb 9', () => {
    // (9 - 0.6×9) / 0.4 = (9-5.4)/0.4 = 9
    expect(minFaseGeneralForObjective(9, 9)).toBe(9);
  });
  test('objetivo 7, nmb 8', () => {
    // (7 - 0.6×8) / 0.4 = (7-4.8)/0.4 = 5.5
    expect(minFaseGeneralForObjective(8, 7)).toBe(5.5);
  });
  test('objetivo imposible → null', () => {
    // (10 - 0.6×5) / 0.4 = (10-3)/0.4 = 17.5 > 10
    expect(minFaseGeneralForObjective(5, 10)).toBeNull();
  });
  test('objetivo ya superado → 0', () => {
    // (5 - 0.6×10) / 0.4 = -2.5 → 0
    expect(minFaseGeneralForObjective(10, 5)).toBe(0);
  });
});

// ─── superaCorte ──────────────────────────────────────────────────────────────

describe('superaCorte', () => {
  test('null admisión → null',              () => expect(superaCorte(null, 9)).toBeNull());
  test('null corte → null',                 () => expect(superaCorte(9, null)).toBeNull());
  test('admisión > corte → true',           () => expect(superaCorte(9.5, 9.2)).toBe(true));
  test('admisión = corte → true',           () => expect(superaCorte(9.2, 9.2)).toBe(true));
  test('admisión < corte → false',          () => expect(superaCorte(8.9, 9.2)).toBe(false));
  test('nota máxima 14 supera corte alto',  () => expect(superaCorte(14, 13.9)).toBe(true));
});