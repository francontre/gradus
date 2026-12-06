// La zona horaria se fija ANTES de usar fechas: en España hay cambio de hora
// (días de 23 y 25 horas) y la racha no debe romperse por eso.
process.env.TZ = 'Europe/Madrid';

import { ACHIEVEMENTS, calcUnlockedAchievements, calcStreak } from '../src/utils/achievements';

const part = (grade, weight = 100) => ({ name: 'Examen', weight, grade });
const subject = (over = {}) => ({
  id: String(Math.random()),
  name: 'Mates',
  block: 1,
  objective: 7,
  parts: [part(null)],
  ...over,
});

describe('calcUnlockedAchievements', () => {
  it('sin asignaturas no desbloquea nada', () => {
    expect(calcUnlockedAchievements([], 1)).toEqual([]);
  });

  it('primera asignatura sin notas', () => {
    expect(calcUnlockedAchievements([subject()], 1)).toEqual(['first_subject']);
  });

  it('primera nota y objetivo cumplido', () => {
    const ids = calcUnlockedAchievements([subject({ parts: [part(8)] })], 1);
    expect(ids).toEqual(
      expect.arrayContaining(['first_grade', 'first_subject', 'objective_reached']),
    );
    expect(ids).not.toContain('perfect_10');
  });

  it('un 10 desbloquea Perfecto y, con media >= 9, Brillante', () => {
    const ids = calcUnlockedAchievements([subject({ parts: [part(10)] })], 1);
    expect(ids).toEqual(expect.arrayContaining(['perfect_10', 'average_9']));
  });

  it('todo aprobado solo cuenta un bloque completo con >= 5', () => {
    const pass = subject({ block: 1, parts: [part(6)] });
    const fail = subject({ block: 1, parts: [part(3)] });
    expect(calcUnlockedAchievements([pass, fail], 1)).not.toContain('all_passed');
    expect(calcUnlockedAchievements([pass], 1)).toContain('all_passed');
  });

  it('cinco asignaturas y diez notas', () => {
    const five = Array.from({ length: 5 }, () => subject({ parts: [part(5), part(5)] }));
    const ids = calcUnlockedAchievements(five, 1);
    expect(ids).toEqual(expect.arrayContaining(['five_subjects', 'ten_grades']));
  });

  it.each([
    [2, []],
    [3, ['streak_3']],
    [7, ['streak_3', 'streak_7']],
    [30, ['streak_3', 'streak_7', 'streak_30']],
  ])('racha de %i días', (streak, expected) => {
    const ids = calcUnlockedAchievements([], streak).filter((id) => id.startsWith('streak_'));
    expect(ids).toEqual(expected);
  });

  it('sin partes no cuenta como asignatura completa', () => {
    expect(calcUnlockedAchievements([subject({ parts: [] })], 1)).not.toContain(
      'all_parts_complete',
    );
  });

  it('todas las partes con nota desbloquea Sin pendientes', () => {
    expect(calcUnlockedAchievements([subject({ parts: [part(4, 50), part(6, 50)] })], 1)).toContain(
      'all_parts_complete',
    );
  });

  it('todos los ids devueltos existen en ACHIEVEMENTS', () => {
    const ids = calcUnlockedAchievements([subject({ parts: [part(10)] })], 30);
    const known = ACHIEVEMENTS.map((a) => a.id);
    ids.forEach((id) => expect(known).toContain(id));
  });
});

describe('calcStreak', () => {
  afterEach(() => jest.useRealTimers());

  const at = (iso) => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(iso));
  };

  it('sin fechas la racha es 1', () => {
    expect(calcStreak([])).toBe(1);
    expect(calcStreak(null)).toBe(1);
  });

  it('cuenta días seguidos hasta hoy', () => {
    at('2026-06-10T12:00:00');
    expect(calcStreak(['2026-06-10', '2026-06-09', '2026-06-08'])).toBe(3);
  });

  it('se corta si falta un día', () => {
    at('2026-06-10T12:00:00');
    expect(calcStreak(['2026-06-10', '2026-06-09', '2026-06-07'])).toBe(2);
  });

  it('ignora fechas repetidas', () => {
    at('2026-06-10T12:00:00');
    expect(calcStreak(['2026-06-10', '2026-06-09', '2026-06-09'])).toBe(2);
  });

  it('si ayer no entraste, vuelve a 1', () => {
    at('2026-06-10T12:00:00');
    expect(calcStreak(['2026-06-10', '2026-06-08'])).toBe(1);
  });

  it('no se rompe en el cambio de hora de otoño (día de 25 horas)', () => {
    at('2026-10-26T12:00:00'); // el 25-oct-2026 hay cambio de hora
    expect(calcStreak(['2026-10-26', '2026-10-25', '2026-10-24', '2026-10-23'])).toBe(4);
  });

  it('no se rompe en el cambio de hora de primavera (día de 23 horas)', () => {
    at('2026-03-30T12:00:00'); // el 29-mar-2026 hay cambio de hora
    expect(calcStreak(['2026-03-30', '2026-03-29', '2026-03-28', '2026-03-27'])).toBe(4);
  });
});
