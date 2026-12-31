import { useState } from 'react';
import type { AlignedDayBin, UserSettings } from '../types';
import { hasEstimatedPhases } from '../constants';
import { formatDayMonthEs } from '../utils/dates';

interface HormonalChartProps {
  bins: AlignedDayBin[];
  settings: UserSettings;
  avgCycleLength: number | null;
  isDark?: boolean;
}

export function HormonalChart({
  bins,
  settings,
  avgCycleLength,
  isDark = false,
}: HormonalChartProps) {
  const [selectedOffset, setSelectedOffset] = useState<number | null>(null);
  const [curvesOn, setShowHormoneCurves] = useState(true);
  // The reference curves and ovulation describe a natural cycle only.
  const naturalCycle = hasEstimatedPhases(settings.contraceptiveMethod);
  const showHormoneCurves = curvesOn && naturalCycle;

  const width = 760;
  const height = 286;
  const padLeft = 40;
  const padRight = 22;
  const padTop = 34;
  const padBottom = 46;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const stepX = plotW / bins.length;
  const barW = Math.max(10, stepX * 0.62);

  const maxCount = Math.max(2, ...bins.map((b) => b.count));

  const xCenter = (index: number) => padLeft + stepX * index + stepX / 2;
  const yCount = (count: number) => padTop + plotH - (count / maxCount) * (plotH - 28);
  const yHormone = (val: number) => padTop + plotH - (val / 100) * (plotH - 16);

  const ovulationOffset = Math.max(
    9,
    Math.round((avgCycleLength ?? settings.defaultCycleLength) - 14) - 1
  );

  const toSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length < 2) return '';
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  };

  const estrogenPath = toSmoothPath(
    bins.map((b, i) => ({ x: xCenter(i), y: yHormone(b.estrogenRef) }))
  );
  const progesteronePath = toSmoothPath(
    bins.map((b, i) => ({ x: xCenter(i), y: yHormone(b.progesteroneRef) }))
  );

  const menstrualStartIdx = bins.findIndex((b) => b.offset === -settings.windowDaysBefore);
  const menstrualEndIdx = bins.findIndex((b) => b.offset === settings.windowDaysAfter);
  const ovStartIdx = bins.findIndex((b) => b.offset === ovulationOffset - 1);
  const ovEndIdx = bins.findIndex((b) => b.offset === ovulationOffset + 1);
  const day1Idx = bins.findIndex((b) => b.offset === 0);

  const activeBin =
    selectedOffset !== null ? bins.find((b) => b.offset === selectedOffset) ?? null : null;

  const yTicks: number[] = [];
  for (let v = 0; v <= maxCount; v++) yTicks.push(v);

  const bandMenstrual = isDark ? 'rgba(184, 74, 98, 0.16)' : '#F9ECEF';
  const bandOv = isDark ? 'rgba(46, 116, 102, 0.16)' : '#EAF3F1';
  const gridLine = isDark ? '#24313C' : '#ECEFF3';
  const baseLine = isDark ? '#354552' : '#CBD2DA';
  const axisMuted = isDark ? '#9BA8B4' : '#788492';
  const labelPrimary = isDark ? '#EAF0F5' : '#14212B';
  const menstrualLabel = isDark ? '#F094A7' : '#9E3B52';
  const ovLabel = isDark ? '#7FC2B2' : '#256356';
  const otherBarFill = isDark ? '#6489B3' : '#355275';

  return (
    <div className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[17px] font-semibold text-[#14212B] dark:text-[#EAF0F5] tracking-tight">
            Crisis alineadas al Día 1 de menstruación
          </h2>
          <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-0.5">
            Desde 7 días antes del inicio hasta 21 días después. Pasa el cursor o pulsa una barra para ver el detalle.
          </p>
        </div>
        {naturalCycle && (
          <button
            type="button"
            onClick={() => setShowHormoneCurves((prev) => !prev)}
            aria-pressed={showHormoneCurves}
            className={`self-start shrink-0 whitespace-nowrap text-[12px] font-medium px-3 py-1.5 rounded-lg border transition-colors ${
              showHormoneCurves
                ? 'bg-[#14212B] dark:bg-[#EAF0F5] text-white dark:text-[#0D141A] border-[#14212B] dark:border-[#EAF0F5]'
                : 'bg-white dark:bg-[#1B2630] text-[#556270] dark:text-[#9BA8B4] border-[#CBD2DA] dark:border-[#30404D] hover:text-[#14212B] dark:hover:text-[#EAF0F5]'
            }`}
          >
            {showHormoneCurves ? 'Ocultar curvas hormonales' : 'Mostrar curvas hormonales'}
          </button>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <div className="min-w-[600px]">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Gráfico de crisis de migraña alineadas al día 1 del ciclo menstrual y curvas hormonales de referencia"
            className="w-full h-auto block select-none"
          >
            {menstrualStartIdx >= 0 && menstrualEndIdx >= menstrualStartIdx && (
              <g>
                <rect
                  x={padLeft + menstrualStartIdx * stepX}
                  y={padTop}
                  width={(menstrualEndIdx - menstrualStartIdx + 1) * stepX}
                  height={plotH}
                  fill={bandMenstrual}
                />
                <text
                  x={padLeft + ((menstrualStartIdx + menstrualEndIdx + 1) / 2) * stepX}
                  y={padTop - 10}
                  textAnchor="middle"
                  fill={menstrualLabel}
                  fontSize="10.5"
                  fontWeight="600"
                >
                  Ventana menstrual
                </text>
              </g>
            )}

            {naturalCycle && ovStartIdx >= 0 && ovEndIdx >= ovStartIdx && (
              <g>
                <rect
                  x={padLeft + ovStartIdx * stepX}
                  y={padTop}
                  width={(ovEndIdx - ovStartIdx + 1) * stepX}
                  height={plotH}
                  fill={bandOv}
                />
                <text
                  x={padLeft + ((ovStartIdx + ovEndIdx + 1) / 2) * stepX}
                  y={padTop - 10}
                  textAnchor="middle"
                  fill={ovLabel}
                  fontSize="10.5"
                  fontWeight="600"
                >
                  Ovulación est.
                </text>
              </g>
            )}

            {yTicks.map((tick) => {
              const y = yCount(tick);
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
                    x={padLeft - 10}
                    y={y + 4}
                    textAnchor="end"
                    fill={axisMuted}
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {day1Idx >= 0 && (
              <line
                x1={xCenter(day1Idx)}
                y1={padTop}
                x2={xCenter(day1Idx)}
                y2={padTop + plotH}
                stroke={menstrualLabel}
                strokeWidth="1.25"
                strokeDasharray="3 3"
                opacity="0.7"
              />
            )}

            {showHormoneCurves && (
              <g pointerEvents="none">
                <path
                  d={progesteronePath}
                  fill="none"
                  stroke={isDark ? '#A594B8' : '#7A6888'}
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                  opacity="0.75"
                />
                <path
                  d={estrogenPath}
                  fill="none"
                  stroke={isDark ? '#E07A8E' : '#B84A62'}
                  strokeWidth="2"
                  opacity="0.86"
                />
              </g>
            )}

            {bins.map((bin, i) => {
              const isMenstrual =
                bin.offset >= -settings.windowDaysBefore &&
                bin.offset <= settings.windowDaysAfter;
              const isOv = naturalCycle && Math.abs(bin.offset - ovulationOffset) <= 1;
              const isSelected = selectedOffset === bin.offset;
              const barHeight = bin.count > 0 ? padTop + plotH - yCount(bin.count) : 0;
              const barFill = isMenstrual
                ? '#B84A62'
                : isOv
                  ? '#2E7466'
                  : otherBarFill;

              return (
                <g
                  key={bin.offset}
                  onMouseEnter={() => setSelectedOffset(bin.offset)}
                  onMouseLeave={() => setSelectedOffset(null)}
                  onClick={() =>
                    setSelectedOffset((prev) => (prev === bin.offset ? null : bin.offset))
                  }
                  className="cursor-pointer"
                >
                  <rect
                    x={padLeft + i * stepX}
                    y={padTop}
                    width={stepX}
                    height={plotH + 22}
                    fill={
                      isSelected
                        ? isDark
                          ? 'rgba(255,255,255,0.05)'
                          : 'rgba(20,33,43,0.045)'
                        : 'transparent'
                    }
                  />
                  {bin.count > 0 && (
                    <rect
                      x={xCenter(i) - barW / 2}
                      y={yCount(bin.count)}
                      width={barW}
                      height={barHeight}
                      rx="3"
                      fill={barFill}
                      opacity={selectedOffset === null || isSelected ? 0.94 : 0.45}
                    />
                  )}
                  {bin.count > 0 && (
                    <text
                      x={xCenter(i)}
                      y={yCount(bin.count) - 5}
                      textAnchor="middle"
                      fill={labelPrimary}
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {bin.count}
                    </text>
                  )}

                  {(bin.offset === -7 ||
                    bin.offset === -5 ||
                    bin.offset === -2 ||
                    bin.offset === 0 ||
                    bin.offset === 3 ||
                    bin.offset === 7 ||
                    bin.offset === 10 ||
                    bin.offset === 13 ||
                    bin.offset === 17 ||
                    bin.offset === 21) && (
                    <text
                      x={xCenter(i)}
                      y={padTop + plotH + 18}
                      textAnchor="middle"
                      fill={bin.offset === 0 ? menstrualLabel : axisMuted}
                      fontSize="11"
                      fontWeight={bin.offset === 0 ? '600' : '400'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {bin.offset === 0 ? 'D1' : bin.label}
                    </text>
                  )}
                </g>
              );
            })}

            <text
              x={padLeft + plotW / 2}
              y={height - 6}
              textAnchor="middle"
              fill={axisMuted}
              fontSize="11"
            >
              Días respecto al inicio de la menstruación (D1)
            </text>
          </svg>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-[#E3E7EC] dark:border-[#24313C] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-[#556270] dark:text-[#9BA8B4]">
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#B84A62]" aria-hidden="true" />
            Ventana menstrual
          </span>
          {naturalCycle && (
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2E7466]" aria-hidden="true" />
              Ventana ovulatoria
            </span>
          )}
          <span className="inline-flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-[2px] bg-[#355275] dark:bg-[#6489B3]"
              aria-hidden="true"
            />
            Otros días
          </span>
          {showHormoneCurves && (
            <>
              <span className="inline-flex items-center gap-2">
                <span className="w-4 h-[2px] bg-[#B84A62] dark:bg-[#E07A8E]" aria-hidden="true" />
                Estrógenos (ref.)
              </span>
              <span className="inline-flex items-center gap-2">
                <span
                  className="w-4 border-t-2 border-dashed border-[#7A6888] dark:border-[#A594B8]"
                  aria-hidden="true"
                />
                Progesterona (ref.)
              </span>
            </>
          )}
        </div>

        <div className="text-[12.5px] text-[#14212B] dark:text-[#EAF0F5] tabular-nums min-h-[20px]">
          {activeBin ? (
            <span>
              <strong className="font-semibold">
                {activeBin.offset === 0
                  ? 'Día 1 del periodo'
                  : activeBin.offset < 0
                    ? `${Math.abs(activeBin.offset)} ${Math.abs(activeBin.offset) === 1 ? 'día' : 'días'} antes del periodo`
                    : `${activeBin.offset} ${activeBin.offset === 1 ? 'día' : 'días'} después del Día 1`}
              </strong>
              {' · '}
              {activeBin.count === 0
                ? 'Sin crisis registradas'
                : `${activeBin.count} ${activeBin.count === 1 ? 'crisis' : 'crisis'} · Int. ${activeBin.avgIntensity}/10 · ${activeBin.avgDuration} h (${activeBin.dates.slice(0, 3).map(formatDayMonthEs).join(', ')})`}
            </span>
          ) : (
            <span className="text-[#788492] dark:text-[#9BA8B4]">
              {naturalCycle
                ? 'Curvas orientativas de un ciclo típico, no son mediciones tuyas.'
                : 'Con tu método hormonal no se estiman ovulación ni curvas.'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
