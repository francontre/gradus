// src/screens/CalendarScreen.js

import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, SafeAreaView,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { daysUntil, formatExamDate } from '../utils/notifications';
import palette from '../theme/colors';

const DAYS   = ['L','M','X','J','V','S','D'];
const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstWeekday(year, month) {
  // 0=Lun…6=Dom
  const d = new Date(year, month, 1).getDay();
  return d === 0 ? 6 : d - 1;
}

export default function CalendarScreen({ navigation }) {
  const { subjects } = useApp();

  const today    = new Date();
  const [year,  setYear]  = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(null);

  // Recolectar todos los exámenes del dataset
  const allExams = useMemo(() => {
    const list = [];
    subjects.filter(s => !s.archived).forEach(s => {
      s.parts.forEach(p => {
        if (!p.examDate) return;
        const [y, m, d] = p.examDate.split('-').map(Number);
        list.push({
          subjectId:    s.id,
          subjectName:  s.name,
          subjectColor: s.color || palette.accent,
          partName:     p.name,
          examDate:     p.examDate,
          day:          d,
          month:        m - 1,
          year:         y,
          days:         daysUntil(p.examDate),
        });
      });
    });
    return list.sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [subjects]);

  // Exámenes del mes visible indexados por día
  const examsByDay = useMemo(() => {
    const map = {};
    allExams.forEach(e => {
      if (e.year === year && e.month === month) {
        if (!map[e.day]) map[e.day] = [];
        map[e.day].push(e);
      }
    });
    return map;
  }, [allExams, year, month]);

  // Exámenes del día seleccionado o próximos todos
  const visibleExams = useMemo(() => {
    if (selectedDay !== null) {
      return (examsByDay[selectedDay] || []);
    }
    return allExams.filter(e => e.days !== null && e.days >= 0).slice(0, 15);
  }, [selectedDay, examsByDay, allExams]);

  const prevMonth = () => {
    setSelectedDay(null);
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };

  const nextMonth = () => {
    setSelectedDay(null);
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  const daysInMonth   = getDaysInMonth(year, month);
  const firstWeekday  = getFirstWeekday(year, month);
  const totalCells    = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  return (
    <SafeAreaView style={styles.container}>

      {/* Cabecera */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Calendario</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* Navegación de mes */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={prevMonth} style={styles.monthBtn}>
            <Text style={styles.monthArrow}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.monthTitle}>{MONTHS[month]} {year}</Text>
          <TouchableOpacity onPress={nextMonth} style={styles.monthBtn}>
            <Text style={styles.monthArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Grid */}
        <View style={styles.calendarCard}>

          {/* Cabecera días */}
          <View style={styles.weekRow}>
            {DAYS.map(d => (
              <Text key={d} style={styles.dayHeader}>{d}</Text>
            ))}
          </View>

          {/* Celdas */}
          <View style={styles.grid}>
            {Array.from({ length: totalCells }, (_, i) => {
              const dayNum    = i - firstWeekday + 1;
              const isValid   = dayNum >= 1 && dayNum <= daysInMonth;
              const isToday   = isValid && dayNum === today.getDate() && month === today.getMonth() && year === today.getFullYear();
              const isSelected = isValid && selectedDay === dayNum;
              const exams     = isValid ? (examsByDay[dayNum] || []) : [];

              return (
                <TouchableOpacity
                  key={i}
                  style={[
                    styles.cell,
                    isToday    && styles.cellToday,
                    isSelected && styles.cellSelected,
                  ]}
                  onPress={() => {
                    if (!isValid) return;
                    setSelectedDay(selectedDay === dayNum ? null : dayNum);
                  }}
                  activeOpacity={isValid ? 0.7 : 1}
                >
                  <Text style={[
                    styles.cellText,
                    !isValid   && styles.cellTextEmpty,
                    isToday    && styles.cellTextToday,
                    isSelected && styles.cellTextSelected,
                  ]}>
                    {isValid ? dayNum : ''}
                  </Text>
                  {/* Dots de exámenes */}
                  {exams.length > 0 && (
                    <View style={styles.dotsRow}>
                      {exams.slice(0, 3).map((e, di) => (
                        <View
                          key={di}
                          style={[styles.dot, { backgroundColor: e.subjectColor }]}
                        />
                      ))}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Lista de exámenes */}
        <Text style={styles.sectionLabel}>
          {selectedDay !== null
            ? `EXÁMENES — ${selectedDay} ${MONTHS[month].slice(0, 3).toUpperCase()}`
            : 'PRÓXIMOS EXÁMENES'}
        </Text>

        {visibleExams.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {selectedDay !== null
                ? 'No hay exámenes este día'
                : 'No hay exámenes programados'}
            </Text>
          </View>
        ) : (
          visibleExams.map((exam, i) => {
            const urgent = exam.days !== null && exam.days <= 3;
            return (
              <TouchableOpacity
                key={i}
                style={styles.examRow}
                onPress={() => navigation.navigate('SubjectDetail', { subjectId: exam.subjectId })}
                activeOpacity={0.7}
              >
                <View style={[styles.examColorBar, { backgroundColor: exam.subjectColor }]} />
                <View style={styles.examInfo}>
                  <Text style={styles.examPart}>{exam.partName}</Text>
                  <Text style={styles.examSubject}>{exam.subjectName}</Text>
                </View>
                <View style={styles.examRight}>
                  <Text style={[
                    styles.examDate,
                    { color: exam.days === 0 ? palette.danger : urgent ? palette.warning : palette.textSecondary },
                  ]}>
                    {exam.days === 0 ? 'Hoy' : exam.days === 1 ? 'Mañana' : formatExamDate(exam.examDate)}
                  </Text>
                  {exam.days !== null && exam.days > 1 && (
                    <Text style={[
                      styles.examDays,
                      { color: urgent ? palette.warning : palette.textTertiary },
                    ]}>
                      {exam.days}d
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}

        <View style={{ height: 48 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: palette.black },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 0.5, borderBottomColor: palette.border,
  },
  backBtn:      { width: 60 },
  backText:     { fontSize: 15, color: palette.accent },
  headerTitle:  { fontSize: 17, fontWeight: '600', color: palette.textPrimary, letterSpacing: -0.3 },
  scrollContent:{ paddingHorizontal: 20, paddingTop: 20 },
  monthNav: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 16,
  },
  monthBtn:     { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  monthArrow:   { fontSize: 28, color: palette.textSecondary, lineHeight: 32 },
  monthTitle:   { fontSize: 17, fontWeight: '600', color: palette.textPrimary, letterSpacing: -0.3 },
  calendarCard: {
    backgroundColor: palette.surface, borderWidth: 0.5,
    borderColor: palette.border, borderRadius: 20,
    padding: 16, marginBottom: 24,
  },
  weekRow: {
    flexDirection: 'row', marginBottom: 8,
  },
  dayHeader: {
    flex: 1, textAlign: 'center',
    fontSize: 11, fontWeight: '600',
    color: palette.textTertiary, letterSpacing: 0.5,
  },
  grid:         { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.28%', aspectRatio: 0.85,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 10, padding: 2,
  },
  cellToday:    { backgroundColor: palette.accentDim },
  cellSelected: { backgroundColor: palette.accent },
  cellText:     { fontSize: 14, fontWeight: '500', color: palette.textPrimary },
  cellTextEmpty:{ color: 'transparent' },
  cellTextToday:{ color: palette.accent, fontWeight: '700' },
  cellTextSelected: { color: palette.black, fontWeight: '700' },
  dotsRow: {
    flexDirection: 'row', gap: 2, marginTop: 2,
    justifyContent: 'center', height: 5,
  },
  dot:          { width: 4, height: 4, borderRadius: 2 },
  sectionLabel: {
    fontSize: 11, fontWeight: '600', letterSpacing: 1.4,
    color: palette.textTertiary, marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: palette.surface, borderWidth: 0.5,
    borderColor: palette.border, borderRadius: 14,
    padding: 28, alignItems: 'center',
  },
  emptyText:    { fontSize: 13, color: palette.textTertiary },
  examRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: palette.surface, borderWidth: 0.5,
    borderColor: palette.border, borderRadius: 14,
    marginBottom: 8, overflow: 'hidden',
  },
  examColorBar: { width: 3, alignSelf: 'stretch' },
  examInfo:     { flex: 1, paddingVertical: 14, paddingLeft: 14 },
  examPart:     { fontSize: 14, fontWeight: '500', color: palette.textPrimary, marginBottom: 2 },
  examSubject:  { fontSize: 12, color: palette.textTertiary },
  examRight:    { alignItems: 'flex-end', paddingRight: 14, gap: 2 },
  examDate:     { fontSize: 12, fontWeight: '500' },
  examDays:     { fontSize: 11 },
});