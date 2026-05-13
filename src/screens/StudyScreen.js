// src/screens/StudyScreen.js

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  AppState,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import palette from '../theme/colors';

// ─── CONFIGURACIÓN POMODORO ───────────────────────────────────────────────────

const MODES = {
  work:       { label: 'Trabajo',  seconds: 25 * 60, color: palette.accent },
  shortBreak: { label: 'Descanso', seconds:  5 * 60, color: palette.success },
  longBreak:  { label: 'Descanso largo', seconds: 15 * 60, color: palette.warning },
};

const WEEKLY_GOALS = [1, 2, 5, 10, 15, 20];

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const formatTime = (secs) => {
  const m = Math.floor(Math.abs(secs) / 60).toString().padStart(2, '0');
  const s = (Math.abs(secs) % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

const formatHours = (minutes) => {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

const getWeekKey = () => {
  const now  = new Date();
  const year = now.getFullYear();
  const week = Math.ceil(((now - new Date(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${week}`;
};

// ─── COMPONENTE PRINCIPAL ────────────────────────────────────────────────────

export default function StudyScreen({ navigation }) {
  const {
    activeSubjectsByBlock,
    studySessions,
    addStudySession,
    weeklyGoal,
    setWeeklyGoalValue,
  } = useApp();

  // ── Estado del temporizador ──────────────────────────────────
  const [mode,          setMode]          = useState('work');
  const [running,       setRunning]       = useState(false);
  const [remaining,     setRemaining]     = useState(MODES.work.seconds);
  const [selectedSubj,  setSelectedSubj]  = useState(null);
  const [pomodoroCount, setPomodoroCount] = useState(0);
  const [showGoalPicker, setShowGoalPicker] = useState(false);

  const startTimeRef  = useRef(null); // timestamp cuando arrancó
  const intervalRef   = useRef(null);
  const appStateRef   = useRef(AppState.currentState);
  const totalSecsRef  = useRef(MODES.work.seconds);

  // ── Calcular estadísticas semanales ─────────────────────────
  const weekKey       = getWeekKey();
  const weekSessions  = (studySessions || []).filter(s => s.weekKey === weekKey);
  const weekMinutes   = weekSessions.reduce((sum, s) => sum + s.minutes, 0);
  const goalMinutes   = (weeklyGoal || 5) * 60;
  const goalProgress  = Math.min(weekMinutes / goalMinutes, 1);

  // Minutos por asignatura esta semana
  const minutesBySubject = {};
  weekSessions.forEach(s => {
    minutesBySubject[s.subjectId] = (minutesBySubject[s.subjectId] || 0) + s.minutes;
  });

  // ── Lógica del temporizador ──────────────────────────────────

  const tick = useCallback(() => {
    if (!startTimeRef.current) return;
    const elapsed  = Math.floor((Date.now() - startTimeRef.current) / 1000);
    const rem      = totalSecsRef.current - elapsed;
    setRemaining(rem);

    if (rem <= 0) {
      clearInterval(intervalRef.current);
      setRunning(false);
      startTimeRef.current = null;
      handleTimerEnd();
    }
  }, [mode, selectedSubj]);

  // Detectar vuelta al primer plano
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === 'active' &&
        running &&
        startTimeRef.current
      ) {
        // Recalcular con el reloj real al volver
        tick();
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [running, tick]);

  // Limpiar interval al desmontar
  useEffect(() => {
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  const handleTimerEnd = async () => {
    if (mode === 'work') {
      const newCount = pomodoroCount + 1;
      setPomodoroCount(newCount);

      // Registrar sesión si hay asignatura seleccionada
      if (selectedSubj) {
        await addStudySession({
          subjectId:   selectedSubj,
          minutes:     Math.floor(MODES.work.seconds / 60),
          weekKey,
          completedAt: new Date().toISOString(),
        });
      }

      // Cada 4 pomodoros → descanso largo
      const nextMode = newCount % 4 === 0 ? 'longBreak' : 'shortBreak';
      switchMode(nextMode);
    } else {
      switchMode('work');
    }
  };

  const startTimer = () => {
    startTimeRef.current  = Date.now();
    totalSecsRef.current  = remaining;
    setRunning(true);
    intervalRef.current = setInterval(tick, 500);
  };

  const pauseTimer = () => {
    clearInterval(intervalRef.current);
    setRunning(false);
    // Guardar el tiempo restante actual
    if (startTimeRef.current) {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      totalSecsRef.current  = Math.max(0, totalSecsRef.current - elapsed);
      setRemaining(totalSecsRef.current);
      startTimeRef.current = null;
    }
  };

  const resetTimer = () => {
    clearInterval(intervalRef.current);
    setRunning(false);
    startTimeRef.current = null;
    const secs = MODES[mode].seconds;
    totalSecsRef.current = secs;
    setRemaining(secs);
  };

  const switchMode = (newMode) => {
    clearInterval(intervalRef.current);
    setRunning(false);
    startTimeRef.current = null;
    setMode(newMode);
    const secs = MODES[newMode].seconds;
    totalSecsRef.current = secs;
    setRemaining(secs);
  };

  const modeConfig   = MODES[mode];
  const pct          = 1 - (remaining / MODES[mode].seconds);
  const isOvertime   = remaining < 0;

  return (
    <SafeAreaView style={styles.container}>

      {/* Cabecera */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Modo estudio</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >

        {/* Selector de modo */}
        <View style={styles.modeRow}>
          {Object.entries(MODES).map(([key, val]) => (
            <TouchableOpacity
              key={key}
              onPress={() => !running && switchMode(key)}
              style={[
                styles.modeChip,
                mode === key && { borderColor: val.color, backgroundColor: `${val.color}15` },
              ]}
            >
              <Text style={[
                styles.modeChipText,
                mode === key && { color: val.color },
              ]}>
                {val.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Temporizador */}
        <View style={styles.timerCard}>
          {/* Aviso de limitación en Expo Go */}
                    {/* Círculo de progreso */}
          <View style={styles.timerCircle}>
            <View style={[styles.timerCircleInner, { borderColor: modeConfig.color }]}>
              <Text style={[
                styles.timerText,
                { color: isOvertime ? palette.danger : modeConfig.color },
              ]}>
                {isOvertime ? '+' : ''}{formatTime(remaining)}
              </Text>
              <Text style={styles.timerMode}>{modeConfig.label}</Text>
              {pomodoroCount > 0 && (
                <Text style={styles.pomodoroCount}>
                  {pomodoroCount} sesión{pomodoroCount !== 1 ? 'es' : ''}
                </Text>
              )}
              {!running && remaining < MODES[mode].seconds && remaining > 0 && (
                 <Text style={styles.pausedText}>EN PAUSA</Text>
              )}
            </View>
          </View>

          {/* Controles Minimalistas V5 */}
          <View style={styles.controls}>
            <TouchableOpacity onPress={resetTimer} style={styles.controlBtnSecondary}>
              <Text style={styles.controlBtnSecondaryText}>↺</Text>
            </TouchableOpacity>

                                    <TouchableOpacity
              onPress={running ? pauseTimer : startTimer}
              style={styles.controlBtnPrimary}
            >
              <Ionicons 
                name={running ? "pause" : "play"} 
                size={28} 
                color="rgba(255,255,255,0.85)" 
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => switchMode(mode === 'work' ? 'shortBreak' : 'work')}
              style={styles.controlBtnSecondary}
            >
              <Text style={styles.controlBtnSecondaryText}>⏭</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Selector de asignatura */}
        <Text style={styles.sectionLabel}>ESTUDIANDO</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.subjectScroll}
          contentContainerStyle={styles.subjectScrollContent}
        >
          <TouchableOpacity
            onPress={() => setSelectedSubj(null)}
            style={[
              styles.subjectChip,
              selectedSubj === null && styles.subjectChipActive,
            ]}
          >
            <Text style={[
              styles.subjectChipText,
              selectedSubj === null && styles.subjectChipTextActive,
            ]}>
              Sin asignatura
            </Text>
          </TouchableOpacity>
          {activeSubjectsByBlock.map(s => (
            <TouchableOpacity
              key={s.id}
              onPress={() => setSelectedSubj(s.id)}
              style={[
                styles.subjectChip,
                selectedSubj === s.id && {
                  borderColor: s.color || palette.accent,
                  backgroundColor: `${s.color || palette.accent}15`,
                },
              ]}
            >
              <View style={[
                styles.subjectChipDot,
                { backgroundColor: s.color || palette.accent },
              ]} />
              <Text style={[
                styles.subjectChipText,
                selectedSubj === s.id && { color: s.color || palette.accent },
              ]}>
                {s.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Reto semanal */}
        <View style={styles.goalCard}>
          <View style={styles.goalHeader}>
            <Text style={styles.sectionLabel}>RETO SEMANAL</Text>
            <TouchableOpacity onPress={() => setShowGoalPicker(!showGoalPicker)}>
              <Text style={styles.goalEdit}>Cambiar</Text>
            </TouchableOpacity>
          </View>

          {showGoalPicker && (
            <View style={styles.goalPicker}>
              {WEEKLY_GOALS.map(g => (
                <TouchableOpacity
                  key={g}
                  onPress={() => { setWeeklyGoalValue(g); setShowGoalPicker(false); }}
                  style={[
                    styles.goalChip,
                    weeklyGoal === g && styles.goalChipActive,
                  ]}
                >
                  <Text style={[
                    styles.goalChipText,
                    weeklyGoal === g && styles.goalChipTextActive,
                  ]}>
                    {g}h
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={styles.goalProgress}>
            <View style={styles.goalProgressTrack}>
              <View style={[
                styles.goalProgressFill,
                {
                  width: `${goalProgress * 100}%`,
                  backgroundColor: goalProgress >= 1 ? palette.success : palette.accent,
                },
              ]} />
            </View>
            <Text style={styles.goalProgressText}>
              {formatHours(weekMinutes)} / {weeklyGoal}h
              {goalProgress >= 1 ? ' ✓' : ''}
            </Text>
          </View>
        </View>

        {/* Historial por asignatura esta semana */}
        {Object.keys(minutesBySubject).length > 0 && (
          <>
            <Text style={styles.sectionLabel}>ESTA SEMANA</Text>
            {activeSubjectsByBlock
              .filter(s => minutesBySubject[s.id])
              .sort((a, b) => (minutesBySubject[b.id] || 0) - (minutesBySubject[a.id] || 0))
              .map(s => {
                const mins = minutesBySubject[s.id] || 0;
                const maxMins = Math.max(...Object.values(minutesBySubject));
                const pct    = maxMins > 0 ? mins / maxMins : 0;
                return (
                  <View key={s.id} style={styles.historyRow}>
                    <View style={[styles.historyDot, { backgroundColor: s.color || palette.accent }]} />
                    <Text style={styles.historyName} numberOfLines={1}>{s.name}</Text>
                    <View style={styles.historyBar}>
                      <View style={[
                        styles.historyBarFill,
                        { width: `${pct * 100}%`, backgroundColor: s.color || palette.accent },
                      ]} />
                    </View>
                    <Text style={styles.historyTime}>{formatHours(mins)}</Text>
                  </View>
                );
              })
            }
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── ESTILOS ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: palette.black },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: palette.border,
  },
  backBtn:          { paddingVertical: 4, width: 60 },
  backText:         { fontSize: 14, color: palette.textSecondary },
  headerTitle:      { fontSize: 16, fontWeight: '600', color: palette.textPrimary },
  scroll:           { flex: 1 },
  scrollContent:    { paddingHorizontal: 20, paddingTop: 20 },
  modeRow: {
    flexDirection: 'row', gap: 8, marginBottom: 20, flexWrap: 'wrap',
  },
  modeChip: {
    paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20,
    borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface,
  },
  modeChipText:     { fontSize: 13, fontWeight: '500', color: palette.textSecondary },
  timerCard: {
    backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border,
    borderRadius: 24, padding: 24, marginBottom: 20, alignItems: 'center',
  },
  expoBanner: {
    fontSize: 11, color: palette.textTertiary, textAlign: 'center',
    marginBottom: 16, paddingHorizontal: 8, lineHeight: 16,
  },
  timerCircle: {
    width: 220, height: 220, borderRadius: 110,
    backgroundColor: palette.elevated, marginBottom: 32,
    alignItems: 'center', justifyContent: 'center',
  },
  timerCircleInner: {
    width: 196, height: 196, borderRadius: 98,
    borderWidth: 4, alignItems: 'center', justifyContent: 'center',
  },
  timerText:        { fontSize: 52, fontWeight: '600', letterSpacing: -2 },
  timerMode:        { fontSize: 13, color: palette.textTertiary, marginTop: 4 },
  pomodoroCount:    { fontSize: 12, marginTop: 8, color: palette.textTertiary, fontWeight: '500', letterSpacing: 0.5 },
  pausedText:       { fontSize: 9, color: 'rgba(255,255,255,0.4)', fontWeight: '700', letterSpacing: 1.5, marginTop: 6 },
  controls:         { flexDirection: 'row', alignItems: 'center', gap: 20 },
      controlBtnPrimary: {
    width: 64, height: 64, borderRadius: 32,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'transparent', // Botón limpio V5
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', // Borde sutil
  },
  controlBtnPrimaryText: { fontSize: 20, color: 'rgba(255,255,255,0.8)', fontWeight: '600', letterSpacing: 2 }, // Texto limpio V5
  controlBtnSecondary: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: palette.elevated, alignItems: 'center', justifyContent: 'center',
  },
  controlBtnSecondaryText: { fontSize: 20, color: palette.textSecondary },
  sectionLabel: {
    fontSize: 11, fontWeight: '500', letterSpacing: 1.2,
    color: palette.textTertiary, marginBottom: 10,
  },
  subjectScroll:        { marginBottom: 20 },
  subjectScrollContent: { gap: 8, paddingRight: 8 },
  subjectChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20,
    borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface,
  },
  subjectChipActive:    { borderColor: palette.accent, backgroundColor: palette.accentDim },
  subjectChipDot:       { width: 8, height: 8, borderRadius: 4 },
  subjectChipText:      { fontSize: 13, color: palette.textSecondary },
  subjectChipTextActive:{ color: palette.accent, fontWeight: '500' },
  goalCard: {
    backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border,
    borderRadius: 16, padding: 16, marginBottom: 20,
  },
  goalHeader:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  goalEdit:         { fontSize: 13, color: palette.accent, fontWeight: '500' },
  goalPicker:       { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 14 },
  goalChip: {
    paddingVertical: 7, paddingHorizontal: 16, borderRadius: 10,
    borderWidth: 1, borderColor: palette.border, backgroundColor: palette.elevated,
  },
  goalChipActive:   { borderColor: palette.accent, backgroundColor: palette.accentDim },
  goalChipText:     { fontSize: 14, fontWeight: '500', color: palette.textSecondary },
  goalChipTextActive: { color: palette.accent },
  goalProgress:     { gap: 8 },
  goalProgressTrack: {
    height: 8, backgroundColor: palette.elevated, borderRadius: 4, overflow: 'hidden',
  },
  goalProgressFill: { height: '100%', borderRadius: 4 },
  goalProgressText: { fontSize: 13, color: palette.textSecondary, textAlign: 'right' },
  historyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10,
  },
  historyDot:       { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  historyName:      { fontSize: 13, color: palette.textSecondary, width: 100 },
  historyBar: {
    flex: 1, height: 6, backgroundColor: palette.elevated, borderRadius: 3, overflow: 'hidden',
  },
  historyBarFill:   { height: '100%', borderRadius: 3 },
  historyTime:      { fontSize: 12, color: palette.textTertiary, width: 44, textAlign: 'right' },
});