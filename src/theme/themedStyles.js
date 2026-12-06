// src/theme/themedStyles.js
// Igual que StyleSheet.create, pero los estilos se reconstruyen cuando cambia
// el tema. Se usa así:
//
//   const styles = themedStyles(() => ({
//     card: { backgroundColor: palette.surface },
//   }));
//
// y luego `styles.card` en el componente, exactamente igual que antes.

import { StyleSheet } from 'react-native';
import { getThemeVersion } from './palette';

export default function themedStyles(factory) {
  let cache = null;
  let cachedVersion = -1;

  const build = () => {
    const version = getThemeVersion();
    if (cache === null || cachedVersion !== version) {
      cache = StyleSheet.create(factory());
      cachedVersion = version;
    }
    return cache;
  };

  return new Proxy(
    {},
    {
      get: (_target, key) => build()[key],
      has: (_target, key) => key in build(),
      ownKeys: () => Reflect.ownKeys(build()),
      getOwnPropertyDescriptor: (_target, key) => {
        const styles = build();
        if (!(key in styles)) return undefined;
        return { value: styles[key], enumerable: true, configurable: true, writable: false };
      },
    },
  );
}
