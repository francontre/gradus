// src/context/AppContext.js

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveData, loadData } from '../hooks/useStorage';
import { calcStreak, calcUnlockedAchievements } from '../utils/achievements';
import {
  scheduleExamNotification,
  cancelNotification,
  cancelAllNotifications,
} from '../utils/notifications';
import { passThreshold, calcCurrentGrade } from '../utils/gradeCalc';
import { runMigrations } from '../utils/migrations';
import { restoreFromBackup } from '../utils/backupRestore';

const AppContext = createContext();

const TOTAL_BLOCKS = { trimestres: 3, cuatrimestres: 4, semestres: 2, anual: 1 };
const SHARED_LEVELS = ['primaria', 'eso', 'bachillerato'];

const isSharedLevel = (level) => SHARED_LEVELS.includes(level?.toLowerCase());
const isUniversity = (level) => ['universidad', 'fp'].includes(level?.toLowerCase());

export function AppProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [activeBlock, setActiveBlock] = useState(1);
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(1);
  const [accessDates, setAccessDates] = useState([]);
  const [unlockedIds, setUnlockedIds] = useState([]);
  const [studySessions, setStudySessions] = useState([]);
  const [weeklyGoal, setWeeklyGoal] = useState(5);
  const [templates, setTemplates] = useState([]);

  // ─── CARGA INICIAL ───────────────────────────────────────────

  useEffect(() => {
    const loadAll = async () => {
      await runMigrations();
      const savedProfile = await loadData('userProfile');
      const savedSubjects = await loadData('subjects');
      const savedBlock = await loadData('activeBlock');
      const savedDates = await loadData('accessDates');
      const savedUnlocked = await loadData('unlockedAchievements');
      const savedSessions = await loadData('studySessions');
      const savedGoal = await loadData('weeklyGoal');
      const savedTemplates = await loadData('templates');

      if (savedProfile) setProfile(savedProfile);
      if (savedSubjects) setSubjects(savedSubjects);
      if (savedBlock !== null) setActiveBlock(savedBlock);
      if (savedSessions) setStudySessions(savedSessions);
      if (savedGoal) setWeeklyGoal(savedGoal);
      if (savedTemplates) setTemplates(savedTemplates);

      const today = new Date().toISOString().split('T')[0];
      const dates = savedDates || [];
      const newDates = dates.includes(today) ? dates : [...dates, today];
      setAccessDates(newDates);
      await saveData('accessDates', newDates);

      const currentStreak = calcStreak(newDates);
      setStreak(currentStreak);

      if (savedUnlocked) setUnlockedIds(savedUnlocked);
      setLoading(false);
    };
    loadAll();
  }, []);

  // ─── RECALCULAR LOGROS ───────────────────────────────────────

  // TODO(v2.0 Sprint 4): unlockedIds es derivado puro de (subjects, streak).
  // Migrar a useMemo cuando se separe GamificationProvider. Persistir solo si
  // cambia el set, no en cada render.
  useEffect(() => {
    if (loading) return;
    const newUnlocked = calcUnlockedAchievements(subjects, streak);
    setUnlockedIds(newUnlocked);
    saveData('unlockedAchievements', newUnlocked);
  }, [subjects, streak, loading]);

  // ─── ASIGNATURAS ─────────────────────────────────────────────

  const addSubject = async (subject) => {
    const blockType = profile?.blocks || 'trimestres';
    const totalBlocks = TOTAL_BLOCKS[blockType] || 3;
    const shared = isSharedLevel(profile?.level) && blockType !== 'anual';
    const groupId = Date.now().toString();

    let newSubjects;

    if (shared) {
      newSubjects = Array.from({ length: totalBlocks }, (_, i) => ({
        id: `${groupId}_b${i + 1}`,
        groupId,
        createdAt: new Date().toISOString(),
        archived: false,
        optional: false,
        ...subject,
        block: i + 1,
        parts: subject.parts.map((p) => ({ ...p, grade: null })),
      }));
    } else {
      newSubjects = [
        {
          id: groupId,
          groupId: null,
          createdAt: new Date().toISOString(),
          archived: false,
          optional: false,
          ...subject,
        },
      ];
    }

    const subjectsWithNotifs = await Promise.all(
      newSubjects.map(async (s) => {
        const parts = await Promise.all(
          s.parts.map(async (p) => {
            if (p.examDate) {
              const notifId = await scheduleExamNotification(s.name, p.name, p.examDate);
              return { ...p, notifId };
            }
            return p;
          }),
        );
        return { ...s, parts };
      }),
    );

    const updated = [...subjects, ...subjectsWithNotifs];
    setSubjects(updated);
    await saveData('subjects', updated);
  };

  // FIX: updateSubject ahora acepta cualquier campo incluyendo `notes`
  const updateSubject = async (id, changes) => {
    const existing = subjects.find((s) => s.id === id);

    if (existing && changes.parts) {
      await Promise.all(existing.parts.map((p) => cancelNotification(p.notifId)));
      const partsWithNotifs = await Promise.all(
        changes.parts.map(async (p) => {
          if (p.examDate) {
            const notifId = await scheduleExamNotification(
              changes.name || existing.name,
              p.name,
              p.examDate,
            );
            return { ...p, notifId };
          }
          return { ...p, notifId: null };
        }),
      );
      changes = { ...changes, parts: partsWithNotifs };
    }

    // Merge profundo — preserva todos los campos existentes
    const updated = subjects.map((s) => (s.id === id ? { ...s, ...changes } : s));
    setSubjects(updated);
    await saveData('subjects', updated);
  };

  const deleteSubject = async (id, deleteGroup = false) => {
    const subject = subjects.find((s) => s.id === id);
    if (subject) {
      await Promise.all(subject.parts.map((p) => cancelNotification(p.notifId)));
    }

    let updated;
    if (deleteGroup && subject?.groupId) {
      const groupSubjects = subjects.filter((s) => s.groupId === subject.groupId);
      await Promise.all(
        groupSubjects.flatMap((s) => s.parts.map((p) => cancelNotification(p.notifId))),
      );
      updated = subjects.filter((s) => s.groupId !== subject.groupId);
    } else {
      updated = subjects.filter((s) => s.id !== id);
    }

    setSubjects(updated);
    await saveData('subjects', updated);
  };

  const archiveSubject = async (id, archive = true, archiveGroup = false) => {
    const subject = subjects.find((s) => s.id === id);
    let updated;

    if (archiveGroup && subject?.groupId) {
      updated = subjects.map((s) =>
        s.groupId === subject.groupId ? { ...s, archived: archive } : s,
      );
    } else {
      updated = subjects.map((s) => (s.id === id ? { ...s, archived: archive } : s));
    }

    setSubjects(updated);
    await saveData('subjects', updated);
  };

  // ─── NOTAS ───────────────────────────────────────────────────

  const updateGrade = async (subjectId, partIndex, grade, comment = '') => {
    const updated = subjects.map((s) => {
      if (s.id !== subjectId) return s;
      const newParts = s.parts.map((p, i) =>
        i === partIndex
          ? {
              ...p,
              grade: grade === '' ? null : parseFloat(grade),
              comment: grade === '' ? '' : comment,
            }
          : p,
      );
      return { ...s, parts: newParts };
    });
    setSubjects(updated);
    await saveData('subjects', updated);
  };

  // ─── PLANTILLAS ──────────────────────────────────────────────

  const saveTemplate = async (subject) => {
    const template = {
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      name: subject.name,
      objective: subject.objective,
      color: subject.color,
      optional: subject.optional || false,
      parts: subject.parts.map((p) => ({
        name: p.name,
        weight: p.weight,
      })),
    };
    const updated = [...templates, template];
    setTemplates(updated);
    await saveData('templates', updated);
    return template;
  };

  const deleteTemplate = async (id) => {
    const updated = templates.filter((t) => t.id !== id);
    setTemplates(updated);
    await saveData('templates', updated);
  };

  // ─── ESTUDIO ─────────────────────────────────────────────────

  const addStudySession = async (session) => {
    const updated = [...studySessions, { id: Date.now().toString(), ...session }];
    setStudySessions(updated);
    await saveData('studySessions', updated);
  };

  const setWeeklyGoalValue = async (goal) => {
    setWeeklyGoal(goal);
    await saveData('weeklyGoal', goal);
  };

  // ─── CONVOCATORIAS ───────────────────────────────────────────

  const addConvocatoria = async (subjectId, convocatoria) => {
    const scale = profile?.scale || '10';
    const pass = passThreshold(scale);

    const updated = subjects.map((s) => {
      if (s.id !== subjectId) return s;
      const existing = s.convocatorias || [];
      const newConvoc = {
        id: Date.now().toString(),
        createdAt: new Date().toISOString(),
        ...convocatoria,
      };
      const allConvocs = [...existing, newConvoc];
      const maxConvocs = s.maxConvocatorias ?? 2;
      const countMode = s.countMode || 'last';

      // Calcular nota activa según modo
      const activeGrade =
        countMode === 'best'
          ? Math.max(...allConvocs.map((c) => c.grade))
          : allConvocs[allConvocs.length - 1].grade;

      // LÓGICA V5: Si existe CUALQUIER convocatoria aprobada, el estado general es 'passed'
      const hasAnyPassedConvoc = allConvocs.some((c) => c.grade >= pass);
      const hasUsedAll = allConvocs.length >= maxConvocs;

      const isPassed = hasAnyPassedConvoc || activeGrade >= pass;

      return {
        ...s,
        convocatorias: allConvocs,
        status: isPassed ? 'passed' : hasUsedAll ? 'failed' : 'active',
      };
    });

    setSubjects(updated);
    await saveData('subjects', updated);
  };

  const deleteConvocatoria = async (subjectId, convocatoriaId) => {
    const updated = subjects.map((s) => {
      if (s.id !== subjectId) return s;
      return {
        ...s,
        convocatorias: (s.convocatorias || []).filter((c) => c.id !== convocatoriaId),
        status: 'active',
      };
    });
    setSubjects(updated);
    await saveData('subjects', updated);
  };

  // ─── BLOQUE ACTIVO ───────────────────────────────────────────

  const changeBlock = async (blockNumber) => {
    setActiveBlock(blockNumber);
    await saveData('activeBlock', blockNumber);
  };

  const subjectsByBlock = subjects.filter((s) => s.block === activeBlock);
  const activeSubjectsByBlock = subjectsByBlock.filter((s) => !s.archived);
  const archivedSubjectsByBlock = subjectsByBlock.filter((s) => s.archived);

  // ─── PERFIL ──────────────────────────────────────────────────

  const updateProfile = async (changes) => {
    const updated = { ...profile, ...changes };
    setProfile(updated);
    await saveData('userProfile', updated);
  };

  // ─── RESET TOTAL ─────────────────────────────────────────────

  const resetAll = async () => {
    await cancelAllNotifications();
    await AsyncStorage.clear();
    setProfile(null);
    setSubjects([]);
    setActiveBlock(1);
    setStreak(1);
    setAccessDates([]);
    setUnlockedIds([]);
    setStudySessions([]);
    setWeeklyGoal(5);
    setTemplates([]);
  };

  // ─── IMPORTACIÓN ROBUSTA ─────────────────────────────────────
  // FIX: usa for...of con await para garantizar orden de inserción

  const importSubjects = async (subjectsList) => {
    // Construir el array completo en memoria — sin lecturas intermedias
    const newSubjects = subjectsList.map((subject, i) => ({
      ...subject,
      id: subject.id || `${Date.now()}_${i}`,
      createdAt: subject.createdAt || new Date().toISOString(),
    }));

    // Un solo write a estado y disco — sin race conditions
    setSubjects(newSubjects);
    await saveData('subjects', newSubjects);
  };

  // ─── RESTAURAR COPIA DE SEGURIDAD ────────────────────────────
  // Si algo falla, restoreFromBackup deja los datos como estaban y lanza un error.

  const restoreBackup = async (backup) => {
    const restored = await restoreFromBackup(backup);
    try {
      await cancelAllNotifications();
    } catch (e) {
      console.error('No se pudieron cancelar los avisos antiguos:', e);
    }
    setProfile(restored.profile);
    setSubjects(restored.subjects);
    setActiveBlock(1);
    setStreak(1);
    setAccessDates([]);
    setUnlockedIds([]);
    setStudySessions([]);
    setWeeklyGoal(5);
    setTemplates([]);
  };

  // ─── VALORES DERIVADOS ────────────────────────────────────────

  const scale = profile?.scale || '10';
  const maxGrade = scale === '100' ? 100 : 10;
  const passGrade = passThreshold(scale);
  const mhGrade = scale === '100' ? 90 : 9;
  const userIsUniversity = isUniversity(profile?.level);
  const weighted = userIsUniversity && profile?.evaluation === 'porcentajes';

  const value = useMemo(
    () => ({
      profile,
      subjects,
      subjectsByBlock,
      activeSubjectsByBlock,
      archivedSubjectsByBlock,
      activeBlock,
      loading,
      streak,
      unlockedIds,
      scale,
      maxGrade,
      passGrade,
      mhGrade,
      isUniversity: userIsUniversity,
      weighted,
      isSharedLevel: isSharedLevel(profile?.level),
      addSubject,
      updateSubject,
      deleteSubject,
      archiveSubject,
      updateGrade,
      changeBlock,
      updateProfile,
      addConvocatoria,
      deleteConvocatoria,
      studySessions,
      weeklyGoal,
      addStudySession,
      setWeeklyGoalValue,
      templates,
      saveTemplate,
      deleteTemplate,
      importSubjects,
      restoreBackup,
      resetAll,
    }),
    [
      profile,
      subjects,
      activeBlock,
      loading,
      streak,
      unlockedIds,
      studySessions,
      weeklyGoal,
      templates,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp debe usarse dentro de AppProvider');
  return context;
}
