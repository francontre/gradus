import AsyncStorage from '@react-native-async-storage/async-storage';
import { validateBackup, restoreFromBackup, PRE_RESTORE_KEY } from '../src/utils/backupRestore';

const goodBackup = () => ({
  version: '1.0',
  profile: { name: 'Ana', scale: '10' },
  subjects: [
    { id: 's1', name: 'Mates', grade: 7.5, parts: [{ name: 'Examen', grade: 7.5, weight: 100 }] },
    { name: 'Lengua', grade: null, parts: [] },
  ],
});

describe('validateBackup', () => {
  it('acepta una copia correcta', () => {
    expect(validateBackup(goodBackup())).toEqual({ ok: true });
  });

  it.each([
    ['null', null],
    ['un número', 5],
    ['una lista', []],
    ['sin perfil', { subjects: [] }],
    ['perfil que no es objeto', { profile: 'x', subjects: [] }],
    ['sin asignaturas', { profile: {} }],
    ['asignaturas que no son lista', { profile: {}, subjects: {} }],
    ['asignatura que no es objeto', { profile: {}, subjects: [3] }],
    ['asignatura sin nombre', { profile: {}, subjects: [{ name: '  ', parts: [] }] }],
    ['asignatura sin partes', { profile: {}, subjects: [{ name: 'A' }] }],
    ['partes dañadas', { profile: {}, subjects: [{ name: 'A', parts: [1] }] }],
    ['nota inválida', { profile: {}, subjects: [{ name: 'A', parts: [], grade: 'diez' }] }],
    ['nota infinita', { profile: {}, subjects: [{ name: 'A', parts: [], grade: Infinity }] }],
  ])('rechaza: %s', (_label, backup) => {
    const r = validateBackup(backup);
    expect(r.ok).toBe(false);
    expect(typeof r.error).toBe('string');
  });
});

describe('restoreFromBackup', () => {
  let errorSpy;
  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => errorSpy.mockRestore());

  const seedOldData = async () => {
    await AsyncStorage.setItem('userProfile', JSON.stringify({ name: 'Viejo' }));
    await AsyncStorage.setItem(
      'subjects',
      JSON.stringify([{ id: 'x', name: 'Antigua', parts: [] }]),
    );
    await AsyncStorage.setItem('weeklyGoal', JSON.stringify(9));
  };

  it('sustituye los datos por los de la copia y quita el resto', async () => {
    await seedOldData();
    const result = await restoreFromBackup(goodBackup());

    expect(result.profile.name).toBe('Ana');
    expect(result.subjects).toHaveLength(2);
    expect(result.subjects[1].id).toBeTruthy(); // se le asigna id si faltaba
    expect(JSON.parse(await AsyncStorage.getItem('userProfile')).name).toBe('Ana');
    expect(JSON.parse(await AsyncStorage.getItem('subjects'))).toHaveLength(2);
    expect(await AsyncStorage.getItem('weeklyGoal')).toBeNull();
  });

  it('guarda una foto de los datos anteriores', async () => {
    await seedOldData();
    await restoreFromBackup(goodBackup());
    const snapshot = JSON.parse(await AsyncStorage.getItem(PRE_RESTORE_KEY));
    const profileEntry = snapshot.find(([k]) => k === 'userProfile');
    expect(JSON.parse(profileEntry[1]).name).toBe('Viejo');
  });

  it('con una copia inválida no toca nada', async () => {
    await seedOldData();
    await expect(restoreFromBackup({ profile: {}, subjects: 'mal' })).rejects.toThrow();
    expect(JSON.parse(await AsyncStorage.getItem('userProfile')).name).toBe('Viejo');
    expect(JSON.parse(await AsyncStorage.getItem('weeklyGoal'))).toBe(9);
    expect(await AsyncStorage.getItem(PRE_RESTORE_KEY)).toBeNull();
  });

  it('si falla al escribir, vuelve a poner los datos de antes', async () => {
    await seedOldData();
    AsyncStorage.multiSet.mockImplementationOnce(() => Promise.reject(new Error('disco lleno')));
    await expect(restoreFromBackup(goodBackup())).rejects.toThrow(/vuelto a poner/);

    expect(JSON.parse(await AsyncStorage.getItem('userProfile')).name).toBe('Viejo');
    expect(JSON.parse(await AsyncStorage.getItem('subjects'))[0].name).toBe('Antigua');
    expect(JSON.parse(await AsyncStorage.getItem('weeklyGoal'))).toBe(9);
  });

  it('si falla al borrar el resto, también vuelve atrás', async () => {
    await seedOldData();
    AsyncStorage.multiRemove.mockImplementationOnce(() => Promise.reject(new Error('fallo')));
    await expect(restoreFromBackup(goodBackup())).rejects.toThrow();

    expect(JSON.parse(await AsyncStorage.getItem('userProfile')).name).toBe('Viejo');
    expect(JSON.parse(await AsyncStorage.getItem('weeklyGoal'))).toBe(9);
  });

  it('si ni siquiera se puede leer lo actual, no escribe nada', async () => {
    await seedOldData();
    AsyncStorage.multiGet.mockImplementationOnce(() => Promise.reject(new Error('fallo')));
    await expect(restoreFromBackup(goodBackup())).rejects.toThrow(/no se han tocado/);
    expect(JSON.parse(await AsyncStorage.getItem('userProfile')).name).toBe('Viejo');
  });

  it('rechaza partes con peso o nota que no son números', () => {
    const weird = (part) => ({ profile: {}, subjects: [{ name: 'A', parts: [part] }] });
    expect(validateBackup(weird({ name: 'E', weight: '50', grade: 7 })).ok).toBe(false);
    expect(validateBackup(weird({ name: 'E', weight: 50, grade: '7' })).ok).toBe(false);
    expect(validateBackup(weird({ name: 'E', weight: 50, grade: null })).ok).toBe(true);
  });
});
