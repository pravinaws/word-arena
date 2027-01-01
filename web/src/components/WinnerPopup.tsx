import React, { useEffect } from 'react';
import { Coins, Gem, ShieldAlert, Sparkles, Trophy } from 'lucide-react';
import { soundEngine } from '../lib/sound';

export interface SolvedCrosswordWord {
  id: string;
  word: string;
  pictureIcon: string;
  direction: 'H' | 'V';
}

export interface WinnerPopupData {
  winnerName: string;
  subtitle: string;
  coinsAwarded: number;
  gemsAwarded: number;
  xpAwarded?: number;
  gloryMilestone?: boolean;
  trophyNumber?: number | null;
  isLoser?: boolean;
  completedWords?: SolvedCrosswordWord[];
  actionLabel?: string;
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
    if (!data) return;
    if (data.isLoser) {
      soundEngine.loss();
    } else {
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
        background: 'rgba(2, 4, 12, 0.92)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      {/* Radial Shockwave Blast Ring (for winner celebration) */}
      {!data.isLoser && <div className="blast-shockwave" />}

      {/* 24 Exploding Neon Confetti & Coin Blast Particles */}
      {!data.isLoser && (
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
      )}

      <div
        className="neon-card pulse-glow winner-popup-card"
        style={{
          position: 'relative',
          maxWidth: 450,
          width: '100%',
          padding: '28px 24px',
          textAlign: 'center',
          overflow: 'hidden',
          border: data.isLoser ? '2px solid rgba(54, 229, 255, 0.65)' : '2px solid var(--neon-gold)',
          background: 'linear-gradient(165deg, #070A16, #0C1022 65%, #05070F)',
          boxShadow: data.isLoser
            ? '0 0 46px rgba(54, 229, 255, 0.25), 0 24px 64px rgba(0, 0, 0, 0.92)'
            : '0 0 60px rgba(255, 202, 87, 0.35), 0 24px 64px rgba(0, 0, 0, 0.92)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Animated Floating Winning Coins */}
        {!data.isLoser &&
          floatingCoins.map((c, idx) => (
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

        <div
          style={{
            marginBottom: 10,
            filter: data.isLoser
              ? 'drop-shadow(0 0 16px rgba(255,82,104,0.65))'
              : 'drop-shadow(0 0 18px rgba(255,202,87,0.75))',
          }}
        >
          {data.isLoser ? (
            <ShieldAlert size={54} className="text-red" />
          ) : (
            <Trophy size={54} className="text-gold" />
          )}
        </div>

        {data.trophyNumber && (
          <div
            className="badge-pill"
            style={{
              background: 'rgba(255,209,102,0.22)',
              color: 'var(--neon-gold)',
              border: '1px solid var(--neon-gold)',
              marginBottom: 8,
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
              marginBottom: 8,
            }}
          >
            <Sparkles size={12} /> 10th STEP GLORY MILESTONE (+2 BONUS GEMS)
          </div>
        )}

        <div
          className="font-display"
          style={{
            fontSize: '0.78rem',
            letterSpacing: '0.16em',
            color: data.isLoser ? 'var(--neon-red)' : 'var(--neon-cyan)',
          }}
        >
          {data.isLoser ? 'GAME OVER • MATCH FINISHED' : '💥 VICTORY BLAST 💥'}
        </div>
        <h2
          className={`font-display ${data.isLoser ? 'text-cyan' : 'text-gold'}`}
          style={{ fontSize: '1.6rem', margin: '6px 0 6px' }}
        >
          {data.isLoser ? `WINNER: ${data.winnerName}` : `${data.winnerName} WINS!`}
        </h2>
        <p className="text-muted" style={{ fontSize: '0.84rem', marginBottom: data.isLoser ? 8 : 16 }}>
          {data.subtitle}
        </p>
        {data.isLoser && (
          <p style={{ fontSize: '0.76rem', color: '#98B4E8', marginBottom: 14 }}>
            Nice try! Review the solved words below and jump into the next lobby.
          </p>
        )}

        {/* Winning Coins & Gems */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 14,
              background: 'rgba(255,209,102,0.14)',
              border: '1.5px solid rgba(255,209,102,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <Coins size={18} className="text-gold" />
            <span className="font-display text-gold" style={{ fontSize: '1.02rem' }}>
              +{data.coinsAwarded} Coins
            </span>
          </div>

          {data.gemsAwarded > 0 && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 14,
                background: 'rgba(0,245,255,0.14)',
                border: '1.5px solid rgba(0,245,255,0.6)',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Gem size={18} className="text-cyan" />
              <span className="font-display text-cyan" style={{ fontSize: '1.02rem' }}>
                +{data.gemsAwarded} {data.gemsAwarded === 1 ? 'Gem' : 'Gems'}
              </span>
            </div>
          )}
        </div>

        {/* Correctly Solved Crossword Words Shown to All Players */}
        {data.completedWords && data.completedWords.length > 0 && (
          <div
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(41,230,140,0.35)',
              borderRadius: 14,
              padding: '10px 12px',
              marginBottom: 18,
            }}
          >
            <div className="font-display text-green" style={{ fontSize: '0.68rem', marginBottom: 8, letterSpacing: '0.08em' }}>
              ✓ SOLVED CROSSWORD WORDS
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
              {data.completedWords.map((cw) => (
                <span
                  key={cw.id}
                  className="badge-pill"
                  style={{
                    background: 'rgba(41,230,140,0.16)',
                    color: '#29E68C',
                    border: '1px solid rgba(41,230,140,0.4)',
                    fontSize: '0.76rem',
                    padding: '4px 10px',
                  }}
                >
                  {cw.pictureIcon} {cw.word} ({cw.direction === 'H' ? '→' : '↓'})
                </span>
              ))}
            </div>
          </div>
        )}

        <button className="btn-neon btn-gold" style={{ width: '100%' }} onClick={onClose}>
          {data.actionLabel || 'Continue Playing →'}
        </button>
      </div>
    </div>
  );
}
