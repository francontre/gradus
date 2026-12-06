// src/screens/AchievementsScreen.js

import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { ACHIEVEMENTS } from '../utils/achievements';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';

const { width } = Dimensions.get('window');
const CARD_SIZE = (width - 48 - 12) / 2;

const CATEGORIES = [
  { id: 'inicio', label: 'Primeros pasos' },
  { id: 'notas', label: 'Notas' },
  { id: 'progreso', label: 'Progreso' },
  { id: 'racha', label: 'Racha' },
];

export default function AchievementsScreen({ navigation }) {
  const { unlockedIds, streak } = useApp();

  const total = ACHIEVEMENTS.length;
  const unlocked = unlockedIds.length;
  const pct = total > 0 ? (unlocked / total) * 100 : 0;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Logros</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Resumen */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View>
              <Text style={styles.summarySmall}>DESBLOQUEADOS</Text>
              <Text style={styles.summaryCount}>
                {unlocked}
                <Text style={styles.summaryOf}> / {total}</Text>
              </Text>
            </View>
            <View style={styles.streakBox}>
              <Text style={styles.streakNum}>{streak}</Text>
              <Text style={styles.streakLbl}>días</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
          <Text style={styles.progressPct}>{pct.toFixed(0)}% completado</Text>
        </View>

        {/* Categorías en grid */}
        {CATEGORIES.map((cat) => {
          const catItems = ACHIEVEMENTS.filter((a) => a.category === cat.id);
          const catUnlocked = catItems.filter((a) => unlockedIds.includes(a.id)).length;

          return (
            <View key={cat.id} style={styles.categorySection}>
              <View style={styles.categoryHeader}>
                <Text style={styles.categoryTitle}>{cat.label.toUpperCase()}</Text>
                <Text style={styles.categoryCount}>
                  {catUnlocked}/{catItems.length}
                </Text>
              </View>

              <View style={styles.grid}>
                {catItems.map((achievement) => {
                  const isUnlocked = unlockedIds.includes(achievement.id);
                  return (
                    <View
                      key={achievement.id}
                      style={[
                        styles.card,
                        isUnlocked && styles.cardUnlocked,
                        !isUnlocked && styles.cardLocked,
                      ]}
                    >
                      <Ionicons
                        name={
                          isUnlocked
                            ? achievement.category === 'notas'
                              ? 'trophy-outline'
                              : 'book-outline'
                            : 'lock-closed-outline'
                        }
                        size={24}
                        color={isUnlocked ? palette.accent : palette.textTertiary}
                        style={{ marginBottom: 10, opacity: isUnlocked ? 1 : 0.4 }}
                      />
                      <Text
                        style={[styles.cardTitle, !isUnlocked && styles.cardTitleLocked]}
                        numberOfLines={1}
                      >
                        {isUnlocked ? achievement.title : '???'}
                      </Text>
                      <Text style={styles.cardDesc} numberOfLines={2}>
                        {isUnlocked ? achievement.description : 'Logro bloqueado'}
                      </Text>
                      {isUnlocked && <Text style={styles.completedBadge}>✓</Text>}
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}

        <View style={{ height: 40 }} />
      </ScrollView>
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
  scrollContent: { paddingHorizontal: 20, paddingTop: 20 },

  summaryCard: {
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 18,
    padding: 20,
    marginBottom: 28,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  summarySmall: {
    fontSize: size.tiny,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.textTertiary,
    marginBottom: 6,
  },
  summaryCount: {
    fontVariant: ['tabular-nums'],
    fontSize: 38,
    fontWeight: '700',
    color: palette.textPrimary,
    letterSpacing: -1.5,
  },
  summaryOf: { fontSize: size.large, fontWeight: '400', color: palette.textTertiary },
  streakBox: {
    backgroundColor: 'rgba(245,158,11,0.10)',
    borderWidth: 0.5,
    borderColor: 'rgba(245,158,11,0.30)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  streakNum: {
    fontVariant: ['tabular-nums'],
    fontSize: 24,
    fontWeight: '700',
    color: palette.warning,
  },
  streakLbl: { fontSize: size.tiny, color: palette.warning, opacity: 0.7 },
  progressTrack: {
    height: 5,
    backgroundColor: palette.elevated,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: { height: '100%', backgroundColor: palette.accent, borderRadius: 3 },
  progressPct: {
    fontVariant: ['tabular-nums'],
    fontSize: size.caption,
    color: palette.textTertiary,
  },

  categorySection: { marginBottom: 24 },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryTitle: {
    fontSize: size.tiny,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: palette.textTertiary,
  },
  categoryCount: {
    fontVariant: ['tabular-nums'],
    fontSize: size.caption,
    fontWeight: '500',
    color: palette.textTertiary,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    width: CARD_SIZE,
    backgroundColor: 'transparent', // Transparente V5
    borderWidth: 0, // Sin borde grueso
    borderBottomWidth: 1, // Solo borde inferior fino V5
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 0, // Sin redondear para estilo lista
    padding: 16,
    paddingBottom: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
  },
  cardUnlocked: {
    borderColor: palette.borderGlow,
  },
  cardLocked: { opacity: 0.3 },
  // cardIcon eliminado, usamos Ionicons ahora
  cardTitle: {
    fontSize: size.small,
    fontWeight: '600',
    color: palette.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  cardTitleLocked: { color: palette.textSecondary },
  cardDesc: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    textAlign: 'center',
    lineHeight: 15,
  },
  completedBadge: {
    // En lugar del punto blanco (unlockedDot)
    position: 'absolute',
    top: 10,
    right: 10,
    fontSize: size.caption,
    color: palette.success,
    fontWeight: '700',
  },
}));
