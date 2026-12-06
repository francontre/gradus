// src/utils/migrations.js
/* eslint-disable no-console -- los registros de migración son intencionados (diagnóstico al arrancar) */
// ─────────────────────────────────────────────
// GRADUS · Sistema de migraciones de AsyncStorage
// Cada versión nueva añade una función aquí.
// Las migraciones son idempotentes y encadenadas.
// Se ejecuta al arrancar la app, antes de cargar datos.
//
// Reglas de seguridad:
//  - Antes de migrar se hace una copia con los textos ORIGINALES. Si la copia
//    falla, NO se migra (se reintenta en el siguiente arranque).
//  - Si una migración falla, se para ahí y la versión guardada es la de la
//    última que sí terminó. Así se reintenta la siguiente vez.
//  - Una migración nunca sobrescribe datos que no ha podido leer.
// ─────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveData, loadData, isUnreadable } from '../hooks/useStorage';

const SCHEMA_VERSION_KEY = '@gradus_schema_version';
export const BACKUP_KEY = '@gradus_migration_backup';

// Versión actual del schema.
// Incrementar cada vez que se añada una migración.
export const CURRENT_VERSION = 2;

const DATA_KEYS = [
  'subjects',
  'userProfile',
  'activeBlock',
  'studySessions',
  'weeklyGoal',
  'templates',
  'accessDates',
  'unlockedAchievements',
];

// ── Backup antes de migrar ────────────────────
// Guarda el texto original de cada dato (sin interpretarlo, así sirve aunque
// alguno esté dañado). Devuelve true si la copia quedó guardada.

async function backupBeforeMigration(fromVersion) {
  try {
    // Si ya hay una copia hecha desde esta misma versión (un intento anterior que falló),
    // se conserva: es la ORIGINAL. Rehacerla podría guardar datos ya a medio migrar.
    const existing = await AsyncStorage.getItem(BACKUP_KEY);
    if (existing) {
      try {
        if (JSON.parse(existing).fromVersion === fromVersion) return true;
      } catch {
        // copia ilegible: se vuelve a crear
      }
    }
    const pairs = await AsyncStorage.multiGet(DATA_KEYS);
    const data = {};
    for (const [key, raw] of pairs) {
      if (raw != null) data[key] = raw;
    }
    const backup = { backedUpAt: new Date().toISOString(), fromVersion, raw: true, data };
    await AsyncStorage.setItem(BACKUP_KEY, JSON.stringify(backup));
    console.log('[Migrations] Backup creado:', backup.backedUpAt);
    return true;
  } catch (e) {
    console.error('[Migrations] No se pudo crear el backup, no se migra:', e);
    return false;
  }
}

// ── Migraciones ───────────────────────────────
// Clave = número de versión destino.
// Cada función lee, transforma y guarda los datos.
// Si algo va mal deben LANZAR un error: así el runner no da la migración por hecha.

const MIGRATIONS = {
  // v1 → v2: normalizar campos que pueden faltar
  // en datos creados antes de las mejoras A-G.
  2: async () => {
    const subjects = await loadData('subjects');

    // Sin datos (o ilegibles) no hay nada que migrar. Si estaban dañados,
    // loadData ya guardó una copia aparte y avisó. Nunca se sobrescribe.
    if (subjects == null) {
      // Si no se pudo LEER, no es "nada que migrar": se reintenta en el próximo arranque.
      if (isUnreadable('subjects')) throw new Error('No se pudieron leer las asignaturas');
      return;
    }
    if (!Array.isArray(subjects)) throw new Error('subjects no es una lista');

    const migrated = subjects.map((s) => ({
      // Campos que pueden no existir en datos viejos
      archived: false,
      optional: false,
      groupId: null,
      notes: '',
      convocatorias: [],
      status: 'active',
      ...s,
      // Normalizar partes
      parts: (s.parts || []).map((p) => ({
        grade: null,
        comment: '',
        examDate: null,
        notifId: null,
        weight: 0,
        ...p,
      })),
    }));

    const saved = await saveData('subjects', migrated);
    if (!saved) throw new Error('No se pudieron guardar las asignaturas migradas');
    console.log('[Migrations] v2: subjects normalizados —', migrated.length, 'asignaturas');
  },
};

// ── Runner principal ──────────────────────────
// Llamar una vez al arrancar la app, antes de loadAll.
// Es seguro llamarlo siempre: si ya está actualizado, no hace nada.
// Devuelve { ok, from, to } (to = última versión que quedó aplicada).

export async function runMigrations() {
  let from = 1;
  try {
    const raw = await AsyncStorage.getItem(SCHEMA_VERSION_KEY);
    const parsed = raw ? parseInt(raw, 10) : 1;
    from = Number.isFinite(parsed) ? parsed : 1;

    if (from >= CURRENT_VERSION) {
      console.log('[Migrations] Schema al día (v' + from + ')');
      return { ok: true, from, to: from };
    }

    console.log(`[Migrations] Migrando v${from} → v${CURRENT_VERSION}...`);

    // Backup antes de tocar nada: sin copia, no se migra
    const backedUp = await backupBeforeMigration(from);
    if (!backedUp) return { ok: false, from, to: from };

    // Ejecutar migraciones pendientes en orden ascendente; parar en la primera que falle
    let applied = from;
    let failed = false;
    for (let v = from + 1; v <= CURRENT_VERSION; v++) {
      if (MIGRATIONS[v]) {
        try {
          await MIGRATIONS[v]();
          console.log(`[Migrations] v${v} aplicada`);
        } catch (e) {
          console.error(`[Migrations] Error en v${v}, se reintentará al abrir la app:`, e);
          failed = true;
          break;
        }
      }
      applied = v;
    }

    // Guardar la versión realmente alcanzada
    if (applied > from) {
      await AsyncStorage.setItem(SCHEMA_VERSION_KEY, String(applied));
      console.log('[Migrations] Schema actualizado a v' + applied);
    }
    return { ok: !failed, from, to: applied };
  } catch (e) {
    console.error('[Migrations] Error general:', e);
    // La app sigue funcionando — los datos existentes no se tocan
    return { ok: false, from, to: from };
  }
}

// ── Recuperar backup de emergencia ────────────
// Devuelve { backedUpAt, data } con los textos originales, o null si no hay.
// (Todavía no hay pantalla que lo use.)

export async function getLastMigrationBackup() {
  try {
    const raw = await AsyncStorage.getItem(BACKUP_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error('[Migrations] No se pudo leer el backup:', e);
    return null;
  }
}
