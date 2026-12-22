import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import {
  BeforeInstallPromptEvent,
  dismissInstallBanner,
  getDeferredInstallPrompt,
  isInstallBannerDismissed,
  isIosSafari,
  isStandaloneMode,
  setDeferredInstallPrompt,
} from '../services/pwaService';

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    getDeferredInstallPrompt(),
  );
  const [iosSafari, setIosSafari] = useState(false);
  const [iosStepsOpen, setIosStepsOpen] = useState(false);
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
  const [dismissed, setDismissed] = useState<boolean>(() => isInstallBannerDismissed());
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isStandaloneMode()) {
      setInstalled(true);
      return;
    }

    setIosSafari(isIosSafari());

    const existing = getDeferredInstallPrompt();
    if (existing) {
      setDeferredPrompt(existing);
    }

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      setDeferredInstallPrompt(promptEvent);
      setDeferredPrompt(promptEvent);
    };

    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setDeferredPrompt(null);
      setInstalled(true);
    };

    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const onDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) setInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    standaloneQuery.addEventListener('change', onDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      standaloneQuery.removeEventListener('change', onDisplayModeChange);
    };
  }, []);

  const canPromptNative = deferredPrompt !== null;
  const shouldShow = !installed && !dismissed && (canPromptNative || iosSafari);

  if (!shouldShow) return null;

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      setIosStepsOpen((prev) => !prev);
      return;
    }
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      } else {
        dismissInstallBanner();
        setDismissed(true);
      }
    } finally {
      setDeferredInstallPrompt(null);
      setDeferredPrompt(null);
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    dismissInstallBanner();
    setDismissed(true);
  };

  return (
    <aside className="pwa-install-wrap" aria-label="پیشنهاد نصب وب‌اپ">
      <div className="pwa-install-banner">
        <div className="pwa-install-main">
          <div className="pwa-install-icon" aria-hidden="true">
            <Smartphone size={18} />
          </div>
          <div className="pwa-install-copy">
            <strong className="pwa-install-title">نصب نسخهٔ وب‌اپ بریف صبحگاهی</strong>
            <span className="pwa-install-sub">
              {canPromptNative
                ? 'بازشدن تمام‌صفحه، دسترسی سریع از صفحهٔ اصلی و خواندن آفلاین'
                : 'برای نصب روی آیفون، این سایت را به صفحهٔ اصلی اضافه کنید'}
            </span>
          </div>
          <div className="pwa-install-actions">
            <button
              type="button"
              className="pwa-install-cta"
              onClick={handleInstallClick}
              disabled={installing}
            >
              {canPromptNative ? <Download size={14} /> : <Share size={14} />}
              <span>
                {installing
                  ? 'در حال نصب...'
                  : canPromptNative
                    ? 'نصب وب‌اپ'
                    : iosStepsOpen
                      ? 'بستن راهنما'
                      : 'راهنمای نصب'}
              </span>
            </button>
            <button
              type="button"
              className="pwa-install-close"
              onClick={handleDismiss}
              aria-label="بستن پیشنهاد نصب وب‌اپ"
              title="بستن"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {!canPromptNative && iosSafari && iosStepsOpen && (
          <div className="pwa-ios-guide">
            <span className="pwa-ios-step">
              <Share size={14} /> ۱. در نوار پایین سافاری روی دکمهٔ <strong>Share</strong> بزنید.
            </span>
            <span className="pwa-ios-step">
              <PlusSquare size={14} /> ۲. گزینهٔ <strong>Add to Home Screen</strong> را انتخاب و تأیید کنید.
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
