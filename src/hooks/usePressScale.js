// src/hooks/usePressScale.js
// Efecto táctil: el botón se encoge un poco mientras se pulsa y vuelve al soltar.
//
// Uso (sobre un TouchableOpacity, sin envolverlo, para no alterar el layout):
//   const press = usePressScale();
//   <TouchableOpacity
//     style={[styles.btn, press.scaleStyle]}
//     onPressIn={press.onPressIn}
//     onPressOut={press.onPressOut}
//   />

import { useRef } from 'react';
import { Animated } from 'react-native';
import { animSpring } from '../utils/motion';

export default function usePressScale(scaleTo = 0.97) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (toValue) => {
    animSpring(scale, {
      toValue,
      speed: 50,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };

  return {
    scaleStyle: { transform: [{ scale }] },
    onPressIn: () => animateTo(scaleTo),
    onPressOut: () => animateTo(1),
  };
}
