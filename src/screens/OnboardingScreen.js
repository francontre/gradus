// src/screens/OnboardingScreen.js

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveData } from '../hooks/useStorage';
import { useApp } from '../context/AppContext';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import { animTiming } from '../utils/motion';

const STEPS = [
  {
    id: 'name',
    label: '01',
    title: 'Como te\nllamamos?',
    subtitle: 'Asi personalizamos tu experiencia.',
    type: 'input',
    placeholder: 'Tu nombre...',
    field: 'name',
  },
  {
    id: 'level',
    label: '02',
    title: 'Que estas\nestudiando?',
    subtitle: 'Selecciona tu nivel educativo actual.',
    type: 'options',
    field: 'level',
    options: [
      { value: 'primaria', label: 'Primaria', desc: '1 – 6 curso' },
      { value: 'eso', label: 'ESO', desc: '1 – 4 ESO' },
      { value: 'bachillerato', label: 'Bachillerato', desc: '1 – 2 Bachillerato' },
      { value: 'fp', label: 'FP', desc: 'Grado medio o superior' },
      { value: 'universidad', label: 'Universidad', desc: 'Grado o master' },
    ],
  },
  {
    id: 'blocks',
    label: '03',
    title: 'Como se divide\ntu curso?',
    subtitle: 'Las asignaturas cambiaran segun el bloque.',
    type: 'options',
    field: 'blocks',
    options: [
      { value: 'trimestres', label: 'Trimestres', desc: '3 bloques al ano' },
      { value: 'cuatrimestres', label: 'Cuatrimestres', desc: '4 bloques al ano' },
      { value: 'semestres', label: 'Semestres', desc: '2 bloques (universidad)' },
      { value: 'anual', label: 'Anual', desc: 'Un solo bloque todo el curso' },
    ],
  },
  {
    id: 'scale',
    label: '04',
    title: 'Que escala\nde notas usas?',
    subtitle: 'Asi mostramos y calculamos todo correctamente.',
    type: 'options',
    field: 'scale',
    options: [
      { value: '10', label: 'Del 0 al 10', desc: 'Sistema espanol habitual' },
      { value: '100', label: 'Del 0 al 100', desc: 'Algunos centros e internacionales' },
    ],
  },
];

