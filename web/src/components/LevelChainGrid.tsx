import React, { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';

function WonFlagBadgeSvg({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <defs>
        <linearGradient id="wonGrad" x1="0" y1="0" x2="48" y2="48">
          <stop offset="0%" stopColor="#42F5A1" />
          <stop offset="100%" stopColor="#15803D" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21" fill="url(#wonGrad)" stroke="#D1FAE5" strokeWidth="2.5" />
      <path d="M16 12V36" stroke="#FFCA57" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M17 13L34 18.5L17 25V13Z" fill="#FFCA57" stroke="#FFFBEB" strokeWidth="1.2" />
      <circle cx="34" cy="34" r="8" fill="#052814" stroke="#42F5A1" strokeWidth="2" />
      <path d="M30.5 34L33 36.5L38 31.5" stroke="#42F5A1" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PlayOrbBadgeSvg({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <defs>
        <linearGradient id="playGrad" x1="0" y1="0" x2="48" y2="48">
          <stop offset="0%" stopColor="#FFD66B" />
          <stop offset="60%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21" fill="url(#playGrad)" stroke="#FFFBEB" strokeWidth="2.5" />
      <ellipse cx="19" cy="14" rx="9" ry="4" fill="rgba(255,255,255,0.35)" transform="rotate(-20 19 14)" />
      <path d="M19 15L34 24L19 33V15Z" fill="#1A1002" stroke="#FFFBEB" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function LockedPadlockBadgeSvg({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <defs>
        <linearGradient id="lockGrad" x1="0" y1="0" x2="48" y2="48">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="20" fill="url(#lockGrad)" stroke="#475569" strokeWidth="2" />
      <path d="M17 22V18C17 14.13 20.13 11 24 11C27.87 11 31 14.13 31 18V22" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
      <rect x="14" y="21" width="20" height="15" rx="4" fill="#64748B" stroke="#CBD5E1" strokeWidth="1.5" />
      <circle cx="24" cy="28" r="2.2" fill="#0F172A" />
    </svg>
  );
}

function TrophyShieldBadgeSvg({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <defs>
        <linearGradient id="shieldGrad" x1="0" y1="0" x2="48" y2="48">
          <stop offset="0%" stopColor="#9D6BFF" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
        <linearGradient id="crownGrad" x1="12" y1="14" x2="36" y2="34">
          <stop offset="0%" stopColor="#FFE082" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path d="M24 4L41 11V24C41 34 33.5 41.5 24 45C14.5 41.5 7 34 7 24V11L24 4Z" fill="url(#shieldGrad)" stroke="#FFCA57" strokeWidth="2.5" />
      <path d="M14 29L12 17L19 22L24 14L29 22L36 17L34 29H14Z" fill="url(#crownGrad)" stroke="#FFFBEB" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="15" y="31" width="18" height="3.5" rx="1.75" fill="#FFCA57" />
    </svg>
  );
}

/**
 * Compact Winding Snake / Road Level Map with smooth touch & mouse-drag horizontal scrolling.
 * Displays completed (✓ 🚩), current open (▶ PLAY), locked (🔒 + toast), and 100th-step Trophy milestone.
 */
export function LevelChainGrid({
  stageMap,
  onPlayCurrent,
  compact = false,
}: {
  stageMap: any;
  onPlayCurrent: (stageNumber?: number) => void;
  compact?: boolean;
}) {
  const [lockedToast, setLockedToast] = useState('');
  const [loadedNodes, setLoadedNodes] = useState<any[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{ active: boolean; startX: number; scrollLeft: number }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
  });

  useEffect(() => {
    if (stageMap?.chain) {
      setLoadedNodes(stageMap.chain);
    }
  }, [stageMap?.currentStage, stageMap?.chain?.length]);

  if (!stageMap) return null;

  const maxLoadedStage: number = stageMap.maxLoadedStage ?? 1000;
  const lastStep = loadedNodes.length > 0 ? loadedNodes[loadedNodes.length - 1].step : 0;
  const canLoadMoreInChapter = lastStep < maxLoadedStage;

  const loadMoreLevels = async () => {
    if (loadingMore || !canLoadMoreInChapter) return;
    setLoadingMore(true);
    try {
      const nextMap = await apiRequest(`/stages/map?offset=${lastStep + 1}&limit=50`);
      if (Array.isArray(nextMap?.chain) && nextMap.chain.length > 0) {
        setLoadedNodes((prev) => {
          const existing = new Set(prev.map((p) => p.step));
          const fresh = nextMap.chain.filter((c: any) => !existing.has(c.step));
          return [...prev, ...fresh];
        });
      }
    } catch {
      // ignore
    } finally {
      setLoadingMore(false);
    }
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || loadingMore || !canLoadMoreInChapter) return;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 220) {
      loadMoreLevels();
    }
  };

  const triggerLockedToast = (msg: string) => {
    soundEngine.wrong();
    setLockedToast(msg);
    setTimeout(() => setLockedToast(''), 2800);
  };

  // Every consecutive level 1, 2, 3, ..., 1000 (with Trophy Shields inline at 100, 200, ..., 1000)
  // Plus end-of-chapter gate node ("Play above 900 to unlock 1001..2000")
  const roadItems = [
    ...loadedNodes.map((n: any) => ({ ...n, isChapterGate: false })),
    {
      step: maxLoadedStage + 1,
      status: 'chapter_gate',
      livePlayers: 0,
      isChapterGate: true,
    },
  ];

  const stepSpacing = compact ? 74 : 96;
  const roadHeight = compact ? 124 : 156;
  const topY = compact ? 32 : 40;
  const bottomY = compact ? 84 : 108;
  const totalWidth = Math.max(320, roadItems.length * stepSpacing + 40);

  // Calculate snake/wave coordinates for each stepping stone
  const points = roadItems.map((_, idx) => {
    const x = 36 + idx * stepSpacing;
    const wave = idx % 2 === 0 ? topY : bottomY;
    return { x, y: wave };
  });

  // Smooth cubic bezier SVG path connecting all stepping stones like a winding game road
  const svgPath = points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[idx - 1];
    const midX = (prev.x + pt.x) / 2;
    return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const onMouseDown = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    dragState.current = {
      active: true,
      startX: e.pageX - scrollRef.current.offsetLeft,
      scrollLeft: scrollRef.current.scrollLeft,
    };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragState.current.active || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - dragState.current.startX) * 1.3;
    scrollRef.current.scrollLeft = dragState.current.scrollLeft - walk;
  };

  const stopDrag = () => {
    dragState.current.active = false;
  };

  return (
    <div>
      {lockedToast && (
        <div
          style={{
            marginBottom: 8,
            padding: compact ? '6px 10px' : '8px 12px',
            borderRadius: 10,
            background: 'rgba(255, 82, 104, 0.2)',
            border: '1.5px solid var(--neon-red)',
            color: '#ffb0bc',
            fontWeight: 700,
            fontSize: compact ? '0.7rem' : '0.8rem',
            textAlign: 'center',
          }}
        >
          {lockedToast}
        </div>
      )}

      {/* Finger / Mouse-Drag Winding Snake Road Container */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={stopDrag}
        style={{
          overflowX: 'auto',
          overflowY: 'hidden',
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-x',
          cursor: 'grab',
          borderRadius: 16,
          background:
            'radial-gradient(circle at 20% 50%, rgba(119,59,255,0.16), transparent 55%), radial-gradient(circle at 80% 50%, rgba(54,229,255,0.14), transparent 55%), rgba(9,11,26,0.72)',
          border: '1px solid rgba(54,229,255,0.2)',
          userSelect: 'none',
        }}
      >
        <div style={{ position: 'relative', width: totalWidth, height: roadHeight }}>
          {/* Winding Glowing Road SVG */}
          <svg
            width={totalWidth}
            height={roadHeight}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          >
            {/* Outer dark road bed */}
            <path
              d={svgPath}
              fill="none"
              stroke="rgba(30, 41, 82, 0.95)"
              strokeWidth={compact ? 14 : 18}
              strokeLinecap="round"
            />
            {/* Glowing cyan center road line */}
            <path
              d={svgPath}
              fill="none"
              stroke="rgba(54, 229, 255, 0.55)"
              strokeWidth={compact ? 3 : 4}
              strokeDasharray="8 8"
              strokeLinecap="round"
            />
          </svg>

          {/* Compact Stepping Stone Level Nodes along the Road (Every Consecutive Level 1..1000) */}
          {roadItems.map((node: any, idx: number) => {
            const pt = points[idx];
            const isCompleted = node.status === 'completed';
            const isCurrent = node.status === 'current';
            const isTrophyStep = !node.isChapterGate && node.step % 100 === 0;
            const isChapterGate = !!node.isChapterGate;
            const isLocked = node.status === 'locked';

            return (
              <button
                key={`${node.step}-${idx}`}
                type="button"
                onClick={() => {
                  if (isCurrent || isCompleted) {
                    setLockedToast('');
                    soundEngine.click();
                    onPlayCurrent(node.step);
                  } else if (isChapterGate) {
                    if (canLoadMoreInChapter) {
                      loadMoreLevels();
                    } else {
                      triggerLockedToast(
                        `🔒 Play above Level ${maxLoadedStage - 100} to unlock & load Levels ${maxLoadedStage + 1} – ${Math.min(10000, maxLoadedStage + 1000)}!`,
                      );
                    }
                  } else if (isLocked) {
                    triggerLockedToast(
                      `🔒 Level ${node.step} is locked! Finish your current open Level ${stageMap.currentStage} first.`,
                    );
                  }
                }}
                title={isCompleted ? `Replay Level ${node.step}` : isCurrent ? `Play Level ${node.step}` : `Level ${node.step}`}
                style={{
                  position: 'absolute',
                  left: pt.x,
                  top: pt.y,
                  transform: 'translate(-50%, -50%)',
                  background: 'transparent',
                  border: 'none',
                  cursor: isCurrent || isCompleted || (isChapterGate && canLoadMoreInChapter) ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  padding: 0,
                }}
              >
                <div
                  style={{
                    borderRadius: '50%',
                    padding: 2,
                    boxShadow: isCurrent
                      ? '0 0 18px rgba(255,202,87,0.75), 0 0 28px rgba(54,229,255,0.55)'
                      : isCompleted
                      ? '0 0 12px rgba(41,230,140,0.45)'
                      : isTrophyStep
                      ? '0 0 14px rgba(255,202,87,0.5)'
                      : 'none',
                  }}
                >
                  {isChapterGate ? (
                    <TrophyShieldBadgeSvg size={compact ? 30 : 38} />
                  ) : isTrophyStep && !isCompleted && !isCurrent ? (
                    <TrophyShieldBadgeSvg size={compact ? 30 : 38} />
                  ) : isCompleted ? (
                    <WonFlagBadgeSvg size={compact ? 28 : 34} />
                  ) : isCurrent ? (
                    <PlayOrbBadgeSvg size={compact ? 32 : 40} />
                  ) : (
                    <LockedPadlockBadgeSvg size={compact ? 25 : 30} />
                  )}
                </div>

                <span
                  className="font-display"
                  style={{
                    fontSize: compact ? '0.58rem' : '0.66rem',
                    fontWeight: 800,
                    padding: '1px 5px',
                    borderRadius: 999,
                    background: 'rgba(9,11,26,0.92)',
                    color: isCurrent
                      ? '#FFCA57'
                      : isCompleted
                      ? '#29E68C'
                      : isTrophyStep || isChapterGate
                      ? '#FFCA57'
                      : '#98A7CD',
                    border: isCurrent ? '1px solid #36E5FF' : '1px solid rgba(255,255,255,0.12)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isChapterGate
                    ? canLoadMoreInChapter
                      ? loadingMore
                        ? 'Loading...'
                        : `+50 More (${lastStep}/${maxLoadedStage})`
                      : `🔒 >L${maxLoadedStage - 100} → L${maxLoadedStage + 1}–${maxLoadedStage + 1000}`
                    : isTrophyStep
                    ? `🏆 L${node.step}`
                    : `L${node.step}`}
                  {!isChapterGate && node.livePlayers > 0 ? ` • ${node.livePlayers}` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-muted" style={{ fontSize: '0.64rem', textAlign: 'right', marginTop: 4 }}>
        L1–L{lastStep} / {maxLoadedStage.toLocaleString()}
      </div>
    </div>
  );
}
