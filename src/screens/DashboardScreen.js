// src/screens/DashboardScreen.js

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Animated,
  TextInput,
  Modal,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { calcCurrentGrade, calcNeededGrade, getGradeColor } from '../utils/gradeCalc';
import { getDailyPhrase } from '../utils/dailyPhrases';
import { daysUntil } from '../utils/notifications';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import { useTheme } from '../theme/ThemeContext';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';
import usePressScale from '../hooks/usePressScale';

const BLOCK_LABELS = {
  trimestres: { short: 'T', name: 'Trimestre' },
  cuatrimestres: { short: 'C', name: 'Cuatrimestre' },
  semestres: { short: 'S', name: 'Semestre' },
  anual: { short: 'A', name: 'Curso' },
};

const TOTAL_BLOCKS = {
  trimestres: 3,
  cuatrimestres: 4,
  semestres: 2,
  anual: 1,
};

function calcBlockAverage(subjects, passGrade, weighted) {
  const valid = subjects.filter(
    (s) => !s.archived && !s.optional && calcCurrentGrade(s.parts, weighted) !== null,
  );
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, s) => acc + calcCurrentGrade(s.parts, weighted), 0);
  return parseFloat((sum / valid.length).toFixed(2));
}

function isBlockComplete(subjects) {
  const active = subjects.filter((s) => !s.archived);
  if (active.length === 0) return false;
  return active.every(
    (s) => s.parts.length > 0 && s.parts.every((p) => p.grade !== null && p.grade !== undefined),
  );
}

// ─── MODAL DE CELEBRACIÓN ─────────────────────────────────────────────────────

function BlockCompleteModal({ visible, onClose, blockLabel, activeBlock, average, passGrade }) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          damping: 14,
          stiffness: 150,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      scaleAnim.setValue(0);
      fadeAnim.setValue(0);
    }
  }, [visible]);

  const isGood = average !== null && average >= passGrade;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.modalOverlay, { opacity: fadeAnim }]}>
        <Animated.View style={[styles.modalCard, { transform: [{ scale: scaleAnim }] }]}>
          <Text style={[styles.modalTitle, { color: isGood ? palette.success : palette.warning }]}>
            {blockLabel} {activeBlock} completado
          </Text>
          <Text style={styles.modalDesc}>
            {isGood
              ? 'Has introducido todas las notas del bloque.'
              : 'Has registrado todas las notas. Sigue adelante.'}
          </Text>
          {average !== null && (
            <View
              style={[
                styles.modalAvgBox,
                { borderColor: isGood ? palette.success : palette.warning },
              ]}
            >
              <Text style={styles.modalAvgLabel}>MEDIA FINAL DEL BLOQUE</Text>
              <Text
                style={[
                  styles.modalAvgValue,
                  { color: isGood ? palette.success : palette.warning },
                ]}
              >
                {average.toFixed(2)}
              </Text>
              <Text
                style={[
                  styles.modalAvgStatus,
                  { color: isGood ? palette.success : palette.danger },
                ]}
              >
                {isGood ? '✓ Aprobado' : '✗ Suspenso'}
              </Text>
            </View>
          )}
          <TouchableOpacity style={styles.modalBtn} onPress={onClose}>
            <Text style={styles.modalBtnText}>Cerrar</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

// ─── HEADER COLAPSABLE ────────────────────────────────────────────────────────

const FULL_HEIGHT = 168;
const COMPACT_HEIGHT = 52;
const THRESHOLD = 55;
const EXPAND_AT = 10; // histéresis: se expande solo por debajo de este offset

// Colapsa por encima de THRESHOLD y solo si, tras encoger la cabecera (el
// ScrollView crece), todavía queda recorrido de scroll. Si no, el offset se
// recortaría a 0 y la cabecera se expandiría de nuevo en bucle.
const shouldCollapse = (value, wasCompact, metrics) => {
  if (wasCompact) return value > EXPAND_AT;
  const room = metrics.content - metrics.viewport;
  return value > THRESHOLD && room > THRESHOLD + (FULL_HEIGHT - COMPACT_HEIGHT);
};

