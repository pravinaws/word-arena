import React, { useEffect, useState } from 'react';
import { Coins, Gem, ShieldAlert, Sparkles, Trophy, Zap } from 'lucide-react';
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

const BLAST_PARTICLES = Array.from({ length: 32 }).map((_, i) => {
  const angle = (i / 32) * Math.PI * 2;
  const dist = 125 + (i % 4) * 44;
  const colors = ['#FFCA57', '#36E5FF', '#FF2E97', '#29E68C', '#9D6BFF', '#FFFBEB'];
  const icons = ['✨', '🪙', '💎', '🎉', '⭐', '🔥', '👑', '⚡'];
  return {
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist),
    color: colors[i % colors.length],
    icon: icons[i % icons.length],
    delay: `${(i % 8) * 0.045}s`,
  };
});

export function WinnerPopup({
  data,
  onClose,
}: {
  data: WinnerPopupData | null;
  onClose: () => void;
}) {
  const [displayCoins, setDisplayCoins] = useState(0);
  const [stage, setStage] = useState(0); // 0=blast, 1=trophy+title, 2=rewards+words, 3=cta

  useEffect(() => {
    if (!data) {
      setDisplayCoins(0);
      setStage(0);
      return;
    }

    setStage(0);
    setDisplayCoins(0);

    const timers: number[] = [];

    if (data.isLoser) {
      soundEngine.loss();
      timers.push(window.setTimeout(() => setStage(1), 140));
      timers.push(window.setTimeout(() => setStage(2), 340));
      timers.push(window.setTimeout(() => setStage(3), 520));
      setDisplayCoins(data.coinsAwarded);
    } else {
      // Staged AAA Victory Blast Sequence with rhythmic delays
      soundEngine.blast();
      timers.push(
        window.setTimeout(() => {
          setStage(1);
          soundEngine.victory();
        }, 180),
      );
      timers.push(
        window.setTimeout(() => {
          setStage(2);
          // Smooth animated rolling coin counter
          const target = Math.max(0, data.coinsAwarded);
          if (target > 0) {
            const steps = 16;
            let tick = 0;
            const iv = window.setInterval(() => {
              tick++;
              const nextVal = Math.round((target * tick) / steps);
              setDisplayCoins(nextVal);
              if (tick % 2 === 0) soundEngine.coinTick(tick);
              if (tick >= steps) {
                clearInterval(iv);
                setDisplayCoins(target);
                soundEngine.coinEarn();
              }
            }, 42);
            timers.push(iv as unknown as number);
          } else {
            soundEngine.coinEarn();
          }
        }, 380),
      );
      timers.push(window.setTimeout(() => setStage(3), 720));
    }

    return () => {
      timers.forEach((t) => {
        clearTimeout(t);
        clearInterval(t);
      });
    };
  }, [data]);

  if (!data) return null;

  const floatingCoins = [
    { left: '10%', delay: '0s' },
    { left: '24%', delay: '0.28s' },
    { left: '40%', delay: '0.12s' },
    { left: '56%', delay: '0.38s' },
    { left: '72%', delay: '0.2s' },
    { left: '86%', delay: '0.46s' },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(2, 4, 12, 0.93)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={stage >= 2 ? onClose : undefined}
    >
      {/* Controlled Neon Flash & Double Radial Shockwave Blast Ring */}
      {!data.isLoser && (
        <>
          <div className="blast-flash-overlay" />
          <div className="blast-shockwave" />
          <div className="blast-shockwave" style={{ animationDelay: '0.18s', borderColor: '#36E5FF' }} />
        </>
      )}

      {/* 32 Exploding Neon Confetti & Coin Blast Particles */}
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
          maxWidth: 460,
          width: '100%',
          padding: '28px 24px',
          textAlign: 'center',
          overflow: 'hidden',
          border: data.isLoser ? '2px solid rgba(54, 229, 255, 0.65)' : '2px solid var(--neon-gold)',
          background: 'linear-gradient(165deg, #090D1F, #0E1530 62%, #050814)',
          boxShadow: data.isLoser
            ? '0 0 48px rgba(54, 229, 255, 0.25), 0 24px 64px rgba(0, 0, 0, 0.92)'
            : '0 0 70px rgba(255, 202, 87, 0.38), 0 24px 64px rgba(0, 0, 0, 0.92)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Animated Floating Winning Coins & Gems */}
        {!data.isLoser &&
          floatingCoins.map((c, idx) => (
            <div
              key={idx}
              className="coin-float"
              style={{
                left: c.left,
                bottom: 28,
                animationDelay: c.delay,
                color: idx % 2 === 0 ? 'var(--neon-gold)' : 'var(--neon-cyan)',
                fontSize: '1.35rem',
              }}
            >
              {idx % 2 === 0 ? '🪙' : '💎'}
            </div>
          ))}

        {/* Stage 1: Elastic Trophy / Shield Icon */}
        <div
          className={!data.isLoser ? 'trophy-bounce' : undefined}
          style={{
            marginBottom: 10,
            opacity: stage >= 1 ? 1 : 0,
            transition: 'opacity 0.25s ease',
            filter: data.isLoser
              ? 'drop-shadow(0 0 16px rgba(255,82,104,0.65))'
              : 'drop-shadow(0 0 22px rgba(255,202,87,0.85))',
          }}
        >
          {data.isLoser ? (
            <ShieldAlert size={56} className="text-red" />
          ) : (
            <Trophy size={58} className="text-gold" />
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
            fontSize: '0.82rem',
            letterSpacing: '0.18em',
            color: data.isLoser ? 'var(--neon-red)' : 'var(--neon-cyan)',
          }}
        >
          {data.isLoser ? 'GAME OVER • MATCH FINISHED' : '💥 VICTORY BLAST 💥'}
        </div>
        <h2
          className={`font-display ${data.isLoser ? 'text-cyan' : 'text-gold'}`}
          style={{ fontSize: '1.75rem', margin: '6px 0 6px', textShadow: data.isLoser ? '0 0 14px rgba(54,229,255,0.4)' : '0 0 18px rgba(255,202,87,0.5)' }}
        >
          {data.isLoser ? `WINNER: ${data.winnerName}` : `${data.winnerName} WINS!`}
        </h2>
        <p className="text-muted" style={{ fontSize: '0.88rem', marginBottom: data.isLoser ? 8 : 16 }}>
          {data.subtitle}
        </p>
        {data.isLoser && (
          <p style={{ fontSize: '0.78rem', color: '#98B4E8', marginBottom: 14 }}>
            Great effort! Review the winning words below and challenge the next lobby.
          </p>
        )}

        {/* Stage 2: Animated Rolling Coins, Gems & XP Pills */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 16,
            opacity: stage >= 2 ? 1 : 0,
            transform: stage >= 2 ? 'translateY(0)' : 'translateY(10px)',
            transition: 'all 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.1)',
          }}
        >
          <div
            style={{
              padding: '10px 15px',
              borderRadius: 14,
              background: 'rgba(255,209,102,0.16)',
              border: '1.5px solid rgba(255,209,102,0.68)',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              boxShadow: '0 0 20px rgba(255,202,87,0.22)',
            }}
          >
            <Coins size={18} className="text-gold" />
            <span className="font-display text-gold" style={{ fontSize: '1.08rem' }}>
              +{displayCoins.toLocaleString()} Coins
            </span>
          </div>

          {data.gemsAwarded > 0 && (
            <div
              style={{
                padding: '10px 15px',
                borderRadius: 14,
                background: 'rgba(54,229,255,0.14)',
                border: '1.5px solid rgba(54,229,255,0.62)',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Gem size={18} className="text-cyan" />
              <span className="font-display text-cyan" style={{ fontSize: '1.04rem' }}>
                +{data.gemsAwarded} {data.gemsAwarded === 1 ? 'Gem' : 'Gems'}
              </span>
            </div>
          )}

          {data.xpAwarded && data.xpAwarded > 0 && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 14,
                background: 'rgba(119,59,255,0.18)',
                border: '1.5px solid rgba(157,107,255,0.55)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Zap size={16} className="text-purple" />
              <span className="font-display" style={{ fontSize: '0.96rem', color: '#D8B4FE' }}>
                +{data.xpAwarded} XP
              </span>
            </div>
          )}
        </div>

        {/* Staggered Cascade of Solved Crossword Words */}
        {data.completedWords && data.completedWords.length > 0 && stage >= 2 && (
          <div
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(41,230,140,0.35)',
              borderRadius: 14,
              padding: '10px 12px',
              marginBottom: 18,
            }}
          >
            <div className="font-display text-green" style={{ fontSize: '0.7rem', marginBottom: 8, letterSpacing: '0.1em' }}>
              ✓ SOLVED CROSSWORD WORDS
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 7, flexWrap: 'wrap' }}>
              {data.completedWords.map((cw, idx) => (
                <span
                  key={cw.id}
                  className="badge-pill word-chip-pop"
                  style={{
                    background: 'rgba(41,230,140,0.16)',
                    color: '#29E68C',
                    border: '1px solid rgba(41,230,140,0.45)',
                    fontSize: '0.78rem',
                    padding: '4px 10px',
                    animationDelay: `${idx * 75}ms`,
                  }}
                >
                  {cw.pictureIcon} {cw.word} ({cw.direction === 'H' ? '→' : '↓'})
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Stage 3: Shimmering Continue CTA */}
        <button
          className="btn-neon btn-gold shimmer-btn"
          style={{
            width: '100%',
            opacity: stage >= 3 ? 1 : 0.4,
            transform: stage >= 3 ? 'translateY(0)' : 'translateY(6px)',
            transition: 'all 0.28s ease',
          }}
          onClick={onClose}
        >
          {data.actionLabel || 'Continue Playing →'}
        </button>
      </div>
    </div>
  );
}
