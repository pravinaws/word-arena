import React, { useEffect, useState } from 'react';
import {
  Clock,
  Coins,
  Copy,
  Lightbulb,
  Play,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { getArenaSocket } from '../lib/socket';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';
import { WinnerPopup, WinnerPopupData } from '../components/WinnerPopup';
import { CrosswordLetterBank } from '../components/CrosswordLetterBank';
import { NoPlayChanceModal } from '../components/NoPlayChanceModal';

export function MultiplayerRoom() {
  const { user, refreshUser } = useAuth();
  const [openLobbies, setOpenLobbies] = useState<any[]>([]);
  const [lobbiesLoading, setLobbiesLoading] = useState(true);
  const [lobbyActionBusy, setLobbyActionBusy] = useState<string | null>(null);
  const [verifyingBoard, setVerifyingBoard] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);
  const [matchOver, setMatchOver] = useState(false);
  const [roomSearch, setRoomSearch] = useState('');
  const [difficulty, setDifficulty] = useState<'soft' | 'easy' | 'hard'>('easy');
  const [maxPlayers, setMaxPlayers] = useState<number>(3);
  const [entryFeeCoins, setEntryFeeCoins] = useState<number>(100);

  const [room, setRoom] = useState<any | null>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [lobbyWaitSec, setLobbyWaitSec] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [board, setBoard] = useState<any | null>(null);
  const [entries, setEntries] = useState<Record<string, string>>({});
  const [selCell, setSelCell] = useState<{ row: number; col: number } | null>(null);
  const [selWordId, setSelWordId] = useState<string | null>(null);
  const [correctWords, setCorrectWords] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(90);
  const [winnerPopup, setWinnerPopup] = useState<WinnerPopupData | null>(null);
  const [noChanceOpen, setNoChanceOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  // Auto-hide temporary status & alert messages after 5 seconds
  useEffect(() => {
    if (!statusMsg) return;
    const t = window.setTimeout(() => setStatusMsg(''), 5000);
    return () => clearTimeout(t);
  }, [statusMsg]);

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);

  const syncLobbies = async (query?: string) => {
    setLobbiesLoading(true);
    try {
      const q = (query ?? roomSearch).trim();
      const list = await apiRequest(`/crossword/lobbies${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setOpenLobbies(list || []);
    } catch {
      // ignore
    } finally {
      setLobbiesLoading(false);
    }
  };

  useEffect(() => {
    syncLobbies('');
    const urlRoom = new URLSearchParams(window.location.search).get('room');
    if (urlRoom) {
      setRoomSearch(urlRoom.toUpperCase());
    }

    const socket = getArenaSocket();
    const onRoomState = (snap: any) => {
      setRoom(snap);
      setPlayers(snap.players || []);
      if (typeof snap.lobbySecondsLeft === 'number') setLobbyWaitSec(snap.lobbySecondsLeft);
    };
    const onTimer = (p: { secondsLeft: number }) => setLobbyWaitSec(p.secondsLeft);
    const onCountdown = (p: { secondsLeft: number; room?: any }) => {
      soundEngine.countdown();
      if (p.room) {
        setRoom(p.room);
        setPlayers(p.room.players || []);
      }
      setCountdown(p.secondsLeft);
      setLobbyWaitSec(null);
    };
    const onStartBoard = (p: { board: any; room?: any }) => {
      setCountdown(null);
      setLobbyWaitSec(null);
      if (p.room) {
        setRoom(p.room);
        setPlayers(p.room.players || []);
      }
      setBoard(p.board);
      setMatchOver(false);
      setEntries({ ...(p.board?.prefilledCells || {}) });
      setCorrectWords([]);
      setTimeLeft(p.board?.timeLimitSec ?? 90);
      if (p.board?.words?.[0]) {
        setSelWordId(p.board.words[0].id);
        setSelCell({ row: p.board.words[0].startRow, col: p.board.words[0].startCol });
      }
      setStatusMsg('Live Crossword Started! Fill all words privately — 1st to match wins 70% pot!');
    };
    const onFinished = (p: any) => {
      setCountdown(null);
      setMatchOver(true);
      if (p.completedSolution) setEntries(p.completedSolution);
      if (p.players) setPlayers(p.players);
      if (p.draw) {
        soundEngine.loss();
        setStatusMsg('⏱️ Time Up — Match Draw!');
      } else if (p.winner) {
        setWinnerPopup({
          winnerName: p.winner.displayName || p.winner.username,
          subtitle: p.reason || `Completed Crossword in ${p.completionSec}s!`,
          coinsAwarded: p.coinsAwarded ?? 0,
          gemsAwarded: p.gemsAwarded ?? 5,
          xpAwarded: p.xpAwarded ?? 150,
          isLoser: p.winner.userId !== user?.id,
          completedWords: p.completedWords || [],
          actionLabel: 'Back to Lobby →',
        });
      }
      refreshUser();
      syncLobbies('');
    };
    const onCancelled = (p: { reason: string; refundedCoins: number }) => {
      soundEngine.loss();
      setRoom(null);
      setBoard(null);
      setLobbyWaitSec(null);
      setCountdown(null);
      setError(`${p.reason} (Refunded ${p.refundedCoins} Coins)`);
      refreshUser();
      syncLobbies('');
    };

    const onLobbiesUpdated = (list: any[]) => {
      if (Array.isArray(list)) setOpenLobbies(list);
    };

    socket.on('cw:room_state', onRoomState);
    socket.on('cw:timer', onTimer);
    socket.on('cw:countdown', onCountdown);
    socket.on('cw:start_board', onStartBoard);
    socket.on('cw:finished', onFinished);
    socket.on('cw:cancelled', onCancelled);
    socket.on('cw:lobbies_updated', onLobbiesUpdated);

    return () => {
      socket.off('cw:room_state', onRoomState);
      socket.off('cw:timer', onTimer);
      socket.off('cw:countdown', onCountdown);
      socket.off('cw:start_board', onStartBoard);
      socket.off('cw:finished', onFinished);
      socket.off('cw:cancelled', onCancelled);
      socket.off('cw:lobbies_updated', onLobbiesUpdated);
    };
  }, [user?.id]);

  // Continuous live lobby sync every 5 seconds while browsing open lobbies
  useEffect(() => {
    if (room) return;
    const t = setInterval(() => {
      const q = roomSearch.trim();
      apiRequest(`/crossword/lobbies${q ? `?q=${encodeURIComponent(q)}` : ''}`)
        .then((list) => setOpenLobbies(list || []))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [!!room, roomSearch]);

  // Real-time room sync heartbeat & reconnect re-join while inside an active lobby
  useEffect(() => {
    if (!user || !room?.roomCode) return;
    const code = room.roomCode;
    const socket = getArenaSocket();
    const syncRoom = () => {
      socket.emit('cw:sync', { roomCode: code }, (res: any) => {
        if (!res?.ok || !res.room) return;
        setRoom(res.room);
        setPlayers(res.room.players || []);
        if (typeof res.room.lobbySecondsLeft === 'number') {
          setLobbyWaitSec(res.room.lobbySecondsLeft);
        }
        if (typeof res.room.countdownSec === 'number') {
          setCountdown(res.room.countdownSec);
          setLobbyWaitSec(null);
        }
        if (res.board && !board) {
          setCountdown(null);
          setLobbyWaitSec(null);
          setBoard(res.board);
          setMatchOver(false);
          setEntries({ ...(res.board?.prefilledCells || {}) });
          if (res.board?.words?.[0]) {
            setSelWordId(res.board.words[0].id);
            setSelCell({ row: res.board.words[0].startRow, col: res.board.words[0].startCol });
          }
        }
        if (res.finishedPayload && !matchOver) {
          const p = res.finishedPayload;
          setCountdown(null);
          setMatchOver(true);
          if (p.completedSolution) setEntries(p.completedSolution);
          if (p.players) setPlayers(p.players);
          if (p.winner) {
            setWinnerPopup({
              winnerName: p.winner.displayName || p.winner.username,
              subtitle: p.reason || `Completed Crossword in ${p.completionSec}s!`,
              coinsAwarded: p.coinsAwarded ?? 0,
              gemsAwarded: p.gemsAwarded ?? 5,
              xpAwarded: p.xpAwarded ?? 150,
              isLoser: p.winner.userId !== user.id,
              completedWords: p.completedWords || [],
              actionLabel: 'Back to Lobby →',
            });
          }
          refreshUser();
        }
      });
    };
    syncRoom();
    socket.on('connect', syncRoom);
    const interval = window.setInterval(syncRoom, 2000);
    return () => {
      socket.off('connect', syncRoom);
      clearInterval(interval);
    };
  }, [user?.id, room?.roomCode, !!board, matchOver]);

  // 1-second local lobby countdown
  useEffect(() => {
    if (lobbyWaitSec === null || lobbyWaitSec <= 0 || board || countdown !== null) return;
    const t = setInterval(() => setLobbyWaitSec((s) => (s !== null ? Math.max(0, s - 1) : null)), 1000);
    return () => clearInterval(t);
  }, [lobbyWaitSec !== null, !!board, countdown !== null]);

  // 1-second game board timer
  useEffect(() => {
    if (!board || timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [board?.puzzleId]);

  const enterLetter = (ch: string) => {
    if (!board || !selCell || !room || matchOver) return;
    soundEngine.click();
    const next = { ...entries, [`${selCell.row},${selCell.col}`]: ch.toUpperCase() };
    setEntries(next);

    const activeW = board.words?.find((w: any) => w.id === selWordId);
    if (activeW) {
      const cells = Array.from({ length: activeW.length }).map((_, i) => ({
        row: activeW.direction === 'H' ? activeW.startRow : activeW.startRow + i,
        col: activeW.direction === 'H' ? activeW.startCol + i : activeW.startCol,
      }));
      const idx = cells.findIndex((c) => c.row === selCell.row && c.col === selCell.col);
      if (idx >= 0 && idx < cells.length - 1) setSelCell(cells[idx + 1]);
    }

    // Silent live progress check — never leaks letters; auto-wins the instant all cells match!
    getArenaSocket().emit('cw:progress', { roomCode: room.roomCode, cells: next }, (res: any) => {
      if (res?.correctWords) setCorrectWords(res.correctWords);
    });
  };

  // Physical keyboard support on live board (disabled once match is over)
  useEffect(() => {
    if (!board || matchOver) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        enterLetter(e.key);
      } else if ((e.key === 'Backspace' || e.key === 'Delete') && selCell) {
        e.preventDefault();
        const next = { ...entries };
        delete next[`${selCell.row},${selCell.col}`];
        setEntries(next);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const createLobby = () => {
    if (lobbyActionBusy) return;
    setError('');
    setStatusMsg('');
    setLobbyActionBusy('Creating lobby...');
    getArenaSocket().emit(
      'cw:create',
      { difficulty, maxPlayers, entryFeeCoins },
      (res: any) => {
        setLobbyActionBusy(null);
        if (!res?.ok) {
          const msg = res?.error || 'Could not create lobby';
          setError(msg);
          if (/play chance/i.test(msg)) setNoChanceOpen(true);
          return;
        }
        soundEngine.coinUse();
        setRoom(res.room);
        setPlayers(res.room.players || []);
        setLobbyWaitSec(res.room.lobbySecondsLeft ?? 50);
        setBoard(null);
        refreshUser();
        syncLobbies('');
      },
    );
  };

  const joinLobby = (code: string) => {
    const target = code.trim().toUpperCase();
    if (!target || lobbyActionBusy) return;
    setError('');
    setStatusMsg('');
    setLobbyActionBusy(`Joining ${target}...`);
    const guard = window.setTimeout(() => {
      setLobbyActionBusy(null);
      setError('Connection slow — please try joining again.');
    }, 6000);
    getArenaSocket().emit('cw:join', { roomCode: target }, (res: any) => {
      clearTimeout(guard);
      setLobbyActionBusy(null);
      if (!res?.ok) {
        const msg = res?.error || 'Lobby not found';
        setError(msg);
        if (/play chance/i.test(msg)) setNoChanceOpen(true);
        return;
      }
      soundEngine.coinUse();
      setRoom(res.room);
      setPlayers(res.room.players || []);
      setLobbyWaitSec(res.room.lobbySecondsLeft ?? 50);
      if (res.board) setBoard(res.board);
      refreshUser();
    });
  };

  const leaveLobby = () => {
    if (!room) return;
    getArenaSocket().emit('cw:leave', { roomCode: room.roomCode }, () => {
      soundEngine.loss();
      setRoom(null);
      setPlayers([]);
      setBoard(null);
      setLobbyWaitSec(null);
      setCountdown(null);
      setStatusMsg('Left lobby (entry coins remain in pot for active players)');
      syncLobbies('');
    });
  };

  const shareOnWhatsApp = (code: string, fee: number, pot: number) => {
    const winPrize = Math.floor((pot || fee * maxPlayers) * 0.7);
    const text = encodeURIComponent(
      `🎮 Join my ZypWord Crossword Lobby!\n🔑 Code: ${code}\n🪙 Entry: ${fee.toLocaleString()}C | 🏆 Winning Prize: ${winPrize.toLocaleString()} Coins\n👉 ${window.location.origin}/?room=${code}`,
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  // LOBBY DIRECTORY (BEFORE ENTERING A ROOM)
  if (!room) {
    const q = roomSearch.trim().toUpperCase();
    const filtered = q
      ? openLobbies.filter(
          (r) =>
            String(r.roomCode || '').toUpperCase().includes(q) ||
            String(r.name || '').toUpperCase().includes(q),
        )
      : openLobbies;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <WinnerPopup data={winnerPopup} onClose={() => setWinnerPopup(null)} />
        <NoPlayChanceModal open={noChanceOpen} onClose={() => setNoChanceOpen(false)} onUnlocked={() => setError('')} />

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 1fr) minmax(340px, 1.45fr)', gap: 18, alignItems: 'start' }}>
          {/* Left: Create Live Crossword Lobby */}
          <div className="neon-card pulse-glow" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="font-display text-cyan" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                <Plus size={18} /> CREATE CROSSWORD LOBBY
              </h3>
              <span className="badge-pill" style={{ background: 'rgba(255,202,87,0.18)', color: 'var(--neon-gold)', fontSize: '0.72rem' }}>
                🏆 WIN {Math.floor(entryFeeCoins * maxPlayers * 0.7).toLocaleString()} C
              </span>
            </div>

            <div>
              <div className="text-muted" style={{ fontSize: '0.72rem', fontWeight: 700, marginBottom: 6 }}>1. PLAYERS</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {[3, 4, 6, 10].map((mp) => (
                  <button key={mp} className={maxPlayers === mp ? 'btn-neon btn-magenta' : 'btn-ghost'} style={{ padding: '7px 4px', fontSize: '0.76rem' }} onClick={() => setMaxPlayers(mp)}>
                    {mp}P
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-muted" style={{ fontSize: '0.72rem', fontWeight: 700, marginBottom: 6 }}>2. DIFFICULTY</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {(['soft', 'easy', 'hard'] as const).map((d) => (
                  <button key={d} className={difficulty === d ? 'btn-neon' : 'btn-ghost'} style={{ padding: '7px 4px', fontSize: '0.76rem', textTransform: 'uppercase' }} onClick={() => setDifficulty(d)}>
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-muted" style={{ fontSize: '0.72rem', fontWeight: 700, marginBottom: 6 }}>3. ENTRY FEE (UP TO 5,00,000 COINS)</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 8 }}>
                {[100, 500, 1000, 10000, 50000, 500000].map((fee) => (
                  <button key={fee} className={entryFeeCoins === fee ? 'btn-neon btn-gold' : 'btn-ghost'} style={{ padding: '7px 4px', fontSize: '0.72rem' }} onClick={() => setEntryFeeCoins(fee)}>
                    {fee.toLocaleString()} C
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={0}
                max={500000}
                step={50}
                className="neon-input"
                style={{ padding: '8px 12px', fontSize: '0.84rem' }}
                placeholder="Custom Entry Coins (max 5,00,000)"
                value={entryFeeCoins}
                onChange={(e) => setEntryFeeCoins(Math.min(500000, Math.max(0, Number(e.target.value) || 0)))}
              />
            </div>

            <div style={{ padding: '9px 12px', borderRadius: 10, background: 'rgba(9,11,26,0.8)', border: '1px solid rgba(255,202,87,0.35)', display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
              <span className="text-muted">{entryFeeCoins.toLocaleString()}C × {maxPlayers} Players</span>
              <strong className="text-gold">🏆 Winning Prize: {Math.floor(entryFeeCoins * maxPlayers * 0.7).toLocaleString()} Coins</strong>
            </div>

            <button className="btn-neon btn-gold" style={{ width: '100%', padding: '12px' }} disabled={!!lobbyActionBusy} onClick={createLobby}>
              {lobbyActionBusy ? <><span className="neon-spinner" /> {lobbyActionBusy}</> : <><Plus size={17} /> CREATE LIVE LOBBY ({entryFeeCoins > 0 ? `${entryFeeCoins}C` : '1⚡'})</>}
            </button>

            {error && (
              <div style={{ padding: 10, borderRadius: 10, background: 'rgba(255,82,104,0.18)', border: '1px solid var(--neon-red)', color: '#ffa2b0', fontSize: '0.8rem' }}>
                {error}
              </div>
            )}
          </div>

          {/* Right: Search / Paste Lobby Code + Live Lobbies */}
          <div className="neon-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h3 className="font-display text-gold" style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} /> {q ? `SEARCH RESULT (${filtered.length})` : `LIVE LOBBIES (${filtered.length})`}
              </h3>
              <button className="btn-neon" style={{ padding: '6px 12px', fontSize: '0.76rem' }} disabled={lobbiesLoading} onClick={() => syncLobbies()}>
                {lobbiesLoading ? <span className="neon-spinner" /> : <RefreshCw size={13} />} {lobbiesLoading ? 'Syncing...' : 'Sync Live'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  className="neon-input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Paste or type Lobby Code (e.g. CW50A1)..."
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value.toUpperCase())}
                />
              </div>
              {roomSearch && (
                <button className="btn-ghost" style={{ padding: '8px 12px', fontSize: '0.78rem' }} onClick={() => setRoomSearch('')}>
                  Clear
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {lobbiesLoading ? (
                <div style={{ padding: 24, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--neon-cyan)', fontSize: '0.84rem' }}>
                  <span className="neon-spinner" /> Loading live lobbies...
                </div>
              ) : filtered.slice(0, 6).map((r) => (
                <div
                  key={r.roomCode}
                  onClick={() => joinLobby(r.roomCode)}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'rgba(9,11,26,0.82)',
                    border: '1px solid rgba(54,229,255,0.32)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                  }}
                >
                  <div>
                    <div className="font-display text-cyan" style={{ fontSize: '0.92rem' }}>
                      {r.roomCode} • {r.name}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: 3, display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Users size={13} /> <strong>{r.playerCount}/{r.maxPlayers}</strong></span>
                      <span className="text-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Coins size={13} /> <strong>{(r.entryFeeCoins || 0).toLocaleString()}</strong></span>
                      <span className="text-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Trophy size={13} /> <strong>{Math.floor((r.entryFeeCoins || 0) * (r.maxPlayers || 3) * 0.7).toLocaleString()}</strong></span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                    <button className="btn-neon btn-gold" title="Join Lobby" style={{ padding: '7px 12px' }} onClick={() => joinLobby(r.roomCode)}>
                      <Play size={14} />
                    </button>
                    <button className="btn-ghost" title="Share on WhatsApp" style={{ padding: '7px 9px', borderColor: '#25D366', color: '#25D366' }} onClick={() => shareOnWhatsApp(r.roomCode, r.entryFeeCoins, r.prizePoolCoins)}>
                      <Share2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
              {!lobbiesLoading && filtered.length === 0 && (
                <div className="text-muted" style={{ textAlign: 'center', padding: 18, fontSize: '0.84rem' }}>
                  No live lobby matched "{q}". Click Sync Live to refresh.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // INSIDE ACTIVE LOBBY / AUTO-DISPLAYED LIVE CROSSWORD BOARD
  const activeCount = players.filter((p) => !p.left).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <WinnerPopup
        data={winnerPopup}
        onClose={() => {
          setWinnerPopup(null);
          setRoom(null);
          setBoard(null);
          syncLobbies('');
        }}
      />
      <NoPlayChanceModal open={noChanceOpen} onClose={() => setNoChanceOpen(false)} />

      {/* FULL-SCREEN ALL-SEATS 3..2..1 COUNTDOWN OVERLAY */}
      {room && countdown !== null && !board && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'radial-gradient(circle at 50% 35%, rgba(119,59,255,0.42), rgba(9,11,26,0.96) 72%)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            gap: 18,
            textAlign: 'center',
          }}
        >
          <div className="badge-pill" style={{ background: 'rgba(255,202,87,0.2)', color: 'var(--neon-gold)', border: '1px solid var(--neon-gold)', fontSize: '0.82rem' }}>
            🏆 WINNING PRIZE: {Math.floor((room.prizePoolCoins || (room.entryFeeCoins || 0) * (room.maxPlayers || 3)) * 0.7).toLocaleString()} COINS
          </div>
          <div className="font-display text-cyan" style={{ fontSize: '1.1rem', letterSpacing: '0.18em' }}>
            ALL SEATS READY • LAUNCHING SYNCHRONIZED CROSSBOARD
          </div>
          <div
            key={countdown}
            className="font-display text-gold trophy-bounce"
            style={{
              fontSize: '6.5rem',
              lineHeight: 1,
              textShadow: '0 0 46px rgba(255,202,87,0.85), 0 0 80px rgba(54,229,255,0.5)',
            }}
          >
            {countdown}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 460 }}>
            {players.filter((p) => !p.left).map((p) => (
              <span key={p.userId} className="badge-pill" style={{ background: 'rgba(41,230,140,0.16)', color: '#29E68C', border: '1px solid rgba(41,230,140,0.45)', fontSize: '0.8rem', padding: '5px 12px' }}>
                ● {p.displayName || p.username}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Top Bar: Left Leave + Room Code (Click to Copy) + Pot + WhatsApp */}
      <div className="neon-card" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn-ghost" style={{ borderColor: '#FF5268', color: '#ff8a9b', padding: '6px 12px', fontSize: '0.8rem' }} onClick={leaveLobby}>
            ← {board ? 'Leave Game' : 'Leave Lobby'}
          </button>
          <button
            className="badge-pill"
            style={{ background: 'rgba(54,229,255,0.18)', color: 'var(--neon-cyan)', border: '1px solid rgba(54,229,255,0.4)', cursor: 'pointer' }}
            onClick={() => {
              navigator.clipboard?.writeText(room.roomCode);
              soundEngine.click();
              setStatusMsg(`Copied Lobby Code ${room.roomCode}`);
            }}
          >
            <Copy size={12} /> {room.roomCode} • {(room.difficulty || 'easy').toUpperCase()}
          </button>
        </div>

        <div className="font-display text-gold" style={{ fontSize: '0.92rem' }}>
          🏆 WINNING PRIZE: {Math.floor((room.prizePoolCoins || (room.entryFeeCoins || 0) * (room.maxPlayers || 3)) * 0.7).toLocaleString()} COINS
        </div>

        <button className="btn-ghost" title="Share on WhatsApp" style={{ borderColor: '#25D366', color: '#25D366', padding: '7px 10px' }} onClick={() => shareOnWhatsApp(room.roomCode, room.entryFeeCoins, room.prizePoolCoins)}>
          <Share2 size={15} />
        </button>
      </div>

      {/* Countdown / Waiting Banner */}
      {!board && (
        <div className="neon-card pulse-glow" style={{ padding: 26, textAlign: 'center' }}>
          {countdown !== null ? (
            <>
              <div className="font-display text-cyan" style={{ fontSize: '0.9rem', letterSpacing: '0.12em' }}>
                SYNCING IDENTICAL CROSSWORD BOARD FOR ALL PLAYERS...
              </div>
              <div className="font-display text-gold" style={{ fontSize: '4.4rem', margin: '10px 0' }}>
                {countdown}
              </div>
            </>
          ) : (
            <>
              <div className="font-display text-cyan" style={{ fontSize: '1.15rem', marginBottom: 8 }}>
                ⏳ Game will start in {lobbyWaitSec ?? 50}s — waiting to join players ({activeCount}/{room.maxPlayers})
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', margin: '16px 0' }}>
                {Array.from({ length: room.maxPlayers || 3 }).map((_, idx) => {
                  const p = players[idx];
                  return (
                    <div
                      key={idx}
                      style={{
                        minWidth: 110,
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: p ? 'rgba(41,230,140,0.12)' : 'rgba(255,255,255,0.03)',
                        border: p ? '1.5px solid #29E68C' : '1px dashed rgba(255,255,255,0.2)',
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: '0.84rem', color: p ? '#fff' : '#7f8fb3' }}>
                        {p ? p.displayName : `+ Seat ${idx + 1}`}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: p ? (p.left ? '#FF5268' : '#29E68C') : '#64748b', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {p ? (p.left ? 'LEFT' : '✓ JOINED') : <><span className="neon-spinner" style={{ width: 9, height: 9 }} /> Loading...</>}
                      </div>
                    </div>
                  );
                })}
              </div>
              {room.hostUserId === user?.id && (
                <button
                  className="btn-neon btn-gold"
                  onClick={() =>
                    getArenaSocket().emit('cw:start', { roomCode: room.roomCode, allowSolo: true }, (r: any) => {
                      if (!r?.ok) setError(r?.error || 'Cannot start');
                      else setCountdown(3);
                    })
                  }
                >
                  <Play size={15} /> Start Now
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* AUTO-DISPLAYED LIVE SYNCHRONIZED CROSSWORD BOARD */}
      {board && (
        <div className="neon-card pulse-glow" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="badge-pill" style={{ background: 'rgba(41,230,140,0.16)', color: 'var(--neon-green)' }}>
                WORDS: {correctWords.length} / {board.words?.length || 0}
              </span>
              {(() => {
                const aw = board.words?.find((w: any) => w.id === selWordId) || board.words?.[0];
                return aw?.anagramHint ? (
                  <span className="badge-pill" style={{ background: 'rgba(119,59,255,0.22)', color: '#E2D4FF', border: '1px solid rgba(157,107,255,0.5)' }}>
                    🔤 Anagram #{aw.number || 1}: <strong className="text-gold" style={{ letterSpacing: '0.14em', marginLeft: 4 }}>{aw.anagramHint}</strong>
                  </span>
                ) : null;
              })()}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="font-display" style={{ color: timeLeft <= 15 ? 'var(--neon-red)' : 'var(--neon-cyan)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Clock size={15} /> {timeLeft}s
              </span>
            </div>
          </div>

          <div style={{ overflowX: 'auto', display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${board.cols}, 44px)`, gap: 6 }}>
              {Array.from({ length: board.rows }).map((_, r) =>
                Array.from({ length: board.cols }).map((__, c) => {
                  const k = `${r},${c}`;
                  const cell = board.cells.find((x: any) => x.row === r && x.col === c);
                  const clue = board.words.find((w: any) => w.clueRow === r && w.clueCol === c);
                  if (cell) {
                    const sel = selCell?.row === r && selCell?.col === c;
                    const done = cell.wordIds.some((id: string) => correctWords.includes(id));
                    const isPrefilled = Boolean(board.prefilledCells?.[k]);
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setSelCell({ row: r, col: c });
                          setSelWordId(cell.wordIds[0]);
                        }}
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 10,
                          fontFamily: 'Orbitron, sans-serif',
                          fontSize: '1.12rem',
                          fontWeight: 800,
                          color: done ? '#052814' : isPrefilled ? '#FFCA57' : '#fff',
                          background: done ? '#29E68C' : sel ? '#36E5FF' : isPrefilled ? 'rgba(255,202,87,0.18)' : '#19224B',
                          border: cell.isIntersection ? '2px solid #FFCA57' : isPrefilled ? '1.5px solid rgba(255,202,87,0.75)' : '1.5px solid rgba(54,229,255,0.45)',
                          cursor: 'pointer',
                        }}
                      >
                        {entries[k] || ''}
                      </button>
                    );
                  }
                  if (clue) {
                    const isActiveWord = selWordId === clue.id;
                    return (
                      <button
                        key={k}
                        type="button"
                        title={`Word #${clue.number || 1} (${clue.direction === 'H' ? 'Across' : 'Down'}) • Anagram: ${clue.anagramHint || ''}`}
                        onClick={() => {
                          setSelWordId(clue.id);
                          setSelCell({ row: clue.startRow, col: clue.startCol });
                        }}
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 10,
                          background: isActiveWord ? 'rgba(54,229,255,0.28)' : 'rgba(119,59,255,0.24)',
                          border: isActiveWord ? '1.5px solid #36E5FF' : '1.5px solid #9D6BFF',
                          color: '#FFCA57',
                          fontWeight: 900,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        {clue.number || ''}{clue.direction === 'H' ? '→' : '↓'}
                      </button>
                    );
                  }
                  return <div key={k} style={{ width: 44, height: 44 }} />;
                }),
              )}
            </div>
          </div>

          {matchOver ? (
            <div style={{ textAlign: 'center', marginTop: 8 }}>
              <button
                className="btn-neon btn-gold"
                onClick={() => {
                  soundEngine.click();
                  setRoom(null);
                  setBoard(null);
                  setMatchOver(false);
                  syncLobbies('');
                }}
              >
                Match Finished • Back to Lobby →
              </button>
            </div>
          ) : (
            <>
              <CrosswordLetterBank
                letterBank={board.letterBank || []}
                letterCounts={board.letterCounts}
                entries={entries}
                prefilledCells={board.prefilledCells}
                onPickLetter={enterLetter}
                onBackspace={() => {
                  if (!selCell) return;
                  const prefilled = board.prefilledCells || {};
                  const curK = `${selCell.row},${selCell.col}`;
                  if (entries[curK] && !prefilled[curK]) {
                    const next = { ...entries };
                    delete next[curK];
                    setEntries(next);
                    return;
                  }
                  const w = board.words?.find((x: any) => x.id === selWordId);
                  if (w) {
                    const pos = w.direction === 'H' ? selCell.col - w.startCol : selCell.row - w.startRow;
                    for (let i = pos - 1; i >= 0; i--) {
                      const r = w.direction === 'H' ? w.startRow : w.startRow + i;
                      const c = w.direction === 'H' ? w.startCol + i : w.startCol;
                      const pk = `${r},${c}`;
                      if (!prefilled[pk]) {
                        setSelCell({ row: r, col: c });
                        if (entries[pk]) {
                          const next = { ...entries };
                          delete next[pk];
                          setEntries(next);
                        }
                        break;
                      }
                    }
                  }
                }}
              />

              <div style={{ textAlign: 'center' }}>
                <button
                  className="btn-neon btn-gold"
                  disabled={verifyingBoard}
                  onClick={() => {
                    setVerifyingBoard(true);
                    getArenaSocket().emit('cw:submit', { roomCode: room.roomCode, cells: entries }, (res: any) => {
                      setVerifyingBoard(false);
                      if (res?.correctWords) setCorrectWords(res.correctWords);
                      if (res && !res.solved) {
                        soundEngine.wrong();
                        setStatusMsg(`${res.correctWords?.length || 0}/${board.words.length} words matched — keep going!`);
                      }
                    });
                  }}
                >
                  {verifyingBoard ? <><span className="neon-spinner" /> Verifying...</> : 'Verify & Claim Win'}
                </button>
              </div>
            </>
          )}

          {/* LIVE PLAYER PROGRESS AT BOTTOM OF CROSSBOARD */}
          {players.length > 0 && (
            <div
              style={{
                marginTop: 16,
                padding: '12px 14px',
                borderRadius: 14,
                background: 'rgba(9, 11, 26, 0.72)',
                border: '1px solid rgba(54, 229, 255, 0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 800, color: '#98A7CD', letterSpacing: '0.08em' }}>
                <span>LIVE PLAYER PROGRESS ({players.filter((p) => !p.left).length} ACTIVE)</span>
                <span className="text-cyan">REAL-TIME SYNC</span>
              </div>
              {[...players]
                .sort((a, b) => (b.progressPct || 0) - (a.progressPct || 0))
                .map((p: any) => {
                  const pct = Math.min(100, Math.max(0, Number(p.progressPct || 0)));
                  const barColor = p.left
                    ? '#FF5268'
                    : pct >= 80
                    ? '#29E68C'
                    : pct >= 40
                    ? '#FFCA57'
                    : '#FB923C';
                  return (
                    <div key={p.userId} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
                        <span style={{ color: p.left ? '#ff8ea0' : '#F2F6FF' }}>
                          {p.displayName || p.username} {p.userId === user?.id ? '(You)' : ''} {p.left ? '• LEFT' : ''}
                        </span>
                        <span style={{ color: barColor, fontWeight: 800 }}>{pct}%</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: barColor, transition: 'width 0.25s ease' }} />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {statusMsg && (
        <div style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(54,229,255,0.12)', color: 'var(--neon-cyan)', fontSize: '0.82rem', fontWeight: 700, textAlign: 'center' }}>
          {statusMsg}
        </div>
      )}

      {/* Live Warning-to-Green Player Progress List Below Board */}
      <div className="neon-card" style={{ padding: 18 }}>
        <div className="font-display text-cyan" style={{ fontSize: '0.82rem', marginBottom: 10 }}>
          LIVE PLAYER PROGRESS ({activeCount} ACTIVE)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {players.map((p) => {
            const pct = Math.min(100, Math.round(p.progressPct || 0));
            const color = p.left ? '#FF5268' : pct >= 70 ? '#29E68C' : pct >= 35 ? '#FFCA57' : '#FF5268';
            return (
              <div key={p.userId} style={{ opacity: p.left ? 0.5 : 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 4 }}>
                  <span style={{ fontWeight: 700 }}>
                    {p.displayName} {p.left ? '(LEFT)' : ''}
                  </span>
                  <strong style={{ color }}>{pct}%</strong>
                </div>
                <div style={{ height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.max(4, pct)}%`, height: '100%', background: color, transition: 'width 0.25s ease' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
