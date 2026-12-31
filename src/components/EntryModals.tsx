import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  COMMON_SYMPTOMS,
  COMMON_TRIGGERS,
  DAILY_FLOW_LEVELS,
  PAIN_LOCATIONS,
  PHASE_META,
  PRODROMAL_SYMPTOMS,
  RELIEF_LEVELS,
  getIntensityLabel,
} from '../constants';
import type {
  DailyFlowLevel,
  DailyLog,
  MigraineRecord,
  PainLocation,
  PeriodCycle,
  ReliefLevel,
  UserSettings,
} from '../types';
import { formatShortDateEs, getTodayIso, isValidIsoDate } from '../utils/dates';
import { getCrisisContext } from '../utils/hormonalAnalysis';

interface MigraineModalProps {
  open: boolean;
  initialDate?: string;
  editing?: MigraineRecord | null;
  cycles: PeriodCycle[];
  settings: UserSettings;
  onClose: () => void;
  onSave: (record: MigraineRecord) => void;
}

export function MigraineModal({
  open,
  initialDate,
  editing,
  cycles,
  settings,
  onClose,
  onSave,
}: MigraineModalProps) {
  const [date, setDate] = useState(getTodayIso());
  const [startTime, setStartTime] = useState('');
  const [durationHours, setDurationHours] = useState('6');
  const [intensity, setIntensity] = useState(7);
  const [aura, setAura] = useState(false);
  const [location, setLocation] = useState<PainLocation>('unilateral_izq');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [medication, setMedication] = useState('');
  const [reliefLevel, setReliefLevel] = useState<ReliefLevel>('no_tomo');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setDate(editing.date);
      setStartTime(editing.startTime ?? '');
      setDurationHours(String(editing.durationHours));
      setIntensity(editing.intensity);
      setAura(editing.aura);
      setLocation(editing.location);
      setSymptoms(editing.symptoms);
      setTriggers(editing.triggers);
      setMedication(editing.medication ?? '');
      setReliefLevel(editing.reliefLevel);
      setNotes(editing.notes ?? '');
    } else {
      setDate(initialDate ?? getTodayIso());
      setStartTime('');
      setDurationHours('6');
      setIntensity(7);
      setAura(false);
      setLocation('unilateral_izq');
      setSymptoms([]);
      setTriggers([]);
      setMedication('');
      setReliefLevel('no_tomo');
      setNotes('');
    }
    setError(null);
  }, [open, editing, initialDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const liveContext = isValidIsoDate(date)
    ? getCrisisContext(date, cycles, settings)
    : null;

  const toggleItem = (list: string[], setter: (next: string[]) => void, value: string) => {
    if (list.includes(value)) setter(list.filter((v) => v !== value));
    else setter([...list, value]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIsoDate(date)) {
      setError('Selecciona una fecha válida para la crisis.');
      return;
    }
    const dur = Number(durationHours);
    if (!Number.isFinite(dur) || dur <= 0 || dur > 168) {
      setError('La duración debe estar entre 0,5 y 168 horas.');
      return;
    }
    if (date > getTodayIso()) {
      setError('La fecha de la crisis no puede ser futura.');
      return;
    }
    if (medication.trim() && reliefLevel === 'no_tomo') {
      setError('Has anotado una medicación: indica qué alivio tuviste para que cuente en el resumen.');
      return;
    }

    onSave({
      id: editing?.id ?? `mig-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      startTime: startTime.trim() ? startTime.trim() : undefined,
      durationHours: Math.round(dur * 10) / 10,
      intensity,
      aura,
      location,
      symptoms,
      triggers,
      medication: medication.trim() || undefined,
      reliefLevel,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14212B]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="migraine-modal-title"
    >
      <div
        className="bg-white dark:bg-[#151F27] w-full max-w-xl rounded-xl border border-[#E3E7EC] dark:border-[#24313C] max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E3E7EC] dark:border-[#24313C] flex items-center justify-between gap-4">
          <h2
            id="migraine-modal-title"
            className="text-[18px] font-semibold text-[#14212B] dark:text-[#EAF0F5]"
          >
            {editing ? 'Editar crisis de migraña' : 'Registrar crisis de migraña'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded-lg text-[#556270] dark:text-[#9BA8B4] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] hover:text-[#14212B] dark:hover:text-white"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FDF0EF] dark:bg-[#3A1E1C] border border-[#F3C5C1] dark:border-[#6A2E29] text-[13px] text-[#912018] dark:text-[#F8B4AE]"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Fecha *
              </span>
              <input
                type="date"
                required
                max={getTodayIso()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] font-mono bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Hora inicio
              </span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] font-mono bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Duración (h) *
              </span>
              <input
                type="number"
                required
                step="0.5"
                min="0.5"
                max="168"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] font-mono tabular-nums bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              />
            </label>
          </div>

          {liveContext && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#F6F7F9] dark:bg-[#1B2630] border border-[#E3E7EC] dark:border-[#2A3945] text-[12.5px] text-[#556270] dark:text-[#B8C4CE]">
              Fase calculada para esta fecha:{' '}
              <strong
                className="font-semibold"
                style={{ color: PHASE_META[liveContext.phase].color }}
              >
                {liveContext.phaseLabel}
              </strong>
              {liveContext.offsetFromPeriodStart !== null && (
                <span className="font-mono tabular-nums">
                  {' · '}
                  {liveContext.offsetFromPeriodStart === 0
                    ? 'Día 1 de menstruación'
                    : liveContext.offsetFromPeriodStart < 0
                      ? `${Math.abs(liveContext.offsetFromPeriodStart)} d antes del periodo`
                      : `+${liveContext.offsetFromPeriodStart} d desde el Día 1`}
                </span>
              )}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <label
                htmlFor="intensity-range"
                className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]"
              >
                Intensidad del dolor (1 a 10)
              </label>
              <span
                className={`text-[14px] font-semibold font-mono tabular-nums ${
                  intensity >= 8
                    ? 'text-[#B42318] dark:text-[#F28B82]'
                    : 'text-[#14212B] dark:text-[#EAF0F5]'
                }`}
              >
                {intensity}/10 · {getIntensityLabel(intensity)}
              </span>
            </div>
            <input
              id="intensity-range"
              type="range"
              min={1}
              max={10}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-[#14212B] dark:accent-[#E07A8E] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[#788492] dark:text-[#9BA8B4]">
              <span>1 Leve</span>
              <span>5 Moderada</span>
              <span>8 Intensa</span>
              <span>10 Severa</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Localización
              </span>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value as PainLocation)}
                className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              >
                {PAIN_LOCATIONS.map((loc) => (
                  <option key={loc.value} value={loc.value}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-[#CBD2DA] dark:border-[#30404D] cursor-pointer hover:bg-[#F6F7F9] dark:hover:bg-[#1B2630]">
              <input
                type="checkbox"
                checked={aura}
                onChange={(e) => setAura(e.target.checked)}
                className="w-4 h-4 accent-[#14212B] dark:accent-[#E07A8E]"
              />
              <span className="text-[13.5px] text-[#14212B] dark:text-[#EAF0F5]">
                Crisis con aura previa
              </span>
            </label>
          </div>

          <div className="space-y-2">
            <span className="block text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Síntomas asociados
            </span>
            <div className="flex flex-wrap gap-2">
              {COMMON_SYMPTOMS.map((sym) => {
                const active = symptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleItem(symptoms, setSymptoms, sym)}
                    className={`px-2.5 py-1.5 text-[12.5px] rounded-md border transition-colors ${
                      active
                        ? 'bg-[#355275] text-white border-[#355275]'
                        : 'bg-white dark:bg-[#1B2630] text-[#556270] dark:text-[#B8C4CE] border-[#CBD2DA] dark:border-[#30404D] hover:text-[#14212B] dark:hover:text-white'
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Posibles desencadenantes adicionales
            </span>
            <div className="flex flex-wrap gap-2">
              {COMMON_TRIGGERS.map((trig) => {
                const active = triggers.includes(trig);
                return (
                  <button
                    key={trig}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleItem(triggers, setTriggers, trig)}
                    className={`px-2.5 py-1.5 text-[12.5px] rounded-md border transition-colors ${
                      active
                        ? 'bg-[#14212B] dark:bg-[#EAF0F5] text-white dark:text-[#0D141A] border-[#14212B] dark:border-[#EAF0F5]'
                        : 'bg-white dark:bg-[#1B2630] text-[#556270] dark:text-[#B8C4CE] border-[#CBD2DA] dark:border-[#30404D] hover:text-[#14212B] dark:hover:text-white'
                    }`}
                  >
                    {trig}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Medicación tomada (vacío si ninguna)
              </span>
              <input
                type="text"
                maxLength={120}
                value={medication}
                onChange={(e) => setMedication(e.target.value)}
                placeholder="Ej. Sumatriptán 50 mg, Naproxeno"
                className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] placeholder:text-[#788492]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Respuesta al tratamiento
              </span>
              <select
                value={reliefLevel}
                onChange={(e) => setReliefLevel(e.target.value as ReliefLevel)}
                className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              >
                {RELIEF_LEVELS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Notas
            </span>
            <textarea
              rows={2}
              maxLength={600}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalles útiles para ti o tu neurólogo..."
              className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] placeholder:text-[#788492]"
            />
          </label>

          <div className="pt-3 border-t border-[#E3E7EC] dark:border-[#24313C] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[13px] font-medium text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-[13px] font-medium text-white bg-[#14212B] dark:bg-[#EAF0F5] dark:text-[#0D141A] rounded-lg hover:opacity-90 transition-opacity"
            >
              {editing ? 'Guardar cambios' : 'Guardar crisis'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CycleModalProps {
  open: boolean;
  initialStartDate?: string;
  editing?: PeriodCycle | null;
  cycles: PeriodCycle[];
  onClose: () => void;
  onSave: (cycle: PeriodCycle) => void;
}

export function CycleModal({
  open,
  initialStartDate,
  editing,
  cycles,
  onClose,
  onSave,
}: CycleModalProps) {
  const [startDate, setStartDate] = useState(getTodayIso());
  const [endDate, setEndDate] = useState('');
  const [flowIntensity, setFlowIntensity] = useState<'ligero' | 'moderado' | 'abundante'>(
    'moderado'
  );
  const [isWithdrawalBleeding, setIsWithdrawalBleeding] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setStartDate(editing.startDate);
      setEndDate(editing.endDate ?? '');
      setFlowIntensity(editing.flowIntensity ?? 'moderado');
      setIsWithdrawalBleeding(Boolean(editing.isWithdrawalBleeding));
      setNotes(editing.notes ?? '');
    } else {
      setStartDate(initialStartDate ?? getTodayIso());
      setEndDate('');
      setFlowIntensity('moderado');
      setIsWithdrawalBleeding(false);
      setNotes('');
    }
    setError(null);
  }, [open, editing, initialStartDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIsoDate(startDate)) {
      setError('Selecciona una fecha de inicio válida.');
      return;
    }
    if (endDate && (!isValidIsoDate(endDate) || endDate < startDate)) {
      setError('La fecha de fin debe ser igual o posterior al inicio.');
      return;
    }
    if (startDate > getTodayIso()) {
      setError('El inicio del periodo no puede ser futuro.');
      return;
    }
    const lastDay = endDate || startDate;
    const overlapping = cycles.find(
      (c) =>
        c.id !== editing?.id && startDate <= (c.endDate ?? c.startDate) && lastDay >= c.startDate
    );
    if (overlapping) {
      setError(
        `Ya hay un periodo registrado que empieza el ${formatShortDateEs(overlapping.startDate)}. Edítalo desde Registros o el Calendario.`
      );
      return;
    }

    onSave({
      id: editing?.id ?? `cyc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      startDate,
      endDate: endDate || undefined,
      flowIntensity,
      isWithdrawalBleeding,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14212B]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cycle-modal-title"
    >
      <div
        className="bg-white dark:bg-[#151F27] w-full max-w-md rounded-xl border border-[#E3E7EC] dark:border-[#24313C] max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E3E7EC] dark:border-[#24313C] flex items-center justify-between gap-4">
          <h2
            id="cycle-modal-title"
            className="text-[18px] font-semibold text-[#14212B] dark:text-[#EAF0F5]"
          >
            {editing ? 'Editar periodo menstrual' : 'Registrar periodo menstrual'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded-lg text-[#556270] dark:text-[#9BA8B4] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] hover:text-[#14212B] dark:hover:text-white"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FDF0EF] dark:bg-[#3A1E1C] border border-[#F3C5C1] dark:border-[#6A2E29] text-[13px] text-[#912018] dark:text-[#F8B4AE]"
            >
              {error}
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Día 1 (inicio de sangrado) *
            </span>
            <input
              type="date"
              required
              max={getTodayIso()}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-[13.5px] font-mono bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Último día (déjalo vacío si sigue en curso)
            </span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 text-[13.5px] font-mono bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            />
          </label>

          <div className="space-y-1.5">
            <span className="block text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Intensidad predominante del flujo
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'ligero', label: 'Ligero' },
                  { id: 'moderado', label: 'Moderado' },
                  { id: 'abundante', label: 'Abundante' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={flowIntensity === opt.id}
                  onClick={() => setFlowIntensity(opt.id)}
                  className={`py-2 text-[13px] font-medium rounded-lg border transition-colors ${
                    flowIntensity === opt.id
                      ? 'bg-[#B84A62] text-white border-[#B84A62]'
                      : 'bg-white dark:bg-[#1B2630] text-[#556270] dark:text-[#B8C4CE] border-[#CBD2DA] dark:border-[#30404D]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg border border-[#CBD2DA] dark:border-[#30404D] cursor-pointer hover:bg-[#F6F7F9] dark:hover:bg-[#1B2630]">
            <input
              type="checkbox"
              checked={isWithdrawalBleeding}
              onChange={(e) => setIsWithdrawalBleeding(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#B84A62]"
            />
            <span className="text-[12.5px] text-[#14212B] dark:text-[#EAF0F5] leading-snug">
              Sangrado por deprivación (semana de pausa / placebo de anticonceptivos)
            </span>
          </label>

          <label className="block space-y-1">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Notas
            </span>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. cólicos, retención de líquidos, cambios de ánimo..."
              className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] placeholder:text-[#788492]"
            />
          </label>

          <div className="pt-3 border-t border-[#E3E7EC] dark:border-[#24313C] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[13px] font-medium text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-[13px] font-medium text-white bg-[#B84A62] rounded-lg hover:bg-[#9E3B52] transition-colors"
            >
              {editing ? 'Guardar cambios' : 'Guardar periodo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DailyLogModalProps {
  open: boolean;
  initialDate?: string;
  editing?: DailyLog | null;
  dailyLogs: DailyLog[];
  onClose: () => void;
  onSave: (log: DailyLog) => void;
}

export function DailyLogModal({
  open,
  initialDate,
  editing,
  dailyLogs,
  onClose,
  onSave,
}: DailyLogModalProps) {
  const [date, setDate] = useState(getTodayIso());
  const [sleepHours, setSleepHours] = useState('');
  // Nothing is preselected: a default would be saved as if it had been reported.
  const [stressLevel, setStressLevel] = useState<number | undefined>(undefined);
  const [hydrationOk, setHydrationOk] = useState<boolean | undefined>(undefined);
  const [flowLevel, setFlowLevel] = useState<DailyFlowLevel>('ninguno');
  const [prodromalSymptoms, setProdromalSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setDate(editing.date);
      setSleepHours(editing.sleepHours !== undefined ? String(editing.sleepHours) : '');
      setStressLevel(editing.stressLevel);
      setHydrationOk(editing.hydrationOk);
      setFlowLevel(editing.flowLevel ?? 'ninguno');
      setProdromalSymptoms(editing.prodromalSymptoms);
      setNotes(editing.notes ?? '');
    } else {
      setDate(initialDate ?? getTodayIso());
      setSleepHours('');
      setStressLevel(undefined);
      setHydrationOk(undefined);
      setFlowLevel('ninguno');
      setProdromalSymptoms([]);
      setNotes('');
    }
    setError(null);
  }, [open, editing, initialDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleSymptom = (sym: string) => {
    setProdromalSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIsoDate(date)) {
      setError('Selecciona una fecha válida.');
      return;
    }
    if (date > getTodayIso()) {
      setError('La fecha no puede ser futura.');
      return;
    }
    if (dailyLogs.some((l) => l.date === date && l.id !== editing?.id)) {
      setError('Ese día ya tiene un registro diario. Ábrelo desde Registros o el Calendario para cambiarlo.');
      return;
    }
    const parsedSleep = sleepHours.trim() === '' ? undefined : Number(sleepHours);
    if (
      parsedSleep !== undefined &&
      (!Number.isFinite(parsedSleep) || parsedSleep < 0 || parsedSleep > 24)
    ) {
      setError('Las horas de sueño deben estar entre 0 y 24.');
      return;
    }

    onSave({
      id: editing?.id ?? `day-${date}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      sleepHours: parsedSleep !== undefined ? Math.round(parsedSleep * 2) / 2 : undefined,
      stressLevel,
      hydrationOk,
      flowLevel,
      prodromalSymptoms,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14212B]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-modal-title"
    >
      <div
        className="bg-white dark:bg-[#151F27] w-full max-w-md rounded-xl border border-[#E3E7EC] dark:border-[#24313C] max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E3E7EC] dark:border-[#24313C] flex items-center justify-between gap-4">
          <h2
            id="daily-modal-title"
            className="text-[18px] font-semibold text-[#14212B] dark:text-[#EAF0F5]"
          >
            Registro diario y señales previas
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded-lg text-[#556270] dark:text-[#9BA8B4] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FDF0EF] dark:bg-[#3A1E1C] border border-[#F3C5C1] text-[13px] text-[#912018] dark:text-[#F8B4AE]"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Fecha *
              </span>
              <input
                type="date"
                required
                max={getTodayIso()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] font-mono bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Sueño (horas)
              </span>
              <input
                type="number"
                step="0.5"
                min="0"
                max="24"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] font-mono tabular-nums bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12.5px]">
              <span className="font-medium text-[#556270] dark:text-[#9BA8B4]">
                Nivel de estrés (1–5)
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                {stressLevel ? `${stressLevel}/5` : 'Sin anotar'}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  aria-pressed={stressLevel === lv}
                  onClick={() => setStressLevel(stressLevel === lv ? undefined : lv)}
                  className={`py-2 text-[13px] font-mono font-medium rounded-lg border transition-colors ${
                    stressLevel === lv
                      ? 'bg-[#14212B] dark:bg-[#EAF0F5] text-white dark:text-[#0D141A] border-[#14212B] dark:border-[#EAF0F5]'
                      : 'bg-white dark:bg-[#1B2630] text-[#556270] dark:text-[#B8C4CE] border-[#CBD2DA] dark:border-[#30404D]'
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 items-end">
            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Flujo del día
              </span>
              <select
                value={flowLevel}
                onChange={(e) => setFlowLevel(e.target.value as DailyFlowLevel)}
                className="w-full px-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              >
                {DAILY_FLOW_LEVELS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
                Hidratación
              </span>
              <select
                value={hydrationOk === undefined ? '' : hydrationOk ? 'buena' : 'baja'}
                onChange={(e) =>
                  setHydrationOk(e.target.value === '' ? undefined : e.target.value === 'buena')
                }
                className="w-full px-3 py-2 text-[13px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
              >
                <option value="">Sin anotar</option>
                <option value="buena">Buena</option>
                <option value="baja">Baja</option>
              </select>
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Síntomas prodrómicos / premenstruales
            </span>
            <div className="flex flex-wrap gap-2">
              {PRODROMAL_SYMPTOMS.map((sym) => {
                const active = prodromalSymptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSymptom(sym)}
                    className={`px-2.5 py-1.5 text-[12px] rounded-md border transition-colors ${
                      active
                        ? 'bg-[#2E7466] text-white border-[#2E7466]'
                        : 'bg-white dark:bg-[#1B2630] text-[#556270] dark:text-[#B8C4CE] border-[#CBD2DA] dark:border-[#30404D]'
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Notas del día
            </span>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. sensación de aviso antes del dolor..."
              className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5] placeholder:text-[#788492]"
            />
          </label>

          <div className="pt-3 border-t border-[#E3E7EC] dark:border-[#24313C] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[13px] font-medium text-[#556270] dark:text-[#9BA8B4]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-[13px] font-medium text-white bg-[#2E7466] rounded-lg hover:bg-[#256356] transition-colors"
            >
              Guardar día
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
