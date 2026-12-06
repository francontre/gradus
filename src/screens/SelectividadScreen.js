// src/screens/SelectividadScreen.js

import React, { useState, useEffect } from 'react';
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
import { saveData, loadData } from '../hooks/useStorage';
import {
  calcFaseGeneralMedia,
  calcNotaAcceso,
  calcNotaAdmision,
  minFaseGeneralToPass,
  minFaseGeneralForObjective,
  superaCorte,
} from '../utils/selectividadCalc';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';

// ─── ASIGNATURAS FASE GENERAL ─────────────────────────────────────────────────

const FASE_GENERAL = [
  { id: 'lengua', label: 'Lengua Castellana y Literatura' },
  { id: 'historia', label: 'Historia de España' },
  { id: 'extranjera', label: 'Lengua Extranjera' },
  { id: 'troncal', label: 'Materia Troncal de modalidad' },
];

const ALPHA_OPTIONS = ['0.1', '0.2'];

// ─── COMPONENTE PRINCIPAL ────────────────────────────────────────────────────

export default function SelectividadScreen({ navigation }) {
  const [nmb, setNmb] = useState('');
  const [faseGeneral, setFaseGeneral] = useState({
    lengua: '',
    historia: '',
    extranjera: '',
    troncal: '',
  });
  const [faseEsp, setFaseEsp] = useState([
    { id: '1', label: '', grade: '', alpha: '0.2' },
    { id: '2', label: '', grade: '', alpha: '0.1' },
  ]);
  const [notaCorte, setNotaCorte] = useState('');
  const [notaObj, setNotaObj] = useState('');
  const [activeTab, setActiveTab] = useState('calc'); // 'calc' | 'info'

  // Cargar datos guardados
  useEffect(() => {
    const load = async () => {
      const saved = await loadData('selectividadData');
      if (saved) {
        if (saved.nmb) setNmb(saved.nmb);
        if (saved.faseGeneral) setFaseGeneral(saved.faseGeneral);
        if (saved.faseEsp) setFaseEsp(saved.faseEsp);
        if (saved.notaCorte) setNotaCorte(saved.notaCorte);
        if (saved.notaObj) setNotaObj(saved.notaObj);
      }
    };
    load();
  }, []);

  // Guardar automáticamente cuando cambia algo
  useEffect(() => {
    saveData('selectividadData', { nmb, faseGeneral, faseEsp, notaCorte, notaObj });
  }, [nmb, faseGeneral, faseEsp, notaCorte, notaObj]);

  // ─── CÁLCULOS ──────────────────────────────────────────────────

  const nmbVal = nmb !== '' ? parseFloat(nmb.replace(',', '.')) : null;
  const fgExams = FASE_GENERAL.map((m) =>
    faseGeneral[m.id] !== '' ? parseFloat(faseGeneral[m.id].replace(',', '.')) : null,
  );
  const fgMedia = calcFaseGeneralMedia(fgExams);
  const notaAcceso = calcNotaAcceso(nmbVal, fgMedia);

  const faseEspCalc = faseEsp.map((m) => ({
    grade: m.grade !== '' ? parseFloat(m.grade.replace(',', '.')) : null,
    alpha: parseFloat(m.alpha),
  }));
  const notaAdmision = calcNotaAdmision(notaAcceso, faseEspCalc);

  const notaCorteVal = notaCorte !== '' ? parseFloat(notaCorte.replace(',', '.')) : null;
  const notaObjVal = notaObj !== '' ? parseFloat(notaObj.replace(',', '.')) : null;
  const supera = superaCorte(notaAdmision, notaCorteVal);

  const minPassFG = minFaseGeneralToPass(nmbVal);
  const minObjFG = notaObjVal ? minFaseGeneralForObjective(nmbVal, notaObjVal) : null;

  // ─── RENDER ────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Cabecera */}
        <View style={styles.header}>
          <BackButton onPress={() => navigation.goBack()} />
          <Text style={styles.headerTitle}>Selectividad</Text>
          <View style={{ width: 60 }} />
        </View>

        {/* Tabs */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setActiveTab('calc')}
            style={[styles.tab, activeTab === 'calc' && styles.tabActive]}
          >
            <Text style={[styles.tabText, activeTab === 'calc' && styles.tabTextActive]}>
              Calculadora
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setActiveTab('info')}
            style={[styles.tab, activeTab === 'info' && styles.tabActive]}
          >
            <Text style={[styles.tabText, activeTab === 'info' && styles.tabTextActive]}>
              Cómo funciona
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'calc' ? (
          <ScrollView
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* Resultados en tiempo real */}
            <ResultCard
              notaAcceso={notaAcceso}
              notaAdmision={notaAdmision}
              notaCorteVal={notaCorteVal}
              supera={supera}
            />

            {/* NMB */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>NOTA MEDIA DE BACHILLERATO</Text>
              <Text style={styles.sectionHint}>Tu expediente académico de 1º y 2º de Bach.</Text>
              <View style={styles.bigInputRow}>
                <TextInput
                  accessibilityLabel="Nota media de Bachillerato"
                  style={styles.bigInput}
                  placeholder="0.00"
                  placeholderTextColor={palette.textTertiary}
                  value={nmb}
                  onChangeText={(v) => setNmb(v.replace(',', '.'))}
                  keyboardType="decimal-pad"
                  maxLength={5}
                />
                <Text style={styles.bigInputScale}>/ 10</Text>
              </View>
              {nmbVal !== null && (
                <View style={styles.hintRow}>
                  {minPassFG !== null ? (
                    <Text style={styles.calcHint}>
                      Para acceder (≥5) necesitas sacar{' '}
                      <Text style={{ color: palette.accent, fontWeight: '600' }}>{minPassFG}</Text>{' '}
                      de media en la Fase General
                    </Text>
                  ) : (
                    <Text style={[styles.calcHint, { color: palette.danger }]}>
                      Con esta NMB no es posible llegar a 5 aunque saques 10 en todo
                    </Text>
                  )}
                </View>
              )}
            </View>

            {/* Fase General */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>FASE GENERAL</Text>
              <Text style={styles.sectionHint}>Las 4 asignaturas obligatorias de la EBAU</Text>
              {FASE_GENERAL.map((m) => (
                <View key={m.id} style={styles.examRow}>
                  <Text style={styles.examLabel} numberOfLines={1}>
                    {m.label}
                  </Text>
                  <TextInput
                    accessibilityLabel={`Nota de ${m.label}`}
                    style={styles.examInput}
                    placeholder="—"
                    placeholderTextColor={palette.textTertiary}
                    value={faseGeneral[m.id]}
                    onChangeText={(v) =>
                      setFaseGeneral((prev) => ({ ...prev, [m.id]: v.replace(',', '.') }))
                    }
                    keyboardType="decimal-pad"
                    maxLength={5}
                  />
                </View>
              ))}
              {fgMedia !== null && (
                <View style={styles.mediaRow}>
                  <Text style={styles.mediaLabel}>Media Fase General</Text>
                  <Text
                    style={[
                      styles.mediaValue,
                      { color: fgMedia >= 5 ? palette.success : palette.danger },
                    ]}
                  >
                    {fgMedia.toFixed(2)}
                  </Text>
                </View>
              )}
            </View>

            {/* Fase Específica */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>FASE ESPECÍFICA (OPCIONAL)</Text>
              <Text style={styles.sectionHint}>
                Hasta 2 materias optativas. El coeficiente α depende de tu carrera objetivo.
              </Text>
              {faseEsp.map((m, i) => (
                <View key={m.id} style={styles.espCard}>
                  <TextInput
                    accessibilityLabel={`Nombre de la materia ${i + 1}`}
                    style={styles.espNameInput}
                    placeholder={`Materia ${i + 1} (ej: Matemáticas II)`}
                    placeholderTextColor={palette.textTertiary}
                    value={m.label}
                    onChangeText={(v) =>
                      setFaseEsp((prev) =>
                        prev.map((item, idx) => (idx === i ? { ...item, label: v } : item)),
                      )
                    }
                  />
                  <View style={styles.espBottomRow}>
                    <View style={styles.espGradeBox}>
                      <Text style={styles.espSmallLabel}>Nota</Text>
                      <TextInput
                        accessibilityLabel={`Nota de la materia ${i + 1}`}
                        style={styles.espGradeInput}
                        placeholder="—"
                        placeholderTextColor={palette.textTertiary}
                        value={m.grade}
                        onChangeText={(v) =>
                          setFaseEsp((prev) =>
                            prev.map((item, idx) =>
                              idx === i ? { ...item, grade: v.replace(',', '.') } : item,
                            ),
                          )
                        }
                        keyboardType="decimal-pad"
                        maxLength={5}
                      />
                    </View>
                    <View style={styles.espAlphaBox}>
                      <Text style={styles.espSmallLabel}>Coef. α</Text>
                      <View style={styles.alphaRow}>
                        {ALPHA_OPTIONS.map((a) => (
                          <TouchableOpacity
                            accessibilityRole="button"
                            key={a}
                            onPress={() =>
                              setFaseEsp((prev) =>
                                prev.map((item, idx) => (idx === i ? { ...item, alpha: a } : item)),
                              )
                            }
                            style={[styles.alphaChip, m.alpha === a && styles.alphaChipActive]}
                          >
                            <Text
                              style={[
                                styles.alphaChipText,
                                m.alpha === a && styles.alphaChipTextActive,
                              ]}
                            >
                              {a}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                    {m.grade !== '' && (
                      <Text style={styles.espBonus}>
                        +{(parseFloat(m.grade || 0) * parseFloat(m.alpha)).toFixed(2)} pts
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </View>

            {/* Nota de corte */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>TU CARRERA OBJETIVO</Text>
              <Text style={styles.sectionHint}>
                Introduce la nota de corte del último año de tu carrera. Encuéntrala en la web de tu
                universidad.
              </Text>
              <View style={styles.corteRow}>
                <TextInput
                  accessibilityLabel="Nota de corte de tu carrera objetivo"
                  style={styles.corteInput}
                  placeholder="Nota de corte"
                  placeholderTextColor={palette.textTertiary}
                  value={notaCorte}
                  onChangeText={(v) => setNotaCorte(v.replace(',', '.'))}
                  keyboardType="decimal-pad"
                  maxLength={5}
                />
                <Text style={styles.corteScale}>/ 14</Text>
              </View>
            </View>

            {/* Nota objetivo personal */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>TU NOTA OBJETIVO PERSONAL</Text>
              <Text style={styles.sectionHint}>
                ¿Qué nota de acceso quieres conseguir? Calcularemos qué media necesitas en la Fase
                General.
              </Text>
              <View style={styles.corteRow}>
                <TextInput
                  accessibilityLabel="Tu nota objetivo personal"
                  style={styles.corteInput}
                  placeholder="Ej: 8.5"
                  placeholderTextColor={palette.textTertiary}
                  value={notaObj}
                  onChangeText={(v) => setNotaObj(v.replace(',', '.'))}
                  keyboardType="decimal-pad"
                  maxLength={5}
                />
                <Text style={styles.corteScale}>/ 10</Text>
              </View>
              {notaObjVal !== null && nmbVal !== null && (
                <View style={styles.hintRow}>
                  {minObjFG !== null ? (
                    <Text style={styles.calcHint}>
                      Para conseguir {notaObjVal} necesitas sacar{' '}
                      <Text style={{ color: palette.accent, fontWeight: '600' }}>{minObjFG}</Text>{' '}
                      de media en la Fase General
                    </Text>
                  ) : (
                    <Text style={[styles.calcHint, { color: palette.danger }]}>
                      Con tu NMB no es posible llegar a {notaObjVal}
                    </Text>
                  )}
                </View>
              )}
            </View>

            <View style={{ height: 40 }} />
          </ScrollView>
        ) : (
          <InfoTab />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── TARJETA DE RESULTADOS ────────────────────────────────────────────────────

function ResultCard({ notaAcceso, notaAdmision, notaCorteVal, supera }) {
  const accesoColor =
    notaAcceso === null ? palette.textTertiary : notaAcceso >= 5 ? palette.success : palette.danger;

  const admisionColor =
    notaAdmision === null
      ? palette.textTertiary
      : supera === true
        ? palette.success
        : supera === false
          ? palette.danger
          : palette.accent;

  return (
    <View style={styles.resultCard}>
      <View style={styles.resultRow}>
        <View style={styles.resultItem}>
          <Text style={styles.resultLabel}>NOTA DE ACCESO</Text>
          <Text style={[styles.resultValue, { color: accesoColor }]}>
            {notaAcceso !== null ? notaAcceso.toFixed(3) : '—'}
          </Text>
          <Text style={styles.resultScale}>máx. 10</Text>
        </View>

        <View style={styles.resultDivider} />

        <View style={styles.resultItem}>
          <Text style={styles.resultLabel}>NOTA DE ADMISIÓN</Text>
          <Text style={[styles.resultValue, { color: admisionColor }]}>
            {notaAdmision !== null ? notaAdmision.toFixed(3) : '—'}
          </Text>
          <Text style={styles.resultScale}>máx. 14</Text>
        </View>
      </View>

      {notaCorteVal !== null && notaAdmision !== null && (
        <>
          <View style={styles.resultSep} />
          <View
            style={[
              styles.corteResult,
              supera
                ? { backgroundColor: palette.successDim, borderColor: palette.success }
                : { backgroundColor: palette.dangerDim, borderColor: palette.danger },
            ]}
          >
            <Text
              style={[styles.corteResultText, { color: supera ? palette.success : palette.danger }]}
            >
              {supera
                ? `✓ Superas la nota de corte (${notaCorteVal})`
                : `✗ No llegas a la nota de corte (${notaCorteVal})`}
            </Text>
            {!supera && (
              <Text style={[styles.corteResultSub, { color: palette.danger }]}>
                Te faltan {(notaCorteVal - notaAdmision).toFixed(3)} puntos
              </Text>
            )}
          </View>
        </>
      )}
    </View>
  );
}

// ─── PESTAÑA DE INFORMACIÓN ───────────────────────────────────────────────────

function InfoTab() {
  return (
    <ScrollView
      style={styles.scroll}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      <InfoCard title="¿Qué es la Nota de Acceso?" color={palette.accent}>
        <Text style={styles.infoText}>La nota de acceso se calcula con la fórmula oficial:</Text>
        <View style={styles.formulaBox}>
          <Text style={styles.formulaText}>Nota Acceso = 0.6 × NMB + 0.4 × Media Fase General</Text>
        </View>
        <Text style={styles.infoText}>
          El mínimo para acceder es un <Text style={styles.infoHighlight}>5</Text>. La nota máxima
          de acceso es <Text style={styles.infoHighlight}>10</Text>.
        </Text>
      </InfoCard>

      <InfoCard title="¿Qué es la Nota de Admisión?" color={palette.success}>
        <Text style={styles.infoText}>
          Para acceder a carreras con mucha demanda se usa la nota de admisión, que incluye la Fase
          Específica:
        </Text>
        <View style={styles.formulaBox}>
          <Text style={styles.formulaText}>
            Nota Admisión = Nota Acceso + α₁ × Mat1 + α₂ × Mat2
          </Text>
        </View>
        <Text style={styles.infoText}>
          La nota máxima de admisión es <Text style={styles.infoHighlight}>14</Text>.
        </Text>
      </InfoCard>

      <InfoCard title="¿Qué es el coeficiente α?" color={palette.warning}>
        <Text style={styles.infoText}>
          Cada universidad asigna un coeficiente de ponderación (α) a las materias de la Fase
          Específica según el grado:
        </Text>
        <Text style={styles.infoBullet}>
          • α = <Text style={styles.infoHighlight}>0.2</Text> → La materia suma hasta 2 puntos extra
        </Text>
        <Text style={styles.infoBullet}>
          • α = <Text style={styles.infoHighlight}>0.1</Text> → La materia suma hasta 1 punto extra
        </Text>
        <Text style={styles.infoText}>
          Consulta los coeficientes en la web de tu universidad o en la plataforma UNIDATA.
        </Text>
      </InfoCard>

      <InfoCard title="¿Qué es la nota de corte?" color={palette.danger}>
        <Text style={styles.infoText}>
          La nota de corte es la nota de admisión del último alumno admitido el año anterior. Cambia
          cada curso.
        </Text>
        <Text style={styles.infoText}>
          Encuéntrala en la web de tu universidad buscando{' '}
          <Text style={styles.infoHighlight}>“notas de corte”</Text> junto al nombre de tu grado.
        </Text>
      </InfoCard>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function InfoCard({ title, color, children }) {
  return (
    <View style={[styles.infoCard, { borderLeftColor: color }]}>
      <Text style={[styles.infoCardTitle, { color }]}>{title}</Text>
      {children}
    </View>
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
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  backBtn: { paddingVertical: 4, width: 60 },
  backText: { fontSize: size.body, color: palette.textSecondary },
  headerTitle: { fontSize: size.title, fontWeight: '600', color: palette.textPrimary },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: palette.accent },
  tabText: { fontSize: size.body, color: palette.textSecondary },
  tabTextActive: { color: palette.textPrimary, fontWeight: '500' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20 },
  resultCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
  },
  resultRow: { flexDirection: 'row', alignItems: 'center' },
  resultItem: { flex: 1, alignItems: 'center' },
  resultLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 8,
    textAlign: 'center',
  },
  resultValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 36,
    fontWeight: '600',
    letterSpacing: -1,
  },
  resultScale: { fontSize: size.tiny, color: palette.textTertiary, marginTop: 4 },
  resultDivider: { width: 1, height: 60, backgroundColor: palette.border, marginHorizontal: 16 },
  resultSep: { height: 1, backgroundColor: palette.border, marginVertical: 16 },
  corteResult: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  corteResultText: { fontSize: size.body, fontWeight: '600', textAlign: 'center' },
  corteResultSub: { fontSize: size.caption, marginTop: 4 },
  section: { marginBottom: 28 },
  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 4,
  },
  sectionHint: {
    fontSize: size.caption,
    color: palette.textTertiary,
    lineHeight: 17,
    marginBottom: 14,
  },
  bigInputRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bigInput: {
    fontSize: size.display,
    fontWeight: '600',
    color: palette.accent,
    letterSpacing: -1.5,
    borderBottomWidth: 2,
    borderBottomColor: palette.accent,
    minWidth: 100,
    paddingVertical: 4,
  },
  bigInputScale: { fontSize: size.large, color: palette.textTertiary, fontWeight: '500' },
  hintRow: { marginTop: 12 },
  calcHint: { fontSize: size.small, color: palette.textSecondary, lineHeight: 20 },
  examRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
  },
  examLabel: { flex: 1, fontSize: size.small, color: palette.textSecondary, marginRight: 12 },
  examInput: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    minWidth: 56,
    textAlign: 'right',
    paddingVertical: 2,
  },
  mediaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: palette.elevated,
    borderRadius: 10,
    marginTop: 4,
  },
  mediaLabel: { fontSize: size.small, color: palette.textSecondary },
  mediaValue: { fontVariant: ['tabular-nums'], fontSize: size.title, fontWeight: '600' },
  espCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  espNameInput: {
    fontSize: size.body,
    color: palette.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    paddingVertical: 6,
    marginBottom: 12,
  },
  espBottomRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  espGradeBox: { alignItems: 'center' },
  espSmallLabel: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  espGradeInput: {
    fontSize: 22,
    fontWeight: '600',
    color: palette.textPrimary,
    minWidth: 56,
    textAlign: 'center',
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    paddingVertical: 2,
  },
  espAlphaBox: { alignItems: 'center' },
  alphaRow: { flexDirection: 'row', gap: 6 },
  alphaChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.elevated,
  },
  alphaChipActive: { borderColor: palette.accent, backgroundColor: palette.accentDim },
  alphaChipText: { fontSize: size.small, fontWeight: '500', color: palette.textSecondary },
  alphaChipTextActive: { color: palette.accent },
  espBonus: { fontSize: size.small, color: palette.success, fontWeight: '500', marginLeft: 'auto' },
  corteRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  corteInput: {
    fontSize: size.xlarge,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.8,
    borderBottomWidth: 1,
    borderBottomColor: palette.borderStrong,
    minWidth: 100,
    paddingVertical: 4,
  },
  corteScale: { fontSize: size.title, color: palette.textTertiary },
  infoCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderLeftWidth: 3,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  infoCardTitle: { fontSize: size.body, fontWeight: '600', marginBottom: 10 },
  infoText: { fontSize: size.small, color: palette.textSecondary, lineHeight: 20, marginBottom: 8 },
  infoHighlight: { color: palette.textPrimary, fontWeight: '600' },
  infoBullet: { fontSize: size.small, color: palette.textSecondary, lineHeight: 22, marginLeft: 4 },
  formulaBox: {
    backgroundColor: palette.elevated,
    borderRadius: 10,
    padding: 12,
    marginVertical: 10,
  },
  formulaText: {
    fontSize: size.caption,
    color: palette.accent,
    fontFamily: 'monospace',
    lineHeight: 18,
  },
}));
