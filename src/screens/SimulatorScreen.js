// src/screens/SimulatorScreen.js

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
import { calcCurrentGrade, calcNeededGrade, getGradeColor } from '../utils/gradeCalc';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';

export default function SimulatorScreen({ route, navigation }) {
  const { subjectId } = route.params;
  const { subjects, scale, maxGrade, passGrade, weighted } = useApp();

  const subject = subjects.find((s) => s.id === subjectId);

  // Los hooks van antes del return anticipado (reglas de los hooks)
  const [simParts, setSimParts] = useState(() =>
    (subject?.parts ?? []).map((p) => ({
      ...p,
      simGrade: p.grade !== null && p.grade !== undefined ? p.grade.toString() : '',
    })),
  );

  if (!subject) {
    navigation.goBack();
    return null;
  }

  const subjectColor = subject.color || palette.accent;

  const updateSimGrade = (index, value) => {
    setSimParts((prev) => prev.map((p, i) => (i === index ? { ...p, simGrade: value } : p)));
  };

  const computedParts = simParts.map((p) => ({
    ...p,
    grade: p.simGrade === '' ? null : parseFloat(p.simGrade.replace(',', '.')),
  }));

  const current = calcCurrentGrade(computedParts, weighted);
  const result = calcNeededGrade(computedParts, subject.objective, scale, weighted);
  const neededColor = getGradeColor(result.needed, palette, maxGrade);

  const passResult = calcNeededGrade(computedParts, passGrade, scale, weighted);
  const alreadyPass = current !== null && current >= passGrade;

  const resetSim = () => {
    setSimParts(
      subject.parts.map((p) => ({
        ...p,
        simGrade: p.grade !== null && p.grade !== undefined ? p.grade.toString() : '',
      })),
    );
  };

  // Helper para mostrar el texto de "lo que queda"
  const remainingText = () => {
    if (!result.needed) return '';
    if (weighted) {
      const rw = result.remainingWeight;
      return rw !== undefined && rw !== null ? `en el ${rw.toFixed(0)}% restante` : '';
    } else {
      const pc = result.pendingCount;
      return pc !== undefined ? `en las ${pc} parte${pc !== 1 ? 's' : ''} restantes` : '';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Cabecera */}
        <View style={[styles.header, { borderBottomColor: `${subjectColor}40` }]}>
          <BackButton onPress={() => navigation.goBack()} />
          <TouchableOpacity accessibilityRole="button" onPress={resetSim} style={styles.resetBtn}>
            <Text style={styles.resetText}>Resetear</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.titleAccent, { backgroundColor: subjectColor }]} />
          <Text style={styles.title}>Simulador</Text>
          <Text style={styles.subtitle}>{subject.name}</Text>
          <Text style={styles.hint}>
            Prueba notas hipotéticas. Nada de lo que cambies aquí se guarda.
          </Text>

          {/* Tarjeta de resultado */}
          <View style={[styles.resultCard, { borderColor: `${subjectColor}40` }]}>
            <View style={styles.resultTop}>
              <View style={styles.resultLeft}>
                <Text style={styles.resultLabel}>NOTA SIMULADA</Text>
                <Text style={[styles.resultGrade, { color: subjectColor }]}>
                  {current !== null ? current.toFixed(2) : '—'}
                </Text>
                <Text style={styles.resultObj}>objetivo {subject.objective}</Text>
              </View>

              <View style={styles.resultRight}>
                {result.achieved ? (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: palette.successDim, borderColor: palette.success },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: palette.success }]}>✓ Conseguido</Text>
                  </View>
                ) : result.impossible ? (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: palette.dangerDim, borderColor: palette.danger },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: palette.danger }]}>
                      ✗ Inalcanzable
                    </Text>
                  </View>
                ) : result.needed !== null ? (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: `${subjectColor}15`, borderColor: subjectColor },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: subjectColor }]}>En curso</Text>
                  </View>
                ) : null}

                {alreadyPass ? (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: palette.successDim,
                        borderColor: palette.success,
                        marginTop: 6,
                      },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: palette.success }]}>✓ Aprobado</Text>
                  </View>
                ) : passResult.needed !== null && !passResult.achieved ? (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: palette.dangerDim,
                        borderColor: palette.danger,
                        marginTop: 6,
                      },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: palette.danger }]}>✗ Suspenso</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={[styles.separator, { backgroundColor: `${subjectColor}25` }]} />

            {result.achieved ? (
              <Text style={[styles.neededText, { color: palette.success }]}>
                ¡Con estas notas alcanzarías el objetivo! 🎉
              </Text>
            ) : result.impossible ? (
              <Text style={[styles.neededText, { color: palette.danger }]}>
                Con estas notas el objetivo no sería alcanzable.
              </Text>
            ) : result.needed !== null ? (
              <View style={styles.neededRow}>
                <Text style={styles.neededLabel}>Necesitarías sacar</Text>
                <Text style={[styles.neededValue, { color: neededColor }]}>
                  {result.needed.toFixed(2)}
                </Text>
                <Text style={styles.neededLabel}>{remainingText()}</Text>
              </View>
            ) : (
              <Text style={styles.neededLabel}>Introduce notas para simular.</Text>
            )}

            {!alreadyPass && passResult.needed !== null && !passResult.achieved && (
              <Text style={styles.passNeeded}>
                Para aprobar necesitarías un {passResult.needed.toFixed(2)} en lo que queda
              </Text>
            )}
          </View>

          {/* Filas simuladas */}
          <Text style={styles.sectionLabel}>INTRODUCE NOTAS HIPOTÉTICAS</Text>
          {simParts.map((part, index) => {
            const isReal = subject.parts[index].grade !== null;
            return (
              <View key={index} style={styles.simRow}>
                <View style={styles.simInfo}>
                  <View style={styles.simNameRow}>
                    <Text style={styles.simName}>{part.name}</Text>
                    {isReal && (
                      <View style={styles.realBadge}>
                        <Text style={styles.realBadgeText}>Real</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.simWeight}>{part.weight}%</Text>
                </View>

                <TextInput
                  accessibilityLabel={`Nota simulada de ${part.name}`}
                  style={[
                    styles.simInput,
                    part.simGrade !== '' && { borderColor: subjectColor, color: subjectColor },
                  ]}
                  placeholder={`0–${maxGrade}`}
                  placeholderTextColor={palette.textTertiary}
                  value={part.simGrade}
                  onChangeText={(v) => updateSimGrade(index, v.replace(',', '.'))}
                  keyboardType="decimal-pad"
                  maxLength={6}
                />
              </View>
            );
          })}

          <View style={{ height: 48 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themedStyles(() => ({
  container: { flex: 1, backgroundColor: palette.black },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: { paddingVertical: 4 },
  backText: { fontSize: size.body, color: palette.textSecondary },
  resetBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: palette.border,
  },
  resetText: { fontSize: size.small, color: palette.textSecondary },
  scroll: { flex: 1, paddingHorizontal: 20 },
  titleAccent: { width: 40, height: 3, borderRadius: 2, marginTop: 28, marginBottom: 12 },
  title: {
    fontSize: 34,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.8,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: size.title,
    color: palette.textSecondary,
    marginBottom: 8,
    fontWeight: '500',
  },
  hint: { fontSize: size.small, color: palette.textTertiary, lineHeight: 19, marginBottom: 24 },
  resultCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderRadius: 20,
    padding: 22,
    marginBottom: 32,
  },
  resultTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  resultLeft: { flex: 1 },
  resultLabel: {
    fontSize: size.tiny,
    letterSpacing: 1.2,
    color: palette.textTertiary,
    fontWeight: '500',
    marginBottom: 6,
  },
  resultGrade: {
    fontVariant: ['tabular-nums'],
    fontSize: 52,
    fontWeight: '600',
    letterSpacing: -2,
    lineHeight: 58,
  },
  resultObj: { fontSize: size.small, color: palette.textTertiary, marginTop: 4 },
  resultRight: { alignItems: 'flex-end', paddingTop: 4 },
  badge: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  badgeText: { fontSize: size.caption, fontWeight: '600' },
  separator: { height: 1, marginBottom: 16 },
  neededRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  neededLabel: { fontSize: size.body, color: palette.textSecondary },
  neededValue: {
    fontVariant: ['tabular-nums'],
    fontSize: size.xlarge,
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  neededText: { fontSize: size.body, fontWeight: '500', lineHeight: 20 },
  passNeeded: {
    fontSize: size.small,
    color: palette.textTertiary,
    marginTop: 10,
    fontStyle: 'italic',
  },
  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 12,
  },
  simRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    gap: 12,
  },
  simInfo: { flex: 1 },
  simNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  simName: { fontSize: size.body, fontWeight: '500', color: palette.textPrimary },
  realBadge: {
    backgroundColor: palette.accentDim,
    borderRadius: 4,
    paddingVertical: 1,
    paddingHorizontal: 6,
  },
  realBadgeText: { fontSize: size.tiny, fontWeight: '600', color: palette.accent },
  simWeight: { fontSize: size.caption, color: palette.textTertiary },
  simInput: {
    fontSize: size.large,
    fontWeight: '600',
    color: palette.textPrimary,
    minWidth: 70,
    textAlign: 'center',
    backgroundColor: palette.elevated,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: palette.border,
  },
}));
