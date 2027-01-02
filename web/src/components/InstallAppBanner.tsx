import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Full Cross-Platform PWA Install Banner:
 * - Desktop Chrome & Android Chrome (HTTPS / localhost): triggers native 1-tap `beforeinstallprompt`.
 * - iOS Chrome (CriOS) & iOS Safari (iPhone & iPadOS): Apple blocks `beforeinstallprompt` on iOS,
 *   so we detect iOS Chrome vs iOS Safari and display the exact 2-step Share -> Add to Home Screen guide!
 */
export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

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

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIos =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const isIosChrome = isIos && /CriOS/i.test(ua);

  // Show when Chrome provides native install prompt OR on any iOS device (Chrome iOS / Safari iOS)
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
      setShowSteps((v) => !v);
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
        maxWidth: 368,
        width: 'calc(100% - 24px)',
        background: 'linear-gradient(135deg, rgba(14, 21, 52, 0.97), rgba(34, 18, 76, 0.97))',
        border: '1.5px solid rgba(54, 229, 255, 0.7)',
        borderRadius: 16,
        padding: '10px 12px',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.7), 0 0 22px rgba(54, 229, 255, 0.25)',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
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
          <div className="text-muted" style={{ fontSize: '0.67rem' }}>
            {isIos
              ? 'Add ZypWord icon to your iPhone Home Screen'
              : 'Add icon to your Home Screen / Desktop'}
          </div>
        </div>
        <button
          type="button"
          className="btn-neon btn-gold"
          style={{ padding: '6px 11px', fontSize: '0.72rem', flexShrink: 0 }}
          onClick={handleInstall}
        >
          {isIos ? <Smartphone size={13} /> : <Download size={13} />} {isIos ? (showSteps ? 'Hide' : 'Add Icon') : 'Install'}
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

      {/* Clear 2-Step Guide for iOS Chrome (CriOS) & iOS Safari */}
      {isIos && (showSteps || isIosChrome) && (
        <div
          style={{
            background: 'rgba(9, 11, 26, 0.72)',
            border: '1px solid rgba(255, 202, 87, 0.35)',
            borderRadius: 10,
            padding: '8px 10px',
            fontSize: '0.7rem',
            lineHeight: 1.45,
            color: '#E2ECFF',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Share size={16} className="text-gold" style={{ flexShrink: 0 }} />
          <div>
            {isIosChrome ? (
              <>
                In <strong>Chrome on iOS</strong>: Tap the <strong>Share (↑)</strong> icon at the <strong>top-right</strong> of the address bar → tap <strong>Add to Home Screen</strong>.
              </>
            ) : (
              <>
                In <strong>Safari on iOS</strong>: Tap the <strong>Share (↑)</strong> icon at the <strong>bottom bar</strong> → tap <strong>Add to Home Screen</strong>.
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
