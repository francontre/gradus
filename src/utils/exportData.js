// src/utils/exportData.js

import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import { File, Paths } from 'expo-file-system/next';
import { validateBackup } from './backupRestore';
const BACKUP_VERSION = '1.0';

// ─── BACKUP JSON ─────────────────────────────────────────────────────────────

export const exportBackup = async (profile, subjects) => {
  try {
    const backup = {
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      profile,
      subjects,
    };
    const json = JSON.stringify(backup, null, 2);
    const file = new File(
      Paths.cache,
      `gradus_backup_${new Date().toISOString().split('T')[0]}.json`,
    );
    if (file.exists) await file.delete();
    await file.create();
    await file.write(json);
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) throw new Error('Compartir no disponible.');
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Guardar backup de Gradus',
      UTI: 'public.json',
    });
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const importBackup = async () => {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled) return { success: false, canceled: true };
    const content = await (await fetch(result.assets[0].uri)).text();
    let backup;
    try {
      backup = JSON.parse(content);
    } catch {
      throw new Error('El archivo no es una copia de Gradus (no se puede leer).');
    }
    const check = validateBackup(backup);
    if (!check.ok) throw new Error(check.error);
    return { success: true, data: backup };
  } catch (e) {
    return { success: false, error: e.message };
  }
};
// ─── EXPORTAR PDF PREMIUM ────────────────────────────────────────────────────

