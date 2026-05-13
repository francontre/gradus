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
Fases 1 a 3 **COMPLETADAS**:
- `src/theme/`: Colores y tipografía base.
- `src/navigation/AppNavigator.js`: Redirección condicional (Onboarding vs Dashboard).
- `src/screens/`: Onboarding, Dashboard y AddSubjectScreen funcionales.
- `src/context/AppContext.js`: Memoria global.

## 🎯 Objetivo Inmediato: Roadmap v2 - MEJORA A
Estamos implementando iterativamente la "Mejora A":
1. **Barra de búsqueda** en el Dashboard.
2. **Checkbox "Optativa"** en la creación/edición de asignatura (las optativas se excluyen del cálculo de la media global).
3. **Sistema de Archivado** (añadir campo `isArchived: boolean` en la asignatura).
4. **Filtros en el Dashboard:** Pestañas visuales para "Todas / Activas / Archivadas".

## 💻 Comandos Frecuentes
- Iniciar la app: `npx expo start --clear` (o con `--tunnel` si es necesario).
- *Nota: Las builds nativas (EAS) o funciones que requieran código nativo estricto (como widgets) se dejan para el final del proyecto. Por ahora, todo debe funcionar en Expo Go.*