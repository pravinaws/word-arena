import React from 'react';
import { Coins, Gem, X, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function CurrencyPopup({
  kind,
  onClose,
  onOpenWallet,
}: {
  kind: 'coins' | 'gems' | null;
  onClose: () => void;
  onOpenWallet: () => void;
}) {
  const { user } = useAuth();
  if (!kind || !user) return null;

  const isCoins = kind === 'coins';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 950,
        background: 'rgba(9, 11, 26, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: 84,
      }}
      onClick={onClose}
    >
      <div
        className="neon-card winner-popup-card"
        style={{
          width: 360,
          maxWidth: '92vw',
          padding: 22,
          border: `2px solid ${isCoins ? 'var(--neon-gold)' : 'var(--neon-cyan)'}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div className="font-display" style={{ display: 'flex', alignItems: 'center', gap: 8, color: isCoins ? 'var(--neon-gold)' : 'var(--neon-cyan)' }}>
            {isCoins ? <Coins size={20} /> : <Gem size={20} />}
            {isCoins ? 'COIN WALLET OVERVIEW' : 'GEM WALLET OVERVIEW'}
          </div>
          <button className="btn-ghost" style={{ padding: 5 }} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: 'rgba(9, 11, 26, 0.8)',
            textAlign: 'center',
            marginBottom: 14,
          }}
        >
          <div className="text-muted" style={{ fontSize: '0.76rem', marginBottom: 4 }}>
            Current Balance
          </div>
          <div className="font-display" style={{ fontSize: '2rem', color: isCoins ? 'var(--neon-gold)' : 'var(--neon-cyan)' }}>
            {isCoins ? user.coinBalance.toLocaleString() : (user.gemBalance ?? 50).toLocaleString()}
          </div>
          <div className="text-muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
            {isCoins
              ? `100 Coins signup • +25 Coins/referral • ₹1 = 10 Coins`
              : `Every 1 step = +1 Gem • 10th step Glory = +2 Gems • 10 Gems = +1 Life`}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 16, color: 'var(--text-muted)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Zap size={14} className="text-green" /> Daily Lives: <strong className="text-green">{user.playChances ?? 5}</strong>
          </span>
          <span>Trophies: <strong className="text-gold">🏆 {user.trophies ?? 0}</strong></span>
        </div>

        <button
          className={isCoins ? 'btn-neon btn-gold' : 'btn-neon btn-magenta'}
          style={{ width: '100%' }}
          onClick={() => {
            onClose();
            onOpenWallet();
          }}
        >
          Open Full {isCoins ? 'Coin' : 'Gem'} Wallet →
        </button>
      </div>
    </div>
  );
}
