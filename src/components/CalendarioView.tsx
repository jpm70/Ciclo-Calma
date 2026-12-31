import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarPlus, ClipboardCheck, Plus } from 'lucide-react';
import { PHASE_META, getFlowLabel, getIntensityLabel } from '../constants';
import type { DailyLog, MigraineRecord, PeriodCycle, UserSettings } from '../types';
import {
  buildMonthGrid,
  formatMonthYearEs,
  formatShortDateEs,
  getTodayIso,
} from '../utils/dates';
import { getCycleContextForDate } from '../utils/hormonalAnalysis';

interface CalendarioViewProps {
  migraines: MigraineRecord[];
  cycles: PeriodCycle[];
  dailyLogs: DailyLog[];
  settings: UserSettings;
  onNewMigraineOnDate: (isoDate: string) => void;
  onNewCycleOnDate: (isoDate: string) => void;
  onOpenDailyLogOnDate: (isoDate: string, existing?: DailyLog) => void;
  onEditMigraine: (record: MigraineRecord) => void;
  onEditCycle: (cycle: PeriodCycle) => void;
}

const WEEKDAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarioView({
  migraines,
  cycles,
  dailyLogs,
  settings,
  onNewMigraineOnDate,
  onNewCycleOnDate,
  onOpenDailyLogOnDate,
  onEditMigraine,
  onEditCycle,
}: CalendarioViewProps) {
  const todayIso = getTodayIso();
  const [todayY, todayM] = todayIso.split('-').map(Number);

  const [cursorYear, setCursorYear] = useState(todayY);
  const [cursorMonth0, setCursorMonth0] = useState(todayM - 1);
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);

  const grid = useMemo(
    () => buildMonthGrid(cursorYear, cursorMonth0),
    [cursorYear, cursorMonth0]
  );

  const migrainesByDate = useMemo(() => {
    const map = new Map<string, MigraineRecord[]>();
    for (const m of migraines) {
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [migraines]);

  const dailyByDate = useMemo(() => {
    const map = new Map<string, DailyLog>();
    for (const d of dailyLogs) map.set(d.date, d);
    return map;
  }, [dailyLogs]);

  const cycleStartsMap = useMemo(() => {
    const map = new Map<string, PeriodCycle>();
    for (const c of cycles) map.set(c.startDate, c);
    return map;
  }, [cycles]);

  const prevMonth = () => {
    if (cursorMonth0 === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth0(11);
    } else {
      setCursorMonth0((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (cursorMonth0 === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth0(0);
    } else {
      setCursorMonth0((m) => m + 1);
    }
  };

  const goToday = () => {
    setCursorYear(todayY);
    setCursorMonth0(todayM - 1);
    setSelectedIso(todayIso);
  };

  const selectedContext = getCycleContextForDate(selectedIso, cycles, settings);
  const selectedMigraines = migrainesByDate.get(selectedIso) ?? [];
  const selectedDaily = dailyByDate.get(selectedIso);
  const selectedCycle = cycles.find((c) => {
    if (c.endDate) return selectedIso >= c.startDate && selectedIso <= c.endDate;
    return selectedIso === c.startDate;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-[28px] sm:text-[32px] leading-tight text-[#14212B] dark:text-[#EAF0F5] tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Calendario ciclo y migrañas
          </h1>
          <p className="text-[14px] text-[#556270] dark:text-[#9BA8B4] mt-1">
            Superposición mensual de sangrado, ventanas hormonales estimadas, registro diario y crisis.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Mes anterior"
            className="p-2 bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] text-[#14212B] dark:text-[#EAF0F5]"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="min-w-[144px] text-center text-[14px] font-semibold text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
            {formatMonthYearEs(cursorYear, cursorMonth0)}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Mes siguiente"
            className="p-2 bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] text-[#14212B] dark:text-[#EAF0F5]"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goToday}
            className="ml-1 px-3 py-2 text-[13px] font-medium bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap"
          >
            Hoy
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Month Grid */}
        <div className="lg:col-span-8 bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[#E3E7EC] dark:border-[#24313C] bg-[#F9FAFB] dark:bg-[#1B2630]">
            {WEEKDAYS_ES.map((wd) => (
              <div
                key={wd}
                className="py-2.5 text-center text-[12px] font-medium text-[#556270] dark:text-[#9BA8B4]"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#ECEFF3] dark:divide-[#24313C]">
            {grid.map((cell) => {
              const ctx = getCycleContextForDate(cell.iso, cycles, settings);
              const dayMigraines = migrainesByDate.get(cell.iso) ?? [];
              const dayLog = dailyByDate.get(cell.iso);
              const maxInt = dayMigraines.reduce((mx, m) => Math.max(mx, m.intensity), 0);
              const isSelected = cell.iso === selectedIso;
              const isToday = cell.iso === todayIso;
              const isDay1 = cycleStartsMap.has(cell.iso);

              let bgClass = 'bg-white dark:bg-[#151F27] hover:bg-[#F6F7F9] dark:hover:bg-[#1B2630]';
              if (ctx.isBleedingDay) {
                bgClass = 'bg-[#F9ECEF] dark:bg-[#331C23] hover:bg-[#F4E0E5] dark:hover:bg-[#3E222A]';
              } else if (ctx.isProjectedPeriod) {
                bgClass = 'bg-[#FCF5F7] dark:bg-[#27181E] hover:bg-[#F9ECEF] dark:hover:bg-[#331C23]';
              } else if (ctx.isOvulationWindow) {
                bgClass = 'bg-[#EAF3F1] dark:bg-[#172B27] hover:bg-[#DFECE9] dark:hover:bg-[#1D3530]';
              }

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedIso(cell.iso)}
                  aria-label={`${formatShortDateEs(cell.iso)}${ctx.isBleedingDay ? ', menstruación' : ctx.isProjectedPeriod ? ', menstruación prevista' : ''}${dayMigraines.length > 0 ? `, ${dayMigraines.length} crisis de migraña` : ''}${dayLog ? ', con registro diario' : ''}`}
                  aria-pressed={isSelected}
                  className={`relative min-h-[76px] sm:min-h-[86px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors ${bgClass} ${
                    !cell.inCurrentMonth ? 'opacity-45' : ''
                  } ${
                    isSelected
                      ? 'ring-2 ring-inset ring-[#14212B] dark:ring-[#EAF0F5] z-10'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span
                      className={`font-mono tabular-nums text-[12px] sm:text-[13px] ${
                        isToday
                          ? 'bg-[#14212B] dark:bg-[#EAF0F5] text-white dark:text-[#0D141A] px-1.5 py-0.5 rounded-md font-semibold'
                          : isDay1
                            ? 'text-[#9E3B52] dark:text-[#F094A7] font-semibold'
                            : 'text-[#14212B] dark:text-[#EAF0F5]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {ctx.cycleDay !== null && !ctx.isEstimated && cell.inCurrentMonth && (
                      <span className="hidden sm:inline font-mono tabular-nums text-[10px] text-[#788492] dark:text-[#9BA8B4]">
                        D{ctx.cycleDay}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 mt-1">
                    {isDay1 && (
                      <div className="text-[10px] font-semibold text-[#9E3B52] dark:text-[#F094A7] leading-tight truncate">
                        Inicio{ctx.isWithdrawalCycle ? ' (P)' : ''}
                      </div>
                    )}
                    {!isDay1 && ctx.isProjectedPeriod && (
                      <div className="text-[10px] font-medium text-[#9E3B52] dark:text-[#F094A7] leading-tight truncate">
                        Est.
                      </div>
                    )}
                    {!ctx.isBleedingDay && ctx.isOvulationWindow && (
                      <div className="text-[10px] font-medium text-[#256356] dark:text-[#7FC2B2] leading-tight truncate">
                        Ovul.
                      </div>
                    )}
                    {dayLog && (
                      <div className="text-[9.5px] text-[#2E7466] dark:text-[#7FC2B2] font-medium leading-tight truncate">
                        Diario
                      </div>
                    )}
                    {dayMigraines.length > 0 && (
                      <div
                        className={`text-[10.5px] font-mono tabular-nums font-semibold leading-tight px-1 py-0.5 rounded-[3px] truncate ${
                          maxInt >= 8
                            ? 'bg-[#B42318] text-white'
                            : 'bg-[#355275] text-white'
                        }`}
                      >
                        M {maxInt}/10
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-4 py-3 border-t border-[#E3E7EC] dark:border-[#24313C] flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-[#556270] dark:text-[#9BA8B4]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-[2px] bg-[#F9ECEF] dark:bg-[#331C23] border border-[#E6C5CD] dark:border-[#63303E]"
                aria-hidden="true"
              />
              Menstruación («Est.»: prevista)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-3 rounded-[2px] bg-[#EAF3F1] dark:bg-[#172B27] border border-[#C7DDD8] dark:border-[#2A5149]"
                aria-hidden="true"
              />
              Ovulación est.
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#355275]" aria-hidden="true" />
              Crisis (1–7)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#B42318]" aria-hidden="true" />
              Crisis (8–10)
            </span>
          </div>
        </div>

        {/* Selected Day Detail Panel */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-5 space-y-5">
          <div>
            <p className="text-[12px] font-medium text-[#788492] dark:text-[#9BA8B4]">
              Día seleccionado
            </p>
            <h2
              className="text-[22px] text-[#14212B] dark:text-[#EAF0F5] mt-0.5 tabular-nums"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {formatShortDateEs(selectedIso)}
            </h2>
            <p
              className="text-[13px] mt-1 font-medium"
              style={{ color: PHASE_META[selectedContext.phase].color }}
            >
              {selectedContext.phaseLabel}
              {selectedContext.isEstimated && ' (prevista, sin periodo registrado)'}
              {selectedContext.cycleDay !== null && !selectedContext.isEstimated && (
                <span className="text-[#556270] dark:text-[#9BA8B4] font-normal font-mono tabular-nums">
                  {' · '}Día {selectedContext.cycleDay} del ciclo
                </span>
              )}
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onNewMigraineOnDate(selectedIso)}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-white bg-[#14212B] dark:bg-[#EAF0F5] dark:text-[#0D141A] rounded-lg hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Registrar crisis este día
            </button>
            <button
              type="button"
              onClick={() => onNewCycleOnDate(selectedIso)}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#24313C]"
            >
              <CalendarPlus className="w-4 h-4 text-[#B84A62]" aria-hidden="true" />
              Marcar inicio de periodo
            </button>
            <button
              type="button"
              onClick={() => onOpenDailyLogOnDate(selectedIso, selectedDaily)}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#24313C]"
            >
              <ClipboardCheck className="w-4 h-4 text-[#2E7466] dark:text-[#7FC2B2]" aria-hidden="true" />
              {selectedDaily ? 'Editar registro diario' : 'Añadir registro diario'}
            </button>
          </div>

          {selectedCycle && (
            <div className="pt-4 border-t border-[#E3E7EC] dark:border-[#24313C]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-[#B84A62] dark:text-[#E07A8E]">
                  Periodo registrado
                </h3>
                <button
                  type="button"
                  onClick={() => onEditCycle(selectedCycle)}
                  className="text-[12.5px] font-medium text-[#355275] dark:text-[#8FB0D6]"
                >
                  Editar
                </button>
              </div>
              <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-1 font-mono tabular-nums">
                {formatShortDateEs(selectedCycle.startDate)}
                {selectedCycle.endDate ? ` – ${formatShortDateEs(selectedCycle.endDate)}` : ' (sin fecha de fin)'}
              </p>
              {selectedCycle.isWithdrawalBleeding && (
                <p className="text-[12px] text-[#788492] dark:text-[#9BA8B4] mt-0.5">
                  Sangrado por deprivación (pausa / placebo)
                </p>
              )}
              {selectedCycle.notes && (
                <p className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] mt-1.5">
                  {selectedCycle.notes}
                </p>
              )}
            </div>
          )}

          {selectedDaily && (
            <div className="pt-4 border-t border-[#E3E7EC] dark:border-[#24313C]">
              <h3 className="text-[13px] font-semibold text-[#2E7466] dark:text-[#7FC2B2]">
                Registro diario
              </h3>
              <p className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] mt-1 tabular-nums">
                {[
                  selectedDaily.sleepHours !== undefined && `Sueño ${selectedDaily.sleepHours} h`,
                  selectedDaily.stressLevel && `Estrés ${selectedDaily.stressLevel}/5`,
                  selectedDaily.hydrationOk !== undefined &&
                    (selectedDaily.hydrationOk ? 'Buena hidratación' : 'Baja hidratación'),
                  selectedDaily.flowLevel &&
                    selectedDaily.flowLevel !== 'ninguno' &&
                    `Flujo ${getFlowLabel(selectedDaily.flowLevel).toLowerCase()}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {selectedDaily.prodromalSymptoms.length > 0 && (
                <p className="text-[12.5px] text-[#14212B] dark:text-[#EAF0F5] mt-1">
                  {selectedDaily.prodromalSymptoms.join(' · ')}
                </p>
              )}
              {selectedDaily.notes && (
                <p className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] mt-1">
                  {selectedDaily.notes}
                </p>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-[#E3E7EC] dark:border-[#24313C]">
            <h3 className="text-[13px] font-semibold text-[#14212B] dark:text-[#EAF0F5] mb-2">
              Crisis de este día ({selectedMigraines.length})
            </h3>
            {selectedMigraines.length === 0 ? (
              <p className="text-[13px] text-[#788492] dark:text-[#9BA8B4]">
                Sin crisis de migraña anotadas en esta fecha.
              </p>
            ) : (
              <ul className="divide-y divide-[#ECEFF3] dark:divide-[#24313C]">
                {selectedMigraines.map((m) => (
                  <li key={m.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-[#14212B] dark:text-[#EAF0F5] font-mono tabular-nums">
                        {m.intensity}/10 · {getIntensityLabel(m.intensity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditMigraine(m)}
                        className="text-[12.5px] font-medium text-[#355275] dark:text-[#8FB0D6]"
                      >
                        Editar
                      </button>
                    </div>
                    <p className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] mt-0.5 tabular-nums">
                      {m.durationHours} h{m.startTime ? ` · Inicio ${m.startTime}` : ''}
                      {m.aura ? ' · Con aura' : ''}
                    </p>
                    {m.medication && (
                      <p className="text-[12.5px] text-[#788492] dark:text-[#9BA8B4] mt-0.5">
                        {m.medication}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
