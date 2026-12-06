// src/utils/backupRestore.js
//
// Restaurar una copia de seguridad SIN arriesgar los datos actuales:
//  1. Se comprueba que la copia es válida (si no, no se toca nada).
//  2. Se guarda una foto de los datos actuales.
//  3. Se escribe la copia nueva.
//  4. Si algo falla a mitad, se vuelve a poner la foto.

import AsyncStorage from '@react-native-async-storage/async-storage';

// Claves donde la app guarda los datos del usuario.
export const DATA_KEYS = [
  'userProfile',
  'subjects',
  'activeBlock',
  'accessDates',
  'unlockedAchievements',
  'studySessions',
  'weeklyGoal',
  'templates',
];

// Foto de los datos anteriores a la última restauración.
export const PRE_RESTORE_KEY = '@gradus_pre_restore_backup';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Devuelve { ok: true } o { ok: false, error: 'mensaje en español' }.
export function validateBackup(backup) {
  if (!isObject(backup))
    return { ok: false, error: 'El archivo no tiene el formato de una copia de Gradus.' };
  if (!isObject(backup.profile)) return { ok: false, error: 'La copia no incluye el perfil.' };
  if (!Array.isArray(backup.subjects))
    return { ok: false, error: 'La copia no incluye la lista de asignaturas.' };

  for (let i = 0; i < backup.subjects.length; i++) {
    const s = backup.subjects[i];
    if (!isObject(s)) return { ok: false, error: `La asignatura ${i + 1} está dañada.` };
    if (typeof s.name !== 'string' || s.name.trim() === '') {
      return { ok: false, error: `La asignatura ${i + 1} no tiene nombre.` };
    }
    const partsOk =
      Array.isArray(s.parts) &&
      s.parts.every(
        (p) =>
          isObject(p) && Number.isFinite(p.weight) && (p.grade == null || Number.isFinite(p.grade)),
      );
    if (!partsOk) {
      return { ok: false, error: `Las partes de la asignatura "${s.name}" están dañadas.` };
    }
    if (s.grade != null && !Number.isFinite(s.grade)) {
      return { ok: false, error: `La nota de la asignatura "${s.name}" no es válida.` };
    }
  }
  return { ok: true };
}

// Restaura la copia. Devuelve { profile, subjects } con lo que quedó guardado.
// Lanza un Error con mensaje amable si no se pudo (y los datos quedan como estaban).
export async function restoreFromBackup(backup, storage = AsyncStorage) {
  const check = validateBackup(backup);
  if (!check.ok) throw new Error(check.error);

  const now = Date.now();
  const subjects = backup.subjects.map((s, i) => ({
    ...s,
    id: s.id != null ? s.id : `${now}_${i}`,
    createdAt: s.createdAt || new Date(now).toISOString(),
  }));
  const profile = backup.profile;

  // 1) Foto de lo que hay ahora
  let snapshot;
  try {
    snapshot = await storage.multiGet(DATA_KEYS);
    await storage.setItem(PRE_RESTORE_KEY, JSON.stringify(snapshot));
  } catch (e) {
    console.error('No se pudo preparar la restauración:', e);
    throw new Error('No se pudo preparar la restauración. Tus datos actuales no se han tocado.');
  }

  // 2) Escribir la copia
  try {
    await storage.multiSet([
      ['userProfile', JSON.stringify(profile)],
      ['subjects', JSON.stringify(subjects)],
    ]);
    const others = DATA_KEYS.filter((k) => k !== 'userProfile' && k !== 'subjects');
    await storage.multiRemove(others);
    return { profile, subjects };
  } catch (e) {
    console.error('Falló la restauración, volviendo atrás:', e);
    // 3) Volver a poner lo de antes
    try {
      const toSet = snapshot.filter(([, v]) => v != null);
      const toRemove = snapshot.filter(([, v]) => v == null).map(([k]) => k);
      if (toSet.length) await storage.multiSet(toSet);
      if (toRemove.length) await storage.multiRemove(toRemove);
    } catch (rollbackError) {
      console.error('Tampoco se pudo volver atrás:', rollbackError);
      throw new Error(
        'No se pudo restaurar y no se pudieron recuperar tus datos automáticamente. Hay una copia en el móvil; no borres la app y pide ayuda.',
      );
    }
    throw new Error('No se pudo restaurar la copia. Tus datos anteriores se han vuelto a poner.');
  }
}
