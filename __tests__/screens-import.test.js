// Smoke nivel 1: importa cada pantalla y verifica que el módulo carga sin
// throw, que el default export existe y es una función (componente).
//
// Captura:
//  - Imports rotos (módulos no instalados, alias mal configurado)
//  - Default exports mal nombrados
//  - Side effects de nivel módulo que rompen (e.g. setLayoutAnimationEnabled
//    en Android — pero como jest-expo simula iOS por defecto, no aplica)
//  - Bugs de hoisting visibles en parse time
//
// NO captura:
//  - Bugs de runtime que solo aparecen al renderizar (esos van en
//    screens-render.test.js para los casos seguros)
//
// Esta suite es la primera línea de defensa antes de cada refactor.

const SCREENS = [
  ['OnboardingScreen', () => require('../src/screens/OnboardingScreen')],
  ['DashboardScreen', () => require('../src/screens/DashboardScreen')],
  ['AddSubjectScreen', () => require('../src/screens/AddSubjectScreen')],
  ['SubjectDetailScreen', () => require('../src/screens/SubjectDetailScreen')],
  ['SettingsScreen', () => require('../src/screens/SettingsScreen')],
  ['SimulatorScreen', () => require('../src/screens/SimulatorScreen')],
  ['StatsScreen', () => require('../src/screens/StatsScreen')],
  ['AchievementsScreen', () => require('../src/screens/AchievementsScreen')],
  ['SelectividadScreen', () => require('../src/screens/SelectividadScreen')],
  ['StudyScreen', () => require('../src/screens/StudyScreen')],
  ['GraduationScreen', () => require('../src/screens/GraduationScreen')],
  ['CalendarScreen', () => require('../src/screens/CalendarScreen')],
];

describe.each(SCREENS)('smoke import: %s', (name, load) => {
  let mod;

  test(`${name} se importa sin throw`, () => {
    expect(() => {
      mod = load();
    }).not.toThrow();
  });

  test(`${name} expone default export`, () => {
    if (!mod) mod = load();
    expect(mod.default).toBeDefined();
  });

  test(`${name} default export es una función (componente)`, () => {
    if (!mod) mod = load();
    expect(typeof mod.default).toBe('function');
  });
});
