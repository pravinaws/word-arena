import React, { useEffect } from 'react';
import { Coins, Gem, Sparkles, Trophy } from 'lucide-react';
import { soundEngine } from '../lib/sound';

export interface WinnerPopupData {
  winnerName: string;
  subtitle: string;
  coinsAwarded: number;
  gemsAwarded: number;
  xpAwarded?: number;
  gloryMilestone?: boolean;
  trophyNumber?: number | null;
}

const BLAST_PARTICLES = Array.from({ length: 24 }).map((_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const dist = 120 + (i % 3) * 48;
  const colors = ['#FFCA57', '#36E5FF', '#FF2E97', '#29E68C', '#9D6BFF', '#FFFBEB'];
  const icons = ['✨', '🪙', '💎', '🎉', '⭐', '🔥'];
  return {
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    color: colors[i % colors.length],
    icon: icons[i % icons.length],
    delay: `${(i % 6) * 0.04}s`,
  };
});

export function WinnerPopup({
  data,
  onClose,
}: {
  data: WinnerPopupData | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (data) {
      soundEngine.blast();
      soundEngine.victory();
      setTimeout(() => soundEngine.coinEarn(), 420);
    }
  }, [data]);

  if (!data) return null;

  const floatingCoins = [
    { left: '12%', delay: '0s' },
    { left: '26%', delay: '0.25s' },
    { left: '42%', delay: '0.1s' },
    { left: '58%', delay: '0.35s' },
    { left: '74%', delay: '0.18s' },
    { left: '86%', delay: '0.42s' },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'radial-gradient(circle at center, rgba(119,59,255,0.32), rgba(4, 7, 18, 0.88))',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      {/* Radial Shockwave Blast Ring */}
      <div className="blast-shockwave" />

      {/* 24 Exploding Neon Confetti & Coin Blast Particles */}
      <div style={{ position: 'fixed', left: '50%', top: '50%', pointerEvents: 'none', zIndex: 1001 }}>
        {BLAST_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="blast-particle"
            style={
              {
                '--tx': `${p.tx}px`,
                '--ty': `${p.ty}px`,
                color: p.color,
                animationDelay: p.delay,
              } as React.CSSProperties
            }
          >
            {p.icon}
          </span>
        ))}
      </div>

      <div
        className="neon-card pulse-glow winner-popup-card"
        style={{
          position: 'relative',
          maxWidth: 440,
          width: '100%',
          padding: '32px 26px',
          textAlign: 'center',
          overflow: 'hidden',
          border: '2px solid var(--neon-gold)',
          background: 'linear-gradient(165deg, rgba(38, 28, 86, 0.96), rgba(11, 16, 40, 0.98))',
          boxShadow: '0 0 60px rgba(255, 202, 87, 0.35), 0 24px 64px rgba(0, 0, 0, 0.78)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Animated Floating Winning Coins */}
        {floatingCoins.map((c, idx) => (
          <div
            key={idx}
            className="coin-float"
            style={{
              left: c.left,
              bottom: 30,
              animationDelay: c.delay,
              color: idx % 2 === 0 ? 'var(--neon-gold)' : 'var(--neon-cyan)',
              fontSize: '1.35rem',
            }}
          >
            {idx % 2 === 0 ? '🪙' : '💎'}
          </div>
        ))}

        <div style={{ marginBottom: 10, filter: 'drop-shadow(0 0 18px rgba(255,202,87,0.75))' }}>
          <Trophy size={58} className="text-gold" />
        </div>

        {data.trophyNumber && (
          <div
            className="badge-pill"
            style={{
              background: 'rgba(255,209,102,0.22)',
              color: 'var(--neon-gold)',
              border: '1px solid var(--neon-gold)',
              marginBottom: 10,
            }}
          >
            🏆 TROPHY #{data.trophyNumber} UNLOCKED!
          </div>
        )}

        {data.gloryMilestone && !data.trophyNumber && (
          <div
            className="badge-pill"
            style={{
              background: 'rgba(255,46,151,0.22)',
              color: '#ff96cd',
              border: '1px solid var(--neon-magenta)',
              marginBottom: 10,
            }}
          >
            <Sparkles size={12} /> 10th STEP GLORY MILESTONE (+2 BONUS GEMS)
          </div>
        )}

        <div className="text-cyan font-display" style={{ fontSize: '0.82rem', letterSpacing: '0.16em' }}>
          💥 VICTORY BLAST 💥
        </div>
        <h2 className="font-display text-gold" style={{ fontSize: '1.75rem', margin: '6px 0 8px' }}>
          {data.winnerName} WINS!
        </h2>
        <p className="text-muted" style={{ fontSize: '0.88rem', marginBottom: 20 }}>
          {data.subtitle}
        </p>

        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 24,
          }}
        >
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 14,
              background: 'rgba(255,209,102,0.16)',
              border: '1.5px solid rgba(255,209,102,0.65)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Coins size={20} className="text-gold" />
            <span className="font-display text-gold" style={{ fontSize: '1.12rem' }}>
              +{data.coinsAwarded} Coins
            </span>
          </div>

          <div
            style={{
              padding: '12px 16px',
              borderRadius: 14,
              background: 'rgba(0,245,255,0.16)',
              border: '1.5px solid rgba(0,245,255,0.65)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Gem size={20} className="text-cyan" />
            <span className="font-display text-cyan" style={{ fontSize: '1.12rem' }}>
              +{data.gemsAwarded} {data.gemsAwarded === 1 ? 'Gem' : 'Gems'}
            </span>
          </div>
        </div>

        <button className="btn-neon btn-gold" style={{ width: '100%' }} onClick={onClose}>
          Continue Playing →
        </button>
      </div>
    </div>
  );
}
