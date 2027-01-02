import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Captures Chrome's `beforeinstallprompt` event on Desktop & Mobile Android Chrome
 * and shows a sleek, dismissible "Install ZypWord App" banner/icon on open.
 */
export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [iosTip, setIosTip] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled || dismissed) return null;

  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as any).MSStream;

  // Show whenever Chrome provides native install prompt OR on iOS Safari
  if (!deferredPrompt && !isIos) return null;

  const handleInstall = async () => {
    soundEngine.click();
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else if (isIos) {
      setIosTip((v) => !v);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 78,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 95,
        maxWidth: 360,
        width: 'calc(100% - 28px)',
        background: 'linear-gradient(135deg, rgba(16, 24, 58, 0.96), rgba(32, 20, 74, 0.96))',
        border: '1.5px solid rgba(54, 229, 255, 0.65)',
        borderRadius: 16,
        padding: '10px 12px',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65), 0 0 22px rgba(54, 229, 255, 0.25)',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <img
          src="/icons/icon-192.png"
          alt="ZypWord"
          style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid rgba(255,202,87,0.6)', flexShrink: 0 }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="font-display text-cyan" style={{ fontSize: '0.8rem' }}>
            INSTALL ZYPWORD APP
          </div>
          <div className="text-muted" style={{ fontSize: '0.68rem' }}>
            Add icon to your Home Screen / Desktop
          </div>
        </div>
        <button
          type="button"
          className="btn-neon btn-gold"
          style={{ padding: '6px 11px', fontSize: '0.72rem', flexShrink: 0 }}
          onClick={handleInstall}
        >
          {isIos ? <Smartphone size={13} /> : <Download size={13} />} Install
        </button>
        <button
          type="button"
          aria-label="Dismiss install banner"
          onClick={() => setDismissed(true)}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#98A7CD',
            cursor: 'pointer',
            padding: 3,
            display: 'flex',
          }}
        >
          <X size={15} />
        </button>
      </div>
      {iosTip && (
        <div className="text-gold" style={{ fontSize: '0.7rem', textAlign: 'center', paddingTop: 2 }}>
          In Safari, tap <strong>Share</strong> → <strong>Add to Home Screen</strong> to install ZypWord.
        </div>
      )}
    </div>
  );
}
