// src/utils/motion.js
//
// Animaciones que respetan el ajuste del móvil "Reducir movimiento"
// (Accesibilidad). Si está activado, las animaciones saltan directamente al valor
// final, sin transición. Sirve para personas con mareos o sensibilidad al movimiento.
//
// Usar animTiming / animSpring / animateLayout en vez de Animated.timing,
// Animated.spring y LayoutAnimation.configureNext.

import { AccessibilityInfo, Animated, LayoutAnimation } from 'react-native';

let reduced = false;

// Se actualiza solo: al arrancar y cada vez que el usuario cambia el ajuste.
try {
  AccessibilityInfo.isReduceMotionEnabled?.()
    ?.then((value) => {
      reduced = !!value;
    })
    .catch(() => {});
  AccessibilityInfo.addEventListener?.('reduceMotionChanged', (value) => {
    reduced = !!value;
  });
} catch {
  // Sin soporte en esta plataforma: se anima con normalidad.
}

export const isReduceMotion = () => reduced;

// Solo para pruebas.
export const setReduceMotionForTests = (value) => {
  reduced = value;
};

export const animTiming = (value, config) =>
  Animated.timing(value, reduced ? { ...config, duration: 0, delay: 0 } : config);

// Un spring con "reducir movimiento" se convierte en un salto instantáneo.
export const animSpring = (value, config) =>
  reduced
    ? Animated.timing(value, {
        toValue: config.toValue,
        duration: 0,
        useNativeDriver: config.useNativeDriver,
      })
    : Animated.spring(value, config);

export const animateLayout = (config) => {
  if (!reduced) LayoutAnimation.configureNext(config);
};
