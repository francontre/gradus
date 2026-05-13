// src/screens/SettingsScreen.js

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Pressable,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { exportBackup, importBackup, shareBlockSummary, exportPDF, exportCSVTemplate, parseCSV } from '../utils/exportData';
import { useTheme } from '../theme/ThemeContext';
import ShareCardModal from '../components/ShareCard';

const LEVEL_LABELS = {
  primaria:     'Primaria',
  eso:          'ESO',
  bachillerato: 'Bachillerato',
  fp:           'FP',
  universidad:  'Universidad',
};

const BLOCK_LABELS_FULL = {
  trimestres:    'Trimestres',
  cuatrimestres: 'Cuatrimestres',
  semestres:     'Semestres',
  anual:         'Anual',
};

const BLOCK_SHORT = {
  trimestres:    'Trimestre',
  cuatrimestres: 'Cuatrimestre',
  semestres:     'Semestre',
  anual:         'Curso',
};

const EVAL_LABELS = {
  porcentajes: 'Por porcentajes',
  promedio:    'Promedio simple',
};

export default function SettingsScreen({ navigation }) {
  const { colors, paletteId, accentId, changeTheme, palettes, accents } = useTheme();
  const {
    profile, subjects, activeBlock,
    resetAll, unlockedIds, updateProfile,
    importSubjects, passGrade, weighted,
  } = useApp();
  const styles = makeStyles(colors);
  const [csvPreview,    setCsvPreview]    = useState(null);
  const [csvImporting,  setCsvImporting]  = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);

  const handleDownloadTemplate = async () => {
    const result = await exportCSVTemplate();
    if (!result.success) Alert.alert('Error', result.error || 'No se pudo exportar la plantilla.');
  };

  const handleImportCSV = async () => {
    const result = await parseCSV();
    if (result.canceled) return;
    if (!result.success) {
      Alert.alert('Error al leer CSV', result.error || 'Formato no válido.');
      return;
    }
    setCsvPreview(result.subjects);
  };

  const handleConfirmCSV = async () => {
    if (!csvPreview) return;
    setCsvImporting(true);
    try {
      await importSubjects(csvPreview);
      setCsvPreview(null);
      Alert.alert(
        'Importación completada',
        `${csvPreview.length} asignatura${csvPreview.length !== 1 ? 's' : ''} importadas correctamente.`,
        [{ text: 'OK', onPress: () => navigation.replace('Dashboard') }]
      );
    } catch (e) {
      Alert.alert('Error', 'No se pudo completar la importación.');
    } finally {
      setCsvImporting(false);
    }
  };

    // Agrupar por nombre para no contar repetidas en distintos bloques (Primaria/ESO)
  const uniqueSubjectNames = new Set(subjects.map(s => s.name));
  const totalSubjects = uniqueSubjectNames.size;
  const gradedParts   = subjects.reduce(
    (acc, s) => acc + s.parts.filter(p => p.grade !== null).length, 0
  );

  // ─── BACKUP ──────────────────────────────────────────────────
  const handleExportPDF = async () => {
    const result = await exportPDF(profile, subjects, passGrade);
    if (!result.success) Alert.alert('Error', result.error || 'No se pudo generar el PDF.');
  };
  const handleExport = async () => {
    const result = await exportBackup(profile, subjects);
    if (!result.success) Alert.alert('Error', result.error || 'No se pudo exportar el backup.');
  };

  const handleImport = async () => {
    Alert.alert(
      'Importar backup',
      'Esto reemplazara todos tus datos actuales con los del archivo. Continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Importar',
          onPress: async () => {
            const result = await importBackup();
            if (result.canceled) return;
            if (!result.success) {
              Alert.alert('Error', result.error || 'No se pudo importar el backup.');
              return;
            }

            const { data } = result;

            // FIX: Importación robusta — secuencial con for...of
            await resetAll();
            await updateProfile(data.profile);
            await importSubjects(data.subjects);

            Alert.alert(
              'Backup restaurado',
              'Todos tus datos han sido restaurados correctamente.',
              [{ text: 'OK', onPress: () => navigation.replace('Dashboard') }]
            );
          },
        },
      ]
    );
  };

  const handleShareSummary = async () => {
    const blockLabel  = BLOCK_SHORT[profile?.blocks] || 'Bloque';
    const totalBlocks = { trimestres: 3, cuatrimestres: 4, semestres: 2, anual: 1 }[profile?.blocks] || 3;

    if (totalBlocks === 1) {
      const result = await shareBlockSummary(profile, subjects, 1, blockLabel);
      if (!result.success) Alert.alert('Error', result.error || 'No se pudo compartir el resumen.');
      return;
    }

    const options = Array.from({ length: totalBlocks }, (_, i) => ({
      text: `${blockLabel} ${i + 1}`,
      onPress: async () => {
        const result = await shareBlockSummary(profile, subjects, i + 1, blockLabel);
        if (!result.success) Alert.alert('Error', result.error || 'No se pudo compartir el resumen.');
      },
    }));

    Alert.alert(
      'Selecciona el bloque',
      '¿Qué bloque quieres compartir?',
      [...options, { text: 'Cancelar', style: 'cancel' }]
    );
  };

  const handleReset = () => {
    Alert.alert(
      'Resetear app',
      'Se borraran todos tus datos. Esta accion no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar todo',
          style: 'destructive',
          onPress: async () => {
            await resetAll();
            navigation.replace('Onboarding');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>

      {/* Cabecera */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ajustes</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >

        {/* Avatar */}
        <View style={styles.profileSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>
              {profile?.name ? profile.name.charAt(0).toUpperCase() : '?'}
            </Text>
          </View>
          <Text style={styles.profileName}>{profile?.name || 'Estudiante'}</Text>
          <Text style={styles.profileSub}>
            {LEVEL_LABELS[profile?.level] || ''}{profile?.level && profile?.blocks ? '  ·  ' : ''}{BLOCK_LABELS_FULL[profile?.blocks] || ''}
          </Text>
        </View>
        {/* Apariencia */}
        <Text style={styles.sectionLabel}>APARIENCIA</Text>
        <View style={styles.appearanceSection}>

          <Text style={styles.appearanceLabel}>Tema</Text>
          <View style={styles.paletteRow}>
            {Object.values(palettes).map((p) => {
              const active = p.id === paletteId;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => changeTheme(p.id, accentId)}
                  style={[
                    styles.paletteCard,
                    {
                      borderWidth:  active ? 1.5 : 0.5,
                      borderColor:  active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <View style={styles.previewRow}>
                    {p.preview.map((hex, i) => (
                      <View key={i} style={[styles.previewDot, { backgroundColor: hex }]} />
                    ))}
                  </View>
                  <Text style={[styles.paletteLabel, { color: active ? colors.accent : colors.textSecondary }]}>
                    {p.label}
                  </Text>
                  {active && <View style={[styles.activeDot, { backgroundColor: colors.accent }]} />}
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.appearanceLabel, { marginTop: 20 }]}>Color de acento</Text>
          <View style={styles.accentRow}>
            {Object.values(accents).map((a) => {
              const active = a.id === accentId;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => changeTheme(paletteId, a.id)}
                  style={[
                    styles.accentSwatch,
                    { backgroundColor: a.hex },
                    active && styles.accentActive,
                    active && { shadowColor: a.hex, shadowOpacity: 0.5, shadowRadius: 6, elevation: 4 },
                  ]}
                />
              );
            })}
          </View>

        </View>
        {/* Estadísticas */}
        <Text style={styles.sectionLabel}>RESUMEN</Text>
        <View style={styles.statsRow}>
          <StatCard styles={styles} value={totalSubjects} label="Asignaturas" />
          <StatCard styles={styles} value={gradedParts}   label="Notas" />
          <StatCard styles={styles} value={unlockedIds?.length || 0} label="Logros" />
        </View>

        {/* Logros */}
        <Text style={styles.sectionLabel}>LOGROS</Text>
        <MenuRow
          title="Ver mis logros"
          subtitle={`${unlockedIds?.length || 0} desbloqueados`}
          onPress={() => navigation.navigate('Achievements')}
        />

        {/* Compartir */}
        <Text style={styles.sectionLabel}>COMPARTIR</Text>
        <View style={styles.groupBlock}>
          <MenuRow
            title="Compartir card de expediente"
            subtitle="Imagen para Instagram, WhatsApp y más"
            onPress={() => setShowShareCard(true)}
            grouped
          />
          <View style={styles.groupDivider} />
          <MenuRow
            title="Exportar expediente PDF"
            subtitle="Todas las asignaturas con gráfica y media"
            onPress={handleExportPDF}
            grouped
          />
          <View style={styles.groupDivider} />
          <MenuRow
            title="Compartir resumen de notas"
            subtitle="Exporta el bloque actual como texto"
            onPress={handleShareSummary}
            grouped
          />
        </View>

        {/* Importar CSV */}
        <Text style={styles.sectionLabel}>IMPORTAR NOTAS</Text>
        <View style={styles.groupBlock}>
          <MenuRow
            title="Descargar plantilla CSV"
            subtitle="Formato para rellenar desde Excel o Sheets"
            onPress={handleDownloadTemplate}
            grouped
          />
          <View style={styles.groupDivider} />
          <MenuRow
            title="Importar desde CSV"
            subtitle="Sube notas masivamente desde una hoja de cálculo"
            onPress={handleImportCSV}
            grouped
          />
        </View>
        {/* Modal share card */}
        <ShareCardModal
          visible={showShareCard}
          onClose={() => setShowShareCard(false)}
          profile={profile}
          subjects={subjects}
          passGrade={passGrade}
          weighted={weighted}
          colors={colors}
        />
        {/* Modal preview CSV */}
        <CSVPreviewModal
          subjects={csvPreview}
          importing={csvImporting}
          onConfirm={handleConfirmCSV}
          onCancel={() => setCsvPreview(null)}
          colors={colors}
          styles={styles}
        />

        {/* Backup */}
        <Text style={styles.sectionLabel}>COPIA DE SEGURIDAD</Text>
        <View style={styles.groupBlock}>
          <MenuRow
            title="Exportar backup"
            subtitle="Guarda todos tus datos en un archivo"
            onPress={handleExport}
            noBorder={false}
            grouped
          />
          <View style={styles.groupDivider} />
          <MenuRow
            title="Importar backup"
            subtitle="Restaura datos desde un archivo"
            onPress={handleImport}
            grouped
          />
        </View>

        {/* Perfil académico */}
        <Text style={styles.sectionLabel}>PERFIL ACADEMICO</Text>
        <View style={styles.infoBlock}>
          <InfoRow label="Nivel"      value={LEVEL_LABELS[profile?.level] || '—'} />
          <InfoRow label="Bloques"    value={BLOCK_LABELS_FULL[profile?.blocks] || '—'} />
          <InfoRow label="Evaluacion" value={EVAL_LABELS[profile?.evaluation] || '—'} last />
        </View>

        {/* Zona peligrosa */}
        <Text style={styles.sectionLabel}>ZONA DE PELIGRO</Text>
        <View style={styles.dangerBlock}>
          <Text style={styles.dangerDesc}>
            Esto borrara completamente tu perfil, asignaturas y notas registradas.
            Esta accion no se puede deshacer.
          </Text>
          <TouchableOpacity style={styles.dangerBtn} onPress={handleReset} activeOpacity={0.8}>
            <Text style={styles.dangerBtnText}>Resetear toda la app</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.version}>Gradus  ·  v1.0.0</Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}
// ─── MODAL PREVIEW CSV ───────────────────────────────────────────────────────

function CSVPreviewModal({ subjects, importing, onConfirm, onCancel, colors, styles }) {
  if (!subjects) return null;
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onCancel}>
      <View style={csvStyles.overlay}>
        <View style={[csvStyles.sheet, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
          <View style={csvStyles.header}>
            <Text style={[csvStyles.title, { color: colors.textPrimary }]}>
              Vista previa — {subjects.length} asignatura{subjects.length !== 1 ? 's' : ''}
            </Text>
            <TouchableOpacity onPress={onCancel}>
              <Text style={{ fontSize: 18, color: colors.textSecondary, padding: 4 }}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={[csvStyles.hint, { color: colors.textTertiary }]}>
            Revisa los datos antes de confirmar. Esto añadirá las asignaturas a tu lista actual.
          </Text>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
            {subjects.map((s, i) => (
              <View key={i} style={[csvStyles.row, { borderColor: colors.border, borderLeftColor: s.color }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[csvStyles.rowName, { color: colors.textPrimary }]}>{s.name}</Text>
                  <Text style={[csvStyles.rowMeta, { color: colors.textTertiary }]}>
                    Bloque {s.block}  ·  Obj. {s.objective}  ·  {s.parts.length} partes
                  </Text>
                  <Text style={[csvStyles.rowParts, { color: colors.textSecondary }]}>
                    {s.parts.map(p => `${p.name} ${p.weight}%`).join('  ·  ')}
                  </Text>
                </View>
              </View>
            ))}
            <View style={{ height: 16 }} />
          </ScrollView>

          <View style={csvStyles.actions}>
            <TouchableOpacity
              style={[csvStyles.btn, { borderWidth: 0.5, borderColor: colors.border }]}
              onPress={onCancel}
            >
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[csvStyles.btn, { backgroundColor: colors.accent }]}
              onPress={onConfirm}
              disabled={importing}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.black }}>
                {importing ? 'Importando...' : `Importar ${subjects.length}`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const csvStyles = StyleSheet.create({
  overlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderWidth: 0.5, padding: 24,
  },
  header:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title:    { fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  hint:     { fontSize: 12, lineHeight: 18, marginBottom: 16 },
  row: {
    borderWidth: 0.5, borderLeftWidth: 3, borderRadius: 10,
    padding: 12, marginBottom: 8,
  },
  rowName:  { fontSize: 14, fontWeight: '600', marginBottom: 3 },
  rowMeta:  { fontSize: 11, marginBottom: 3 },
  rowParts: { fontSize: 11 },
  actions:  { flexDirection: 'row', gap: 10, marginTop: 16 },
  btn:      { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
});
// ─── SUBCOMPONENTES ──────────────────────────────────────────────────────────

function StatCard({ value, label }) {
  const { colors } = useTheme();
  const s = makeStyles(colors);
  return (
    <View style={s.statCard}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function MenuRow({ title, subtitle, onPress, grouped }) {
  const { colors } = useTheme();
  const s = makeStyles(colors);
  return (
    <TouchableOpacity
      style={[s.menuRow, grouped && s.menuRowGrouped]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={s.menuRowLeft}>
        <Text style={s.menuRowTitle}>{title}</Text>
        {subtitle ? <Text style={s.menuRowSub}>{subtitle}</Text> : null}
      </View>
      <Text style={s.menuRowArrow}>›</Text>
    </TouchableOpacity>
  );
}

function InfoRow({ label, value, last }) {
  const { colors } = useTheme();
  const s = makeStyles(colors);
  return (
    <View style={[s.infoRow, !last && s.infoRowBorder]}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue}>{value}</Text>
    </View>
  );
}

// ─── ESTILOS ─────────────────────────────────────────────────────────────────

function makeStyles(c) {
  return StyleSheet.create({
  container:    { flex: 1, backgroundColor: c.black },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 0.5, borderBottomColor: c.border,
  },
  backBtn:      { width: 60 },
  backText:     { fontSize: 15, color: c.accent },
  headerTitle:  { fontSize: 17, fontWeight: '600', color: c.textPrimary, letterSpacing: -0.3 },
  scroll:       { flex: 1 },
  scrollContent:{ paddingHorizontal: 20, paddingTop: 28 },

  profileSection: { alignItems: 'center', marginBottom: 36 },
  avatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: c.accentDim, borderWidth: 1.5, borderColor: c.accent,
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  avatarLetter: { fontSize: 30, fontWeight: '600', color: c.accent },
  profileName:  { fontSize: 22, fontWeight: '600', color: c.textPrimary, letterSpacing: -0.4, marginBottom: 4 },
  profileSub:   { fontSize: 14, color: c.textSecondary },

  sectionLabel: {
    fontSize: 11, fontWeight: '600', letterSpacing: 1.4,
    color: c.textTertiary, marginBottom: 8, marginTop: 4,
  },

  statsRow:     { flexDirection: 'row', gap: 8, marginBottom: 28 },
  statCard: {
    flex: 1, backgroundColor: c.surface, borderWidth: 0.5,
    borderColor: c.border, borderRadius: 14, padding: 16, alignItems: 'center',
  },
  statValue:    { fontSize: 28, fontWeight: '700', color: c.textPrimary, letterSpacing: -1, marginBottom: 4 },
  statLabel:    { fontSize: 11, color: c.textTertiary, fontWeight: '500' },

  menuRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: c.surface, borderWidth: 0.5, borderColor: c.border,
    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 28,
  },
  menuRowGrouped: { borderRadius: 0, borderWidth: 0, marginBottom: 0 },
  menuRowLeft:    { flex: 1 },
  menuRowTitle:   { fontSize: 15, fontWeight: '500', color: c.textPrimary, marginBottom: 2 },
  menuRowSub:     { fontSize: 13, color: c.textSecondary },
  menuRowArrow:   { fontSize: 20, color: c.textTertiary, marginLeft: 8 },

  groupBlock: {
    backgroundColor: c.surface, borderWidth: 0.5, borderColor: c.border,
    borderRadius: 14, overflow: 'hidden', marginBottom: 28, paddingVertical: 2,
  },
  groupDivider: { height: 0.5, backgroundColor: c.border, marginHorizontal: 16 },

  infoBlock: {
    backgroundColor: c.surface, borderWidth: 0.5, borderColor: c.border,
    borderRadius: 14, marginBottom: 28, overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 13, paddingHorizontal: 16,
  },
  infoRowBorder:  { borderBottomWidth: 0.5, borderBottomColor: c.border },
  infoLabel:      { fontSize: 15, color: c.textSecondary },
  infoValue:      { fontSize: 15, fontWeight: '500', color: c.textPrimary },

  dangerBlock: {
    backgroundColor: c.dangerDim, borderWidth: 0.5, borderColor: c.danger,
    borderRadius: 14, padding: 18, marginBottom: 32,
  },
  dangerDesc:    { fontSize: 13, color: c.textSecondary, lineHeight: 20, marginBottom: 16 },
  dangerBtn: {
    backgroundColor: c.danger, borderRadius: 10,
    paddingVertical: 13, alignItems: 'center',
  },
  dangerBtnText: { fontSize: 15, fontWeight: '600', color: c.white },
  version:       { fontSize: 12, color: c.textTertiary, textAlign: 'center', marginBottom: 8 },

  // ── Apariencia ──────────────────────────────
  appearanceSection: {
    borderTopWidth: 0.5, borderTopColor: c.border,
    paddingTop: 24, marginBottom: 28,
  },
  appearanceLabel: {
    fontSize: 12, color: c.textTertiary, letterSpacing: 0.3, marginBottom: 12,
  },
  paletteRow:    { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginBottom: 4 },
  paletteCard: {
    flex: 1, minWidth: 72, borderRadius: 12,
    padding: 12, alignItems: 'center', gap: 8,
  },
  previewRow:    { flexDirection: 'row', gap: 5 },
  previewDot:    { width: 14, height: 14, borderRadius: 7 },
  paletteLabel:  { fontSize: 11, fontWeight: '500' },
  activeDot: {
    position: 'absolute', top: 8, right: 8,
    width: 6, height: 6, borderRadius: 3,
  },
  accentRow:     { flexDirection: 'row', gap: 12, paddingBottom: 4 },
  accentSwatch:  { width: 32, height: 32, borderRadius: 16 },
  accentActive:  { transform: [{ scale: 1.2 }] },
  });
}