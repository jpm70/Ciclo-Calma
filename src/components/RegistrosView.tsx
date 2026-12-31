import { useMemo, useState } from 'react';
import { CalendarPlus, ClipboardCheck, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  PHASE_META,
  getFlowLabel,
  getIntensityLabel,
  getLocationLabel,
  hasEstimatedPhases,
} from '../constants';
import type {
  DailyLog,
  HormonalPhaseKey,
  MigraineRecord,
  PeriodCycle,
  UserSettings,
} from '../types';
import { addDays, diffDays, formatShortDateEs, getTodayIso } from '../utils/dates';
import { getCrisisContext } from '../utils/hormonalAnalysis';

interface RegistrosViewProps {
  migraines: MigraineRecord[];
  cycles: PeriodCycle[];
  dailyLogs: DailyLog[];
  settings: UserSettings;
  onNewMigraine: () => void;
  onNewCycle: () => void;
  onNewDailyLog: () => void;
  onEditMigraine: (record: MigraineRecord) => void;
  onDeleteMigraine: (id: string) => void;
  onEditCycle: (cycle: PeriodCycle) => void;
  onDeleteCycle: (id: string) => void;
  onEditDailyLog: (log: DailyLog) => void;
  onDeleteDailyLog: (id: string) => void;
}

type RecordFilter = 'todos' | 'migranas' | 'periodos' | 'diarios';
type DateRangeFilter = 'all' | '3m' | '6m' | '12m';
type AuraFilter = 'all' | 'con' | 'sin';

interface UnifiedRow {
  kind: 'mig' | 'cyc' | 'day';
  id: string;
  sortDate: string;
  migraine?: MigraineRecord;
  cycle?: PeriodCycle;
  dailyLog?: DailyLog;
  phase?: HormonalPhaseKey;
  phaseLabel?: string;
  offset?: number | null;
}

