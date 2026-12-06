// src/screens/SubjectDetailScreen.js

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import BackButton from '../components/BackButton';
import { useApp } from '../context/AppContext';
import {
  calcCurrentGrade,
  calcNeededGrade,
  calcNeededForMH,
  getGradeColor,
} from '../utils/gradeCalc';
import { getMotivationMessage } from '../utils/motivationMessages';
import MotivationBanner from '../components/MotivationBanner';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import { useTheme } from '../theme/ThemeContext';
import themedStyles from '../theme/themedStyles';
import { daysUntil, formatExamDate } from '../utils/notifications';
import { animTiming, animSpring } from '../utils/motion';

export default function SubjectDetailScreen({ route, navigation }) {
  const { subjectId } = route.params;
  const {
    subjects,
    updateGrade,
    updateSubject,
    archiveSubject,
    addConvocatoria,
    deleteConvocatoria,
    saveTemplate,
    isSharedLevel,
    scale,
    maxGrade,
    passGrade,
    isUniversity,
    weighted,
  } = useApp();

  const [menuVisible, setMenuVisible] = useState(false);
  const [archiveModalVisible, setArchiveModalVisible] = useState(false);

  const [bannerMessage, setBannerMessage] = useState(null);
  const [editingNotes, setEditingNotes] = useState(false);
  const [savedNotes, setSavedNotes] = useState(false);

  const subject = subjects.find((s) => s.id === subjectId);

  // Estado local de notas sincronizado con subject.
  // Va antes del return anticipado (reglas de los hooks).
  const [notes, setNotes] = useState(subject?.notes || '');

  if (!subject) {
    navigation.goBack();
    return null;
  }

  const subjectColor = subject.color || palette.accent;
  const current = calcCurrentGrade(subject.parts, weighted);
  const result = calcNeededGrade(subject.parts, subject.objective, scale, weighted);
  const neededColor = getGradeColor(result.needed, palette, maxGrade);
  const completedParts = subject.parts.filter((p) => p.grade !== null).length;
  const totalParts = subject.parts.length;
  const progressPct = totalParts > 0 ? (completedParts / totalParts) * 100 : 0;
  const isArchived = subject.archived || false;
  const isPassedByConvoc = subject.status === 'passed' && current !== null && current < passGrade;

  const convocatorias = subject.convocatorias || [];
  const maxConvocatorias = subject.maxConvocatorias ?? 2;
  const countMode = subject.countMode || 'last';
  const remainingConvoc = Math.max(0, maxConvocatorias - convocatorias.length);
  const activeGrade =
    convocatorias.length === 0
      ? null
      : countMode === 'best'
        ? Math.max(...convocatorias.map((c) => c.grade))
        : convocatorias[convocatorias.length - 1].grade;

  const mhResult = isUniversity ? calcNeededForMH(subject.parts, scale) : null;

  const handleSaveNotes = async () => {
    await updateSubject(subject.id, { notes });
    setEditingNotes(false);
    setSavedNotes(true);
    setTimeout(() => setSavedNotes(false), 2000);
  };

  const handleGradeUpdate = (grade, partIndex) => {
    if (grade === null || grade === '') return;
    const isFirstGrade = completedParts === 0;
    const simulatedParts = subject.parts.map((p, i) =>
      i === partIndex ? { ...p, grade: parseFloat(grade) } : p,
    );
    const newResult = calcNeededGrade(simulatedParts, subject.objective, scale, weighted);
    const msg = getMotivationMessage(parseFloat(grade), newResult, isFirstGrade);
    if (msg) setBannerMessage(msg);
  };

  const handleArchive = () => {
    setArchiveModalVisible(true);
  };

  const doArchive = (allBlocks) => {
    setArchiveModalVisible(false);
    archiveSubject(subject.id, !isArchived, allBlocks);
    navigation.goBack();
  };

  // Menú de tres puntos — acciones secundarias
  const handleMenu = () => setMenuVisible(true);

  return (
    <SafeAreaView style={styles.container}>
      <MotivationBanner message={bannerMessage} onHide={() => setBannerMessage(null)} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Cabecera limpia */}
        <View style={[styles.header, { borderBottomColor: `${subjectColor}30` }]}>
          <BackButton onPress={() => navigation.goBack()} />

          <View style={styles.headerActions}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => navigation.navigate('AddSubject', { subjectId })}
              style={[styles.editBtn, { borderColor: subjectColor }]}
            >
              <Text style={[styles.editBtnText, { color: subjectColor }]}>Editar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Más opciones"
              onPress={handleMenu}
              style={styles.menuBtn}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <Text style={styles.menuBtnText}>⋮</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isArchived && (
            <View style={styles.statusBanner}>
              <Text style={styles.statusBannerText}>Archivada — no cuenta en la media</Text>
            </View>
          )}
          {subject.optional && !isArchived && (
            <View
              style={[
                styles.statusBanner,
                { backgroundColor: palette.accentDim, borderColor: palette.accent },
              ]}
            >
              <Text style={[styles.statusBannerText, { color: palette.accent }]}>
                Optativa — excluida de la media general
              </Text>
            </View>
          )}

          {/* Título */}
          <View style={[styles.titleBar, { backgroundColor: subjectColor }]} />
          <Text style={styles.subjectName}>{subject.name}</Text>
          <Text style={styles.subjectMeta}>
            Objetivo: {subject.objective} · {completedParts}/{totalParts} evaluadas
          </Text>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${progressPct}%`, backgroundColor: subjectColor },
              ]}
            />
          </View>
          <Text style={styles.progressLabel}>{progressPct.toFixed(0)}% completado</Text>
          <NextExamBadge parts={subject.parts} subjectColor={subjectColor} />

          <SummaryCard
            current={current}
            result={result}
            neededColor={neededColor}
            objective={subject.objective}
            subjectColor={subjectColor}
            scale={scale}
            maxGrade={maxGrade}
            passGrade={passGrade}
            weighted={weighted}
            isPassedByConvoc={isPassedByConvoc}
          />

          {/* MH */}
          {isUniversity &&
            mhResult &&
            !mhResult.achieved &&
            !mhResult.impossible &&
            mhResult.needed !== null && (
              <View style={styles.mhCard}>
                <Text style={styles.mhLabel}>MATRICULA DE HONOR</Text>
                <View
                  style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}
                >
                  <Text style={styles.mhDesc}>Necesitas sacar</Text>
                  <Text style={styles.mhValue}>{mhResult.needed.toFixed(2)}</Text>
                  <Text style={styles.mhDesc}>
                    en el {mhResult.remainingWeight?.toFixed(0)}% restante
                  </Text>
                </View>
              </View>
            )}
          {isUniversity && mhResult?.achieved && (
            <View
              style={[
                styles.mhCard,
                { backgroundColor: 'rgba(245,158,11,0.10)', borderColor: 'rgba(245,158,11,0.40)' },
              ]}
            >
              <Text style={styles.mhLabel}>MATRICULA DE HONOR</Text>
              <Text style={[styles.mhDesc, { color: palette.warning }]}>
                La MH esta a tu alcance. Mantén el nivel.
              </Text>
            </View>
          )}

          {/* Partes */}
          <Text style={styles.sectionLabel}>PARTES DE EVALUACION</Text>
          {subject.parts.map((part, index) => (
            <GradeRow
              key={index}
              part={part}
              index={index}
              subjectId={subjectId}
              updateGrade={updateGrade}
              subjectColor={subjectColor}
              maxGrade={maxGrade}
              onGradeSaved={(grade) => handleGradeUpdate(grade, index)}
            />
          ))}

          {/* Apuntes */}
          <NotesSection
            notes={notes}
            setNotes={setNotes}
            editing={editingNotes}
            setEditing={setEditingNotes}
            saved={savedNotes}
            onSave={handleSaveNotes}
            subjectColor={subjectColor}
          />

          {/* Convocatorias */}
          {isUniversity && subject.maxConvocatorias !== undefined && (
            <ConvocatoriasSection
              convocatorias={convocatorias}
              maxConvocatorias={maxConvocatorias}
              countMode={countMode}
              remainingConvoc={remainingConvoc}
              activeGrade={activeGrade}
              subjectId={subjectId}
              subjectColor={subjectColor}
              maxGrade={maxGrade}
              passGrade={passGrade}
              addConvocatoria={addConvocatoria}
              deleteConvocatoria={deleteConvocatoria}
            />
          )}

          <View style={{ height: 48 }} />
        </ScrollView>
      </KeyboardAvoidingView>
      <SubjectMenuModal
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        subjectName={subject.name}
        isArchived={isArchived}
        onSimulate={() => {
          setMenuVisible(false);
          setTimeout(() => navigation.navigate('Simulator', { subjectId }), 300);
        }}
        onSaveTemplate={async () => {
          setMenuVisible(false);
          await saveTemplate(subject);
          setTimeout(() => setBannerMessage('Plantilla guardada'), 300);
        }}
        onArchive={() => {
          setMenuVisible(false);
          setTimeout(() => handleArchive(), 300);
        }}
      />
      <ArchiveModal
        visible={archiveModalVisible}
        onClose={() => setArchiveModalVisible(false)}
        subjectName={subject.name}
        isArchived={isArchived}
        isShared={!!(isSharedLevel && subject.groupId)}
        onConfirm={doArchive}
      />
    </SafeAreaView>
  );
}
// ─── BADGE DE PRÓXIMO EXAMEN ─────────────────────────────────────────────────

function NextExamBadge({ parts, subjectColor }) {
  const upcoming = parts
    .filter((p) => p.examDate)
    .map((p) => ({ ...p, days: daysUntil(p.examDate) }))
    .filter((p) => p.days !== null && p.days >= 0)
    .sort((a, b) => a.days - b.days);

  if (upcoming.length === 0) return null;

  const next = upcoming[0];
  const urgent = next.days <= 3;
  const color = next.days === 0 ? palette.danger : urgent ? palette.warning : subjectColor;

  return (
    <View
      style={[nextExamStyles.badge, { borderColor: `${color}40`, backgroundColor: `${color}10` }]}
    >
      <View style={[nextExamStyles.dot, { backgroundColor: color }]} />
      <Text style={[nextExamStyles.label, { color }]}>
        {next.days === 0
          ? `${next.name} — Hoy`
          : next.days === 1
            ? `${next.name} — Mañana`
            : `${next.name} — ${next.days} días (${formatExamDate(next.examDate)})`}
      </Text>
    </View>
  );
}

const nextExamStyles = themedStyles(() => ({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    borderWidth: 0.5,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 20,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontSize: size.caption, fontWeight: '500' },
}));
// ─── TARJETA RESUMEN ─────────────────────────────────────────────────────────

function SummaryCard({
  current,
  result,
  neededColor,
  objective,
  subjectColor,
  maxGrade,
  passGrade,
  weighted,
  isPassedByConvoc,
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    Animated.sequence([
      animSpring(scaleAnim, {
        toValue: 1.025,
        damping: 6,
        stiffness: 220,
        useNativeDriver: true,
      }),
      animSpring(scaleAnim, {
        toValue: 1,
        damping: 14,
        stiffness: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [current, scaleAnim]);

  const isApproved = isPassedByConvoc || (current !== null && current >= passGrade);
  const isRed = result.needed !== null && result.needed > maxGrade * 0.9;

  return (
    <Animated.View
      style={[
        styles.summaryCard,
        {
          transform: [{ scale: scaleAnim }],
          borderColor: isApproved ? palette.success : isRed ? palette.danger : palette.border,
          backgroundColor: isApproved
            ? palette.successDim
            : isRed
              ? palette.dangerDim
              : palette.surface,
        },
      ]}
    >
      <View style={styles.summaryTop}>
        <View style={styles.summaryLeft}>
          <Text style={styles.summaryLbl}>{weighted ? 'ACUMULADO' : 'MEDIA'}</Text>
          <Text
            style={[
              styles.summaryGrade,
              {
                color: isApproved
                  ? palette.success
                  : current !== null && current < passGrade
                    ? palette.danger
                    : subjectColor,
              },
            ]}
          >
            {current !== null ? current.toFixed(2) : '—'}
          </Text>
          <Text style={styles.summaryMeta}>
            Obj {objective} · Aprobado {passGrade}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          {result.achieved ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: palette.successDim, borderColor: palette.successGlow },
              ]}
            >
              <Text style={[styles.badgeText, { color: palette.success }]}>Logrado</Text>
            </View>
          ) : result.impossible ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: palette.dangerDim, borderColor: palette.danger },
              ]}
            >
              <Text style={[styles.badgeText, { color: palette.danger }]}>Imposible</Text>
            </View>
          ) : (
            <View
              style={[
                styles.badge,
                { backgroundColor: palette.elevated, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.badgeText, { color: palette.textSecondary }]}>En curso</Text>
            </View>
          )}
          {current !== null && (
            <View
              style={[
                styles.badge,
                isApproved
                  ? { backgroundColor: palette.successDim, borderColor: palette.success }
                  : { backgroundColor: palette.dangerDim, borderColor: palette.danger },
              ]}
            >
              <Text
                style={[styles.badgeText, { color: isApproved ? palette.success : palette.danger }]}
              >
                {isApproved ? 'Aprobado' : 'Suspenso'}
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.sep, { backgroundColor: palette.border }]} />

      {result.achieved ? (
        <Text style={[styles.neededText, { color: palette.success }]}>
          Objetivo personal alcanzado
        </Text>
      ) : result.impossible ? (
        <Text style={[styles.neededText, { color: palette.danger }]}>
          El objetivo ya no es alcanzable
        </Text>
      ) : result.needed !== null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={styles.neededLabel}>Necesitas</Text>
          <Text
            style={[
              styles.neededValue,
              { color: neededColor },
              isRed && {
                textShadowColor: palette.danger,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 10,
              },
            ]}
          >
            {result.needed.toFixed(2)}
          </Text>
          <Text style={styles.neededLabel}>
            {weighted
              ? `en ${result.remainingWeight?.toFixed(0)}% restante`
              : `en ${result.pendingCount} parte${result.pendingCount !== 1 ? 's' : ''}`}
          </Text>
        </View>
      ) : (
        <Text style={styles.neededLabel}>Introduce notas para ver el cálculo</Text>
      )}
    </Animated.View>
  );
}

// ─── FILA DE NOTA ─────────────────────────────────────────────────────────────

const GradeRow = React.memo(function GradeRow({
  part,
  index,
  subjectId,
  updateGrade,
  subjectColor,
  maxGrade,
  onGradeSaved,
}) {
  useTheme(); // repintar al cambiar de tema (el componente está memorizado)
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(
    part.grade !== null && part.grade !== undefined ? part.grade.toString() : '',
  );
  const [comment, setComment] = useState(part.comment || '');
  const flashAnim = useRef(new Animated.Value(0)).current;
  const gradeScale = useRef(new Animated.Value(1)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const entranceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    animTiming(entranceAnim, {
      toValue: 1,
      duration: 280,
      delay: index * 55, // 55ms entre cada fila
      useNativeDriver: true,
    }).start();
  }, []);

  const springGrade = () => {
    Animated.sequence([
      animSpring(gradeScale, {
        toValue: 1.18,
        damping: 6,
        stiffness: 300,
        useNativeDriver: true,
      }),
      animSpring(gradeScale, {
        toValue: 1,
        damping: 10,
        stiffness: 200,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const shakeRow = () => {
    Animated.sequence([
      animTiming(shakeAnim, { toValue: 6, duration: 50, useNativeDriver: true }),
      animTiming(shakeAnim, { toValue: -6, duration: 50, useNativeDriver: true }),
      animTiming(shakeAnim, { toValue: 4, duration: 50, useNativeDriver: true }),
      animTiming(shakeAnim, { toValue: -4, duration: 50, useNativeDriver: true }),
      animTiming(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const handleSave = async () => {
    const parsed = parseFloat(value.replace(',', '.'));
    if (value === '') {
      await updateGrade(subjectId, index, '', '');
    } else if (!isNaN(parsed) && parsed >= 0 && parsed <= maxGrade) {
      await updateGrade(subjectId, index, parsed, comment);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onGradeSaved(parsed);
      springGrade();
      Animated.sequence([
        animTiming(flashAnim, { toValue: 1, duration: 200, useNativeDriver: false }),
        animTiming(flashAnim, { toValue: 0, duration: 600, useNativeDriver: false }),
      ]).start();
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      shakeRow();
      setValue(part.grade !== null && part.grade !== undefined ? part.grade.toString() : '');
    }
    setEditing(false);
  };

  const borderColor = flashAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [palette.border, subjectColor],
  });
  const hasGrade = part.grade !== null && part.grade !== undefined;

  return (
    <Animated.View
      style={{
        opacity: entranceAnim,
        transform: [
          { translateY: entranceAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
        ],
      }}
    >
      <Animated.View
        style={[styles.gradeRow, { borderColor, transform: [{ translateX: shakeAnim }] }]}
      >
        <View style={[styles.gradeAccent, { backgroundColor: subjectColor }]} />
        <View style={styles.gradeContent}>
          <View style={styles.gradeTop}>
            <View style={styles.gradeInfo}>
              <Text style={styles.gradeName}>{part.name}</Text>
              <Text style={styles.gradeWeight}>{part.weight}%</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              {editing ? (
                <TextInput
                  accessibilityLabel={`Nota de ${part.name}`}
                  style={[styles.gradeInput, { color: subjectColor }]}
                  value={value}
                  onChangeText={(v) => setValue(v.replace(',', '.'))}
                  keyboardType="decimal-pad"
                  autoFocus
                  onSubmitEditing={() => {}}
                  maxLength={6}
                  selectTextOnFocus
                />
              ) : (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setEditing(true)}
                  style={styles.gradeTap}
                >
                  {hasGrade ? (
                    <Animated.Text
                      style={[
                        styles.gradeValue,
                        { color: subjectColor, transform: [{ scale: gradeScale }] },
                      ]}
                    >
                      {part.grade % 1 === 0 ? part.grade : part.grade.toFixed(2)}
                    </Animated.Text>
                  ) : (
                    <Text style={styles.gradePlaceholder}>Añadir nota</Text>
                  )}
                </TouchableOpacity>
              )}
              {hasGrade && !editing && (
                <Text style={styles.gradeContrib}>
                  +{(part.grade * (part.weight / 100)).toFixed(2)} pts
                </Text>
              )}
            </View>
          </View>

          {editing && (
            <View style={styles.commentRow}>
              <TextInput
                accessibilityLabel="Comentario sobre la nota"
                style={styles.commentInput}
                placeholder="Comentario (opcional)..."
                placeholderTextColor={palette.textTertiary}
                value={comment}
                onChangeText={setComment}
                returnKeyType="done"
                onSubmitEditing={handleSave}
                maxLength={80}
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Guardar nota"
                onPress={handleSave}
                style={[styles.saveGradeBtn, { backgroundColor: subjectColor }]}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <Text style={styles.saveGradeBtnText}>✓</Text>
              </TouchableOpacity>
            </View>
          )}

          {!editing && hasGrade && part.comment && (
            <Text style={styles.savedComment}>“{part.comment}”</Text>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
});

// ─── NOTAS ───────────────────────────────────────────────────────────────────

function NotesSection({ notes, setNotes, editing, setEditing, saved, onSave, subjectColor }) {
  return (
    <View style={noteStyles.container}>
      <View style={noteStyles.header}>
        <Text style={noteStyles.label}>APUNTES</Text>
        {saved ? (
          <Text style={[noteStyles.action, { color: palette.success }]}>Guardado</Text>
        ) : editing ? (
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <TouchableOpacity accessibilityRole="button" onPress={() => setEditing(false)}>
              <Text style={noteStyles.action}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" onPress={onSave}>
              <Text style={[noteStyles.action, { color: subjectColor, fontWeight: '600' }]}>
                Guardar
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity accessibilityRole="button" onPress={() => setEditing(true)}>
            <Text style={[noteStyles.action, { color: subjectColor }]}>
              {notes ? 'Editar' : '+ Añadir'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
      {editing ? (
        <TextInput
          accessibilityLabel="Apuntes de la asignatura"
          style={[noteStyles.input, { borderColor: subjectColor }]}
          value={notes}
          onChangeText={setNotes}
          multiline
          autoFocus
          placeholder="Apuntes, recordatorios, fechas importantes..."
          placeholderTextColor={palette.textTertiary}
          textAlignVertical="top"
        />
      ) : notes ? (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => setEditing(true)}
          activeOpacity={0.7}
        >
          <Text style={noteStyles.noteText}>{notes}</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => setEditing(true)}
          style={noteStyles.emptyBtn}
        >
          <Text style={noteStyles.emptyText}>Toca para añadir apuntes sobre esta asignatura.</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── CONVOCATORIAS ───────────────────────────────────────────────────────────

const CONVOC_TYPES = [
  { value: 'ordinaria', label: 'Ordinaria' },
  { value: 'extraordinaria', label: 'Extraordinaria' },
  { value: 'especial', label: 'Especial' },
];

function ConvocatoriasSection({
  convocatorias,
  countMode,
  remainingConvoc,
  activeGrade,
  subjectId,
  subjectColor,
  maxGrade,
  passGrade,
  addConvocatoria,
  deleteConvocatoria,
}) {
  const [showForm, setShowForm] = useState(false);
  const [gradeVal, setGradeVal] = useState('');
  const [typeVal, setTypeVal] = useState('ordinaria');
  const [noteVal, setNoteVal] = useState('');

  const isApproved = activeGrade !== null && activeGrade >= passGrade;

  const handleAdd = async () => {
    const parsed = parseFloat(gradeVal.replace(',', '.'));
    if (isNaN(parsed) || parsed < 0 || parsed > maxGrade) return;
    await addConvocatoria(subjectId, { grade: parsed, type: typeVal, note: noteVal.trim() });
    await Haptics.notificationAsync(
      parsed >= passGrade
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning,
    );
    setGradeVal('');
    setNoteVal('');
    setTypeVal('ordinaria');
    setShowForm(false);
  };

  return (
    <View style={{ marginBottom: 32 }}>
      <Text style={styles.sectionLabel}>CONVOCATORIAS</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        {[
          { label: String(convocatorias.length), sub: 'Usadas' },
          {
            label: String(remainingConvoc),
            sub: 'Restantes',
            danger: remainingConvoc <= 1 && convocatorias.length > 0,
          },
          {
            label: activeGrade !== null ? activeGrade.toFixed(2) : '—',
            sub: countMode === 'best' ? 'Mejor' : 'Ultima',
            success: activeGrade !== null && activeGrade >= passGrade,
          },
          {
            label: activeGrade !== null ? (isApproved ? '✓' : '✗') : '—',
            sub: isApproved ? 'Aprobada' : 'Suspenso',
            success: isApproved,
            danger: activeGrade !== null && !isApproved,
          },
        ].map((item, i) => (
          <View key={i} style={cStyles.summaryBox}>
            <Text
              style={[
                cStyles.summaryNum,
                item.danger && { color: palette.danger },
                item.success && { color: palette.success },
              ]}
            >
              {item.label}
            </Text>
            <Text style={cStyles.summaryLbl}>{item.sub}</Text>
          </View>
        ))}
      </View>

      {remainingConvoc === 1 && !isApproved && convocatorias.length > 0 && (
        <View style={cStyles.alertBox}>
          <Text style={cStyles.alertText}>Queda 1 convocatoria. A por ella.</Text>
        </View>
      )}
      {remainingConvoc === 0 && !isApproved && (
        <View
          style={[
            cStyles.alertBox,
            { borderColor: palette.danger, backgroundColor: palette.dangerDim },
          ]}
        >
          <Text style={[cStyles.alertText, { color: palette.danger }]}>
            Has agotado todas las convocatorias sin aprobar.
          </Text>
        </View>
      )}

      {convocatorias.map((c, i) => {
        const isActive =
          countMode === 'best' ? c.grade === activeGrade : i === convocatorias.length - 1;
        return (
          <View key={c.id} style={[cStyles.histRow, isActive && { borderColor: subjectColor }]}>
            <View
              style={[
                cStyles.histAccent,
                { backgroundColor: isActive ? subjectColor : palette.elevated },
              ]}
            />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={cStyles.histType}>
                  {CONVOC_TYPES.find((t) => t.value === c.type)?.label || c.type}
                </Text>
                {isActive && (
                  <View
                    style={[
                      cStyles.countsBadge,
                      { borderColor: subjectColor, backgroundColor: `${subjectColor}15` },
                    ]}
                  >
                    <Text style={[cStyles.countsText, { color: subjectColor }]}>Cuenta</Text>
                  </View>
                )}
              </View>
              {c.note ? <Text style={cStyles.histNote}>{c.note}</Text> : null}
              <Text style={cStyles.histDate}>
                {new Date(c.createdAt).toLocaleDateString('es-ES')}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text
                style={[
                  cStyles.histGrade,
                  { color: c.grade >= passGrade ? palette.success : palette.danger },
                ]}
              >
                {c.grade.toFixed(2)}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Eliminar convocatoria"
                onPress={() =>
                  Alert.alert('Eliminar', '¿Eliminar esta convocatoria?', [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Eliminar',
                      style: 'destructive',
                      onPress: () => deleteConvocatoria(subjectId, c.id),
                    },
                  ])
                }
              >
                <Text style={{ fontSize: size.caption, color: palette.textTertiary, padding: 4 }}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}

      {showForm ? (
        <View style={cStyles.form}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            {CONVOC_TYPES.map((t) => (
              <TouchableOpacity
                accessibilityRole="button"
                key={t.value}
                onPress={() => setTypeVal(t.value)}
                style={[
                  cStyles.typeChip,
                  typeVal === t.value && {
                    borderColor: subjectColor,
                    backgroundColor: `${subjectColor}15`,
                  },
                ]}
              >
                <Text
                  style={[
                    { fontSize: size.small, color: palette.textSecondary },
                    typeVal === t.value && { color: subjectColor },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 12 }}>
            <TextInput
              accessibilityLabel="Nota de la convocatoria"
              style={[cStyles.gradeInput, { color: subjectColor }]}
              placeholder={`0–${maxGrade}`}
              placeholderTextColor={palette.textTertiary}
              value={gradeVal}
              onChangeText={(v) => setGradeVal(v.replace(',', '.'))}
              keyboardType="decimal-pad"
              maxLength={6}
              autoFocus
            />
            <Text style={{ fontSize: size.title, color: palette.textTertiary }}>/ {maxGrade}</Text>
          </View>
          <TextInput
            accessibilityLabel="Comentario sobre la convocatoria"
            style={cStyles.noteInput}
            placeholder="Comentario (opcional)..."
            placeholderTextColor={palette.textTertiary}
            value={noteVal}
            onChangeText={setNoteVal}
            maxLength={80}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setShowForm(false);
                setGradeVal('');
                setNoteVal('');
              }}
              style={[cStyles.formBtn, { borderWidth: 1, borderColor: palette.border }]}
            >
              <Text style={{ fontSize: size.body, color: palette.textSecondary }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleAdd}
              disabled={gradeVal === ''}
              style={[
                cStyles.formBtn,
                { backgroundColor: gradeVal !== '' ? subjectColor : palette.elevated },
              ]}
            >
              <Text
                style={{
                  fontSize: size.body,
                  fontWeight: '600',
                  color: gradeVal !== '' ? palette.black : palette.textTertiary,
                }}
              >
                Guardar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        remainingConvoc > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setShowForm(true)}
            style={[cStyles.addBtn, { borderColor: subjectColor }]}
          >
            <Text style={[{ fontSize: size.body, fontWeight: '500' }, { color: subjectColor }]}>
              + Añadir convocatoria ({remainingConvoc} restante{remainingConvoc !== 1 ? 's' : ''})
            </Text>
          </TouchableOpacity>
        )
      )}
    </View>
  );
}
function SubjectMenuModal({
  visible,
  onClose,
  subjectName,
  isArchived,
  onSimulate,
  onSaveTemplate,
  onArchive,
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        style={menuModalStyles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={1}
          style={menuModalStyles.sheet}
        >
          <View style={menuModalStyles.handle} />

          <Text style={menuModalStyles.sheetTitle} numberOfLines={1}>
            {subjectName}
          </Text>

          <TouchableOpacity
            accessibilityRole="button"
            style={menuModalStyles.option}
            onPress={onSimulate}
          >
            <Text style={menuModalStyles.optionText}>Simular notas</Text>
          </TouchableOpacity>

          <View style={menuModalStyles.divider} />

          <TouchableOpacity
            accessibilityRole="button"
            style={menuModalStyles.option}
            onPress={onSaveTemplate}
          >
            <Text style={menuModalStyles.optionText}>Guardar como plantilla</Text>
          </TouchableOpacity>

          <View style={menuModalStyles.divider} />

          <TouchableOpacity
            accessibilityRole="button"
            style={menuModalStyles.option}
            onPress={onArchive}
          >
            <Text style={[menuModalStyles.optionText, { color: palette.warning }]}>
              {isArchived ? 'Activar asignatura' : 'Archivar asignatura'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={menuModalStyles.cancelBtn}
            onPress={onClose}
          >
            <Text style={menuModalStyles.cancelText}>Cancelar</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const menuModalStyles = themedStyles(() => ({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: palette.elevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 0.5,
    borderColor: palette.border,
    paddingBottom: 40,
    paddingTop: 12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.borderStrong,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: size.small,
    color: palette.textTertiary,
    textAlign: 'center',
    paddingHorizontal: 24,
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  option: {
    paddingVertical: 18,
    paddingHorizontal: 28,
  },
  optionText: {
    fontSize: size.title,
    color: palette.textPrimary,
    fontWeight: '400',
  },
  divider: {
    height: 0.5,
    backgroundColor: palette.border,
    marginHorizontal: 16,
  },
  cancelBtn: {
    marginTop: 12,
    marginHorizontal: 16,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
  },
}));

function ArchiveModal({ visible, onClose, subjectName, isArchived, isShared, onConfirm }) {
  const actionLabel = isArchived ? 'Desarchivar' : 'Archivar';
  const desc = isShared
    ? `"${subjectName}" existe en todos los bloques. ¿A cuáles afecta?`
    : isArchived
      ? `Volver a activar "${subjectName}" en la media.`
      : `"${subjectName}" quedará guardada pero no contará en la media.`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        style={archiveStyles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity accessibilityRole="button" activeOpacity={1} style={archiveStyles.card}>
          <Text style={archiveStyles.title}>{actionLabel} asignatura</Text>
          <Text style={archiveStyles.desc}>{desc}</Text>

          {isShared ? (
            // Shared: tres opciones
            <>
              <TouchableOpacity
                accessibilityRole="button"
                style={archiveStyles.optionBtn}
                onPress={() => onConfirm(false)}
              >
                <Text style={archiveStyles.optionText}>Solo este bloque</Text>
              </TouchableOpacity>
              <View style={archiveStyles.divider} />
              <TouchableOpacity
                accessibilityRole="button"
                style={archiveStyles.optionBtn}
                onPress={() => onConfirm(true)}
              >
                <Text style={[archiveStyles.optionText, { color: palette.warning }]}>
                  Todos los bloques
                </Text>
              </TouchableOpacity>
              <View style={archiveStyles.divider} />
              <TouchableOpacity
                accessibilityRole="button"
                style={archiveStyles.optionBtn}
                onPress={onClose}
              >
                <Text style={[archiveStyles.optionText, { color: palette.textTertiary }]}>
                  Cancelar
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            // Normal: confirmar o cancelar
            <View style={archiveStyles.actions}>
              <TouchableOpacity
                accessibilityRole="button"
                style={archiveStyles.btnCancel}
                onPress={onClose}
              >
                <Text style={archiveStyles.btnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  archiveStyles.btnConfirm,
                  { backgroundColor: isArchived ? palette.accent : palette.warning },
                ]}
                onPress={() => onConfirm(false)}
              >
                <Text style={archiveStyles.btnConfirmText}>{actionLabel}</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const archiveStyles = themedStyles(() => ({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: palette.elevated,
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: palette.border,
    padding: 24,
    width: '100%',
  },
  title: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  desc: {
    fontSize: size.body,
    color: palette.textSecondary,
    lineHeight: 21,
    marginBottom: 24,
  },
  // Para el caso shared (lista de opciones)
  optionBtn: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  optionText: {
    fontSize: size.title,
    color: palette.accent,
    fontWeight: '500',
  },
  divider: {
    height: 0.5,
    backgroundColor: palette.border,
  },
  // Para el caso normal (dos botones)
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  btnCancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: palette.border,
  },
  btnCancelText: {
    fontSize: size.body,
    color: palette.textSecondary,
    fontWeight: '500',
  },
  btnConfirm: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnConfirmText: {
    fontSize: size.body,
    fontWeight: '600',
    color: palette.black,
  },
}));
// ─── ESTILOS ─────────────────────────────────────────────────────────────────

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: palette.black },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
  },
  backBtn: { width: 60 },
  backText: { fontSize: size.body, color: palette.accent },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  editBtnText: { fontSize: size.small, fontWeight: '600' },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtnText: { fontSize: size.large, color: palette.textSecondary, lineHeight: 22 },
  scroll: { flex: 1, paddingHorizontal: 20 },
  statusBanner: {
    backgroundColor: palette.elevated,
    borderWidth: 0.5,
    borderColor: palette.borderStrong,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 16,
    marginBottom: 4,
    alignSelf: 'flex-start',
  },
  statusBannerText: { fontSize: size.caption, color: palette.textSecondary },
  titleBar: { width: 36, height: 3, borderRadius: 2, marginTop: 20, marginBottom: 12 },
  subjectName: {
    fontSize: 32,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.8,
    marginBottom: 6,
  },
  subjectMeta: { fontSize: size.small, color: palette.textSecondary, marginBottom: 14 },
  progressTrack: {
    height: 3,
    backgroundColor: palette.elevated,
    borderRadius: 2,
    marginBottom: 6,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 2 },
  progressLabel: { fontSize: size.tiny, color: palette.textTertiary, marginBottom: 24 },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 22,
    marginBottom: 16,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  summaryLeft: { flex: 1 },
  summaryLbl: {
    fontSize: size.tiny,
    letterSpacing: 1.5,
    color: palette.textTertiary,
    fontWeight: '700',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  summaryGrade: {
    fontVariant: ['tabular-nums'],
    fontSize: size.hero,
    fontWeight: '700',
    letterSpacing: -3,
    lineHeight: 54,
  },
  summaryMeta: {
    fontSize: size.caption,
    color: palette.textTertiary,
    marginTop: 6,
    fontWeight: '500',
  },
  badge: { borderWidth: 1, borderRadius: 8, paddingVertical: 5, paddingHorizontal: 10 },
  badgeText: { fontSize: size.tiny, fontWeight: '700', letterSpacing: 0.3 },
  sep: { height: 1, marginBottom: 16 },
  neededLabel: { fontSize: size.small, color: palette.textTertiary, fontWeight: '500' },
  neededValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  neededText: { fontSize: size.small, fontWeight: '600', lineHeight: 20 },
  mhCard: {
    backgroundColor: 'rgba(245,158,11,0.06)',
    borderWidth: 0.5,
    borderColor: 'rgba(245,158,11,0.25)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },
  mhLabel: {
    fontSize: size.tiny,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.warning,
    marginBottom: 8,
    opacity: 0.8,
  },
  mhDesc: { fontSize: size.small, color: palette.textSecondary },
  mhValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 22,
    fontWeight: '600',
    color: palette.warning,
    letterSpacing: -0.5,
  },
  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.textTertiary,
    marginBottom: 10,
  },
  gradeRow: {
    flexDirection: 'row',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderRadius: 14,
    marginBottom: 8,
    overflow: 'hidden',
  },
  gradeAccent: { width: 3 },
  gradeContent: { flex: 1, padding: 14 },
  gradeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gradeInfo: { flex: 1 },
  gradeName: {
    fontSize: size.body,
    fontWeight: '500',
    color: palette.textPrimary,
    marginBottom: 2,
  },
  gradeWeight: { fontSize: size.caption, color: palette.textTertiary },
  gradeTap: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: palette.elevated,
    borderRadius: 8,
  },
  gradeValue: {
    fontVariant: ['tabular-nums'],
    fontSize: size.title,
    fontWeight: '600',
    minWidth: 36,
    textAlign: 'center',
  },
  gradePlaceholder: { fontSize: size.small, color: palette.textTertiary },
  gradeInput: {
    fontSize: size.title,
    fontWeight: '600',
    minWidth: 60,
    textAlign: 'center',
    backgroundColor: palette.elevated,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  gradeContrib: {
    fontVariant: ['tabular-nums'],
    fontSize: size.tiny,
    color: palette.textTertiary,
    marginTop: 3,
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: palette.border,
  },
  commentInput: {
    flex: 1,
    fontSize: size.small,
    color: palette.textPrimary,
    backgroundColor: palette.elevated,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  saveGradeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveGradeBtnText: { fontSize: size.title, fontWeight: '700', color: palette.black },
  savedComment: {
    fontSize: size.caption,
    color: palette.textTertiary,
    marginTop: 8,
    fontStyle: 'italic',
  },
}));

const noteStyles = themedStyles(() => ({
  container: {
    marginBottom: 20,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  label: {
    fontSize: size.tiny,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.textTertiary,
  },
  action: { fontSize: size.small, color: palette.textSecondary },
  input: {
    fontSize: size.body,
    color: palette.textPrimary,
    lineHeight: 22,
    minHeight: 100,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    backgroundColor: palette.elevated,
  },
  noteText: { fontSize: size.body, color: palette.textSecondary, lineHeight: 22 },
  emptyBtn: {
    borderWidth: 0.5,
    borderColor: palette.border,
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 14,
  },
  emptyText: { fontSize: size.small, color: palette.textTertiary, lineHeight: 20 },
}));

const cStyles = themedStyles(() => ({
  summaryBox: {
    flex: 1,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  summaryNum: {
    fontVariant: ['tabular-nums'],
    fontSize: size.large,
    fontWeight: '600',
    color: palette.textPrimary,
  },
  summaryLbl: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    marginTop: 2,
    textAlign: 'center',
  },
  alertBox: {
    backgroundColor: 'rgba(245,158,11,0.08)',
    borderWidth: 0.5,
    borderColor: 'rgba(245,158,11,0.30)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  alertText: { fontSize: size.small, color: palette.warning, fontWeight: '500' },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
  histAccent: { width: 3, alignSelf: 'stretch' },
  histType: {
    fontSize: size.small,
    fontWeight: '500',
    color: palette.textPrimary,
    paddingVertical: 12,
    paddingLeft: 12,
  },
  histNote: {
    fontSize: size.caption,
    color: palette.textSecondary,
    paddingLeft: 12,
    marginTop: -4,
    fontStyle: 'italic',
    paddingBottom: 2,
  },
  histDate: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    paddingLeft: 12,
    paddingBottom: 12,
  },
  histGrade: { fontSize: size.title, fontWeight: '600', paddingRight: 12, paddingTop: 12 },
  countsBadge: { borderWidth: 0.5, borderRadius: 5, paddingVertical: 1, paddingHorizontal: 6 },
  countsText: { fontSize: size.tiny, fontWeight: '600' },
  form: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 8,
  },
  typeChip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 0.5,
    borderColor: palette.border,
    backgroundColor: palette.elevated,
  },
  gradeInput: {
    fontSize: 30,
    fontWeight: '600',
    minWidth: 70,
    borderBottomWidth: 1,
    borderBottomColor: palette.borderStrong,
    paddingVertical: 4,
  },
  noteInput: {
    backgroundColor: palette.elevated,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: size.small,
    color: palette.textPrimary,
    marginBottom: 14,
  },
  formBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  addBtn: {
    borderWidth: 1,
    borderRadius: 12,
    borderStyle: 'dashed',
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 8,
  },
}));
