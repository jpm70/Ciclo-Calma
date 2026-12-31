import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  Calendar,
  Download,
  FileJson,
  FileText,
  List,
  Moon,
  Plus,
  Sun,
} from 'lucide-react';
import type {
  AppDataPayload,
  AppView,
  DailyLog,
  MigraineRecord,
  PeriodCycle,
  UserSettings,
} from './types';
import {
  computeCorrelationSummary,
  getBackupReminderStatus,
} from './utils/hormonalAnalysis';
import { getTodayIso } from './utils/dates';
import { createDemoPayload } from './utils/seedData';
import {
  RECOVERY_KEY,
  STORAGE_KEY,
  createEmptyPayload,
  discardRecoveryCopy,
  loadFromLocalStorage,
  loadRecoveryCopy,
  loadThemePreference,
  saveThemePreference,
  saveToLocalStorage,
  triggerCsvDownload,
  triggerDownload,
  triggerJsonDownload,
  withoutDemoData,
} from './utils/storage';
import { CalendarioView } from './components/CalendarioView';
import { DatosView } from './components/DatosView';
import { CycleModal, DailyLogModal, MigraineModal } from './components/EntryModals';
import { InformeView } from './components/InformeView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { RegistrosView } from './components/RegistrosView';
import { ResumenView } from './components/ResumenView';

const NAV_ITEMS: {
  id: AppView;
  label: string;
  mobileLabel: string;
  icon: typeof Activity;
}[] = [
  { id: 'resumen', label: 'Resumen', mobileLabel: 'Resumen', icon: Activity },
  { id: 'calendario', label: 'Calendario', mobileLabel: 'Calendario', icon: Calendar },
  { id: 'registros', label: 'Registros', mobileLabel: 'Registros', icon: List },
  { id: 'informe', label: 'Informe médico', mobileLabel: 'Informe', icon: FileText },
  { id: 'datos', label: 'Datos JSON', mobileLabel: 'Datos', icon: FileJson },
];

function Notice({
  tone,
  printable = false,
  children,
}: {
  tone: 'info' | 'error';
  printable?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`${printable ? '' : 'no-print '}mb-5 rounded-xl border px-5 py-3.5 text-[13px] leading-relaxed ${
        tone === 'error'
          ? 'bg-[#FDF0EF] dark:bg-[#2F1A19] border-[#F3C5C1] dark:border-[#6A2E29] text-[#912018] dark:text-[#F8B4AE]'
          : 'bg-[#FDF5EC] dark:bg-[#2E2216] border-[#EBCBA6] dark:border-[#6B4A27] text-[#6B4217] dark:text-[#F2CFA3]'
      }`}
    >
      {children}
    </div>
  );
}

function NoticeButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="no-print ml-3 font-semibold underline underline-offset-2 whitespace-nowrap"
    >
      {children}
    </button>
  );
}

