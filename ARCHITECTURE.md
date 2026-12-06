# Gradus — Arquitectura v2.0

> **Documento vivo.** Refleja las decisiones arquitectónicas vigentes y el estado de migración a v2.0. Cualquier desvío respecto a este documento debe (a) actualizar el documento o (b) registrarse como deuda en la sección final.

Última actualización: 2026-12-06

---

## 1. Principios

1. **Offline-first.** AsyncStorage como única persistencia. Sin Firebase, sin APIs externas. Inviolable.
2. **Compatibilidad Expo Go.** Cualquier dependencia que rompa Expo Go se aplaza al build EAS final.
3. **Lógica de negocio fuera de React.** El paquete `domain/` es JavaScript puro, testeable sin renderer.
4. **Una sola fuente de verdad.** Constantes, cálculos y validaciones tienen un único archivo en `domain/`. Duplicar es deuda.
5. **Dependencias unidireccionales.** `features → ui → domain → lib`. Nunca al revés. ESLint enforza.
6. **Strangler Fig.** La migración añade el sistema nuevo junto al viejo y reemplaza pantalla por pantalla. Nunca un Big Bang.
7. **Cada commit deja la app funcional.** No hay momento sin app utilizable.
8. **El usuario no se entera del refactor.** Hasta el Sprint 5-6 no debería cambiar nada visible.

---

## 2. Estructura de carpetas objetivo

```
src/
├── app/              wiring (App, providers, navigation)
├── domain/           negocio puro (models, calculations, constants, achievements, selectividad)
├── data/             persistencia (storage, repositories, migrations, export, notifications)
├── ui/               sistema de diseño (theme, primitives, components, overlays, feedback, charts)
├── features/         pantallas por feature, con sus componentes privados
├── hooks/            hooks genéricos (useDecimalInput, useTimer, useDebouncedCallback…)
└── lib/              utilidades sin lógica de negocio (date, number, array, string, logger)
```

Reglas de import (enforzadas por ESLint en cuanto esté configurado):

```
features/  →  ui/, hooks/, domain/, lib/
ui/        →  ui/, domain/, lib/
domain/    →  domain/, lib/
data/      →  domain/, lib/
lib/       →  lib/
```

`domain/` **nunca** importa de `react-native`.

---

## 3. Decisiones arquitectónicas (ADRs cortos)

Cada decisión: contexto → decisión → consecuencias. Una vez aceptada, se modifica solo con un nuevo ADR que la supersede.

### ADR-001 · Estado global con Context segmentado (no Zustand)

**Contexto.** v1.0 tiene un único `AppContext` con 30+ valores y deps que invalidan toda la app ante cualquier cambio. Re-renderiza el Dashboard al cambiar `weeklyGoal`.

**Decisión.** Mantener Context API pero **segmentado por dominio**: `ProfileProvider`, `SubjectsProvider`, `StudyProvider`, `GamificationProvider`, `SettingsProvider`, `ThemeProvider`. Cada uno con su propio hook (`useSubjects()`, etc.).

**Por qué no Zustand/Redux/Jotai.** La app no tiene tanto estado como para justificar otra dependencia. Cero deps nuevas mantiene Expo Go compatible.

**Consecuencias.** Re-renderizados granulares. Punto de re-evaluación: si v3.0 añade multi-perfil + sync, mover a Zustand.

---

### ADR-002 · Capa de repositorios entre providers y AsyncStorage

**Contexto.** v1.0 mezcla persistencia y lógica en el provider (`setSubjects + saveData` por cada mutación). Imposible migrar a multi-key o cambiar el storage sin tocar todas las pantallas.

**Decisión.** Introducir `data/repositories/<entidad>Repository.js` con API estable (`load`, `saveAll`, `clear`). Los providers solo hablan con el repo.

**Consecuencias.** Cambiar de "1 key gigante" a "N keys particionadas" sin tocar providers ni UI. Mockable en tests.

---

### ADR-003 · Write coalescing con debounce 200ms + flush en background

**Contexto.** Cada keystroke en una nota dispara `JSON.stringify` de ~100 KB.

**Decisión.** El adapter de storage tiene debounce de 200 ms por key + flush síncrono cuando `AppState` pasa a `background`/`inactive`.

