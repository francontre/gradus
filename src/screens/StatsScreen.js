// src/screens/StatsScreen.js

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { calcCurrentGrade } from '../utils/gradeCalc';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import BackButton from '../components/BackButton';

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 48;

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

function getBlockAverage(subjects, blockNum, weighted, passGrade) {
  const blockSubjects = subjects.filter((s) => s.block === blockNum && !s.archived && !s.optional);
  const withGrades = blockSubjects.filter((s) => calcCurrentGrade(s.parts, weighted) !== null);
  if (withGrades.length === 0) return null;
  const sum = withGrades.reduce((acc, s) => acc + calcCurrentGrade(s.parts, weighted), 0);
  return parseFloat((sum / withGrades.length).toFixed(2));
}

export default function StatsScreen({ navigation }) {
  const { profile, subjects, activeBlock, weighted, passGrade } = useApp();

  const blockType = profile?.blocks || 'trimestres';
  const blockLabel = BLOCK_LABELS[blockType] || BLOCK_LABELS.trimestres;
  const totalBlocks = TOTAL_BLOCKS[blockType] || 3;

  const [selectedBlock, setSelectedBlock] = useState(activeBlock);
  const [activeTab, setActiveTab] = useState('bloque');
  const isShared = ['primaria', 'eso', 'bachillerato'].includes(profile?.level?.toLowerCase());

  const blockAverages = Array.from({ length: totalBlocks }, (_, i) => ({
    block: i + 1,
    average: getBlockAverage(subjects, i + 1, weighted, passGrade),
  }));

  const blockSubjects = subjects.filter((s) => s.block === selectedBlock && !s.archived);

  const currentAvg = getBlockAverage(subjects, selectedBlock, weighted, passGrade);
  const previousAvg =
    selectedBlock > 1 ? getBlockAverage(subjects, selectedBlock - 1, weighted, passGrade) : null;
  const diff =
    currentAvg !== null && previousAvg !== null
      ? parseFloat((currentAvg - previousAvg).toFixed(2))
      : null;

  return (
    <SafeAreaView style={styles.container}>
      {/* Cabecera */}
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Estadísticas</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {['bloque', 'anual', 'evolucion', 'radar'].map((tab) => {
          if (tab === 'evolucion' && !isShared) return null;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab === 'bloque'
                  ? 'Bloque'
                  : tab === 'anual'
                    ? 'Anual'
                    : tab === 'evolucion'
                      ? 'Evolución'
                      : 'Radar'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ── TAB: POR BLOQUE ── */}
        {activeTab === 'bloque' && (
          <>
            <Text style={styles.sectionLabel}>EVOLUCIÓN POR {blockLabel.name.toUpperCase()}</Text>
            <View style={styles.card}>
              <BlockBarChart
                blockAverages={blockAverages}
                blockLabel={blockLabel}
                activeBlock={selectedBlock}
                passGrade={passGrade}
              />
            </View>

            {diff !== null && (
              <>
                <Text style={styles.sectionLabel}>COMPARATIVA</Text>
                <View style={styles.compareRow}>
                  <View style={styles.compareCard}>
                    <Text style={styles.compareLabel}>
                      {blockLabel.short}
                      {selectedBlock - 1}
                    </Text>
                    <Text style={styles.compareValue}>{previousAvg?.toFixed(2)}</Text>
                  </View>
                  <View style={styles.arrowBox}>
                    <Text
                      style={[
                        styles.diffArrow,
                        { color: diff >= 0 ? palette.success : palette.danger },
                      ]}
                    >
                      {diff >= 0 ? '↑' : '↓'}
                    </Text>
                    <Text
                      style={[
                        styles.diffValue,
                        { color: diff >= 0 ? palette.success : palette.danger },
                      ]}
                    >
                      {diff >= 0 ? '+' : ''}
                      {diff}
                    </Text>
                  </View>
                  <View style={styles.compareCard}>
                    <Text style={styles.compareLabel}>
                      {blockLabel.short}
                      {selectedBlock}
                    </Text>
                    <Text style={styles.compareValue}>{currentAvg?.toFixed(2)}</Text>
                  </View>
                </View>
              </>
            )}

            {totalBlocks > 1 && (
              <>
                <Text style={styles.sectionLabel}>VER BLOQUE</Text>
                <View style={styles.blockRow}>
                  {Array.from({ length: totalBlocks }, (_, i) => i + 1).map((num) => (
                    <TouchableOpacity
                      key={num}
                      onPress={() => setSelectedBlock(num)}
                      style={[styles.blockChip, selectedBlock === num && styles.blockChipActive]}
                    >
                      <Text
                        style={[
                          styles.blockChipText,
                          selectedBlock === num && styles.blockChipTextActive,
                        ]}
                      >
                        {blockLabel.short}
                        {num}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            <Text style={styles.sectionLabel}>
              ASIGNATURAS — {blockLabel.short}
              {selectedBlock}
            </Text>
            {blockSubjects.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  No hay asignaturas en {blockLabel.name} {selectedBlock}
                </Text>
              </View>
            ) : (
              <View style={styles.card}>
                <SubjectBarChart
                  subjects={blockSubjects}
                  weighted={weighted}
                  passGrade={passGrade}
                />
              </View>
            )}

            {blockSubjects.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>DETALLE</Text>
                {blockSubjects.map((subject) => (
                  <SubjectDetailRow
                    key={subject.id}
                    subject={subject}
                    weighted={weighted}
                    passGrade={passGrade}
                  />
                ))}
              </>
            )}
          </>
        )}

        {/* ── TAB: ANUAL ── */}
        {activeTab === 'anual' && (
          <AnnualView
            subjects={subjects}
            blockAverages={blockAverages}
            blockLabel={blockLabel}
            totalBlocks={totalBlocks}
            weighted={weighted}
            passGrade={passGrade}
          />
        )}
        {/* ── TAB: EVOLUCIÓN ── */}
        {activeTab === 'evolucion' && (
          <EvolucionView
            subjects={subjects}
            blockAverages={blockAverages}
            blockLabel={blockLabel}
            totalBlocks={totalBlocks}
            weighted={weighted}
            passGrade={passGrade}
          />
        )}
        {/* ── TAB: RADAR ── */}
        {activeTab === 'radar' && (
          <RadarView
            subjects={blockSubjects}
            selectedBlock={selectedBlock}
            blockLabel={blockLabel}
            totalBlocks={totalBlocks}
            setSelectedBlock={setSelectedBlock}
            weighted={weighted}
            passGrade={passGrade}
          />
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── VISTA ANUAL ──────────────────────────────────────────────────────────────

function AnnualView({ subjects, blockAverages, blockLabel, totalBlocks, weighted, passGrade }) {
  // Deduplicar por groupId: si una asignatura es compartida entre bloques,
  // contarla solo una vez (usando el bloque con nota más reciente o el primero)
  const deduplicate = (list) => {
    const seen = new Set();
    return list.filter((s) => {
      const key = s.groupId || s.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const uniqueSubjects = deduplicate(subjects.filter((s) => !s.archived));

  const totalSubjects = uniqueSubjects.length;
  const gradedSubjects = uniqueSubjects.filter((s) => {
    const g = calcCurrentGrade(s.parts, weighted);
    return g !== null;
  }).length;
  const passedSubjects = uniqueSubjects.filter((s) => {
    // Para asignaturas compartidas, revisar todas sus instancias
    if (s.groupId) {
      const allInstances = subjects.filter((x) => x.groupId === s.groupId);
      if (allInstances.some((x) => x.status === 'passed')) return true;
      const grades = allInstances
        .map((x) => calcCurrentGrade(x.parts, weighted))
        .filter((g) => g !== null);
      return grades.length > 0 && Math.max(...grades) >= passGrade;
    }
    if (s.status === 'passed') return true;
    const g = calcCurrentGrade(s.parts, weighted);
    return g !== null && g >= passGrade;
  }).length;

  const overallAvg = (() => {
    const valid = uniqueSubjects.filter(
      (s) => !s.optional && calcCurrentGrade(s.parts, weighted) !== null,
    );
    if (valid.length === 0) return null;
    const sum = valid.reduce((acc, s) => acc + calcCurrentGrade(s.parts, weighted), 0);
    return parseFloat((sum / valid.length).toFixed(2));
  })();

  return (
    <>
      {/* Resumen global */}
      <Text style={styles.sectionLabel}>RESUMEN DEL CURSO</Text>
      <View style={styles.annualSummary}>
        <View style={styles.annualStat}>
          <Text style={styles.annualStatValue}>{totalSubjects}</Text>
          <Text style={styles.annualStatLabel} numberOfLines={1} adjustsFontSizeToFit={true}>
            Asignaturas
          </Text>
        </View>
        <View style={styles.annualStat}>
          <Text style={[styles.annualStatValue, { color: palette.success }]}>{passedSubjects}</Text>
          <Text style={styles.annualStatLabel}>Aprobadas</Text>
        </View>
        <View style={styles.annualStat}>
          <Text style={[styles.annualStatValue, { color: palette.danger }]}>
            {gradedSubjects - passedSubjects}
          </Text>
          <Text style={styles.annualStatLabel}>Suspensas</Text>
        </View>
        <View style={styles.annualStat}>
          <Text
            style={[
              styles.annualStatValue,
              {
                color:
                  overallAvg !== null
                    ? overallAvg >= passGrade
                      ? palette.success
                      : palette.danger
                    : palette.textTertiary,
              },
            ]}
          >
            {overallAvg !== null ? overallAvg.toFixed(2) : '—'}
          </Text>
          <Text style={styles.annualStatLabel}>Media global</Text>
        </View>
      </View>

      {/* Tarjetas por bloque */}
      <Text style={styles.sectionLabel}>POR {blockLabel.name.toUpperCase()}</Text>
      {blockAverages.map(({ block, average }) => {
        const blockSubs = subjects.filter((s) => s.block === block && !s.archived);
        const blockPassed = blockSubs.filter((s) => {
          if (s.status === 'passed') return true;
          const g = calcCurrentGrade(s.parts, weighted);
          return g !== null && g >= passGrade;
        }).length;
        const blockGraded = blockSubs.filter(
          (s) => calcCurrentGrade(s.parts, weighted) !== null,
        ).length;
        const isGood = average !== null && average >= passGrade;

        return (
          <View
            key={block}
            style={[
              styles.annualBlockCard,
              average !== null && {
                borderLeftColor: isGood ? palette.success : palette.danger,
                borderLeftWidth: 3,
              },
            ]}
          >
            <View style={styles.annualBlockTop}>
              <Text style={styles.annualBlockName}>
                {blockLabel.name} {block}
              </Text>
              <Text
                style={[
                  styles.annualBlockAvg,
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
            </View>
            <Text style={styles.annualBlockSub}>
              {blockSubs.length} asignaturas · {blockPassed}/{blockGraded} aprobadas
            </Text>
            {average !== null && (
              <View style={styles.annualBlockBar}>
                <View
                  style={[
                    styles.annualBlockBarFill,
                    {
                      width: `${Math.min((average / 10) * 100, 100)}%`,
                      backgroundColor: isGood ? palette.success : palette.danger,
                    },
                  ]}
                />
              </View>
            )}
          </View>
        );
      })}
    </>
  );
}

// ─── VISTA RADAR ──────────────────────────────────────────────────────────────

function RadarView({
  subjects,
  selectedBlock,
  blockLabel,
  totalBlocks,
  setSelectedBlock,
  weighted,
  passGrade,
}) {
  if (subjects.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyText}>
          No hay asignaturas con notas en {blockLabel.name} {selectedBlock}
        </Text>
      </View>
    );
  }

  const subjectsWithGrades = subjects.filter((s) => calcCurrentGrade(s.parts, weighted) !== null);

  if (subjectsWithGrades.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyText}>Introduce notas para ver el radar</Text>
      </View>
    );
  }

  const chartSize = Math.min(CHART_WIDTH, 300);
  const cx = chartSize / 2;
  const cy = chartSize / 2;
  const maxR = chartSize * 0.38;
  const n = subjectsWithGrades.length;
  const maxGrade = 10;

  const points = subjectsWithGrades.map((s, i) => {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    const grade = calcCurrentGrade(s.parts, weighted) || 0;
    const r = (grade / maxGrade) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      lx: cx + (maxR + 24) * Math.cos(angle),
      ly: cy + (maxR + 24) * Math.sin(angle),
      grade,
      name: s.name,
      color: s.color || palette.accent,
    };
  });

  const gridLevels = [2, 4, 6, 8, 10];
  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  // Grid lines
  const gridPolygons = gridLevels.map((level) => {
    const pts = subjectsWithGrades.map((_, i) => {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      const r = (level / maxGrade) * maxR;
      return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
    });
    return pts.join(' ');
  });

  return (
    <>
      {totalBlocks > 1 && (
        <>
          <Text style={styles.sectionLabel}>SELECCIONAR BLOQUE</Text>
          <View style={[styles.blockRow, { marginBottom: 16 }]}>
            {Array.from({ length: totalBlocks }, (_, i) => i + 1).map((num) => (
              <TouchableOpacity
                key={num}
                onPress={() => setSelectedBlock(num)}
                style={[styles.blockChip, selectedBlock === num && styles.blockChipActive]}
              >
                <Text
                  style={[
                    styles.blockChipText,
                    selectedBlock === num && styles.blockChipTextActive,
                  ]}
                >
                  {blockLabel.short}
                  {num}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={styles.sectionLabel}>
        RADAR — {blockLabel.name.toUpperCase()} {selectedBlock}
      </Text>

      {/* SVG Radar manual con Views */}
      <View style={[styles.card, { alignItems: 'center', paddingVertical: 20 }]}>
        <View style={{ width: chartSize, height: chartSize }}>
          {/* Grid circles simulados con Views */}
          {gridLevels.map((level, gi) => {
            const r = (level / maxGrade) * maxR;
            return (
              <View
                key={gi}
                style={{
                  position: 'absolute',
                  left: cx - r,
                  top: cy - r,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: r,
                  borderWidth: 1,
                  borderColor: palette.border,
                }}
              />
            );
          })}

          {/* Líneas desde el centro a cada vértice */}
          {subjectsWithGrades.map((_, i) => {
            const angle = (2 * Math.PI * i) / n - Math.PI / 2;
            const ex = cx + maxR * Math.cos(angle);
            const ey = cy + maxR * Math.sin(angle);
            const length = Math.sqrt((ex - cx) ** 2 + (ey - cy) ** 2);
            const rot = Math.atan2(ey - cy, ex - cx) * (180 / Math.PI);
            return (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  left: cx,
                  top: cy - 0.5,
                  width: length,
                  height: 1,
                  backgroundColor: palette.border,
                  transformOrigin: 'left center',
                  transform: [{ rotate: `${rot}deg` }],
                }}
              />
            );
          })}

          {/* Polígono de datos (simulado con puntos conectados) */}
          {points.map((p, i) => {
            const next = points[(i + 1) % points.length];
            const dx = next.x - p.x;
            const dy = next.y - p.y;
            const length = Math.sqrt(dx * dx + dy * dy);
            const rot = Math.atan2(dy, dx) * (180 / Math.PI);
            return (
              <View
                key={`line-${i}`}
                style={{
                  position: 'absolute',
                  left: p.x,
                  top: p.y - 1.5,
                  width: length,
                  height: 3,
                  backgroundColor: palette.accent,
                  opacity: 0.7,
                  transformOrigin: 'left center',
                  transform: [{ rotate: `${rot}deg` }],
                }}
              />
            );
          })}

          {/* Puntos de datos */}
          {points.map((p, i) => (
            <View
              key={`dot-${i}`}
              style={{
                position: 'absolute',
                left: p.x - 5,
                top: p.y - 5,
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: p.color,
              }}
            />
          ))}
        </View>

        {/* Leyenda */}
        <View style={styles.radarLegend}>
          {subjectsWithGrades.map((s, i) => (
            <View key={s.id} style={styles.radarLegendRow}>
              <View
                style={[styles.radarLegendDot, { backgroundColor: s.color || palette.accent }]}
              />
              <Text style={styles.radarLegendName} numberOfLines={1}>
                {s.name}
              </Text>
              <Text
                style={[
                  styles.radarLegendGrade,
                  { color: points[i].grade >= passGrade ? palette.success : palette.danger },
                ]}
              >
                {points[i].grade.toFixed(1)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

// ─── GRÁFICA DE BARRAS VERTICALES ────────────────────────────────────────────

function BlockBarChart({ blockAverages, blockLabel, activeBlock, passGrade }) {
  const barWidth = (CHART_WIDTH - 32) / blockAverages.length - 12;

  return (
    <View style={chartStyles.container}>
      {[10, 7.5, 5, 2.5].map((ref) => (
        <View key={ref} style={[chartStyles.refLine, { bottom: (ref / 10) * 160 }]}>
          <Text style={chartStyles.refLabel}>{ref}</Text>
        </View>
      ))}
      <View style={chartStyles.barsRow}>
        {blockAverages.map(({ block, average }) => {
          const height = average !== null ? (average / 10) * 160 : 0;
          const isGood = average !== null && average >= passGrade;
          const color =
            average === null ? palette.elevated : isGood ? palette.success : palette.danger;
          const isActive = block === activeBlock;

          return (
            <View key={block} style={chartStyles.barCol}>
              <View style={chartStyles.barWrapper}>
                {average !== null && (
                  <Text style={[chartStyles.barValue, { color }]}>{average.toFixed(1)}</Text>
                )}
                <View
                  style={[
                    chartStyles.bar,
                    {
                      height: Math.max(height, 4),
                      width: barWidth,
                      backgroundColor: color,
                      opacity: isActive ? 1 : 0.45,
                      borderRadius: 6,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  chartStyles.barLabel,
                  isActive && { color: palette.textPrimary, fontWeight: '600' },
                ]}
              >
                {blockLabel.short}
                {block}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ─── GRÁFICA DE BARRAS HORIZONTALES ──────────────────────────────────────────

function SubjectBarChart({ subjects, weighted, passGrade }) {
  return (
    <View style={{ paddingVertical: 8 }}>
      {subjects.map((subject) => {
        const grade = calcCurrentGrade(subject.parts, weighted);
        const pct = grade !== null ? (grade / 10) * 100 : 0;
        const color = subject.color || palette.accent;
        return (
          <View key={subject.id} style={hBarStyles.row}>
            <Text style={hBarStyles.name} numberOfLines={1}>
              {subject.name}
            </Text>
            <View style={hBarStyles.track}>
              <View style={[hBarStyles.fill, { width: `${pct}%`, backgroundColor: color }]} />
            </View>
            <Text
              style={[
                hBarStyles.value,
                {
                  color:
                    grade !== null
                      ? subject.status === 'passed' || grade >= passGrade
                        ? palette.success
                        : palette.danger
                      : palette.textTertiary,
                },
              ]}
            >
              {grade !== null ? grade.toFixed(1) : '—'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// ─── FILA DE DETALLE ─────────────────────────────────────────────────────────

function SubjectDetailRow({ subject, weighted, passGrade }) {
  const grade = calcCurrentGrade(subject.parts, weighted);
  const subjectColor = subject.color || palette.accent;
  const completedParts = subject.parts.filter((p) => p.grade !== null).length;

  return (
    <View style={[detailStyles.row, { borderLeftColor: subjectColor }]}>
      <View style={detailStyles.left}>
        <Text style={detailStyles.name}>{subject.name}</Text>
        <Text style={detailStyles.parts}>
          {completedParts}/{subject.parts.length} partes · obj. {subject.objective}
        </Text>
      </View>
      <View style={detailStyles.right}>
        <Text
          style={[
            detailStyles.grade,
            {
              color:
                grade !== null && (subject.status === 'passed' || grade >= passGrade)
                  ? palette.success
                  : palette.danger,
            },
          ]}
        >
          {grade !== null ? grade.toFixed(2) : '—'}
        </Text>
        {grade !== null && (
          <Text
            style={[
              detailStyles.status,
              { color: grade >= subject.objective ? palette.success : palette.textTertiary },
            ]}
          >
            {grade >= subject.objective ? '✓ Obj.' : `Obj: ${subject.objective}`}
          </Text>
        )}
      </View>
    </View>
  );
}
// ─── VISTA EVOLUCIÓN ──────────────────────────────────────────────────────────

function EvolucionView({ subjects, blockAverages, blockLabel, totalBlocks, weighted, passGrade }) {
  // Agrupar asignaturas por groupId (compartidas entre bloques)
  const groupMap = {};
  subjects
    .filter((s) => !s.archived && s.groupId)
    .forEach((s) => {
      if (!groupMap[s.groupId]) groupMap[s.groupId] = { name: s.name, color: s.color, blocks: {} };
      const grade = calcCurrentGrade(s.parts, weighted);
      if (grade !== null) groupMap[s.groupId].blocks[s.block] = grade;
    });

  const groups = Object.values(groupMap).filter((g) => Object.keys(g.blocks).length >= 2);

  // Bloques con al menos una nota
  const activeBlocks = blockAverages.filter((b) => b.average !== null).map((b) => b.block);

  if (activeBlocks.length < 2) {
    return (
      <View style={evoStyles.empty}>
        <Text style={evoStyles.emptyTitle}>Sin datos suficientes</Text>
        <Text style={evoStyles.emptyDesc}>
          Necesitas notas en al menos 2 {blockLabel.name.toLowerCase()}s para ver la evolución.
        </Text>
      </View>
    );
  }

  // ── Gráfica de líneas ────────────────────────────────────────────────────
  const chartH = 140;
  const chartW = CHART_WIDTH - 48;
  const colW = chartH > 0 ? chartW / Math.max(totalBlocks - 1, 1) : chartW;
  const maxG = 10;

  const getX = (block) => (block - 1) * colW;
  const getY = (grade) => chartH - (grade / maxG) * chartH;

  const refLines = [2.5, 5, 7.5, 10];

  return (
    <>
      <Text style={styles.sectionLabel}>EVOLUCIÓN POR ASIGNATURA</Text>

      {groups.length === 0 ? (
        <View style={[styles.emptyCard, { marginBottom: 20 }]}>
          <Text style={styles.emptyText}>
            Las asignaturas necesitan notas en varios {blockLabel.name.toLowerCase()}s
          </Text>
        </View>
      ) : (
        <View style={[styles.card, { paddingBottom: 20 }]}>
          {/* Gráfica */}
          <View style={{ height: chartH + 32, position: 'relative', marginBottom: 8 }}>
            {/* Líneas de referencia */}
            {refLines.map((ref) => (
              <View
                key={ref}
                style={{
                  position: 'absolute',
                  left: 24,
                  right: 0,
                  top: getY(ref),
                  height: 1,
                  backgroundColor: palette.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Text
                  style={{
                    position: 'absolute',
                    left: -22,
                    fontSize: size.tiny,
                    color: palette.textTertiary,
                  }}
                >
                  {ref}
                </Text>
              </View>
            ))}

            {/* Etiquetas de bloque */}
            {Array.from({ length: totalBlocks }, (_, i) => i + 1).map((b) => (
              <Text
                key={b}
                style={{
                  position: 'absolute',
                  left: 24 + getX(b) - 10,
                  top: chartH + 10,
                  fontSize: size.tiny,
                  color: palette.textTertiary,
                  width: 20,
                  textAlign: 'center',
                }}
              >
                {blockLabel.short}
                {b}
              </Text>
            ))}

            {/* Líneas por asignatura */}
            {groups.map((g, gi) => {
              const blocksWithData = Array.from({ length: totalBlocks }, (_, i) => i + 1).filter(
                (b) => g.blocks[b] !== undefined,
              );

              return blocksWithData.map((b, i) => {
                if (i === blocksWithData.length - 1) return null;
                const nextB = blocksWithData[i + 1];
                const x1 = 24 + getX(b);
                const y1 = getY(g.blocks[b]);
                const x2 = 24 + getX(nextB);
                const y2 = getY(g.blocks[nextB]);
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx) * (180 / Math.PI);

                return (
                  <View
                    key={`${gi}-${b}`}
                    style={{
                      position: 'absolute',
                      left: x1,
                      top: y1 - 1,
                      width: len,
                      height: 2,
                      backgroundColor: g.color || palette.accent,
                      opacity: 0.8,
                      transformOrigin: 'left center',
                      transform: [{ rotate: `${angle}deg` }],
                    }}
                  />
                );
              });
            })}

            {/* Puntos */}
            {groups.map((g, gi) =>
              Array.from({ length: totalBlocks }, (_, i) => i + 1)
                .filter((b) => g.blocks[b] !== undefined)
                .map((b) => (
                  <View
                    key={`dot-${gi}-${b}`}
                    style={{
                      position: 'absolute',
                      left: 24 + getX(b) - 5,
                      top: getY(g.blocks[b]) - 5,
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: g.color || palette.accent,
                      borderWidth: 2,
                      borderColor: palette.surface,
                    }}
                  />
                )),
            )}
          </View>

          {/* Leyenda */}
          <View style={evoStyles.legend}>
            {groups.map((g, i) => (
              <View key={i} style={evoStyles.legendRow}>
                <View
                  style={[evoStyles.legendDot, { backgroundColor: g.color || palette.accent }]}
                />
                <Text style={evoStyles.legendName} numberOfLines={1}>
                  {g.name}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Tendencias por bloque */}
      <Text style={styles.sectionLabel}>TENDENCIA ENTRE BLOQUES</Text>
      {blockAverages.slice(1).map(({ block, average }) => {
        const prev = blockAverages[block - 2]?.average;
        if (average === null || prev === null) return null;
        const diff = parseFloat((average - prev).toFixed(2));
        const isUp = diff >= 0;
        const pct = prev > 0 ? Math.abs((diff / prev) * 100).toFixed(1) : '—';

        return (
          <View key={block} style={evoStyles.trendRow}>
            <View style={evoStyles.trendLeft}>
              <Text style={evoStyles.trendLabel}>
                {blockLabel.short}
                {block - 1} → {blockLabel.short}
                {block}
              </Text>
              <Text style={evoStyles.trendDesc}>
                {prev.toFixed(2)} → {average.toFixed(2)}
              </Text>
            </View>
            <View style={evoStyles.trendRight}>
              <Text
                style={[evoStyles.trendArrow, { color: isUp ? palette.success : palette.danger }]}
              >
                {isUp ? '↑' : '↓'}
              </Text>
              <Text
                style={[evoStyles.trendDiff, { color: isUp ? palette.success : palette.danger }]}
              >
                {isUp ? '+' : ''}
                {diff}
              </Text>
              <Text style={evoStyles.trendPct}>{pct !== '—' ? `${pct}%` : ''}</Text>
            </View>
          </View>
        );
      })}

      {/* Ranking de asignaturas con más mejora */}
      {groups.length > 0 &&
        (() => {
          const ranked = groups
            .map((g) => {
              const bs = Object.keys(g.blocks).map(Number).sort();
              const first = g.blocks[bs[0]];
              const last = g.blocks[bs[bs.length - 1]];
              return { name: g.name, color: g.color, diff: parseFloat((last - first).toFixed(2)) };
            })
            .sort((a, b) => b.diff - a.diff);

          return (
            <>
              <Text style={[styles.sectionLabel, { marginTop: 8 }]}>MAYOR PROGRESO</Text>
              {ranked.slice(0, 5).map((r, i) => (
                <View key={i} style={evoStyles.rankRow}>
                  <Text style={evoStyles.rankNum}>{i + 1}</Text>
                  <View
                    style={[evoStyles.rankBar, { backgroundColor: r.color || palette.accent }]}
                  />
                  <Text style={evoStyles.rankName} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text
                    style={[
                      evoStyles.rankDiff,
                      { color: r.diff >= 0 ? palette.success : palette.danger },
                    ]}
                  >
                    {r.diff >= 0 ? '+' : ''}
                    {r.diff}
                  </Text>
                </View>
              ))}
            </>
          );
        })()}
    </>
  );
}

const evoStyles = themedStyles(() => ({
  empty: {
    paddingVertical: 48,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: size.small,
    color: palette.textTertiary,
    textAlign: 'center',
    lineHeight: 20,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: palette.border,
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendName: { fontSize: size.caption, color: palette.textSecondary, maxWidth: 100 },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  trendLeft: { flex: 1 },
  trendLabel: {
    fontSize: size.body,
    fontWeight: '500',
    color: palette.textPrimary,
    marginBottom: 3,
  },
  trendDesc: { fontSize: size.caption, color: palette.textTertiary },
  trendRight: { alignItems: 'flex-end', gap: 2 },
  trendArrow: { fontSize: size.large, fontWeight: '700' },
  trendDiff: { fontSize: size.body, fontWeight: '600' },
  trendPct: { fontVariant: ['tabular-nums'], fontSize: size.tiny, color: palette.textTertiary },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  rankNum: {
    fontVariant: ['tabular-nums'],
    fontSize: size.small,
    fontWeight: '700',
    color: palette.textTertiary,
    width: 16,
    textAlign: 'center',
  },
  rankBar: { width: 3, height: 20, borderRadius: 2 },
  rankName: { flex: 1, fontSize: size.body, fontWeight: '500', color: palette.textPrimary },
  rankDiff: { fontSize: size.title, fontWeight: '700', letterSpacing: -0.5 },
}));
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
  tabText: { fontSize: size.small, color: palette.textSecondary },
  tabTextActive: { color: palette.textPrimary, fontWeight: '500' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20 },
  sectionLabel: {
    fontSize: size.tiny,
    fontWeight: '500',
    letterSpacing: 1.2,
    color: palette.textTertiary,
    marginBottom: 10,
    marginTop: 4,
  },
  card: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  compareCard: {
    flex: 1,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  compareLabel: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    marginBottom: 6,
    fontWeight: '500',
    letterSpacing: 1,
  },
  compareValue: {
    fontVariant: ['tabular-nums'],
    fontSize: size.xlarge,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.8,
  },
  arrowBox: { alignItems: 'center', gap: 4 },
  diffArrow: { fontSize: size.xlarge, fontWeight: '700' },
  diffValue: { fontVariant: ['tabular-nums'], fontSize: size.small, fontWeight: '600' },
  blockRow: { flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  blockChip: {
    paddingVertical: 7,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  blockChipActive: { backgroundColor: palette.accent, borderColor: palette.accent },
  blockChipText: { fontSize: size.small, fontWeight: '500', color: palette.textSecondary },
  blockChipTextActive: { color: palette.black },
  emptyCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: { fontSize: size.body, color: palette.textTertiary, textAlign: 'center' },
  annualSummary: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  annualStat: {
    flex: 1,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  annualStatValue: {
    fontVariant: ['tabular-nums'],
    fontSize: 22,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.5,
  },
  annualStatLabel: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    marginTop: 3,
    textAlign: 'center',
  },
  annualBlockCard: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },
  annualBlockTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  annualBlockName: { fontSize: size.body, fontWeight: '500', color: palette.textPrimary },
  annualBlockAvg: {
    fontVariant: ['tabular-nums'],
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  annualBlockSub: { fontSize: size.caption, color: palette.textTertiary, marginBottom: 10 },
  annualBlockBar: {
    height: 4,
    backgroundColor: palette.elevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  annualBlockBarFill: { height: '100%', borderRadius: 2 },
  radarLegend: { width: '100%', marginTop: 16, gap: 6 },
  radarLegendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  radarLegendDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  radarLegendName: { flex: 1, fontSize: size.small, color: palette.textSecondary },
  radarLegendGrade: {
    fontVariant: ['tabular-nums'],
    fontSize: size.small,
    fontWeight: '600',
    minWidth: 36,
    textAlign: 'right',
  },
}));

const chartStyles = themedStyles(() => ({
  container: { height: 200, position: 'relative', justifyContent: 'flex-end' },
  refLine: {
    position: 'absolute',
    left: 28,
    right: 0,
    height: 1,
    backgroundColor: palette.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  refLabel: {
    fontSize: size.tiny,
    color: palette.textTertiary,
    position: 'absolute',
    left: 0,
    top: -8,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 160,
    paddingLeft: 28,
  },
  barCol: { alignItems: 'center', gap: 6 },
  barWrapper: { alignItems: 'flex-end', justifyContent: 'flex-end', height: 160 },
  bar: {},
  barValue: { fontSize: size.tiny, fontWeight: '600', marginBottom: 4 },
  barLabel: { fontSize: size.caption, color: palette.textTertiary, marginTop: 8 },
}));

const hBarStyles = themedStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  name: { fontSize: size.small, color: palette.textSecondary, width: 90 },
  track: {
    flex: 1,
    height: 8,
    backgroundColor: palette.elevated,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 4 },
  value: {
    fontVariant: ['tabular-nums'],
    fontSize: size.small,
    fontWeight: '600',
    width: 36,
    textAlign: 'right',
  },
}));

const detailStyles = themedStyles(() => ({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderLeftWidth: 3,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  left: { flex: 1 },
  name: { fontSize: size.body, fontWeight: '500', color: palette.textPrimary, marginBottom: 3 },
  parts: { fontSize: size.caption, color: palette.textTertiary },
  right: { alignItems: 'flex-end', gap: 3 },
  grade: { fontSize: 22, fontWeight: '600', letterSpacing: -0.5 },
  status: { fontSize: size.tiny, fontWeight: '500' },
}));
