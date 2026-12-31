import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS } from '../constants';
import { addDays, buildMonthGrid, diffDays, formatMonthKeyLabelEs, isValidIsoDate, shiftMonthKey } from './dates';
import {
  computeCorrelationSummary,
  computeCycleIntervals,
  computeCycleRegularity,
  computeIchdClassification,
  computeMedicationEfficacy,
  computeMonthlyTrends,
  getBackupReminderStatus,
  getCrisisContext,
  getCycleContextForDate,
} from './hormonalAnalysis';
import { createDemoPayload } from './seedData';
import {
  RECOVERY_KEY,
  STORAGE_KEY,
  buildExportJsonString,
  buildMigrainesCsvString,
  createEmptyPayload,
  loadFromLocalStorage,
  mergeAppData,
  validateImportPayload,
} from './storage';
import type { MigraineRecord } from '../types';

test('date helpers perform timezone-safe math and validation', () => {
  assert.equal(isValidIsoDate('2026-02-28'), true);
  assert.equal(isValidIsoDate('2026-02-30'), false);
  assert.equal(isValidIsoDate('28-02-2026'), false);
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(diffDays('2026-12-30', '2026-12-20'), 10);
  assert.equal(shiftMonthKey('2026-01', -2), '2025-11');
  assert.equal(formatMonthKeyLabelEs('2026-12'), 'dic 26');

  const grid = buildMonthGrid(2026, 11);
  assert.ok(grid.length === 35 || grid.length === 42);
  assert.equal(grid.filter((c) => c.inCurrentMonth).length, 31);
});

test('cycle intervals and phase classification detect menstrual and ovulatory windows', () => {
  const cycles = [
    { id: 'c1', startDate: '2026-09-01', endDate: '2026-09-05' },
    { id: 'c2', startDate: '2026-09-29', endDate: '2026-10-03' },
    { id: 'c3', startDate: '2026-10-28', endDate: '2026-11-01' },
  ];

  const intervals = computeCycleIntervals(cycles);
  assert.deepEqual(intervals, [28, 29]);

  const premenstrual = getCycleContextForDate('2026-09-28', cycles, DEFAULT_SETTINGS);
  assert.equal(premenstrual.phase, 'menstrual_ventana');
  assert.equal(premenstrual.offsetFromPeriodStart, -1);

  const day1 = getCycleContextForDate('2026-09-29', cycles, DEFAULT_SETTINGS);
  assert.equal(day1.phase, 'menstrual_ventana');
  assert.equal(day1.offsetFromPeriodStart, 0);
  assert.equal(day1.isBleedingDay, true);
  assert.equal(day1.cycleDay, 1);

  const ovulation = getCycleContextForDate('2026-09-14', cycles, DEFAULT_SETTINGS);
  assert.equal(ovulation.phase, 'ovulatoria');
  assert.equal(ovulation.isOvulationWindow, true);

  const follicular = getCycleContextForDate('2026-09-09', cycles, DEFAULT_SETTINGS);
  assert.equal(follicular.phase, 'folicular');

  const luteal = getCycleContextForDate('2026-09-21', cycles, DEFAULT_SETTINGS);
  assert.equal(luteal.phase, 'lutea');
});

test('ICHD-3 classification distinguishes menstrually related, pure, and insufficient data', () => {
  const demo = createDemoPayload('2026-12-30');
  const related = computeIchdClassification(demo.migraines, demo.cycles, demo.settings);
  assert.equal(related.code, 'relacionada_menstruacion');
  assert.equal(related.cyclesWithMenstrualMigraine, 3);

  const pureOnly = demo.migraines.filter((m) => {
    const ctx = getCycleContextForDate(m.date, demo.cycles, demo.settings);
    return ctx.phase === 'menstrual_ventana';
  });
  const pureRes = computeIchdClassification(pureOnly, demo.cycles, demo.settings);
  assert.equal(pureRes.code, 'menstrual_pura');

  const insufficient = computeIchdClassification(demo.migraines, demo.cycles.slice(0, 2), demo.settings);
  assert.equal(insufficient.code, 'insuficiente');
});

test('cycle regularity detects regular and irregular spreads', () => {
  const regular = computeCycleRegularity([
    { id: '1', startDate: '2026-09-01' },
    { id: '2', startDate: '2026-09-29' },
    { id: '3', startDate: '2026-10-28' },
  ]);
  assert.equal(regular.statusLabel, 'Regular');
  assert.equal(regular.spreadDays, 1);

  const irregular = computeCycleRegularity([
    { id: '1', startDate: '2026-08-01' },
    { id: '2', startDate: '2026-08-24' }, // 23d
    { id: '3', startDate: '2026-10-03' }, // 40d
    { id: '4', startDate: '2026-10-29' }, // 26d
  ]);
  assert.equal(irregular.statusLabel, 'Irregular');
  assert.ok(irregular.irregularCount >= 1);
});