export const exportPDF = async (profile, subjects, passGrade = 5) => {
  try {
    const allActive = subjects.filter((s) => !s.archived);
    const dateStr = new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    // ── Calcular datos por asignatura ──
    const subjectRows = allActive.map((s) => {
      const gradedParts = s.parts.filter((p) => p.grade !== null);
      const totalWeight = gradedParts.reduce((acc, p) => acc + p.weight, 0);
      const grade =
        gradedParts.length > 0 && totalWeight > 0
          ? gradedParts.reduce((acc, p) => acc + p.grade * (p.weight / 100), 0) /
            (totalWeight / 100)
          : null;
      const passed = grade !== null && grade >= passGrade;
      const color = grade === null ? '#555' : passed ? '#4ADE80' : '#F87171';
      const pct = grade !== null ? Math.min((grade / 10) * 100, 100) : 0;
      const subColor = s.color || '#C8C6F0';

      const partsHTML = s.parts
        .map(
          (p) => `
        <div style="display:flex;justify-content:space-between;align-items:center;
                    padding:5px 0;border-bottom:1px solid #1E1E24;">
          <span style="font-size:11px;color:#888">${p.name} · ${p.weight}%</span>
          <span style="font-size:12px;font-weight:600;color:${
            p.grade !== null ? (p.grade >= passGrade ? '#4ADE80' : '#F87171') : '#555'
          }">${p.grade !== null ? p.grade : '—'}</span>
        </div>`,
        )
        .join('');

      // Barra de progreso inline SVG
      const barW = 200;
      const fillW = (pct / 100) * barW;
      const barSVG = `<svg width="${barW}" height="4" style="border-radius:2px;overflow:hidden">
        <rect width="${barW}" height="4" fill="#1E1E24" rx="2"/>
        <rect width="${fillW}" height="4" fill="${color}" rx="2"/>
      </svg>`;

      return `
        <div style="background:#111115;border-radius:14px;padding:16px 18px;
                    margin-bottom:10px;border-left:3px solid ${subColor};
                    page-break-inside:avoid;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px">
            <div>
              <div style="font-size:15px;font-weight:600;color:#EFEFE9;margin-bottom:3px">${s.name}</div>
              <div style="font-size:10px;color:#555;letter-spacing:.5px">
                OBJ ${s.objective} &nbsp;·&nbsp; BLOQUE ${s.block}${s.optional ? ' &nbsp;·&nbsp; OPTATIVA' : ''}
              </div>
            </div>
            <div style="text-align:right">
              <div style="font-size:28px;font-weight:700;letter-spacing:-1px;color:${color};line-height:1">
                ${grade !== null ? grade.toFixed(2) : '—'}
              </div>
              <div style="font-size:10px;margin-top:4px;color:${color};font-weight:600">
                ${grade === null ? '' : passed ? '✓ APROBADO' : '✗ SUSPENSO'}
              </div>
            </div>
          </div>
          ${barSVG}
          <div style="margin-top:12px">${partsHTML}</div>
        </div>`;
    });

    // ── Resumen global ──
    const graded = allActive.filter((s) => {
      const gp = s.parts.filter((p) => p.grade !== null);
      return gp.length > 0;
    });
    const totalAvg =
      graded.length > 0
        ? graded.reduce((acc, s) => {
            const gp = s.parts.filter((p) => p.grade !== null);
            const tw = gp.reduce((a, p) => a + p.weight, 0);
            const g =
              tw > 0 ? gp.reduce((a, p) => a + p.grade * (p.weight / 100), 0) / (tw / 100) : 0;
            return acc + g;
          }, 0) / graded.length
        : null;
    const passed = allActive.filter((s) => {
      const gp = s.parts.filter((p) => p.grade !== null);
      const tw = gp.reduce((a, p) => a + p.weight, 0);
      const g = tw > 0 ? gp.reduce((a, p) => a + p.grade * (p.weight / 100), 0) / (tw / 100) : null;
      return g !== null && g >= passGrade;
    }).length;
    const avgColor = totalAvg !== null ? (totalAvg >= passGrade ? '#4ADE80' : '#F87171') : '#555';

    // ── Gráfica de barras SVG por bloque ──
    const blocks = [...new Set(allActive.map((s) => s.block))].sort();
    const blockBars = blocks.map((b) => {
      const bSubs = allActive.filter((s) => s.block === b && !s.optional);
      const bGrade = bSubs.reduce((acc, s) => {
        const gp = s.parts.filter((p) => p.grade !== null);
        const tw = gp.reduce((a, p) => a + p.weight, 0);
        const g =
          tw > 0 ? gp.reduce((a, p) => a + p.grade * (p.weight / 100), 0) / (tw / 100) : null;
        return g !== null ? [...acc, g] : acc;
      }, []);
      const avg = bGrade.length > 0 ? bGrade.reduce((a, g) => a + g, 0) / bGrade.length : null;
      return { block: b, avg };
    });

    const barH = 80;
    const barW2 = 40;
    const gap = 20;
    const svgW = blocks.length * (barW2 + gap) + gap;
    const blockBarsHTML = blockBars
      .map((bb, i) => {
        const h = bb.avg !== null ? Math.max((bb.avg / 10) * barH, 4) : 4;
        const x = gap + i * (barW2 + gap);
        const y = barH - h;
        const col = bb.avg !== null ? (bb.avg >= passGrade ? '#4ADE80' : '#F87171') : '#222';
        const label =
          profile?.blocks === 'semestres'
            ? `S${bb.block}`
            : profile?.blocks === 'cuatrimestres'
              ? `C${bb.block}`
              : profile?.blocks === 'anual'
                ? 'Curso'
                : `T${bb.block}`;
        return `
        <rect x="${x}" y="${y}" width="${barW2}" height="${h}" fill="${col}" rx="4"/>
        <text x="${x + barW2 / 2}" y="${barH + 14}" text-anchor="middle"
              font-size="10" fill="#555">${label}</text>
        ${
          bb.avg !== null
            ? `<text x="${x + barW2 / 2}" y="${y - 5}" text-anchor="middle"
              font-size="9" fill="${col}">${bb.avg.toFixed(1)}</text>`
            : ''
        }`;
      })
      .join('');

    // ── HTML completo ──
    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Expediente Gradus</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
      background: #0C0C0F; color: #EFEFE9;
      padding: 28px 24px; max-width: 680px; margin: 0 auto;
    }
    @media print {
      body { background: white; color: #111; }
    }
  </style>
</head>
<body>

  <!-- Cabecera -->
  <div style="display:flex;justify-content:space-between;align-items:flex-end;
              margin-bottom:28px;padding-bottom:20px;border-bottom:1px solid #1E1E24;">
    <div>
      <div style="font-size:10px;letter-spacing:2px;color:#444;font-weight:600;margin-bottom:10px">
        GRADUS · EXPEDIENTE ACADÉMICO
      </div>
      <div style="font-size:32px;font-weight:700;letter-spacing:-1px;color:#EFEFE9;margin-bottom:6px">
        ${profile?.name || 'Estudiante'}
      </div>
      <div style="font-size:13px;color:#666;text-transform:capitalize">
        ${profile?.level || ''} &nbsp;·&nbsp; ${profile?.blocks || ''} &nbsp;·&nbsp; Escala 0–${profile?.scale === '100' ? '100' : '10'}
      </div>
    </div>
    <div style="text-align:right">
      <div style="font-size:11px;color:#444">${dateStr}</div>
    </div>
  </div>

  <!-- Resumen global -->
  <div style="display:flex;gap:12px;margin-bottom:24px;">
    <div style="flex:1;background:#111115;border-radius:14px;padding:18px;text-align:center;">
      <div style="font-size:10px;letter-spacing:1.5px;color:#444;margin-bottom:8px">MEDIA GLOBAL</div>
      <div style="font-size:40px;font-weight:700;letter-spacing:-2px;color:${avgColor}">
        ${totalAvg !== null ? totalAvg.toFixed(2) : '—'}
      </div>
    </div>
    <div style="flex:1;background:#111115;border-radius:14px;padding:18px;text-align:center;">
      <div style="font-size:10px;letter-spacing:1.5px;color:#444;margin-bottom:8px">APROBADAS</div>
      <div style="font-size:40px;font-weight:700;letter-spacing:-2px;color:#4ADE80">
        ${passed}
      </div>
    </div>
    <div style="flex:1;background:#111115;border-radius:14px;padding:18px;text-align:center;">
      <div style="font-size:10px;letter-spacing:1.5px;color:#444;margin-bottom:8px">TOTAL</div>
      <div style="font-size:40px;font-weight:700;letter-spacing:-2px;color:#EFEFE9">
        ${allActive.length}
      </div>
    </div>
  </div>

  ${
    blocks.length > 1
      ? `
  <!-- Gráfica por bloque -->
  <div style="background:#111115;border-radius:14px;padding:18px;margin-bottom:24px;">
    <div style="font-size:10px;letter-spacing:1.5px;color:#444;margin-bottom:14px">EVOLUCIÓN POR BLOQUE</div>
    <svg width="${svgW}" height="${barH + 24}" style="overflow:visible">
      ${blockBarsHTML}
    </svg>
  </div>`
      : ''
  }

  <!-- Asignaturas -->
  <div style="font-size:10px;letter-spacing:1.5px;color:#444;margin-bottom:12px;font-weight:600">
    ASIGNATURAS
  </div>
  ${subjectRows.join('')}

  <!-- Pie -->
  <div style="margin-top:28px;padding-top:16px;border-top:1px solid #1E1E24;
              display:flex;justify-content:space-between;align-items:center;">
    <div style="font-size:10px;color:#333;letter-spacing:1px">GRADUS</div>
    <div style="font-size:10px;color:#333">${dateStr}</div>
  </div>

</body>
</html>`;

    const { uri } = await Print.printToFileAsync({ html, base64: false });

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) throw new Error('Compartir no disponible en este dispositivo.');

    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Guardar expediente PDF',
      UTI: 'com.adobe.pdf',
    });

    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};
// ─── COMPARTIR HTML PREMIUM ──────────────────────────────────────────────────

export const shareBlockSummary = async (profile, subjects, activeBlock, blockLabel) => {
  try {
    const blockSubjects = subjects.filter((s) => s.block === activeBlock && !s.archived);
    if (blockSubjects.length === 0) throw new Error('No hay asignaturas en este bloque.');

    let totalGraded = 0,
      totalSum = 0;

    const rows = blockSubjects
      .map((subject) => {
        const gradedParts = subject.parts.filter((p) => p.grade !== null);
        const totalWeight = gradedParts.reduce((s, p) => s + p.weight, 0);
        const currentGrade =
          gradedParts.length > 0 && totalWeight > 0
            ? gradedParts.reduce((s, p) => s + p.grade * (p.weight / 100), 0) / (totalWeight / 100)
            : null;

        const gradeStr = currentGrade !== null ? currentGrade.toFixed(2) : '—';
        const passed = currentGrade !== null && currentGrade >= 5;
        const objOk = currentGrade !== null && currentGrade >= subject.objective;
        const color = currentGrade === null ? '#888' : passed ? '#4ADE80' : '#F87171';
        const status = currentGrade === null ? '' : objOk ? 'OBJ' : passed ? 'APR' : 'SUS';
        const statusBg =
          status === 'OBJ'
            ? '#1D9E75'
            : status === 'APR'
              ? '#166534'
              : status === 'SUS'
                ? '#7f1d1d'
                : 'transparent';

        if (currentGrade !== null) {
          totalGraded++;
          totalSum += currentGrade;
        }

        const partsHtml = gradedParts
          .map(
            (p) =>
              `<tr><td style="padding:6px 12px;color:#888;font-size:12px">${p.name}</td><td style="padding:6px 12px;color:#ccc;text-align:right;font-size:12px">${p.grade}</td><td style="padding:6px 12px;color:#666;text-align:right;font-size:12px">${p.weight}%</td></tr>`,
          )
          .join('');

        const subjectColor = subject.color || '#C8C6F0';

        return `
        <div style="background:#161618;border-radius:12px;padding:16px;margin-bottom:12px;border-left:3px solid ${subjectColor}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <span style="font-size:16px;font-weight:600;color:#EFEFE9">${subject.name}</span>
            <div style="display:flex;align-items:center;gap:8px">
              ${status ? `<span style="background:${statusBg};color:#fff;font-size:10px;font-weight:700;padding:3px 8px;border-radius:6px;letter-spacing:.5px">${status}</span>` : ''}
              <span style="font-size:24px;font-weight:700;color:${color}">${gradeStr}</span>
            </div>
          </div>
          <div style="font-size:11px;color:#555;margin-bottom:8px">Objetivo: ${subject.objective}</div>
          ${
            gradedParts.length > 0
              ? `
            <table style="width:100%;border-collapse:collapse;border-top:1px solid #222">
              ${partsHtml}
            </table>`
              : '<div style="font-size:12px;color:#555;margin-top:4px">Sin notas</div>'
          }
        </div>`;
      })
      .join('');

    const avg = totalGraded > 0 ? (totalSum / totalGraded).toFixed(2) : '—';
    const avgColor = totalGraded > 0 && totalSum / totalGraded >= 5 ? '#4ADE80' : '#F87171';
    const dateStr = new Date().toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Gradus — Informe de notas</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0C0C0F; color: #EFEFE9; padding: 24px; max-width: 600px; margin: 0 auto; }
    @media print { body { background: white; color: black; } }
  </style>
</head>
<body>
  <!-- Cabecera -->
  <div style="margin-bottom:28px">
    <div style="font-size:11px;letter-spacing:1.5px;color:#555;font-weight:600;margin-bottom:8px">GRADUS · INFORME DE NOTAS</div>
    <div style="font-size:28px;font-weight:700;letter-spacing:-0.5px;color:#EFEFE9;margin-bottom:4px">${profile?.name || 'Estudiante'}</div>
    <div style="font-size:14px;color:#777">${profile?.level || ''} &nbsp;·&nbsp; ${blockLabel} ${activeBlock} &nbsp;·&nbsp; ${dateStr}</div>
  </div>

  <!-- Media -->
  <div style="background:#161618;border-radius:16px;padding:20px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center">
    <div>
      <div style="font-size:10px;letter-spacing:1.5px;color:#555;font-weight:600;margin-bottom:6px">MEDIA DEL BLOQUE</div>
      <div style="font-size:44px;font-weight:700;letter-spacing:-2px;color:${avgColor}">${avg}</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:13px;color:#666">${totalGraded} asignatura${totalGraded !== 1 ? 's' : ''} con notas</div>
      <div style="font-size:13px;color:#666;margin-top:4px">${blockSubjects.length} asignatura${blockSubjects.length !== 1 ? 's' : ''} en total</div>
    </div>
  </div>

  <!-- Asignaturas -->
  <div style="font-size:10px;letter-spacing:1.5px;color:#555;font-weight:600;margin-bottom:12px">ASIGNATURAS</div>
  ${rows}

  <!-- Pie -->
  <div style="margin-top:24px;padding-top:16px;border-top:1px solid #1e1e22;text-align:center">
    <div style="font-size:11px;color:#444">Generado con Gradus · ${dateStr}</div>
  </div>
</body>
</html>`;

    const file = new File(Paths.cache, `gradus_informe_${blockLabel}${activeBlock}.html`);
    if (file.exists) await file.delete();
    await file.create();
    await file.write(html);

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) throw new Error('Compartir no disponible.');

    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/html',
      dialogTitle: 'Compartir informe de notas',
      UTI: 'public.html',
    });
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};
// ─── IMPORT CSV ──────────────────────────────────────────────────────────────

