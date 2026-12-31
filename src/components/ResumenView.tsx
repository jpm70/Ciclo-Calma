import { ArrowRight, CalendarPlus, ClipboardCheck, Plus } from 'lucide-react';
import { PHASE_META, getIntensityLabel } from '../constants';
import type {
  AppView,
  BackupReminderStatus,
  CorrelationSummary,
  MigraineRecord,
  PeriodCycle,
  UserSettings,
} from '../types';
import { formatDayMonthEs, formatShortDateEs } from '../utils/dates';
import { getCycleContextForDate } from '../utils/hormonalAnalysis';
import { HormonalChart } from './HormonalChart';
import { MonthlyTrendsChart } from './MonthlyTrendsChart';

interface ResumenViewProps {
  summary: CorrelationSummary;
  migraines: MigraineRecord[];
  cycles: PeriodCycle[];
  settings: UserSettings;
  backupReminder: BackupReminderStatus;
  isDemoData?: boolean;
  isDark?: boolean;
  onNewMigraine: () => void;
  onNewCycle: () => void;
  onNewDailyLog: () => void;
  onEditMigraine: (record: MigraineRecord) => void;
  onNavigate: (view: AppView) => void;
}

export function ResumenView({
  summary,
  migraines,
  cycles,
  settings,
  backupReminder,
  isDemoData,
  isDark = false,
  onNewMigraine,
  onNewCycle,
  onNewDailyLog,
  onEditMigraine,
  onNavigate,
}: ResumenViewProps) {
  const recentMigraines = [...migraines]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const isEmpty = migraines.length === 0 && cycles.length === 0;
  const medThreshold = settings.medicationWarningDays ?? 10;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-[28px] sm:text-[32px] leading-tight text-[#14212B] dark:text-[#EAF0F5] tracking-tight text-balance"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Relación hormonal de tus migrañas
          </h1>
          <p className="text-[14px] text-[#556270] dark:text-[#9BA8B4] mt-1.5 max-w-2xl">
            {summary.totalMigraines} crisis · {summary.totalCycles}{' '}
            {summary.totalCycles === 1 ? 'ciclo registrado' : 'ciclos registrados'} · Ventana: -
            {settings.windowDaysBefore} a +{settings.windowDaysAfter} d
            {isDemoData && (
              <>
                {' · '}
                <button
                  type="button"
                  onClick={() => onNavigate('datos')}
                  className="underline underline-offset-2 text-[#355275] dark:text-[#8FB0D6] hover:text-[#14212B] dark:hover:text-white"
                >
                  Datos de ejemplo activos
                </button>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onNewDailyLog}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] transition-colors whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="w-4 h-4 text-[#2E7466] dark:text-[#7FC2B2]" aria-hidden="true" />
            Registro diario
          </button>
          <button
            type="button"
            onClick={onNewCycle}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-4 h-4 text-[#B84A62]" aria-hidden="true" />
            Registrar periodo
          </button>
          <button
            type="button"
            onClick={onNewMigraine}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-white bg-[#14212B] dark:bg-[#EAF0F5] dark:text-[#0D141A] rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Registrar crisis
          </button>
        </div>
      </div>

      {/* Subtle Backup Reminder & Medication Overuse Alert (only when genuinely triggered) */}
      {(backupReminder.shouldRemind || summary.currentMonthMedication?.isOveruseWarning) && (
        <div className="space-y-2.5">
          {summary.currentMonthMedication?.isOveruseWarning && (
            <div
              role="status"
              className="bg-[#FDF0EF] dark:bg-[#2F1A19] border border-[#F3C5C1] dark:border-[#6A2E29] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
            >
              <p className="text-[#912018] dark:text-[#F8B4AE]">
                <strong className="font-semibold">Aviso de medicación aguda:</strong> llevas{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {summary.currentMonthMedication.medicatedDays} días
                </span>{' '}
                con analgésicos o triptanes este mes (umbral de referencia ≥{medThreshold} días).
                Coméntalo con tu médico para evitar cefalea por uso excesivo.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('informe')}
                className="shrink-0 font-semibold text-[#912018] dark:text-[#F8B4AE] underline underline-offset-2 self-start sm:self-auto"
              >
                Ver informe
              </button>
            </div>
          )}
          {backupReminder.shouldRemind && (
            <div className="bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
              <p className="text-[#556270] dark:text-[#B8C4CE]">{backupReminder.reason}</p>
              <button
                type="button"
                onClick={() => onNavigate('datos')}
                className="shrink-0 font-medium text-[#355275] dark:text-[#8FB0D6] underline underline-offset-2 self-start sm:self-auto"
              >
                Ir a respaldo JSON
              </button>
            </div>
          )}
        </div>
      )}

      {isEmpty ? (
        <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-10 text-center max-w-2xl mx-auto mt-6">
          <h2
            className="text-[22px] text-[#14212B] dark:text-[#EAF0F5]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Empieza tu registro local
          </h2>
          <p className="text-[14px] text-[#556270] dark:text-[#9BA8B4] mt-2 leading-relaxed">
            Anota la fecha de inicio de tus últimos periodos y tus crisis de migraña para
            visualizar si coinciden con la caída de estrógenos. Todo se guarda en este
            navegador y puedes exportarlo en JSON o CSV cuando quieras.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
            <button
              type="button"
              onClick={onNewCycle}
              className="px-4 py-2.5 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg"
            >
              Registrar primer periodo
            </button>
            <button
              type="button"
              onClick={onNewMigraine}
              className="px-4 py-2.5 text-[13px] font-medium text-white bg-[#14212B] dark:bg-[#EAF0F5] dark:text-[#0D141A] rounded-lg"
            >
              Registrar primera crisis
            </button>
            <button
              type="button"
              onClick={() => onNavigate('datos')}
              className="px-4 py-2.5 text-[13px] font-medium text-[#355275] dark:text-[#8FB0D6]"
            >
              Importar respaldo JSON
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4-column flat hairline KPI strip */}
          <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
            <div className="p-5">
              <p className="text-[12px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                En ventana hormonal
              </p>
              <p className="text-[28px] font-semibold text-[#B84A62] dark:text-[#E07A8E] font-mono tabular-nums leading-tight mt-1.5">
                {summary.totalMigraines > 0 && summary.totalCycles > 0
                  ? `${summary.hormonalPercentage}%`
                  : '—'}
              </p>
              <p className="text-[12.5px] text-[#788492] dark:text-[#9BA8B4] mt-1 tabular-nums">
                {summary.totalCycles > 0
                  ? `${summary.hormonalCount} de ${summary.totalMigraines} crisis`
                  : 'Falta registrar ciclos'}
              </p>
            </div>

            <div className="p-5 border-l border-[#E3E7EC] dark:border-[#24313C]">
              <p className="text-[12px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Intensidad media
              </p>
              <p className="text-[28px] font-semibold text-[#14212B] dark:text-[#EAF0F5] font-mono tabular-nums leading-tight mt-1.5">
                {summary.totalMigraines > 0 ? `${summary.avgIntensity}/10` : '—'}
              </p>
              <p className="text-[12.5px] text-[#788492] dark:text-[#9BA8B4] mt-1 tabular-nums">
                {summary.hormonalCount > 0 && summary.nonHormonalCount > 0
                  ? `Horm. ${summary.hormonalAvgIntensity} · Resto ${summary.nonHormonalAvgIntensity}`
                  : summary.totalMigraines > 0
                    ? getIntensityLabel(summary.avgIntensity)
                    : 'Sin registros'}
              </p>
            </div>

            <div className="p-5 border-t border-[#E3E7EC] dark:border-[#24313C] lg:border-t-0 lg:border-l">
              <p className="text-[12px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Duración media
              </p>
              <p className="text-[28px] font-semibold text-[#14212B] dark:text-[#EAF0F5] font-mono tabular-nums leading-tight mt-1.5">
                {summary.totalMigraines > 0 ? `${summary.avgDuration} h` : '—'}
              </p>
              <p className="text-[12.5px] text-[#788492] dark:text-[#9BA8B4] mt-1 tabular-nums">
                {summary.hormonalCount > 0 && summary.nonHormonalCount > 0
                  ? `Horm. ${summary.hormonalAvgDuration} h · Resto ${summary.nonHormonalAvgDuration} h`
                  : `Con aura: ${summary.auraPercentage}%`}
              </p>
            </div>

            <div className="p-5 border-t border-l border-[#E3E7EC] dark:border-[#24313C] lg:border-t-0">
              <p className="text-[12px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Ciclo promedio
              </p>
              <p className="text-[28px] font-semibold text-[#14212B] dark:text-[#EAF0F5] font-mono tabular-nums leading-tight mt-1.5">
                {summary.avgCycleLength ? `${summary.avgCycleLength} d` : '—'}
              </p>
              <p className="text-[12.5px] text-[#788492] dark:text-[#9BA8B4] mt-1 tabular-nums">
                {summary.regularity.minLength !== null && summary.regularity.maxLength !== null
                  ? `${summary.regularity.statusLabel} (${summary.regularity.minLength}–${summary.regularity.maxLength} d)`
                  : summary.nextPredictedPeriodStart
                    ? `Próx. est.: ${formatDayMonthEs(summary.nextPredictedPeriodStart)}`
                    : 'Agrega 2 ciclos'}
              </p>
            </div>
          </div>

          {/* ICHD-3 Orientative Summary + Next Predicted Window */}
          <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[#788492] dark:text-[#9BA8B4]">
                Clasificación orientativa ICHD-3
              </p>
              <h2 className="text-[15px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                {summary.ichd.title}
              </h2>
              <p className="text-[13.5px] text-[#556270] dark:text-[#B8C4CE] leading-relaxed max-w-3xl">
                {summary.ichd.detail}
              </p>
            </div>
            {summary.nextRiskWindowStart && summary.nextRiskWindowEnd && (
              <div className="shrink-0 md:text-right border-t md:border-t-0 pt-3 md:pt-0 border-[#E3E7EC] dark:border-[#24313C]">
                <p className="text-[12px] text-[#788492] dark:text-[#9BA8B4]">
                  Próxima ventana estimada
                </p>
                <p className="text-[14px] font-semibold text-[#B84A62] dark:text-[#E07A8E] font-mono tabular-nums mt-0.5">
                  {formatDayMonthEs(summary.nextRiskWindowStart)} –{' '}
                  {formatDayMonthEs(summary.nextRiskWindowEnd)}
                </p>
                {summary.daysUntilNextPeriod !== null && (
                  <p className="text-[12px] text-[#556270] dark:text-[#9BA8B4] tabular-nums">
                    {summary.daysUntilNextPeriod > 0
                      ? `Día 1 est. en ${summary.daysUntilNextPeriod} ${summary.daysUntilNextPeriod === 1 ? 'día' : 'días'}`
                      : summary.daysUntilNextPeriod === 0
                        ? 'Día 1 estimado hoy'
                        : `Día ${Math.abs(summary.daysUntilNextPeriod) + 1} del ciclo est.`}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Dominant Focal Chart */}
          <HormonalChart
            bins={summary.alignedBins}
            settings={settings}
            avgCycleLength={summary.avgCycleLength}
            isDark={isDark}
          />

          {/* Secondary Two-Column Analysis: Monthly Trends & Phase Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <MonthlyTrendsChart
              trends={summary.monthlyTrends}
              medicationThreshold={medThreshold}
              isDark={isDark}
            />

            <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-5 sm:p-6">
              <h2 className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                Distribución por fase del ciclo
              </h2>
              <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-0.5 mb-5">
                Frecuencia e intensidad media según la etapa hormonal registrada.
              </p>

              <div className="space-y-4">
                {summary.phaseSummaries.map((ps) => {
                  const meta = PHASE_META[ps.phase];
                  return (
                    <div key={ps.phase}>
                      <div className="flex items-baseline justify-between gap-2 text-[13px]">
                        <span className="font-medium text-[#14212B] dark:text-[#EAF0F5]">
                          {ps.label}
                        </span>
                        <span className="font-mono tabular-nums text-[#556270] dark:text-[#9BA8B4] shrink-0">
                          {ps.count} ({ps.percentage}%)
                          {ps.count > 0 ? ` · ${ps.avgIntensity}/10` : ''}
                        </span>
                      </div>
                      <div className="h-2 bg-[#F0F2F5] dark:bg-[#1E2B35] rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${ps.percentage}%`, backgroundColor: meta.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Medication Efficacy & Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Medication Efficacy */}
            <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                    Eficacia por medicamento
                  </h2>
                  <p className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] mt-0.5">
                    Alivio completo en ventana menstrual frente a otros días.
                  </p>
                </div>
                {summary.currentMonthMedication && (
                  <span className="text-[12px] font-mono tabular-nums text-[#556270] dark:text-[#9BA8B4] shrink-0">
                    Mes actual: {summary.currentMonthMedication.medicatedDays}/{medThreshold} d
                  </span>
                )}
              </div>

              {summary.medicationEfficacy.length === 0 ? (
                <p className="text-[13px] text-[#788492] dark:text-[#9BA8B4]">
                  Anota el medicamento y la respuesta al registrar una crisis para comparar eficacia.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] min-w-[380px]">
                    <thead>
                      <tr className="border-b border-[#E3E7EC] dark:border-[#24313C] text-[#556270] dark:text-[#9BA8B4]">
                        <th className="text-left font-medium py-2 pr-2">Fármaco</th>
                        <th className="text-right font-medium py-2 px-2">Tomas</th>
                        <th className="text-right font-medium py-2 px-2 text-[#B84A62] dark:text-[#E07A8E]">
                          Menstrual
                        </th>
                        <th className="text-right font-medium py-2 pl-2">Otros</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEFF3] dark:divide-[#24313C] font-mono tabular-nums">
                      {summary.medicationEfficacy.map((med) => (
                        <tr key={med.medication}>
                          <td className="py-2.5 pr-2 font-sans font-medium text-[#14212B] dark:text-[#EAF0F5]">
                            {med.medication}
                          </td>
                          <td className="py-2.5 px-2 text-right text-[#556270] dark:text-[#9BA8B4]">
                            {med.total} ({med.completeRate}%)
                          </td>
                          <td className="py-2.5 px-2 text-right text-[#14212B] dark:text-[#EAF0F5]">
                            {med.hormonalCompleteRate !== null
                              ? `${med.hormonalCompleteRate}%`
                              : '—'}
                          </td>
                          <td className="py-2.5 pl-2 text-right text-[#556270] dark:text-[#9BA8B4]">
                            {med.otherCompleteRate !== null ? `${med.otherCompleteRate}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Comparison & Triggers */}
            <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                  Comparativa y desencadenantes
                </h2>
                <table className="w-full text-[13px] mt-3">
                  <thead>
                    <tr className="border-b border-[#E3E7EC] dark:border-[#24313C] text-[#556270] dark:text-[#9BA8B4]">
                      <th className="text-left font-medium py-1.5">Métrica</th>
                      <th className="text-right font-medium py-1.5 text-[#B84A62] dark:text-[#E07A8E]">
                        Menstrual
                      </th>
                      <th className="text-right font-medium py-1.5">Otros días</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFF3] dark:divide-[#24313C] font-mono tabular-nums">
                    <tr>
                      <td className="py-2 font-sans text-[#14212B] dark:text-[#EAF0F5]">
                        Intensidad media
                      </td>
                      <td className="py-2 text-right text-[#14212B] dark:text-[#EAF0F5]">
                        {summary.hormonalCount > 0 ? `${summary.hormonalAvgIntensity}/10` : '—'}
                      </td>
                      <td className="py-2 text-right text-[#556270] dark:text-[#9BA8B4]">
                        {summary.nonHormonalCount > 0
                          ? `${summary.nonHormonalAvgIntensity}/10`
                          : '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans text-[#14212B] dark:text-[#EAF0F5]">
                        Duración media
                      </td>
                      <td className="py-2 text-right text-[#14212B] dark:text-[#EAF0F5]">
                        {summary.hormonalCount > 0 ? `${summary.hormonalAvgDuration} h` : '—'}
                      </td>
                      <td className="py-2 text-right text-[#556270] dark:text-[#9BA8B4]">
                        {summary.nonHormonalCount > 0
                          ? `${summary.nonHormonalAvgDuration} h`
                          : '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans text-[#14212B] dark:text-[#EAF0F5]">
                        Con aura
                      </td>
                      <td className="py-2 text-right text-[#14212B] dark:text-[#EAF0F5]">
                        {summary.hormonalCount > 0 ? `${summary.hormonalAuraPercentage}%` : '—'}
                      </td>
                      <td className="py-2 text-right text-[#556270] dark:text-[#9BA8B4]">
                        {summary.nonHormonalCount > 0
                          ? `${summary.nonHormonalAuraPercentage}%`
                          : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {summary.triggerComparisons.length > 0 && (
                <div className="pt-3 border-t border-[#E3E7EC] dark:border-[#24313C]">
                  <ul className="space-y-1.5">
                    {summary.triggerComparisons.slice(0, 4).map((item) => (
                      <li
                        key={item.trigger}
                        className="flex items-center justify-between text-[13px] gap-2"
                      >
                        <span className="text-[#14212B] dark:text-[#EAF0F5]">{item.trigger}</span>
                        <span className="text-[12px] text-[#556270] dark:text-[#9BA8B4] font-mono tabular-nums">
                          {item.total} total · {item.hormonalCount} menstrual
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Recent Crises List */}
          <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                Últimas crisis registradas
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('registros')}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[#355275] dark:text-[#8FB0D6] hover:text-[#14212B] dark:hover:text-white whitespace-nowrap shrink-0"
              >
                Ver historial completo
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {recentMigraines.length === 0 ? (
              <p className="text-[13.5px] text-[#788492] dark:text-[#9BA8B4] py-4">
                No hay crisis registradas todavía.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] min-w-[540px]">
                  <thead>
                    <tr className="border-b border-[#E3E7EC] dark:border-[#24313C] text-[#556270] dark:text-[#9BA8B4]">
                      <th className="text-left font-medium py-2 pr-4">Fecha</th>
                      <th className="text-left font-medium py-2 pr-4">Fase hormonal</th>
                      <th className="text-right font-medium py-2 pr-4">Intensidad</th>
                      <th className="text-right font-medium py-2 pr-4">Duración</th>
                      <th className="text-left font-medium py-2 pr-4">Medicación</th>
                      <th className="text-right font-medium py-2">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFF3] dark:divide-[#24313C]">
                    {recentMigraines.map((m) => {
                      const ctx = getCycleContextForDate(m.date, cycles, settings);
                      const phaseColor = PHASE_META[ctx.phase].color;
                      return (
                        <tr
                          key={m.id}
                          className="hover:bg-[#F6F7F9] dark:hover:bg-[#1B2630] transition-colors"
                        >
                          <td className="py-2.5 pr-4 font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                            {formatShortDateEs(m.date)}
                          </td>
                          <td className="py-2.5 pr-4 whitespace-nowrap">
                            <span style={{ color: phaseColor }} className="font-medium">
                              {ctx.phaseLabel}
                            </span>
                            {ctx.offsetFromPeriodStart !== null && (
                              <span className="text-[#788492] dark:text-[#9BA8B4] font-mono tabular-nums">
                                {' · '}
                                {ctx.offsetFromPeriodStart === 0
                                  ? 'D1'
                                  : ctx.offsetFromPeriodStart > 0
                                    ? `+${ctx.offsetFromPeriodStart}d`
                                    : `${ctx.offsetFromPeriodStart}d`}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[#14212B] dark:text-[#EAF0F5] whitespace-nowrap">
                            {m.intensity}/10 ·{' '}
                            <span className="font-sans text-[#556270] dark:text-[#9BA8B4]">
                              {getIntensityLabel(m.intensity)}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[#556270] dark:text-[#9BA8B4] whitespace-nowrap">
                            {m.durationHours} h
                          </td>
                          <td className="py-2.5 pr-4 text-[#556270] dark:text-[#9BA8B4] truncate max-w-[180px]">
                            {m.medication || 'Sin medicación'}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => onEditMigraine(m)}
                              aria-label={`Editar crisis del ${formatShortDateEs(m.date)}`}
                              className="text-[#355275] dark:text-[#8FB0D6] hover:text-[#14212B] dark:hover:text-white font-medium whitespace-nowrap"
                            >
                              Editar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
