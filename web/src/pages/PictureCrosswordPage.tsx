import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gem,
  Grid,
  HelpCircle,
  Lightbulb,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getArenaSocket } from '../lib/socket';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';
import { WinnerPopup, WinnerPopupData } from '../components/WinnerPopup';
import { NoPlayChanceModal } from '../components/NoPlayChanceModal';
import { CrosswordLetterBank } from '../components/CrosswordLetterBank';

interface ClientWord {
  id: string;
  direction: 'H' | 'V';
  startRow: number;
  startCol: number;
  length: number;
  clueRow: number;
  clueCol: number;
  pictureIcon: string;
  category: string;
  colorAccent: string;
}

interface ClientCell {
  row: number;
  col: number;
  wordIds: string[];
  isIntersection: boolean;
}

interface ClientCrosswordBoard {
  puzzleId: string;
  levelNumber: number;
  rows: number;
  cols: number;
  difficultyLabel: string;
  timeLimitSec: number;
  letterBank: string[];
  letterCounts?: Record<string, number>;
  prefilledCells?: Record<string, string>;
  words: ClientWord[];
  cells: ClientCell[];
  intersectionCount: number;
}

export function PictureCrosswordPage() {
  const { user, refreshUser } = useAuth();
  const [playMode, setPlayMode] = useState<'solo' | 'multiplayer'>('solo');
  const [levels, setLevels] = useState<any[]>([]);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [board, setBoard] = useState<ClientCrosswordBoard | null>(null);
  const [entries, setEntries] = useState<Record<string, string>>({});
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [correctWords, setCorrectWords] = useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [showLetterBank, setShowLetterBank] = useState(true);

  // Hidden hint system state (picture clue icons hidden until hint requested)
  const [showHintPanel, setShowHintPanel] = useState(false);
  const [revealedHintWordIds, setRevealedHintWordIds] = useState<string[]>([]);
  const [hintMessage, setHintMessage] = useState('');
  const [highlightedCell, setHighlightedCell] = useState<string | null>(null);

  // Timer & Victory / Draw
  const [timeLeft, setTimeLeft] = useState(90);
  const [startMs, setStartMs] = useState<number>(Date.now());
  const [winnerPopup, setWinnerPopup] = useState<WinnerPopupData | null>(null);
  const [noChanceOpen, setNoChanceOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Multiplayer room state
  const [mpRoom, setMpRoom] = useState<any>(null);
  const [mpLobbies, setMpLobbies] = useState<any[]>([]);
  const [mpEntryFee, setMpEntryFee] = useState<number>(100);
  const [joinCode, setJoinCode] = useState('');
  const [mpCountdown, setMpCountdown] = useState<number | null>(null);
  const [mpFinished, setMpFinished] = useState<any>(null);

  const searchCrosswordLobbies = async () => {
    try {
      const list = await apiRequest('/crossword/lobbies');
      setMpLobbies(list || []);
    } catch {
      // ignore
    }
  };

  const loadSoloLevel = async (lvl: number) => {
    setStatusMsg('');
    setHintMessage('');
    setShowHintPanel(false);
    setHighlightedCell(null);
    setCorrectWords([]);
    setEntries({});
    setMpFinished(null);
    try {
      const b = await apiRequest<any>(`/crossword/level/${lvl}`);
      setBoard(b);
      setCurrentLevel(b.levelNumber);
      setEntries({ ...(b.prefilledCells || {}) });
      setRevealedHintWordIds([]);
      setTimeLeft(b.timeLimitSec);
      setStartMs(Date.now());
      if (b.words[0]) {
        setSelectedWordId(b.words[0].id);
        setSelectedCell({ row: b.words[0].startRow, col: b.words[0].startCol });
      }
    } catch (err: any) {
      setStatusMsg(err.message || 'Could not load crossword');
    }
  };

  useEffect(() => {
    apiRequest('/crossword/levels').then(setLevels).catch(() => {});
    loadSoloLevel(1);
  }, []);

  // Socket.IO listeners for competitive multiplayer crossword
  useEffect(() => {
    const socket = getArenaSocket();
    const onState = (roomSnap: any) => setMpRoom(roomSnap);
    const onCountdown = (p: { secondsLeft: number }) => {
      soundEngine.countdown();
      setMpFinished(null);
      setMpCountdown(p.secondsLeft);
    };
    const onStartBoard = (p: { board: ClientCrosswordBoard; serverStartedAt: number }) => {
      setMpCountdown(null);
      setBoard(p.board);
      setEntries({});
      setCorrectWords([]);
      setTimeLeft(p.board.timeLimitSec);
      setStartMs(p.serverStartedAt);
      if (p.board.words[0]) {
        setSelectedWordId(p.board.words[0].id);
        setSelectedCell({ row: p.board.words[0].startRow, col: p.board.words[0].startCol });
      }
    };
    const onFinished = (payload: any) => {
      setMpFinished(payload);
      if (payload.completedSolution) {
        setEntries(payload.completedSolution);
      }
      if (payload.draw) {
        soundEngine.loss();
      } else if (payload.winner) {
        setWinnerPopup({
          winnerName: payload.winner.displayName || payload.winner.username,
          subtitle: `Completed Picture Crossword in ${payload.completionSec}s!`,
          coinsAwarded: payload.coinsAwarded,
          gemsAwarded: payload.gemsAwarded,
          xpAwarded: payload.xpAwarded,
          isLoser: payload.winner.userId !== user?.id,
          completedWords: payload.completedWords || [],
        });
      }
      refreshUser();
    };

    socket.on('cw:room_state', onState);
    socket.on('cw:countdown', onCountdown);
    socket.on('cw:start_board', onStartBoard);
    socket.on('cw:finished', onFinished);

    return () => {
      socket.off('cw:room_state', onState);
      socket.off('cw:countdown', onCountdown);
      socket.off('cw:start_board', onStartBoard);
      socket.off('cw:finished', onFinished);
    };
  }, []);

  // Countdown timer
  useEffect(() => {
    if (!board || timeLeft <= 0 || mpFinished) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [board?.puzzleId, mpFinished]);

  const cellMap = new Map<string, ClientCell>();
  const clueMap = new Map<string, ClientWord[]>();
  if (board) {
    for (const c of board.cells) cellMap.set(`${c.row},${c.col}`, c);
    for (const w of board.words) {
      const k = `${w.clueRow},${w.clueCol}`;
      clueMap.set(k, [...(clueMap.get(k) || []), w]);
    }
  }

  const activeWord = board?.words.find((w) => w.id === selectedWordId) || null;

  const getWordCells = (w: ClientWord) => {
    const out: Array<{ row: number; col: number }> = [];
    for (let i = 0; i < w.length; i++) {
      out.push({
        row: w.direction === 'H' ? w.startRow : w.startRow + i,
        col: w.direction === 'H' ? w.startCol + i : w.startCol,
      });
    }
    return out;
  };

  const selectCell = (row: number, col: number) => {
    const cell = cellMap.get(`${row},${col}`);
    if (!cell) return;
    soundEngine.click();
    // If clicking the same intersection cell again, toggle crossing word direction
    if (
      selectedCell?.row === row &&
      selectedCell?.col === col &&
      cell.wordIds.length > 1
    ) {
      const curIdx = cell.wordIds.indexOf(selectedWordId || '');
      setSelectedWordId(cell.wordIds[(curIdx + 1) % cell.wordIds.length]);
    } else if (!selectedWordId || !cell.wordIds.includes(selectedWordId)) {
      setSelectedWordId(cell.wordIds[0]);
    }
    setSelectedCell({ row, col });
  };

  const enterLetter = (letter: string) => {
    if (!selectedCell || !board) return;
    const ch = letter.toUpperCase().replace(/[^A-Z]/g, '');
    if (!ch) return;
    const prefilled = board.prefilledCells || {};
    let targetCell = selectedCell;
    const curKey = `${targetCell.row},${targetCell.col}`;
    if (prefilled[curKey] && activeWord) {
      const wCells = getWordCells(activeWord);
      const nextEditable = wCells.find((c) => !prefilled[`${c.row},${c.col}`] && !entries[`${c.row},${c.col}`]);
      if (nextEditable) targetCell = nextEditable;
      else return;
    } else if (prefilled[curKey]) {
      return;
    }
    soundEngine.click();
    const k = `${targetCell.row},${targetCell.col}`;
    const nextEntries = { ...entries, [k]: ch[0] };
    setEntries(nextEntries);

    // Auto-advance to next non-prefilled cell in active word
    if (activeWord) {
      const wCells = getWordCells(activeWord);
      const pos = wCells.findIndex(
        (c) => c.row === targetCell.row && c.col === targetCell.col,
      );
      for (let i = pos + 1; i < wCells.length; i++) {
        if (!prefilled[`${wCells[i].row},${wCells[i].col}`]) {
          setSelectedCell(wCells[i]);
          break;
        }
      }

      // Auto-check word when all its cells are filled (Solo mode)
      if (playMode === 'solo') {
        const wordStr = wCells.map((c) => nextEntries[`${c.row},${c.col}`] || '').join('');
        if (wordStr.length === activeWord.length) {
          apiRequest(`/crossword/${board.puzzleId}/check-word`, {
            method: 'POST',
            body: JSON.stringify({ wordId: activeWord.id, letters: wordStr }),
          })
            .then((res) => {
              if (res.isCorrect) {
                soundEngine.correct();
                setCorrectWords((prev) => Array.from(new Set([...prev, activeWord.id])));
              } else {
                soundEngine.wrong();
                setWrongFlash(true);
                setTimeout(() => setWrongFlash(false), 450);
              }
            })
            .catch(() => {});
        }
      }
    }
  };

  const deleteLetter = () => {
    if (!selectedCell || !board) return;
    const prefilled = board.prefilledCells || {};
    const k = `${selectedCell.row},${selectedCell.col}`;
    if (entries[k] && !prefilled[k]) {
      const next = { ...entries };
      delete next[k];
      setEntries(next);
      return;
    }
    if (activeWord) {
      const wCells = getWordCells(activeWord);
      const pos = wCells.findIndex(
        (c) => c.row === selectedCell.row && c.col === selectedCell.col,
      );
      for (let i = pos - 1; i >= 0; i--) {
        const prevKey = `${wCells[i].row},${wCells[i].col}`;
        if (!prefilled[prevKey]) {
          setSelectedCell(wCells[i]);
          if (entries[prevKey]) {
            const next = { ...entries };
            delete next[prevKey];
            setEntries(next);
          }
          break;
        }
      }
    }
  };

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        enterLetter(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        deleteLetter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const requestWordHint = async (wordId?: string) => {
    if (!board) return;
    soundEngine.click();
    try {
      const res = await apiRequest(`/crossword/${board.puzzleId}/hint`, {
        method: 'POST',
        body: JSON.stringify({
          type: 'reveal_letter',
          wordId: wordId || selectedWordId || undefined,
          filledCells: entries,
        }),
      });
      soundEngine.coinUse();
      setEntries((prev) => ({ ...prev, [`${res.row},${res.col}`]: res.letter }));
      if (res.wordId) setRevealedHintWordIds((prev) => Array.from(new Set([...prev, res.wordId])));
      setHighlightedCell(`${res.row},${res.col}`);
      setHintMessage(`💡 Hint (-${res.coinsSpent}C): ${res.pictureIcon || ''} "${res.letter}" • ${res.clueText || ''}`);
      await refreshUser();
    } catch (err: any) {
      soundEngine.wrong();
      setHintMessage(err.message || 'Need 10 Coins for a hint');
    }
  };

  const submitFullBoard = async () => {
    if (!board) return;
    if (playMode === 'multiplayer' && mpRoom) {
      const socket = getArenaSocket();
      socket.emit('cw:submit', { roomCode: mpRoom.roomCode, cells: entries }, (res: any) => {
        if (!res?.ok) {
          setStatusMsg(res?.error || 'Submission rejected');
          return;
        }
        if (!res.solved) {
          soundEngine.wrong();
          setWrongFlash(true);
          setTimeout(() => setWrongFlash(false), 450);
          setCorrectWords(res.correctWords || []);
          setStatusMsg(`${res.correctWords?.length || 0}/${board.words.length} words correct — keep going!`);
        }
      });
      return;
    }

    try {
      const res = await apiRequest(`/crossword/${board.puzzleId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ cells: entries }),
      });
      setCorrectWords(res.correctWords || []);
      if (!res.solved) {
        soundEngine.wrong();
        setWrongFlash(true);
        setTimeout(() => setWrongFlash(false), 450);
        setStatusMsg(res.message);
        return;
      }
      soundEngine.victory();
      const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
      setWinnerPopup({
        winnerName: user?.displayName || 'Pro Player',
        subtitle: `Solved Automatic Crossword Level ${res.levelNumber} in ${elapsedSec}s!`,
        coinsAwarded: res.coinsAwarded,
        gemsAwarded: res.gemsAwarded,
        xpAwarded: res.xpAwarded,
      });
      setStatusMsg(`Level ${res.levelNumber} Solved! Advancing to Level ${res.nextLevel}...`);
      await refreshUser();
    } catch (err: any) {
      setStatusMsg(err.message || 'Submission failed');
    }
  };

  const createMpRoom = () => {
    const socket = getArenaSocket();
    socket.emit(
      'cw:create',
      { levelNumber: currentLevel, maxPlayers: 10, entryFeeCoins: mpEntryFee },
      (res: any) => {
        if (!res?.ok) setStatusMsg(res?.error || 'Could not create room');
        else {
          setMpRoom(res.room);
          setBoard(null);
          setMpFinished(null);
          refreshUser();
        }
      },
    );
  };

  const joinMpRoom = (codeOverride?: string) => {
    const targetCode = (codeOverride || joinCode).trim().toUpperCase();
    if (!targetCode) return;
    const socket = getArenaSocket();
    socket.emit('cw:join', { roomCode: targetCode }, (res: any) => {
      if (!res?.ok) setStatusMsg(res?.error || 'Could not join room');
      else {
        setMpRoom(res.room);
        if (res.board) setBoard(res.board);
        refreshUser();
      }
    });
  };

  const startMpRoom = (allowSolo: boolean) => {
    if (!mpRoom) return;
    const socket = getArenaSocket();
    socket.emit('cw:start', { roomCode: mpRoom.roomCode, allowSolo }, (res: any) => {
      if (!res?.ok) setStatusMsg(res?.error || 'Could not start match');
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <WinnerPopup
        data={winnerPopup}
        onClose={() => {
          setWinnerPopup(null);
          if (playMode === 'solo') loadSoloLevel(currentLevel + 1);
        }}
      />
      <NoPlayChanceModal
        open={noChanceOpen}
        onClose={() => setNoChanceOpen(false)}
        onUnlocked={() => setStatusMsg('+1 Play Chance unlocked with 1 Gem!')}
      />

      {/* Header & Mode Switch */}
      <div className="neon-card" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div className="badge-pill" style={{ background: 'rgba(54,229,255,0.16)', color: 'var(--neon-cyan)', marginBottom: 6 }}>
            <Grid size={12} /> AUTOMATIC PICTURE CROSSWORD ENGINE
          </div>
          <h2 className="font-display text-cyan" style={{ fontSize: '1.35rem' }}>
            {board ? `LEVEL ${board.levelNumber} — ${board.difficultyLabel}` : 'PICTURE CROSSWORD ARENA'}
          </h2>
          <p className="text-muted" style={{ fontSize: '0.82rem' }}>
            Dynamically generated interconnected crosswords • Tap cells or use keyboard / letter bank • Server-validated intersections.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={playMode === 'solo' ? 'btn-neon btn-gold' : 'btn-ghost'}
            onClick={() => {
              setPlayMode('solo');
              setMpRoom(null);
              loadSoloLevel(currentLevel);
            }}
          >
            <Sparkles size={15} /> Solo (20+ Levels)
          </button>
          <button
            className={playMode === 'multiplayer' ? 'btn-neon btn-magenta' : 'btn-ghost'}
            onClick={() => {
              setPlayMode('multiplayer');
              setBoard(null);
              searchCrosswordLobbies();
            }}
          >
            <Users size={15} /> Multiplayer (2–10)
          </button>
        </div>
      </div>

      {/* Solo Level Selector (20 Prototype Levels + Any Level Jump) */}
      {playMode === 'solo' && (
        <div className="neon-card" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto' }}>
          <span className="text-muted" style={{ fontSize: '0.78rem', fontWeight: 700, flexShrink: 0 }}>Levels:</span>
          {Array.from({ length: 20 }, (_, i) => i + 1).map((lvl) => (
            <button
              key={lvl}
              className={currentLevel === lvl ? 'btn-neon' : 'btn-ghost'}
              style={{ padding: '5px 10px', fontSize: '0.76rem', flexShrink: 0 }}
              onClick={() => loadSoloLevel(lvl)}
            >
              L{lvl}
            </button>
          ))}
          <button className="btn-ghost" style={{ padding: '5px 10px', fontSize: '0.76rem', flexShrink: 0 }} onClick={() => loadSoloLevel(150)}>
            L150
          </button>
          <button className="btn-ghost" style={{ padding: '5px 10px', fontSize: '0.76rem', flexShrink: 0 }} onClick={() => loadSoloLevel(550)}>
            L550
          </button>
        </div>
      )}

      {/* Multiplayer Lobby Controls + Search 5 Live Lobbies */}
      {playMode === 'multiplayer' && !board && (
        <div className="neon-card neon-card-magenta" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {!mpRoom ? (
            <>
              <div>
                <div className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 10 }}>
                  Choose Lobby Entry Fee (Winner gets <strong className="text-gold">70% of Total Pot</strong> • Same board for all, solve privately, completed board revealed to all on win!):
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                  {[50, 100, 250, 500, 1000].map((fee) => (
                    <button
                      key={fee}
                      className={mpEntryFee === fee ? 'btn-neon btn-gold' : 'btn-ghost'}
                      style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                      onClick={() => setMpEntryFee(fee)}
                    >
                      {fee} Coins
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <button className="btn-neon btn-gold" onClick={createMpRoom}>
                    <Plus size={16} /> Create Live Lobby ({mpEntryFee} Coins)
                  </button>
                  <button className="btn-neon" onClick={searchCrosswordLobbies}>
                    Search Lobby (5 Live Lobbies)
                  </button>
                  <input
                    className="neon-input"
                    style={{ maxWidth: 220 }}
                    placeholder="Room Code (e.g. CW50A1)"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  />
                  <button className="btn-ghost" onClick={() => joinMpRoom()}>Join Code</button>
                </div>
              </div>

              {/* 5 Live Lobbies Directory */}
              {mpLobbies.length > 0 && (
                <div>
                  <div className="font-display text-cyan" style={{ fontSize: '0.9rem', marginBottom: 10 }}>
                    5 LIVE CROSSWORD LOBBIES (RANDOM PLAYERS CAN JOIN)
                  </div>
                  <div className="grid-3">
                    {mpLobbies.map((l) => (
                      <div key={l.roomCode} style={{ padding: 14, borderRadius: 14, background: 'rgba(9,11,26,0.75)', border: '1px solid rgba(54,229,255,0.3)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <strong className="font-display text-cyan">{l.roomCode}</strong>
                          <span className="badge-pill" style={{ background: 'rgba(255,202,87,0.18)', color: 'var(--neon-gold)' }}>
                            {l.entryFeeCoins} Coins
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 4 }}>{l.name}</div>
                        <div className="text-muted" style={{ fontSize: '0.76rem', marginBottom: 10 }}>
                          Players: <strong>{l.playerCount}/{l.maxPlayers}</strong> • Pot: <strong className="text-gold">{l.prizePoolCoins}C</strong> • 70% Win: <strong className="text-green">~{l.estimatedWinnerPayout}C</strong>
                        </div>
                        <button className="btn-neon" style={{ width: '100%', padding: '7px 10px', fontSize: '0.78rem' }} onClick={() => joinMpRoom(l.roomCode)}>
                          Join Lobby ({l.entryFeeCoins}C)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {statusMsg && <div className="text-magenta" style={{ fontWeight: 700, fontSize: '0.86rem' }}>{statusMsg}</div>}
            </>
          ) : (
            <div style={{ textAlign: 'center' }}>
              <div className="badge-pill" style={{ background: 'rgba(54,229,255,0.18)', color: 'var(--neon-cyan)', marginBottom: 10 }}>
                CROSSWORD LOBBY {mpRoom.roomCode} • ENTRY: {mpRoom.entryFeeCoins}C • POT: {mpRoom.prizePoolCoins}C (70% TO WINNER)
              </div>
              {mpCountdown !== null ? (
                <div
                  style={{
                    margin: '18px auto',
                    maxWidth: 420,
                    padding: '22px 18px',
                    borderRadius: 18,
                    background: 'linear-gradient(135deg, rgba(119,59,255,0.22), rgba(54,229,255,0.16))',
                    border: '1.5px solid var(--neon-cyan)',
                  }}
                >
                  <div className="font-display text-cyan" style={{ fontSize: '0.8rem', letterSpacing: '0.12em' }}>
                    SYNCING IDENTICAL CROSSWORD BOARD...
                  </div>
                  <div className="font-display text-gold" style={{ fontSize: '4.2rem', margin: '8px 0' }}>
                    {mpCountdown}
                  </div>
                  <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.min(100, Math.round(((4 - mpCountdown) / 3) * 100))}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #36E5FF, #FFCA57)',
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.74rem', marginTop: 8 }}>
                    All {mpRoom.players?.length || 1} players receive the exact same words &amp; grid simultaneously
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', margin: '14px 0 20px' }}>
                    {mpRoom.players?.map((p: any) => (
                      <span key={p.userId} className="badge-pill" style={{ background: 'rgba(41,230,140,0.18)', color: 'var(--neon-green)', padding: '6px 12px' }}>
                        ✓ {p.displayName}
                      </span>
                    ))}
                  </div>
                  {mpRoom.hostUserId === user?.id ? (
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <button className="btn-neon btn-gold" disabled={(mpRoom.players?.length || 0) < 3} onClick={() => startMpRoom(false)}>
                        <Play size={15} /> Start Race ({mpRoom.players?.length}/3+ Min)
                      </button>
                      <button className="btn-neon" onClick={() => startMpRoom(true)}>
                        <Play size={15} /> Solo Test Start
                      </button>
                    </div>
                  ) : (
                    <div className="text-cyan">Waiting for host to launch the identical crossword...</div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Completed Matched Board Revealed to Everyone on Win */}
      {mpFinished && (
        <div className="neon-card pulse-glow" style={{ padding: 20, border: '2px solid var(--neon-gold)', textAlign: 'center' }}>
          <div className="font-display text-gold" style={{ fontSize: '1.15rem', marginBottom: 6 }}>
            {mpFinished.draw
              ? '⏱️ TIME UP — MATCH DRAW! COMPLETED BOARD REVEALED:'
              : `🏆 ${mpFinished.winner?.displayName} WON +${mpFinished.coinsAwarded} COINS (70% POT) IN ${mpFinished.completionSec}s — COMPLETED MATCHED BOARD:`}
          </div>
          {mpFinished.completedWords && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {mpFinished.completedWords.map((cw: any) => (
                <span key={cw.id} className="badge-pill" style={{ background: 'rgba(41,230,140,0.18)', color: 'var(--neon-green)', padding: '6px 12px', fontSize: '0.82rem' }}>
                  {cw.pictureIcon} {cw.word} ({cw.direction === 'H' ? '→' : '↓'})
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Playable Crossword Stage */}
      {board && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', gap: 20, alignItems: 'start' }}>
          <div className="neon-card pulse-glow" style={{ padding: 22 }}>
            {/* Gameplay HUD Strip */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="badge-pill" style={{ background: 'rgba(41,230,140,0.16)', color: 'var(--neon-green)' }}>
                  WORDS: {correctWords.length} / {board.words.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if ((user?.playChances ?? 0) <= 0) {
                      setNoChanceOpen(true);
                    }
                  }}
                  title={(user?.playChances ?? 0) <= 0 ? 'No Play Chances! Click to use 1 Gem' : 'Play Chances Remaining'}
                  className="badge-pill"
                  style={{
                    background: (user?.playChances ?? 0) <= 0 ? 'rgba(255,82,104,0.24)' : 'rgba(41,230,140,0.18)',
                    border: (user?.playChances ?? 0) <= 0 ? '1px solid var(--neon-red)' : '1px solid rgba(41,230,140,0.45)',
                    color: (user?.playChances ?? 0) <= 0 ? '#ff99aa' : 'var(--neon-green)',
                    cursor: (user?.playChances ?? 0) <= 0 ? 'pointer' : 'default',
                  }}
                >
                  <Zap size={12} /> {user?.playChances ?? 0}
                  {(user?.playChances ?? 0) <= 0 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginLeft: 4, color: '#36E5FF' }}>
                      • <Gem size={11} /> 1G
                    </span>
                  )}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="font-display" style={{ color: timeLeft <= 15 ? 'var(--neon-red)' : 'var(--neon-cyan)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={16} /> {timeLeft}s
                </span>
                {playMode === 'solo' && (
                  <button
                    className="btn-ghost"
                    style={{ padding: '6px 10px', fontSize: '0.76rem', borderColor: 'rgba(255,202,87,0.45)', color: 'var(--neon-gold)' }}
                    title="Use 10 Coins to get a hint for the selected word"
                    onClick={() => requestWordHint()}
                  >
                    <Lightbulb size={14} className="text-gold" /> -10C
                  </button>
                )}
              </div>
            </div>

            {hintMessage && (
              <div className="text-gold" style={{ fontSize: '0.8rem', fontWeight: 700, textAlign: 'center', marginBottom: 10 }}>
                {hintMessage}
              </div>
            )}

            {/* Dynamic Interconnected Crossword Grid */}
            <div style={{ overflowX: 'auto', padding: '10px 0', display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${board.cols}, minmax(40px, 50px))`,
                  gap: 6,
                  transform: wrongFlash ? 'translateX(4px)' : 'none',
                  transition: 'transform 0.1s ease',
                }}
              >
                {Array.from({ length: board.rows }).map((_, r) =>
                  Array.from({ length: board.cols }).map((__, c) => {
                    const k = `${r},${c}`;
                    const cell = cellMap.get(k);
                    const clues = clueMap.get(k);

                    if (cell) {
                      const isSelected = selectedCell?.row === r && selectedCell?.col === c;
                      const inActiveWord = selectedWordId ? cell.wordIds.includes(selectedWordId) : false;
                      const isCorrect = cell.wordIds.some((wid) => correctWords.includes(wid));
                      const isHinted = highlightedCell === k;
                      const isPrefilled = Boolean((board as any)?.prefilledCells?.[k]);
                      const val = entries[k] || '';

                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => selectCell(r, c)}
                          style={{
                            width: '100%',
                            aspectRatio: '1 / 1',
                            borderRadius: 11,
                            fontFamily: 'Orbitron, sans-serif',
                            fontSize: '1.15rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            color: isCorrect ? '#052814' : isPrefilled ? '#FFCA57' : '#fff',
                            background: isCorrect
                              ? 'linear-gradient(180deg, #42F5A1, #29E68C)'
                              : isSelected
                              ? 'linear-gradient(180deg, #36E5FF, #2563EB)'
                              : isPrefilled
                              ? 'rgba(255, 202, 87, 0.18)'
                              : inActiveWord
                              ? 'rgba(54, 229, 255, 0.22)'
                              : '#141B3D',
                            border: isHinted || isPrefilled
                              ? '2px solid #FFCA57'
                              : cell.isIntersection
                              ? '2px solid #FFCA57'
                              : isSelected
                              ? '2px solid #fff'
                              : '1.5px solid rgba(54,229,255,0.45)',
                            boxShadow: isSelected
                              ? '0 0 18px rgba(54,229,255,0.65)'
                              : cell.isIntersection
                              ? '0 0 10px rgba(255,202,87,0.35)'
                              : '0 3px 0 #070A18',
                          }}
                        >
                          {val}
                        </button>
                      );
                    }

                    if (clues && clues.length > 0) {
                      const primary = clues[0];
                      return (
                        <button
                          key={k}
                          type="button"
                          title={`Click to select ${primary.direction === 'H' ? 'Horizontal' : 'Vertical'} word`}
                          onClick={() => {
                            setSelectedWordId(primary.id);
                            setSelectedCell({ row: primary.startRow, col: primary.startCol });
                          }}
                          style={{
                            width: '100%',
                            aspectRatio: '1 / 1',
                            borderRadius: 12,
                            background: `linear-gradient(160deg, ${primary.colorAccent}44, rgba(18,22,46,0.95))`,
                            border: `2px solid ${primary.colorAccent}`,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            position: 'relative',
                          }}
                        >
                          {revealedHintWordIds.includes(primary.id) ? (
                            <span style={{ fontSize: '1.3rem', lineHeight: 1 }}>{primary.pictureIcon}</span>
                          ) : (
                            <span style={{ fontSize: '0.82rem', fontWeight: 900, color: '#FFCA57' }}>
                              {(primary as any).number || ''}{primary.direction === 'H' ? '→' : '↓'}
                            </span>
                          )}
                        </button>
                      );
                    }

                    return <div key={k} />;
                  }),
                )}
              </div>
            </div>

            {/* Optional Scrambled Letter Bank */}
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="text-muted" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                  LETTER BANK (Tap or type on keyboard)
                </span>
                <button className="btn-ghost" style={{ padding: '4px 10px', fontSize: '0.72rem' }} onClick={() => setShowLetterBank((v) => !v)}>
                  {showLetterBank ? 'Hide Bank' : 'Show Bank'}
                </button>
              </div>
              {showLetterBank && (
                <CrosswordLetterBank
                  letterBank={board.letterBank}
                  letterCounts={board.letterCounts}
                  entries={entries}
                  prefilledCells={board.prefilledCells}
                  onPickLetter={enterLetter}
                  onBackspace={deleteLetter}
                />
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn-ghost" onClick={() => { setEntries({}); setCorrectWords([]); }}>
                  <RotateCcw size={14} /> Reset Board
                </button>
                <button className="btn-neon btn-gold" onClick={submitFullBoard}>
                  <CheckCircle2 size={16} /> Submit Completed Crossword
                </button>
              </div>

              {statusMsg && (
                <div className="text-cyan" style={{ textAlign: 'center', marginTop: 12, fontWeight: 700, fontSize: '0.86rem' }}>
                  {statusMsg}
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar: Picture Clues Legend & Multiplayer Standings */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="neon-card" style={{ padding: 18 }}>
              <h3 className="font-display text-cyan" style={{ fontSize: '0.95rem', marginBottom: 12 }}>
                PICTURE CLUES ({board.words.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {board.words.map((w, idx) => {
                  const done = correctWords.includes(w.id);
                  const active = selectedWordId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setSelectedWordId(w.id);
                        setSelectedCell({ row: w.startRow, col: w.startCol });
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: done ? 'rgba(41,230,140,0.14)' : active ? 'rgba(54,229,255,0.16)' : 'rgba(9,11,26,0.7)',
                        border: done ? '1px solid var(--neon-green)' : active ? '1.5px solid var(--neon-cyan)' : '1px solid rgba(255,255,255,0.08)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: '1.45rem' }}>{w.pictureIcon}</span>
                        <span style={{ textAlign: 'left' }}>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                            Word #{idx + 1} ({w.direction === 'H' ? 'Horizontal →' : 'Vertical ↓'})
                          </div>
                          <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                            {w.length} letters • {w.category}
                          </div>
                        </span>
                      </span>
                      {done ? (
                        <CheckCircle2 size={16} className="text-green" />
                      ) : (
                        <span
                          title="Get Hint (-10 Coins)"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedWordId(w.id);
                            setSelectedCell({ row: w.startRow, col: w.startCol });
                            requestWordHint(w.id);
                          }}
                          style={{
                            padding: '4px 7px',
                            borderRadius: 8,
                            background: 'rgba(255,202,87,0.14)',
                            border: '1px solid rgba(255,202,87,0.45)',
                            color: 'var(--neon-gold)',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                          }}
                        >
                          💡
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {playMode === 'multiplayer' && mpRoom && (
              <div className="neon-card neon-card-magenta" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3 className="font-display text-gold" style={{ fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Trophy size={16} /> LIVE RACE PROGRESS
                  </h3>
                  <button
                    className="btn-ghost"
                    style={{ padding: '4px 8px', fontSize: '0.7rem', borderColor: 'rgba(255,82,104,0.6)', color: '#ff8a9b' }}
                    onClick={() => {
                      setMpRoom(null);
                      setBoard(null);
                    }}
                  >
                    ← Leave
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {mpRoom.players?.map((p: any) => {
                    const pct = p.progressPct ?? 0;
                    const barColor =
                      pct >= 70
                        ? 'linear-gradient(90deg, #29E68C, #16A34A)'
                        : pct >= 35
                        ? 'linear-gradient(90deg, #FFCA57, #F59E0B)'
                        : 'linear-gradient(90deg, #FF5268, #DC2626)';
                    const pctColor = pct >= 70 ? 'var(--neon-green)' : pct >= 35 ? 'var(--neon-gold)' : 'var(--neon-red)';
                    return (
                      <div key={p.userId} style={{ padding: 10, borderRadius: 10, background: 'rgba(9,11,26,0.7)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 4 }}>
                          <strong>{p.displayName}</strong>
                          <span className="font-display" style={{ color: pctColor }}>{pct}%</span>
                        </div>
                        <div style={{ height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.max(4, pct)}%`, height: '100%', background: barColor, transition: 'width 0.3s ease' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
