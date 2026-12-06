// src/theme/withTheme.js
// Envuelve una pantalla para que se repinte cuando cambia el tema.

import React from 'react';
import { useTheme } from './ThemeContext';

export default function withTheme(Component) {
  function Themed(props) {
    useTheme(); // suscripción: cuando cambia el tema, esta pantalla se vuelve a pintar
    return <Component {...props} />;
  }
  Themed.displayName = `withTheme(${Component.displayName || Component.name || 'Screen'})`;
  return Themed;
}