**Consecuencias.** -80 % de I/O en uso normal. Sin riesgo de pérdida porque hay flush en transición de estado.

---

### ADR-004 · Una única `calcBlockAverage` en `domain/calculations/blockAverage.js`

**Contexto.** v1.0 tiene **tres implementaciones distintas** de "media de bloque" (Dashboard, ShareCard, exportData). El PDF y el HTML compartido muestran números diferentes al Dashboard.

**Decisión.** Implementación única en `domain/calculations/blockAverage.js`, parametrizada por `{ weighted, passGrade, includeArchived, includeOptional }`. Consumida desde TODOS los puntos.

**Consecuencias.** Coherencia matemática garantizada. Cualquier cambio futuro de fórmula se hace en un solo sitio.

---

### ADR-005 · `subject.status` y `isPassed` centralizados

**Contexto.** v1.0 calcula "asignatura aprobada" en 5 sitios con reglas distintas. exportData ignora `status === 'passed'` → asignaturas aprobadas por convocatoria salen como suspensas en el PDF.

**Decisión.** `domain/calculations/subjectStatus.js` con:
- `isSubjectPassed(subject, passGrade)`: respeta `status === 'passed'` Y nota actual ≥ passGrade.
- `isSubjectCountable(subject)`: `!archived && !optional`.
- `getActiveConvocGrade(convocatorias, countMode)`: lógica `last` vs `best`.

**Consecuencias.** Un PDF coherente con el Dashboard. Reglas testeables.

---

### ADR-006 · `studySession.weekKey` en formato ISO 8601 (`YYYY-Www`)

**Contexto.** v1.0 calcula la semana con una fórmula casera que falla en cambios de año (semana 53 vs semana 1).

**Decisión.** `lib/date.js` expone `getIsoWeekKey(date)` que devuelve `2026-W25`. La migración v4 marca las sesiones legacy con flag `weekKeyLegacy: true` y solo las nuevas usan ISO.

**Consecuencias.** Reto semanal coherente entre años. Tests cubren bordes de diciembre/enero.

---

### ADR-007 · `part.id` estable

**Contexto.** v1.0 usa `key={index}` para partes. Reordenar o eliminar con edición activa puede asignar la edición a la parte equivocada.

**Decisión.** Cada `Part` tiene `id` propio (uuid corto generado en `domain/models/part.js`). La migración v3 lo asigna a partes existentes.

**Consecuencias.** Edición/reordenación robusta. Animaciones de lista estables.

---

### ADR-008 · No particionar AsyncStorage en v2.0

**Contexto.** Se evaluó particionar `subjects` por bloque (`subjects:block:1`, etc.).

**Decisión.** **No en v2.0.** Añade complejidad sin demanda real. El usuario típico tiene <50 asignaturas. Se reserva para v3.0 si el profiling lo justifica.

**Consecuencias.** Más simple. Punto de re-evaluación: si una mutación de 1 nota tarda > 50 ms en P95, particionar.

---

### ADR-009 · `useTheme()` adoptado en toda la UI

> **Estado 2026-12-06: resuelto con otro mecanismo.** Las pantallas siguen escribiendo `palette.xxx`, pero `palette` es ahora un Proxy que lee el tema activo (`theme/palette.js`), los estilos se reconstruyen con `themedStyles()` y cada pantalla va envuelta con `withTheme()` para repintarse al cambiar de tema. El multi-tema funciona de verdad; la prohibición del palette estático de `theme/colors.js` se mantiene.

**Contexto.** `ThemeContext` está montado en v1.0 pero **0/15 pantallas lo consumen**. Las paletas/acentos son código zombie.

**Decisión.** Sprint 5 migra todas las pantallas a `useTheme()`. El export estático `palette` de `theme/colors.js` queda **prohibido** en `features/`.

**Consecuencias.** Multi-tema funcional de verdad. ESLint avisa si una pantalla importa el palette estático.

---

### ADR-010 · Pantallas ≤ 300 líneas

**Contexto.** Dashboard 1345, SubjectDetail 1038, Stats 1034. Cambios cuestan horas por su tamaño.

**Decisión.** Cualquier `features/<feature>/<Feature>Screen.js` tiene un límite blando de **300 líneas**. Si lo supera, se extrae a `components/` o a hooks de la propia feature.

