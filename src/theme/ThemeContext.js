import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { animTiming } from '../utils/motion';
import { ACCENTS, PALETTES, buildColors } from './colors';
import { setCurrentColors } from './palette';

const STORAGE_KEY = '@gradus_theme_v1';
const FADE_OUT_MS = 140;
const FADE_IN_MS = 200;
const DEFAULT_PAL = 'darkOLED';
const DEFAULT_ACC = 'lavender';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [paletteId, setPaletteId] = useState(DEFAULT_PAL);
  const [accentId, setAccentId] = useState(DEFAULT_ACC);
  const [ready, setReady] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const saved = JSON.parse(raw);
          if (PALETTES[saved.paletteId]) setPaletteId(saved.paletteId);
          if (ACCENTS[saved.accentId]) setAccentId(saved.accentId);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const changeTheme = useCallback(
    async (newPaletteId, newAccentId) => {
      const targetPalette = newPaletteId ?? paletteId;
      const targetAccent = newAccentId ?? accentId;

      await new Promise((resolve) =>
        animTiming(fadeAnim, {
          toValue: 1,
          duration: FADE_OUT_MS,
          useNativeDriver: true,
        }).start(resolve),
      );

      setPaletteId(targetPalette);
      setAccentId(targetAccent);

      AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ paletteId: targetPalette, accentId: targetAccent }),
      ).catch(() => {});

      animTiming(fadeAnim, {
        toValue: 0,
        duration: FADE_IN_MS,
        useNativeDriver: true,
      }).start();
    },
    [paletteId, accentId, fadeAnim],
  );

  // La paleta viva se actualiza aquí, durante el render, para que todo lo que se
  // pinte a continuación (en este mismo ciclo) ya lea los colores nuevos.
  const colors = useMemo(() => {
    const built = buildColors(paletteId, accentId);
    setCurrentColors(built);
    return built;
  }, [paletteId, accentId]);

  const value = useMemo(
    () => ({
      colors,
      paletteId,
      accentId,
      changeTheme,
      palettes: PALETTES,
      accents: ACCENTS,
    }),
    [colors, paletteId, accentId, changeTheme],
  );

  if (!ready) return null;

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <Animated.View pointerEvents="none" style={[styles.overlay, { opacity: fadeAnim }]} />
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme debe usarse dentro de <ThemeProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
    zIndex: 9999,
  },
});