test('medication efficacy separates hormonal vs other days', () => {
  const demo = createDemoPayload('2026-12-30');
  const eff = computeMedicationEfficacy(demo.migraines, demo.cycles, demo.settings);
  assert.ok(eff.length >= 3);
  const sumatriptan = eff.find((e) => e.medication.toLowerCase().includes('sumatriptán'));
  assert.ok(sumatriptan);
  assert.equal(sumatriptan.hormonalUses, 3);
  assert.equal(sumatriptan.completo, 2);
  assert.equal(sumatriptan.parcial, 1);
  assert.equal(sumatriptan.completeRate, 67);
});

test('monthly trends flag medication overuse when threshold is reached', () => {
  const settings = { ...DEFAULT_SETTINGS, medicationWarningDays: 3 };
  const trends = computeMonthlyTrends(
    [
      { id: '1', date: '2026-12-01', durationHours: 4, intensity: 6, aura: false, location: 'frontal', symptoms: [], triggers: [], medication: 'Ibuprofeno', reliefLevel: 'completo' },
      { id: '2', date: '2026-12-05', durationHours: 4, intensity: 6, aura: false, location: 'frontal', symptoms: [], triggers: [], medication: 'Ibuprofeno', reliefLevel: 'completo' },
      { id: '3', date: '2026-12-10', durationHours: 4, intensity: 6, aura: false, location: 'frontal', symptoms: [], triggers: [], medication: 'Sumatriptán', reliefLevel: 'parcial' },
    ],
    [],
    settings,
    '2026-12-30',
    6
  );
  assert.equal(trends.length, 6);
  const dec = trends[trends.length - 1];
  assert.equal(dec.medicatedDays, 3);
  assert.equal(dec.isOveruseWarning, true);
});

test('backup reminder triggers appropriately for real unsaved data', () => {
  const demo = createDemoPayload('2026-12-30');
  assert.equal(getBackupReminderStatus(demo, '2026-12-30').shouldRemind, false);

  const realNoExport = { ...demo, isDemoData: false, lastExportedAt: undefined };
  assert.equal(getBackupReminderStatus(realNoExport, '2026-12-30').shouldRemind, true);

  const realOldExport = {
    ...demo,
    isDemoData: false,
    lastExportedAt: '2026-11-01T10:00:00.000Z',
    changesSinceExport: 2,
  };
  assert.equal(getBackupReminderStatus(realOldExport, '2026-12-30').shouldRemind, true);
});

test('correlation summary and CSV export handle full dataset cleanly', () => {
  const demo = createDemoPayload('2026-12-30');
  const summary = computeCorrelationSummary(demo.migraines, demo.cycles, demo.settings, '2026-12-30');
  assert.equal(summary.totalMigraines, 11);
  assert.equal(summary.hormonalCount, 7);
  assert.equal(summary.hormonalPercentage, 64);

  const csv = buildMigrainesCsvString(demo);
  assert.ok(csv.startsWith('\uFEFFFecha;Hora;Fase hormonal'));
  assert.equal(csv.trim().split('\n').length, 12);
});

test('JSON import validation and merge handle dailyLogs and reject invalid payloads', () => {
  assert.equal(validateImportPayload(null).ok, false);
  assert.equal(validateImportPayload({ migraines: [] }).ok, false);

  const demo = createDemoPayload('2026-12-30');
  const valid = validateImportPayload(demo);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.dailyLogs?.length, 3);
  }

  const merged = mergeAppData({ ...demo, isDemoData: false }, {
    ...demo,
    dailyLogs: [
      ...(demo.dailyLogs ?? []),
      {
        id: 'new-log',
        date: '2026-12-28',
        sleepHours: 8,
        stressLevel: 1,
        hydrationOk: true,
        flowLevel: 'ninguno',
        prodromalSymptoms: ['Cansancio intenso'],
      },
    ],
  });
  assert.equal(merged.addedDailyLogs, 1);
  assert.equal(merged.merged.dailyLogs?.length, 4);
});

const crisis = (date: string, extra: Partial<MigraineRecord> = {}): MigraineRecord => ({
  id: `m-${date}`,
  date,
  durationHours: 4,
  intensity: 6,
  aura: false,
  location: 'frontal',
  symptoms: [],
  triggers: [],
  reliefLevel: 'no_tomo',
  ...extra,
});

const threeCycles = [
  { id: 'c1', startDate: '2026-09-01', endDate: '2026-09-07' },
  { id: 'c2', startDate: '2026-09-29', endDate: '2026-10-05' },
  { id: 'c3', startDate: '2026-10-27', endDate: '2026-11-02' },
];

