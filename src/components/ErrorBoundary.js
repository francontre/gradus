// src/components/ErrorBoundary.js
//
// Red de seguridad: si una pantalla falla al dibujarse, en vez de cerrarse la
// app se muestra este mensaje con un botón para reintentar.
// Usa colores fijos a propósito: debe funcionar aunque el tema sea lo que falle.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Error de pantalla capturado:', error, info?.componentStack);
    if (this.props.onError) this.props.onError(error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={styles.container} accessibilityRole="alert">
        <Text style={styles.title}>Algo ha fallado</Text>
        <Text style={styles.body}>
          Tus datos están a salvo en el móvil. Pulsa el botón para volver a intentarlo. Si sigue
          pasando, cierra la app y ábrela de nuevo.
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={this.handleRetry}
          accessibilityRole="button"
          accessibilityLabel="Reintentar"
        >
          <Text style={styles.buttonText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  title: { color: '#EFEFE9', fontSize: 22, fontWeight: '700', marginBottom: 12 },
  body: {
    color: '#9A9AA0',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 28,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 28,
    borderRadius: 14,
    backgroundColor: '#C8C6F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: '#000000', fontSize: 16, fontWeight: '700' },
});