**Consecuencias.** Mantenibilidad real. Refactor de Mejoras del roadmap original cuesta la mitad.

---

### ADR-011 · `domain/` sin React Native

**Contexto.** Mezclar lógica con React Native impide tests rápidos y reutilización en futuros entornos (web, server).

**Decisión.** `domain/` importa solo de `domain/` o de `lib/`. Cero `import ... from 'react-native'`. Lint enforza.

**Consecuencias.** Tests del dominio corren en ms. Reutilización futura barata.

---

### ADR-012 · Notificaciones desactivadas tratadas como capa intercambiable

**Contexto.** v1.0 tiene `notifId` esparcido por las pantallas aunque `utils/notifications.js` es no-op en Expo Go.

**Decisión.** Toda gestión de notifs vive en `data/notifications/examNotifications.js`. Las pantallas no conocen `notifId`. Cuando se haga el build EAS y se activen, el repo intercambia la implementación.

**Consecuencias.** -80 líneas de plumbing inerte. Una sola palanca para activarlas.

---

### ADR-013 · Tests obligatorios en el dominio

**Contexto.** v1.0 tiene 21 tests, todos en `gradeCalc` y `selectividadCalc`. Cero tests de pantallas, providers, repositorios.

**Decisión.** Cobertura objetivo:
- `domain/calculations/` y `domain/models/`: **100 %**.
- `data/repositories/`: 80 % con mock de adapter.
- `hooks/`: 70 %.
- `features/`: smoke test mínimo por pantalla.
- CI bloquea PR si cobertura del dominio cae por debajo del 90 %.

**Consecuencias.** Red de seguridad para refactor agresivo.

---

### ADR-014 · Idioma del código en inglés, UI en español

**Contexto.** v1.0 mezcla nombres en español y en inglés en el código (`calcBlockAverage` vs `subjectsByBlock`).

**Decisión.** Código (variables, funciones, archivos, comentarios) en inglés. Strings de usuario en español. JSDoc en inglés.

**Consecuencias.** Coherencia con la comunidad RN. Reduce ambigüedad de naming.

---

### ADR-015 · Commits convencionales en español

**Contexto.** El usuario y el repo histórico usan español en commits.

**Decisión.** Conventional Commits con tipos en inglés (`feat:`, `fix:`, `refactor:`…) pero descripción en español. Ejemplo: `refactor: extraer calcBlockAverage al dominio`.

**Consecuencias.** Compatibilidad con tooling estándar + lenguaje natural para el equipo de uno.

---

## 4. Modelo de datos canónico

Documentado en `domain/models/`. Resumen aquí — la fuente de verdad es el código.

```
Profile { id, name, level, blocks, scale, evaluation, onboardingComplete, createdAt, updatedAt, schemaVersion }
Subject { id, groupId, block, name, objective, color, tags[], notes, archived, optional, status,
          credits, maxConvocatorias, countMode, parts[], convocatorias[], createdAt, updatedAt }
Part { id, name, weight, grade|null, comment, examDate|null, notifId|null }
Convocatoria { id, grade, date, type, notes, createdAt }
StudySession { id, subjectId|null, weekKey (ISO), startedAt, durationSec, mode, pomodorosCompleted }
Settings { weeklyGoal, theme: {paletteId, accentId}, ui: {collapsedBlocks[], viewFilter, activeTag|null} }
```

### Invariantes verificadas en `domain/models/subject.js`
- `parts.reduce(sum weight) === 100` (tolerancia ±0.5)
- `0 ≤ objective ≤ maxGrade(scale)`
- `0 ≤ grade ≤ maxGrade(scale)` o `grade === null`
- `archived` ⇒ excluido de TODOS los agregados sin excepción
- `groupId !== null` ⇒ `block` consistente con el orden de creación
- `convocatorias.length ≤ maxConvocatorias`

---

## 5. Estado de migración v1.0 → v2.0

Actualizar en cada commit. **Si esta tabla está desfasada, este documento miente.**

### Sprints

