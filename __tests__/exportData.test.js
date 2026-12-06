import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import {
  importBackup,
  exportBackup,
  parseCSV,
  formatExamDate,
  daysUntil,
} from '../src/utils/exportData';

// Simula que el usuario elige un archivo con este contenido.
const pickFile = (content) => {
  DocumentPicker.getDocumentAsync.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///mock/elegido' }],
  });
  global.fetch = jest.fn(() => Promise.resolve({ text: () => Promise.resolve(content) }));
};

const validBackup = {
  version: '1.0',
  profile: { name: 'Ana' },
  subjects: [{ name: 'Mates', parts: [], grade: null }],
};

describe('importBackup', () => {
  it('si el usuario cancela, devuelve canceled', async () => {
    DocumentPicker.getDocumentAsync.mockResolvedValueOnce({ canceled: true, assets: [] });
    expect(await importBackup()).toEqual({ success: false, canceled: true });
  });

  it('acepta una copia válida', async () => {
    pickFile(JSON.stringify(validBackup));
    const r = await importBackup();
    expect(r.success).toBe(true);
    expect(r.data.profile.name).toBe('Ana');
  });

  it('un archivo que no es JSON da un mensaje claro', async () => {
    pickFile('esto no es json {');
    const r = await importBackup();
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/no es una copia de Gradus/);
  });

  it('una copia con asignaturas dañadas se rechaza', async () => {
    pickFile(JSON.stringify({ profile: {}, subjects: [{ parts: [] }] }));
    const r = await importBackup();
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/nombre/);
  });
});

describe('exportBackup', () => {
  it('crea el archivo y abre el menú de compartir', async () => {
    const r = await exportBackup({ name: 'Ana' }, []);
    expect(r).toEqual({ success: true });
    expect(Sharing.shareAsync).toHaveBeenCalled();
  });

  it('si compartir no está disponible, devuelve error en vez de lanzar', async () => {
    Sharing.isAvailableAsync.mockResolvedValueOnce(false);
    const r = await exportBackup({ name: 'Ana' }, []);
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/no disponible/i);
  });
});

describe('parseCSV', () => {
  const header = 'nombre;objetivo;bloque;color;parte1;peso1;parte2;peso2';

  it('lee asignaturas con partes y separador ;', async () => {
    pickFile(`${header}\nMates;8;1;#FF0000;Examen;60;Trabajo;40`);
    const r = await parseCSV();
    expect(r.success).toBe(true);
    expect(r.subjects).toHaveLength(1);
    const s = r.subjects[0];
    expect(s).toMatchObject({ name: 'Mates', objective: 8, block: 1, color: '#FF0000' });
    expect(s.parts.map((p) => p.weight)).toEqual([60, 40]);
    expect(s.parts[0].grade).toBeNull();
  });

  it('también acepta comas', async () => {
    pickFile(`${header}\nLengua,7,2,,Examen,100`);
    const r = await parseCSV();
    expect(r.subjects[0]).toMatchObject({ name: 'Lengua', block: 2 });
    expect(r.subjects[0].color).toBeTruthy(); // color por defecto
  });

  it('normaliza los pesos si no suman 100', async () => {
    pickFile(`${header}\nFísica;7;1;;A;1;B;1`);
    const r = await parseCSV();
    expect(r.subjects[0].parts.map((p) => p.weight)).toEqual([50, 50]);
  });

  it('ignora filas inválidas y avisa si no queda ninguna', async () => {
    pickFile(`${header}\n;8;1;;A;100\nSinPartes;8;1;\nMalObjetivo;x;1;;A;100`);
    const r = await parseCSV();
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/No se encontraron asignaturas válidas/);
  });

  it('solo cabecera = error', async () => {
    pickFile(header);
    const r = await parseCSV();
    expect(r.success).toBe(false);
  });
});

describe('fechas', () => {
  afterEach(() => jest.useRealTimers());

  it('formatExamDate', () => {
    expect(formatExamDate('2026-06-05')).toBe('5 jun 2026');
    expect(formatExamDate('')).toBe('');
    expect(formatExamDate(null)).toBe('');
  });

  it('daysUntil cuenta días de calendario', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-06-10T15:30:00'));
    expect(daysUntil('2026-06-10')).toBe(0);
    expect(daysUntil('2026-06-13')).toBe(3);
    expect(daysUntil('2026-06-08')).toBe(-2);
    expect(daysUntil(null)).toBeNull();
  });
});
