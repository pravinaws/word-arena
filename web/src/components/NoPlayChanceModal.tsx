import React, { useState } from 'react';
import { Gem, X, Zap } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';

export function NoPlayChanceModal({
  open,
  onClose,
  onUnlocked,
  onOpenWallet,
}: {
  open: boolean;
  onClose: () => void;
  onUnlocked?: () => void;
  onOpenWallet?: () => void;
}) {
  const { user, refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const gems = user?.gemBalance ?? 0;

  const useOneGem = async () => {
    setBusy(true);
    setErr('');
    try {
      await apiRequest('/wallet/buy-chances', {
        method: 'POST',
        body: JSON.stringify({ option: 'gem_1_quick' }),
      });
      soundEngine.gemUse();
      await refreshUser();
      onUnlocked?.();
      onClose();
    } catch (e: any) {
      soundEngine.wrong();
      setErr(e.message || 'Not enough Gems');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(5, 8, 22, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="winner-popup-card"
        style={{
          width: '100%',
          maxWidth: 340,
          borderRadius: 22,
          padding: 22,
          background: 'linear-gradient(165deg, #1A224A, #0D122B)',
          border: '2px solid rgba(54, 229, 255, 0.65)',
          boxShadow: '0 22px 60px rgba(0,0,0,0.75), 0 0 36px rgba(54,229,255,0.28)',
          textAlign: 'center',
          position: 'relative',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: 999,
            width: 28,
            height: 28,
            color: '#cbd5e1',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={15} />
        </button>

        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            margin: '0 auto 12px',
            background: 'linear-gradient(135deg, rgba(255,82,104,0.25), rgba(54,229,255,0.25))',
            border: '2px solid var(--neon-red)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Zap size={28} className="text-red" />
        </div>

        <h3 className="font-display text-gold" style={{ fontSize: '1.05rem', marginBottom: 6 }}>
          NO PLAY CHANCES LEFT
        </h3>
        <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: 14 }}>
          Use <strong className="text-cyan">1 Gem</strong> to get <strong className="text-green">+1 Play Chance</strong> instantly.
        </p>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(54,229,255,0.12)',
            border: '1px solid rgba(54,229,255,0.35)',
            fontSize: '0.78rem',
            fontWeight: 800,
            color: '#36E5FF',
            marginBottom: 14,
          }}
        >
          <Gem size={14} /> Your Gems: {gems}
        </div>

        {err && (
          <div style={{ marginBottom: 10, padding: '7px 10px', borderRadius: 10, background: 'rgba(255,82,104,0.2)', color: '#ffb0bc', fontSize: '0.76rem' }}>
            {err}
          </div>
        )}

        <button
          type="button"
          className="btn-neon"
          style={{
            width: '100%',
            padding: '12px',
            fontSize: '0.88rem',
            background: 'linear-gradient(135deg, #06B6D4, #3B82F6)',
            borderColor: '#67E8F9',
          }}
          disabled={busy || gems < 1}
          onClick={useOneGem}
        >
          <Gem size={17} /> {busy ? 'Unlocking...' : 'Use 1 Gem → +1 Play Chance'}
        </button>

        {gems < 1 && onOpenWallet && (
          <button
            type="button"
            className="btn-neon btn-gold"
            style={{ width: '100%', marginTop: 8, padding: '10px', fontSize: '0.82rem' }}
            onClick={() => {
              onClose();
              onOpenWallet();
            }}
          >
            Buy Gems in Wallet →
          </button>
        )}
      </div>
    </div>
  );
}
