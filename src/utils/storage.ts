import { DEFAULT_SETTINGS, getLocationLabel, getReliefLabel } from '../constants';
import type {
  AppDataPayload,
  ContraceptiveMethod,
  DailyFlowLevel,
  DailyLog,
  MigraineRecord,
  PainLocation,
  PeriodCycle,
  ReliefLevel,
  UserSettings,
} from '../types';
import { getTodayIso, isValidIsoDate } from './dates';
import { getCrisisContext } from './hormonalAnalysis';
import { createDemoPayload } from './seedData';

export const STORAGE_KEY = 'ciclo_y_calma_data_v1';
/** Untouched copy of stored data that could not be read completely. */
export const RECOVERY_KEY = 'ciclo_y_calma_recuperacion';
export const THEME_KEY = 'ciclo_y_calma_theme';

const VALID_LOCATIONS: Set<string> = new Set([
  'unilateral_izq',
  'unilateral_der',
  'bilateral',
  'frontal',
  'occipital',
]);

const VALID_RELIEF: Set<string> = new Set([
  'completo',
  'parcial',
  'sin_alivio',
  'no_tomo',
]);

const VALID_FLOW: Set<string> = new Set(['ligero', 'moderado', 'abundante']);
const VALID_DAILY_FLOW: Set<string> = new Set([
  'ninguno',
  'manchado',
  'ligero',
  'moderado',
  'abundante',
]);
const VALID_CONTRACEPTIVES: Set<string> = new Set([
  'ninguno',
  'pildora_combinada',
  'pildora_progestageno',
  'anillo_parche',
  'diu_hormonal',
  'diu_cobre',
  'trh',
  'otro',
]);

function clampNumber(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function sanitizeStringArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 60))
    .slice(0, 20);
}

