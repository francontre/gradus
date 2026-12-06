// src/screens/SettingsScreen.js

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useApp } from '../context/AppContext';
import {
  exportBackup,
  importBackup,
  shareBlockSummary,
  exportPDF,
  exportCSVTemplate,
  parseCSV,
} from '../utils/exportData';
import ShareCardModal from '../components/ShareCard';
import { useTheme } from '../theme/ThemeContext';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';

const LEVEL_LABELS = {
  primaria: 'Primaria',
  eso: 'ESO',
  bachillerato: 'Bachillerato',
  fp: 'FP',
  universidad: 'Universidad',
};

const BLOCK_LABELS_FULL = {
  trimestres: 'Trimestres',
  cuatrimestres: 'Cuatrimestres',
  semestres: 'Semestres',
  anual: 'Anual',
};

const BLOCK_SHORT = {
  trimestres: 'Trimestre',
  cuatrimestres: 'Cuatrimestre',
  semestres: 'Semestre',
  anual: 'Curso',
};

const TOTAL_BLOCKS = {
  trimestres: 3,
  cuatrimestres: 4,
  semestres: 2,
  anual: 1,
};

const EVAL_LABELS = {
  porcentajes: 'Por porcentajes',
  promedio: 'Promedio simple',
};

export default function SettingsScreen({ navigation }) {
  const {
    profile,
    subjects,
    resetAll,
    unlockedIds,
    restoreBackup,
    importSubjects,
    passGrade,
    weighted,
  } = useApp();
  const { paletteId, accentId, changeTheme, palettes, accents } = useTheme();

  const handlePickTheme = (newPaletteId, newAccentId) => {
    Haptics.selectionAsync();
    changeTheme(newPaletteId, newAccentId);
  };

  const [csvPreview, setCsvPreview] = useState(null);
  const [csvImporting, setCsvImporting] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);
  const [showBlockPicker, setShowBlockPicker] = useState(false);
  const [showImportConfirm, setShowImportConfirm] = useState(false);

  // ─── Stats ────────────────────────────────────────────────────
  const uniqueSubjectNames = new Set(subjects.map((s) => s.name));
  const totalSubjects = uniqueSubjectNames.size;
  const gradedParts = subjects.reduce(
    (acc, s) => acc + s.parts.filter((p) => p.grade !== null).length,
    0,
  );

  // ─── Handlers ─────────────────────────────────────────────────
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
      // importSubjects reemplaza la lista: se conservan las asignaturas actuales y se añaden las del CSV
      await importSubjects([...subjects, ...csvPreview]);
      setCsvPreview(null);
      Alert.alert(
        'Importación completada',
        `${csvPreview.length} asignatura${csvPreview.length !== 1 ? 's' : ''} importadas correctamente.`,
        [{ text: 'OK', onPress: () => navigation.replace('Dashboard') }],
      );
    } catch (e) {
      Alert.alert('Error', 'No se pudo completar la importación.');
    } finally {
      setCsvImporting(false);
    }
  };

  const handleExportPDF = async () => {
    const result = await exportPDF(profile, subjects, passGrade);
    if (!result.success) Alert.alert('Error', result.error || 'No se pudo generar el PDF.');
  };

  const handleExport = async () => {
    const result = await exportBackup(profile, subjects);
    if (!result.success) Alert.alert('Error', result.error || 'No se pudo exportar el backup.');
  };

  // Abre el modal custom en vez de Alert.alert
  const handleImport = () => setShowImportConfirm(true);

  const doImport = async () => {
    setShowImportConfirm(false);
    const result = await importBackup();
    if (result.canceled) return;
    if (!result.success) {
      Alert.alert('Error', result.error || 'No se pudo importar el backup.');
      return;
    }
    try {
      await restoreBackup(result.data);
    } catch (e) {
      Alert.alert('No se pudo restaurar', e.message);
      return;
    }
    Alert.alert('Backup restaurado', 'Todos tus datos han sido restaurados correctamente.', [
      { text: 'OK', onPress: () => navigation.replace('Dashboard') },
    ]);
  };

  // Compartir resumen: si hay un solo bloque, directo; si hay varios, abre modal
  const handleShareSummary = async () => {
    const totalBlocks = TOTAL_BLOCKS[profile?.blocks] || 3;
    if (totalBlocks === 1) {
      const blockLabel = BLOCK_SHORT[profile?.blocks] || 'Bloque';
      const result = await shareBlockSummary(profile, subjects, 1, blockLabel);
      if (!result.success) Alert.alert('Error', result.error || 'No se pudo compartir el resumen.');
      return;
    }
    setShowBlockPicker(true);
  };

  const handleReset = () => {
    Alert.alert('Resetear app', 'Se borraran todos tus datos. Esta accion no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar todo',
        style: 'destructive',
        onPress: async () => {
          await resetAll();
          navigation.replace('Onboarding');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Cabecera */}
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} />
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
            {LEVEL_LABELS[profile?.level] || ''}
            {profile?.level && profile?.blocks ? '  ·  ' : ''}
            {BLOCK_LABELS_FULL[profile?.blocks] || ''}
          </Text>
        </View>

        {/* Resumen */}
        <Text style={styles.sectionLabel}>RESUMEN</Text>
        <View style={styles.statsRow}>
          <StatCard value={totalSubjects} label="Asignaturas" />
          <StatCard value={gradedParts} label="Notas" />
          <StatCard value={unlockedIds?.length || 0} label="Logros" />
        </View>

        {/* Apariencia */}
        <Text style={styles.sectionLabel}>APARIENCIA</Text>
        <View style={styles.themeCard}>
          <Text style={styles.themeSubLabel}>Fondo</Text>
          <View style={styles.paletteRow}>
            {Object.values(palettes).map((p) => {
              const active = p.id === paletteId;
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => handlePickTheme(p.id, null)}
                  style={[styles.paletteTile, active && styles.paletteTileActive]}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Fondo ${p.label}`}
                  accessibilityState={{ selected: active }}
                >
                  <View style={styles.swatchRow}>
                    {p.preview.map((color) => (
                      <View key={color} style={[styles.swatch, { backgroundColor: color }]} />
                    ))}
                  </View>
                  <Text style={[styles.paletteTileLabel, active && styles.paletteTileLabelActive]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.themeSubLabel}>Color de acento</Text>
          <View style={styles.accentRow}>
            {Object.values(accents).map((a) => {
              const active = a.id === accentId;
              return (
                <TouchableOpacity
                  key={a.id}
                  onPress={() => handlePickTheme(null, a.id)}
                  style={[styles.accentDot, active && styles.accentDotActive]}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Acento ${a.label}`}
                  accessibilityState={{ selected: active }}
                >
                  <View style={[styles.accentDotInner, { backgroundColor: a.accent }]} />
                </TouchableOpacity>
              );
            })}
          </View>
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

        {/* Backup */}
        <Text style={styles.sectionLabel}>COPIA DE SEGURIDAD</Text>
        <View style={styles.groupBlock}>
          <MenuRow
            title="Exportar backup"
            subtitle="Guarda todos tus datos en un archivo"
            onPress={handleExport}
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
        <Text style={styles.sectionLabel}>PERFIL ACADÉMICO</Text>
        <View style={styles.infoBlock}>
          <InfoRow label="Nivel" value={LEVEL_LABELS[profile?.level] || '—'} />
          <InfoRow label="Bloques" value={BLOCK_LABELS_FULL[profile?.blocks] || '—'} />
          <InfoRow label="Evaluación" value={EVAL_LABELS[profile?.evaluation] || '—'} last />
        </View>

        {/* Zona peligrosa */}
        <Text style={styles.sectionLabel}>ZONA DE PELIGRO</Text>
        <View style={styles.dangerBlock}>
          <Text style={styles.dangerDesc}>
            Esto borrará completamente tu perfil, asignaturas y notas registradas. Esta acción no se
            puede deshacer.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.dangerBtn}
            onPress={handleReset}
            activeOpacity={0.8}
          >
            <Text style={styles.dangerBtnText}>Resetear toda la app</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.version}>Gradus · v1.0.0</Text>
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ─── Modales fuera del ScrollView ────────────────────────── */}

      {/* Share card */}
      <ShareCardModal
        visible={showShareCard}
        onClose={() => setShowShareCard(false)}
        profile={profile}
        subjects={subjects}
        passGrade={passGrade}
        weighted={weighted}
      />

      {/* Preview CSV */}
      <CSVPreviewModal
        subjects={csvPreview}
        importing={csvImporting}
        onConfirm={handleConfirmCSV}
        onCancel={() => setCsvPreview(null)}
      />

      {/* Selector de bloque (reemplaza Alert) */}
      <BlockPickerModal
        visible={showBlockPicker}
        onClose={() => setShowBlockPicker(false)}
        profile={profile}
        subjects={subjects}
        onShare={async (blockNum) => {
          setShowBlockPicker(false);
          const blockLabel = BLOCK_SHORT[profile?.blocks] || 'Bloque';
          const result = await shareBlockSummary(profile, subjects, blockNum, blockLabel);
          if (!result.success)
            Alert.alert('Error', result.error || 'No se pudo compartir el resumen.');
        }}
      />

      {/* Confirmación importar backup (reemplaza Alert) */}
      <ImportConfirmModal
        visible={showImportConfirm}
        onClose={() => setShowImportConfirm(false)}
        onConfirm={doImport}
      />
    </SafeAreaView>
  );
}