| Sprint | Estado | Notas |
|---|---|---|
| 0 — Red de seguridad | 🟡 en curso | Tareas 1-4 completadas (ARCHITECTURE, lint, aliases, mocks Jest). Pendientes: smoke tests, tests de migrations y AppContext. |
| 1 — Quick wins auditoría | ⬜ pendiente | |
| 2 — Dominio puro | ⬜ pendiente | |
| 3 — Capa de datos | ⬜ pendiente | |
| 4 — Providers segmentados | ⬜ pendiente | |
| 5 — Sistema de UI | ⬜ pendiente | |
| 6 — Reorganización de pantallas | ⬜ pendiente | |
| 7 — Optimización + a11y | ⬜ pendiente | |

### Estado por pantalla

| Pantalla | LOC v1.0 | Provider migrado | `useTheme()` | Carpeta `features/` | Componentes extraídos |
|---|---|---|---|---|---|
| Onboarding | 239 | ⬜ | ⬜ | ⬜ | ⬜ |
| Dashboard | 1345 | ⬜ | ⬜ | ⬜ | ⬜ |
| AddSubject | 653 | ⬜ | ⬜ | ⬜ | ⬜ |
| SubjectDetail | 1038 | ⬜ | ⬜ | ⬜ | ⬜ |
| Settings | 598 | ⬜ | ⬜ | ⬜ | ⬜ |
| Simulator | 275 | ⬜ | ⬜ | ⬜ | ⬜ |
| Stats | 1034 | ⬜ | ⬜ | ⬜ | ⬜ |
| Achievements | 175 | ⬜ | ⬜ | ⬜ | ⬜ |
| Selectividad | 599 | ⬜ | ⬜ | ⬜ | ⬜ |
| Study | 491 | ⬜ | ⬜ | ⬜ | ⬜ |
| Graduation | 369 | ⬜ | ⬜ | ⬜ | ⬜ |
| Calendar | 330 | ⬜ | ⬜ | ⬜ | ⬜ |

---

## 6. Deuda registrada

Cualquier desvío respecto a este documento que no se pueda resolver en el momento se registra aquí.

