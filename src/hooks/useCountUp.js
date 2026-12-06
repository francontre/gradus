// src/hooks/useCountUp.js
//
// Devuelve un número que "sube o baja" suavemente hasta `target`.
// Vive en un hook para que SOLO se vuelva a dibujar el componente que lo muestra,
// y no toda la pantalla (antes el contador estaba en el Dashboard entero y lo
// repintaba ~25 veces por cada nota guardada).

import { useEffect, useRef, useState } from 'react';
import { isReduceMotion } from '../utils/motion';

const TICK_MS = 16;

export default function useCountUp(target, duration = 400) {
  const [shown, setShown] = useState(target);
  const [prevTarget, setPrevTarget] = useState(target);

  // Si el valor aparece o desaparece (null), se salta sin animar.
  if (target !== prevTarget) {
    setPrevTarget(target);
    if (target === null || prevTarget === null) setShown(target);
  }

  // Último valor mostrado, para que una animación interrumpida arranque desde ahí.
  const shownRef = useRef(shown);
  useEffect(() => {
    shownRef.current = shown;
  });

  useEffect(() => {
    if (target === null) return undefined;
    const from = shownRef.current;
    if (from === null || from === target) return undefined;

    const diff = target - from;
    const span = isReduceMotion() ? 0 : duration; // sin animación si el usuario pidió reducir movimiento
    const startTime = Date.now();
    const timer = setInterval(() => {
      const t = span === 0 ? 1 : Math.min((Date.now() - startTime) / span, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cúbico
      setShown(t >= 1 ? target : parseFloat((from + diff * eased).toFixed(2)));
      if (t >= 1) clearInterval(timer);
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [target, duration]);

  return target === null ? null : shown;
}
