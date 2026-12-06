// babel.config.js

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Aliases de imports absolutos para v2.0.
      // Permite escribir `import { ... } from '@/domain/...'` en lugar de
      // `'../../../domain/...'`. Las carpetas src/domain, src/data, src/ui y
      // src/features aún no existen — se crean en Sprints 2-6. Hasta entonces
      // los alias resuelven a carpetas vacías sin romper nada, y el alias
      // genérico '@/...' apunta a src/ para uso inmediato si se necesita.
      [
        'module-resolver',
        {
          root: ['./src'],
          alias: {
            '@': './src',
            '@/app': './src/app',
            '@/domain': './src/domain',
            '@/data': './src/data',
            '@/ui': './src/ui',
            '@/features': './src/features',
            '@/hooks': './src/hooks',
            '@/lib': './src/lib',
          },
          extensions: ['.js', '.jsx', '.json'],
        },
      ],
      // IMPORTANTE: reanimated debe ser el ÚLTIMO plugin de la lista.
      'react-native-reanimated/plugin',
    ],
  };
};
