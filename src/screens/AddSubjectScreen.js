// src/screens/AddSubjectScreen.js

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Switch,
  Animated,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useApp } from '../context/AppContext';
import { formatExamDate } from '../utils/notifications';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';
import { animTiming } from '../utils/motion';

const MAX_PARTS = 6;
const TAGS = [
  { id: 'ciencias', label: 'Ciencias' },
  { id: 'humanidades', label: 'Humanidades' },
  { id: 'idiomas', label: 'Idiomas' },
  { id: 'arte', label: 'Arte' },
  { id: 'tecnologia', label: 'Tecnología' },
  { id: 'deporte', label: 'Deporte' },
];

const SUBJECT_COLORS = [
  '#C8C6F0',
  '#4ADE80',
  '#F87171',
  '#F59E0B',
  '#38BDF8',
  '#F472B6',
  '#A78BFA',
  '#34D399',
  '#FB923C',
  '#94A3B8',
];

const defaultPart = () => ({ name: '', weight: '', grade: null, examDate: null });

export default function AddSubjectScreen({ navigation, route }) {
  const {
    addSubject,
    updateSubject,
    activeBlock,
    profile,
    subjects,
    templates,
    deleteTemplate,
    maxGrade,
  } = useApp();

  const editingId = route?.params?.subjectId || null;
  const editingSubject = editingId ? subjects.find((s) => s.id === editingId) : null;
  const isEditing = !!editingSubject;
  const isUni = profile?.level === 'universidad' || profile?.level === 'fp';

  const [name, setName] = useState(isEditing ? editingSubject.name : '');
  const [objective, setObjective] = useState(isEditing ? editingSubject.objective.toString() : '');
  const [color, setColor] = useState(
    isEditing ? editingSubject.color || SUBJECT_COLORS[0] : SUBJECT_COLORS[0],
  );
  const [optional, setOptional] = useState(isEditing ? editingSubject.optional || false : false);
  const [credits, setCredits] = useState(isEditing ? editingSubject.credits?.toString() || '' : '');
  const [maxConvocatorias, setMaxConvocatorias] = useState(
    isEditing ? (editingSubject.maxConvocatorias ?? 2) : 2,
  );
  const [countMode, setCountMode] = useState(
    isEditing ? editingSubject.countMode || 'last' : 'last',
  );
  const [parts, setParts] = useState(
    isEditing
      ? editingSubject.parts.map((p) => ({ ...p, weight: p.weight.toString() }))
      : [
          { ...defaultPart(), name: 'Examen', weight: '60' },
          { ...defaultPart(), name: 'Trabajo', weight: '40' },
        ],
  );
  const [tags, setTags] = useState(isEditing ? editingSubject.tags || [] : []);

  const toggleTag = (id) => {
    setTags((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };
  const [datePickerIndex, setDatePickerIndex] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [saving, setSaving] = useState(false);

  // Animación del botón Guardar
  const saveAnim = useRef(new Animated.Value(1)).current;

  // ── Partes ───────────────────────────────────────────────────
  const addPart = () => {
    if (parts.length < MAX_PARTS) setParts((prev) => [...prev, defaultPart()]);
  };
  const removePart = (i) => {
    if (parts.length > 1) setParts((prev) => prev.filter((_, idx) => idx !== i));
  };
  const updatePart = (i, field, value) =>
    setParts((prev) => prev.map((p, idx) => (idx === i ? { ...p, [field]: value } : p)));

  const openDatePicker = (i) => {
    setDatePickerIndex(i);
    setShowPicker(true);
  };
  const onDateChange = (event, date) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'dismissed') {
      setShowPicker(false);
      return;
    }
    if (date && datePickerIndex !== null)
      updatePart(datePickerIndex, 'examDate', date.toISOString().split('T')[0]);
    if (Platform.OS === 'ios') setShowPicker(false);
  };

  const applyTemplate = (t) => {
    setName(t.name);
    setObjective(t.objective.toString());
    setColor(t.color || SUBJECT_COLORS[0]);
    setOptional(t.optional || false);
    setParts(
      t.parts.map((p) => ({
        name: p.name,
        weight: p.weight.toString(),
        grade: null,
        examDate: null,
      })),
    );
    setShowTemplates(false);
  };

  // ── Validación con escala ──────────────────────────────────
  const totalWeight = parts.reduce((sum, p) => {
    const w = parseFloat(p.weight);
    return sum + (isNaN(w) ? 0 : w);
  }, 0);
  const weightOk = Math.abs(totalWeight - 100) < 0.01;
  const nameOk = name.trim().length > 0;
  const partsOk = parts.every((p) => p.name.trim().length > 0 && p.weight !== '');
  // FIX CRÍTICO: objetivo usa maxGrade de la escala actual
  const objVal = parseFloat(objective);
  const objOk = objective !== '' && !isNaN(objVal) && objVal >= 0 && objVal <= maxGrade;
  const canSave = weightOk && nameOk && partsOk && objOk;

  // ── Guardar con animación ─────────────────────────────────
  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);

    // Animación check
    Animated.sequence([
      animTiming(saveAnim, { toValue: 0.9, duration: 100, useNativeDriver: true }),
      animTiming(saveAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();

    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const cleanParts = parts.map((p) => ({
      name: p.name.trim(),
      weight: parseFloat(p.weight),
      grade: isEditing ? (p.grade ?? null) : null,
      examDate: p.examDate || null,
      notifId: p.notifId || null,
    }));

    const data = {
      name: name.trim(),
      objective: objVal,
      color,
      optional,
      tags,
      credits: credits !== '' ? parseFloat(credits) : 0,
      parts: cleanParts,
      ...(isUni
        ? {
            maxConvocatorias,
            countMode,
            convocatorias: isEditing ? editingSubject.convocatorias || [] : [],
          }
        : {}),
    };

    // Retrasar navegación para mostrar el check verde V5
    setTimeout(async () => {
      if (isEditing) await updateSubject(editingId, data);
      else await addSubject({ ...data, block: activeBlock });
      navigation.goBack();
    }, 600);
  };

  const weightColor = weightOk
    ? palette.success
    : totalWeight > 100
      ? palette.danger
      : palette.warning;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Cabecera */}
        <View style={styles.header}>
          <BackButton onPress={() => navigation.goBack()} />
          <View style={styles.headerCenter}>
            {!isEditing && templates.length > 0 && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setShowTemplates(true)}
                style={styles.templateBtn}
              >
                <Text style={styles.templateBtnText}>Plantillas</Text>
              </TouchableOpacity>
            )}
          </View>
          <Animated.View style={{ transform: [{ scale: saveAnim }] }}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={handleSave}
              disabled={!canSave || saving}
              style={[
                styles.saveBtn,
                { backgroundColor: saving ? palette.success : canSave ? color : palette.elevated },
              ]}
            >
              <Animated.Text
                style={[
                  styles.saveText,
                  !canSave && styles.saveTextDisabled,
                  saving && { color: palette.black },
                ]}
              >
                {saving ? '✓' : isEditing ? 'Actualizar' : 'Guardar'}
              </Animated.Text>
            </TouchableOpacity>
          </Animated.View>
        </View>

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.screenTitle}>
            {isEditing ? 'Editar asignatura' : 'Nueva asignatura'}
          </Text>
          <Text style={styles.screenSub}>
            {isEditing
              ? 'Las notas ya introducidas se conservan.'
              : `Bloque ${activeBlock} · ${profile?.blocks || 'curso'}`}
          </Text>
          {/* Banner de plantillas — visible y accesible */}
          {!isEditing && templates.length > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.templatesBanner}
              onPress={() => setShowTemplates(true)}
              activeOpacity={0.7}
            >
              <View style={styles.templatesBannerLeft}>
                <Text style={styles.templatesBannerIcon}>◈</Text>
                <View>
                  <Text style={styles.templatesBannerTitle}>Usar plantilla guardada</Text>
                  <Text style={styles.templatesBannerSub}>
                    {templates.length} plantilla{templates.length !== 1 ? 's' : ''} disponible
                    {templates.length !== 1 ? 's' : ''}
                  </Text>
                </View>
              </View>
              <Text style={styles.templatesBannerArrow}>›</Text>
            </TouchableOpacity>
          )}
          {/* Nombre */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>NOMBRE</Text>
            <TextInput
              accessibilityLabel="Nombre de la asignatura"
              style={[styles.mainInput, { borderBottomColor: color }]}
              placeholder="Ej: Matematicas, Historia..."
              placeholderTextColor={palette.textTertiary}
              value={name}
              onChangeText={setName}
              autoFocus={!isEditing}
            />
          </View>

          {/* Color */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>COLOR</Text>
            <View style={styles.colorGrid}>
              {SUBJECT_COLORS.map((c) => (
                <TouchableOpacity
                  accessibilityRole="button"
                  key={c}
                  onPress={() => setColor(c)}
                  hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c },
                    color === c && styles.colorDotSelected,
                  ]}
                >
                  {color === c && <Text style={styles.colorCheck}>✓</Text>}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Toggle optativa */}
          <View style={styles.section}>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <Text style={styles.toggleTitle}>Asignatura optativa</Text>
                <Text style={styles.toggleDesc}>Se excluye del calculo de la media general</Text>
              </View>
              <Switch
                value={optional}
                onValueChange={setOptional}
                trackColor={{ false: palette.elevated, true: `${color}60` }}
                thumbColor={optional ? color : palette.textTertiary}
              />
            </View>
          </View>

          {/* Créditos ECTS (universidad) */}
          {isUni && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>CREDITOS ECTS</Text>
              <View style={styles.objectiveRow}>
                <TextInput
                  accessibilityLabel="Créditos ECTS"
                  style={[styles.objectiveInput, { color, minWidth: 60, fontSize: size.xlarge }]}
                  placeholder="6"
                  placeholderTextColor={palette.textTertiary}
                  value={credits}
                  onChangeText={setCredits}
                  keyboardType="number-pad"
                  maxLength={3}
                />
                <Text style={styles.objectiveScale}>ECTS</Text>
              </View>
            </View>
          )}

          {/* Nota objetivo — FIX ESCALA */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>NOTA OBJETIVO</Text>
            <Text style={styles.sectionHint}>Escala actual: 0 – {maxGrade}</Text>
            <View style={styles.objectiveRow}>
              <TextInput
                accessibilityLabel="Nota objetivo"
                style={[styles.objectiveInput, { color }]}
                placeholder={`0 – ${maxGrade}`}
                placeholderTextColor={palette.textTertiary}
                value={objective}
                onChangeText={setObjective}
                keyboardType="decimal-pad"
                maxLength={maxGrade === 100 ? 5 : 4}
              />
              <Text style={styles.objectiveScale}>/ {maxGrade}</Text>
            </View>
            {objective !== '' && !objOk && (
              <Text style={styles.objError}>El objetivo debe estar entre 0 y {maxGrade}</Text>
            )}
          </View>
          {/* Etiquetas */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>ÁREA (OPCIONAL)</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {TAGS.map((tag) => {
                const active = tags.includes(tag.id);
                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    key={tag.id}
                    onPress={() => toggleTag(tag.id)}
                    style={[
                      styles.tagChip,
                      active && { borderColor: color, backgroundColor: `${color}18` },
                    ]}
                  >
                    <Text style={[styles.tagChipText, active && { color }]}>{tag.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Partes */}
          <View style={styles.section}>
            <View style={styles.partsHeader}>
              <Text style={styles.sectionLabel}>PARTES DE EVALUACION</Text>
              <View style={[styles.weightBadge, { borderColor: weightColor }]}>
                <Text style={[styles.weightBadgeText, { color: weightColor }]}>
                  {totalWeight.toFixed(0)}%
                </Text>
              </View>
            </View>
            <Text style={styles.partsHint}>
              {weightOk
                ? '✓ Los porcentajes suman 100%'
                : `Deben sumar 100% (ahora ${totalWeight.toFixed(0)}%)`}
            </Text>

            {parts.map((part, index) => (
              <View key={index} style={styles.partCard}>
                <View style={styles.partRow}>
                  <TextInput
                    accessibilityLabel="Nombre de la parte de evaluación"
                    style={styles.partNameInput}
                    placeholder="Nombre de la parte"
                    placeholderTextColor={palette.textTertiary}
                    value={part.name}
                    onChangeText={(v) => updatePart(index, 'name', v)}
                  />
                  <View style={styles.partWeightRow}>
                    <TextInput
                      accessibilityLabel="Peso de la parte en porcentaje"
                      style={styles.partWeightInput}
                      placeholder="0"
                      placeholderTextColor={palette.textTertiary}
                      value={part.weight}
                      onChangeText={(v) => updatePart(index, 'weight', v)}
                      keyboardType="decimal-pad"
                      maxLength={5}
                    />
                    <Text style={styles.partWeightSymbol}>%</Text>
                  </View>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => openDatePicker(index)}
                  style={styles.dateBtn}
                >
                  <Text style={styles.dateBtnIcon}>📅</Text>
                  <Text style={[styles.dateBtnText, part.examDate && { color }]}>
                    {part.examDate ? formatExamDate(part.examDate) : 'Añadir fecha (opcional)'}
                  </Text>
                  {part.examDate && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Quitar la fecha del examen"
                      onPress={() => updatePart(index, 'examDate', null)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={styles.dateClearText}>✕</Text>
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
                {isEditing && part.grade !== null && part.grade !== undefined && (
                  <Text style={styles.partGradeNote}>
                    Nota guardada: {part.grade} — se conserva al actualizar
                  </Text>
                )}
                {parts.length > 1 && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => removePart(index)}
                    style={styles.removeBtn}
                  >
                    <Text style={styles.removeBtnText}>Eliminar parte</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}

            {parts.length < MAX_PARTS && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={addPart}
                style={[styles.addPartBtn, { borderColor: color }]}
              >
                <Text style={[styles.addPartText, { color }]}>+ Añadir otra parte</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Convocatorias universidad */}
          {isUni && (
            <ConvocatoriasConfig
              maxConvocatorias={maxConvocatorias}
              setMaxConvocatorias={setMaxConvocatorias}
              countMode={countMode}
              setCountMode={setCountMode}
              color={color}
            />
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal plantillas */}
      {showTemplates && (
        <TemplatesModal
          templates={templates}
          onSelect={applyTemplate}
          onDelete={deleteTemplate}
          onClose={() => setShowTemplates(false)}
        />
      )}

      {showPicker && (
        <DateTimePicker
          value={
            datePickerIndex !== null && parts[datePickerIndex]?.examDate
              ? new Date(parts[datePickerIndex].examDate)
              : new Date()
          }
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          minimumDate={new Date()}
          onChange={onDateChange}
        />
      )}
    </SafeAreaView>
  );
}

// ─── CONVOCATORIAS CONFIG ────────────────────────────────────────────────────

function ConvocatoriasConfig({
  maxConvocatorias,
  setMaxConvocatorias,
  countMode,
  setCountMode,
  color,
}) {
  return (
    <View style={{ marginBottom: 32 }}>
      <Text style={styles.sectionLabel}>CONVOCATORIAS</Text>
      <Text style={styles.partsHint}>
        Cuantas convocatorias tienes para superar esta asignatura.
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        {[2, 4, 6].map((n) => (
          <TouchableOpacity
            accessibilityRole="button"
            key={n}
            onPress={() => setMaxConvocatorias(n)}
            style={[
              styles.convChip,
              maxConvocatorias === n && { borderColor: color, backgroundColor: `${color}15` },
            ]}
          >
            <Text style={[styles.convChipText, maxConvocatorias === n && { color }]}>{n}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {[
        {
          value: 'last',
          title: 'Cuenta la ultima',
          desc: 'La nota mas reciente reemplaza la anterior',
        },
        { value: 'best', title: 'Cuenta la mejor', desc: 'Se conserva la nota mas alta' },
      ].map((m) => (
        <TouchableOpacity
          accessibilityRole="button"
          key={m.value}
          onPress={() => setCountMode(m.value)}
          style={[
            styles.modeBtn,
            countMode === m.value && { borderColor: color, backgroundColor: `${color}10` },
          ]}
        >
          <View
            style={[
              styles.modeDot,
              countMode === m.value && { borderColor: color, backgroundColor: color },
            ]}
          />
          <View>
            <Text
              style={[styles.modeTitle, countMode === m.value && { color: palette.textPrimary }]}
            >
              {m.title}
            </Text>
            <Text style={styles.modeDesc}>{m.desc}</Text>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── TEMPLATES MODAL ─────────────────────────────────────────────────────────

function TemplatesModal({ templates, onSelect, onDelete, onClose }) {
  const [confirmDelete, setConfirmDelete] = React.useState(null); // id de la plantilla a confirmar

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={tmStyles.overlay}>
        <View style={tmStyles.sheet}>
          <View style={tmStyles.header}>
            <Text style={tmStyles.title}>Plantillas guardadas</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cerrar plantillas"
              onPress={onClose}
            >
              <Text style={tmStyles.close}>✕</Text>
            </TouchableOpacity>
          </View>
          <Text style={tmStyles.hint}>Toca una plantilla para pre-rellenar el formulario.</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            {templates.map((t) => (
              <View key={t.id}>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[tmStyles.card, { borderLeftColor: t.color || palette.accent }]}
                  onPress={() => {
                    if (confirmDelete === t.id) setConfirmDelete(null);
                    else onSelect(t);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={tmStyles.cardLeft}>
                    <View style={[tmStyles.dot, { backgroundColor: t.color || palette.accent }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={tmStyles.cardName}>{t.name}</Text>
                      <Text style={tmStyles.cardDetail}>
                        Obj. {t.objective} · {t.parts.length} partes
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Eliminar plantilla"
                    onPress={() => setConfirmDelete(confirmDelete === t.id ? null : t.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: size.body, color: palette.textTertiary, padding: 4 }}>
                      ✕
                    </Text>
                  </TouchableOpacity>
                </TouchableOpacity>

                {/* Confirmación inline (dark, sin Alert) */}
                {confirmDelete === t.id && (
                  <View style={tmStyles.confirmRow}>
                    <Text style={tmStyles.confirmText}>¿Eliminar “{t.name}”?</Text>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        style={tmStyles.confirmBtnCancel}
                        onPress={() => setConfirmDelete(null)}
                      >
                        <Text style={{ fontSize: size.small, color: palette.textSecondary }}>
                          Cancelar
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        accessibilityRole="button"
                        style={tmStyles.confirmBtnDelete}
                        onPress={() => {
                          onDelete(t.id);
                          setConfirmDelete(null);
                        }}
                      >
                        <Text
                          style={{ fontSize: size.small, fontWeight: '600', color: palette.white }}
                        >
                          Eliminar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ))}
            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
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
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border,
  },
  backBtn: { width: 70 },
  backText: { fontSize: size.body, color: palette.accent },
  headerCenter: { flex: 1, alignItems: 'center' },
  templateBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: palette.border,
  },
  templateBtnText: { fontSize: size.small, color: palette.textSecondary },
  saveBtn: { paddingVertical: 8, paddingHorizontal: 18, borderRadius: 10 },
  saveText: { fontSize: size.body, fontWeight: '600', color: palette.black },
  saveTextDisabled: { color: palette.textTertiary },
  scroll: { flex: 1, paddingHorizontal: 24 },
  screenTitle: {
    fontSize: 30,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.8,
    marginTop: 24,
    marginBottom: 4,
  },
  screenSub: {
    fontSize: size.small,
    color: palette.textSecondary,
    marginBottom: 28,
    textTransform: 'capitalize',
  },
  section: { marginBottom: 28 },
  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.textTertiary,
    marginBottom: 8,
  },
  sectionHint: { fontSize: size.caption, color: palette.textTertiary, marginBottom: 10 },
  mainInput: {
    fontSize: size.large,
    fontWeight: '500',
    color: palette.textPrimary,
    borderBottomWidth: 2,
    paddingVertical: 10,
    letterSpacing: -0.3,
  },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDotSelected: { borderWidth: 3, borderColor: palette.white },
  colorCheck: { fontSize: size.body, fontWeight: '700', color: palette.black },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
  },
  toggleLeft: { flex: 1, marginRight: 16 },
  toggleTitle: {
    fontSize: size.body,
    fontWeight: '500',
    color: palette.textPrimary,
    marginBottom: 3,
  },
  toggleDesc: { fontSize: size.caption, color: palette.textSecondary, lineHeight: 17 },
  objectiveRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  objectiveInput: {
    fontSize: 36,
    fontWeight: '600',
    letterSpacing: -1,
    minWidth: 70,
    borderBottomWidth: 1,
    borderBottomColor: palette.borderStrong,
    paddingVertical: 6,
  },
  objectiveScale: { fontSize: size.title, color: palette.textTertiary, fontWeight: '500' },
  objError: { fontSize: size.caption, color: palette.danger, marginTop: 8 },
  partsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  weightBadge: { borderWidth: 1, borderRadius: 8, paddingVertical: 3, paddingHorizontal: 10 },
  weightBadgeText: { fontSize: size.small, fontWeight: '600' },
  partsHint: { fontSize: size.caption, color: palette.textTertiary, marginBottom: 14 },
  partCard: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
  },
  partRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  partNameInput: { flex: 1, fontSize: size.body, color: palette.textPrimary, paddingVertical: 4 },
  partWeightRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  partWeightInput: {
    fontSize: size.large,
    fontWeight: '600',
    color: palette.textPrimary,
    minWidth: 44,
    textAlign: 'right',
  },
  partWeightSymbol: { fontSize: size.body, color: palette.textSecondary },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 0.5,
    borderTopColor: palette.border,
  },
  dateBtnIcon: { fontSize: size.small },
  dateBtnText: { flex: 1, fontSize: size.small, color: palette.textTertiary },
  dateClearText: { fontSize: size.caption, color: palette.textTertiary, padding: 2 },
  partGradeNote: {
    fontSize: size.caption,
    color: palette.success,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: palette.border,
  },
  removeBtn: { marginTop: 10, paddingTop: 10, borderTopWidth: 0.5, borderTopColor: palette.border },
  removeBtnText: { fontSize: size.small, color: palette.danger },
  addPartBtn: {
    borderWidth: 1,
    borderRadius: 12,
    borderStyle: 'dashed',
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  addPartText: { fontSize: size.body, fontWeight: '500' },
  convChip: {
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  convChipText: { fontSize: size.title, fontWeight: '600', color: palette.textSecondary },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  modeDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: palette.textTertiary,
    flexShrink: 0,
  },
  modeTitle: {
    fontSize: size.body,
    fontWeight: '500',
    color: palette.textSecondary,
    marginBottom: 2,
  },
  modeDesc: { fontSize: size.caption, color: palette.textTertiary },
  tagChip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  tagChipText: { fontSize: size.small, color: palette.textSecondary, fontWeight: '500' },

  // ── Banner de plantillas ──
  templatesBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.accentDim,
    borderWidth: 1,
    borderColor: palette.accent,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  templatesBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  templatesBannerIcon: { fontSize: size.large, color: palette.accent },
  templatesBannerTitle: {
    fontSize: size.body,
    fontWeight: '600',
    color: palette.accent,
    marginBottom: 2,
  },
  templatesBannerSub: { fontSize: size.caption, color: palette.textSecondary },
  templatesBannerArrow: { fontSize: 22, color: palette.accent, marginLeft: 8 },
}));

const tmStyles = themedStyles(() => ({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: palette.elevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: size.title, fontWeight: '600', color: palette.textPrimary },
  close: { fontSize: size.title, color: palette.textSecondary, padding: 4 },
  hint: { fontSize: size.small, color: palette.textTertiary, marginBottom: 20, lineHeight: 18 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderLeftWidth: 3,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  cardLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  cardName: { fontSize: size.body, fontWeight: '500', color: palette.textPrimary, marginBottom: 4 },
  cardDetail: { fontSize: size.tiny, color: palette.textTertiary, lineHeight: 16 },

  // ── Confirmación eliminar (inline, sin Alert) ──
  confirmRow: {
    backgroundColor: palette.elevated,
    borderWidth: 0.5,
    borderColor: palette.danger,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  confirmText: { fontSize: size.small, color: palette.textSecondary, flex: 1, marginRight: 12 },
  confirmBtnCancel: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: palette.surface,
  },
  confirmBtnDelete: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: palette.danger,
  },
}));
