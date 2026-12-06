import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveData, loadData, resetStorageAlerts, CORRUPT_PREFIX } from '../src/hooks/useStorage';

describe('useStorage', () => {
  let alertSpy;
  let errorSpy;

  beforeEach(() => {
    resetStorageAlerts();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it('guarda y lee un dato normal sin avisos', async () => {
    expect(await saveData('k', { a: 1 })).toBe(true);
    expect(await loadData('k')).toEqual({ a: 1 });
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('si guardar falla, devuelve false y avisa al usuario', async () => {
    AsyncStorage.setItem.mockImplementationOnce(() => Promise.reject(new Error('disco lleno')));
    expect(await saveData('k', { a: 1 })).toBe(false);
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe('No se pudo guardar');
  });

  it('no repite el aviso si fallan varios guardados seguidos', async () => {
    const fail = () => Promise.reject(new Error('disco lleno'));
    AsyncStorage.setItem
      .mockImplementationOnce(fail)
      .mockImplementationOnce(fail)
      .mockImplementationOnce(fail);
    await saveData('a', 1);
    await saveData('b', 2);
    await saveData('c', 3);
    expect(alertSpy).toHaveBeenCalledTimes(1);
  });

  it('si el dato está dañado: guarda una copia, avisa y devuelve null', async () => {
    await AsyncStorage.setItem('subjects', '{esto no es json');
    const result = await loadData('subjects');
    expect(result).toBeNull();
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe('Datos dañados');

    const keys = await AsyncStorage.getAllKeys();
    const copyKey = keys.find((k) => k.startsWith(`${CORRUPT_PREFIX}subjects_`));
    expect(copyKey).toBeDefined();
    expect(await AsyncStorage.getItem(copyKey)).toBe('{esto no es json');
  });

  it('si no se puede leer, devuelve null y avisa', async () => {
    AsyncStorage.getItem.mockImplementationOnce(() => Promise.reject(new Error('fallo')));
    expect(await loadData('k')).toBeNull();
    expect(alertSpy).toHaveBeenCalledTimes(1);
  });

  it('un dato que no existe devuelve null sin avisar', async () => {
    expect(await loadData('no-existe')).toBeNull();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('si una clave no se pudo leer, NO se escribe encima hasta que se lea bien', async () => {
    await AsyncStorage.setItem('subjects', JSON.stringify([{ id: 'real' }]));
    AsyncStorage.getItem.mockImplementationOnce(() => Promise.reject(new Error('fallo')));
    expect(await loadData('subjects')).toBeNull();

    expect(await saveData('subjects', [])).toBe(false); // protegido
    expect(JSON.parse(await AsyncStorage.getItem('subjects'))).toEqual([{ id: 'real' }]);

    // al volver a leerse bien, se puede guardar otra vez
    expect(await loadData('subjects')).toEqual([{ id: 'real' }]);
    expect(await saveData('subjects', [{ id: 'nuevo' }])).toBe(true);
  });

  it('un dato dañado deja UNA sola copia aunque se abra la app varias veces', async () => {
    await AsyncStorage.setItem('subjects', '{roto');
    await loadData('subjects');
    await loadData('subjects');
    await loadData('subjects');
    const copies = (await AsyncStorage.getAllKeys()).filter((k) =>
      k.startsWith(CORRUPT_PREFIX + 'subjects_'),
    );
    expect(copies).toHaveLength(1);
  });
});
