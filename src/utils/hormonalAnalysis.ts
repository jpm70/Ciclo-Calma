import { PHASE_META } from '../constants';
import type {
  AlignedDayBin,
  AppDataPayload,
  BackupReminderStatus,
  CorrelationSummary,
  CycleIntervalDetail,
  CycleRegularitySummary,
  DayCycleContext,
  HormonalPhaseKey,
  IchdClassification,
  MedicationEfficacy,
  MigraineRecord,
  MonthlyMedicationUsage,
  PeriodCycle,
  PhaseSummary,
  TriggerComparison,
  UserSettings,
} from '../types';
import {
  addDays,
  diffDays,
  formatDayMonthEs,
  formatMonthKeyLabelEs,
  getMonthKey,
  getTodayIso,
  shiftMonthKey,
} from './dates';

/** Returns sorted cycles chronologically (oldest first). */
export function sortCyclesAsc(cycles: PeriodCycle[]): PeriodCycle[] {
  return [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/** Filters valid consecutive cycle intervals (between 15 and 60 days). */
export function computeCycleIntervals(cycles: PeriodCycle[]): number[] {
  const sorted = sortCyclesAsc(cycles);
  const intervals: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const delta = diffDays(sorted[i].startDate, sorted[i - 1].startDate);
    if (delta >= 15 && delta <= 60) {
      intervals.push(delta);
    }
  }
  return intervals;
}

export function getAverageCycleLength(
  cycles: PeriodCycle[],
  settings: UserSettings
): number {
  const intervals = computeCycleIntervals(cycles);
  if (intervals.length === 0) return settings.defaultCycleLength;
  const sum = intervals.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / intervals.length) * 10) / 10;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Generates smooth reference physiological hormone levels (0-100 scale)
 * for an idealized cycle relative to Day 1 (offset 0 = Día 1 of bleeding).
 */
export function getReferenceHormones(offsetFromDay1: number, cycleLength = 28): {
  estrogen: number;
  progesterone: number;
} {
  let day = offsetFromDay1 + 1;
  while (day <= 0) day += cycleLength;
  while (day > cycleLength) day -= cycleLength;

  const ovulationDay = Math.max(10, Math.round(cycleLength - 14));
  const distOv = day - ovulationDay;

  const ovPeak = 82 * Math.exp(-Math.pow((distOv + 1.2) / 3.1, 2));
  const lutealRise =
    day > ovulationDay
      ? 42 * Math.exp(-Math.pow((day - (ovulationDay + (cycleLength - ovulationDay) * 0.52)) / 4.2, 2))
      : 0;
  const estrogenBase = 16;
  const menstrualDip = -6 * Math.exp(-Math.pow((day - 2) / 2.2, 2));
  const estrogen = Math.min(
    98,
    Math.max(10, Math.round(estrogenBase + menstrualDip + ovPeak + lutealRise))
  );

  const progCenter = ovulationDay + (cycleLength - ovulationDay) * 0.5;
  const progCurve =
    day >= ovulationDay - 1
      ? 80 * Math.exp(-Math.pow((day - progCenter) / 4.4, 2))
      : 0;
  const progesterone = Math.min(92, Math.max(6, Math.round(6 + progCurve)));

  return { estrogen, progesterone };
}

/** Checks if a given ISO date falls inside a logged bleeding period. */
export function isLoggedBleedingDate(
  isoDate: string,
  cycles: PeriodCycle[],
  defaultPeriodLength: number
): boolean {
  return cycles.some((c) => {
    const start = c.startDate;
    const end = c.endDate ?? addDays(c.startDate, Math.max(0, defaultPeriodLength - 1));
    return isoDate >= start && isoDate <= end;
  });
}

