import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload } from 'lucide-react';
import { CONTRACEPTIVE_METHODS } from '../constants';
import type {
  AppDataPayload,
  BackupReminderStatus,
  ContraceptiveMethod,
  UserSettings,
} from '../types';
import { formatShortDateEs } from '../utils/dates';
import {
  buildExportJsonString,
  mergeAppData,
  validateImportPayload,
} from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface DatosViewProps {
  data: AppDataPayload;
  backupReminder: BackupReminderStatus;
  onReplaceData: (next: AppDataPayload, message: string) => void;
  onUpdateSettings: (next: UserSettings) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onLoadDemo: () => void;
  onClearAll: () => void;
  onNotify: (message: string) => void;
}

export function DatosView({
  data,
  backupReminder,
  onReplaceData,
  onUpdateSettings,
  onExportJson,
  onExportCsv,
  onLoadDemo,
  onClearAll,
  onNotify,
}: DatosViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<AppDataPayload | null>(null);
  const [pendingFilename, setPendingFilename] = useState<string | null>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const exportString = buildExportJsonString(data);
  const exportSizeKb = (new Blob([exportString]).size / 1024).toFixed(1);
  const dailyLogsCount = data.dailyLogs?.length ?? 0;
  const activeContraceptive =
    CONTRACEPTIVE_METHODS.find((m) => m.value === (data.settings.contraceptiveMethod ?? 'ninguno')) ??
    CONTRACEPTIVE_METHODS[0];

  const lastExportLabel = data.lastExportedAt
    ? formatShortDateEs(data.lastExportedAt.slice(0, 10))
    : 'Aún sin exportar';

  const parseAndStageJson = (rawText: string, sourceLabel: string) => {
    setImportError(null);
    setPendingImport(null);
    setPendingFilename(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      setImportError(
        'El texto no es un JSON válido. Revisa que el archivo no esté incompleto o dañado.'
      );
      return;
    }

    const validated = validateImportPayload(parsed);
    if (!validated.ok) {
      setImportError(validated.error);
      return;
    }

    setPendingImport(validated.data);
    setPendingFilename(sourceLabel);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      parseAndStageJson(content, file.name);
    };
    reader.onerror = () => {
      setImportError('No se pudo leer el archivo seleccionado.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyReplace = () => {
    if (!pendingImport) return;
    onReplaceData(
      {
        ...pendingImport,
        isDemoData: false,
        lastExportedAt: data.lastExportedAt,
        changesSinceExport: (data.changesSinceExport ?? 0) + 1,
      },
      `Importación completa: ${pendingImport.migraines.length} crisis, ${pendingImport.cycles.length} periodos y ${pendingImport.dailyLogs?.length ?? 0} registros diarios.`
    );
    setPendingImport(null);
    setPendingFilename(null);
    setPastedJson('');
    setShowPasteBox(false);
  };

  const applyMerge = () => {
    if (!pendingImport) return;
    const result = mergeAppData(data, pendingImport);
    onReplaceData(
      result.merged,
      `Datos combinados: +${result.addedMigraines} crisis, +${result.addedCycles} periodos y +${result.addedDailyLogs} notas diarias.`
    );
    setPendingImport(null);
    setPendingFilename(null);
    setPastedJson('');
    setShowPasteBox(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-[28px] sm:text-[32px] leading-tight text-[#14212B] dark:text-[#EAF0F5] tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Respaldo y ajustes
        </h1>
        <p className="text-[14px] text-[#556270] dark:text-[#9BA8B4] mt-1 max-w-2xl">
          Todos tus registros se guardan únicamente en el almacenamiento local de este navegador.
          Exporta un archivo JSON para trasladarlos a otro navegador o dispositivo.
        </p>
      </div>

      {backupReminder.shouldRemind && backupReminder.reason && (
        <div
          role="status"
          className="bg-[#FDF5EC] dark:bg-[#2E2216] border border-[#EBCBA6] dark:border-[#6B4A27] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-[13px] text-[#6B4217] dark:text-[#F2CFA3]">{backupReminder.reason}</p>
          <button
            type="button"
            onClick={onExportJson}
            className="text-[13px] font-semibold text-[#6B4217] dark:text-[#F2CFA3] underline underline-offset-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Exportar ahora
          </button>
        </div>
      )}

      {/* Export / Import Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Export */}
        <section className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-[17px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
              Exportar copia de seguridad
            </h2>
            <p className="text-[13.5px] text-[#556270] dark:text-[#9BA8B4] mt-1 leading-relaxed">
              Descarga un respaldo completo en JSON para restaurar tu historial en otro navegador,
              o un archivo CSV listo para abrir en Excel o Google Sheets.
            </p>

            <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-b border-[#E3E7EC] dark:border-[#24313C] py-4 tabular-nums">
              <div>
                <dt className="text-[12px] text-[#788492] dark:text-[#7E8E9B]">Crisis</dt>
                <dd className="text-[20px] font-semibold font-mono text-[#14212B] dark:text-[#EAF0F5] mt-0.5">
                  {data.migraines.length}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#788492] dark:text-[#7E8E9B]">Periodos</dt>
                <dd className="text-[20px] font-semibold font-mono text-[#14212B] dark:text-[#EAF0F5] mt-0.5">
                  {data.cycles.length}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#788492] dark:text-[#7E8E9B]">Diarios</dt>
                <dd className="text-[20px] font-semibold font-mono text-[#14212B] dark:text-[#EAF0F5] mt-0.5">
                  {dailyLogsCount}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[#788492] dark:text-[#7E8E9B]">Tamaño</dt>
                <dd className="text-[20px] font-semibold font-mono text-[#14212B] dark:text-[#EAF0F5] mt-0.5">
                  {exportSizeKb} KB
                </dd>
              </div>
            </dl>

            <p className="text-[12.5px] text-[#788492] dark:text-[#7E8E9B] mt-3 tabular-nums">
              Último respaldo JSON: <span className="text-[#14212B] dark:text-[#EAF0F5] font-medium">{lastExportLabel}</span>
              {backupReminder.changesSinceExport > 0 && (
                <span>
                  {' · '}
                  {backupReminder.changesSinceExport}{' '}
                  {backupReminder.changesSinceExport === 1 ? 'cambio pendiente' : 'cambios pendientes'}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-white bg-[#14212B] dark:bg-[#355275] rounded-lg hover:bg-[#233443] dark:hover:bg-[#2B4666] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Descargar respaldo JSON
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#24313C] transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#2E7466] dark:text-[#5FB5A3]" aria-hidden="true" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(exportString);
                  onNotify('JSON copiado al portapapeles.');
                } catch {
                  onNotify('No se pudo copiar automáticamente; usa el botón de descarga.');
                }
              }}
              className="px-3.5 py-2.5 text-[13px] font-medium text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white underline underline-offset-2 whitespace-nowrap"
            >
              Copiar JSON
            </button>
          </div>
        </section>

        {/* Import */}
        <section className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                Importar respaldo (.json)
              </h2>
              <p className="text-[13.5px] text-[#556270] dark:text-[#9BA8B4] mt-1 leading-relaxed">
                Carga un archivo exportado desde otro navegador (compatible con respaldos v1 y v2).
                Podrás validar su contenido antes de reemplazar o combinar tus registros.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="sr-only"
                id="json-file-input"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#24313C] transition-colors"
              >
                <Upload className="w-4 h-4 text-[#355275] dark:text-[#8BB0DC]" aria-hidden="true" />
                Seleccionar archivo JSON
              </button>
              <button
                type="button"
                onClick={() => setShowPasteBox((prev) => !prev)}
                className="text-[13px] font-medium text-[#355275] dark:text-[#8BB0DC] hover:text-[#14212B] dark:hover:text-white underline underline-offset-2"
              >
                {showPasteBox ? 'Ocultar editor' : 'Pegar JSON manualmente'}
              </button>
            </div>

            {showPasteBox && (
              <div className="space-y-2">
                <label
                  htmlFor="paste-json"
                  className="block text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]"
                >
                  Pega aquí el contenido del archivo JSON
                </label>
                <textarea
                  id="paste-json"
                  rows={5}
                  value={pastedJson}
                  onChange={(e) => setPastedJson(e.target.value)}
                  placeholder='{"version": 2, "migraines": [...], "cycles": [...], "dailyLogs": [...]}'
                  className="w-full p-3 text-[12px] font-mono bg-[#F9FAFB] dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
                />
                <button
                  type="button"
                  onClick={() => parseAndStageJson(pastedJson, 'texto pegado')}
                  className="px-3.5 py-2 text-[12.5px] font-medium text-white bg-[#355275] rounded-lg hover:bg-[#29415D]"
                >
                  Validar JSON
                </button>
              </div>
            )}

            {importError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-[#FDF0EF] dark:bg-[#3A1E1C] border border-[#F3C5C1] dark:border-[#6A2E29] text-[13px] text-[#912018] dark:text-[#F8B4AE]"
              >
                {importError}
              </div>
            )}

            {pendingImport && (
              <div className="p-4 rounded-lg bg-[#F6F7F9] dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] space-y-3">
                <div>
                  <p className="text-[13px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
                    Archivo validado: {pendingFilename}
                  </p>
                  <p className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] mt-0.5 tabular-nums">
                    Contiene {pendingImport.migraines.length} crisis,{' '}
                    {pendingImport.cycles.length} periodos y{' '}
                    {pendingImport.dailyLogs?.length ?? 0} registros diarios.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={applyMerge}
                    className="px-3.5 py-2 text-[12.5px] font-medium text-white bg-[#14212B] dark:bg-[#355275] rounded-lg hover:bg-[#233443] dark:hover:bg-[#2B4666]"
                  >
                    Combinar sin duplicados
                  </button>
                  <button
                    type="button"
                    onClick={applyReplace}
                    className="px-3.5 py-2 text-[12.5px] font-medium text-[#B42318] dark:text-[#F89C95] bg-white dark:bg-[#151F27] border border-[#E5B8B4] dark:border-[#6A2E29] rounded-lg hover:bg-[#FDF0EF] dark:hover:bg-[#3A1E1C]"
                  >
                    Reemplazar todo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingImport(null);
                      setPendingFilename(null);
                    }}
                    className="px-3 py-2 text-[12.5px] text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Hormonal Window & Clinical Context Settings */}
      <section className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-6 space-y-6">
        <div>
          <h2 className="text-[17px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
            Contexto hormonal y parámetros de análisis
          </h2>
          <p className="text-[13.5px] text-[#556270] dark:text-[#9BA8B4] mt-1 max-w-2xl">
            Ajusta tu método hormonal actual, el rango de la ventana menstrual (por defecto -2 a
            +3 días del Día 1) y el umbral mensual de medicación aguda.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-5 border-b border-[#E3E7EC] dark:border-[#24313C]">
          <label className="block space-y-1.5">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Contexto hormonal / anticonceptivo
            </span>
            <select
              value={data.settings.contraceptiveMethod ?? 'ninguno'}
              onChange={(e) =>
                onUpdateSettings({
                  ...data.settings,
                  contraceptiveMethod: e.target.value as ContraceptiveMethod,
                })
              }
              className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            >
              {CONTRACEPTIVE_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <span className="block text-[12px] text-[#788492] dark:text-[#7E8E9B]">
              {activeContraceptive.note}
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Aviso de medicación aguda (días / mes)
            </span>
            <input
              type="number"
              min={4}
              max={20}
              value={data.settings.medicationWarningDays ?? 10}
              onChange={(e) => {
                const v = Math.min(20, Math.max(4, Number(e.target.value) || 10));
                onUpdateSettings({ ...data.settings, medicationWarningDays: v });
              }}
              className="w-full px-3 py-2 text-[14px] font-mono tabular-nums bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            />
            <span className="block text-[12px] text-[#788492] dark:text-[#7E8E9B]">
              Se suele vigilar a partir de 10 días/mes para prevenir cefalea por uso excesivo.
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block space-y-1.5">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Días antes del Día 1
            </span>
            <input
              type="number"
              min={0}
              max={5}
              value={data.settings.windowDaysBefore}
              onChange={(e) => {
                const v = Math.min(5, Math.max(0, Number(e.target.value) || 0));
                onUpdateSettings({ ...data.settings, windowDaysBefore: v });
              }}
              className="w-full px-3 py-2 text-[14px] font-mono tabular-nums bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Días después del Día 1
            </span>
            <input
              type="number"
              min={1}
              max={7}
              value={data.settings.windowDaysAfter}
              onChange={(e) => {
                const v = Math.min(7, Math.max(1, Number(e.target.value) || 3));
                onUpdateSettings({ ...data.settings, windowDaysAfter: v });
              }}
              className="w-full px-3 py-2 text-[14px] font-mono tabular-nums bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Ciclo de referencia (días)
            </span>
            <input
              type="number"
              min={20}
              max={45}
              value={data.settings.defaultCycleLength}
              onChange={(e) => {
                const v = Math.min(45, Math.max(20, Number(e.target.value) || 28));
                onUpdateSettings({ ...data.settings, defaultCycleLength: v });
              }}
              className="w-full px-3 py-2 text-[14px] font-mono tabular-nums bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-[12.5px] font-medium text-[#556270] dark:text-[#9BA8B4]">
              Duración media de sangrado
            </span>
            <input
              type="number"
              min={2}
              max={10}
              value={data.settings.defaultPeriodLength}
              onChange={(e) => {
                const v = Math.min(10, Math.max(2, Number(e.target.value) || 5));
                onUpdateSettings({ ...data.settings, defaultPeriodLength: v });
              }}
              className="w-full px-3 py-2 text-[14px] font-mono tabular-nums bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg text-[#14212B] dark:text-[#EAF0F5]"
            />
          </label>
        </div>
      </section>

      {/* Installable App & Maintenance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
              Instalar en tu dispositivo
            </h2>
            <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-1 leading-relaxed">
              Puedes añadir Ciclo & Calma a tu pantalla de inicio o escritorio para abrirla como
              aplicación y registrar crisis incluso sin conexión.
            </p>
          </div>
          <div className="self-start">
            <PWAInstallButton />
          </div>
        </section>

        <section className="bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]">
              Mantenimiento de datos locales
            </h2>
            <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4] mt-1 leading-relaxed">
              Vacía los registros de ejemplo para comenzar desde cero o restáuralos cuando quieras
              explorar las gráficas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#1B2630] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#24313C] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#556270] dark:text-[#9BA8B4]" aria-hidden="true" />
              Cargar datos de ejemplo
            </button>

            {confirmClear ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FDF0EF] dark:bg-[#3A1E1C] border border-[#F3C5C1] dark:border-[#6A2E29]">
                <span className="text-[12.5px] font-medium text-[#912018] dark:text-[#F8B4AE]">
                  ¿Borrar todo?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="text-[12.5px] font-semibold text-[#B42318] dark:text-[#F89C95] hover:underline"
                >
                  Sí, vaciar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-[12.5px] text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium text-[#B42318] dark:text-[#F89C95] bg-white dark:bg-[#1B2630] border border-[#E5B8B4] dark:border-[#6A2E29] rounded-lg hover:bg-[#FDF0EF] dark:hover:bg-[#3A1E1C] transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Vaciar registros
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
