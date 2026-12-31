export type PainLocation =
  | 'unilateral_izq'
  | 'unilateral_der'
  | 'bilateral'
  | 'frontal'
  | 'occipital';

export type ReliefLevel = 'completo' | 'parcial' | 'sin_alivio' | 'no_tomo';

export type HormonalPhaseKey =
  | 'menstrual_ventana'
  | 'folicular'
  | 'ovulatoria'
  | 'lutea'
  | 'resto'
  | 'sin_ciclo';

export type ContraceptiveMethod =
  | 'ninguno'
  | 'pildora_combinada'
  | 'pildora_progestageno'
  | 'anillo_parche'
  | 'diu_hormonal'
  | 'diu_cobre'
  | 'trh'
  | 'otro';

export type DailyFlowLevel =
  | 'ninguno'
  | 'manchado'
  | 'ligero'
  | 'moderado'
  | 'abundante';

export type IchdClassificationCode =
  | 'menstrual_pura'
  | 'relacionada_menstruacion'
  | 'no_menstrual'
  | 'insuficiente';

export interface MigraineRecord {
  id: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  durationHours: number; // > 0, up to 168
  intensity: number; // 1 to 10
  aura: boolean;
  location: PainLocation;
  symptoms: string[];
  triggers: string[];
  medication?: string;
  reliefLevel: ReliefLevel;
  notes?: string;
}

export interface PeriodCycle {
  id: string;
  startDate: string; // YYYY-MM-DD (Day 1 of bleeding)
  endDate?: string; // YYYY-MM-DD (inclusive last day of bleeding)
  flowIntensity?: 'ligero' | 'moderado' | 'abundante';
  /** Marks withdrawal bleeding during pill/ring/patch placebo or break week */
  isWithdrawalBleeding?: boolean;
  notes?: string;
}

export interface DailyLog {
  id: string;
  date: string; // YYYY-MM-DD
  sleepHours?: number; // 0..24
  stressLevel?: number; // 1..5
  hydrationOk?: boolean;
  flowLevel?: DailyFlowLevel;
  prodromalSymptoms: string[];
  notes?: string;
}

export interface UserSettings {
  defaultCycleLength: number; // e.g., 28
  defaultPeriodLength: number; // e.g., 5
  windowDaysBefore: number; // e.g., 2 (days -2, -1 before Day 1)
  windowDaysAfter: number; // e.g., 2 (ICHD-3: Day 1 ± 2 -> offset 0..+2)
  contraceptiveMethod?: ContraceptiveMethod;
  /** Optional monthly acute medication days warning threshold (clinical default 10) */
  medicationWarningDays?: number;
}

export interface AppDataPayload {
  version: 1 | 2;
  exportedAt: string;
  lastExportedAt?: string;
  changesSinceExport?: number;
  migraines: MigraineRecord[];
  cycles: PeriodCycle[];
  dailyLogs?: DailyLog[];
  settings: UserSettings;
  isDemoData?: boolean;
}

export interface DayCycleContext {
  phase: HormonalPhaseKey;
  phaseLabel: string;
  shortLabel: string;
  offsetFromPeriodStart: number | null;
  cycleDay: number | null;
  isBleedingDay: boolean;
  isProjectedPeriod: boolean;
  /** Depends on a predicted period that has not been logged */
  isEstimated: boolean;
  isOvulationWindow: boolean;
  isWithdrawalCycle: boolean;
  referenceCycleLength: number;
}

export interface AlignedDayBin {
  offset: number;
  label: string;
  count: number;
  avgIntensity: number;
  avgDuration: number;
  auraCount: number;
  dates: string[];
  estrogenRef: number;
  progesteroneRef: number;
}

export interface PhaseSummary {
  phase: HormonalPhaseKey;
  label: string;
  description: string;
  count: number;
  percentage: number;
  avgIntensity: number;
  avgDuration: number;
  auraCount: number;
}

export interface TriggerComparison {
  trigger: string;
  total: number;
  hormonalCount: number;
  otherCount: number;
}

export interface MedicationEfficacy {
  medication: string;
  total: number;
  completo: number;
  parcial: number;
  sinAlivio: number;
  completeRate: number;
  hormonalUses: number;
  hormonalCompleteRate: number | null;
  otherUses: number;
  otherCompleteRate: number | null;
}

export interface MonthlyMedicationUsage {
  monthKey: string; // YYYY-MM
  label: string;
  medicatedDays: number;
  totalMigraineDays: number;
  totalCrises: number;
  hormonalCrises: number;
  otherCrises: number;
  avgIntensity: number;
  isOveruseWarning: boolean;
}

export interface CycleIntervalDetail {
  startDate: string;
  nextStartDate: string;
  days: number;
  isIrregular: boolean;
}

export interface CycleRegularitySummary {
  evaluatedIntervals: number;
  avgLength: number | null;
  minLength: number | null;
  maxLength: number | null;
  spreadDays: number | null;
  irregularCount: number;
  statusLabel: string;
  details: CycleIntervalDetail[];
}

export interface IchdClassification {
  code: IchdClassificationCode;
  title: string;
  detail: string;
  cyclesEvaluated: number;
  cyclesWithMenstrualMigraine: number;
}

export interface CorrelationSummary {
  totalMigraines: number;
  totalCycles: number;
  avgCycleLength: number | null;
  minCycleLength: number | null;
  maxCycleLength: number | null;
  cycleIntervals: number[];
  regularity: CycleRegularitySummary;
  ichd: IchdClassification;
  avgIntensity: number;
  avgDuration: number;
  auraPercentage: number;
  hormonalCount: number;
  hormonalPercentage: number;
  hormonalAvgIntensity: number;
  hormonalAvgDuration: number;
  hormonalAuraPercentage: number;
  nonHormonalCount: number;
  nonHormonalAvgIntensity: number;
  nonHormonalAvgDuration: number;
  nonHormonalAuraPercentage: number;
  ovulatoryCount: number;
  ovulatoryPercentage: number;
  alignedBins: AlignedDayBin[];
  phaseSummaries: PhaseSummary[];
  triggerComparisons: TriggerComparison[];
  medicationEfficacy: MedicationEfficacy[];
  monthlyTrends: MonthlyMedicationUsage[];
  currentMonthMedication: MonthlyMedicationUsage | null;
  nextPredictedPeriodStart: string | null;
  nextRiskWindowStart: string | null;
  nextRiskWindowEnd: string | null;
  daysUntilNextPeriod: number | null;
}

export interface BackupReminderStatus {
  shouldRemind: boolean;
  daysSinceExport: number | null;
  changesSinceExport: number;
  reason: string | null;
}

export type AppView = 'resumen' | 'calendario' | 'registros' | 'informe' | 'datos';
