import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  runMigrations,
  getLastMigrationBackup,
  CURRENT_VERSION,
  BACKUP_KEY,
} from '../src/utils/migrations';
import { resetStorageAlerts } from '../src/hooks/useStorage';

const VERSION_KEY = '@gradus_schema_version';
const oldSubjects = [{ id: 'a', name: 'Mates', parts: [{ name: 'Examen', weight: 100 }] }];

describe('runMigrations', () => {
  let errorSpy;
  let logSpy;
  let alertSpy;
  beforeEach(() => {
    resetStorageAlerts();
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => {
    errorSpy.mockRestore();
    logSpy.mockRestore();
    alertSpy.mockRestore();
  });

  it('migra, guarda la versión y deja copia con el texto original', async () => {
    const original = JSON.stringify(oldSubjects);
    await AsyncStorage.setItem('subjects', original);

    const result = await runMigrations();

    expect(result).toEqual({ ok: true, from: 1, to: CURRENT_VERSION });
    const migrated = JSON.parse(await AsyncStorage.getItem('subjects'));
    expect(migrated[0].archived).toBe(false);
    expect(migrated[0].parts[0].grade).toBeNull();
    expect(await AsyncStorage.getItem(VERSION_KEY)).toBe(String(CURRENT_VERSION));
    const backup = await getLastMigrationBackup();
    expect(backup.data.subjects).toBe(original);
  });

  it('si no se puede hacer la copia, no migra ni marca la versión', async () => {
    await AsyncStorage.setItem('subjects', JSON.stringify(oldSubjects));
    AsyncStorage.setItem.mockImplementationOnce(() => Promise.reject(new Error('sin espacio')));

    const result = await runMigrations();

    expect(result.ok).toBe(false);
    expect(await AsyncStorage.getItem(VERSION_KEY)).toBeNull();
    expect(JSON.parse(await AsyncStorage.getItem('subjects'))).toEqual(oldSubjects);
    expect(await AsyncStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  it('si falla al guardar el resultado, NO marca la versión como hecha', async () => {
    await AsyncStorage.setItem('subjects', JSON.stringify(oldSubjects));
    // 1ª escritura = copia de seguridad (pasa); 2ª = guardar subjects migrados (falla)
    const realSetItem = AsyncStorage.setItem.getMockImplementation();
    AsyncStorage.setItem
      .mockImplementationOnce(realSetItem)
      .mockImplementationOnce(() => Promise.reject(new Error('disco lleno')));

    const result = await runMigrations();

    expect(result.ok).toBe(false);
    expect(await AsyncStorage.getItem(VERSION_KEY)).toBeNull();
    expect(JSON.parse(await AsyncStorage.getItem('subjects'))).toEqual(oldSubjects);

    // En el siguiente arranque se reintenta y funciona
    const retry = await runMigrations();
    expect(retry.ok).toBe(true);
    expect(await AsyncStorage.getItem(VERSION_KEY)).toBe(String(CURRENT_VERSION));
  });

  it('con datos dañados no los sobrescribe con una lista vacía', async () => {
    await AsyncStorage.setItem('subjects', '{roto');

    await runMigrations();

    expect(await AsyncStorage.getItem('subjects')).toBe('{roto');
  });

  it('sin datos no inventa nada y marca la versión', async () => {
    const result = await runMigrations();
    expect(result.ok).toBe(true);
    expect(await AsyncStorage.getItem('subjects')).toBeNull();
    expect(await AsyncStorage.getItem(VERSION_KEY)).toBe(String(CURRENT_VERSION));
  });

  it('si ya está al día no toca nada', async () => {
    await AsyncStorage.setItem(VERSION_KEY, String(CURRENT_VERSION));
    await AsyncStorage.setItem('subjects', JSON.stringify(oldSubjects));
    const result = await runMigrations();
    expect(result).toEqual({ ok: true, from: CURRENT_VERSION, to: CURRENT_VERSION });
    expect(await AsyncStorage.getItem(BACKUP_KEY)).toBeNull();
  });
});
