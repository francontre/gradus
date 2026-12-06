// src/components/ShareCard.js

import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { calcCurrentGrade } from '../utils/gradeCalc';

// ─── Colores fijos (la card siempre es Dark OLED, independiente del tema) ────
const C = {
  black: '#0C0C0F',
  surface: '#141417',
  elevated: '#1C1C21',
  border: 'rgba(255,255,255,0.08)',
  textPrimary: '#EFEFE9',
  textSecondary: '#9E9EA2',
  textTertiary: '#84848F',
  accent: '#C8C6F0',
  success: '#4ADE80',
  danger: '#F87171',
  warning: '#F59E0B',
};

// ─── Card visual (lo que se captura) ─────────────────────────────────────────

function GradusShareCard({ profile, subjects, passGrade, weighted, privateMode, cardRef }) {
  const active = subjects.filter((s) => !s.archived && !s.optional);

  // Media global
  const graded = active.filter((s) => calcCurrentGrade(s.parts, weighted) !== null);
  const avg =
    graded.length > 0
      ? parseFloat(
          (
            graded.reduce((acc, s) => acc + calcCurrentGrade(s.parts, weighted), 0) / graded.length
          ).toFixed(2),
        )
      : null;

  const passed = graded.filter((s) => calcCurrentGrade(s.parts, weighted) >= passGrade).length;
  const avgColor = avg !== null ? (avg >= passGrade ? C.success : C.danger) : C.textTertiary;

  // Top 5 asignaturas con nota
  const ranked = [...graded]
    .map((s) => ({ ...s, grade: calcCurrentGrade(s.parts, weighted) }))
    .sort((a, b) => b.grade - a.grade)
    .slice(0, 5);

  const dateStr = new Date().toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <View ref={cardRef} collapsable={false} style={card.root}>
      {/* Cabecera */}
      <View style={card.header}>
        <View style={card.brandRow}>
          <Text style={card.brandText}>GRADUS</Text>
          <View style={card.brandDot} />
        </View>
        <Text style={card.dateText}>{dateStr}</Text>
      </View>

      {/* Nombre */}
      {!privateMode && (
        <Text style={card.name} numberOfLines={1}>
          {profile?.name || 'Estudiante'}
        </Text>
      )}
      <Text style={card.level}>
        {profile?.level ? profile.level.charAt(0).toUpperCase() + profile.level.slice(1) : ''}
        {profile?.blocks ? `  ·  ${profile.blocks}` : ''}
      </Text>

      {/* Separador */}
      <View style={card.sep} />

      {/* Nota grande */}
      <View style={card.avgRow}>
        <View style={{ flex: 1 }}>
          <Text style={card.avgLabel}>MEDIA GLOBAL</Text>
          <Text style={[card.avgValue, { color: avgColor }]}>
            {avg !== null ? avg.toFixed(2) : '—'}
          </Text>
        </View>
        <View style={card.statsCol}>
          <View style={card.statBox}>
            <Text style={[card.statNum, { color: C.success }]}>{passed}</Text>
            <Text style={card.statLbl}>Aprobadas</Text>
          </View>
          <View style={card.statBox}>
            <Text style={card.statNum}>{active.length}</Text>
            <Text style={card.statLbl}>Total</Text>
          </View>
        </View>
      </View>

      {/* Separador */}
      <View style={card.sep} />

      {/* Lista asignaturas */}
      {ranked.length > 0 && (
        <View style={card.subjectList}>
          {ranked.map((s, i) => {
            const pct = Math.min((s.grade / 10) * 100, 100);
            const color = s.grade >= passGrade ? C.success : C.danger;
            return (
              <View key={s.id} style={card.subjectRow}>
                <Text style={card.subjectRank}>{i + 1}</Text>
                <View style={[card.subjectBar, { backgroundColor: s.color || C.accent }]} />
                <Text style={card.subjectName} numberOfLines={1}>
                  {s.name}
                </Text>
                <View style={card.subjectTrack}>
                  <View
                    style={[
                      card.subjectFill,
                      { width: `${pct}%`, backgroundColor: s.color || C.accent },
                    ]}
                  />
                </View>
                <Text style={[card.subjectGrade, { color }]}>{s.grade.toFixed(1)}</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Pie */}
      <View style={card.footer}>
        <Text style={card.footerText}>gradus app</Text>
        <View style={[card.footerDot, { backgroundColor: C.accent }]} />
        <Text style={card.footerText}>hecho con Gradus</Text>
      </View>
    </View>
  );
}

const card = StyleSheet.create({
  root: {
    backgroundColor: C.black,
    borderRadius: 20,
    padding: 24,
    width: 320,
    borderWidth: 0.5,
    borderColor: C.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandText: { fontSize: 11, fontWeight: '700', letterSpacing: 2, color: C.accent },
  brandDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.accent },
  dateText: { fontSize: 10, color: C.textTertiary },
  name: {
    fontSize: 26,
    fontWeight: '700',
    color: C.textPrimary,
    letterSpacing: -0.8,
    marginBottom: 4,
  },
  level: { fontSize: 12, color: C.textSecondary, textTransform: 'capitalize', marginBottom: 16 },
  sep: { height: 0.5, backgroundColor: C.border, marginBottom: 16 },
  avgRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avgLabel: {
    fontSize: 9,
    letterSpacing: 1.5,
    color: C.textTertiary,
    marginBottom: 4,
    fontWeight: '600',
  },
  avgValue: { fontSize: 48, fontWeight: '700', letterSpacing: -2, lineHeight: 52 },
  statsCol: { gap: 8, alignItems: 'flex-end' },
  statBox: { alignItems: 'flex-end' },
  statNum: { fontSize: 20, fontWeight: '700', color: C.textPrimary, letterSpacing: -0.5 },
  statLbl: { fontSize: 9, color: C.textTertiary, letterSpacing: 0.3 },
  subjectList: { gap: 10 },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subjectRank: { fontSize: 10, color: C.textTertiary, width: 12, textAlign: 'center' },
  subjectBar: { width: 3, height: 16, borderRadius: 2 },
  subjectName: { fontSize: 12, color: C.textSecondary, width: 90 },
  subjectTrack: {
    flex: 1,
    height: 4,
    backgroundColor: C.elevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  subjectFill: { height: '100%', borderRadius: 2 },
  subjectGrade: { fontSize: 13, fontWeight: '700', width: 32, textAlign: 'right' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 0.5,
    borderTopColor: C.border,
  },
  footerDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: C.textTertiary },
  footerText: { fontSize: 10, color: C.textTertiary, letterSpacing: 0.3 },
});

// ─── Modal principal ──────────────────────────────────────────────────────────

export default function ShareCardModal({
  visible,
  onClose,
  profile,
  subjects,
  passGrade,
  weighted,
}) {
  const cardRef = useRef(null);
  const [priv, setPriv] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleShare = async () => {
    if (!cardRef.current) return;
    setLoading(true);
    try {
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        backgroundColor: '#0C0C0F',
      });
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) throw new Error('Compartir no disponible.');
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Compartir expediente Gradus',
        UTI: 'public.png',
      });
    } catch (e) {
      console.warn('[ShareCard]', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={modal.overlay}>
        <View style={[modal.sheet, { backgroundColor: C.elevated, borderColor: C.border }]}>
          {/* Cabecera modal */}
          <View style={modal.header}>
            <Text style={[modal.title, { color: C.textPrimary }]}>Compartir expediente</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={onClose}
            >
              <Text style={{ fontSize: 18, color: C.textSecondary, padding: 4 }}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Preview centrada */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={modal.previewScroll}
          >
            <GradusShareCard
              cardRef={cardRef}
              profile={profile}
              subjects={subjects}
              passGrade={passGrade}
              weighted={weighted}
              privateMode={priv}
            />
          </ScrollView>

          {/* Toggle privado */}
          <View style={[modal.toggleRow, { borderColor: C.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[modal.toggleTitle, { color: C.textPrimary }]}>Modo privado</Text>
              <Text style={[modal.toggleDesc, { color: C.textSecondary }]}>
                Oculta tu nombre en la card
              </Text>
            </View>
            <Switch
              value={priv}
              onValueChange={setPriv}
              trackColor={{ false: C.elevated, true: `${C.accent}60` }}
              thumbColor={priv ? C.accent : C.textTertiary}
            />
          </View>

          {/* Botón compartir */}
          <TouchableOpacity
            accessibilityRole="button"
            style={[modal.shareBtn, { backgroundColor: C.accent }]}
            onPress={handleShare}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={C.black} />
            ) : (
              <Text style={[modal.shareBtnText, { color: C.black }]}>Compartir imagen</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const modal = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 0.5,
    padding: 24,
    paddingBottom: 36,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 17, fontWeight: '600', letterSpacing: -0.3 },
  previewScroll: { paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0.5,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 20,
    marginBottom: 16,
  },
  toggleTitle: { fontSize: 15, fontWeight: '500', marginBottom: 2 },
  toggleDesc: { fontSize: 12 },
  shareBtn: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareBtnText: { fontSize: 16, fontWeight: '600' },
});
