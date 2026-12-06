// .eslintrc.js
// Configuración ligera: ESLint + Prettier + React + React Native + Hooks.
// Sin eslint-config-expo (evita ~50MB extra). Cumple lo necesario para v2.0:
//  - catch de hooks mal usados
//  - imports cruzados domain → react-native
//  - formato consistente
//
// Las reglas de import cruzado (features → ui → domain → lib) se introducen
// en Sprint 2 cuando exista la carpeta src/domain/. Hasta entonces, esta
// config solo enforza buenas prácticas generales.

module.exports = {
  root: true,
  env: {
    es2022: true,
    node: true,
    'react-native/react-native': true,
    jest: true,
  },
  parser: '@babel/eslint-parser',
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    // requireConfigFile:false evita cargar babel.config.js (que requiere
    // react-native-worklets via reanimated v4). ESLint solo necesita parsear,
    // no transformar. babelOptions inline cubre la sintaxis JSX moderna.
    requireConfigFile: false,
    babelOptions: {
      babelrc: false,
      configFile: false,
      presets: [['@babel/preset-react', { runtime: 'automatic' }]],
    },
    ecmaFeatures: { jsx: true },
  },
  settings: {
    react: { version: 'detect' },
    'import/resolver': {
      'babel-module': {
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
      node: { extensions: ['.js', '.jsx', '.json'] },
    },
  },
  plugins: ['react', 'react-hooks', 'react-native', 'import', 'prettier'],
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'plugin:react-native/all',
    'plugin:import/recommended',
    'prettier',
  ],
  rules: {
    // Prettier como regla → un fallo de formato es un fallo de lint.
    'prettier/prettier': 'warn',

    // React Native — relajaciones pragmáticas (esta app usa muchos estilos inline derivados de tema).
    'react-native/no-color-literals': 'off',
    'react-native/no-inline-styles': 'off',
    'react-native/sort-styles': 'off',
    'react-native/no-raw-text': 'off', // tenemos <Text> con interpolaciones legítimas
    'react-native/no-unused-styles': 'warn', // SÍ importa: hay estilos huérfanos detectados en auditoría

    // Hooks — críticos.
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn',

    // Reglas del nuevo react-hooks v7 pensadas para React Compiler.
    // Desactivadas porque chocan con el patrón idiomático Animated.Value de RN:
    //   const fadeAnim = useRef(new Animated.Value(0)).current;
    // que es la forma recomendada por la doc de React Native.
    // Revisar en v3.0 si se migra a Reanimated v4 con worklets.
    'react-hooks/refs': 'off',
    'react-hooks/set-state-in-effect': 'warn',
    'react-hooks/purity': 'off',

    // React — JSX runtime de React 17+, no necesitamos React en scope.
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off', // sin TypeScript, prop-types añade ruido sin valor
    // Comillas literales en JSX: cosmético, no es un bug. Sprint 6 limpia.
    'react/no-unescaped-entities': 'warn',

    // Generales útiles para la migración.
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'no-shadow': 'warn',
    eqeqeq: ['error', 'always', { null: 'ignore' }],
    'prefer-const': 'warn',

    // Import order — ayuda a leer rápido de dónde viene cada cosa.
    'import/order': [
      'warn',
      {
        groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
        pathGroups: [
          { pattern: '@/**', group: 'internal', position: 'before' },
        ],
        pathGroupsExcludedImportTypes: ['builtin'],
        'newlines-between': 'never',
      },
    ],
    // import/no-unresolved no soporta exports condicionales modernos del
    // package.json (e.g. 'expo-file-system/next'). Lo dejamos 'off' porque
    // Metro (el bundler real) sí los resuelve, y los falsos positivos no
    // aportan valor. Si en Sprint 2+ aparecen imports rotos de verdad, Jest
    // y la propia app los pillarán.
    'import/no-unresolved': 'off',
    // Lo mismo aplica a import/namespace, que intenta parsear .d.ts de RN.
    'import/namespace': 'off',
    'import/default': 'off',
    // Reglas de dependencia unidireccional (ADR-005, ADR-011):
    //   features → ui, hooks, domain, lib
    //   ui       → ui, domain, lib
    //   domain   → domain, lib
    //   data     → domain, lib
    //   lib      → lib
    // Activamos en 'warn' porque las carpetas no existen aún (Sprints 2-6).
    // El día que se cree src/domain/, las violaciones empiezan a aparecer y se
    // sube a 'error' en el commit que corresponda.
    'import/no-restricted-paths': [
      'warn',
      {
        zones: [
          { target: './src/domain', from: './src/ui', message: 'domain no puede importar de ui' },
          { target: './src/domain', from: './src/features', message: 'domain no puede importar de features' },
          { target: './src/domain', from: './src/data', message: 'domain no puede importar de data' },
          { target: './src/domain', from: './src/app', message: 'domain no puede importar de app' },
          { target: './src/lib', from: './src/ui', message: 'lib no puede importar de ui' },
          { target: './src/lib', from: './src/features', message: 'lib no puede importar de features' },
          { target: './src/lib', from: './src/domain', message: 'lib no puede importar de domain' },
          { target: './src/lib', from: './src/data', message: 'lib no puede importar de data' },
          { target: './src/lib', from: './src/app', message: 'lib no puede importar de app' },
          { target: './src/ui', from: './src/features', message: 'ui no puede importar de features' },
          { target: './src/ui', from: './src/data', message: 'ui no puede importar de data' },
          { target: './src/ui', from: './src/app', message: 'ui no puede importar de app' },
          { target: './src/data', from: './src/ui', message: 'data no puede importar de ui' },
          { target: './src/data', from: './src/features', message: 'data no puede importar de features' },
          { target: './src/data', from: './src/app', message: 'data no puede importar de app' },
        ],
      },
    ],
  },
  ignorePatterns: [
    'node_modules/',
    '.expo/',
    'dist/',
    'web-build/',
    'android/',
    'ios/',
    'coverage/',
  ],
};