/** Classifies any date relative to logged menstrual cycles. */
export function getCycleContextForDate(
  isoDate: string,
  cycles: PeriodCycle[],
  settings: UserSettings
): DayCycleContext {
  const sorted = sortCyclesAsc(cycles);
  const avgLength = Math.round(getAverageCycleLength(sorted, settings));
  const matchingPeriod = sorted.find((c) => {
    const end = c.endDate ?? addDays(c.startDate, Math.max(0, settings.defaultPeriodLength - 1));
    return isoDate >= c.startDate && isoDate <= end;
  });
  const isBleeding = Boolean(matchingPeriod);

  if (sorted.length === 0) {
    return {
      phase: 'sin_ciclo',
      phaseLabel: PHASE_META.sin_ciclo.label,
      shortLabel: PHASE_META.sin_ciclo.shortLabel,
      offsetFromPeriodStart: null,
      cycleDay: null,
      isBleedingDay: false,
      isProjectedPeriod: false,
      isOvulationWindow: false,
      isWithdrawalCycle: false,
      referenceCycleLength: avgLength,
    };
  }

  let prevCycle: PeriodCycle | null = null;
  let nextCycle: PeriodCycle | null = null;

  for (const c of sorted) {
    if (c.startDate <= isoDate) {
      prevCycle = c;
    } else if (!nextCycle) {
      nextCycle = c;
    }
  }

  const distFromPrev = prevCycle ? diffDays(isoDate, prevCycle.startDate) : null;
  const distToNext = nextCycle ? diffDays(isoDate, nextCycle.startDate) : null;

  let isProjectedPeriod = false;
  let projectedOffset: number | null = null;

  if (
    prevCycle &&
    !nextCycle &&
    distFromPrev !== null &&
    distFromPrev >= avgLength - settings.windowDaysBefore
  ) {
    const cyclesAhead = Math.max(1, Math.round(distFromPrev / avgLength));
    const estimatedStart = addDays(prevCycle.startDate, cyclesAhead * avgLength);
    projectedOffset = diffDays(isoDate, estimatedStart);
    if (projectedOffset >= 0 && projectedOffset < settings.defaultPeriodLength) {
      isProjectedPeriod = true;
    }
  }

  const tooEarly = !prevCycle && distToNext !== null && distToNext < -45;
  const tooLateAfterLast =
    prevCycle && !nextCycle && distFromPrev !== null && distFromPrev > Math.max(45, avgLength * 2.2);

  if (tooEarly || tooLateAfterLast) {
    return {
      phase: 'sin_ciclo',
      phaseLabel: PHASE_META.sin_ciclo.label,
      shortLabel: PHASE_META.sin_ciclo.shortLabel,
      offsetFromPeriodStart: null,
      cycleDay: null,
      isBleedingDay: isBleeding,
      isProjectedPeriod: false,
      isOvulationWindow: false,
      isWithdrawalCycle: Boolean(matchingPeriod?.isWithdrawalBleeding),
      referenceCycleLength: avgLength,
    };
  }

  const cycleSpan =
    prevCycle && nextCycle
      ? Math.min(60, Math.max(18, diffDays(nextCycle.startDate, prevCycle.startDate)))
      : avgLength;

  let offsetFromPeriodStart: number | null = null;
  if (distToNext !== null && distToNext >= -7 && distToNext < 0) {
    offsetFromPeriodStart = distToNext;
  } else if (projectedOffset !== null && projectedOffset >= -7 && projectedOffset <= settings.windowDaysAfter) {
    offsetFromPeriodStart = projectedOffset;
  } else if (distFromPrev !== null && distFromPrev <= 21) {
    offsetFromPeriodStart = distFromPrev;
  } else if (distToNext !== null && distToNext >= -14) {
    offsetFromPeriodStart = distToNext;
  } else if (distFromPrev !== null) {
    offsetFromPeriodStart = distFromPrev % avgLength;
  }

  let cycleDay: number | null = null;
  if (distFromPrev !== null) {
    if (nextCycle) {
      cycleDay = distFromPrev + 1;
    } else if (distFromPrev < avgLength) {
      cycleDay = distFromPrev + 1;
    } else {
      cycleDay = (distFromPrev % avgLength) + 1;
    }
  }

  const isInPreMenstrualActual =
    distToNext !== null && distToNext >= -settings.windowDaysBefore && distToNext < 0;
  const isInPostMenstrualActual =
    distFromPrev !== null && distFromPrev >= 0 && distFromPrev <= settings.windowDaysAfter;
  const isInProjectedWindow =
    projectedOffset !== null &&
    projectedOffset >= -settings.windowDaysBefore &&
    projectedOffset <= settings.windowDaysAfter;

  const isWithdrawalCycle = Boolean(
    matchingPeriod?.isWithdrawalBleeding ||
      (isInPreMenstrualActual && nextCycle?.isWithdrawalBleeding) ||
      (isInPostMenstrualActual && prevCycle?.isWithdrawalBleeding)
  );

  const ovulationDay = Math.max(10, cycleSpan - 14);
  const isOvulationWindow =
    cycleDay !== null &&
    Math.abs(cycleDay - ovulationDay) <= 1 &&
    !isBleeding &&
    !isInPreMenstrualActual &&
    !isInPostMenstrualActual;

  let phase: HormonalPhaseKey;
  if (isBleeding || isInPreMenstrualActual || isInPostMenstrualActual || isInProjectedWindow) {
    phase = 'menstrual_ventana';
  } else if (isOvulationWindow) {
    phase = 'ovulatoria';
  } else if (cycleDay !== null && cycleDay < ovulationDay - 1) {
    phase = 'folicular';
  } else if (cycleDay !== null && cycleDay > ovulationDay + 1) {
    phase = 'lutea';
  } else if (distToNext !== null && distToNext < -settings.windowDaysBefore) {
    phase = 'lutea';
  } else {
    phase = 'sin_ciclo';
  }

  return {
    phase,
    phaseLabel: PHASE_META[phase].label,
    shortLabel: PHASE_META[phase].shortLabel,
    offsetFromPeriodStart,
    cycleDay,
    isBleedingDay: isBleeding,
    isProjectedPeriod,
    isOvulationWindow,
    isWithdrawalCycle,
    referenceCycleLength: cycleSpan,
  };
}

