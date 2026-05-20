// src/utils/achievements.js

import { calcCurrentGrade } from './gradeCalc';
import BackButton from '../components/BackButton';


// ─── DEFINICIÓN DE LOGROS ────────────────────────────────────────────────────

export const ACHIEVEMENTS = [
  {
    id:          'first_grade',
    title:       'Primera nota',
    description: 'Introduce tu primera nota en cualquier asignatura.',
    icon:        '✏️',
    category:    'inicio',
  },
  {
    id:          'first_subject',
    title:       'Primera asignatura',
    description: 'Crea tu primera asignatura.',
    icon:        '📚',
    category:    'inicio',
  },
  {
    id:          'perfect_10',
    title:       'Perfecto',
    description: 'Consigue un 10 en cualquier parte de evaluación.',
    icon:        '💯',
    category:    'notas',
  },
  {
    id:          'objective_reached',
    title:       'Objetivo cumplido',
    description: 'Alcanza el objetivo en cualquier asignatura.',
    icon:        '🎯',
    category:    'notas',
  },
  {
    id:          'all_passed',
    title:       'Todo aprobado',
    description: 'Ten todas las asignaturas de un bloque aprobadas.',
    icon:        '🏆',
    category:    'notas',
  },
  {
    id:          'five_subjects',
    title:       'Estudiante completo',
    description: 'Crea 5 asignaturas en total.',
    icon:        '🎓',
    category:    'progreso',
  },
  {
    id:          'ten_grades',
    title:       'Diez notas registradas',
    description: 'Introduce 10 notas en total.',
    icon:        '📊',
    category:    'progreso',
  },
  {
    id:          'streak_3',
    title:       'En racha',
    description: 'Usa la app 3 días seguidos.',
    icon:        '🔥',
    category:    'racha',
  },
  {
    id:          'streak_7',
    title:       'Semana completa',
    description: 'Usa la app 7 días seguidos.',
    icon:        '⚡',
    category:    'racha',
  },
  {
    id:          'streak_30',
    title:       'Imparable',
    description: 'Usa la app 30 días seguidos.',
    icon:        '🌟',
    category:    'racha',
  },
  {
    id:          'average_9',
    title:       'Brillante',
    description: 'Consigue una media de bloque igual o superior a 9.',
    icon:        '✨',
    category:    'notas',
  },
  {
    id:          'all_parts_complete',
    title:       'Sin pendientes',
    description: 'Completa todas las partes de evaluación de una asignatura.',
    icon:        '✅',
    category:    'progreso',
  },
];

// ─── LÓGICA DE DESBLOQUEO ────────────────────────────────────────────────────

/**
 * Calcula qué logros están desbloqueados dado el estado actual de la app.
 * Devuelve un array de ids desbloqueados.
 */
export const calcUnlockedAchievements = (subjects, streak) => {
  const unlocked = [];

  const allGrades = subjects.flatMap(s =>
    s.parts.filter(p => p.grade !== null && p.grade !== undefined)
  );
  const totalGrades   = allGrades.length;
  const totalSubjects = subjects.length;

  // Primera nota
  if (totalGrades >= 1) unlocked.push('first_grade');

  // Primera asignatura
  if (totalSubjects >= 1) unlocked.push('first_subject');

  // Perfecto: alguna nota = 10
  if (allGrades.some(p => p.grade === 10)) unlocked.push('perfect_10');

  // Objetivo cumplido: alguna asignatura con nota >= objetivo
  const anyObjectiveReached = subjects.some(s => {
    const current = calcCurrentGrade(s.parts);
    return current !== null && current >= s.objective;
  });
  if (anyObjectiveReached) unlocked.push('objective_reached');

  // Todo aprobado: todas las asignaturas de algún bloque con nota >= 5
  const blocks = [...new Set(subjects.map(s => s.block))];
  const anyBlockAllPassed = blocks.some(block => {
    const blockSubs = subjects.filter(s => s.block === block);
    if (blockSubs.length === 0) return false;
    return blockSubs.every(s => {
      const current = calcCurrentGrade(s.parts);
      return current !== null && current >= 5;
    });
  });
  if (anyBlockAllPassed) unlocked.push('all_passed');

  // 5 asignaturas
  if (totalSubjects >= 5) unlocked.push('five_subjects');

  // 10 notas
  if (totalGrades >= 10) unlocked.push('ten_grades');

  // Rachas
  if (streak >= 3)  unlocked.push('streak_3');
  if (streak >= 7)  unlocked.push('streak_7');
  if (streak >= 30) unlocked.push('streak_30');

  // Media de bloque >= 9
  const anyBlockAvg9 = blocks.some(block => {
    const blockSubs  = subjects.filter(s => s.block === block);
    const withGrades = blockSubs.filter(s => calcCurrentGrade(s.parts) !== null);
    if (withGrades.length === 0) return false;
    const avg = withGrades.reduce((a, s) => a + calcCurrentGrade(s.parts), 0) / withGrades.length;
    return avg >= 9;
  });
  if (anyBlockAvg9) unlocked.push('average_9');

  // Todas las partes completas en alguna asignatura
  const anyComplete = subjects.some(s =>
    s.parts.length > 0 && s.parts.every(p => p.grade !== null && p.grade !== undefined)
  );
  if (anyComplete) unlocked.push('all_parts_complete');

  return unlocked;
};

/**
 * Calcula la racha de días consecutivos.
 * Recibe el array de fechas de acceso (strings ISO) y devuelve el número de días seguidos.
 */
export const calcStreak = (accessDates) => {
  if (!accessDates || accessDates.length === 0) return 1;

  const today    = new Date();
  today.setHours(0, 0, 0, 0);

  const sorted = accessDates
    .map(d => {
      const date = new Date(d);
      date.setHours(0, 0, 0, 0);
      return date.getTime();
    })
    .filter((v, i, a) => a.indexOf(v) === i) // deduplicar
    .sort((a, b) => b - a); // más reciente primero

  let streak   = 1;
  let expected = today.getTime() - 86400000; // ayer

  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i] === expected) {
      streak++;
      expected -= 86400000;
    } else if (sorted[i] < expected) {
      break;
    }
  }

  return streak;
};