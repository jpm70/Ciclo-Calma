import { useState } from 'react';
import type { MonthlyMedicationUsage } from '../types';

interface MonthlyTrendsChartProps {
  trends: MonthlyMedicationUsage[];
  medicationThreshold: number;
  isDark?: boolean;
}

export function MonthlyTrendsChart({
  trends,
  medicationThreshold,
  isDark = false,
}: MonthlyTrendsChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 560;
  const height = 220;
  const padLeft = 34;
  const padRight = 18;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    3,
    ...trends.map((t) => t.totalCrises)
  );
  const stepX = plotW / Math.max(1, trends.length);
  const barW = Math.min(44, stepX * 0.56);

  const yPos = (val: number) => padTop + plotH - (val / maxVal) * (plotH - 12);
  const yTicks = Array.from({ length: maxVal + 1 }, (_, i) => i).filter(
    (v) => maxVal <= 6 || v % 2 === 0 || v === maxVal
  );

  const active = hoverIdx !== null ? trends[hoverIdx] : null;
  const axisText = isDark ? '#9BA8B4' : '#788492';
  const gridLine = isDark ? '#24313C' : '#ECEFF3';
  const baseLine = isDark ? '#354552' : '#CBD2DA';
  const labelText = isDark ? '#EAF0F5' : '#14212B';

  return (
    <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
            Evolución últimos 6 meses
          </h2>
          <p className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] mt-0.5">
            Crisis mensuales separadas entre ventana menstrual y otros días.
          </p>
        </div>
        <div className="text-[12px] text-[#556270] dark:text-[#9BA8B4] font-mono tabular-nums min-h-[18px]">
          {active ? (
            <span>
              <strong className="text-[#14212B] dark:text-[#EAF0F5]">{active.label}</strong>:{' '}
              {active.totalCrises} crisis · {active.medicatedDays} d con medicación
              {active.isOveruseWarning ? ` (≥${medicationThreshold} d)` : ''}
            </span>
          ) : (
            <span>Umbral medicación: {medicationThreshold} d/mes</span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="min-w-[380px]">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Evolución mensual de crisis de migraña en los últimos 6 meses"
            className="w-full h-auto block select-none"
          >
            {yTicks.map((tick) => {
              const y = yPos(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke={tick === 0 ? baseLine : gridLine}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill={axisText}
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {trends.map((t, i) => {
              const cx = padLeft + i * stepX + stepX / 2;
              const y0 = yPos(0);
              const hHorm = y0 - yPos(t.hormonalCrises);
              const hOther = y0 - yPos(t.otherCrises);
              const isHover = hoverIdx === i;

              return (
                <g
                  key={t.monthKey}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  onClick={() => setHoverIdx((p) => (p === i ? null : i))}
                  className="cursor-pointer"
                >
                  <rect
                    x={padLeft + i * stepX}
                    y={padTop}
                    width={stepX}
                    height={plotH + 20}
                    fill={isHover ? (isDark ? 'rgba(255,255,255,0.04)' : 'rgba(20,33,43,0.035)') : 'transparent'}
                  />

                  {t.hormonalCrises > 0 && (
                    <rect
                      x={cx - barW / 2}
                      y={y0 - hHorm}
                      width={barW}
                      height={hHorm}
                      rx={t.otherCrises > 0 ? 0 : 3}
                      fill="#B84A62"
                    />
                  )}
                  {t.otherCrises > 0 && (
                    <rect
                      x={cx - barW / 2}
                      y={y0 - hHorm - hOther}
                      width={barW}
                      height={hOther}
                      rx="3"
                      fill={isDark ? '#6489B3' : '#355275'}
                    />
                  )}

                  {t.totalCrises > 0 && (
                    <text
                      x={cx}
                      y={y0 - hHorm - hOther - 6}
                      textAnchor="middle"
                      fill={labelText}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {t.totalCrises}
                    </text>
                  )}

                  <text
                    x={cx}
                    y={padTop + plotH + 18}
                    textAnchor="middle"
                    fill={t.isOveruseWarning ? '#D9534F' : axisText}
                    fontSize="11"
                    fontWeight={t.isOveruseWarning ? '600' : '400'}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-[#E3E7EC] dark:border-[#24313C] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#556270] dark:text-[#9BA8B4]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#B84A62]" aria-hidden="true" />
            Ventana menstrual
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-[2px] bg-[#355275] dark:bg-[#6489B3]"
              aria-hidden="true"
            />
            Otros días o sin ciclo registrado
          </span>
        </div>
        {trends.some((t) => t.isOveruseWarning) && (
          <span className="text-[#B42318] dark:text-[#F28B82] font-medium">
            Mes marcado: ≥{medicationThreshold} días con medicación aguda
          </span>
        )}
      </div>
    </div>
  );
}
