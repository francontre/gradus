// src/components/MotivationBanner.js

import React, { useEffect, useRef } from 'react';
import { Animated, Text, TouchableOpacity } from 'react-native';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';
import { animTiming, animSpring } from '../utils/motion';

export default function MotivationBanner({ message, onHide }) {
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const hide = () => {
    Animated.parallel([
      animTiming(translateY, {
        toValue: -120,
        duration: 280,
        useNativeDriver: true,
      }),
      animTiming(opacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onHide && onHide();
    });
  };

  useEffect(() => {
    if (!message) return;

    // Entrar
    Animated.parallel([
      animSpring(translateY, {
        toValue: 0,
        damping: 18,
        stiffness: 180,
        useNativeDriver: true,
      }),
      animTiming(opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    // Salir automáticamente después de 3 segundos
    const timer = setTimeout(() => {
      hide();
    }, 3000);

    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.inner}
        onPress={hide}
        activeOpacity={0.9}
      >
        {/* Línea de acento izquierda */}
        <Animated.View style={styles.accentLine} />

        {/* Textos */}
        <Animated.View style={styles.textBlock}>
          <Text style={styles.title}>{message.title}</Text>
          <Text style={styles.body}>{message.body}</Text>
        </Animated.View>

        {/* Indicador de toque */}
        <Text style={styles.dismiss}>✕</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
  container: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    zIndex: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 12,
  },
  inner: {
    backgroundColor: palette.elevated,
    borderWidth: 1,
    borderColor: palette.accent,
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  accentLine: {
    width: 3,
    height: 40,
    borderRadius: 2,
    backgroundColor: palette.accent,
    flexShrink: 0,
  },
  textBlock: {
    flex: 1,
  },
  title: {
    fontSize: size.title,
    fontWeight: '600',
    color: palette.textPrimary,
    letterSpacing: -0.3,
    marginBottom: 3,
  },
  body: {
    fontSize: size.small,
    color: palette.textSecondary,
    lineHeight: 18,
  },
  dismiss: {
    fontSize: size.small,
    color: palette.textTertiary,
    padding: 4,
  },
}));
