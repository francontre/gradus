# 🎓 Proyecto: Gradus (GradeTracker Premium)

## 📋 Resumen del Proyecto
App educativa premium para que estudiantes (desde Primaria hasta Universidad) lleven el control de sus notas. La app calcula en tiempo real la "Nota Necesaria" para alcanzar un objetivo matemático a final de curso basándose en porcentajes.

## 🛠️ Stack Tecnológico y Arquitectura
- **Framework:** React Native + Expo.
- **Persistencia:** 100% Offline / Local Storage usando `AsyncStorage`. **REGLA ESTRICTA:** No usar bases de datos externas (Firebase, Supabase, etc.) ni APIs bajo ninguna circunstancia.
- **Estado Global:** Context API (`AppContext.js`).
- **Lógica Matemática:** Centralizada en `src/utils/gradeCalc.js`. Fórmula clave: `N_req = (Objetivo - Σ(Notas × Pesos)) / Peso_restante`.

## 🎨 Diseño y UI (Premium Dark)
- Interfaz NO infantil. Diseño minimalista, limpio, premium (estilo agencia "betteroff.studio").
- Tipografías grandes y elegantes, mucho espacio en blanco, modo oscuro profundo (grises carbón, negros puros y acentos sutiles turquesas/púrpuras).
- Animaciones fluidas pero sin excesos. Debe sentirse como una app financiera de alto nivel.

## 🤖 Reglas de Oro para Claude
1. **Rol:** Tú eres el Arquitecto de Software y Desarrollador Senior. El usuario es el "Ensamblador" y Director de Proyecto.
2. **Código Completo:** Escribe siempre el código completo de los archivos que modifiques. No uses placeholders como `// ... resto del código ...`.
3. **Paso a Paso:** No implementes múltiples características de golpe. Ve archivo por archivo para asegurar la estabilidad.
4. **Contexto Histórico:** El Onboarding ya separa correctamente "FP" (Grado Medio/Superior) de "Universidad". Los bloques temporales son Trimestres, Cuatrimestres, Semestres y Anual.

## 🚀 Estado Actual
Fases 1 a 3 **COMPLETADAS** (base de la app) y, en diciembre de 2026, una ronda de calidad:
- **Datos seguros** (`src/hooks/useStorage.js`, `src/utils/backupRestore.js`, `src/utils/migrations.js`): guardar avisa si falla; un dato dañado se copia aparte; no se escribe sobre una clave que no se pudo leer; restaurar una copia valida, hace foto previa y vuelve atrás si falla; la migración hace copia antes y no se da por hecha si falla.
- **Temas vivos** (`src/theme/`): `palette` es un Proxy que lee el tema activo; los estilos se escriben con `themedStyles(() => ({...}))`; cada pantalla va envuelta con `withTheme`. Cuatro paletas y cinco acentos (Ajustes → Apariencia).
- **Tipografía**: los tamaños de letra salen de `size` en `src/theme/typography.js` (no números sueltos; lo vigila `__tests__/typescale.test.js`).
- **Accesibilidad**: contraste de texto ≥ 4.5 en los 4 temas (`__tests__/contrast.test.js`), todos los botones con `accessibilityRole` y los de solo icono/campos con `accessibilityLabel` (`__tests__/a11y.test.js`), y animaciones que respetan "Reducir movimiento" (`src/utils/motion.js`).
- **Fluidez**: arranque con lecturas en paralelo, logros sin escrituras innecesarias, contador de media aislado (`src/hooks/useCountUp.js`), `ErrorBoundary` alrededor de toda la app.
- Pendiente conocido: ver `ARCHITECTURE.md` §6 (deuda registrada).

## ✅ Reglas para código nuevo
- Tamaños de letra: `fontSize: size.body` (import `{ size } from '../theme/typography'`), no números sueltos (< 22).
- Colores: `palette.xxx` dentro de `themedStyles(() => ({...}))`; nunca colores de texto escritos a mano.
- Animaciones: `animTiming` / `animSpring` / `animateLayout` de `src/utils/motion.js`, no `Animated.timing/spring` directos.
- Todo `TouchableOpacity` lleva `accessibilityRole`; si solo tiene icono o símbolo (✕ ‹ ⋮), `accessibilityLabel`. Todo `TextInput`, `accessibilityLabel`.
- Guardar datos con `saveData` (devuelve true/false); no llamar a `AsyncStorage` directamente salvo en backup/restauración/migraciones.
- Cambios sobre listas del contexto (`subjects`, `templates`, `studySessions`) con `commitList`, nunca sobre la copia capturada por el closure.

## 💻 Comandos Frecuentes
- Iniciar la app: `npx expo start --clear` (o con `--tunnel` si es necesario).
- Pruebas: `npx jest` · Revisor: `npm run lint` · Formato: `npm run format:check` (o `npm run format`).
- *Nota: Las builds nativas (EAS) o funciones que requieran código nativo estricto (como widgets) se dejan para el final del proyecto. Por ahora, todo debe funcionar en Expo Go.*