/**
 * Plantilla CSV descargable.
 * Separador: punto y coma (;) — estándar español.
 * Hasta 6 partes por asignatura.
 */
export const exportCSVTemplate = async () => {
  try {
    const header =
      'nombre,objetivo,bloque,color,parte1_nombre,parte1_peso,parte2_nombre,parte2_peso,parte3_nombre,parte3_peso';
    const rows = [
      'Matematicas,7,1,#4ADE80,Examen,60,Trabajo,40,,',
      'Historia,6,1,#F59E0B,Examen,70,Apuntes,30,,',
      'Ingles,8,1,#38BDF8,Oral,40,Escrito,60,,',
    ];
    const csv = [header, ...rows].join('\n');
    const file = new File(Paths.cache, 'gradus_plantilla.csv');
    if (file.exists) await file.delete();
    await file.create();
    await file.write(csv);
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) throw new Error('Compartir no disponible.');
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Guardar plantilla CSV',
      UTI: 'public.comma-separated-values-text',
    });
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

/**
 * Parser CSV sin librerías externas.
 * Devuelve array de subjects listos para importar o error descriptivo.
 */
export const parseCSV = async () => {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled) return { success: false, canceled: true };

    const raw = await (await fetch(result.assets[0].uri)).text();
    const lines = raw
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) throw new Error('El archivo está vacío o solo tiene cabecera.');

    // Saltar cabecera
    const dataLines = lines.slice(1);
    const subjects = [];

    const COLORS_FALLBACK = [
      '#C8C6F0',
      '#4ADE80',
      '#F87171',
      '#F59E0B',
      '#38BDF8',
      '#F472B6',
      '#A78BFA',
      '#34D399',
    ];

    dataLines.forEach((line, i) => {
      const sep = line.includes(';') ? ';' : ',';
      const cols = line.split(sep).map((c) => c.trim());
      const [nombre, objetivo, bloque, color, ...partCols] = cols;

      // Validaciones básicas
      if (!nombre) return;
      const objVal = parseFloat(objetivo);
      const blockVal = parseInt(bloque, 10);
      if (isNaN(objVal) || isNaN(blockVal)) return;

      // Parsear partes en pares [nombre, peso]
      const parts = [];
      for (let j = 0; j < partCols.length - 1; j += 2) {
        const pName = partCols[j];
        const pWeight = parseFloat(partCols[j + 1]);
        if (pName && !isNaN(pWeight) && pWeight > 0) {
          parts.push({
            name: pName,
            weight: pWeight,
            grade: null,
            comment: '',
            examDate: null,
            notifId: null,
          });
        }
      }

      if (parts.length === 0) return;

      // Normalizar peso si no suma 100
      const totalW = parts.reduce((s, p) => s + p.weight, 0);
      if (Math.abs(totalW - 100) > 1) {
        parts.forEach((p) => {
          p.weight = parseFloat(((p.weight / totalW) * 100).toFixed(2));
        });
      }

      subjects.push({
        id: `csv_${Date.now()}_${i}`,
        groupId: null,
        createdAt: new Date().toISOString(),
        archived: false,
        optional: false,
        tags: [],
        notes: '',
        convocatorias: [],
        status: 'active',
        name: nombre,
        objective: objVal,
        block: blockVal,
        color: color || COLORS_FALLBACK[i % COLORS_FALLBACK.length],
        parts,
      });
    });

    if (subjects.length === 0) throw new Error('No se encontraron asignaturas válidas en el CSV.');
    return { success: true, subjects };
  } catch (e) {
    return { success: false, error: e.message };
  }
};
// ─── HELPERS ─────────────────────────────────────────────────────────────────

export const formatExamDate = (isoDate) => {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map(Number);
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  return `${day} ${months[month - 1]} ${year}`;
};

export const daysUntil = (isoDate) => {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exam = new Date(year, month - 1, day);
  exam.setHours(0, 0, 0, 0);
  return Math.round((exam - today) / 86400000);
};
