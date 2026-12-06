import { renderHook, act } from '@testing-library/react-native';
import useCountUp from '../src/hooks/useCountUp';

describe('useCountUp', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const advance = async (ms) => {
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
  };

  it('empieza mostrando el valor inicial', async () => {
    const { result } = await renderHook(() => useCountUp(7));
    expect(result.current).toBe(7);
  });

  it('al cambiar, sube poco a poco y termina exactamente en el valor nuevo', async () => {
    const { result, rerender } = await renderHook(({ v }) => useCountUp(v), {
      initialProps: { v: 5 },
    });
    await rerender({ v: 8 });
    await advance(100);
    expect(result.current).toBeGreaterThan(5);
    expect(result.current).toBeLessThan(8);
    await advance(500);
    expect(result.current).toBe(8);
  });

  it('también baja', async () => {
    const { result, rerender } = await renderHook(({ v }) => useCountUp(v), {
      initialProps: { v: 9 },
    });
    await rerender({ v: 6.5 });
    await advance(600);
    expect(result.current).toBe(6.5);
  });

  it('si cambia a mitad de camino, parte desde lo que se estaba mostrando', async () => {
    const { result, rerender } = await renderHook(({ v }) => useCountUp(v), {
      initialProps: { v: 0 },
    });
    await rerender({ v: 10 });
    await advance(150);
    const mid = result.current;
    expect(mid).toBeGreaterThan(0);
    await rerender({ v: 0 });
    await advance(16);
    expect(result.current).toBeLessThanOrEqual(mid); // no salta de golpe
    await advance(600);
    expect(result.current).toBe(0);
  });

  it('null se muestra como null y al volver un número no anima ni se queda atascado', async () => {
    const { result, rerender } = await renderHook(({ v }) => useCountUp(v), {
      initialProps: { v: 5 },
    });
    await rerender({ v: null });
    expect(result.current).toBeNull();
    await rerender({ v: 7 });
    expect(result.current).toBe(7);
  });
});