// ─── MODAL: Selector de bloque ────────────────────────────────────────────────

function BlockPickerModal({ visible, onClose, profile, onShare }) {
  const totalBlocks = TOTAL_BLOCKS[profile?.blocks] || 3;
  const blockLabel = BLOCK_SHORT[profile?.blocks] || 'Bloque';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        style={darkModal.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity accessibilityRole="button" activeOpacity={1} style={darkModal.sheet}>
          <View style={darkModal.handle} />
          <Text style={darkModal.title}>Seleccionar bloque</Text>
          <Text style={darkModal.subtitle}>¿Qué bloque quieres compartir?</Text>

          {Array.from({ length: totalBlocks }, (_, i) => i + 1).map((num) => (
            <TouchableOpacity
              accessibilityRole="button"
              key={num}
              style={darkModal.option}
              onPress={() => onShare(num)}
            >
              <Text style={darkModal.optionText}>
                {blockLabel} {num}
              </Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            accessibilityRole="button"
            style={darkModal.cancelBtn}
            onPress={onClose}
          >
            <Text style={darkModal.cancelText}>Cancelar</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── MODAL: Confirmación importar backup ─────────────────────────────────────

function ImportConfirmModal({ visible, onClose, onConfirm }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        style={darkModal.overlayCenter}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={1}
          style={darkModal.confirmCard}
        >
          <Text style={darkModal.confirmTitle}>Importar backup</Text>
          <Text style={darkModal.confirmDesc}>
            Esto reemplazará todos tus datos actuales con los del archivo. ¿Continuar?
          </Text>
          <View style={darkModal.confirmActions}>
            <TouchableOpacity
              accessibilityRole="button"
              style={darkModal.confirmBtnCancel}
              onPress={onClose}
            >
              <Text style={darkModal.confirmBtnCancelText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={darkModal.confirmBtnAction}
              onPress={onConfirm}
            >
              <Text style={darkModal.confirmBtnActionText}>Importar</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── MODAL: Preview CSV ───────────────────────────────────────────────────────

function CSVPreviewModal({ subjects, importing, onConfirm, onCancel }) {
  if (!subjects) return null;
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onCancel}>
      <View style={csvStyles.overlay}>
        <View style={csvStyles.sheet}>
          <View style={csvStyles.header}>
            <Text style={csvStyles.title}>
              Vista previa — {subjects.length} asignatura{subjects.length !== 1 ? 's' : ''}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={onCancel}
            >
              <Text style={{ fontSize: size.title, color: palette.textSecondary, padding: 4 }}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={csvStyles.hint}>
            Revisa los datos antes de confirmar. Esto añadirá las asignaturas a tu lista actual.
          </Text>
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }}>
            {subjects.map((s, i) => (
              <View key={i} style={[csvStyles.row, { borderLeftColor: s.color }]}>
                <View style={{ flex: 1 }}>
                  <Text style={csvStyles.rowName}>{s.name}</Text>
                  <Text style={csvStyles.rowMeta}>
                    Bloque {s.block} · Obj. {s.objective} · {s.parts.length} partes
                  </Text>
                  <Text style={csvStyles.rowParts}>
                    {s.parts.map((p) => `${p.name} ${p.weight}%`).join('  ·  ')}
                  </Text>
                </View>
              </View>
            ))}
            <View style={{ height: 16 }} />
          </ScrollView>
          <View style={csvStyles.actions}>
            <TouchableOpacity
              accessibilityRole="button"
              style={[csvStyles.btn, { borderWidth: 0.5, borderColor: palette.border }]}
              onPress={onCancel}
            >
              <Text style={{ fontSize: size.body, color: palette.textSecondary }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={[csvStyles.btn, { backgroundColor: palette.accent }]}
              onPress={onConfirm}
              disabled={importing}
            >
              <Text style={{ fontSize: size.body, fontWeight: '600', color: palette.black }}>
                {importing ? 'Importando...' : `Importar ${subjects.length}`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── SUBCOMPONENTES ───────────────────────────────────────────────────────────

function StatCard({ value, label }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MenuRow({ title, subtitle, onPress, grouped }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={[styles.menuRow, grouped && styles.menuRowGrouped]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.menuRowLeft}>
        <Text style={styles.menuRowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.menuRowSub}>{subtitle}</Text> : null}
      </View>
      <Text style={styles.menuRowArrow}>›</Text>
    </TouchableOpacity>
  );
}

function InfoRow({ label, value, last }) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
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
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border,
  },
  backBtn: { width: 60 },
  backText: { fontSize: size.body, color: palette.accent },
  headerTitle: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 28 },

  profileSection: { alignItems: 'center', marginBottom: 36 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: palette.accentDim,
    borderWidth: 1.5,
    borderColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarLetter: { fontSize: 30, fontWeight: '600', color: palette.accent },
  profileName: {
    fontSize: 22,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  profileSub: { fontSize: size.body, color: palette.textSecondary },

  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.textTertiary,
    marginBottom: 8,
    marginTop: 4,
  },

  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 28 },
  statCard: {
    flex: 1,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  statValue: {
    fontVariant: ['tabular-nums'],
    fontSize: size.xlarge,
    fontWeight: '700',
    color: palette.textPrimary,
    letterSpacing: -1,
    marginBottom: 4,
  },
  statLabel: { fontSize: size.tiny, color: palette.textTertiary, fontWeight: '500' },

  themeCard: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 28,
  },
  themeSubLabel: {
    fontSize: size.caption,
    fontWeight: '500',
    color: palette.textSecondary,
    marginBottom: 10,
  },
  paletteRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  paletteTile: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 8,
    alignItems: 'center',
    gap: 6,
  },
  paletteTileActive: { borderColor: palette.accent },
  swatchRow: {
    flexDirection: 'row',
    width: '100%',
    height: 28,
    borderRadius: 6,
    overflow: 'hidden',
  },
  swatch: { flex: 1 },
  paletteTileLabel: { fontSize: size.tiny, fontWeight: '500', color: palette.textTertiary },
  paletteTileLabelActive: { color: palette.textPrimary },
  accentRow: { flexDirection: 'row', gap: 14 },
  accentDot: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  accentDotActive: { borderColor: palette.textPrimary },
  accentDotInner: { width: 28, height: 28, borderRadius: 14 },

  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  menuRowGrouped: { borderRadius: 0, borderWidth: 0, marginBottom: 0 },
  menuRowLeft: { flex: 1 },
  menuRowTitle: {
    fontSize: size.body,
    fontWeight: '500',
    color: palette.textPrimary,
    marginBottom: 2,
  },
  menuRowSub: { fontSize: size.small, color: palette.textSecondary },
  menuRowArrow: { fontSize: size.large, color: palette.textTertiary, marginLeft: 8 },

  groupBlock: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 28,
    paddingVertical: 2,
  },
  groupDivider: { height: 0.5, backgroundColor: palette.border, marginHorizontal: 16 },

  infoBlock: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    marginBottom: 28,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  infoRowBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border },
  infoLabel: { fontSize: size.body, color: palette.textSecondary },
  infoValue: { fontSize: size.body, fontWeight: '500', color: palette.textPrimary },

  dangerBlock: {
    backgroundColor: palette.dangerDim,
    borderWidth: 0.5,
    borderColor: palette.danger,
    borderRadius: 14,
    padding: 18,
    marginBottom: 32,
  },
  dangerDesc: {
    fontSize: size.small,
    color: palette.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  dangerBtn: {
    backgroundColor: palette.danger,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  dangerBtnText: { fontSize: size.body, fontWeight: '600', color: palette.white },
  version: {
    fontSize: size.caption,
    color: palette.textTertiary,
    textAlign: 'center',
    marginBottom: 8,
  },
}));