export function validateImportPayload(
  raw: unknown
): { ok: true; data: AppDataPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'El archivo JSON no contiene un objeto de datos válido.' };
  }

  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.migraines) || !Array.isArray(obj.cycles)) {
    return {
      ok: false,
      error: 'Faltan las listas obligatorias "migraines" y "cycles" en el respaldo JSON.',
    };
  }

  const migraines: MigraineRecord[] = [];
  for (let i = 0; i < obj.migraines.length; i++) {
    const item = obj.migraines[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Registro de migraña inválido en la posición ${i + 1}.` };
    }
    const r = item as Record<string, unknown>;
    if (!isValidIsoDate(r.date)) {
      return {
        ok: false,
        error: `Fecha inválida en la crisis #${i + 1}. Debe tener formato AAAA-MM-DD.`,
      };
    }
    const intensity = Number(r.intensity);
    const durationHours = Number(r.durationHours);
    if (!Number.isFinite(intensity) || intensity < 1 || intensity > 10) {
      return {
        ok: false,
        error: `Intensidad fuera de rango (1 a 10) en la crisis del ${r.date}.`,
      };
    }
    if (!Number.isFinite(durationHours) || durationHours <= 0 || durationHours > 168) {
      return {
        ok: false,
        error: `Duración inválida (0.5 a 168 h) en la crisis del ${r.date}.`,
      };
    }

    const location =
      typeof r.location === 'string' && VALID_LOCATIONS.has(r.location)
        ? (r.location as PainLocation)
        : 'unilateral_izq';

    const reliefLevel =
      typeof r.reliefLevel === 'string' && VALID_RELIEF.has(r.reliefLevel)
        ? (r.reliefLevel as ReliefLevel)
        : 'no_tomo';

    migraines.push({
      id:
        typeof r.id === 'string' && r.id.trim().length > 0
          ? r.id.trim().slice(0, 80)
          : `mig-imp-${i}-${r.date}`,
      date: r.date,
      startTime:
        typeof r.startTime === 'string' && /^\d{2}:\d{2}$/.test(r.startTime)
          ? r.startTime
          : undefined,
      durationHours: Math.round(durationHours * 10) / 10,
      intensity: Math.round(intensity),
      aura: Boolean(r.aura),
      location,
      symptoms: sanitizeStringArray(r.symptoms),
      triggers: sanitizeStringArray(r.triggers),
      medication:
        typeof r.medication === 'string' && r.medication.trim().length > 0
          ? r.medication.trim().slice(0, 120)
          : undefined,
      reliefLevel,
      notes:
        typeof r.notes === 'string' && r.notes.trim().length > 0
          ? r.notes.trim().slice(0, 600)
          : undefined,
    });
  }

  const cycles: PeriodCycle[] = [];
  for (let i = 0; i < obj.cycles.length; i++) {
    const item = obj.cycles[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Registro de periodo inválido en la posición ${i + 1}.` };
    }
    const c = item as Record<string, unknown>;
    if (!isValidIsoDate(c.startDate)) {
      return {
        ok: false,
        error: `Fecha de inicio inválida en el periodo #${i + 1}. Debe ser AAAA-MM-DD.`,
      };
    }
    if (c.endDate !== undefined && c.endDate !== null && c.endDate !== '') {
      if (!isValidIsoDate(c.endDate) || c.endDate < c.startDate) {
        return {
          ok: false,
          error: `La fecha de fin del periodo iniciado el ${c.startDate} no es válida.`,
        };
      }
    }

    cycles.push({
      id:
        typeof c.id === 'string' && c.id.trim().length > 0
          ? c.id.trim().slice(0, 80)
          : `cyc-imp-${i}-${c.startDate}`,
      startDate: c.startDate,
      endDate:
        typeof c.endDate === 'string' && isValidIsoDate(c.endDate)
          ? c.endDate
          : undefined,
      flowIntensity:
        typeof c.flowIntensity === 'string' && VALID_FLOW.has(c.flowIntensity)
          ? (c.flowIntensity as 'ligero' | 'moderado' | 'abundante')
          : 'moderado',
      isWithdrawalBleeding: Boolean(c.isWithdrawalBleeding),
      notes:
        typeof c.notes === 'string' && c.notes.trim().length > 0
          ? c.notes.trim().slice(0, 400)
          : undefined,
    });
  }

  const dailyLogs: DailyLog[] = [];
  if (Array.isArray(obj.dailyLogs)) {
    for (let i = 0; i < obj.dailyLogs.length; i++) {
      const item = obj.dailyLogs[i];
      if (!item || typeof item !== 'object') continue;
      const d = item as Record<string, unknown>;
      if (!isValidIsoDate(d.date)) continue;

      const sleepHours =
        d.sleepHours !== undefined && Number.isFinite(Number(d.sleepHours))
          ? clampNumber(Math.round(Number(d.sleepHours) * 2) / 2, 0, 24)
          : undefined;
      const stressLevel =
        d.stressLevel !== undefined && Number.isFinite(Number(d.stressLevel))
          ? clampNumber(Math.round(Number(d.stressLevel)), 1, 5)
          : undefined;

      dailyLogs.push({
        id:
          typeof d.id === 'string' && d.id.trim().length > 0
            ? d.id.trim().slice(0, 80)
            : `day-imp-${i}-${d.date}`,
        date: d.date,
        sleepHours,
        stressLevel,
        hydrationOk: typeof d.hydrationOk === 'boolean' ? d.hydrationOk : undefined,
        flowLevel:
          typeof d.flowLevel === 'string' && VALID_DAILY_FLOW.has(d.flowLevel)
            ? (d.flowLevel as DailyFlowLevel)
            : 'ninguno',
        prodromalSymptoms: sanitizeStringArray(d.prodromalSymptoms),
        notes:
          typeof d.notes === 'string' && d.notes.trim().length > 0
            ? d.notes.trim().slice(0, 400)
            : undefined,
      });
    }
  }

  const rawSettings = (obj.settings ?? {}) as Record<string, unknown>;
  const settings: UserSettings = {
    defaultCycleLength: clampNumber(
      Number(rawSettings.defaultCycleLength) || DEFAULT_SETTINGS.defaultCycleLength,
      20,
      45
    ),
    defaultPeriodLength: clampNumber(
      Number(rawSettings.defaultPeriodLength) || DEFAULT_SETTINGS.defaultPeriodLength,
      2,
      10
    ),
    windowDaysBefore: clampNumber(
      Number.isFinite(Number(rawSettings.windowDaysBefore))
        ? Number(rawSettings.windowDaysBefore)
        : DEFAULT_SETTINGS.windowDaysBefore,
      0,
      5
    ),
    windowDaysAfter: clampNumber(
      Number.isFinite(Number(rawSettings.windowDaysAfter))
        ? Number(rawSettings.windowDaysAfter)
        : DEFAULT_SETTINGS.windowDaysAfter,
      1,
      7
    ),
    contraceptiveMethod:
      typeof rawSettings.contraceptiveMethod === 'string' &&
      VALID_CONTRACEPTIVES.has(rawSettings.contraceptiveMethod)
        ? (rawSettings.contraceptiveMethod as ContraceptiveMethod)
        : 'ninguno',
    medicationWarningDays: clampNumber(
      Number(rawSettings.medicationWarningDays) || 10,
      4,
      20
    ),
  };

  return {
    ok: true,
    data: {
      version: 2,
      exportedAt:
        typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      lastExportedAt:
        typeof obj.lastExportedAt === 'string' ? obj.lastExportedAt : undefined,
      changesSinceExport:
        Number.isFinite(Number(obj.changesSinceExport))
          ? Math.max(0, Math.round(Number(obj.changesSinceExport)))
          : 0,
      migraines,
      cycles,
      dailyLogs,
      settings,
      isDemoData: obj.isDemoData === true,
    },
  };
}