/** Computes cycle regularity and marks intervals deviating >±4 days from average. */
export function computeCycleRegularity(cycles: PeriodCycle[]): CycleRegularitySummary {
  const sorted = sortCyclesAsc(cycles);
  const rawDetails: { startDate: string; nextStartDate: string; days: number }[] = [];

  for (let i = 1; i < sorted.length; i++) {
    const delta = diffDays(sorted[i].startDate, sorted[i - 1].startDate);
    if (delta >= 15 && delta <= 60) {
      rawDetails.push({
        startDate: sorted[i - 1].startDate,
        nextStartDate: sorted[i].startDate,
        days: delta,
      });
    }
  }

  if (rawDetails.length === 0) {
    return {
      evaluatedIntervals: 0,
      avgLength: null,
      minLength: null,
      maxLength: null,
      spreadDays: null,
      irregularCount: 0,
      statusLabel: 'Datos insuficientes (mínimo 2 ciclos)',
      details: [],
    };
  }

  const lengths = rawDetails.map((d) => d.days);
  const avg = round1(lengths.reduce((s, v) => s + v, 0) / lengths.length);
  const minLength = Math.min(...lengths);
  const maxLength = Math.max(...lengths);
  const spreadDays = maxLength - minLength;

  const details: CycleIntervalDetail[] = rawDetails.map((d) => ({
    ...d,
    isIrregular: Math.abs(d.days - avg) > 4,
  }));
  const irregularCount = details.filter((d) => d.isIrregular).length;

  let statusLabel = 'Regular';
  if (spreadDays > 9 || irregularCount >= 2) statusLabel = 'Irregular';
  else if (spreadDays > 5 || irregularCount === 1) statusLabel = 'Variación moderada';

  return {
    evaluatedIntervals: details.length,
    avgLength: avg,
    minLength,
    maxLength,
    spreadDays,
    irregularCount,
    statusLabel,
    details,
  };
}

/**
 * Orientative ICHD-3 classification (purely educational for discussion with a clinician):
 * - Pure menstrual migraine: attacks in menstrual window in >=2 of 3 cycles AND never outside
 * - Menstrually related migraine: attacks in menstrual window in >=2 of 3 cycles AND also outside
 * - Non-menstrual migraine: fewer than 2/3 recent cycles with menstrual-window attacks
 */