const darkModal = themedStyles(() => ({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  overlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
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
    backgroundColor: palette.border,
    alignSelf: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    textAlign: 'center',
    paddingHorizontal: 24,
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: size.small,
    color: palette.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  option: {
    paddingVertical: 17,
    paddingHorizontal: 24,
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border,
  },
  optionText: {
    fontSize: size.title,
    color: palette.accent,
    fontWeight: '500',
    textAlign: 'center',
  },
  cancelBtn: {
    marginTop: 12,
    marginHorizontal: 16,
    backgroundColor: palette.surface,
    borderRadius: 14,
    paddingVertical: 17,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: palette.border,
  },
  cancelText: { fontSize: size.title, fontWeight: '600', color: palette.textPrimary },

  // Confirm modal (centrado)
  confirmCard: {
    backgroundColor: palette.elevated,
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: palette.border,
    padding: 24,
    width: '100%',
  },
  confirmTitle: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  confirmDesc: {
    fontSize: size.body,
    color: palette.textSecondary,
    lineHeight: 21,
    marginBottom: 24,
  },
  confirmActions: { flexDirection: 'row', gap: 10 },
  confirmBtnCancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: palette.border,
  },
  confirmBtnCancelText: { fontSize: size.body, color: palette.textSecondary, fontWeight: '500' },
  confirmBtnAction: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: palette.accent,
  },
  confirmBtnActionText: { fontSize: size.body, fontWeight: '600', color: palette.black },
}));

const csvStyles = themedStyles(() => ({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: palette.elevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 0.5,
    borderColor: palette.border,
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
  },
  hint: { fontSize: size.caption, color: palette.textTertiary, lineHeight: 18, marginBottom: 16 },
  row: {
    borderWidth: 0.5,
    borderLeftWidth: 3,
    borderColor: palette.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  rowName: { fontSize: size.body, fontWeight: '600', color: palette.textPrimary, marginBottom: 3 },
  rowMeta: { fontSize: size.tiny, color: palette.textTertiary, marginBottom: 3 },
  rowParts: { fontSize: size.tiny, color: palette.textSecondary },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btn: { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
}));
