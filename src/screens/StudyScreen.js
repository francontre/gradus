// src/screens/StudyScreen.js

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, AppState } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';
import usePressScale from '../hooks/usePressScale';

// ─── CONFIGURACIÓN ────────────────────────────────────────────────────────────

// `color` es un getter para leer el color del tema activo en cada uso (no al arrancar)
const MODES = {
  work: {
    label: 'Trabajo',
    seconds: 25 * 60,
    get color() {
      return palette.accent;
    },
  },
  shortBreak: {
    label: 'Descanso',
    seconds: 5 * 60,
    get color() {
      return palette.success;
    },
  },
  longBreak: {
    label: 'Descanso largo',
    seconds: 15 * 60,
    get color() {
      return palette.warning;
    },
  },
};

const WEEKLY_GOALS = [1, 2, 5, 10, 15, 20];

const formatTime = (secs) => {
  const m = Math.floor(Math.abs(secs) / 60)
    .toString()
    .padStart(2, '0');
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
  const now = new Date();
  const year = now.getFullYear();
  const week = Math.ceil(((now - new Date(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${week}`;
};

// ─── COMPONENTE PRINCIPAL ────────────────────────────────────────────────────

export default function StudyScreen({ navigation }) {
  const { activeSubjectsByBlock, studySessions, addStudySession, weeklyGoal, setWeeklyGoalValue } =
    useApp();

  const [mode, setMode] = useState('work');
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(MODES.work.seconds);
  const [selectedSubj, setSelectedSubj] = useState(null);
  const [pomodoroCount, setPomodoroCount] = useState(0);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const playPress = usePressScale();

  const startTimeRef = useRef(null);
  const intervalRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);
  const totalSecsRef = useRef(MODES.work.seconds);
  // Refs para valores leídos dentro del interval/listener — evitan closures stale
  const modeRef = useRef('work');
  const subjRef = useRef(null);
  const runningRef = useRef(false);
  const pomodoroCountRef = useRef(0);
  const onTimerEndRef = useRef(null);

  const weekKey = getWeekKey();
  const weekSessions = (studySessions || []).filter((s) => s.weekKey === weekKey);
  const weekMinutes = weekSessions.reduce((sum, s) => sum + s.minutes, 0);
  const goalMinutes = (weeklyGoal || 5) * 60;
  const goalProgress = Math.min(weekMinutes / goalMinutes, 1);

  const minutesBySubject = {};
  weekSessions.forEach((s) => {
    minutesBySubject[s.subjectId] = (minutesBySubject[s.subjectId] || 0) + s.minutes;
  });

  const tick = useCallback(() => {
    if (!startTimeRef.current) return;
    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
    const rem = totalSecsRef.current - elapsed;
    setRemaining(rem);
    if (rem <= 0) {
      clearInterval(intervalRef.current);
      runningRef.current = false;
      setRunning(false);
      startTimeRef.current = null;
      onTimerEndRef.current?.(); // llama siempre a la versión actual
    }
  }, []); // Sin deps — todo se lee desde refs

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === 'active' &&
        runningRef.current && // ref — siempre actual, sin closure stale
        startTimeRef.current
      ) {
        tick();
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [tick]); // tick es ahora estable (deps vacías), se registra solo una vez

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);
  const selectSubject = (id) => {
    subjRef.current = id;
    setSelectedSubj(id);
  };

  const handleTimerEnd = async () => {
    // Lee desde refs — siempre valores actuales, sin closures stale
    const currentMode = modeRef.current;
    const currentSubj = subjRef.current;
    const currentCount = pomodoroCountRef.current;

    if (currentMode === 'work') {
      const newCount = currentCount + 1;
      pomodoroCountRef.current = newCount;
      setPomodoroCount(newCount);
      if (currentSubj) {
        await addStudySession({
          subjectId: currentSubj,
          minutes: Math.floor(MODES.work.seconds / 60),
          weekKey,
          completedAt: new Date().toISOString(),
        });
      }
      switchMode(newCount % 4 === 0 ? 'longBreak' : 'shortBreak');
    } else {
      switchMode('work');
    }
  };
  // Ref apunta siempre a la versión más reciente de handleTimerEnd
  onTimerEndRef.current = handleTimerEnd;

  const startTimer = () => {
    startTimeRef.current = Date.now();
    totalSecsRef.current = remaining;
    runningRef.current = true;
    setRunning(true);
    intervalRef.current = setInterval(tick, 500);
  };

  const pauseTimer = () => {
    clearInterval(intervalRef.current);
    runningRef.current = false;
    setRunning(false);
    if (startTimeRef.current) {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      totalSecsRef.current = Math.max(0, totalSecsRef.current - elapsed);
      setRemaining(totalSecsRef.current);
      startTimeRef.current = null;
    }
  };

  const resetTimer = () => {
    clearInterval(intervalRef.current);
    runningRef.current = false;
    setRunning(false);
    startTimeRef.current = null;
    const secs = MODES[mode].seconds;
    totalSecsRef.current = secs;
    setRemaining(secs);
  };

  const switchMode = (newMode) => {
    clearInterval(intervalRef.current);
    runningRef.current = false;
    setRunning(false);
    startTimeRef.current = null;
    modeRef.current = newMode; // sincronizar ref antes del setState
    setMode(newMode);
    const secs = MODES[newMode].seconds;
    totalSecsRef.current = secs;
    setRemaining(secs);
  };

  const modeConfig = MODES[mode];
  const isOvertime = remaining < 0;
  const isPaused = !running && remaining < MODES[mode].seconds && remaining > 0;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} />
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
              accessibilityRole="button"
              key={key}
              onPress={() => !running && switchMode(key)}
              style={[
                styles.modeChip,
                mode === key && { borderColor: val.color, backgroundColor: `${val.color}15` },
              ]}
            >
              <Text style={[styles.modeChipText, mode === key && { color: val.color }]}>
                {val.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Temporizador */}
        <View style={styles.timerCard}>
          {/* Círculo */}
          <View style={styles.timerCircle}>
            <View style={[styles.timerCircleInner, { borderColor: `${modeConfig.color}50` }]}>
              <Text
                style={[
                  styles.timerText,
                  { color: isOvertime ? palette.danger : modeConfig.color },
                ]}
              >
                {isOvertime ? '+' : ''}
                {formatTime(remaining)}
              </Text>
              <Text style={styles.timerMode}>{modeConfig.label}</Text>
              {pomodoroCount > 0 && (
                <Text style={styles.pomodoroCount}>
                  {pomodoroCount} sesión{pomodoroCount !== 1 ? 'es' : ''}
                </Text>
              )}
              {isPaused && <Text style={styles.pausedText}>EN PAUSA</Text>}
            </View>
          </View>

          {/* ─── Controles rediseñados ─── */}
          <View style={styles.controls}>
            {/* Reset */}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Reiniciar temporizador"
              onPress={resetTimer}
              style={styles.controlBtnSecondary}
            >
              <Text style={styles.controlBtnSecondaryText}>↺</Text>
            </TouchableOpacity>

            {/* Play / Pausa — pill button con texto */}
            <TouchableOpacity
              accessibilityRole="button"
              onPress={running ? pauseTimer : startTimer}
              style={[
                styles.controlBtnPrimary,
                {
                  backgroundColor: running ? palette.elevated : `${modeConfig.color}18`,
                  borderColor: modeConfig.color,
                },
                playPress.scaleStyle,
              ]}
              onPressIn={playPress.onPressIn}
              onPressOut={playPress.onPressOut}
              activeOpacity={0.75}
            >
              <Text style={[styles.controlBtnPrimaryText, { color: modeConfig.color }]}>
                {running ? 'Pausar' : isPaused ? 'Reanudar' : 'Iniciar'}
              </Text>
            </TouchableOpacity>

            {/* Saltar */}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={mode === 'work' ? 'Saltar al descanso' : 'Saltar al trabajo'}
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
            accessibilityRole="button"
            onPress={() => selectSubject(null)} // ← cambia setSelectedSubj por selectSubject
            style={[styles.subjectChip, selectedSubj === null && styles.subjectChipActive]}
          >
            <Text
              style={[
                styles.subjectChipText,
                selectedSubj === null && styles.subjectChipTextActive,
              ]}
            >
              Sin asignatura
            </Text>
          </TouchableOpacity>
          {activeSubjectsByBlock.map((s) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={s.id}
              onPress={() => selectSubject(s.id)} // ← cambia setSelectedSubj por selectSubject
              style={[
                styles.subjectChip,
                selectedSubj === s.id && {
                  borderColor: s.color || palette.accent,
                  backgroundColor: `${s.color || palette.accent}15`,
                },
              ]}
            >
              <View
                style={[styles.subjectChipDot, { backgroundColor: s.color || palette.accent }]}
              />
              <Text
                style={[
                  styles.subjectChipText,
                  selectedSubj === s.id && { color: s.color || palette.accent },
                ]}
              >
                {s.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Reto semanal */}
        <View style={styles.goalCard}>
          <View style={styles.goalHeader}>
            <Text style={styles.sectionLabel}>RETO SEMANAL</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setShowGoalPicker(!showGoalPicker)}
            >
              <Text style={styles.goalEdit}>Cambiar</Text>
            </TouchableOpacity>
          </View>

          {showGoalPicker && (
            <View style={styles.goalPicker}>
              {WEEKLY_GOALS.map((g) => (
                <TouchableOpacity
                  accessibilityRole="button"
                  key={g}
                  onPress={() => {
                    setWeeklyGoalValue(g);
                    setShowGoalPicker(false);
                  }}
                  style={[styles.goalChip, weeklyGoal === g && styles.goalChipActive]}
                >
                  <Text
                    style={[styles.goalChipText, weeklyGoal === g && styles.goalChipTextActive]}
                  >
                    {g}h
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={styles.goalProgress}>
            <View style={styles.goalProgressTrack}>
              <View
                style={[
                  styles.goalProgressFill,
                  {
                    width: `${goalProgress * 100}%`,
                    backgroundColor: goalProgress >= 1 ? palette.success : palette.accent,
                  },
                ]}
              />
            </View>
            <Text style={styles.goalProgressText}>
              {formatHours(weekMinutes)} / {weeklyGoal}h{goalProgress >= 1 ? '  ✓' : ''}
            </Text>
          </View>
        </View>

        {/* Historial semanal */}
        {Object.keys(minutesBySubject).length > 0 && (
          <>
            <Text style={styles.sectionLabel}>ESTA SEMANA</Text>
            {activeSubjectsByBlock
              .filter((s) => minutesBySubject[s.id])
              .sort((a, b) => (minutesBySubject[b.id] || 0) - (minutesBySubject[a.id] || 0))
              .map((s) => {
                const mins = minutesBySubject[s.id] || 0;
                const maxMins = Math.max(...Object.values(minutesBySubject));
                const pct = maxMins > 0 ? mins / maxMins : 0;
                return (
                  <View key={s.id} style={styles.historyRow}>
                    <View
                      style={[styles.historyDot, { backgroundColor: s.color || palette.accent }]}
                    />
                    <Text style={styles.historyName} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <View style={styles.historyBar}>
                      <View
                        style={[
                          styles.historyBarFill,
                          { width: `${pct * 100}%`, backgroundColor: s.color || palette.accent },
                        ]}
                      />
                    </View>
                    <Text style={styles.historyTime}>{formatHours(mins)}</Text>
                  </View>
                );
              })}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── ESTILOS ──────────────────────────────────────────────────────────────────

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: palette.black },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border,
  },
  backBtn: { paddingVertical: 4, width: 60 },
  backText: { fontSize: size.body, color: palette.accent },
  headerTitle: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20 },

  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 20, flexWrap: 'wrap' },
  modeChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  modeChipText: { fontSize: size.small, fontWeight: '500', color: palette.textSecondary },

  timerCard: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 24,
    padding: 24,
    marginBottom: 20,
    alignItems: 'center',
  },

  // Círculo del temporizador
  timerCircle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: palette.elevated,
    marginBottom: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerCircleInner: {
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerText: { fontVariant: ['tabular-nums'], fontSize: 52, fontWeight: '600', letterSpacing: -2 },
  timerMode: { fontSize: size.small, color: palette.textTertiary, marginTop: 4 },
  pomodoroCount: {
    fontSize: size.caption,
    marginTop: 8,
    color: palette.textTertiary,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  pausedText: {
    fontSize: size.tiny,
    color: 'rgba(255,255,255,0.35)',
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 6,
  },

  // ── Controles ──
  controls: { flexDirection: 'row', alignItems: 'center', gap: 14, width: '100%' },

  // Botón secundario (reset, skip) — círculo pequeño
  controlBtnSecondary: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: palette.elevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.5,
    borderColor: palette.border,
  },
  controlBtnSecondaryText: { fontSize: size.large, color: palette.textSecondary },

  // Botón primario (play/pausa) — pill expansible
  controlBtnPrimary: {
    flex: 1,
    paddingVertical: 17,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  controlBtnPrimaryText: {
    fontSize: size.title,
    fontWeight: '600',
    letterSpacing: -0.3,
  },

  // Selector asignatura
  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 10,
  },
  subjectScroll: { marginBottom: 20 },
  subjectScrollContent: { gap: 8, paddingRight: 8 },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  subjectChipActive: { borderColor: palette.accent, backgroundColor: palette.accentDim },
  subjectChipDot: { width: 8, height: 8, borderRadius: 4 },
  subjectChipText: { fontSize: size.small, color: palette.textSecondary },
  subjectChipTextActive: { color: palette.accent, fontWeight: '500' },

  // Reto semanal
  goalCard: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  goalEdit: { fontSize: size.small, color: palette.accent, fontWeight: '500' },
  goalPicker: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 14 },
  goalChip: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.elevated,
  },
  goalChipActive: { borderColor: palette.accent, backgroundColor: palette.accentDim },
  goalChipText: { fontSize: size.body, fontWeight: '500', color: palette.textSecondary },
  goalChipTextActive: { color: palette.accent },
  goalProgress: { gap: 8 },
  goalProgressTrack: {
    height: 6,
    backgroundColor: palette.elevated,
    borderRadius: 3,
    overflow: 'hidden',
  },
  goalProgressFill: { height: '100%', borderRadius: 3 },
  goalProgressText: { fontSize: size.small, color: palette.textSecondary, textAlign: 'right' },

  // Historial
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  historyDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  historyName: { fontSize: size.small, color: palette.textSecondary, width: 100 },
  historyBar: {
    flex: 1,
    height: 5,
    backgroundColor: palette.elevated,
    borderRadius: 3,
    overflow: 'hidden',
  },
  historyBarFill: { height: '100%', borderRadius: 3 },
  historyTime: {
    fontSize: size.caption,
    color: palette.textTertiary,
    width: 44,
    textAlign: 'right',
  },
}));