export function computeIchdClassification(
  migraines: MigraineRecord[],
  cycles: PeriodCycle[],
  settings: UserSettings
): IchdClassification {
  const sorted = sortCyclesAsc(cycles);
  if (sorted.length < 3 || migraines.length === 0) {
    return {
      code: 'insuficiente',
      title: 'Datos insuficientes (ICHD-3)',
      detail: `Se recomiendan al menos 3 ciclos completos para evaluar los criterios orientativos (tienes ${sorted.length} ${sorted.length === 1 ? 'ciclo' : 'ciclos'}).`,
      cyclesEvaluated: sorted.length,
      cyclesWithMenstrualMigraine: 0,
    };
  }

  const recentCycles = sorted.slice(-3);
  let cyclesWithMenstrual = 0;

  for (const cycle of recentCycles) {
    const winStart = addDays(cycle.startDate, -settings.windowDaysBefore);
    const winEnd = addDays(cycle.startDate, settings.windowDaysAfter);
    const hasHit = migraines.some((m) => m.date >= winStart && m.date <= winEnd);
    if (hasHit) cyclesWithMenstrual += 1;
  }

  // Check if any migraine occurred outside the menstrual window within the evaluated timeframe
  const evalStart = addDays(recentCycles[0].startDate, -settings.windowDaysBefore);
  const evalEnd = addDays(recentCycles[recentCycles.length - 1].startDate, settings.defaultCycleLength);
  const recentMigraines = migraines.filter((m) => m.date >= evalStart && m.date <= evalEnd);

  const hasNonMenstrual = recentMigraines.some((m) => {
    const ctx = getCycleContextForDate(m.date, sorted, settings);
    return ctx.phase !== 'menstrual_ventana';
  });

  if (cyclesWithMenstrual >= 2 && !hasNonMenstrual) {
    return {
      code: 'menstrual_pura',
      title: 'Migraña menstrual pura (orientativo)',
      detail: `En ${cyclesWithMenstrual} de los últimos ${recentCycles.length} ciclos hubo crisis solo en la ventana menstrual y ninguna fuera de ella.`,
      cyclesEvaluated: recentCycles.length,
      cyclesWithMenstrualMigraine: cyclesWithMenstrual,
    };
  }

  if (cyclesWithMenstrual >= 2 && hasNonMenstrual) {
    return {
      code: 'relacionada_menstruacion',
      title: 'Migraña relacionada con la menstruación (orientativo)',
      detail: `En ${cyclesWithMenstrual} de los últimos ${recentCycles.length} ciclos hubo crisis en ventana menstrual, junto con episodios en otros días del ciclo.`,
      cyclesEvaluated: recentCycles.length,
      cyclesWithMenstrualMigraine: cyclesWithMenstrual,
    };
  }

  return {
    code: 'no_menstrual',
    title: 'Sin patrón menstrual dominante (orientativo)',
    detail: `Solo ${cyclesWithMenstrual} de los últimos ${recentCycles.length} ciclos registraron crisis en la ventana menstrual (-${settings.windowDaysBefore} a +${settings.windowDaysAfter} d).`,
    cyclesEvaluated: recentCycles.length,
    cyclesWithMenstrualMigraine: cyclesWithMenstrual,
  };
}

/** Evaluates drug efficacy separated by hormonal window vs other days. */
export function computeMedicationEfficacy(
  migraines: MigraineRecord[],
  cycles: PeriodCycle[],
  settings: UserSettings
): MedicationEfficacy[] {
  const map = new Map<
    string,
    {
      display: string;
      completo: number;
      parcial: number;
      sinAlivio: number;
      hUses: number;
      hComplete: number;
      oUses: number;
      oComplete: number;
    }
  >();

  for (const m of migraines) {
    const rawName = m.medication?.trim();
    if (!rawName || m.reliefLevel === 'no_tomo') continue;

    const key = rawName.toLowerCase();
    const entry = map.get(key) ?? {
      display: rawName,
      completo: 0,
      parcial: 0,
      sinAlivio: 0,
      hUses: 0,
      hComplete: 0,
      oUses: 0,
      oComplete: 0,
    };

    if (m.reliefLevel === 'completo') entry.completo += 1;
    else if (m.reliefLevel === 'parcial') entry.parcial += 1;
    else entry.sinAlivio += 1;

    const ctx = getCycleContextForDate(m.date, cycles, settings);
    if (ctx.phase === 'menstrual_ventana') {
      entry.hUses += 1;
      if (m.reliefLevel === 'completo') entry.hComplete += 1;
    } else {
      entry.oUses += 1;
      if (m.reliefLevel === 'completo') entry.oComplete += 1;
    }

    map.set(key, entry);
  }

  return Array.from(map.values())
    .map((e) => {
      const total = e.completo + e.parcial + e.sinAlivio;
      return {
        medication: e.display,
        total,
        completo: e.completo,
        parcial: e.parcial,
        sinAlivio: e.sinAlivio,
        completeRate: total > 0 ? Math.round((e.completo / total) * 100) : 0,
        hormonalUses: e.hUses,
        hormonalCompleteRate: e.hUses > 0 ? Math.round((e.hComplete / e.hUses) * 100) : null,
        otherUses: e.oUses,
        otherCompleteRate: e.oUses > 0 ? Math.round((e.oComplete / e.oUses) * 100) : null,
      };
    })
    .sort((a, b) => b.total - a.total);
}

