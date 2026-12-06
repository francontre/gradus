// Comprueba que el sistema de temas "vivo" funciona:
//  - palette lee siempre el tema activo
//  - themedStyles reconstruye los estilos cuando cambia el tema
//  - una pantalla envuelta con withTheme se repinta con los colores nuevos

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { buildColors } from '../src/theme/colors';
import palette, { setCurrentColors } from '../src/theme/palette';
import themedStyles from '../src/theme/themedStyles';
import withTheme from '../src/theme/withTheme';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';

afterEach(() => {
  setCurrentColors(buildColors('darkOLED', 'lavender'));
});

describe('palette viva', () => {
  test('devuelve los colores del tema activo', () => {
    setCurrentColors(buildColors('navy', 'mint'));
    expect(palette.black).toBe('#020818');
    expect(palette.accent).toBe('#6EE7B7');
  });

  test('los colores semánticos no cambian con el tema', () => {
    setCurrentColors(buildColors('forest', 'gold'));
    expect(palette.success).toBe('#4ADE80');
    expect(palette.danger).toBe('#F87171');
  });
});

describe('themedStyles', () => {
  test('reconstruye los estilos al cambiar el tema', () => {
    const styles = themedStyles(() => ({
      box: { backgroundColor: palette.black, borderColor: palette.accent },
    }));

    setCurrentColors(buildColors('darkOLED', 'lavender'));
    expect(styles.box.backgroundColor).toBe('#000000');

    setCurrentColors(buildColors('espresso', 'coral'));
    expect(styles.box.backgroundColor).toBe('#0A0500');
    expect(styles.box.borderColor).toBe('#FCA5A5');
  });

  test('funciona con arrays de estilo y con spread', () => {
    const styles = themedStyles(() => ({
      a: { padding: 4 },
      b: { color: palette.textPrimary },
    }));
    expect(StyleSheet.flatten([styles.a, styles.b])).toEqual({
      padding: 4,
      color: '#EFEFE9',
    });
    expect({ ...styles.a }).toEqual({ padding: 4 });
  });
});

describe('ThemeProvider + withTheme', () => {
  const styles = themedStyles(() => ({
    box: { backgroundColor: palette.black },
    label: { color: palette.accent },
  }));

  const Pantalla = withTheme(function Pantalla() {
    return (
      <View testID="box" style={styles.box}>
        <Text testID="label" style={styles.label}>
          hola
        </Text>
      </View>
    );
  });

  let api;
  function Capturar() {
    api = useTheme();
    return null;
  }

  test('al cambiar de tema la pantalla se pinta con los colores nuevos', async () => {
    await render(
      <ThemeProvider>
        <Capturar />
        <Pantalla />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('box')).toBeTruthy());
    expect(StyleSheet.flatten(screen.getByTestId('box').props.style).backgroundColor).toBe(
      '#000000',
    );
    expect(StyleSheet.flatten(screen.getByTestId('label').props.style).color).toBe('#C8C6F0');

    await act(async () => {
      await api.changeTheme('navy', 'mint');
    });

    await waitFor(() =>
      expect(StyleSheet.flatten(screen.getByTestId('box').props.style).backgroundColor).toBe(
        '#020818',
      ),
    );
    expect(StyleSheet.flatten(screen.getByTestId('label').props.style).color).toBe('#6EE7B7');
  });
});
