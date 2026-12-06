// src/screens/GraduationScreen.js

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { calcCurrentGrade } from '../utils/gradeCalc';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';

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

export default function GraduationScreen({ navigation }) {
  const { profile, subjects, passGrade, weighted } = useApp();

  const blockType = profile?.blocks || 'semestres';
  const blockLabel = BLOCK_LABELS[blockType] || BLOCK_LABELS.semestres;
  const totalBlocks = TOTAL_BLOCKS[blockType] || 2;

  const [totalCredits, setTotalCredits] = useState('240');
  const [showEdit, setShowEdit] = useState(false);
  const [editVal, setEditVal] = useState('240');

  // Créditos aprobados: suma de créditos de asignaturas con nota >= passGrade
  const approvedSubjects = subjects.filter((s) => {
    const grade = calcCurrentGrade(s.parts, weighted);
    return grade !== null && grade >= passGrade && s.credits && s.credits > 0;
  });

  const approvedCredits = approvedSubjects.reduce(
    (sum, s) => sum + (parseFloat(s.credits) || 0),
    0,
  );

  const totalCreditsNum = parseFloat(totalCredits) || 240;
  const progressPct = Math.min(approvedCredits / totalCreditsNum, 1);
  const remaining = Math.max(0, totalCreditsNum - approvedCredits);

  // Créditos por bloque
  const blockData = Array.from({ length: totalBlocks }, (_, i) => {
    const blockSubs = subjects.filter((s) => s.block === i + 1 && !s.archived);
    const blockApproved = blockSubs.filter((s) => {
      const grade = calcCurrentGrade(s.parts, weighted);
      return grade !== null && grade >= passGrade;
    });
    const blockCredits = blockSubs.reduce((sum, s) => sum + (parseFloat(s.credits) || 0), 0);
    const blockApprCredits = blockApproved.reduce(
      (sum, s) => sum + (parseFloat(s.credits) || 0),
      0,
    );
    const blockAvg = (() => {
      const withGrade = blockSubs.filter((s) => calcCurrentGrade(s.parts, weighted) !== null);
      if (withGrade.length === 0) return null;
      const sum = withGrade.reduce((s, sub) => s + calcCurrentGrade(sub.parts, weighted), 0);
      return parseFloat((sum / withGrade.length).toFixed(2));
    })();

    return {
      block: i + 1,
      totalSubs: blockSubs.length,
      approvedSubs: blockApproved.length,
      totalCredits: blockCredits,
      approvedCredits: blockApprCredits,
      avg: blockAvg,
    };
  });

  // Expediente académico: media ponderada por créditos
  const expediente = (() => {
    const graded = approvedSubjects.filter((s) => s.credits > 0);
    if (graded.length === 0) return null;
    const weightedSum = graded.reduce((sum, s) => {
      const grade = calcCurrentGrade(s.parts, weighted);
      return sum + grade * parseFloat(s.credits);
    }, 0);
    const totalCred = graded.reduce((sum, s) => sum + parseFloat(s.credits), 0);
    return totalCred > 0 ? parseFloat((weightedSum / totalCred).toFixed(3)) : null;
  })();

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Cabecera */}
        <View style={styles.header}>
          <BackButton onPress={() => navigation.goBack()} />
          <Text style={styles.headerTitle}>Graduación</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              setEditVal(totalCredits);
              setShowEdit(!showEdit);
            }}
          >
            <Text style={styles.editBtn}>Editar</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Editar créditos totales */}
          {showEdit && (
            <View style={styles.editCard}>
              <Text style={styles.editLabel}>CRÉDITOS TOTALES DE LA CARRERA</Text>
              <View style={styles.editRow}>
                <TextInput
                  accessibilityLabel="Créditos totales de la carrera"
                  style={styles.editInput}
                  value={editVal}
                  onChangeText={setEditVal}
                  keyboardType="number-pad"
                  maxLength={4}
                  autoFocus
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setTotalCredits(editVal);
                    setShowEdit(false);
                  }}
                  style={styles.editSaveBtn}
                >
                  <Text style={styles.editSaveBtnText}>Guardar</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.editHint}>
                Los Grados suelen tener 240 créditos (4 años). Los másteres 60–120.
              </Text>
            </View>
          )}

          {/* Tarjeta principal de progreso */}
          <View style={styles.mainCard}>
            <Text style={styles.mainLabel}>CRÉDITOS APROBADOS</Text>
            <View style={styles.mainRow}>
              <Text style={styles.mainValue}>{approvedCredits}</Text>
              <Text style={styles.mainTotal}>/ {totalCreditsNum}</Text>
            </View>

            {/* Barra de progreso grande */}
            <View style={styles.bigProgressTrack}>
              <View
                style={[
                  styles.bigProgressFill,
                  { width: `${progressPct * 100}%` },
                  progressPct >= 1 && { backgroundColor: palette.success },
                ]}
              />
            </View>

            <View style={styles.mainFooter}>
              <Text style={styles.mainPct}>{(progressPct * 100).toFixed(1)}% completado</Text>
              {remaining > 0 && (
                <Text style={styles.mainRemaining}>{remaining} créditos restantes</Text>
              )}
              {progressPct >= 1 && (
                <Text style={[styles.mainRemaining, { color: palette.success }]}>
                  🎓 ¡Carrera completada!
                </Text>
              )}
            </View>
          </View>

          {/* Expediente académico */}
          {expediente !== null && (
            <View style={styles.expedienteCard}>
              <Text style={styles.sectionLabel}>NOTA MEDIA DEL EXPEDIENTE</Text>
              <Text
                style={[
                  styles.expedienteValue,
                  { color: expediente >= passGrade ? palette.success : palette.danger },
                ]}
              >
                {expediente.toFixed(3)}
              </Text>
              <Text style={styles.expedienteHint}>
                Media ponderada por créditos de las asignaturas aprobadas
              </Text>
            </View>
          )}

          {/* Progreso por bloque */}
          <Text style={styles.sectionLabel}>POR {blockLabel.name.toUpperCase()}</Text>
          {blockData.map((b) => (
            <View key={b.block} style={styles.blockCard}>
              <View style={styles.blockHeader}>
                <View style={styles.blockLeft}>
                  <Text style={styles.blockName}>
                    {blockLabel.name} {b.block}
                  </Text>
                  <Text style={styles.blockSubs}>
                    {b.approvedSubs}/{b.totalSubs} asignaturas aprobadas
                  </Text>
                </View>
                <View style={styles.blockRight}>
                  {b.avg !== null && (
                    <Text
                      style={[
                        styles.blockAvg,
                        { color: b.avg >= passGrade ? palette.success : palette.danger },
                      ]}
                    >
                      {b.avg.toFixed(2)}
                    </Text>
                  )}
                  {b.totalCredits > 0 && (
                    <Text style={styles.blockCredits}>
                      {b.approvedCredits}/{b.totalCredits} ECTS
                    </Text>
                  )}
                </View>
              </View>

              {b.totalCredits > 0 && (
                <View style={styles.blockProgress}>
                  <View
                    style={[
                      styles.blockProgressFill,
                      {
                        width: `${(b.approvedCredits / b.totalCredits) * 100}%`,
                        backgroundColor:
                          b.approvedCredits >= b.totalCredits ? palette.success : palette.accent,
                      },
                    ]}
                  />
                </View>
              )}
            </View>
          ))}

          {/* Lista de asignaturas aprobadas */}
          {approvedSubjects.length > 0 && (
            <>
              <Text style={[styles.sectionLabel, { marginTop: 8 }]}>
                ASIGNATURAS SUPERADAS ({approvedSubjects.length})
              </Text>
              {approvedSubjects.map((s) => {
                const grade = calcCurrentGrade(s.parts, weighted);
                return (
                  <View
                    key={s.id}
                    style={[styles.subjRow, { borderLeftColor: s.color || palette.accent }]}
                  >
                    <View style={styles.subjLeft}>
                      <Text style={styles.subjName}>{s.name}</Text>
                      <Text style={styles.subjBlock}>
                        {blockLabel.name} {s.block}
                        {s.credits ? ` · ${s.credits} ECTS` : ''}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.subjGrade,
                        { color: grade >= passGrade ? palette.success : palette.danger },
                      ]}
                    >
                      {grade?.toFixed(2)}
                    </Text>
                  </View>
                );
              })}
            </>
          )}

          {approvedSubjects.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🎓</Text>
              <Text style={styles.emptyTitle}>Sin asignaturas aprobadas aún</Text>
              <Text style={styles.emptyText}>
                Cuando apruebes asignaturas con créditos asignados, aparecerán aquí y se contarán en
                tu expediente.
              </Text>
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: palette.black },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  backBtn: { paddingVertical: 4, width: 60 },
  backText: { fontSize: size.body, color: palette.textSecondary },
  headerTitle: { fontSize: size.title, fontWeight: '600', color: palette.textPrimary },
  editBtn: {
    fontSize: size.body,
    color: palette.accent,
    fontWeight: '500',
    width: 60,
    textAlign: 'right',
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20 },
  editCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  editLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 12,
  },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  editInput: {
    flex: 1,
    fontSize: size.xlarge,
    fontWeight: '600',
    color: palette.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: palette.borderStrong,
    paddingVertical: 4,
  },
  editSaveBtn: {
    backgroundColor: palette.accent,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  editSaveBtnText: { fontSize: size.body, fontWeight: '600', color: palette.black },
  editHint: { fontSize: size.caption, color: palette.textTertiary, lineHeight: 17 },
  mainCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: 20,
    padding: 22,
    marginBottom: 16,
  },
  mainLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 10,
  },
  mainRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 20 },
  mainValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 56,
    fontWeight: '600',
    color: palette.accent,
    letterSpacing: -2,
  },
  mainTotal: { fontSize: 24, color: palette.textTertiary, fontWeight: '400' },
  bigProgressTrack: {
    height: 12,
    backgroundColor: palette.elevated,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 12,
  },
  bigProgressFill: {
    height: '100%',
    borderRadius: 6,
    backgroundColor: palette.accent,
  },
  mainFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  mainPct: { fontVariant: ['tabular-nums'], fontSize: size.small, color: palette.textSecondary },
  mainRemaining: { fontSize: size.small, color: palette.textTertiary },
  expedienteCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 10,
  },
  expedienteValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 48,
    fontWeight: '600',
    letterSpacing: -1.5,
    marginBottom: 4,
  },
  expedienteHint: { fontSize: size.caption, color: palette.textTertiary, textAlign: 'center' },
  blockCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },
  blockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  blockLeft: { flex: 1 },
  blockName: {
    fontSize: size.body,
    fontWeight: '500',
    color: palette.textPrimary,
    marginBottom: 3,
  },
  blockSubs: { fontSize: size.caption, color: palette.textTertiary },
  blockRight: { alignItems: 'flex-end', gap: 3 },
  blockAvg: { fontVariant: ['tabular-nums'], fontSize: 22, fontWeight: '600', letterSpacing: -0.5 },
  blockCredits: { fontSize: size.caption, color: palette.textTertiary },
  blockProgress: {
    height: 4,
    backgroundColor: palette.elevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  blockProgressFill: { height: '100%', borderRadius: 2 },
  subjRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderLeftWidth: 3,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  subjLeft: { flex: 1, marginRight: 12 },
  subjName: { fontSize: size.body, fontWeight: '500', color: palette.textPrimary, marginBottom: 3 },
  subjBlock: { fontSize: size.caption, color: palette.textTertiary },
  subjGrade: {
    fontVariant: ['tabular-nums'],
    fontSize: size.title,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 36, marginBottom: 16 },
  emptyTitle: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: size.body,
    color: palette.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
}));
