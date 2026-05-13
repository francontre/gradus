// src/utils/migrations.js
// ─────────────────────────────────────────────
// GRADUS · Sistema de migraciones de AsyncStorage
// Cada versión nueva añade una función aquí.
// Las migraciones son idempotentes y encadenadas.
// Se ejecuta al arrancar la app, antes de cargar datos.
// ─────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveData, loadData } from '../hooks/useStorage';

const SCHEMA_VERSION_KEY = '@gradus_schema_version';
const BACKUP_KEY         = '@gradus_migration_backup';

// Versión actual del schema.
// Incrementar cada vez que se añada una migración.
export const CURRENT_VERSION = 2;

// ── Backup silencioso ─────────────────────────
// Se ejecuta antes de la primera migración pendiente.
// Guarda una copia de todos los datos en AsyncStorage.

async function backupBeforeMigration() {
  try {
    const keys = [
      'subjects', 'userProfile', 'activeBlock',
      'studySessions', 'weeklyGoal', 'templates',
      'accessDates', 'unlockedAchievements',
    ];
    const backup = { backedUpAt: new Date().toISOString() };
    for (const key of keys) {
      const data = await loadData(key);
      if (data !== null) backup[key] = data;
    }
    await AsyncStorage.setItem(BACKUP_KEY, JSON.stringify(backup));
    console.log('[Migrations] Backup creado:', backup.backedUpAt);
  } catch (e) {
    console.warn('[Migrations] Error al crear backup:', e);
  }
}

// ── Migraciones ───────────────────────────────
// Clave = número de versión destino.
// Cada función lee, transforma y guarda los datos.
// Nunca lanzar errores hacia arriba — la app sigue
// funcionando aunque una migración falle.

const MIGRATIONS = {

  // v1 → v2: normalizar campos que pueden faltar
  // en datos creados antes de las mejoras A-G.
  2: async () => {
    const subjects = (await loadData('subjects')) || [];

    const migrated = subjects.map(s => ({
      // Campos que pueden no existir en datos viejos
      archived:      false,
      optional:      false,
      groupId:       null,
      notes:         '',
      convocatorias: [],
      status:        'active',
      ...s,
      // Normalizar partes
      parts: (s.parts || []).map(p => ({
        grade:    null,
        comment:  '',
        examDate: null,
        notifId:  null,
        weight:   0,
        ...p,
      })),
    }));

    await saveData('subjects', migrated);
    console.log('[Migrations] v2: subjects normalizados —', migrated.length, 'asignaturas');
  },

};

// ── Runner principal ──────────────────────────
// Llamar una vez al arrancar la app, antes de loadAll.
// Es seguro llamarlo siempre: si ya está actualizado, no hace nada.

export async function runMigrations() {
  try {
    const raw            = await AsyncStorage.getItem(SCHEMA_VERSION_KEY);
    const currentVersion = raw ? parseInt(raw, 10) : 1;

    if (currentVersion >= CURRENT_VERSION) {
      console.log('[Migrations] Schema al día (v' + currentVersion + ')');
      return;
    }

    console.log(`[Migrations] Migrando v${currentVersion} → v${CURRENT_VERSION}...`);

    // Backup antes de tocar nada
    await backupBeforeMigration();

    // Ejecutar migraciones pendientes en orden ascendente
    for (let v = currentVersion + 1; v <= CURRENT_VERSION; v++) {
      if (MIGRATIONS[v]) {
        try {
          await MIGRATIONS[v]();
          console.log(`[Migrations] v${v} aplicada`);
        } catch (e) {
          console.error(`[Migrations] Error en v${v}:`, e);
          // Continuar con la siguiente si una falla
        }
      }
    }

    // Guardar nueva versión
    await AsyncStorage.setItem(SCHEMA_VERSION_KEY, String(CURRENT_VERSION));
    console.log('[Migrations] Schema actualizado a v' + CURRENT_VERSION);

  } catch (e) {
    console.error('[Migrations] Error general:', e);
    // La app sigue funcionando — los datos existentes no se tocan
  }
}

// ── Recuperar backup de emergencia ────────────
// Disponible para usar desde SettingsScreen si el usuario
// necesita recuperar datos tras una migración problemática.

export async function getLastMigrationBackup() {
  try {
    const raw = await AsyncStorage.getItem(BACKUP_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}