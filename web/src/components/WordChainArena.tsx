import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Radio, Users, XCircle } from 'lucide-react';
import { getArenaSocket } from '../lib/socket';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';

export const WORD_CHAIN_TOPICS = [
  { id: 'cities', label: 'City / Village Name', icon: '🏙️', starter: 'MUMBAI' },
  { id: 'songs', label: 'Songs', icon: '🎵', starter: 'KESARIYA' },
  { id: 'fruits', label: 'Fruits', icon: '🍎', starter: 'MANGO' },
  { id: 'home_names', label: 'Home Names', icon: '🏠', starter: 'KITCHEN' },
  { id: 'plants', label: 'Plant Names', icon: '🌿', starter: 'LOTUS' },
  { id: 'animals', label: 'Animals', icon: '🦁', starter: 'TIGER' },
  { id: 'movies', label: 'Movies', icon: '🎬', starter: 'DANGAL' },
  { id: 'countries', label: 'Countries', icon: '🌍', starter: 'INDIA' },
] as const;

interface WordChainArenaProps {
  onBack: () => void;
  fullScreenFixed?: boolean;
}

export function WordChainArena({ onBack, fullScreenFixed = true }: WordChainArenaProps) {
  const { user, refreshUser } = useAuth();
  const [mode, setMode] = useState<'1v1' | 'solo'>('1v1');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('cities');

  // Solo state
  const currentTopic = WORD_CHAIN_TOPICS.find((t) => t.id === selectedTopicId) || WORD_CHAIN_TOPICS[0];
  const [soloWords, setSoloWords] = useState<string[]>([currentTopic.starter]);
  const [soloInput, setSoloInput] = useState('');
  const [soloMsg, setSoloMsg] = useState('');

  // 1v1 Multiplayer state
  const [mpRoom, setMpRoom] = useState<any>(null);
  const [mpInput, setMpInput] = useState('');
  const [mpSecondsLeft, setMpSecondsLeft] = useState<number | null>(null);
  const [mpError, setMpError] = useState('');
  const [joining, setJoining] = useState(false);

  // Reset solo starter word when topic changes
  useEffect(() => {
    setSoloWords([currentTopic.starter]);
    setSoloInput('');
    setSoloMsg('');
  }, [currentTopic.id]);

  // Listen to real-time 1v1 Word Chain events
  useEffect(() => {
    if (!user) return;
    const socket = getArenaSocket();
    const onState = (snap: any) => {
      setMpRoom(snap);
      setMpSecondsLeft(typeof snap.secondsLeft === 'number' ? snap.secondsLeft : null);
      if (snap.status === 'finished') {
        if (snap.winnerUserId === user.id) {
          soundEngine.blast();
          soundEngine.victory();
        } else {
          soundEngine.loss();
        }
        refreshUser();
      }
    };
    socket.on('wc:state', onState);
    return () => {
      socket.off('wc:state', onState);
    };
  }, [user?.id]);

  // 2-second sync heartbeat while in an active 1v1 room (prevents desync on reconnect)
  useEffect(() => {
    if (!user || !mpRoom?.roomCode || mpRoom.status === 'finished') return;
    const code = mpRoom.roomCode;
    const socket = getArenaSocket();
    const sync = () => {
      socket.emit('wc:sync', { roomCode: code }, (res: any) => {
        if (res?.ok && res.room) {
          setMpRoom(res.room);
          if (typeof res.room.secondsLeft === 'number') setMpSecondsLeft(res.room.secondsLeft);
        }
      });
    };
    socket.on('connect', sync);
    const iv = window.setInterval(sync, 2000);
    return () => {
      socket.off('connect', sync);
      clearInterval(iv);
    };
  }, [user?.id, mpRoom?.roomCode, mpRoom?.status]);

  // Local 1-second countdown bar during 15s typing phase
  useEffect(() => {
    if (mpRoom?.status !== 'typing' || mpSecondsLeft === null || mpSecondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setMpSecondsLeft((s) => {
        if (s === null) return null;
        if (s <= 5 && s > 1) soundEngine.countdown();
        return Math.max(0, s - 1);
      });
    }, 1000);
    return () => clearInterval(t);
  }, [mpRoom?.status, mpSecondsLeft !== null]);

  const join1v1 = (topicId = selectedTopicId) => {
    if (joining) return;
    setJoining(true);
    setMpError('');
    const socket = getArenaSocket();
    socket.emit('wc:join', { topicId }, (res: any) => {
      setJoining(false);
      if (!res?.ok) {
        soundEngine.wrong();
        setMpError(res?.error || 'Could not join 1v1 Word Chain');
        return;
      }
      soundEngine.notify();
      setMpRoom(res.room);
      setMpSecondsLeft(res.room.secondsLeft ?? null);
    });
  };

  const leave1v1 = () => {
    if (mpRoom?.roomCode) {
      getArenaSocket().emit('wc:leave', { roomCode: mpRoom.roomCode });
    }
    setMpRoom(null);
    setMpSecondsLeft(null);
    setMpInput('');
    setMpError('');
  };

  const submit1v1Word = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mpRoom?.roomCode || !mpInput.trim()) return;
    setMpError('');
    getArenaSocket().emit(
      'wc:submit',
      { roomCode: mpRoom.roomCode, word: mpInput.trim() },
      (res: any) => {
        if (!res?.ok) {
          soundEngine.wrong();
          setMpError(res?.error || 'Invalid word');
          return;
        }
        soundEngine.correct();
        setMpInput('');
        setMpRoom(res.room);
      },
    );
  };

  const confirm1v1Word = (approve: boolean) => {
    if (!mpRoom?.roomCode) return;
    getArenaSocket().emit(
      'wc:confirm',
      { roomCode: mpRoom.roomCode, approve },
      (res: any) => {
        if (res?.ok && res.room) {
          if (approve) soundEngine.correct();
          else soundEngine.wrong();
          setMpRoom(res.room);
          setMpSecondsLeft(res.room.secondsLeft ?? null);
        }
      },
    );
  };

  const isMyTurn = Boolean(mpRoom && user && mpRoom.turnUserId === user.id);
  const alreadyConfirmed = Boolean(
    mpRoom?.pending && user && mpRoom.pending.confirmedBy?.includes(user.id),
  );

  const soloLastWord = soloWords[soloWords.length - 1];
  const soloReqLetter = soloLastWord.slice(-1);

  return (
    <div
      style={{
        position: fullScreenFixed ? 'fixed' : 'absolute',
        inset: 0,
        zIndex: 75,
        background: 'radial-gradient(circle at 50% 15%, rgba(54,229,255,0.2), rgba(37,99,235,0.18) 48%, #090B1A 88%)',
        padding: fullScreenFixed
          ? 'calc(16px + env(safe-area-inset-top, 0px)) 16px calc(18px + env(safe-area-inset-bottom, 0px))'
          : '16px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 12,
        overflowY: 'auto',
      }}
    >
      {/* Clean 2-Column Left / Right Top Bar */}
      <div
        style={{
          maxWidth: 760,
          width: '100%',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          alignItems: 'center',
          gap: 10,
          paddingBottom: 8,
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '6px 9px', fontSize: '0.74rem', flexShrink: 0 }}
            onClick={() => {
              leave1v1();
              onBack();
            }}
          >
            <ArrowLeft size={14} />
          </button>
          <div style={{ minWidth: 0, lineHeight: 1.2 }}>
            <div className="font-display text-cyan" style={{ fontSize: '0.88rem' }}>
              🔗 WORD CHAIN ARENA
            </div>
            <div className="text-muted" style={{ fontSize: '0.66rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              @{user?.username || 'player'} • {currentTopic.icon} {currentTopic.label}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
          <span className="font-display text-gold" style={{ fontSize: '0.76rem' }}>
            🪙 {(user?.coinBalance ?? 0).toLocaleString()}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className={mode === '1v1' ? 'btn-neon' : 'btn-ghost'}
              style={{ padding: '3px 8px', fontSize: '0.64rem' }}
              onClick={() => setMode('1v1')}
            >
              1v1 Online
            </button>
            <button
              type="button"
              className={mode === 'solo' ? 'btn-neon btn-gold' : 'btn-ghost'}
              style={{ padding: '3px 8px', fontSize: '0.64rem' }}
              onClick={() => {
                leave1v1();
                setMode('solo');
              }}
            >
              Solo
            </button>
          </div>
        </div>
      </div>

      {/* Center Content */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          maxWidth: 680,
          width: '100%',
          margin: '0 auto',
          gap: 14,
        }}
      >
        {/* 1v1 MULTIPLAYER MODE */}
        {mode === '1v1' && !mpRoom && (
          <div className="neon-card" style={{ width: '100%', padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ textAlign: 'center' }}>
              <div className="font-display text-gold" style={{ fontSize: '1rem' }}>
                SELECT TOPIC &amp; PLAY 1v1 (MAX 2 PLAYERS)
              </div>
              <div className="text-muted" style={{ fontSize: '0.76rem', marginTop: 3 }}>
                15s per turn to type a word • Both players click <strong>GO</strong> to confirm • Winner gets +50 Coins!
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))', gap: 8 }}>
              {WORD_CHAIN_TOPICS.map((t) => {
                const active = selectedTopicId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.click();
                      setSelectedTopicId(t.id);
                    }}
                    style={{
                      padding: '10px 8px',
                      borderRadius: 12,
                      border: active ? '1.5px solid var(--neon-cyan)' : '1px solid rgba(255,255,255,0.1)',
                      background: active ? 'rgba(54,229,255,0.18)' : 'rgba(9,11,26,0.65)',
                      color: '#F2F6FF',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: '0.74rem',
                      fontWeight: 700,
                    }}
                  >
                    <span style={{ fontSize: '1.3rem' }}>{t.icon}</span>
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {mpError && <div style={{ color: '#ff8ea0', textAlign: 'center', fontSize: '0.78rem' }}>{mpError}</div>}

            <button
              type="button"
              className="btn-neon btn-gold shimmer-btn"
              disabled={joining}
              onClick={() => join1v1(selectedTopicId)}
              style={{ width: '100%', padding: '12px', fontSize: '0.9rem' }}
            >
              <Users size={16} /> {joining ? 'Matching...' : `Join 1v1 ${currentTopic.label} Match →`}
            </button>
          </div>
        )}

        {/* 1v1 WAITING FOR 2ND PLAYER */}
        {mode === '1v1' && mpRoom && mpRoom.status === 'waiting' && (
          <div className="neon-card pulse-glow" style={{ width: '100%', padding: 26, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <Radio size={38} className="text-cyan" />
            <div className="font-display text-cyan" style={{ fontSize: '1.1rem' }}>
              WAITING FOR ANOTHER PLAYER TO JOIN...
            </div>
            <div className="badge-pill" style={{ background: 'rgba(255,202,87,0.18)', color: 'var(--neon-gold)' }}>
              {mpRoom.topic.icon} {mpRoom.topic.label} • ROOM {mpRoom.roomCode} • {mpRoom.players.length}/2 PLAYERS
            </div>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>
              Once Player 2 joins, the 15-second Word Chain battle starts immediately!
            </div>
            <button type="button" className="btn-ghost" onClick={leave1v1}>
              Cancel &amp; Change Topic
            </button>
          </div>
        )}

        {/* 1v1 LIVE GAMEPLAY (TYPING / ALL-PLAYER GO CONFIRM / FINISHED) */}
        {mode === '1v1' && mpRoom && mpRoom.status !== 'waiting' && (
          <div className="neon-card pulse-glow" style={{ width: '100%', padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Players Score Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {(mpRoom.players || []).map((p: any) => {
                const activeTurn = mpRoom.turnUserId === p.userId && mpRoom.status === 'typing';
                return (
                  <div
                    key={p.userId}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: activeTurn ? 'rgba(54,229,255,0.18)' : 'rgba(9,11,26,0.65)',
                      border: activeTurn ? '1.5px solid var(--neon-cyan)' : '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.78rem' }}>
                      {p.displayName} {p.userId === user?.id ? '(You)' : ''}
                    </div>
                    <div className="text-gold font-display" style={{ fontSize: '0.74rem' }}>
                      {p.score} PTS {activeTurn ? '• ✍️ TURN' : ''}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Topic & Chain History */}
            <div className="badge-pill" style={{ alignSelf: 'center', background: 'rgba(119,59,255,0.2)', color: '#D8B4FE' }}>
              {mpRoom.topic.icon} TOPIC: {mpRoom.topic.label}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              {(mpRoom.chainWords || []).slice(-8).map((c: any, idx: number) => (
                <span key={idx} className="badge-pill" style={{ background: 'rgba(54,229,255,0.15)', color: '#fff', fontSize: '0.8rem', padding: '5px 11px' }}>
                  {c.word.slice(0, -1)}<strong className="text-gold">{c.word.slice(-1)}</strong>
                </span>
              ))}
            </div>

            {/* PHASE 1: 15-SECOND TYPING */}
            {mpRoom.status === 'typing' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
                  <div>
                    <div className="text-muted" style={{ fontSize: '0.68rem' }}>STARTS WITH</div>
                    <div
                      className="font-display text-gold"
                      style={{
                        width: 58,
                        height: 58,
                        borderRadius: 15,
                        background: 'rgba(255,202,87,0.15)',
                        border: '2px solid var(--neon-gold)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.85rem',
                      }}
                    >
                      {mpRoom.requiredLetter}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted" style={{ fontSize: '0.68rem' }}>TURN TIMER</div>
                    <div
                      className="font-display"
                      style={{
                        fontSize: '1.65rem',
                        color: (mpSecondsLeft ?? 15) <= 5 ? '#FF5268' : '#36E5FF',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <Clock size={20} /> {mpSecondsLeft ?? 15}s
                    </div>
                  </div>
                </div>

                {isMyTurn ? (
                  <form onSubmit={submit1v1Word} style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="neon-input"
                      style={{ textAlign: 'center', fontWeight: 800, fontSize: '0.96rem', letterSpacing: '0.06em' }}
                      placeholder={`Type ${mpRoom.topic.label} starting with ${mpRoom.requiredLetter}...`}
                      value={mpInput}
                      onChange={(e) => setMpInput(e.target.value.toUpperCase())}
                      autoFocus
                    />
                    <button type="submit" className="btn-neon btn-gold" style={{ padding: '0 18px' }}>
                      Send →
                    </button>
                  </form>
                ) : (
                  <div className="text-cyan" style={{ padding: 12, borderRadius: 12, background: 'rgba(54,229,255,0.1)', fontWeight: 700, fontSize: '0.84rem' }}>
                    ⏳ Waiting for <strong>{mpRoom.turnPlayerName}</strong> to enter a word starting with &ldquo;{mpRoom.requiredLetter}&rdquo;...
                  </div>
                )}
                {mpError && <div style={{ color: '#ff8ea0', fontSize: '0.78rem', fontWeight: 700 }}>{mpError}</div>}
              </>
            )}

            {/* PHASE 2: ALL PLAYERS CONFIRM WORD WITH CLICK "GO" */}
            {mpRoom.status === 'confirming' && mpRoom.pending && (
              <div
                style={{
                  background: 'rgba(41,230,140,0.1)',
                  border: '1.5px solid rgba(41,230,140,0.55)',
                  borderRadius: 16,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                  {mpRoom.pending.submittedByName} submitted for <strong>{mpRoom.topic.label}</strong>:
                </div>
                <div className="font-display text-gold" style={{ fontSize: '1.75rem', letterSpacing: '0.12em' }}>
                  {mpRoom.pending.word}
                </div>
                <div className="text-cyan" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                  Confirmations: {mpRoom.pending.confirmedBy.length} / {mpRoom.players.length} Players clicked GO
                </div>
                {alreadyConfirmed ? (
                  <div className="text-green" style={{ fontWeight: 800, fontSize: '0.84rem' }}>
                    ✓ You clicked GO! Waiting for opponent to confirm...
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className="btn-neon btn-gold shimmer-btn"
                      style={{ flex: 2 }}
                      onClick={() => confirm1v1Word(true)}
                    >
                      <CheckCircle2 size={16} /> GO (Confirm Correct)
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ flex: 1, borderColor: 'rgba(255,82,104,0.55)', color: '#ff8ea0' }}
                      onClick={() => confirm1v1Word(false)}
                    >
                      <XCircle size={15} /> Reject
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* PHASE 3: FINISHED */}
            {mpRoom.status === 'finished' && (
              <div style={{ padding: 14, borderRadius: 14, background: 'rgba(255,202,87,0.12)', border: '1.5px solid var(--neon-gold)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="font-display text-gold" style={{ fontSize: '1.25rem' }}>
                  🏆 {mpRoom.winnerName ? `${mpRoom.winnerName} WINS! (+50 Coins)` : 'Match Finished'}
                </div>
                <div className="text-muted" style={{ fontSize: '0.8rem' }}>{mpRoom.finishReason}</div>
                <button
                  type="button"
                  className="btn-neon btn-gold"
                  onClick={() => {
                    setMpRoom(null);
                    join1v1(selectedTopicId);
                  }}
                >
                  Play New 1v1 Match →
                </button>
              </div>
            )}
          </div>
        )}

        {/* SOLO MODE (WITH TOPIC SELECTOR) */}
        {mode === 'solo' && (
          <div className="neon-card pulse-glow" style={{ width: '100%', padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              {WORD_CHAIN_TOPICS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={selectedTopicId === t.id ? 'btn-neon' : 'btn-ghost'}
                  style={{ padding: '4px 9px', fontSize: '0.68rem' }}
                  onClick={() => setSelectedTopicId(t.id)}
                >
                  {t.icon} {t.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              {soloWords.slice(-8).map((w, i) => (
                <span key={i} className="badge-pill" style={{ background: 'rgba(54,229,255,0.16)', color: '#fff', fontSize: '0.82rem', padding: '5px 12px' }}>
                  {w.slice(0, -1)}<strong className="text-gold">{w.slice(-1)}</strong>
                </span>
              ))}
            </div>

            <div>
              <div className="text-muted" style={{ fontSize: '0.72rem', marginBottom: 6 }}>
                NEXT {currentTopic.label.toUpperCase()} STARTS WITH
              </div>
              <div
                className="font-display text-gold"
                style={{
                  display: 'inline-flex',
                  width: 62,
                  height: 62,
                  borderRadius: 16,
                  background: 'rgba(255,202,87,0.15)',
                  border: '2px solid var(--neon-gold)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2rem',
                }}
              >
                {soloReqLetter}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const w = soloInput.trim().toUpperCase().replace(/[^A-Z]/g, '');
                if (w.length < 2) {
                  soundEngine.wrong();
                  setSoloMsg('Enter a valid word (min 2 letters).');
                  return;
                }
                if (!w.startsWith(soloReqLetter)) {
                  soundEngine.wrong();
                  setSoloMsg(`Must start with "${soloReqLetter}"!`);
                  return;
                }
                if (soloWords.includes(w)) {
                  soundEngine.wrong();
                  setSoloMsg('Already used in this chain!');
                  return;
                }
                soundEngine.correct();
                setSoloWords((p) => [...p, w]);
                setSoloInput('');
                setSoloMsg(`✓ Chain ${soloWords.length + 1}! Next starts with "${w.slice(-1)}"`);
              }}
              style={{ display: 'flex', gap: 8 }}
            >
              <input
                className="neon-input"
                style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.94rem' }}
                placeholder={`Type ${currentTopic.label} starting with ${soloReqLetter}...`}
                value={soloInput}
                onChange={(e) => setSoloInput(e.target.value.toUpperCase())}
              />
              <button type="submit" className="btn-neon btn-gold" style={{ padding: '0 18px' }}>
                Go →
              </button>
            </form>
            {soloMsg && <div className="text-cyan" style={{ fontSize: '0.8rem', fontWeight: 700 }}>{soloMsg}</div>}
          </div>
        )}
      </div>

      <div className="text-muted" style={{ textAlign: 'center', fontSize: '0.72rem' }}>
        {mode === '1v1'
          ? '1v1 Topic Word Chain • Max 2 players per room • 15s per word • Both click GO to advance'
          : `Solo ${currentTopic.label} Chain • Length: ${soloWords.length}`}
      </div>
    </div>
  );
}