export default function OnboardingScreen({ navigation }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [profile, setProfile] = useState({
    name: '',
    level: '',
    blocks: '',
    scale: '10',
    // Siempre porcentajes — eliminamos "promedio simple"
    evaluation: 'porcentajes',
  });

  const { updateProfile } = useApp();

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const step = STEPS[currentStep];

  const animate = (cb) => {
    Animated.parallel([
      animTiming(fadeAnim, { toValue: 0, duration: 160, useNativeDriver: true }),
      animTiming(slideAnim, { toValue: -24, duration: 160, useNativeDriver: true }),
    ]).start(() => {
      cb();
      slideAnim.setValue(24);
      Animated.parallel([
        animTiming(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        animTiming(slideAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    });
  };

  const handleSelect = (field, value) => setProfile((prev) => ({ ...prev, [field]: value }));

  const handleNext = async () => {
    if (currentStep < STEPS.length - 1) {
      animate(() => setCurrentStep((prev) => prev + 1));
    } else {
      const finalProfile = { ...profile, onboardingComplete: true };
      await saveData('userProfile', finalProfile);
      await updateProfile(finalProfile);
      navigation.replace('Dashboard');
    }
  };

  const handleBack = () => {
    if (currentStep > 0) animate(() => setCurrentStep((prev) => prev - 1));
  };

  const canContinue = () => {
    const v = profile[step.field];
    return step.type === 'input' ? v.trim().length > 0 : v !== '';
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleBack}
            style={[styles.backBtn, currentStep === 0 && { opacity: 0 }]}
            disabled={currentStep === 0}
          >
            <Text style={styles.backText}>Atras</Text>
          </TouchableOpacity>
          <View style={styles.dots}>
            {STEPS.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i === currentStep && styles.dotActive,
                  i < currentStep && styles.dotDone,
                ]}
              />
            ))}
          </View>
        </View>

        <Animated.View
          style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
        >
          <Text style={styles.stepLabel}>{step.label}</Text>
          <Text style={styles.title}>{step.title}</Text>
          <Text style={styles.subtitle}>{step.subtitle}</Text>

          {step.type === 'input' && (
            <TextInput
              accessibilityLabel={step.title}
              style={styles.input}
              placeholder={step.placeholder}
              placeholderTextColor={palette.textTertiary}
              value={profile[step.field]}
              onChangeText={(text) => handleSelect(step.field, text)}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={canContinue() ? handleNext : undefined}
            />
          )}

          {step.type === 'options' && (
            <ScrollView style={styles.optionsList} showsVerticalScrollIndicator={false}>
              {step.options.map((opt) => {
                const isSelected = profile[step.field] === opt.value;
                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    key={opt.value}
                    style={[styles.optionCard, isSelected && styles.optionCardActive]}
                    onPress={() => handleSelect(step.field, opt.value)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.optionDot, isSelected && styles.optionDotActive]} />
                    <View style={styles.optionText}>
                      <Text style={[styles.optionLabel, isSelected && styles.optionLabelActive]}>
                        {opt.label}
                      </Text>
                      <Text style={styles.optionDesc}>{opt.desc}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </Animated.View>

        <View style={styles.footer}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.btn, !canContinue() && styles.btnDisabled]}
            onPress={handleNext}
            disabled={!canContinue()}
            activeOpacity={0.8}
          >
            <Text style={styles.btnText}>
              {currentStep < STEPS.length - 1 ? 'Continuar' : 'Empezar'}
            </Text>
          </TouchableOpacity>
        </View>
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
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backBtn: { paddingVertical: 8, paddingRight: 16 },
  backText: { fontSize: size.body, color: palette.accent },
  dots: { flexDirection: 'row', gap: 6 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.textTertiary,
  },
  dotActive: { width: 20, backgroundColor: palette.accent },
  dotDone: { backgroundColor: palette.textSecondary },
  content: { flex: 1, paddingHorizontal: 28, paddingTop: 32 },
  stepLabel: {
    fontSize: size.tiny,
    letterSpacing: 1.5,
    color: palette.accent,
    marginBottom: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 36,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -1,
    lineHeight: 42,
    marginBottom: 12,
  },
  subtitle: { fontSize: size.body, color: palette.textSecondary, lineHeight: 22, marginBottom: 32 },
  input: {
    borderBottomWidth: 1.5,
    borderBottomColor: palette.borderStrong,
    fontSize: 24,
    fontWeight: '500',
    color: palette.textPrimary,
    paddingVertical: 12,
    letterSpacing: -0.4,
  },
  optionsList: { flex: 1 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border,
    borderRadius: 14,
    padding: 18,
    marginBottom: 10,
  },
  optionCardActive: { borderColor: palette.accent, backgroundColor: palette.accentDim },
  optionDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: palette.textTertiary,
    marginRight: 14,
  },
  optionDotActive: { borderColor: palette.accent, backgroundColor: palette.accent },
  optionText: { flex: 1 },
  optionLabel: {
    fontSize: size.title,
    fontWeight: '500',
    color: palette.textSecondary,
    marginBottom: 2,
  },
  optionLabelActive: { color: palette.textPrimary },
  optionDesc: { fontSize: size.small, color: palette.textTertiary },
  footer: { paddingHorizontal: 24, paddingBottom: 24, paddingTop: 12 },
  btn: {
    backgroundColor: palette.accent,
    borderRadius: 14,
    paddingVertical: 17,
    alignItems: 'center',
  },
  btnDisabled: { backgroundColor: palette.elevated },
  btnText: { fontSize: size.title, fontWeight: '600', color: palette.black },
}));
