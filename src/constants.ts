import type {
  ContraceptiveMethod,
  DailyFlowLevel,
  HormonalPhaseKey,
  PainLocation,
  ReliefLevel,
  UserSettings,
} from './types';

export const DEFAULT_SETTINGS: UserSettings = {
  defaultCycleLength: 28,
  defaultPeriodLength: 5,
  windowDaysBefore: 2,
  windowDaysAfter: 2,
  contraceptiveMethod: 'ninguno',
  medicationWarningDays: 10,
};

export const CONTRACEPTIVE_METHODS: { value: ContraceptiveMethod; label: string; note: string }[] = [
  { value: 'ninguno', label: 'Sin anticoncepción hormonal', note: 'Ciclo natural.' },
  {
    value: 'pildora_combinada',
    label: 'Píldora combinada',
    note: 'La caída de estrógenos suele ocurrir en la semana de pausa o placebo.',
  },
  {
    value: 'pildora_progestageno',
    label: 'Minipíldora (solo gestágeno)',
    note: 'Sin semana de pausa estrogénica; los sangrados pueden ser irregulares.',
  },
  {
    value: 'anillo_parche',
    label: 'Anillo vaginal o parche',
    note: 'Evalúa las crisis al retirar el dispositivo en la semana de descanso.',
  },
  {
    value: 'diu_hormonal',
    label: 'DIU hormonal',
    note: 'Puede reducir o espaciar el sangrado manteniendo fluctuaciones propias.',
  },
  {
    value: 'diu_cobre',
    label: 'DIU de cobre',
    note: 'No hormonal; el ciclo ovulatorio sigue su ritmo natural.',
  },
  {
    value: 'trh',
    label: 'Terapia hormonal sustitutiva',
    note: 'Útil anotar los días de cambio de pauta o pausa.',
  },
  {
    value: 'otro',
    label: 'Otro método',
    note: 'Anota detalles en las notas de cada ciclo.',
  },
];

/** Hormonal methods replace the natural cycle, so ovulation and phases cannot be inferred. */
export function hasEstimatedPhases(method?: ContraceptiveMethod): boolean {
  return !method || method === 'ninguno' || method === 'diu_cobre' || method === 'otro';
}

export const DAILY_FLOW_LEVELS: { value: DailyFlowLevel; label: string }[] = [
  { value: 'ninguno', label: 'Sin sangrado' },
  { value: 'manchado', label: 'Manchado' },
  { value: 'ligero', label: 'Ligero' },
  { value: 'moderado', label: 'Moderado' },
  { value: 'abundante', label: 'Abundante' },
];

export const PRODROMAL_SYMPTOMS: string[] = [
  'Sensibilidad en senos',
  'Hinchazón',
  'Cambios de ánimo',
  'Cansancio intenso',
  'Rigidez cervical',
  'Antojos',
  'Bostezos frecuentes',
  'Insomnio',
];

export const PAIN_LOCATIONS: { value: PainLocation; label: string }[] = [
  { value: 'unilateral_izq', label: 'Unilateral izquierda' },
  { value: 'unilateral_der', label: 'Unilateral derecha' },
  { value: 'bilateral', label: 'Bilateral (ambos lados)' },
  { value: 'frontal', label: 'Frontal / frente' },
  { value: 'occipital', label: 'Occipital / nuca' },
];

export const RELIEF_LEVELS: { value: ReliefLevel; label: string }[] = [
  { value: 'completo', label: 'Alivio completo' },
  { value: 'parcial', label: 'Alivio parcial' },
  { value: 'sin_alivio', label: 'Sin alivio' },
  { value: 'no_tomo', label: 'No tomé medicación' },
];

export const COMMON_SYMPTOMS: string[] = [
  'Fotofobia',
  'Fonofobia',
  'Náuseas',
  'Vómitos',
  'Mareos',
  'Tensión cervical',
  'Visión borrosa',
  'Fatiga',
];

export const COMMON_TRIGGERS: string[] = [
  'Estrés',
  'Falta de sueño',
  'Ayuno',
  'Cafeína',
  'Pantallas',
  'Cambio de clima',
  'Deshidratación',
  'Alcohol',
  'Ninguno evidente',
];

export const PHASE_META: Record<
  HormonalPhaseKey,
  { label: string; shortLabel: string; description: string; color: string; softBg: string }
> = {
  menstrual_ventana: {
    label: 'Ventana menstrual',
    shortLabel: 'Menstrual',
    description: 'Caída rápida de estrógenos alrededor del Día 1.',
    color: 'var(--phase-menstrual)',
    softBg: '#F9ECEF',
  },
  ovulatoria: {
    label: 'Ventana ovulatoria',
    shortLabel: 'Ovulatoria',
    description: 'Pico y descenso abrupto de estrógenos hacia mitad de ciclo.',
    color: 'var(--phase-ovulatoria)',
    softBg: '#EAF3F1',
  },
  folicular: {
    label: 'Fase folicular',
    shortLabel: 'Folicular',
    description: 'Estrógenos en ascenso progresivo tras la menstruación.',
    color: 'var(--phase-folicular)',
    softBg: '#EEF2F6',
  },
  lutea: {
    label: 'Fase lútea',
    shortLabel: 'Lútea',
    description: 'Progesterona elevada antes del descenso premenstrual.',
    color: 'var(--phase-lutea)',
    softBg: '#F3F0F6',
  },
  resto: {
    label: 'Resto del ciclo',
    shortLabel: 'Resto',
    description: 'Con anticoncepción u otra terapia hormonal no se estiman ovulación ni fases.',
    color: 'var(--phase-folicular)',
    softBg: '#EEF2F6',
  },
  sin_ciclo: {
    label: 'Sin ciclo cercano',
    shortLabel: 'Sin ciclo',
    description: 'Falta registrar un periodo cercano para poder clasificar.',
    color: 'var(--phase-sin-ciclo)',
    softBg: '#F0F2F5',
  },
};

export function getIntensityLabel(intensity: number): string {
  if (intensity <= 3) return 'Leve';
  if (intensity <= 6) return 'Moderada';
  if (intensity <= 8) return 'Intensa';
  return 'Severa';
}

export function getLocationLabel(location: PainLocation): string {
  return PAIN_LOCATIONS.find((l) => l.value === location)?.label ?? location;
}

export function getReliefLabel(level: ReliefLevel): string {
  return RELIEF_LEVELS.find((r) => r.value === level)?.label ?? level;
}

export function getContraceptiveLabel(method?: ContraceptiveMethod): string {
  return (
    CONTRACEPTIVE_METHODS.find((m) => m.value === (method ?? 'ninguno'))?.label ??
    'Sin anticoncepción hormonal'
  );
}

export function getFlowLabel(flow?: DailyFlowLevel): string {
  return DAILY_FLOW_LEVELS.find((f) => f.value === (flow ?? 'ninguno'))?.label ?? 'Sin sangrado';
}
