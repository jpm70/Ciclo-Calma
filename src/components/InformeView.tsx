import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import {
  PHASE_META,
  getContraceptiveLabel,
  getIntensityLabel,
  getReliefLabel,
} from '../constants';
import type { MigraineRecord, PeriodCycle, UserSettings } from '../types';
import { addDays, formatShortDateEs, getTodayIso } from '../utils/dates';
import {
  computeCorrelationSummary,
  getCycleContextForDate,
} from '../utils/hormonalAnalysis';

interface InformeViewProps {
  migraines: MigraineRecord[];
  cycles: PeriodCycle[];
  settings: UserSettings;
}

type RangeKey = '3m' | '6m' | '12m' | 'all';

export function InformeView({ migraines, cycles, settings }: InformeViewProps) {
  const [range, setRange] = useState<RangeKey>('6m');
  const todayIso = getTodayIso();

  const filteredMigraines = useMemo(() => {
    if (range === 'all') return [...migraines].sort((a, b) => b.date.localeCompare(a.date));
    const days = range === '3m' ? 92 : range === '6m' ? 183 : 365;
    const cutoff = addDays(todayIso, -days);
    return migraines
      .filter((m) => m.date >= cutoff)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [migraines, range, todayIso]);

  const filteredCycles = useMemo(() => {
    if (range === 'all') return [...cycles].sort((a, b) => b.startDate.localeCompare(a.startDate));
    const days = range === '3m' ? 92 : range === '6m' ? 183 : 365;
    const cutoff = addDays(todayIso, -days - 45);
    return cycles
      .filter((c) => c.startDate >= cutoff)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [cycles, range, todayIso]);

  const summary = useMemo(
    () => computeCorrelationSummary(filteredMigraines, filteredCycles, settings, todayIso),
    [filteredMigraines, filteredCycles, settings, todayIso]
  );

  const rangeLabel =
    range === '3m'
      ? 'Últimos 3 meses'
      : range === '6m'
        ? 'Últimos 6 meses'
        : range === '12m'
          ? 'Último año'
          : 'Todo el historial';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Controls bar (hidden on print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-[28px] sm:text-[32px] leading-tight text-[#14212B] dark:text-[#EAF0F5] tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Informe para consulta médica
          </h1>
          <p className="text-[14px] text-[#556270] dark:text-[#9BA8B4] mt-1">
            Resumen clínico imprimible o exportable a PDF para compartir en neurología o ginecología.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="tablist"
            aria-label="Periodo del informe"
            className="inline-flex items-center gap-1 p-1 bg-[#ECEFF3] dark:bg-[#1B2630] rounded-lg"
          >
            {(
              [
                { id: '3m', label: '3 meses' },
                { id: '6m', label: '6 meses' },
                { id: '12m', label: '12 meses' },
                { id: 'all', label: 'Todo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={range === opt.id}
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  range === opt.id
                    ? 'bg-white dark:bg-[#273642] text-[#14212B] dark:text-[#EAF0F5] shadow-xs'
                    : 'text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-[#EAF0F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-white bg-[#14212B] dark:bg-[#EAF0F5] dark:text-[#0D141A] rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Imprimir / Guardar PDF
          </button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <article className="print-sheet bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-6 sm:p-8 space-y-7">
        {/* Report Header */}
        <header className="border-b border-[#E3E7EC] dark:border-[#24313C] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-[#788492] dark:text-[#9BA8B4]">
              Ciclo & Calma · Resumen de seguimiento personal
            </p>
            <h2
              className="text-[24px] text-[#14212B] dark:text-[#EAF0F5] mt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Registro de migraña y ciclo hormonal
            </h2>
            <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-1">
              Periodo evaluado: {rangeLabel} · Ventana menstrual: -{settings.windowDaysBefore} a +
              {settings.windowDaysAfter} días del Día 1
            </p>
          </div>
          <div className="sm:text-right text-[12.5px] text-[#556270] dark:text-[#9BA8B4] tabular-nums">
            <p>Generado: {formatShortDateEs(todayIso)}</p>
            <p className="mt-0.5">{getContraceptiveLabel(settings.contraceptiveMethod)}</p>
          </div>
        </header>

        {/* Key Clinical Summary */}
        <section className="print-avoid-break grid grid-cols-2 md:grid-cols-4 gap-4 border-b border-[#E3E7EC] dark:border-[#24313C] pb-6">
          <div>
            <p className="text-[12px] text-[#788492] dark:text-[#9BA8B4]">Total de crisis</p>
            <p className="text-[24px] font-semibold font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] mt-0.5">
              {summary.totalMigraines}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[#788492] dark:text-[#9BA8B4]">En ventana menstrual</p>
            <p className="text-[24px] font-semibold font-mono tabular-nums text-[#B84A62] mt-0.5">
              {summary.totalCycles > 0 && summary.totalMigraines > 0
                ? `${summary.hormonalPercentage}%`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[#788492] dark:text-[#9BA8B4]">Intensidad media</p>
            <p className="text-[24px] font-semibold font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] mt-0.5">
              {summary.totalMigraines > 0 ? `${summary.avgIntensity}/10` : '—'}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[#788492] dark:text-[#9BA8B4]">Ciclo promedio</p>
            <p className="text-[24px] font-semibold font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] mt-0.5">
              {summary.avgCycleLength ? `${summary.avgCycleLength} d` : '—'}
            </p>
          </div>
        </section>

        {/* ICHD-3 & Cycle Regularity */}
        <section className="print-avoid-break grid grid-cols-1 md:grid-cols-2 gap-6 border-b border-[#E3E7EC] dark:border-[#24313C] pb-6">
          <div>
            <h3 className="text-[14px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
              Clasificación orientativa (ICHD-3)
            </h3>
            <p className="text-[13.5px] font-medium text-[#B84A62] mt-1">
              {summary.ichd.title}
            </p>
            <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-1 leading-relaxed">
              {summary.ichd.detail}
            </p>
          </div>

          <div>
            <h3 className="text-[14px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
              Regularidad de los ciclos
            </h3>
            <p className="text-[13.5px] font-medium text-[#14212B] dark:text-[#EAF0F5] mt-1">
              {summary.regularity.statusLabel}
              {summary.regularity.minLength !== null && summary.regularity.maxLength !== null && (
                <span className="font-mono tabular-nums text-[#556270] dark:text-[#9BA8B4] font-normal">
                  {' · '}
                  Rango {summary.regularity.minLength}–{summary.regularity.maxLength} días
                </span>
              )}
            </p>
            <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-1 leading-relaxed">
              {summary.regularity.details.length > 0
                ? `Intervalos recientes: ${summary.regularity.details
                    .map((d) => `${d.days} d${d.isIrregular ? '*' : ''}`)
                    .join(', ')}.${
                    summary.regularity.irregularCount > 0
                      ? ' (* variación mayor a ±4 días frente a tu media).'
                      : ''
                  }`
                : 'Registra al menos 2 inicios de menstruación para evaluar regularidad.'}
            </p>
          </div>
        </section>

        {/* Medication Efficacy Table */}
        <section className="print-avoid-break space-y-3 border-b border-[#E3E7EC] dark:border-[#24313C] pb-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
              Eficacia por medicamento
            </h3>
            {summary.currentMonthMedication && (
              <p
                className={`text-[12.5px] font-mono tabular-nums ${
                  summary.currentMonthMedication.isOveruseWarning
                    ? 'text-[#B42318] font-semibold'
                    : 'text-[#556270] dark:text-[#9BA8B4]'
                }`}
              >
                Mes actual: {summary.currentMonthMedication.medicatedDays} días con medicación aguda
                {summary.currentMonthMedication.isOveruseWarning
                  ? ` (umbral ≥${settings.medicationWarningDays ?? 10} d)`
                  : ''}
              </p>
            )}
          </div>

          {summary.medicationEfficacy.length === 0 ? (
            <p className="text-[13px] text-[#788492] dark:text-[#9BA8B4]">
              No hay tomas de medicación aguda registradas en este periodo.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#E3E7EC] dark:border-[#24313C] text-[#556270] dark:text-[#9BA8B4]">
                    <th className="text-left font-medium py-2 pr-3">Medicamento</th>
                    <th className="text-right font-medium py-2 px-2">Tomas</th>
                    <th className="text-right font-medium py-2 px-2">Completo</th>
                    <th className="text-right font-medium py-2 px-2">Parcial</th>
                    <th className="text-right font-medium py-2 px-2">Sin alivio</th>
                    <th className="text-right font-medium py-2 pl-2">Eficacia menstrual / otros</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF3] dark:divide-[#24313C] font-mono tabular-nums">
                  {summary.medicationEfficacy.map((med) => (
                    <tr key={med.medication}>
                      <td className="py-2 pr-3 font-sans font-medium text-[#14212B] dark:text-[#EAF0F5]">
                        {med.medication}
                      </td>
                      <td className="py-2 px-2 text-right text-[#14212B] dark:text-[#EAF0F5]">
                        {med.total}
                      </td>
                      <td className="py-2 px-2 text-right text-[#15803D] dark:text-[#6EE7B7]">
                        {med.completo} ({med.completeRate}%)
                      </td>
                      <td className="py-2 px-2 text-right text-[#556270] dark:text-[#9BA8B4]">
                        {med.parcial}
                      </td>
                      <td className="py-2 px-2 text-right text-[#B42318] dark:text-[#F28B82]">
                        {med.sinAlivio}
                      </td>
                      <td className="py-2 pl-2 text-right text-[#556270] dark:text-[#9BA8B4]">
                        {med.hormonalCompleteRate !== null ? `${med.hormonalCompleteRate}%` : '—'} /{' '}
                        {med.otherCompleteRate !== null ? `${med.otherCompleteRate}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Chronological Log */}
        <section className="space-y-3">
          <h3 className="text-[14px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
            Listado cronológico de crisis ({filteredMigraines.length})
          </h3>
          {filteredMigraines.length === 0 ? (
            <p className="text-[13px] text-[#788492] dark:text-[#9BA8B4]">
              Sin crisis registradas en el rango seleccionado.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px] min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#E3E7EC] dark:border-[#24313C] text-[#556270] dark:text-[#9BA8B4]">
                    <th className="text-left font-medium py-2 pr-3">Fecha</th>
                    <th className="text-left font-medium py-2 px-2">Fase</th>
                    <th className="text-right font-medium py-2 px-2">Intensidad</th>
                    <th className="text-right font-medium py-2 px-2">Duración</th>
                    <th className="text-left font-medium py-2 px-2">Medicación y respuesta</th>
                    <th className="text-left font-medium py-2 pl-2">Notas / desencadenantes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF3] dark:divide-[#24313C]">
                  {filteredMigraines.map((m) => {
                    const ctx = getCycleContextForDate(m.date, filteredCycles, settings);
                    return (
                      <tr key={m.id} className="print-avoid-break">
                        <td className="py-2 pr-3 font-mono tabular-nums whitespace-nowrap text-[#14212B] dark:text-[#EAF0F5]">
                          {formatShortDateEs(m.date)}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap">
                          <span style={{ color: PHASE_META[ctx.phase].color }} className="font-medium">
                            {ctx.shortLabel}
                          </span>
                          {ctx.offsetFromPeriodStart !== null && (
                            <span className="font-mono tabular-nums text-[#788492] dark:text-[#9BA8B4]">
                              {' '}
                              ({ctx.offsetFromPeriodStart === 0
                                ? 'D1'
                                : ctx.offsetFromPeriodStart > 0
                                  ? `+${ctx.offsetFromPeriodStart}`
                                  : ctx.offsetFromPeriodStart})
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap text-[#14212B] dark:text-[#EAF0F5]">
                          {m.intensity}/10 {getIntensityLabel(m.intensity)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap text-[#556270] dark:text-[#9BA8B4]">
                          {m.durationHours} h
                        </td>
                        <td className="py-2 px-2 text-[#556270] dark:text-[#9BA8B4]">
                          {m.medication ? `${m.medication} · ${getReliefLabel(m.reliefLevel)}` : 'Sin medicación'}
                        </td>
                        <td className="py-2 pl-2 text-[#556270] dark:text-[#9BA8B4]">
                          {[m.aura ? 'Aura' : null, m.triggers.join(', ') || null, m.notes || null]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="pt-4 border-t border-[#E3E7EC] dark:border-[#24313C] text-[11.5px] text-[#788492] dark:text-[#9BA8B4]">
          Este informe se genera localmente a partir de registros personales y tiene carácter
          orientativo. No sustituye el diagnóstico ni las indicaciones de un profesional sanitario.
        </footer>
      </article>
    </div>
  );
}