export function createEmptyPayload(settings: UserSettings = DEFAULT_SETTINGS): AppDataPayload {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    changesSinceExport: 0,
    migraines: [],
    cycles: [],
    dailyLogs: [],
    settings: { ...settings },
    isDemoData: false,
  };
}

/** Real records never share a history with the sample ones. */
export function withoutDemoData(data: AppDataPayload): AppDataPayload {
  return data.isDemoData ? createEmptyPayload(data.settings) : data;
}

/** Keeps every readable record of a payload that fails strict validation. */
export function salvagePayload(raw: unknown): AppDataPayload {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const keep = (list: unknown, wrap: (item: unknown) => unknown) =>
    (Array.isArray(list) ? list : []).filter((item) => validateImportPayload(wrap(item)).ok);
  const result = validateImportPayload({
    ...obj,
    migraines: keep(obj.migraines, (m) => ({ migraines: [m], cycles: [] })),
    cycles: keep(obj.cycles, (c) => ({ migraines: [], cycles: [c] })),
  });
  return result.ok ? result.data : createEmptyPayload();
}

/** Merges imported records into existing data without creating duplicates. */
export function mergeAppData(
  existing: AppDataPayload,
  incoming: AppDataPayload
): {
  merged: AppDataPayload;
  addedMigraines: number;
  addedCycles: number;
  addedDailyLogs: number;
} {
  const current = withoutDemoData(existing);
  const existingMigIds = new Set(current.migraines.map((m) => m.id));
  const existingMigKeys = new Set(
    current.migraines.map((m) => `${m.date}|${m.startTime ?? ''}|${m.intensity}`)
  );

  const mergedMigraines = [...current.migraines];
  let addedMigraines = 0;

  for (const m of incoming.migraines) {
    const key = `${m.date}|${m.startTime ?? ''}|${m.intensity}`;
    if (existingMigIds.has(m.id) || existingMigKeys.has(key)) continue;
    mergedMigraines.push(m);
    existingMigIds.add(m.id);
    existingMigKeys.add(key);
    addedMigraines += 1;
  }

  const existingCycIds = new Set(current.cycles.map((c) => c.id));
  const existingCycStarts = new Set(current.cycles.map((c) => c.startDate));

  const mergedCycles = [...current.cycles];
  let addedCycles = 0;

  for (const c of incoming.cycles) {
    if (existingCycIds.has(c.id) || existingCycStarts.has(c.startDate)) continue;
    mergedCycles.push(c);
    existingCycIds.add(c.id);
    existingCycStarts.add(c.startDate);
    addedCycles += 1;
  }

  const currentLogs = current.dailyLogs ?? [];
  const incomingLogs = incoming.dailyLogs ?? [];
  const existingLogDates = new Set(currentLogs.map((l) => l.date));
  const mergedLogs = [...currentLogs];
  let addedDailyLogs = 0;

  for (const l of incomingLogs) {
    if (existingLogDates.has(l.date)) continue;
    mergedLogs.push(l);
    existingLogDates.add(l.date);
    addedDailyLogs += 1;
  }

  return {
    merged: {
      version: 2,
      exportedAt: new Date().toISOString(),
      lastExportedAt: current.lastExportedAt,
      changesSinceExport:
        (current.changesSinceExport ?? 0) + addedMigraines + addedCycles + addedDailyLogs,
      migraines: mergedMigraines.sort((a, b) => b.date.localeCompare(a.date)),
      cycles: mergedCycles.sort((a, b) => b.startDate.localeCompare(a.startDate)),
      dailyLogs: mergedLogs.sort((a, b) => b.date.localeCompare(a.date)),
      settings: current.settings,
      isDemoData: false,
    },
    addedMigraines,
    addedCycles,
    addedDailyLogs,
  };
}

