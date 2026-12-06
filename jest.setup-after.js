// jest.setup-after.js
// Hooks que requieren los globals de jest disponibles (beforeEach, afterEach).
// Registrado en package.json como setupFilesAfterEnv.

beforeEach(() => {
  // Aislamiento: cada test arranca con AsyncStorage vacío (ver jest.setup.js).
  global.__resetAsyncStorage();

  // Solo se silencia console.log (ruido del código de producción).
  // console.warn y console.error se dejan pasar: ocultan avisos de act() y
  // errores reales. Un test concreto que los espere puede silenciarlos con:
  //   jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});