| Fecha | Deuda | Sprint que lo resuelve |
|---|---|---|
| 2026-06-19 | `setBannerMessage('Plantilla guardada')` con string en SubjectDetailScreen:212 → crash latente | Sprint 1 |
| 2026-06-19 | `palette.successGlow` / `palette.borderGlow` referenciados pero inexistentes | Sprint 1 |
| 2026-06-19 | `navigation.goBack()` durante render en SubjectDetailScreen:36 | Sprint 1 |
| 2026-06-19 | Doble persistencia del perfil en Onboarding:93-94 | Sprint 1 |
| 2026-06-19 | `handleSave` AddSubject sin try/catch deja `saving=true` si la persistencia falla | Sprint 1 |
| 2026-06-19 | `totalCredits` en Graduation no persiste pese a importar saveData/loadData | Sprint 1 |
| 2026-06-19 | Autosave Selectividad sin debounce en cada keystroke | Sprint 1 |
| 2026-06-19 | `@react-navigation/bottom-tabs` dep instalada y no usada | Sprint 1 |
| 2026-06-19 | `selectividadData` huérfano: no en `resetAll`, no en migraciones | Sprint 3 |
| 2026-06-19 | `MotivationBanner` setTimeout no cancelado en cleanup | Sprint 1 / Sprint 5 (al migrar a `<Toast>`) |
| 2026-06-19 | `Animated.loop` en SummaryCard sin `.stop()` en cleanup | **Resuelto 2026-12-06** (animación eliminada: nada la leía) |
| 2026-06-19 | `useNativeDriver: false` en transformaciones `scale` de SummaryCard | **Resuelto 2026-12-06** (driver nativo) |
| 2026-06-19 | Iconos < 44pt (Apple HIG) en Dashboard y SubjectDetail | Sprint 7 |
| 2026-06-19 | Contraste sub-WCAG-AA de `textTertiary` sobre darkOLED | **Resuelto 2026-12-06** (4 temas ≥ 4.5, con prueba) |
| 2026-06-19 | `AchievementsScreen` ignora `achievement.icon` definido en datos | Sprint 6 |
| 2026-06-19 | Pomodoro sin notificación ni haptic al fin | Sprint 7 |
| 2026-06-19 | CSV parser asume separador inconsistente entre cabecera y datos | Sprint 3 |
| 2026-06-19 | `radar` en StatsScreen hardcodea `maxGrade = 10` (rompe en escala 100) | Sprint 6 |
| 2026-06-19 | `EmptyState` y estilos `avgCard*` muertos en Dashboard | **Resuelto 2026-12-06** (`EmptyState` eliminado; revisar `avgCard*`) |
| 2026-06-19 | `MotivationBanner:39` llama `hide()` antes de declararla (closure captura indefinido) — **descubierto por lint** | **Resuelto** |
| 2026-06-19 | `SubjectDetailScreen:39` y `SimulatorScreen:30` llaman `useState` después de `return null` condicional — viola reglas de hooks — **descubierto por lint** | **Resuelto** |
| 2026-06-19 | Comillas `"` literales sin escapar en JSX (AddSubject:479, Selectividad:462, SubjectDetail:494) — cosmético | **Resuelto 2026-12-06** (comillas tipográficas “ ”) |
| 2026-06-19 | `unlockedIds` se persiste y se mete en `useState` cuando es derivado puro de `(subjects, streak)` — migrar a `useMemo` | Parcial 2026-12-06: ya solo se guarda/repinta si cambia; sigue en `useState` (Sprint 4) |
| 2026-06-19 | `react-native-reanimated@4` requiere `react-native-worklets` (peer dep) y no estaba instalado → `npm test` rompía en frío. Resuelto en Sprint 0 instalándolo. | Resuelto Sprint 0 |
| 2026-06-19 | `jest` no estaba instalado (jest-expo lo lista como peer dep). Resuelto en Sprint 0. | Resuelto Sprint 0 |
| 2026-12-06 | `resetAll` usa `AsyncStorage.clear()`: borra también el tema, la versión de esquema y las copias internas (`@gradus_pre_restore_backup`, `@gradus_migration_backup`, `@gradus_dato_danado_*`). Decidir si "Reset" debe conservarlas. | Pendiente de decisión |
| 2026-12-06 | No hay pantalla para recuperar las copias internas (previa a restaurar, previa a migrar, datos dañados); hoy solo existen en el móvil. | Sprint 6 |
| 2026-12-06 | 6 avisos de lint restantes: efectos con dependencias reales (`activeBlock`, `index`, `metrics`…), `set-state-in-effect` en AppContext (logros) y `useMemo` del contexto sin las funciones. Cambiarlos requiere probarlo en el móvil. | Sprint 4 |
| 2026-12-06 | `ErrorBoundary` solo cubre errores al dibujar; los errores en manejadores async (`await updateGrade`…) no se capturan. | Sprint 4 |
| 2026-12-06 | Scroll de la cabecera plegable del Dashboard usa driver JS (`scrollY.addListener`); `freezeOnBlur` en la navegación sin evaluar. Medir en dispositivo antes de tocar. | Sprint 7 |
| 2026-12-06 | Estado "seleccionado" (`accessibilityState`) sin marcar en chips y pestañas; sin pruebas con lector de pantalla real. | Sprint 7 |

---

## 7. Convenciones rápidas (referencia diaria)

- **Naming:** Componentes `PascalCase`. Hooks `useCamelCase`. Utils `camelCase`.
- **Exports:** Componentes → default. Hooks/utils/modelos → named.
- **Comentarios:** Solo el porqué. Nada de "renderizar tarjeta".
- **JSDoc:** Obligatorio en `domain/calculations/` y `domain/models/`.
- **Idioma:** Código en inglés, UI en español.
- **Pantallas ≤ 300 líneas.**
- **Imports:** Absolutos con alias `@/domain`, `@/ui`, etc. Cuando estén configurados (Sprint 0, paso 3).
- **Tests:** Cobertura del dominio ≥ 90 % siempre.
- **Commits:** Conventional Commits con descripción en español.

---

## 8. Cómo leer este documento

- Si vas a empezar una sesión: empieza por **§5 Estado de migración** para saber dónde estamos.
- Si vas a tomar una decisión arquitectónica: comprueba **§3 ADRs** primero. Si propones algo que contradice un ADR, justifícalo en un nuevo ADR.
- Si detectas algo raro durante implementación: regístralo en **§6 Deuda** y sigue adelante. No bloquees el sprint actual.
- Si vas a modificar este documento: actualízalo en el mismo commit que el cambio. Nunca en uno aparte.