/** Computes monthly evolution trends and acute medication overuse warnings (default >=10 days/month). */
export function computeMonthlyTrends(
  migraines: MigraineRecord[],
  cycles: PeriodCycle[],
  settings: UserSettings,
  todayIso: string = getTodayIso(),
  monthsCount = 6
): MonthlyMedicationUsage[] {
  const warningThreshold = settings.medicationWarningDays ?? 10;
  const currentKey = getMonthKey(todayIso);
  const buckets = new Map<
    string,
    {
      medDays: Set<string>;
      migDays: Set<string>;
      totalCrises: number;
      hormonalCrises: number;
      otherCrises: number;
      intensitySum: number;
    }
  >();

  for (let i = monthsCount - 1; i >= 0; i--) {
    const key = shiftMonthKey(currentKey, -i);
    buckets.set(key, {
      medDays: new Set(),
      migDays: new Set(),
      totalCrises: 0,
      hormonalCrises: 0,
      otherCrises: 0,
      intensitySum: 0,
    });
  }

  for (const m of migraines) {
    const key = getMonthKey(m.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;

    bucket.totalCrises += 1;
    bucket.migDays.add(m.date);
    bucket.intensitySum += m.intensity;

    if (m.medication?.trim() && m.reliefLevel !== 'no_tomo') {
      bucket.medDays.add(m.date);
    }

    const ctx = getCycleContextForDate(m.date, cycles, settings);
    if (ctx.phase === 'menstrual_ventana') bucket.hormonalCrises += 1;
    else bucket.otherCrises += 1;
  }

  return Array.from(buckets.entries()).map(([monthKey, b]) => ({
    monthKey,
    label: formatMonthKeyLabelEs(monthKey),
    medicatedDays: b.medDays.size,
    totalMigraineDays: b.migDays.size,
    totalCrises: b.totalCrises,
    hormonalCrises: b.hormonalCrises,
    otherCrises: b.otherCrises,
    avgIntensity: b.totalCrises > 0 ? round1(b.intensitySum / b.totalCrises) : 0,
    isOveruseWarning: b.medDays.size >= warningThreshold,
  }));
}

/** Evaluates whether the user should be gently reminded to export a JSON backup. */
export function getBackupReminderStatus(
  data: AppDataPayload,
  todayIso: string = getTodayIso()
): BackupReminderStatus {
  const totalRecords =
    data.migraines.length + data.cycles.length + (data.dailyLogs?.length ?? 0);
  if (data.isDemoData || totalRecords === 0) {
    return { shouldRemind: false, daysSinceExport: null, changesSinceExport: 0, reason: null };
  }

  const changes = data.changesSinceExport ?? 0;
  let daysSinceExport: number | null = null;
  if (data.lastExportedAt) {
    const exportIso = data.lastExportedAt.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(exportIso)) {
      daysSinceExport = Math.max(0, diffDays(todayIso, exportIso));
    }
  }

  if (daysSinceExport === null && totalRecords >= 3) {
    return {
      shouldRemind: true,
      daysSinceExport: null,
      changesSinceExport: changes,
      reason: 'Aún no has descargado un respaldo JSON de tus registros reales.',
    };
  }
  if (daysSinceExport !== null && daysSinceExport >= 30 && changes > 0) {
    return {
      shouldRemind: true,
      daysSinceExport,
      changesSinceExport: changes,
      reason: `Han pasado ${daysSinceExport} días desde tu último respaldo JSON (${changes} cambios nuevos).`,
    };
  }
  if (changes >= 6) {
    return {
      shouldRemind: true,
      daysSinceExport,
      changesSinceExport: changes,
      reason: `Tienes ${changes} cambios sin respaldar desde tu última exportación JSON.`,
    };
  }

  return { shouldRemind: false, daysSinceExport, changesSinceExport: changes, reason: null };
}