export function loadFromLocalStorage(): AppDataPayload {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createDemoPayload();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Damaged text: handled below as unreadable data
    }
    const validated = validateImportPayload(parsed);
    if (validated.ok) return validated.data;

    // The app saves over this key right away: keep the original before salvaging it.
    window.localStorage.setItem(RECOVERY_KEY, raw);
    return salvagePayload(parsed);
  } catch {
    // Storage blocked by the browser: work in memory (App warns when saving fails)
  }
  return createEmptyPayload();
}

export function loadRecoveryCopy(): string | null {
  try {
    return window.localStorage.getItem(RECOVERY_KEY);
  } catch {
    return null;
  }
}

export function discardRecoveryCopy(): void {
  try {
    window.localStorage.removeItem(RECOVERY_KEY);
  } catch {
    // ignore
  }
}

export function saveToLocalStorage(data: AppDataPayload): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function buildExportJsonString(data: AppDataPayload): string {
  const payload: AppDataPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    migraines: [...data.migraines].sort((a, b) => b.date.localeCompare(a.date)),
    cycles: [...data.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    dailyLogs: [...(data.dailyLogs ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    settings: data.settings,
    ...(data.isDemoData ? { isDemoData: true } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Generates a CSV for Spanish-locale spreadsheets (UTF-8 BOM, ';' and decimal comma) of migraines with calculated hormonal phase. */
export function buildMigrainesCsvString(data: AppDataPayload): string {
  const header = [
    'Fecha',
    'Hora',
    'Fase hormonal',
    'Dias respecto a D1',
    'Intensidad (1-10)',
    'Duracion (h)',
    'Aura',
    'Localizacion',
    'Sintomas',
    'Desencadenantes',
    'Medicacion',
    'Respuesta',
    'Notas',
  ];

  const rows = [...data.migraines]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((m) => {
      const ctx = getCrisisContext(m.date, data.cycles, data.settings);
      return [
        m.date,
        m.startTime ?? '',
        ctx.phaseLabel,
        ctx.offsetFromPeriodStart !== null ? ctx.offsetFromPeriodStart : '',
        m.intensity,
        String(m.durationHours).replace('.', ','),
        m.aura ? 'Sí' : 'No',
        getLocationLabel(m.location),
        m.symptoms.join(' | '),
        m.triggers.join(' | '),
        m.medication ?? '',
        getReliefLabel(m.reliefLevel),
        m.notes ?? '',
      ]
        .map(escapeCsvCell)
        .join(';');
    });

  return '\uFEFF' + [header.join(';'), ...rows].join('\n');
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerJsonDownload(data: AppDataPayload): string {
  const json = buildExportJsonString(data);
  const filename = `ciclo-y-calma-${getTodayIso()}.json`;
  triggerDownload(json, filename, 'application/json;charset=utf-8');
  return filename;
}

export function triggerCsvDownload(data: AppDataPayload): string {
  const csv = buildMigrainesCsvString(data);
  const filename = `ciclo-y-calma-migranas-${getTodayIso()}.csv`;
  triggerDownload(csv, filename, 'text/csv;charset=utf-8');
  return filename;
}