test('menstrual window is Day 1 ± 2, even if bleeding lasts longer', () => {
  const phase = (d: string) => getCycleContextForDate(d, threeCycles, DEFAULT_SETTINGS).phase;
  assert.notEqual(phase('2026-09-26'), 'menstrual_ventana'); // -3
  assert.equal(phase('2026-09-27'), 'menstrual_ventana'); // -2
  assert.equal(phase('2026-10-01'), 'menstrual_ventana'); // +2
  assert.equal(phase('2026-10-02'), 'folicular'); // +3, still bleeding
  assert.equal(getCycleContextForDate('2026-10-02', threeCycles, DEFAULT_SETTINGS).isBleedingDay, true);
});

test('ICHD-3 uses its own window and ignores a cycle still in progress', () => {
  const wide = { ...DEFAULT_SETTINGS, windowDaysAfter: 7 };
  const late = ['2026-09-05', '2026-10-03', '2026-10-31'].map((d) => crisis(d)); // +4 each
  assert.equal(computeIchdClassification(late, threeCycles, wide, '2026-12-01').code, 'no_menstrual');

  const hits = ['2026-09-01', '2026-09-30'].map((d) => crisis(d));
  const cycles = [{ id: 'c0', startDate: '2026-08-04' }, ...threeCycles];
  // c3 starts today without attacks yet: judged on c0..c2
  const res = computeIchdClassification(hits, cycles, DEFAULT_SETTINGS, '2026-10-27');
  assert.equal(res.code, 'menstrual_pura');
});

test('a predicted period never classifies a crisis nor hides an overdue one', () => {
  const settings = DEFAULT_SETTINGS;
  assert.equal(getCycleContextForDate('2026-11-24', threeCycles, settings).phase, 'menstrual_ventana');
  assert.equal(getCrisisContext('2026-11-24', threeCycles, settings).phase, 'sin_ciclo');

  const late = computeCorrelationSummary([], threeCycles, settings, '2026-11-29');
  assert.equal(late.nextPredictedPeriodStart, '2026-11-24');
  assert.equal(late.daysUntilNextPeriod, -5);
  const missing = computeCorrelationSummary([], threeCycles, settings, '2026-12-20');
  assert.equal(missing.nextPredictedPeriodStart, null);
});

test('a long gap between logged periods is not treated as one cycle', () => {
  const cycles = [threeCycles[0], { id: 'x', startDate: '2026-12-15' }];
  assert.equal(getCycleContextForDate('2026-10-20', cycles, DEFAULT_SETTINGS).phase, 'sin_ciclo');
  assert.equal(getCycleContextForDate('2026-12-14', cycles, DEFAULT_SETTINGS).phase, 'menstrual_ventana');
});

test('hormonal methods do not get ovulation nor natural phases', () => {
  const pill = { ...DEFAULT_SETTINGS, contraceptiveMethod: 'pildora_combinada' as const };
  const ctx = getCycleContextForDate('2026-09-14', threeCycles, pill);
  assert.equal(ctx.isOvulationWindow, false);
  assert.equal(ctx.phase, 'resto');
  const s = computeCorrelationSummary([crisis('2026-09-14'), crisis('2026-09-29')], threeCycles, pill, '2026-11-01');
  assert.equal(s.hormonalPercentage, 50);
  assert.equal(s.nonHormonalCount, 1);
});

test('sample records never mix with own ones and stay marked when exported', () => {
  const demo = createDemoPayload('2026-12-30');
  const own = { ...createEmptyPayload(), migraines: [crisis('2026-12-01')] };
  const { merged } = mergeAppData(demo, own);
  assert.equal(merged.migraines.length, 1);
  assert.equal(merged.cycles.length, 0);
  assert.equal(merged.isDemoData, false);

  const back = validateImportPayload(JSON.parse(buildExportJsonString(demo)));
  assert.ok(back.ok && back.data.isDemoData);
});

test('damaged stored data is salvaged and the original kept', () => {
  const store = new Map<string, string>();
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
  };
  const raw = JSON.stringify({
    ...createEmptyPayload(),
    migraines: [crisis('2026-12-01'), { ...crisis('2026-12-02'), intensity: 99 }],
    cycles: threeCycles,
  });
  store.set(STORAGE_KEY, raw);
  const loaded = loadFromLocalStorage();
  assert.equal(loaded.migraines.length, 1);
  assert.equal(loaded.cycles.length, 3);
  assert.equal(store.get(RECOVERY_KEY), raw);

  store.set(STORAGE_KEY, '{"migraines": [');
  assert.equal(loadFromLocalStorage().migraines.length, 0);
  assert.equal(store.get(RECOVERY_KEY), '{"migraines": [');
  delete (globalThis as Record<string, unknown>).window;
});
