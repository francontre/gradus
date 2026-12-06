import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppProvider, useApp } from '../src/context/AppContext';

jest.mock('../src/utils/notifications', () => ({
  scheduleExamNotification: jest.fn(
    () => new Promise((resolve) => setTimeout(() => resolve('notif-1'), 30)),
  ),
  cancelNotification: jest.fn(() => Promise.resolve()),
  cancelAllNotifications: jest.fn(() => Promise.resolve()),
}));

const wrapper = ({ children }) => <AppProvider>{children}</AppProvider>;

const subject = (id, name) => ({
  id,
  name,
  block: 1,
  archived: false,
  parts: [{ name: 'Examen', weight: 100, grade: null }],
});

describe('AppContext: cambios simultáneos', () => {
  let logSpy;
  beforeEach(() => {
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => logSpy.mockRestore());

  const setup = async () => {
    await AsyncStorage.setItem('@gradus_schema_version', '2');
    await AsyncStorage.setItem(
      'userProfile',
      JSON.stringify({ name: 'Ana', level: 'universidad' }),
    );
    await AsyncStorage.setItem('subjects', JSON.stringify([subject('s1', 'Mates')]));
    const hook = await renderHook(() => useApp(), { wrapper });
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    return hook;
  };

  it('añadir una asignatura mientras se guarda una nota no pierde ninguno de los dos cambios', async () => {
    const { result } = await setup();

    const withExam = {
      ...subject('s2', 'Lengua'),
      parts: [{ name: 'Final', weight: 100, grade: null, examDate: '2099-01-01' }],
    };

    await act(async () => {
      // addSubject espera a programar el aviso (30 ms); updateGrade termina antes
      const adding = result.current.addSubject(withExam);
      const grading = result.current.updateGrade('s1', 0, '8', 'bien');
      await Promise.all([adding, grading]);
    });

    const saved = JSON.parse(await AsyncStorage.getItem('subjects'));
    expect(saved.map((s) => s.name).sort()).toEqual(['Lengua', 'Mates']);
    expect(saved.find((s) => s.id === 's1').parts[0].grade).toBe(8);
    expect(result.current.subjects).toHaveLength(2);
    expect(result.current.subjects.find((s) => s.id === 's1').parts[0].grade).toBe(8);
  });

  it('dos notas seguidas sin esperar no se pisan', async () => {
    const { result } = await setup();
    await act(async () => {
      await result.current.addSubject(subject('s3', 'Física'));
    });

    await act(async () => {
      const a = result.current.updateGrade('s1', 0, '5');
      const b = result.current.updateGrade('s3', 0, '9');
      await Promise.all([a, b]);
    });

    const saved = JSON.parse(await AsyncStorage.getItem('subjects'));
    expect(saved.find((s) => s.id === 's1').parts[0].grade).toBe(5);
    expect(saved.find((s) => s.id === 's3').parts[0].grade).toBe(9);
  });
});

describe('AppContext: logros', () => {
  let logSpy;
  beforeEach(() => {
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => logSpy.mockRestore());

  const setupWith = async (subjects) => {
    await AsyncStorage.setItem('@gradus_schema_version', '2');
    await AsyncStorage.setItem(
      'userProfile',
      JSON.stringify({ name: 'Ana', level: 'universidad' }),
    );
    await AsyncStorage.setItem('subjects', JSON.stringify(subjects));
    const hook = await renderHook(() => useApp(), { wrapper });
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    return hook;
  };

  const unlockedWrites = () =>
    AsyncStorage.setItem.mock.calls.filter(([key]) => key === 'unlockedAchievements').length;

  it('calcula y guarda los logros al arrancar, y solo vuelve a guardar si cambian', async () => {
    AsyncStorage.setItem.mockClear();
    const { result } = await setupWith([subject('s1', 'Mates')]);
    await waitFor(() => expect(unlockedWrites()).toBe(1));
    expect(result.current.unlockedIds).toContain('first_subject');

    // Cambio que NO altera los logros: no debe escribir de nuevo
    await act(async () => {
      await result.current.updateSubject('s1', { notes: 'apuntes' });
    });
    expect(unlockedWrites()).toBe(1);

    // Cambio que SÍ desbloquea uno nuevo (primera nota): escribe otra vez
    await act(async () => {
      await result.current.updateGrade('s1', 0, '6');
    });
    await waitFor(() => expect(unlockedWrites()).toBe(2));
    expect(result.current.unlockedIds).toContain('first_grade');
  });

  it('tras restaurar una copia, los logros se recalculan y se guardan', async () => {
    const { result } = await setupWith([subject('s1', 'Mates')]);
    await waitFor(() => expect(result.current.unlockedIds).toContain('first_subject'));
    AsyncStorage.setItem.mockClear();

    await act(async () => {
      await result.current.restoreBackup({
        profile: { name: 'Ana' },
        subjects: [subject('s9', 'Física')],
      });
    });

    await waitFor(() => expect(result.current.unlockedIds).toContain('first_subject'));
    await waitFor(() => expect(unlockedWrites()).toBeGreaterThanOrEqual(1));
    expect(JSON.parse(await AsyncStorage.getItem('unlockedAchievements'))).toContain(
      'first_subject',
    );
  });
});
