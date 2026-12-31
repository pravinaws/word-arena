import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getArenaSocket } from '../lib/socket';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';
import { WinnerPopup, WinnerPopupData } from '../components/WinnerPopup';
import { NoPlayChanceModal } from '../components/NoPlayChanceModal';

export function MultiplayerRoom() {
  const { user, refreshUser } = useAuth();
  const [openRooms, setOpenRooms] = useState<any[]>([]);
  const [roomSearch, setRoomSearch] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [matchMode, setMatchMode] = useState<'1v1' | 'multiplayer'>('multiplayer');
  const [difficulty, setDifficulty] = useState<'soft' | 'easy' | 'hard'>('easy');
  const [entryFeeCoins, setEntryFeeCoins] = useState<number>(100);

  const [room, setRoom] = useState<any | null>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [readyUserIds, setReadyUserIds] = useState<string[]>([]);
  const [lobbyWaitSec, setLobbyWaitSec] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [question, setQuestion] = useState<any | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [roundFeedback, setRoundFeedback] = useState<string>('');
  const [finishedData, setFinishedData] = useState<any | null>(null);
  const [winnerPopup, setWinnerPopup] = useState<WinnerPopupData | null>(null);
  const [noChanceOpen, setNoChanceOpen] = useState(false);
  const [error, setError] = useState('');
  const [answeredThisRound, setAnsweredThisRound] = useState(false);

  const loadOpenRooms = () => {
    apiRequest('/matches').then(setOpenRooms).catch(() => {});
  };

  useEffect(() => {
    loadOpenRooms();
    const socket = getArenaSocket();

    const onRoomUpdated = (payload: any) => {
      if (payload.match) setRoom(payload.match);
      if (payload.players) setPlayers(payload.players);
      if (payload.readyUserIds) setReadyUserIds(payload.readyUserIds);
      if (typeof payload.lobbySecondsLeft === 'number') setLobbyWaitSec(payload.lobbySecondsLeft);
    };
    const onLobbyTimer = (payload: { secondsLeft: number }) => {
      setLobbyWaitSec(payload.secondsLeft);
    };
    const onLobbyCancelled = (payload: { reason: string; refundedCoins: number }) => {
      soundEngine.loss();
      setRoom(null);
      setQuestion(null);
      setLobbyWaitSec(null);
      setError(`${payload.reason} (Refunded: ${payload.refundedCoins} Coins)`);
      refreshUser();
      loadOpenRooms();
    };
    const onRoomState = (payload: any) => {
      if (payload.readyUserIds) setReadyUserIds(payload.readyUserIds);
      if (payload.lastReadyChange) {
        setRoundFeedback(
          `${payload.lastReadyChange.username} is ${payload.lastReadyChange.ready ? 'READY ✓' : 'NOT READY'}`,
        );
      }
    };
    const onCountdown = (payload: { secondsLeft: number }) => {
      soundEngine.countdown();
      setFinishedData(null);
      setLobbyWaitSec(null);
      setCountdown(payload.secondsLeft);
    };
    const onQuestion = (q: any) => {
      setCountdown(null);
      setQuestion(q);
      setTimeLeft(q.remainingSec ?? q.durationSec ?? 15);
      setSelectedIndices([]);
      setAnsweredThisRound(false);
      setRoundFeedback('');
    };
    const onScore = (payload: any) => {
      if (payload.leaderboard) setPlayers(payload.leaderboard);
      if (payload.lastEvent) {
        const e = payload.lastEvent;
        setRoundFeedback(
          e.isCorrect
            ? `${e.username} solved it! (+${e.pointsAwarded} pts)`
            : `${e.username} missed!`,
        );
      }
    };
    const onRoundEnd = (payload: { correctWord: string }) => {
      setRoundFeedback(`Round over! Word was: ${payload.correctWord}`);
    };
    const onFinished = (payload: any) => {
      soundEngine.victory();
      setQuestion(null);
      setCountdown(null);
      setFinishedData(payload);
      if (payload.rankings) {
        setPlayers(payload.rankings);
        const top = payload.rankings[0];
        const topReward = payload.rewards?.[0];
        if (top) {
          setWinnerPopup({
            winnerName: top.displayName || top.username,
            subtitle: `1st Place in Room ${payload.roomCode} (${top.score} pts • 70% Pot Winner)`,
            coinsAwarded: top.coinsAwarded ?? topReward?.coinsAwarded ?? 0,
            gemsAwarded: topReward?.gemsAwarded ?? 15,
            xpAwarded: top.xpAwarded ?? topReward?.xpAwarded ?? 0,
          });
        }
      }
      refreshUser();
    };
    const onDisconnect = (payload: { username: string; status: string }) => {
      setRoundFeedback(`${payload.username} ${payload.status}`);
    };

    socket.on('room:updated', onRoomUpdated);
    socket.on('lobby:timer', onLobbyTimer);
    socket.on('lobby:cancelled', onLobbyCancelled);
    socket.on('room:state', onRoomState);
    socket.on('game:countdown', onCountdown);
    socket.on('game:question', onQuestion);
    socket.on('game:score', onScore);
    socket.on('game:round_end', onRoundEnd);
    socket.on('game:finished', onFinished);
    socket.on('player:disconnect', onDisconnect);

    return () => {
      socket.off('room:updated', onRoomUpdated);
      socket.off('lobby:timer', onLobbyTimer);
      socket.off('lobby:cancelled', onLobbyCancelled);
      socket.off('room:state', onRoomState);
      socket.off('game:countdown', onCountdown);
      socket.off('game:question', onQuestion);
      socket.off('game:score', onScore);
      socket.off('game:round_end', onRoundEnd);
      socket.off('game:finished', onFinished);
      socket.off('player:disconnect', onDisconnect);
    };
  }, []);

  useEffect(() => {
    if (!question || timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [question?.puzzleId]);

  useEffect(() => {
    if (lobbyWaitSec === null || lobbyWaitSec <= 0 || question || countdown !== null) return;
    const t = setInterval(() => setLobbyWaitSec((s) => (s !== null ? Math.max(0, s - 1) : null)), 1000);
    return () => clearInterval(t);
  }, [lobbyWaitSec !== null, !!question, countdown !== null]);

  const createRoom = () => {
    setError('');
    const socket = getArenaSocket();
    socket.emit(
      'room:create',
      {
        matchMode,
        difficulty,
        maxPlayers: matchMode === '1v1' ? 2 : 10,
        totalRounds: 5,
        entryFeeCoins,
      },
      (res: any) => {
        if (!res?.ok) {
          const msg = res?.error || 'Could not create room';
          setError(msg);
          if (/play chance/i.test(msg)) setNoChanceOpen(true);
          return;
        }
        soundEngine.coinUse();
        setRoom(res.match);
        setPlayers(res.players);
        if (typeof res.lobbySecondsLeft === 'number') setLobbyWaitSec(res.lobbySecondsLeft);
        if (res.readyUserIds) setReadyUserIds(res.readyUserIds);
        setFinishedData(null);
        refreshUser();
      },
    );
  };

  const joinRoomByCode = (code: string) => {
    if (!code.trim()) return;
    setError('');
    const socket = getArenaSocket();
    socket.emit('room:join', { roomCode: code.trim().toUpperCase() }, (res: any) => {
      if (!res?.ok) {
        const msg = res?.error || 'Could not join room';
        setError(msg);
        if (/play chance/i.test(msg)) setNoChanceOpen(true);
        return;
      }
      soundEngine.coinUse();
      setRoom(res.match);
      setPlayers(res.players);
      if (typeof res.lobbySecondsLeft === 'number') setLobbyWaitSec(res.lobbySecondsLeft);
      if (res.readyUserIds) setReadyUserIds(res.readyUserIds);
      setFinishedData(null);
      refreshUser();
      if (res.activeQuestion) {
        setQuestion(res.activeQuestion);
        setTimeLeft(res.activeQuestion.remainingSec ?? 10);
      }
    });
  };

  const startGame = (allowSolo: boolean) => {
    if (!room) return;
    setError('');
    const socket = getArenaSocket();
    socket.emit('game:start', { roomCode: room.roomCode, allowSolo, roundDurationSec: 15 }, (res: any) => {
      if (!res?.ok) setError(res?.error || 'Could not start match');
    });
  };

  const shareOnWhatsApp = (code: string, fee: number, pot: number) => {
    const text = encodeURIComponent(
      `🎮 Join my Word Rush Arena Lobby!\n🔑 Room Code: ${code}\n🪙 Entry: ${fee > 0 ? `${fee} Coins` : 'Free'} | Pot: ${pot} Coins (70% to Winner)\n👉 ${window.location.origin}/?room=${code}`,
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const leaveRoomForfeit = () => {
    if (!room) return;
    if (
      room.entryFeeCoins > 0 &&
      !window.confirm(
        `Leaving forfeits your ${room.entryFeeCoins} Coins entry fee (non-refundable). Remaining players continue for the full pot. Leave anyway?`,
      )
    ) {
      return;
    }
    const socket = getArenaSocket();
    socket.emit('room:leave', { roomCode: room.roomCode }, () => {
      setRoom(null);
      setQuestion(null);
      setFinishedData(null);
      setLobbyWaitSec(null);
      loadOpenRooms();
    });
  };

  const filteredRooms = openRooms.filter((r) => {
    const q = roomSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.roomCode.toLowerCase().includes(q) ||
      (r.difficulty || '').toLowerCase().includes(q) ||
      String(r.entryFeeCoins || 0).includes(q)
    );
  });

  // ============================================================================
  // STATE A: 2027 AAA LOBBY HUB (CREATE TABLE + 5 LIVE TABLES DIRECTORY)
  // ============================================================================
  if (!room) {
    const minP = matchMode === '1v1' ? 2 : 3;
    const estPot = entryFeeCoins * minP;
    const estWin = Math.round(estPot * 0.7);

    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 410px) minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        {/* Left: Create Live Gaming Lobby Card */}
        <div className="neon-card pulse-glow" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <span className="badge-pill" style={{ background: 'rgba(255,202,87,0.18)', color: 'var(--neon-gold)', marginBottom: 8 }}>
              <Swords size={12} /> HOST A LIVE TABLE
            </span>
            <h2 className="font-display text-cyan" style={{ fontSize: '1.25rem' }}>
              CREATE ARENA LOBBY
            </h2>
          </div>

          {/* Step 1: Mode */}
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem', fontWeight: 700, marginBottom: 6 }}>1. PLAYERS</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                className={matchMode === 'multiplayer' ? 'btn-neon btn-gold' : 'btn-ghost'}
                style={{ padding: '9px 10px', fontSize: '0.78rem' }}
                onClick={() => setMatchMode('multiplayer')}
              >
                3–10 Arena
              </button>
              <button
                className={matchMode === '1v1' ? 'btn-neon btn-magenta' : 'btn-ghost'}
                style={{ padding: '9px 10px', fontSize: '0.78rem' }}
                onClick={() => setMatchMode('1v1')}
              >
                1v1 Duel
              </button>
            </div>
          </div>

          {/* Step 2: Difficulty */}
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem', fontWeight: 700, marginBottom: 6 }}>2. DIFFICULTY</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {(['soft', 'easy', 'hard'] as const).map((d) => (
                <button
                  key={d}
                  className={difficulty === d ? 'btn-neon' : 'btn-ghost'}
                  style={{ padding: '8px', fontSize: '0.76rem', textTransform: 'uppercase' }}
                  onClick={() => setDifficulty(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Entry Fee */}
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem', fontWeight: 700, marginBottom: 6 }}>3. ENTRY FEE (COINS)</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 7 }}>
              {[50, 100, 250, 500, 1000, 0].map((fee) => (
                <button
                  key={fee}
                  className={entryFeeCoins === fee ? 'btn-neon btn-gold' : 'btn-ghost'}
                  style={{ padding: '7px 6px', fontSize: '0.75rem' }}
                  onClick={() => setEntryFeeCoins(fee)}
                >
                  {fee === 0 ? 'Free (1⚡)' : `${fee} C`}
                </button>
              ))}
            </div>
          </div>

          {/* Compact Prize Rule */}
          <div style={{ padding: 10, borderRadius: 12, background: 'rgba(9,11,26,0.8)', border: '1px solid rgba(54,229,255,0.28)', fontSize: '0.76rem', display: 'flex', justifyContent: 'space-between' }}>
            <span className="text-cyan">Min {minP} • 30s Wait</span>
            <strong className="text-gold">70% Win: {entryFeeCoins > 0 ? `${estWin}+C` : '250C'}</strong>
          </div>

          <button className="btn-neon btn-gold" style={{ width: '100%', padding: '13px 16px', fontSize: '0.94rem' }} onClick={createRoom}>
            <Plus size={18} /> CREATE LIVE LOBBY ({entryFeeCoins > 0 ? `${entryFeeCoins} COINS` : '1 ⚡'})
          </button>

          {error && (
            <div style={{ padding: 10, borderRadius: 10, background: 'rgba(255,82,104,0.18)', border: '1px solid var(--neon-red)', color: '#ffa2b0', fontSize: '0.8rem' }}>
              {error}
            </div>
          )}
        </div>

        {/* Right: Search Lobby & 5 Live Open Tables */}
        <div className="neon-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 className="font-display text-gold" style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} /> LIVE LOBBIES ({filteredRooms.length})
              </h3>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="neon-input"
                style={{ width: 150, padding: '8px 10px', fontSize: '0.8rem' }}
                placeholder="Room Code..."
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              />
              <button className="btn-neon" style={{ padding: '8px 14px', fontSize: '0.8rem' }} onClick={() => joinRoomByCode(joinCode)}>
                Join
              </button>
            </div>
          </div>

          {/* Search & Sync Bar */}
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input
                className="neon-input"
                style={{ padding: '9px 14px', fontSize: '0.84rem' }}
                placeholder="Search lobbies by code, difficulty (soft/easy/hard), or fee..."
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
              />
            </div>
            <button className="btn-neon btn-magenta" style={{ padding: '9px 14px', fontSize: '0.8rem' }} onClick={loadOpenRooms}>
              <RefreshCw size={14} /> Search &amp; Sync
            </button>
          </div>

          {/* Live Gaming Table Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
            {filteredRooms.slice(0, 6).map((r) => {
              const estPrize = Math.round(Math.max(r.prizePoolCoins || 0, (r.entryFeeCoins || 0) * 3) * 0.7);
              return (
                <div
                  key={r.id}
                  style={{
                    padding: 15,
                    borderRadius: 18,
                    background: 'linear-gradient(160deg, rgba(22,30,68,0.95), rgba(10,14,34,0.95))',
                    border: '1.5px solid rgba(54,229,255,0.32)',
                    boxShadow: '0 6px 0 #070B1E',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="font-display text-cyan" style={{ fontSize: '1.05rem' }}>{r.roomCode}</span>
                    <span className="badge-pill" style={{ background: 'rgba(119,59,255,0.3)', color: '#d7beff', fontSize: '0.64rem' }}>
                      {(r.difficulty || 'easy').toUpperCase()}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                    <span className="text-muted">Players: <strong style={{ color: '#fff' }}>{r.playerCount}/{r.maxPlayers}</strong></span>
                    <span className="text-gold" style={{ fontWeight: 800 }}>
                      <Coins size={12} style={{ verticalAlign: 'middle' }} /> {r.entryFeeCoins > 0 ? `${r.entryFeeCoins}C` : 'Free'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--neon-green)' }}>
                    <span>70% Win: ~{estPrize}C</span>
                    {typeof r.lobbySecondsLeft === 'number' && (
                      <span className="text-gold">⏳ {r.lobbySecondsLeft}s</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                    <button className="btn-neon btn-gold" style={{ flex: 1, padding: '8px 10px', fontSize: '0.78rem' }} onClick={() => joinRoomByCode(r.roomCode)}>
                      JOIN TABLE
                    </button>
                    <button
                      className="btn-ghost"
                      style={{ padding: '8px 9px', borderColor: '#25D366', color: '#25D366' }}
                      title="Share Room on WhatsApp"
                      onClick={() => shareOnWhatsApp(r.roomCode, r.entryFeeCoins || 0, r.prizePoolCoins || 0)}
                    >
                      <Share2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STATE B: INSIDE LIVE GAMING ROOM (SEAT GRID -> COUNTDOWN -> LIVE BATTLE)
  // ============================================================================
  const isHost = user && room.hostUserId === user.id;
  const activePlayers = players.filter((p) => p.connectionStatus !== 'left');
  const minPlayersNeeded = room.matchMode === '1v1' ? 2 : 3;
  const amReady = user ? readyUserIds.includes(user.id) : false;

  const toggleReady = () => {
    soundEngine.click();
    const socket = getArenaSocket();
    socket.emit('player:ready', { roomCode: room.roomCode, ready: !amReady });
  };

  const letters = question ? question.scrambledLetters.split('') : [];
  const builtWord = selectedIndices.map((i) => letters[i]).join('');

  const submitAnswer = () => {
    if (!room || !question || !builtWord || answeredThisRound) return;
    const socket = getArenaSocket();
    socket.emit(
      'game:answer',
      { roomCode: room.roomCode, puzzleId: question.puzzleId, answer: builtWord },
      (res: any) => {
        if (!res?.ok) {
          setError(res?.error || 'Answer rejected');
          return;
        }
        setAnsweredThisRound(true);
        if (res.isCorrect) soundEngine.correct();
        else soundEngine.wrong();
      },
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <WinnerPopup data={winnerPopup} onClose={() => setWinnerPopup(null)} />
      <NoPlayChanceModal
        open={noChanceOpen}
        onClose={() => setNoChanceOpen(false)}
        onUnlocked={() => setError('')}
      />

      {/* Top Single-Row Room HUD */}
      <div className="neon-card" style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            className="btn-ghost"
            style={{ borderColor: 'rgba(255,82,104,0.7)', color: '#ff8a9b', padding: '7px 12px', fontSize: '0.78rem' }}
            onClick={leaveRoomForfeit}
          >
            ← Leave Lobby
          </button>
          <span className="badge-pill" style={{ background: 'rgba(54,229,255,0.18)', color: 'var(--neon-cyan)' }}>
            <Radio size={12} /> ROOM {room.roomCode}
          </span>
          <span className="badge-pill" style={{ background: 'rgba(119,59,255,0.28)', color: '#d7beff' }}>
            {(room.difficulty || 'easy').toUpperCase()}
          </span>
        </div>

        <div className="badge-pill" style={{ background: 'rgba(255,202,87,0.18)', color: 'var(--neon-gold)', padding: '6px 14px', fontSize: '0.82rem' }}>
          <Trophy size={14} /> POT: {room.prizePoolCoins || 0} COINS • WINNER TAKES 70% ({Math.round((room.prizePoolCoins || 0) * 0.7)}C)
        </div>

        <button
          className="btn-ghost"
          style={{ padding: '7px 12px', fontSize: '0.78rem', borderColor: '#25D366', color: '#25D366' }}
          onClick={() => shareOnWhatsApp(room.roomCode, room.entryFeeCoins || 0, room.prizePoolCoins || 0)}
        >
          <Share2 size={14} /> Share on WhatsApp
        </button>
      </div>

      {/* Main Arena Stage */}
      <div className="neon-card pulse-glow" style={{ padding: 26 }}>
        {error && (
          <div style={{ marginBottom: 14, padding: 10, borderRadius: 10, background: 'rgba(255,82,104,0.18)', color: '#ffa2b0' }}>
            {error}
          </div>
        )}

        {/* Countdown Overlay */}
        {countdown !== null && (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <div className="text-cyan font-display" style={{ marginBottom: 8 }}>GET READY — LAUNCHING ARENA</div>
            <div className="font-display text-gold" style={{ fontSize: '4.8rem' }}>{countdown}</div>
          </div>
        )}

        {/* Visual Player Seat Grid (Waiting Lobby) */}
        {!question && countdown === null && !finishedData && (
          <div style={{ textAlign: 'center' }}>
            {lobbyWaitSec !== null && (
              <div
                className="badge-pill"
                style={{
                  background: 'rgba(255,202,87,0.2)',
                  color: 'var(--neon-gold)',
                  border: '1px solid var(--neon-gold)',
                  padding: '6px 16px',
                  fontSize: '0.84rem',
                  marginBottom: 16,
                }}
              >
                <Clock size={14} /> {lobbyWaitSec}s — Auto-starts at {minPlayersNeeded}+ players (or refunds coins!)
              </div>
            )}

            <h3 className="font-display" style={{ fontSize: '1.35rem', marginBottom: 18 }}>
              PLAYER SEATS ({activePlayers.length} / {room.maxPlayers})
            </h3>

            {/* 2027 AAA Player Seat Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginBottom: 24 }}>
              {Array.from({ length: Math.min(room.maxPlayers, 6) }).map((_, seatIdx) => {
                const p = players[seatIdx];
                if (!p) {
                  return (
                    <div
                      key={`empty-${seatIdx}`}
                      style={{
                        padding: '18px 10px',
                        borderRadius: 16,
                        border: '1.5px dashed rgba(152,167,205,0.25)',
                        background: 'rgba(9,11,26,0.45)',
                        color: 'var(--text-muted)',
                        fontSize: '0.78rem',
                      }}
                    >
                      <div style={{ fontSize: '1.3rem', marginBottom: 4 }}>+</div>
                      Open Seat #{seatIdx + 1}
                    </div>
                  );
                }
                const isReady = readyUserIds.includes(p.userId);
                const isLeft = p.connectionStatus === 'left';
                return (
                  <div
                    key={p.userId}
                    style={{
                      padding: '14px 10px',
                      borderRadius: 16,
                      background: isLeft
                        ? 'rgba(100,116,139,0.16)'
                        : isReady
                        ? 'linear-gradient(160deg, rgba(41,230,140,0.18), rgba(18,22,46,0.9))'
                        : 'rgba(22,28,58,0.9)',
                      border: isLeft
                        ? '1.5px solid var(--neon-red)'
                        : isReady
                        ? '2px solid var(--neon-green)'
                        : '1.5px solid rgba(54,229,255,0.35)',
                    }}
                  >
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        margin: '0 auto 8px',
                        borderRadius: 14,
                        background: 'linear-gradient(135deg, #36E5FF, #773BFF)',
                        border: '2px solid #FFCA57',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 900,
                        color: '#090B1A',
                      }}
                    >
                      {p.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '0.86rem', marginBottom: 4 }}>{p.displayName}</div>
                    <span
                      className="badge-pill"
                      style={{
                        fontSize: '0.62rem',
                        background: isLeft ? 'rgba(255,82,104,0.22)' : isReady ? 'rgba(41,230,140,0.22)' : 'rgba(255,202,87,0.16)',
                        color: isLeft ? 'var(--neon-red)' : isReady ? 'var(--neon-green)' : 'var(--neon-gold)',
                      }}
                    >
                      {isLeft ? 'FORFEITED' : isReady ? '✓ READY' : 'WAITING'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                className={amReady ? 'btn-neon' : 'btn-ghost'}
                style={{ borderColor: amReady ? 'var(--neon-green)' : undefined }}
                onClick={toggleReady}
              >
                <CheckCircle2 size={16} /> {amReady ? 'READY ✓ (Unready)' : 'CLICK TO READY UP'}
              </button>
              {isHost && (
                <>
                  <button
                    className="btn-neon btn-gold"
                    disabled={activePlayers.length < minPlayersNeeded}
                    onClick={() => startGame(false)}
                  >
                    <Play size={16} /> LAUNCH MATCH ({activePlayers.length}/{minPlayersNeeded}+)
                  </button>
                  <button className="btn-neon btn-magenta" onClick={() => startGame(true)}>
                    <Play size={16} /> Solo Test Start
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Active Round Gameplay HUD */}
        {question && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="font-display text-cyan">ROUND {question.round} / {question.totalRounds}</span>
              <span className="font-display" style={{ fontSize: '1.4rem', color: timeLeft <= 5 ? 'var(--neon-red)' : 'var(--neon-green)' }}>
                {timeLeft}s
              </span>
            </div>
            <div style={{ height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginBottom: 18 }}>
              <div
                style={{
                  width: `${Math.min(100, (timeLeft / (question.durationSec || 15)) * 100)}%`,
                  height: '100%',
                  background: timeLeft <= 5 ? 'var(--neon-red)' : 'linear-gradient(90deg, #36E5FF, #29E68C)',
                  transition: 'width 0.9s linear',
                }}
              />
            </div>

            <div style={{ marginBottom: 18, color: '#dbe7ff' }}>
              <span className="badge-pill" style={{ background: 'rgba(119,59,255,0.28)', color: '#d7beff', marginRight: 8 }}>
                {question.category}
              </span>
              <strong>Hint:</strong> {question.hint}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 22 }}>
              {letters.map((_, idx) => (
                <div key={idx} className={`answer-slot ${builtWord[idx] ? 'filled' : ''}`}>
                  {builtWord[idx] || ''}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
              {letters.map((ch: string, idx: number) => {
                const used = selectedIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    disabled={used || answeredThisRound}
                    className={`letter-tile ${used ? 'used' : ''}`}
                    onClick={() => {
                      soundEngine.click();
                      setSelectedIndices((p) => [...p, idx]);
                    }}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <button className="btn-ghost" disabled={answeredThisRound} onClick={() => setSelectedIndices([])}>
                <RotateCcw size={15} /> Clear
              </button>
              <button
                className="btn-neon btn-gold"
                disabled={answeredThisRound || builtWord.length !== letters.length}
                onClick={submitAnswer}
              >
                <Send size={15} /> {answeredThisRound ? 'Answer Locked ✓' : 'Submit Answer'}
              </button>
            </div>
          </div>
        )}

        {/* Match Finished Podium */}
        {finishedData && (
          <div style={{ textAlign: 'center', padding: '14px 0' }}>
            <Trophy size={48} className="text-gold" style={{ marginBottom: 8 }} />
            <h3 className="font-display text-gold" style={{ fontSize: '1.5rem', marginBottom: 14 }}>
              ARENA COMPLETE!
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 520, margin: '0 auto 20px' }}>
              {finishedData.rankings?.map((r: any) => (
                <div
                  key={r.userId}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 12,
                    background: r.placement === 1 ? 'rgba(255,202,87,0.16)' : 'rgba(9,11,26,0.7)',
                    border: r.placement === 1 ? '1.5px solid var(--neon-gold)' : '1px solid rgba(255,255,255,0.1)',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <strong>#{r.placement} {r.displayName} ({r.score} pts)</strong>
                  <span className="text-gold" style={{ fontWeight: 800 }}>+{r.coinsAwarded} Coins • +{r.xpAwarded} XP</span>
                </div>
              ))}
            </div>
            <button className="btn-neon btn-gold" onClick={() => { setRoom(null); setFinishedData(null); loadOpenRooms(); }}>
              Back to Live Lobbies
            </button>
          </div>
        )}

        {roundFeedback && (
          <div style={{ marginTop: 16, padding: '10px 14px', borderRadius: 10, background: 'rgba(54,229,255,0.12)', color: 'var(--neon-cyan)', textAlign: 'center', fontWeight: 700 }}>
            {roundFeedback}
          </div>
        )}
      </div>

      {/* Below Stage: Live Player Progress List (Warning Red -> Amber -> Green + %) */}
      <div className="neon-card" style={{ padding: 20 }}>
        <div className="font-display text-cyan" style={{ fontSize: '0.9rem', marginBottom: 12 }}>
          LIVE PLAYER PROGRESS ({activePlayers.length} ACTIVE)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {players.map((p) => {
            const totalR = room.totalRounds || 5;
            const pct = Math.min(100, Math.round(((p.correctAnswers || 0) / totalR) * 100));
            const isLeft = p.connectionStatus === 'left';
            const barColor = isLeft
              ? '#64748B'
              : pct >= 70
              ? 'linear-gradient(90deg, #29E68C, #16A34A)'
              : pct >= 35
              ? 'linear-gradient(90deg, #FFCA57, #F59E0B)'
              : 'linear-gradient(90deg, #FF5268, #DC2626)';
            const pctColor = isLeft ? '#94A3B8' : pct >= 70 ? 'var(--neon-green)' : pct >= 35 ? 'var(--neon-gold)' : 'var(--neon-red)';
            return (
              <div key={`prog-${p.userId}`} style={{ padding: '10px 14px', borderRadius: 12, background: 'rgba(9,11,26,0.75)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    #{p.rank} {p.displayName}
                    {p.connectionStatus === 'connected' ? <Wifi size={12} className="text-green" /> : <WifiOff size={12} className="text-red" />}
                    {isLeft && <span className="text-red">(LEFT • FORFEITED)</span>}
                  </span>
                  <span className="font-display" style={{ color: pctColor, fontSize: '0.84rem' }}>
                    {pct}% ({p.correctAnswers}/{totalR}) • {p.score} pts
                  </span>
                </div>
                <div style={{ height: 9, borderRadius: 999, background: 'rgba(255,255,255,0.09)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.max(4, pct)}%`, height: '100%', background: barColor, transition: 'width 0.3s ease' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
