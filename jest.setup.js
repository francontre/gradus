// jest.setup.js
// Mocks de módulos nativos para que los tests corran sin dispositivo.
// Filosofía:
//  - AsyncStorage: in-memory real (los tests de migrations/context lo necesitan).
//  - Resto: stubs que no fallan y dejan registrar llamadas con jest.fn().
//
// Si añades una nueva dep nativa y un test la importa, añade su mock aquí.

// ─── AsyncStorage: implementación in-memory ──────────────────────────────────
// Las versiones anteriores devolvían null siempre. Eso impedía testear
// runMigrations o las mutaciones de AppContext, donde el flujo es:
//   setItem → getItem → verificar que el dato persistió.
//
// jest.mock() solo permite referenciar variables del factory si tienen prefijo
// 'mock'. Por eso usamos mockStore aquí (no memoryStore).
const mockStore = new Map();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key) => Promise.resolve(mockStore.has(key) ? mockStore.get(key) : null)),
  setItem: jest.fn((key, value) => {
    mockStore.set(key, value);
    return Promise.resolve();
  }),
  removeItem: jest.fn((key) => {
    mockStore.delete(key);
    return Promise.resolve();
  }),
  clear: jest.fn(() => {
    mockStore.clear();
    return Promise.resolve();
  }),
  multiGet: jest.fn((keys) =>
    Promise.resolve(keys.map((k) => [k, mockStore.has(k) ? mockStore.get(k) : null])),
  ),
  multiSet: jest.fn((pairs) => {
    pairs.forEach(([k, v]) => mockStore.set(k, v));
    return Promise.resolve();
  }),
  multiRemove: jest.fn((keys) => {
    keys.forEach((k) => mockStore.delete(k));
    return Promise.resolve();
  }),
  getAllKeys: jest.fn(() => Promise.resolve(Array.from(mockStore.keys()))),
}));

// Helper global: limpia el store entre tests. Llamar desde beforeEach del test.
//   import AsyncStorage from '@react-native-async-storage/async-storage';
//   beforeEach(() => global.__resetAsyncStorage());
global.__resetAsyncStorage = () => {
  mockStore.clear();
};

// ─── Haptics ─────────────────────────────────────────────────────────────────
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// ─── Sharing ─────────────────────────────────────────────────────────────────
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

// ─── DocumentPicker ──────────────────────────────────────────────────────────
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: [] })),
}));

// ─── Print ───────────────────────────────────────────────────────────────────
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(() => Promise.resolve({ uri: 'file:///mock/print.pdf' })),
}));

// ─── File System (next API) ──────────────────────────────────────────────────
// expo-file-system/next expone clases File y Paths. Stub mínimo.
jest.mock('expo-file-system/next', () => {
  class MockFile {
    constructor(_dir, name) {
      this.uri = `file:///mock/${name}`;
      this.exists = false;
    }
    async create() {
      this.exists = true;
    }
    async write(_content) {
      this.exists = true;
    }
    async delete() {
      this.exists = false;
    }
  }
  return {
    File: MockFile,
    Paths: { cache: '/mock/cache' },
  };
});

// ─── DateTimePicker ──────────────────────────────────────────────────────────
jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

// ─── react-native-view-shot ──────────────────────────────────────────────────
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve('file:///mock/capture.png')),
}));

// NOTA: hooks de lifecycle (beforeEach, afterEach) viven en jest.setup-after.js
// porque setupFiles se ejecuta ANTES de que jest globals estén disponibles.
// NOTA: @expo/vector-icons NO se mockea aquí — está declarado como dependencia directa
// en package.json y jest-expo lo cubre vía su preset.