export default function App() {
  const [data, setData] = useState<AppDataPayload>(() => loadFromLocalStorage());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [view, setView] = useState<AppView>('resumen');
  const [toast, setToast] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [recoveryCopy, setRecoveryCopy] = useState<string | null>(() => loadRecoveryCopy());

  // Modal states
  const [migraineModalOpen, setMigraineModalOpen] = useState(false);
  const [editingMigraine, setEditingMigraine] = useState<MigraineRecord | null>(null);
  const [prefillMigraineDate, setPrefillMigraineDate] = useState<string | undefined>(undefined);

  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<PeriodCycle | null>(null);
  const [prefillCycleDate, setPrefillCycleDate] = useState<string | undefined>(undefined);

  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [editingDailyLog, setEditingDailyLog] = useState<DailyLog | null>(null);
  const [prefillDailyDate, setPrefillDailyDate] = useState<string | undefined>(undefined);

  const isDark = theme === 'dark';

  useEffect(() => {
    setSaveFailed(!saveToLocalStorage(data));
  }, [data]);

  // Ask the browser not to evict the history when it runs low on space.
  useEffect(() => {
    if (!data.isDemoData && data.migraines.length + data.cycles.length > 0) {
      void navigator.storage?.persist?.().catch(() => false);
    }
  }, [data]);

  // Another tab saved: load its version so this one never overwrites it with old data.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) setData(loadFromLocalStorage());
      if (e.key === RECOVERY_KEY) setRecoveryCopy(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    saveThemePreference(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0D141A' : '#F6F7F9');
    }
  }, [isDark, theme]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const summary = useMemo(
    () => computeCorrelationSummary(data.migraines, data.cycles, data.settings),
    [data.migraines, data.cycles, data.settings]
  );

  const backupReminder = useMemo(() => getBackupReminderStatus(data), [data]);

  const showToast = (msg: string) => setToast(msg);
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const openNewMigraine = (dateIso?: string) => {
    setEditingMigraine(null);
    setPrefillMigraineDate(dateIso);
    setMigraineModalOpen(true);
  };

  const openEditMigraine = (record: MigraineRecord) => {
    setEditingMigraine(record);
    setPrefillMigraineDate(undefined);
    setMigraineModalOpen(true);
  };

  const openNewCycle = (dateIso?: string) => {
    setEditingCycle(null);
    setPrefillCycleDate(dateIso);
    setCycleModalOpen(true);
  };

  const openEditCycle = (cycle: PeriodCycle) => {
    setEditingCycle(cycle);
    setPrefillCycleDate(undefined);
    setCycleModalOpen(true);
  };

  const openDailyLog = (dateIso?: string, existing?: DailyLog) => {
    // One log per day: if today already has one, open it instead of starting over.
    const day = dateIso ?? getTodayIso();
    const saved = data.isDemoData ? undefined : data.dailyLogs?.find((l) => l.date === day);
    setEditingDailyLog(existing ?? saved ?? null);
    setPrefillDailyDate(dateIso);
    setDailyModalOpen(true);
  };

  /** The first own record replaces the sample history instead of joining it. */
  const baseFor = (prev: AppDataPayload, exists: boolean) =>
    exists ? prev : withoutDemoData(prev);
  const savedMessage = (text: string, editing: boolean) =>
    data.isDemoData && !editing ? `${text} Se han retirado los datos de ejemplo.` : text;

  const handleSaveMigraine = (record: MigraineRecord) => {
    setData((current) => {
      const exists = current.migraines.some((m) => m.id === record.id);
      const prev = baseFor(current, exists);
      const nextMigraines = exists
        ? prev.migraines.map((m) => (m.id === record.id ? record : m))
        : [record, ...prev.migraines];
      return {
        ...prev,
        migraines: nextMigraines.sort((a, b) => b.date.localeCompare(a.date)),
        changesSinceExport: (prev.changesSinceExport ?? 0) + 1,
      };
    });
    showToast(editingMigraine ? 'Crisis actualizada.' : savedMessage('Crisis guardada.', false));
  };

  const handleDeleteMigraine = (id: string) => {
    setData((prev) => ({
      ...prev,
      migraines: prev.migraines.filter((m) => m.id !== id),
      changesSinceExport: (prev.changesSinceExport ?? 0) + 1,
    }));
    showToast('Crisis eliminada.');
  };

  const handleSaveCycle = (cycle: PeriodCycle) => {
    setData((stored) => {
      const exists = stored.cycles.some((c) => c.id === cycle.id);
      const prev = baseFor(stored, exists);
      const nextCycles = exists
        ? prev.cycles.map((c) => (c.id === cycle.id ? cycle : c))
        : [cycle, ...prev.cycles];
      return {
        ...prev,
        cycles: nextCycles.sort((a, b) => b.startDate.localeCompare(a.startDate)),
        changesSinceExport: (prev.changesSinceExport ?? 0) + 1,
      };
    });
    showToast(editingCycle ? 'Periodo actualizado.' : savedMessage('Periodo guardado.', false));
  };

  const handleDeleteCycle = (id: string) => {
    setData((prev) => ({
      ...prev,
      cycles: prev.cycles.filter((c) => c.id !== id),
      changesSinceExport: (prev.changesSinceExport ?? 0) + 1,
    }));
    showToast('Periodo eliminado.');
  };

  const handleSaveDailyLog = (log: DailyLog) => {
    setData((stored) => {
      const exists = (stored.dailyLogs ?? []).some((l) => l.id === log.id);
      const prev = baseFor(stored, exists);
      const current = prev.dailyLogs ?? [];
      const sameDateOther = !exists ? current.find((l) => l.date === log.date) : undefined;
      let nextLogs: DailyLog[];
      if (exists) {
        nextLogs = current.map((l) => (l.id === log.id ? log : l));
      } else if (sameDateOther) {
        nextLogs = current.map((l) =>
          l.id === sameDateOther.id ? { ...log, id: sameDateOther.id } : l
        );
      } else {
        nextLogs = [log, ...current];
      }
      return {
        ...prev,
        dailyLogs: nextLogs.sort((a, b) => b.date.localeCompare(a.date)),
        changesSinceExport: (prev.changesSinceExport ?? 0) + 1,
      };
    });
    showToast(editingDailyLog ? 'Registro diario actualizado.' : savedMessage('Registro diario guardado.', false));
  };

  const handleDeleteDailyLog = (id: string) => {
    setData((prev) => ({
      ...prev,
      dailyLogs: (prev.dailyLogs ?? []).filter((l) => l.id !== id),
      changesSinceExport: (prev.changesSinceExport ?? 0) + 1,
    }));
    showToast('Registro diario eliminado.');
  };

  const handleReplaceData = (next: AppDataPayload, message: string) => {
    setData(next);
    showToast(message);
  };

  const handleUpdateSettings = (settings: UserSettings) => {
    setData((prev) => ({ ...prev, settings }));
  };

  const handleLoadDemo = () => {
    setData(createDemoPayload());
    showToast('Datos de ejemplo restaurados.');
  };

  const handleClearAll = () => {
    setData(createEmptyPayload());
    showToast('Listo: no queda ningún registro guardado.');
  };

  const handleExportJson = () => {
    const filename = triggerJsonDownload(data);
    setData((prev) => ({
      ...prev,
      lastExportedAt: new Date().toISOString(),
      changesSinceExport: 0,
    }));
    showToast(`Respaldo descargado: ${filename}`);
  };

  const handleExportCsv = () => {
    const filename = triggerCsvDownload(data);
    showToast(`CSV exportado: ${filename}`);
  };

  return (
    <div className="min-h-screen print:min-h-0 print:bg-white bg-[#F6F7F9] dark:bg-[#0D141A] text-[#14212B] dark:text-[#EAF0F5] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col lg:justify-between bg-white dark:bg-[#111920] border-r border-[#E3E7EC] dark:border-[#24313C] sticky top-0 h-screen p-5">
        <div className="space-y-8">
          <div className="px-2 pt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setView('resumen')}
              className="text-[22px] leading-none text-[#14212B] dark:text-[#EAF0F5] tracking-tight whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Ciclo & Calma
            </button>
          </div>

          <nav aria-label="Navegación principal" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#F0F2F5] dark:bg-[#1D2A35] text-[#14212B] dark:text-[#EAF0F5]'
                      : 'text-[#556270] dark:text-[#9BA8B4] hover:bg-[#F6F7F9] dark:hover:bg-[#18232C] hover:text-[#14212B] dark:hover:text-[#EAF0F5]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-[#14212B] dark:text-[#EAF0F5]'
                        : 'text-[#788492] dark:text-[#7E8E9B]'
                    }`}
                    aria-hidden="true"
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 border-t border-[#E3E7EC] dark:border-[#24313C] pt-4">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro para fotofobia'}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] transition-colors whitespace-nowrap"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5 text-[#E8B872]" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#355275]" aria-hidden="true" />
            )}
            {isDark ? 'Modo claro' : 'Modo oscuro'}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-[13px] font-medium text-[#14212B] dark:text-[#EAF0F5] bg-white dark:bg-[#151F27] border border-[#CBD2DA] dark:border-[#30404D] rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Exportar JSON
          </button>

          <p className="text-[12px] text-[#788492] dark:text-[#7E8E9B] leading-snug px-1 pt-0.5">
            Guardado local en este navegador. Sin cuenta ni servidor.
          </p>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="no-print lg:hidden sticky top-0 z-30 bg-white dark:bg-[#111920] border-b border-[#E3E7EC] dark:border-[#24313C] px-4 h-[56px] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setView('resumen')}
          className="text-[20px] text-[#14212B] dark:text-[#EAF0F5] tracking-tight whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Ciclo & Calma
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
            className="p-2 rounded-lg text-[#556270] dark:text-[#9BA8B4] bg-[#F0F2F5] dark:bg-[#1B2630] border border-[#E3E7EC] dark:border-[#30404D]"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[#E8B872]" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-[#355275]" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => openNewMigraine()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-white bg-[#14212B] dark:bg-[#355275] rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Crisis
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 lg:py-9 pb-24 lg:pb-12 print:p-0">
        <div className="max-w-[1160px] mx-auto">
          {saveFailed && (
            <Notice tone="error">
              <strong>Tus cambios no se están guardando.</strong> El navegador bloquea el
              almacenamiento o no queda espacio. Descarga un respaldo antes de cerrar.
              <NoticeButton onClick={handleExportJson}>Descargar respaldo</NoticeButton>
            </Notice>
          )}
          {recoveryCopy && (
            <Notice tone="error">
              <strong>Algunos registros guardados no se pudieron leer.</strong> Se han recuperado los
              demás y se conserva una copia intacta del original.
              <NoticeButton
                onClick={() =>
                  triggerDownload(
                    recoveryCopy,
                    `ciclo-y-calma-copia-original-${getTodayIso()}.json`,
                    'application/json;charset=utf-8'
                  )
                }
              >
                Descargar copia
              </NoticeButton>
              <NoticeButton
                onClick={() => {
                  discardRecoveryCopy();
                  setRecoveryCopy(null);
                }}
              >
                Descartar copia
              </NoticeButton>
            </Notice>
          )}
          {data.isDemoData && (
            <Notice tone="info" printable>
              <strong>Datos de ejemplo.</strong> Las crisis y los periodos que ves son inventados. Se
              retiran solos en cuanto guardes tu primer registro.
              <NoticeButton onClick={handleClearAll}>Empezar con mis datos</NoticeButton>
            </Notice>
          )}
          {view === 'resumen' && (
            <ResumenView
              summary={summary}
              migraines={data.migraines}
              cycles={data.cycles}
              settings={data.settings}
              backupReminder={backupReminder}
              isDark={isDark}
              onNewMigraine={() => openNewMigraine()}
              onNewCycle={() => openNewCycle()}
              onNewDailyLog={() => openDailyLog()}
              onEditMigraine={openEditMigraine}
              onNavigate={setView}
            />
          )}

          {view === 'calendario' && (
            <CalendarioView
              migraines={data.migraines}
              cycles={data.cycles}
              dailyLogs={data.dailyLogs ?? []}
              settings={data.settings}
              onNewMigraineOnDate={(d) => openNewMigraine(d)}
              onNewCycleOnDate={(d) => openNewCycle(d)}
              onOpenDailyLogOnDate={(d, existing) => openDailyLog(d, existing)}
              onEditMigraine={openEditMigraine}
              onEditCycle={openEditCycle}
            />
          )}

          {view === 'registros' && (
            <RegistrosView
              migraines={data.migraines}
              cycles={data.cycles}
              dailyLogs={data.dailyLogs ?? []}
              settings={data.settings}
              onNewMigraine={() => openNewMigraine()}
              onNewCycle={() => openNewCycle()}
              onNewDailyLog={() => openDailyLog()}
              onEditMigraine={openEditMigraine}
              onDeleteMigraine={handleDeleteMigraine}
              onEditCycle={openEditCycle}
              onDeleteCycle={handleDeleteCycle}
              onEditDailyLog={(log) => openDailyLog(log.date, log)}
              onDeleteDailyLog={handleDeleteDailyLog}
            />
          )}

          {view === 'informe' && (
            <InformeView
              migraines={data.migraines}
              cycles={data.cycles}
              settings={data.settings}
            />
          )}

          {view === 'datos' && (
            <DatosView
              data={data}
              backupReminder={backupReminder}
              onReplaceData={handleReplaceData}
              onUpdateSettings={handleUpdateSettings}
              onExportJson={handleExportJson}
              onExportCsv={handleExportCsv}
              onLoadDemo={handleLoadDemo}
              onClearAll={handleClearAll}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-[#111920] border-t border-[#E3E7EC] dark:border-[#24313C] grid grid-cols-5 h-[58px]"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'text-[#14212B] dark:text-[#EAF0F5]'
                  : 'text-[#788492] dark:text-[#7E8E9B]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              {item.mobileLabel}
            </button>
          );
        })}
      </nav>

      {/* Entry Modals */}
      <MigraineModal
        open={migraineModalOpen}
        initialDate={prefillMigraineDate}
        editing={editingMigraine}
        cycles={data.cycles}
        settings={data.settings}
        onClose={() => setMigraineModalOpen(false)}
        onSave={handleSaveMigraine}
      />

      <CycleModal
        open={cycleModalOpen}
        initialStartDate={prefillCycleDate}
        editing={editingCycle}
        cycles={data.isDemoData && !editingCycle ? [] : data.cycles}
        onClose={() => setCycleModalOpen(false)}
        onSave={handleSaveCycle}
      />

      <DailyLogModal
        open={dailyModalOpen}
        initialDate={prefillDailyDate}
        editing={editingDailyLog}
        dailyLogs={data.isDemoData && !editingDailyLog ? [] : data.dailyLogs ?? []}
        onClose={() => setDailyModalOpen(false)}
        onSave={handleSaveDailyLog}
      />

      {/* Offline status indicator */}
      <div className="no-print">
        <OfflineIndicator />
      </div>

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-6 left-4 sm:left-auto right-4 lg:right-6 z-50 bg-[#14212B] dark:bg-[#233443] text-white text-[13px] font-medium px-4 py-2.5 rounded-lg shadow-lg max-w-sm border border-transparent dark:border-[#3A4D5E]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