export function RegistrosView({
  migraines,
  cycles,
  dailyLogs,
  settings,
  onNewMigraine,
  onNewCycle,
  onNewDailyLog,
  onEditMigraine,
  onDeleteMigraine,
  onEditCycle,
  onDeleteCycle,
  onEditDailyLog,
  onDeleteDailyLog,
}: RegistrosViewProps) {
  const [typeFilter, setTypeFilter] = useState<RecordFilter>('todos');
  const [phaseFilter, setPhaseFilter] = useState<'todas' | HormonalPhaseKey>('todas');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [minIntensity, setMinIntensity] = useState<number>(0);
  const [auraFilter, setAuraFilter] = useState<AuraFilter>('all');
  const [medicationFilter, setMedicationFilter] = useState<string>('todas');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const medicationOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of migraines) {
      const med = m.medication?.trim();
      if (!med) continue;
      const key = med.toLowerCase();
      if (!map.has(key)) map.set(key, med);
    }
    return Array.from(map.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [migraines]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (dateRange !== 'all') count += 1;
    if (phaseFilter !== 'todas') count += 1;
    if (minIntensity > 0) count += 1;
    if (auraFilter !== 'all') count += 1;
    if (medicationFilter !== 'todas') count += 1;
    return count;
  }, [dateRange, phaseFilter, minIntensity, auraFilter, medicationFilter]);

  const resetFilters = () => {
    setQuery('');
    setDateRange('all');
    setPhaseFilter('todas');
    setMinIntensity(0);
    setAuraFilter('all');
    setMedicationFilter('todas');
  };

  const rows = useMemo<UnifiedRow[]>(() => {
    const q = query.trim().toLowerCase();
    const todayIso = getTodayIso();
    const cutoffIso =
      dateRange === '3m'
        ? addDays(todayIso, -92)
        : dateRange === '6m'
          ? addDays(todayIso, -183)
          : dateRange === '12m'
            ? addDays(todayIso, -365)
            : null;

    const list: UnifiedRow[] = [];
    const hasMigraineOnlyFilter =
      minIntensity > 0 || auraFilter !== 'all' || medicationFilter !== 'todas';

    if (typeFilter === 'todos' || typeFilter === 'migranas') {
      for (const m of migraines) {
        if (cutoffIso && m.date < cutoffIso) continue;
        if (minIntensity > 0 && m.intensity < minIntensity) continue;
        if (auraFilter === 'con' && !m.aura) continue;
        if (auraFilter === 'sin' && m.aura) continue;
        if (
          medicationFilter !== 'todas' &&
          (m.medication?.trim().toLowerCase() ?? '') !== medicationFilter
        ) {
          continue;
        }

        const ctx = getCrisisContext(m.date, cycles, settings);
        if (phaseFilter !== 'todas' && ctx.phase !== phaseFilter) continue;
        if (q) {
          const hay = [
            m.date,
            m.medication ?? '',
            m.notes ?? '',
            getLocationLabel(m.location),
            ctx.phaseLabel,
            ...m.symptoms,
            ...m.triggers,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({
          kind: 'mig',
          id: m.id,
          sortDate: m.date,
          migraine: m,
          phase: ctx.phase,
          phaseLabel: ctx.phaseLabel,
          offset: ctx.offsetFromPeriodStart,
        });
      }
    }

    if (
      (typeFilter === 'todos' || typeFilter === 'periodos') &&
      phaseFilter === 'todas' &&
      !hasMigraineOnlyFilter
    ) {
      for (const c of cycles) {
        if (cutoffIso && c.startDate < cutoffIso) continue;
        if (q) {
          const hay = [
            c.startDate,
            c.endDate ?? '',
            c.flowIntensity ?? '',
            c.isWithdrawalBleeding ? 'deprivacion pausa' : '',
            c.notes ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({
          kind: 'cyc',
          id: c.id,
          sortDate: c.startDate,
          cycle: c,
        });
      }
    }

    if ((typeFilter === 'todos' || typeFilter === 'diarios') && !hasMigraineOnlyFilter) {
      for (const d of dailyLogs) {
        if (cutoffIso && d.date < cutoffIso) continue;
        const ctx = getCrisisContext(d.date, cycles, settings);
        if (phaseFilter !== 'todas' && ctx.phase !== phaseFilter) continue;
        if (q) {
          const hay = [
            d.date,
            d.notes ?? '',
            getFlowLabel(d.flowLevel),
            ctx.phaseLabel,
            ...d.prodromalSymptoms,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({
          kind: 'day',
          id: d.id,
          sortDate: d.date,
          dailyLog: d,
          phase: ctx.phase,
          phaseLabel: ctx.phaseLabel,
        });
      }
    }

    return list.sort((a, b) => b.sortDate.localeCompare(a.sortDate));
  }, [
    migraines,
    cycles,
    dailyLogs,
    settings,
    typeFilter,
    phaseFilter,
    dateRange,
    minIntensity,
    auraFilter,
    medicationFilter,
    query,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1
            className="text-[28px] sm:text-[32px] leading-tight text-[#14212B] dark:text-[#EAF0F5] tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Historial de registros
          </h1>
          <p className="text-[14px] text-[#556270] dark:text-[#9BA8B4] mt-1 tabular-nums">
            {migraines.length} crisis · {cycles.length}{' '}
            {cycles.length === 1 ? 'periodo' : 'periodos'} · {dailyLogs.length}{' '}
            {dailyLogs.length === 1 ? 'nota diaria' : 'notas diarias'} guardados localmente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onNewDailyLog}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4 text-[#2E7466] dark:text-[#5FB5A3]" aria-hidden="true" />
            Diario
          </button>
          <button
            type="button"
            onClick={onNewCycle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] transition-colors whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4 text-[#B84A62] dark:text-[#E58A9D]" aria-hidden="true" />
            Periodo
          </button>
          <button
            type="button"
            onClick={onNewMigraine}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#14212B] dark:bg-[#355275] rounded-lg hover:bg-[#233443] dark:hover:bg-[#2B4666] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Registrar crisis
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrar por tipo de registro"
            className="inline-flex items-center gap-1 p-1 bg-[#ECEFF3] dark:bg-[#151F27] border border-transparent dark:border-[#24313C] rounded-lg overflow-x-auto max-w-full self-start"
          >
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'migranas', label: 'Crisis' },
                { id: 'periodos', label: 'Periodos' },
                { id: 'diarios', label: 'Registros diarios' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={typeFilter === tab.id}
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === tab.id
                    ? 'bg-white dark:bg-[#23323E] text-[#14212B] dark:text-[#EAF0F5] shadow-xs'
                    : 'text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-[#EAF0F5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#788492] dark:text-[#7E8E9B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar medicación, síntoma, nota..."
                aria-label="Buscar en registros"
                className="w-full sm:w-[260px] pl-9 pr-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] placeholder:text-[#788492] dark:placeholder:text-[#7E8E9B]"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              aria-expanded={showAdvanced}
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 text-[13px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showAdvanced || activeAdvancedCount > 0
                  ? 'bg-[#EEF2F6] dark:bg-[#1E2B35] border-[#355275]/40 dark:border-[#6E94C4]/40 text-[#14212B] dark:text-[#EAF0F5]'
                  : 'bg-white dark:bg-[#151F27] border-[#CBD2DA] dark:border-[#30404D] text-[#556270] dark:text-[#9BA8B4] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              Filtros{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
            </button>
          </div>
        </div>

        {(showAdvanced || activeAdvancedCount > 0) && (
          <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                  Rango de fechas
                </span>
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
                  aria-label="Filtrar por rango de fechas"
                  className="w-full px-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
                >
                  <option value="all">Todo el historial</option>
                  <option value="3m">Últimos 3 meses</option>
                  <option value="6m">Últimos 6 meses</option>
                  <option value="12m">Últimos 12 meses</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                  Fase hormonal
                </span>
                <select
                  value={phaseFilter}
                  onChange={(e) => setPhaseFilter(e.target.value as 'todas' | HormonalPhaseKey)}
                  disabled={typeFilter === 'periodos'}
                  aria-label="Filtrar por fase hormonal"
                  className="w-full px-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] disabled:opacity-50"
                >
                  <option value="todas">Todas las fases</option>
                  <option value="menstrual_ventana">Ventana menstrual</option>
                  {hasEstimatedPhases(settings.contraceptiveMethod) ? (
                    <>
                      <option value="ovulatoria">Ventana ovulatoria</option>
                      <option value="folicular">Fase folicular</option>
                      <option value="lutea">Fase lútea</option>
                    </>
                  ) : (
                    <option value="resto">Resto del ciclo</option>
                  )}
                  <option value="sin_ciclo">Sin ciclo cercano</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                  Intensidad mínima
                </span>
                <select
                  value={minIntensity}
                  onChange={(e) => setMinIntensity(Number(e.target.value))}
                  disabled={typeFilter === 'periodos' || typeFilter === 'diarios'}
                  aria-label="Filtrar por intensidad mínima"
                  className="w-full px-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] disabled:opacity-50"
                >
                  <option value={0}>Cualquiera (1–10)</option>
                  <option value={4}>4/10 o más</option>
                  <option value={6}>6/10 o más</option>
                  <option value={8}>8/10 o más (intensa)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                  Aura
                </span>
                <select
                  value={auraFilter}
                  onChange={(e) => setAuraFilter(e.target.value as AuraFilter)}
                  disabled={typeFilter === 'periodos' || typeFilter === 'diarios'}
                  aria-label="Filtrar por presencia de aura"
                  className="w-full px-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] disabled:opacity-50"
                >
                  <option value="all">Con o sin aura</option>
                  <option value="con">Solo con aura</option>
                  <option value="sin">Solo sin aura</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                  Medicación
                </span>
                <select
                  value={medicationFilter}
                  onChange={(e) => setMedicationFilter(e.target.value)}
                  disabled={typeFilter === 'periodos' || typeFilter === 'diarios'}
                  aria-label="Filtrar por medicación"
                  className="w-full px-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] disabled:opacity-50"
                >
                  <option value="todas">Todas</option>
                  {medicationOptions.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1 text-[12.5px]">
              <span className="text-[#788492] dark:text-[#7E8E9B] tabular-nums">
                Mostrando {rows.length} {rows.length === 1 ? 'resultado' : 'resultados'}
              </span>
              {(activeAdvancedCount > 0 || query.trim().length > 0) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 font-medium text-[#355275] dark:text-[#8BB0DC] hover:underline"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  Limpiar filtros
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-[14.5px] font-medium text-[#14212B] dark:text-[#EAF0F5]">
              No hay registros que coincidan
            </p>
            <p className="text-[13px] text-[#788492] dark:text-[#7E8E9B] mt-1">
              {migraines.length === 0 && cycles.length === 0 && dailyLogs.length === 0
                ? 'Añade tu primer periodo, crisis de migraña o nota diaria para empezar a ver tu historial.'
                : 'Prueba a cambiar los filtros o la búsqueda.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E3E7EC] dark:border-[#24313C] bg-[#F9FAFB] dark:bg-[#19242D] text-[#556270] dark:text-[#9BA8B4]">
                  <th className="text-left font-medium py-2.5 px-4">Fecha</th>
                  <th className="text-left font-medium py-2.5 px-3">Tipo</th>
                  <th className="text-left font-medium py-2.5 px-3">Contexto / Fase</th>
                  <th className="text-left font-medium py-2.5 px-3">Detalle</th>
                  <th className="text-right font-medium py-2.5 px-3">Dato clave</th>
                  <th className="text-right font-medium py-2.5 px-4">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFF3] dark:divide-[#202C36]">
                {rows.map((row) => {
                  const isConfirming = confirmDeleteId === row.id;

                  if (row.kind === 'mig' && row.migraine) {
                    const m = row.migraine;
                    const phaseColor = row.phase ? PHASE_META[row.phase].color : '#556270';
                    const details = [
                      m.aura ? 'Con aura' : null,
                      m.medication || null,
                      m.triggers.length > 0 ? m.triggers.slice(0, 2).join(', ') : null,
                      m.notes || null,
                    ].filter(Boolean);

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#F6F7F9] dark:hover:bg-[#1B2630] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                          {formatShortDateEs(m.date)}
                          {m.startTime && (
                            <span className="text-[#788492] dark:text-[#7E8E9B]"> · {m.startTime}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-medium text-[#355275] dark:text-[#8BB0DC]">
                            Migraña
                          </span>
                          <span className="text-[#788492] dark:text-[#7E8E9B] font-mono tabular-nums">
                            {' · '}
                            {m.intensity}/10 ({getIntensityLabel(m.intensity)})
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span style={{ color: phaseColor }} className="font-medium">
                            {row.phaseLabel}
                          </span>
                          {row.offset !== null && row.offset !== undefined && (
                            <span className="text-[#788492] dark:text-[#7E8E9B] font-mono tabular-nums">
                              {' · '}
                              {row.offset === 0
                                ? 'D1'
                                : row.offset > 0
                                  ? `+${row.offset}d`
                                  : `${row.offset}d`}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[#556270] dark:text-[#9BA8B4] max-w-[110px] 2xl:max-w-[260px] truncate">
                          {details.length > 0 ? details.join(' · ') : getLocationLabel(m.location)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                          {m.durationHours} h
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteMigraine(m.id);
                                  setConfirmDeleteId(null);
                                }}
                                aria-label={`Confirmar eliminación de crisis del ${formatShortDateEs(m.date)}`}
                                className="text-[#B42318] dark:text-[#F89C95] font-semibold hover:underline"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onEditMigraine(m)}
                                aria-label={`Editar crisis del ${formatShortDateEs(m.date)}`}
                                className="text-[#355275] dark:text-[#8BB0DC] hover:text-[#14212B] dark:hover:text-white font-medium"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(m.id)}
                                aria-label={`Eliminar crisis del ${formatShortDateEs(m.date)}`}
                                className="text-[#788492] dark:text-[#7E8E9B] hover:text-[#B42318] dark:hover:text-[#F89C95]"
                              >
                                Eliminar
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  }

                  if (row.kind === 'cyc' && row.cycle) {
                    const c = row.cycle;
                    const daysCount = c.endDate ? diffDays(c.endDate, c.startDate) + 1 : null;
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FCF5F7] dark:hover:bg-[#23191F] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                          {formatShortDateEs(c.startDate)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-medium text-[#B84A62] dark:text-[#E58A9D]">
                            {c.isWithdrawalBleeding ? 'Sangrado en pausa' : 'Periodo menstrual'}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-[#556270] dark:text-[#9BA8B4]">
                          Día 1 de ciclo
                          {c.flowIntensity ? ` · Flujo ${c.flowIntensity}` : ''}
                        </td>
                        <td className="py-3 px-3 text-[#556270] dark:text-[#9BA8B4] max-w-[110px] 2xl:max-w-[260px] truncate">
                          {c.endDate
                            ? `Hasta ${formatShortDateEs(c.endDate)}${c.notes ? ` · ${c.notes}` : ''}`
                            : c.notes || 'Sin fecha de fin registrada'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                          {daysCount !== null ? `${daysCount} d` : 'En curso'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCycle(c.id);
                                  setConfirmDeleteId(null);
                                }}
                                aria-label={`Confirmar eliminación de periodo del ${formatShortDateEs(c.startDate)}`}
                                className="text-[#B42318] dark:text-[#F89C95] font-semibold hover:underline"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onEditCycle(c)}
                                aria-label={`Editar periodo del ${formatShortDateEs(c.startDate)}`}
                                className="text-[#355275] dark:text-[#8BB0DC] hover:text-[#14212B] dark:hover:text-white font-medium"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(c.id)}
                                aria-label={`Eliminar periodo del ${formatShortDateEs(c.startDate)}`}
                                className="text-[#788492] dark:text-[#7E8E9B] hover:text-[#B42318] dark:hover:text-[#F89C95]"
                              >
                                Eliminar
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  }

                  if (row.kind === 'day' && row.dailyLog) {
                    const d = row.dailyLog;
                    const phaseColor = row.phase ? PHASE_META[row.phase].color : '#556270';
                    const details = [
                      d.stressLevel ? `Estrés ${d.stressLevel}/5` : null,
                      d.hydrationOk !== undefined
                        ? d.hydrationOk
                          ? 'Buena hidratación'
                          : 'Baja hidratación'
                        : null,
                      d.flowLevel && d.flowLevel !== 'ninguno'
                        ? `Flujo ${getFlowLabel(d.flowLevel).toLowerCase()}`
                        : null,
                      d.prodromalSymptoms.length > 0
                        ? d.prodromalSymptoms.slice(0, 2).join(', ')
                        : null,
                      d.notes || null,
                    ].filter(Boolean);

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#F3F8F6] dark:hover:bg-[#162321] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                          {formatShortDateEs(d.date)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-medium text-[#2E7466] dark:text-[#5FB5A3]">
                            Registro diario
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span style={{ color: phaseColor }} className="font-medium">
                            {row.phaseLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#556270] dark:text-[#9BA8B4] max-w-[110px] 2xl:max-w-[260px] truncate">
                          {details.length > 0 ? details.join(' · ') : 'Seguimiento sin notas'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                          {d.sleepHours !== undefined ? `${d.sleepHours} h sueño` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteDailyLog(d.id);
                                  setConfirmDeleteId(null);
                                }}
                                aria-label={`Confirmar eliminación de registro diario del ${formatShortDateEs(d.date)}`}
                                className="text-[#B42318] dark:text-[#F89C95] font-semibold hover:underline"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onEditDailyLog(d)}
                                aria-label={`Editar registro diario del ${formatShortDateEs(d.date)}`}
                                className="text-[#355275] dark:text-[#8BB0DC] hover:text-[#14212B] dark:hover:text-white font-medium"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(d.id)}
                                aria-label={`Eliminar registro diario del ${formatShortDateEs(d.date)}`}
                                className="text-[#788492] dark:text-[#7E8E9B] hover:text-[#B42318] dark:hover:text-[#F89C95]"
                              >
                                Eliminar
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  }

                  return null;
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
