import { Animated, LayoutAnimation } from 'react-native';
import {
  animTiming,
  animSpring,
  animateLayout,
  isReduceMotion,
  setReduceMotionForTests,
} from '../src/utils/motion';

describe('motion: respetar "Reducir movimiento"', () => {
  let timingSpy;
  let springSpy;
  let layoutSpy;

  beforeEach(() => {
    timingSpy = jest.spyOn(Animated, 'timing');
    springSpy = jest.spyOn(Animated, 'spring');
    layoutSpy = jest.spyOn(LayoutAnimation, 'configureNext').mockImplementation(() => {});
  });
  afterEach(() => {
    setReduceMotionForTests(false);
    jest.restoreAllMocks();
  });

  const value = () => new Animated.Value(0);

  it('por defecto anima con normalidad', () => {
    expect(isReduceMotion()).toBe(false);
    animTiming(value(), { toValue: 1, duration: 300, delay: 50, useNativeDriver: true });
    expect(timingSpy.mock.calls[0][1]).toMatchObject({ duration: 300, delay: 50 });

    animSpring(value(), { toValue: 1, damping: 6, stiffness: 200, useNativeDriver: true });
    expect(springSpy).toHaveBeenCalledTimes(1);

    animateLayout({ duration: 200 });
    expect(layoutSpy).toHaveBeenCalledTimes(1);
  });

  it('con reducir movimiento, timing dura 0 y sin retraso', () => {
    setReduceMotionForTests(true);
    animTiming(value(), { toValue: 1, duration: 300, delay: 50, useNativeDriver: true });
    expect(timingSpy.mock.calls[0][1]).toMatchObject({
      toValue: 1,
      duration: 0,
      delay: 0,
      useNativeDriver: true,
    });
  });

  it('con reducir movimiento, un spring se convierte en un salto instantáneo', () => {
    setReduceMotionForTests(true);
    animSpring(value(), { toValue: 1.14, damping: 6, stiffness: 250, useNativeDriver: true });
    expect(springSpy).not.toHaveBeenCalled();
    expect(timingSpy.mock.calls[0][1]).toEqual({
      toValue: 1.14,
      duration: 0,
      useNativeDriver: true,
    });
  });

  it('con reducir movimiento, no se animan los cambios de diseño', () => {
    setReduceMotionForTests(true);
    animateLayout({ duration: 200 });
    expect(layoutSpy).not.toHaveBeenCalled();
  });

  it('la animación reducida termina al instante en el valor final', async () => {
    setReduceMotionForTests(true);
    const v = new Animated.Value(0);
    await new Promise((resolve) =>
      animTiming(v, { toValue: 5, duration: 1000, useNativeDriver: false }).start(resolve),
    );
    expect(v.__getValue()).toBe(5);
  });
});