function CollapsibleSummaryHeader({
  scrollY,
  metrics,
  subjects,
  allSubjects,
  activeBlock,
  blockAvg,
  avgDisplay,
  avgScaleAnim,
  blockLabel,
  passGrade,
  weighted,
}) {
  // Se monta de nuevo al cerrar la búsqueda: parte del scroll actual
  const initialCompact = useRef(
    shouldCollapse(scrollY.__getValue(), false, metrics.current),
  ).current;
  const [isCompact, setIsCompact] = useState(initialCompact);
  const fullOpacity = useRef(new Animated.Value(initialCompact ? 0 : 1)).current;
  const compactOpacity = useRef(new Animated.Value(initialCompact ? 1 : 0)).current;
  const prevCompact = useRef(initialCompact);

  // Escuchar scrollY y cambiar estado
  useEffect(() => {
    const listener = scrollY.addListener(({ value }) => {
      const shouldBeCompact = shouldCollapse(value, prevCompact.current, metrics.current);
      if (shouldBeCompact === prevCompact.current) return;
      prevCompact.current = shouldBeCompact;

      LayoutAnimation.configureNext({
        duration: 220,
        create: { type: 'easeInEaseOut', property: 'opacity' },
        update: { type: 'easeInEaseOut' },
      });
      setIsCompact(shouldBeCompact);

      Animated.parallel([
        Animated.timing(fullOpacity, {
          toValue: shouldBeCompact ? 0 : 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(compactOpacity, {
          toValue: shouldBeCompact ? 1 : 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    });
    return () => scrollY.removeListener(listener);
  }, []);

  const nonOptional = subjects.filter((s) => !s.optional);
  const atRisk = nonOptional.filter((s) => {
    const g = calcCurrentGrade(s.parts, weighted);
    return g !== null && g < passGrade;
  });
  const passed = nonOptional.filter((s) => {
    const g = calcCurrentGrade(s.parts, weighted);
    return g !== null && g >= passGrade;
  }).length;

  const prevAvg = (() => {
    if (activeBlock <= 1) return null;
    const prevSubs = allSubjects.filter((s) => s.block === activeBlock - 1 && !s.archived);
    return calcBlockAverage(prevSubs, passGrade, weighted);
  })();

  const diff =
    blockAvg !== null && prevAvg !== null ? parseFloat((blockAvg - prevAvg).toFixed(2)) : null;

  const isGood = blockAvg !== null && blockAvg >= passGrade;
  const gradeColor =
    blockAvg === null ? palette.textTertiary : isGood ? palette.success : palette.danger;

  return (
    <View style={[chStyles.container, { height: isCompact ? COMPACT_HEIGHT : FULL_HEIGHT }]}>
      {/* ── Estado expandido ── */}
      <Animated.View
        style={[chStyles.full, { opacity: fullOpacity }]}
        pointerEvents={isCompact ? 'none' : 'auto'}
      >
        <View style={chStyles.fullTop}>
          <View>
            <Text style={chStyles.label}>MEDIA DEL BLOQUE</Text>
            <Animated.Text
              style={[chStyles.grade, { color: gradeColor, transform: [{ scale: avgScaleAnim }] }]}
            >
              {avgDisplay !== null ? avgDisplay.toFixed(2) : '—'}
            </Animated.Text>
          </View>
          <View style={chStyles.chips}>
            <View style={chStyles.chip}>
              <Text style={chStyles.chipText}>
                {blockLabel.name} {activeBlock}
              </Text>
            </View>
            {diff !== null && (
              <View
                style={[
                  chStyles.chip,
                  {
                    backgroundColor: diff >= 0 ? palette.successDim : palette.dangerDim,
                    borderColor: diff >= 0 ? palette.success : palette.danger,
                  },
                ]}
              >
                <Text
                  style={[
                    chStyles.chipText,
                    {
                      color: diff >= 0 ? palette.success : palette.danger,
                    },
                  ]}
                >
                  {diff >= 0 ? '+' : ''}
                  {diff}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={chStyles.divider} />

        <View style={chStyles.stats}>
          <View style={chStyles.stat}>
            <Text style={chStyles.statNum}>{nonOptional.length}</Text>
            <Text style={chStyles.statLabel}>total</Text>
          </View>
          <View style={chStyles.statDivider} />
          <View style={chStyles.stat}>
            <Text style={[chStyles.statNum, { color: palette.success }]}>{passed}</Text>
            <Text style={chStyles.statLabel}>aprobadas</Text>
          </View>
          {atRisk.length > 0 && (
            <>
              <View style={chStyles.statDivider} />
              <View style={chStyles.stat}>
                <Text style={[chStyles.statNum, { color: palette.danger }]}>{atRisk.length}</Text>
                <Text style={[chStyles.statLabel, { color: palette.danger }]}>en riesgo</Text>
              </View>
            </>
          )}
        </View>
      </Animated.View>

      {/* ── Estado compacto ── */}
      <Animated.View
        style={[chStyles.compact, { opacity: compactOpacity }]}
        pointerEvents={isCompact ? 'auto' : 'none'}
      >
        <Text style={chStyles.compactLabel}>Media del bloque</Text>
        <View style={chStyles.compactRight}>
          {atRisk.length > 0 && <View style={chStyles.riskDot} />}
          <Text style={[chStyles.compactGrade, { color: gradeColor }]}>
            {avgDisplay !== null ? avgDisplay.toFixed(2) : '—'}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const chStyles = themedStyles(() => ({
  container: {
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 18,
    overflow: 'hidden',
  },
  full: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: 18,
  },
  fullTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  label: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 6,
  },
  grade: {
    fontVariant: ['tabular-nums'],
    fontSize: 40,
    fontWeight: '600',
    letterSpacing: -1.5,
    lineHeight: 44,
  },
  chips: { alignItems: 'flex-end', gap: 6, paddingTop: 4 },
  chip: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: palette.border,
    backgroundColor: palette.elevated,
  },
  chipText: {
    fontSize: size.caption,
    fontWeight: '500',
    color: palette.textSecondary,
  },
  divider: {
    height: 0.5,
    backgroundColor: palette.border,
    marginBottom: 14,
  },
  stats: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center' },
  statDivider: { width: 0.5, height: 28, backgroundColor: palette.border },
  statNum: {
    fontVariant: ['tabular-nums'],
    fontSize: size.large,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.5,
  },
  statLabel: { fontSize: size.tiny, color: palette.textTertiary, marginTop: 2 },

  compact: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  compactLabel: {
    fontSize: size.body,
    fontWeight: '500',
    color: palette.textSecondary,
  },
  compactRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactGrade: {
    fontVariant: ['tabular-nums'],
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  riskDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.danger,
  },
}));
// ─── COMPONENTE PRINCIPAL ────────────────────────────────────────────────────

export default function DashboardScreen({ navigation }) {
  const {
    profile,
    subjects,
    activeSubjectsByBlock,
    archivedSubjectsByBlock,
    activeBlock,
    changeBlock,
    deleteSubject,
    isSharedLevel,
    streak,
    scale,
    passGrade,
    weighted,
  } = useApp();

  const blockType = profile?.blocks || 'trimestres';
  const blockLabel = BLOCK_LABELS[blockType] || BLOCK_LABELS.trimestres;
  const totalBlocks = TOTAL_BLOCKS[blockType] || 3;
  const phrase = getDailyPhrase();

  const blockAvg = useMemo(
    () => calcBlockAverage(activeSubjectsByBlock, passGrade, weighted),
    [activeSubjectsByBlock, passGrade, weighted],
  );

  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [collapsedBlocks, setCollapsedBlocks] = useState(new Set());
  const [activeTag, setActiveTag] = useState(null);
  // I-2: contador animado de media
  const avgScaleAnim = useRef(new Animated.Value(1)).current;
  const prevBlockAvg = useRef(blockAvg);
  const [avgDisplay, setAvgDisplay] = useState(blockAvg);
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollMetrics = useRef({ content: 0, viewport: 0 });
  const addPress = usePressScale();

  useEffect(() => {
    AsyncStorage.getItem('@gradus_collapsed_blocks')
      .then((raw) => {
        if (raw) {
          setCollapsedBlocks(new Set(JSON.parse(raw)));
        } else {
          // Primera vez: colapsar todos excepto el bloque activo
          const defaultCollapsed = new Set(
            Array.from({ length: totalBlocks }, (_, i) => i + 1).filter((n) => n !== activeBlock),
          );
          setCollapsedBlocks(defaultCollapsed);
        }
      })
      .catch(() => {});
  }, []);

  const toggleBlock = (blockNum) => {
    LayoutAnimation.configureNext({
      duration: 280,
      create: { type: 'easeInEaseOut', property: 'opacity' },
      update: { type: 'spring', springDamping: 0.7 },
      delete: { type: 'easeInEaseOut', property: 'opacity' },
    });
    const next = new Set(collapsedBlocks);
    if (next.has(blockNum)) next.delete(blockNum);
    else next.add(blockNum);
    setCollapsedBlocks(next);
    AsyncStorage.setItem('@gradus_collapsed_blocks', JSON.stringify([...next])).catch(() => {});
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleActivateBlock = useCallback(
    async (blockNum) => {
      await changeBlock(blockNum);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    [changeBlock],
  );

  const searchAnim = useRef(new Animated.Value(0)).current;
  const headerAnim = useRef(new Animated.Value(0)).current;
  const prevComplete = useRef(false);

  useEffect(() => {
    const complete = isBlockComplete(activeSubjectsByBlock);
    if (complete && !prevComplete.current && activeSubjectsByBlock.length > 0) {
      setShowComplete(true);
    }
    prevComplete.current = complete;
  }, [activeSubjectsByBlock]);

  useEffect(() => {
    Animated.timing(headerAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);
  useEffect(() => {
    if (blockAvg === null) {
      setAvgDisplay(null);
      return;
    }

    const from = prevBlockAvg.current ?? blockAvg;
    prevBlockAvg.current = blockAvg;
    if (from === blockAvg) return;

    // Contador numérico suavizado
    const duration = 400;
    const startTime = Date.now();
    const diff = blockAvg - from;
    const timer = setInterval(() => {
      const t = Math.min((Date.now() - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setAvgDisplay(parseFloat((from + diff * eased).toFixed(2)));
      if (t >= 1) clearInterval(timer);
    }, 16);

    // Pulse spring sobre el número
    Animated.sequence([
      Animated.spring(avgScaleAnim, {
        toValue: 1.14,
        damping: 6,
        stiffness: 250,
        useNativeDriver: true,
      }),
      Animated.spring(avgScaleAnim, {
        toValue: 1,
        damping: 14,
        stiffness: 200,
        useNativeDriver: true,
      }),
    ]).start();

    return () => clearInterval(timer);
  }, [blockAvg]);

  const toggleSearch = () => {
    if (searchOpen) {
      setSearch('');
      Animated.timing(searchAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start(() =>
        setSearchOpen(false),
      );
    } else {
      setSearchOpen(true);
      Animated.timing(searchAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
    }
  };

  const handleDelete = useCallback(
    (subject) => {
      const shared = isSharedLevel && subject.groupId;
      if (shared) {
        Alert.alert(
          'Eliminar asignatura',
          `"${subject.name}" existe en todos los bloques. ¿Qué quieres hacer?`,
          [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Solo este bloque', onPress: () => deleteSubject(subject.id, false) },
            {
              text: 'Todos los bloques',
              style: 'destructive',
              onPress: () => deleteSubject(subject.id, true),
            },
          ],
        );
      } else {
        Alert.alert('Eliminar asignatura', `¿Seguro que quieres eliminar "${subject.name}"?`, [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: () => deleteSubject(subject.id, false),
          },
        ]);
      }
    },
    [isSharedLevel, deleteSubject],
  );

  return (
    <SafeAreaView style={styles.container}>
      <BlockCompleteModal
        visible={showComplete}
        onClose={() => setShowComplete(false)}
        blockLabel={blockLabel.name}
        activeBlock={activeBlock}
        average={blockAvg}
        passGrade={passGrade}
      />

      <Animated.View
        style={[
          styles.header,
          {
            opacity: headerAnim,
            transform: [
              { translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) },
            ],
          },
        ]}
      >
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting} numberOfLines={1}>
              {profile?.name || 'Estudiante'}
            </Text>
            <View style={styles.headerMeta}>
              <View style={styles.levelChip}>
                <Text style={styles.levelChipText}>
                  {profile?.level
                    ? profile.level.charAt(0).toUpperCase() + profile.level.slice(1)
                    : ''}
                </Text>
              </View>
              {streak > 1 && (
                <View style={styles.streakBadge}>
                  <Text style={styles.streakText}>{streak}d</Text>
                </View>
              )}
            </View>
          </View>
          <View style={styles.headerPrimary}>
            <TouchableOpacity
              onPress={toggleSearch}
              style={styles.iconBtn}
              hitSlop={{ top: 4, bottom: 4, left: 3, right: 3 }}
            >
              <Ionicons
                name={searchOpen ? 'close' : 'search-outline'}
                size={18}
                color={palette.textSecondary}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Stats')}
              style={styles.iconBtn}
              hitSlop={{ top: 4, bottom: 4, left: 3, right: 3 }}
            >
              <Ionicons name="stats-chart-outline" size={18} color={palette.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              style={styles.iconBtn}
              hitSlop={{ top: 4, bottom: 4, left: 3, right: 3 }}
            >
              <Ionicons name="settings-outline" size={18} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.headerSecondary}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Calendar')}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>Calendario</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Study')}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>Estudio</Text>
          </TouchableOpacity>
          {(profile?.level === 'universidad' || profile?.level === 'fp') && (
            <TouchableOpacity
              onPress={() => navigation.navigate('Graduation')}
              style={[styles.secondaryBtn, styles.secondaryBtnAccent]}
            >
              <Text style={[styles.secondaryBtnText, { color: palette.accent }]}>Graduación</Text>
            </TouchableOpacity>
          )}
          {profile?.level === 'bachillerato' && (
            <TouchableOpacity
              onPress={() => navigation.navigate('Selectividad')}
              style={[styles.secondaryBtn, styles.secondaryBtnAccent]}
            >
              <Text style={[styles.secondaryBtnText, { color: palette.accent }]}>EBAU</Text>
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>

      {searchOpen && (
        <Animated.View style={[styles.searchBar, { opacity: searchAnim }]}>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar asignatura..."
            placeholderTextColor={palette.textTertiary}
            value={search}
            onChangeText={setSearch}
            autoFocus
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.searchClear}>
              <Text style={styles.searchClearText}>✕</Text>
            </TouchableOpacity>
          )}
        </Animated.View>
      )}

      {activeSubjectsByBlock.length > 0 && !searchOpen && (
        <CollapsibleSummaryHeader
          scrollY={scrollY}
          metrics={scrollMetrics}
          subjects={activeSubjectsByBlock}
          allSubjects={subjects}
          activeBlock={activeBlock}
          blockAvg={blockAvg}
          avgDisplay={avgDisplay}
          avgScaleAnim={avgScaleAnim}
          blockLabel={blockLabel}
          passGrade={passGrade}
          weighted={weighted}
        />
      )}

      <TagFilterBar
        subjects={subjects}
        activeTag={activeTag}
        onSelect={(id) => setActiveTag((prev) => (prev === id ? null : id))}
      />

      <Animated.ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        scrollEventThrottle={16}
        onLayout={(e) => {
          scrollMetrics.current.viewport = e.nativeEvent.layout.height;
        }}
        onContentSizeChange={(_w, h) => {
          scrollMetrics.current.content = h;
        }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: false,
        })}
      >
        {!searchOpen && <UpcomingExams subjects={activeSubjectsByBlock} navigation={navigation} />}

        {Array.from({ length: totalBlocks }, (_, i) => i + 1).map((blockNum) => {
          const blockActive = subjects.filter((s) => s.block === blockNum && !s.archived);
          const blockArchived = subjects.filter((s) => s.block === blockNum && s.archived);
          const filtered = blockActive
            .filter(
              (s) =>
                search.trim().length === 0 || s.name.toLowerCase().includes(search.toLowerCase()),
            )
            .filter((s) => activeTag === null || (s.tags || []).includes(activeTag));
          const avg = calcBlockAverage(blockActive, passGrade, weighted);
          const isCollapsed = collapsedBlocks.has(blockNum);

          return (
            <BlockSection
              key={blockNum}
              blockNum={blockNum}
              blockLabel={blockLabel}
              subjects={filtered}
              archivedSubjects={blockArchived}
              average={avg}
              isCollapsed={isCollapsed}
              onToggle={() => toggleBlock(blockNum)}
              onPress={(id) => navigation.navigate('SubjectDetail', { subjectId: id })}
              onDelete={handleDelete}
              onActivate={() => handleActivateBlock(blockNum)}
              passGrade={passGrade}
              scale={scale}
              weighted={weighted}
              isSearch={search.trim().length > 0}
              isActive={blockNum === activeBlock}
            />
          );
        })}

        <TouchableOpacity
          style={[styles.addBtn, addPress.scaleStyle]}
          onPress={() => navigation.navigate('AddSubject')}
          onPressIn={addPress.onPressIn}
          onPressOut={addPress.onPressOut}
          activeOpacity={0.7}
        >
          <Text style={styles.addBtnText}>+ Nueva asignatura</Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

// ─── FILTRO POR ÁREA ─────────────────────────────────────────────────────────

const TAGS = [
  { id: 'ciencias', label: 'Ciencias' },
  { id: 'humanidades', label: 'Humanidades' },
  { id: 'idiomas', label: 'Idiomas' },
  { id: 'arte', label: 'Arte' },
  { id: 'tecnologia', label: 'Tecnología' },
  { id: 'deporte', label: 'Deporte' },
];

function TagFilterBar({ subjects, activeTag, onSelect }) {
  const usedTags = TAGS.filter((tag) => subjects.some((s) => (s.tags || []).includes(tag.id)));
  if (usedTags.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={tagStyles.scroll}
      contentContainerStyle={tagStyles.content}
    >
      <TouchableOpacity
        onPress={() => onSelect(null)}
        style={[tagStyles.chip, activeTag === null && tagStyles.chipActive]}
      >
        <Text style={[tagStyles.chipText, activeTag === null && tagStyles.chipTextActive]}>
          Todas
        </Text>
      </TouchableOpacity>
      {usedTags.map((tag) => {
        const active = activeTag === tag.id;
        return (
          <TouchableOpacity
            key={tag.id}
            onPress={() => onSelect(tag.id)}
            style={[tagStyles.chip, active && tagStyles.chipActive]}
          >
            <Text style={[tagStyles.chipText, active && tagStyles.chipTextActive]}>
              {tag.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const tagStyles = themedStyles(() => ({
  scroll: { maxHeight: 44, marginBottom: 8 },
  content: { paddingHorizontal: 20, gap: 8, alignItems: 'center' },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  chipActive: { backgroundColor: palette.accent, borderColor: palette.accent },
  chipText: { fontSize: size.small, fontWeight: '500', color: palette.textSecondary },
  chipTextActive: { color: palette.black },
}));

// ─── SECCIÓN COLAPSABLE POR BLOQUE ───────────────────────────────────────────

const BlockSection = React.memo(function BlockSection({
  blockNum,
  blockLabel,
  subjects,
  archivedSubjects,
  average,
  isCollapsed,
  onToggle,
  onPress,
  onDelete,
  onActivate,
  passGrade,
  scale,
  weighted,
  isSearch,
  isActive,
}) {
  useTheme(); // repintar al cambiar de tema (el componente está memorizado)
  const chevronAnim = useRef(new Animated.Value(isCollapsed ? 0 : 1)).current;
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    Animated.spring(chevronAnim, {
      toValue: isCollapsed ? 0 : 1,
      damping: 18,
      stiffness: 200,
      useNativeDriver: true,
    }).start();
  }, [isCollapsed]);

  const chevronRotate = chevronAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const isGood = average !== null && average >= passGrade;
  const totalParts = subjects.reduce((a, s) => a + s.parts.length, 0);
  const doneParts = subjects.reduce(
    (a, s) => a + s.parts.filter((p) => p.grade !== null).length,
    0,
  );

  return (
    <View style={blockStyles.section}>
      {/* Header */}
      <TouchableOpacity style={blockStyles.header} onPress={onToggle} activeOpacity={0.7}>
        {/* Bloque info */}
        <View style={{ flex: 1 }}>
          <View style={blockStyles.headerTop}>
            <Text style={blockStyles.blockName}>
              {blockLabel.name} {blockNum}
            </Text>
            {isActive ? (
              <View style={blockStyles.activeBadge}>
                <Text style={blockStyles.activeBadgeText}>ACTIVO</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={blockStyles.activateBtn}
                onPress={(e) => {
                  e.stopPropagation?.();
                  onActivate();
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={blockStyles.activateBtnText}>Activar</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Mini dots — visibles cuando colapsado */}
          {isCollapsed && subjects.length > 0 && (
            <View style={blockStyles.dotsRow}>
              {subjects.slice(0, 8).map((s) => (
                <View
                  key={s.id}
                  style={[blockStyles.subjectDot, { backgroundColor: s.color || palette.accent }]}
                />
              ))}
              {subjects.length > 8 && (
                <Text style={blockStyles.dotsMore}>+{subjects.length - 8}</Text>
              )}
            </View>
          )}

          {/* Info expandida — visible cuando abierto */}
          {!isCollapsed && (
            <Text style={blockStyles.blockSub}>
              {subjects.length} asignatura{subjects.length !== 1 ? 's' : ''}
              {archivedSubjects.length > 0
                ? `  ·  ${archivedSubjects.length} archivada${archivedSubjects.length !== 1 ? 's' : ''}`
                : ''}
              {totalParts > 0 ? `  ·  ${doneParts}/${totalParts} notas` : ''}
            </Text>
          )}
        </View>

        {/* Media + chevron */}
        <View style={blockStyles.headerRight}>
          <Text
            style={[
              blockStyles.average,
              {
                color:
                  average !== null
                    ? isGood
                      ? palette.success
                      : palette.danger
                    : palette.textTertiary,
              },
            ]}
          >
            {average !== null ? average.toFixed(2) : '—'}
          </Text>
          <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
            <Ionicons name="chevron-down" size={16} color={palette.textTertiary} />
          </Animated.View>
        </View>
      </TouchableOpacity>

      {/* Contenido */}
      {!isCollapsed && (
        <View style={blockStyles.body}>
          {subjects.length === 0 ? (
            <View style={blockStyles.emptyBlock}>
              <Text style={blockStyles.emptyBlockText}>
                {isSearch ? 'Sin resultados en este bloque' : 'Sin asignaturas activas'}
              </Text>
            </View>
          ) : (
            subjects.map((subject, index) => (
              <AnimatedCard
                key={subject.id}
                subject={subject}
                index={index}
                onDelete={() => onDelete(subject)}
                onPress={() => onPress(subject.id)}
                scale={scale}
                passGrade={passGrade}
                weighted={weighted}
              />
            ))
          )}

          {/* Toggle archivadas */}
          {archivedSubjects.length > 0 && (
            <TouchableOpacity
              style={blockStyles.archivedToggle}
              onPress={() => setShowArchived((v) => !v)}
            >
              <Text style={blockStyles.archivedToggleText}>
                {showArchived
                  ? 'Ocultar archivadas'
                  : `Ver ${archivedSubjects.length} archivada${archivedSubjects.length !== 1 ? 's' : ''}`}
              </Text>
              <Ionicons
                name={showArchived ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={palette.textTertiary}
              />
            </TouchableOpacity>
          )}

          {showArchived &&
            archivedSubjects.map((subject, index) => (
              <AnimatedCard
                key={subject.id}
                subject={subject}
                index={index}
                onDelete={() => onDelete(subject)}
                onPress={() => onPress(subject.id)}
                scale={scale}
                passGrade={passGrade}
                weighted={weighted}
              />
            ))}
        </View>
      )}
    </View>
  );
});

// ─── TARJETA ANIMADA ─────────────────────────────────────────────────────────

const AnimatedCard = React.memo(function AnimatedCard({
  subject,
  index,
  onPress,
  onDelete,
  scale,
  passGrade,
  weighted,
}) {
  useTheme(); // repintar al cambiar de tema (el componente está memorizado)
  const anim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      delay: index * 55,
      damping: 18,
      stiffness: 200,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, []);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.97,
      damping: 20,
      stiffness: 400,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      damping: 15,
      stiffness: 300,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) },
          { scale: pressScale },
        ],
      }}
    >
      <SubjectCard
        subject={subject}
        onPress={onPress}
        onDelete={onDelete}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        scale={scale}
        passGrade={passGrade}
        weighted={weighted}
      />
    </Animated.View>
  );
});

// ─── TARJETA DE ASIGNATURA ───────────────────────────────────────────────────

const SubjectCard = React.memo(function SubjectCard({
  subject,
  onPress,
  onDelete,
  onPressIn,
  onPressOut,
  scale,
  passGrade,
  weighted,
}) {
  useTheme(); // repintar al cambiar de tema (el componente está memorizado)
  const subjectColor = subject.color || palette.accent;
  const current = calcCurrentGrade(subject.parts, weighted);
  const result = calcNeededGrade(subject.parts, subject.objective, scale, weighted);
  const neededColor = getGradeColor(result.needed, palette);
  const completedParts = subject.parts.filter((p) => p.grade !== null).length;
  const totalParts = subject.parts.length;
  const progressPct = totalParts > 0 ? (completedParts / totalParts) * 100 : 0;
  const alreadyPass = subject.status === 'passed' || (current !== null && current >= passGrade);
  const isArchived = subject.archived || false;
  const isOptional = subject.optional || false;

  const rippleAnim = useRef(new Animated.Value(0)).current;
  const [ripplePos, setRipplePos] = useState({ x: 0, y: 0 });

  const handlePress = async (evt) => {
    const { locationX, locationY } = evt.nativeEvent;
    setRipplePos({ x: locationX, y: locationY });
    rippleAnim.setValue(0);
    Animated.timing(rippleAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const rippleScale = rippleAnim.interpolate({ inputRange: [0, 1], outputRange: [0.1, 8] });
  const rippleOpacity = rippleAnim.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.18, 0.08, 0],
  });

  return (
    <TouchableOpacity
      style={[styles.card, isArchived && styles.cardArchived]}
      onPress={handlePress}
      onLongPress={onDelete}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: ripplePos.x - 40,
          top: ripplePos.y - 40,
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: subjectColor,
          opacity: rippleOpacity,
          transform: [{ scale: rippleScale }],
          zIndex: 0,
        }}
      />
      <View
        style={[
          styles.cardSideIndicator,
          {
            backgroundColor: alreadyPass
              ? palette.success
              : current !== null && current < passGrade
                ? palette.danger
                : subjectColor,
          },
        ]}
      />
      <View style={styles.cardContentWrapper}>
        <View style={styles.cardTop}>
          <View style={styles.cardNameRow}>
            <Text
              style={[styles.cardName, isArchived && styles.cardNameArchived]}
              numberOfLines={1}
            >
              {subject.name}
            </Text>
            <View style={styles.cardBadges}>
              {isOptional && (
                <View style={styles.optionalTag}>
                  <Text style={styles.optionalTagText}>OPT</Text>
                </View>
              )}
            </View>
          </View>
          <View
            style={[
              styles.cardGradeBox,
              {
                backgroundColor: alreadyPass
                  ? palette.successDim
                  : current !== null
                    ? palette.dangerDim
                    : palette.elevated,
                borderWidth: 1,
                borderColor: alreadyPass
                  ? palette.success
                  : current !== null
                    ? palette.danger
                    : palette.border,
              },
            ]}
          >
            {current !== null ? (
              <Text
                style={[
                  styles.cardGrade,
                  { color: current >= passGrade ? palette.success : palette.danger },
                ]}
              >
                {current % 1 === 0 ? current : current.toFixed(1)}
              </Text>
            ) : (
              <Text style={styles.cardGradePlaceholder}>—</Text>
            )}
          </View>
        </View>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPct}%`, backgroundColor: subjectColor },
            ]}
          />
        </View>
        <View style={styles.cardBottom}>
          <Text style={styles.cardPartsText}>
            {completedParts}/{totalParts} evaluadas
          </Text>
          {result.achieved ? (
            <Text style={[styles.cardNeeded, { color: palette.success }]}>Obj. logrado</Text>
          ) : result.impossible ? (
            <Text style={[styles.cardNeeded, { color: palette.danger }]}>Imposible</Text>
          ) : result.needed !== null ? (
            <Text style={[styles.cardNeeded, { color: neededColor }]}>
              Necesitas {result.needed.toFixed(1)}
            </Text>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
});

// ─── PRÓXIMOS EXÁMENES ───────────────────────────────────────────────────────

function UpcomingExams({ subjects, navigation }) {
  const upcoming = subjects
    .flatMap((s) =>
      s.parts
        .filter((p) => p.examDate)
        .map((p) => ({
          subjectId: s.id,
          subjectName: s.name,
          subjectColor: s.color || palette.accent,
          partName: p.name,
          examDate: p.examDate,
          days: daysUntil(p.examDate),
        })),
    )
    .filter((e) => e.days !== null && e.days >= 0)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);

  if (upcoming.length === 0) return null;

  return (
    <View style={examStyles.container}>
      <Text style={examStyles.title}>PRÓXIMOS EXÁMENES</Text>
      {upcoming.map((exam, index) => (
        <TouchableOpacity
          key={index}
          style={examStyles.row}
          onPress={() => navigation.navigate('SubjectDetail', { subjectId: exam.subjectId })}
          activeOpacity={0.7}
        >
          <View style={[examStyles.colorBar, { backgroundColor: exam.subjectColor }]} />
          <View style={examStyles.info}>
            <Text style={examStyles.partName}>{exam.partName}</Text>
            <Text style={examStyles.subjectName}>{exam.subjectName}</Text>
          </View>
          <Text
            style={[
              examStyles.daysValue,
              exam.days === 0
                ? { color: palette.danger }
                : exam.days <= 3
                  ? { color: palette.warning }
                  : { color: palette.textSecondary },
            ]}
          >
            {exam.days === 0 ? 'Hoy' : `${exam.days}d`}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function EmptyState({ blockLabel, activeBlock, isArchived, isSearch }) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>{isArchived ? '↓' : isSearch ? '⌕' : '◎'}</Text>
      <Text style={styles.emptyTitle}>
        {isSearch ? 'Sin resultados' : isArchived ? 'Sin archivadas' : 'Sin asignaturas'}
      </Text>
      <Text style={styles.emptyText}>
        {isSearch
          ? 'No hay asignaturas que coincidan con tu búsqueda.'
          : isArchived
            ? 'No tienes asignaturas archivadas en este bloque.'
            : `Añade tus asignaturas del ${blockLabel.name} ${activeBlock} para empezar.`}
      </Text>
    </View>
  );
}

// ─── ESTILOS ──────────────────────────────────────────────────────────────────

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: palette.black },
  header: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 10, gap: 10 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flex: 1 },
  headerPrimary: { flexDirection: 'row', gap: 6 },
  greeting: { fontSize: 24, fontWeight: '600', color: palette.textPrimary, letterSpacing: -0.6 },
  headerMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 },
  levelChip: {
    backgroundColor: palette.elevated,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 6,
    paddingVertical: 2,
    paddingHorizontal: 8,
  },
  levelChipText: {
    fontSize: size.tiny,
    fontWeight: '500',
    color: palette.textSecondary,
    textTransform: 'capitalize',
  },
  streakBadge: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderWidth: 0.5,
    borderColor: 'rgba(245,158,11,0.35)',
    borderRadius: 6,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  streakText: { fontSize: size.tiny, fontWeight: '500', color: palette.warning },
  headerSecondary: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  secondaryBtn: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
  },
  secondaryBtnAccent: { backgroundColor: palette.accentDim, borderColor: palette.accent },
  secondaryBtnText: { fontSize: size.caption, fontWeight: '500', color: palette.textSecondary },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: { fontSize: size.body, color: palette.textSecondary },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: size.body, color: palette.textPrimary, paddingVertical: 12 },
  searchClear: { padding: 4 },
  searchClearText: { fontSize: size.body, color: palette.textTertiary },
  avgCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 10,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  avgLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 4,
  },
  avgValue: {
    fontVariant: ['tabular-nums'],
    fontSize: size.xlarge,
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  avgRight: { alignItems: 'flex-end', gap: 6 },
  avgStat: { fontVariant: ['tabular-nums'], fontSize: size.caption, color: palette.textTertiary },
  avgBadge: { borderWidth: 1, borderRadius: 8, paddingVertical: 4, paddingHorizontal: 10 },
  avgBadgeText: { fontSize: size.caption, fontWeight: '600' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8 },
  card: {
    backgroundColor: 'rgba(20,20,20,0.8)',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  cardArchived: { opacity: 0.4 },
  cardSideIndicator: {
    width: 3,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    height: '100%',
    position: 'absolute',
    left: 0,
    top: 0,
  },
  cardContentWrapper: { flex: 1, padding: 18, paddingLeft: 20 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cardNameRow: { flex: 1, marginRight: 16 },
  cardName: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
  },
  cardNameArchived: { color: palette.textTertiary },
  cardBadges: { flexDirection: 'row', gap: 6, marginTop: 6 },
  optionalTag: {
    backgroundColor: palette.accentDim,
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  optionalTagText: {
    fontSize: size.tiny,
    fontWeight: '700',
    color: palette.accent,
    letterSpacing: 0.5,
  },
  cardGradeBox: { borderRadius: 10, paddingVertical: 6, paddingHorizontal: 12 },
  cardGrade: {
    fontVariant: ['tabular-nums'],
    fontSize: size.large,
    fontWeight: '700',
    letterSpacing: -1.0,
  },
  cardGradePlaceholder: { fontSize: size.large, fontWeight: '700', color: palette.textTertiary },
  progressBar: {
    height: 2,
    backgroundColor: palette.elevated,
    borderRadius: 2,
    marginBottom: 14,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 2 },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardPartsText: { fontSize: size.caption, color: palette.textTertiary, fontWeight: '500' },
  cardNeeded: {
    fontVariant: ['tabular-nums'],
    fontSize: size.caption,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: 8,
  },
  addBtn: {
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: 4,
  },
  addBtnText: { fontSize: size.body, fontWeight: '500', color: palette.textSecondary },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 36, color: palette.textTertiary, marginBottom: 16 },
  emptyTitle: {
    fontSize: size.large,
    fontWeight: '600',
    color: palette.textPrimary,
    marginBottom: 10,
  },
  emptyText: {
    fontSize: size.body,
    color: palette.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: palette.elevated,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: 24,
    padding: 28,
    width: '100%',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.4,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalDesc: {
    fontSize: size.body,
    color: palette.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  modalAvgBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    width: '100%',
    marginBottom: 24,
  },
  modalAvgLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 8,
  },
  modalAvgValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 48,
    fontWeight: '600',
    letterSpacing: -2,
    lineHeight: 54,
  },
  modalAvgStatus: { fontSize: size.body, fontWeight: '600', marginTop: 6 },
  modalBtn: {
    backgroundColor: palette.accent,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 40,
  },
  modalBtnText: { fontSize: size.body, fontWeight: '600', color: palette.black },
}));

const blockStyles = themedStyles(() => ({
  section: {
    marginBottom: 10,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 18,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  blockName: {
    fontSize: size.body,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
  },
  blockSub: {
    fontSize: size.caption,
    color: palette.textTertiary,
  },
  average: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.8,
    minWidth: 48,
    textAlign: 'right',
  },

  // Mini dots (estado colapsado)
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  subjectDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotsMore: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    marginLeft: 2,
  },

  // Badges
  activeBadge: {
    backgroundColor: palette.accentDim,
    borderWidth: 0.5,
    borderColor: palette.accent,
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  activeBadgeText: {
    fontSize: size.tiny,
    fontWeight: '700',
    color: palette.accent,
    letterSpacing: 1,
  },
  activateBtn: {
    backgroundColor: palette.elevated,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  activateBtnText: {
    fontSize: size.tiny,
    fontWeight: '600',
    color: palette.textSecondary,
    letterSpacing: 0.3,
  },

  // Body
  body: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderTopWidth: 0.5,
    borderTopColor: palette.border,
    paddingTop: 12,
  },
  emptyBlock: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyBlockText: {
    fontSize: size.small,
    color: palette.textTertiary,
  },
  archivedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 10,
    borderTopWidth: 0.5,
    borderTopColor: palette.border,
  },
  archivedToggleText: {
    fontSize: size.caption,
    color: palette.textTertiary,
    fontWeight: '500',
  },
}));

const examStyles = themedStyles(() => ({
  container: {
    marginBottom: 12,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    overflow: 'hidden',
  },
  title: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingRight: 16,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  colorBar: { width: 3, height: 36, borderRadius: 2, marginHorizontal: 14 },
  info: { flex: 1 },
  partName: {
    fontSize: size.small,
    fontWeight: '500',
    color: palette.textPrimary,
    marginBottom: 2,
  },
  subjectName: { fontSize: size.caption, color: palette.textTertiary },
  daysValue: {
    fontVariant: ['tabular-nums'],
    fontSize: size.small,
    fontWeight: '600',
    minWidth: 36,
    textAlign: 'right',
  },
}));
