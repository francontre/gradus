// src/components/BackButton.js

import React from 'react';
import { TouchableOpacity, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import palette from '../theme/palette';
import { size } from '../theme/typography';
import themedStyles from '../theme/themedStyles';

export default function BackButton({ onPress, label = 'Volver', style }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.container, style]}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Ionicons name="chevron-back" size={20} color={palette.accent} />
      <Text style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = themedStyles(() => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingRight: 12,
    minWidth: 70,
  },
  label: {
    fontSize: size.body,
    color: palette.accent,
    marginLeft: 1,
  },
}));