/** Computes full hormonal correlation metrics across all logged migraines and cycles. */
export function computeCorrelationSummary(
  migraines: MigraineRecord[],
  cycles: PeriodCycle[],
  settings: UserSettings,
  todayIso: string = getTodayIso()
): CorrelationSummary {
  const sortedCycles = sortCyclesAsc(cycles);
  const cycleIntervals = computeCycleIntervals(sortedCycles);
  const regularity = computeCycleRegularity(sortedCycles);
  const ichd = computeIchdClassification(migraines, sortedCycles, settings);
  const medicationEfficacy = computeMedicationEfficacy(migraines, sortedCycles, settings);
  const monthlyTrends = computeMonthlyTrends(migraines, sortedCycles, settings, todayIso, 6);
  const currentMonthMedication =
    monthlyTrends.length > 0 ? monthlyTrends[monthlyTrends.length - 1] : null;

  const avgCycleLength =
    cycleIntervals.length > 0
      ? round1(cycleIntervals.reduce((s, v) => s + v, 0) / cycleIntervals.length)
      : sortedCycles.length === 1
        ? settings.defaultCycleLength
        : null;
  const minCycleLength = cycleIntervals.length > 0 ? Math.min(...cycleIntervals) : null;
  const maxCycleLength = cycleIntervals.length > 0 ? Math.max(...cycleIntervals) : null;

  const refLengthForCurves = avgCycleLength ? Math.round(avgCycleLength) : settings.defaultCycleLength;

  const alignedBins: AlignedDayBin[] = [];
  for (let offset = -7; offset <= 21; offset++) {
    const hormones = getReferenceHormones(offset, refLengthForCurves);
    alignedBins.push({
      offset,
      label: offset === 0 ? 'Día 1' : offset > 0 ? `+${offset}` : `${offset}`,
      count: 0,
      avgIntensity: 0,
      avgDuration: 0,
      auraCount: 0,
      dates: [],
      estrogenRef: hormones.estrogen,
      progesteroneRef: hormones.progesterone,
    });
  }

  const binAccumulators = new Map<number, { intensitySum: number; durationSum: number }>();

  const phaseBuckets: Record<
    HormonalPhaseKey,
    { count: number; intensitySum: number; durationSum: number; auraCount: number }
  > = {
    menstrual_ventana: { count: 0, intensitySum: 0, durationSum: 0, auraCount: 0 },
    ovulatoria: { count: 0, intensitySum: 0, durationSum: 0, auraCount: 0 },
    folicular: { count: 0, intensitySum: 0, durationSum: 0, auraCount: 0 },
    lutea: { count: 0, intensitySum: 0, durationSum: 0, auraCount: 0 },
    sin_ciclo: { count: 0, intensitySum: 0, durationSum: 0, auraCount: 0 },
  };

  const triggerMap = new Map<string, { hormonal: number; other: number }>();

  let totalIntensity = 0;
  let totalDuration = 0;
  let totalAura = 0;

  for (const m of migraines) {
    totalIntensity += m.intensity;
    totalDuration += m.durationHours;
    if (m.aura) totalAura += 1;

    const ctx = getCycleContextForDate(m.date, sortedCycles, settings);
    const bucket = phaseBuckets[ctx.phase];
    bucket.count += 1;
    bucket.intensitySum += m.intensity;
    bucket.durationSum += m.durationHours;
    if (m.aura) bucket.auraCount += 1;

    const isHormonal = ctx.phase === 'menstrual_ventana';
    for (const trig of m.triggers) {
      if (!trig || trig === 'Ninguno evidente') continue;
      const entry = triggerMap.get(trig) ?? { hormonal: 0, other: 0 };
      if (isHormonal) entry.hormonal += 1;
      else entry.other += 1;
      triggerMap.set(trig, entry);
    }

    if (
      ctx.offsetFromPeriodStart !== null &&
      ctx.offsetFromPeriodStart >= -7 &&
      ctx.offsetFromPeriodStart <= 21
    ) {
      const idx = ctx.offsetFromPeriodStart + 7;
      const bin = alignedBins[idx];
      if (bin) {
        bin.count += 1;
        if (m.aura) bin.auraCount += 1;
        bin.dates.push(m.date);
        const acc = binAccumulators.get(ctx.offsetFromPeriodStart) ?? {
          intensitySum: 0,
          durationSum: 0,
        };
        acc.intensitySum += m.intensity;
        acc.durationSum += m.durationHours;
        binAccumulators.set(ctx.offsetFromPeriodStart, acc);
      }
    }
  }

  for (const bin of alignedBins) {
    const acc = binAccumulators.get(bin.offset);
    if (acc && bin.count > 0) {
      bin.avgIntensity = round1(acc.intensitySum / bin.count);
      bin.avgDuration = round1(acc.durationSum / bin.count);
    }
  }

  const totalMigraines = migraines.length;
  const totalClassified = totalMigraines - phaseBuckets.sin_ciclo.count;

  const hormonalBucket = phaseBuckets.menstrual_ventana;
  const ovulatoryBucket = phaseBuckets.ovulatoria;
  const nonHormonalCount = Math.max(0, totalClassified - hormonalBucket.count);
  const nonHormonalIntensitySum =
    phaseBuckets.ovulatoria.intensitySum +
    phaseBuckets.folicular.intensitySum +
    phaseBuckets.lutea.intensitySum;
  const nonHormonalDurationSum =
    phaseBuckets.ovulatoria.durationSum +
    phaseBuckets.folicular.durationSum +
    phaseBuckets.lutea.durationSum;
  const nonHormonalAuraCount =
    phaseBuckets.ovulatoria.auraCount +
    phaseBuckets.folicular.auraCount +
    phaseBuckets.lutea.auraCount;

  const denominator = totalClassified > 0 ? totalClassified : totalMigraines;

  const phaseOrder: HormonalPhaseKey[] = [
    'menstrual_ventana',
    'ovulatoria',
    'folicular',
    'lutea',
  ];

  const phaseSummaries: PhaseSummary[] = phaseOrder.map((phase) => {
    const b = phaseBuckets[phase];
    return {
      phase,
      label: PHASE_META[phase].label,
      description: PHASE_META[phase].description,
      count: b.count,
      percentage: denominator > 0 ? Math.round((b.count / denominator) * 100) : 0,
      avgIntensity: b.count > 0 ? round1(b.intensitySum / b.count) : 0,
      avgDuration: b.count > 0 ? round1(b.durationSum / b.count) : 0,
      auraCount: b.auraCount,
    };
  });

  if (phaseBuckets.sin_ciclo.count > 0) {
    const b = phaseBuckets.sin_ciclo;
    phaseSummaries.push({
      phase: 'sin_ciclo',
      label: PHASE_META.sin_ciclo.label,
      description: PHASE_META.sin_ciclo.description,
      count: b.count,
      percentage: totalMigraines > 0 ? Math.round((b.count / totalMigraines) * 100) : 0,
      avgIntensity: round1(b.intensitySum / b.count),
      avgDuration: round1(b.durationSum / b.count),
      auraCount: b.auraCount,
    });
  }

  const triggerComparisons: TriggerComparison[] = Array.from(triggerMap.entries())
    .map(([trigger, counts]) => ({
      trigger,
      total: counts.hormonal + counts.other,
      hormonalCount: counts.hormonal,
      otherCount: counts.other,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  let nextPredictedPeriodStart: string | null = null;
  let nextRiskWindowStart: string | null = null;
  let nextRiskWindowEnd: string | null = null;
  let daysUntilNextPeriod: number | null = null;

  if (sortedCycles.length > 0) {
    const lastStart = sortedCycles[sortedCycles.length - 1].startDate;
    const step = Math.round(avgCycleLength ?? settings.defaultCycleLength);
    let candidate = addDays(lastStart, step);
    let safety = 0;
    while (diffDays(candidate, todayIso) < -settings.windowDaysAfter && safety < 24) {
      candidate = addDays(candidate, step);
      safety += 1;
    }
    nextPredictedPeriodStart = candidate;
    nextRiskWindowStart = addDays(candidate, -settings.windowDaysBefore);
    nextRiskWindowEnd = addDays(candidate, settings.windowDaysAfter);
    daysUntilNextPeriod = diffDays(candidate, todayIso);
  }

  const hormonalPercentage =
    denominator > 0 ? Math.round((hormonalBucket.count / denominator) * 100) : 0;
  const ovulatoryPercentage =
    denominator > 0 ? Math.round((ovulatoryBucket.count / denominator) * 100) : 0;
  const hormonalAvgIntensity =
    hormonalBucket.count > 0 ? round1(hormonalBucket.intensitySum / hormonalBucket.count) : 0;
  const hormonalAvgDuration =
    hormonalBucket.count > 0 ? round1(hormonalBucket.durationSum / hormonalBucket.count) : 0;
  const hormonalAuraPercentage =
    hormonalBucket.count > 0 ? Math.round((hormonalBucket.auraCount / hormonalBucket.count) * 100) : 0;
  const nonHormonalAvgIntensity =
    nonHormonalCount > 0 ? round1(nonHormonalIntensitySum / nonHormonalCount) : 0;
  const nonHormonalAvgDuration =
    nonHormonalCount > 0 ? round1(nonHormonalDurationSum / nonHormonalCount) : 0;
  const nonHormonalAuraPercentage =
    nonHormonalCount > 0 ? Math.round((nonHormonalAuraCount / nonHormonalCount) * 100) : 0;

  const hasEnoughData = totalClassified >= 2 && sortedCycles.length >= 1;
  let insightTitle = 'Aún faltan registros para detectar un patrón';
  let insightDetail =
    'Registra al menos un inicio de menstruación y dos crisis de migraña para comparar las fechas con las fases de tu ciclo.';

  if (hasEnoughData) {
    const windowDesc = `entre ${settings.windowDaysBefore} días antes y ${settings.windowDaysAfter} días después del Día 1`;
    if (hormonalPercentage >= 50) {
      insightTitle = 'Alta concentración en la ventana menstrual';
      const intensityDelta =
        nonHormonalCount > 0
          ? hormonalAvgIntensity > nonHormonalAvgIntensity
            ? ` Además, suelen ser más intensas (${hormonalAvgIntensity}/10 frente a ${nonHormonalAvgIntensity}/10 en otros días).`
            : ` Su intensidad media es de ${hormonalAvgIntensity}/10.`
          : ` Su intensidad media es de ${hormonalAvgIntensity}/10.`;
      insightDetail = `${hormonalBucket.count} de ${denominator} crisis clasificadas (${hormonalPercentage}%) ocurrieron ${windowDesc}, cuando caen bruscamente los estrógenos.${intensityDelta}`;
    } else if (hormonalPercentage + ovulatoryPercentage >= 55 && ovulatoryBucket.count > 0) {
      insightTitle = 'Patrón bimodal: menstrual y ovulatorio';
      insightDetail = `${hormonalBucket.count} crisis (${hormonalPercentage}%) coincidieron con la ventana menstrual y ${ovulatoryBucket.count} (${ovulatoryPercentage}%) con la ventana ovulatoria. Ambas etapas coinciden con descensos rápidos de estrógenos.`;
    } else if (hormonalPercentage >= 25) {
      insightTitle = 'Asociación hormonal moderada';
      insightDetail = `${hormonalBucket.count} de ${denominator} crisis (${hormonalPercentage}%) aparecieron ${windowDesc}. Conviene observar también otros desencadenantes registrados en paralelo.`;
    } else {
      insightTitle = 'Sin predominio claro en la ventana menstrual';
      insightDetail = `Solo ${hormonalBucket.count} de ${denominator} crisis (${hormonalPercentage}%) ocurrieron ${windowDesc}. Revisa la tabla de desencadenantes para evaluar sueño, estrés o ayuno.`;
    }
  } else if (sortedCycles.length === 0 && totalMigraines > 0) {
    insightTitle = 'Falta registrar fechas de menstruación';
    insightDetail = `Tienes ${totalMigraines} crisis registradas, pero ningún periodo menstrual todavía. Agrega el Día 1 de tus últimos ciclos para cruzar ambas líneas de tiempo.`;
  } else if (sortedCycles.length > 0 && totalMigraines === 0) {
    insightTitle = 'Ciclos registrados, sin crisis todavía';
    insightDetail = nextPredictedPeriodStart
      ? `Tu próximo inicio estimado es alrededor del ${formatDayMonthEs(nextPredictedPeriodStart)}. Cuando aparezca una crisis, regístrala para evaluar su fase.`
      : 'Cuando registres crisis de migraña verás aquí su coincidencia con cada fase.';
  }

  return {
    totalMigraines,
    totalCycles: sortedCycles.length,
    avgCycleLength,
    minCycleLength,
    maxCycleLength,
    cycleIntervals,
    regularity,
    ichd,
    avgIntensity: totalMigraines > 0 ? round1(totalIntensity / totalMigraines) : 0,
    avgDuration: totalMigraines > 0 ? round1(totalDuration / totalMigraines) : 0,
    auraPercentage: totalMigraines > 0 ? Math.round((totalAura / totalMigraines) * 100) : 0,
    hormonalCount: hormonalBucket.count,
    hormonalPercentage,
    hormonalAvgIntensity,
    hormonalAvgDuration,
    hormonalAuraPercentage,
    nonHormonalCount,
    nonHormonalAvgIntensity,
    nonHormonalAvgDuration,
    nonHormonalAuraPercentage,
    ovulatoryCount: ovulatoryBucket.count,
    ovulatoryPercentage,
    alignedBins,
    phaseSummaries,
    triggerComparisons,
    medicationEfficacy,
    monthlyTrends,
    currentMonthMedication,
    nextPredictedPeriodStart,
    nextRiskWindowStart,
    nextRiskWindowEnd,
    daysUntilNextPeriod,
    insightTitle,
    insightDetail,
    hasEnoughData,
  };
}
