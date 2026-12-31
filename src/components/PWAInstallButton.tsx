import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// The browser fires this once, often before the screen with the button is open: keep it here.
let savedPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

function setSavedPrompt(next: BeforeInstallPromptEvent | null) {
  savedPrompt = next;
  promptListeners.forEach((notify) => notify());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setSavedPrompt(e as BeforeInstallPromptEvent);
  });
}

function subscribeToPrompt(notify: () => void) {
  promptListeners.add(notify);
  return () => {
    promptListeners.delete(notify);
  };
}

export function usePWAInstall() {
  const deferredPrompt = useSyncExternalStore(subscribeToPrompt, () => savedPrompt);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    // iPadOS presents itself as a Mac, but no Mac has a touch screen.
    setIsIOS(/iphone|ipad|ipod/.test(ua) || (/macintosh/.test(ua) && navigator.maxTouchPoints > 1));

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setSavedPrompt(null);
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setSavedPrompt(null); // solo se puede usar una vez
    if (outcome === 'accepted') {
      setIsInstalled(true);
      return true;
    }
    return false;
  };

  return { isInstallable: Boolean(deferredPrompt), isInstalled, isIOS, install };
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return compact ? null : <InstallText>Ya la estás usando como aplicación instalada.</InstallText>;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap ${
          compact
            ? 'w-full px-3 py-2 text-[12.5px] bg-[#14212B] dark:bg-[#EAF0F5] text-white dark:text-[#0D141A] hover:opacity-90'
            : 'px-4 py-2 text-[13px] bg-[#14212B] dark:bg-[#EAF0F5] text-white dark:text-[#0D141A] hover:opacity-90'
        }`}
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Instalar app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD2DA] dark:border-[#30404D] font-medium text-[#14212B] dark:text-[#EAF0F5] hover:bg-[#F0F2F5] dark:hover:bg-[#1E2B35] transition-colors whitespace-nowrap ${
            compact ? 'w-full px-3 py-2 text-[12.5px]' : 'px-3.5 py-2 text-[13px]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
          Instalar en iPhone
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 bg-[#14212B]/50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-xl bg-white dark:bg-[#151F27] border border-[#E3E7EC] dark:border-[#24313C] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="text-[16px] font-semibold text-[#14212B] dark:text-[#EAF0F5]"
                >
                  Instalar en iPhone o iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar instrucciones"
                  className="p-1 text-[#556270] dark:text-[#9BA8B4] hover:text-[#14212B] dark:hover:text-white"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-[13.5px] text-[#556270] dark:text-[#B8C4CE] list-decimal list-inside leading-relaxed">
                <li>Pulsa el botón <strong>Compartir</strong> en la barra de Safari.</li>
                <li>Desplázate y elige <strong>Añadir a pantalla de inicio</strong>.</li>
                <li>Confirma pulsando <strong>Añadir</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#14212B] dark:bg-[#EAF0F5] text-white dark:text-[#0D141A] py-2 text-[13px] font-medium"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return compact ? null : (
    <InstallText>
      Abre el menú del navegador y elige <strong>Instalar aplicación</strong> o{' '}
      <strong>Añadir a pantalla de inicio</strong>.
    </InstallText>
  );
}

function InstallText({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-[#556270] dark:text-[#9BA8B4]">{children}</p>;
}

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 lg:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#B45309] text-white px-3.5 py-2 text-[12.5px] font-medium shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
      Sin conexión: puedes seguir registrando.
    </div>
  );
}
