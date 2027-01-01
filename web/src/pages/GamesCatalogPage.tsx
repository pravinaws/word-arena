import React, { useState } from 'react';
import { ArrowLeft, Clock, Info, Play, Trophy, Users } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface GameCardSpec {
  id: string;
  title: string;
  players: string;
  difficulty: string;
  duration: string;
  liveCount: number;
  description: string;
  instructions: string;
  tileClass: 'tile-gold' | 'tile-blue' | 'tile-purple' | 'tile-green';
  icon: string;
  targetTab: 'puzzle' | 'multiplayer' | 'crossword' | 'chain' | 'missing';
}

const TEN_GAME_MODES: GameCardSpec[] = [
  {
    id: 'picture-puzzle',
    title: 'Crossword Arena',
    players: '1–10 Players',
    difficulty: 'Hard → Mythic',
    duration: 'Play Until Solved',
    liveCount: 248,
    description: 'Auto-generated interconnected crosswords from 18,600+ words with coin prize pools.',
    instructions: 'Solve intersecting horizontal and vertical words — first player to match wins the prize pool.',
    tileClass: 'tile-gold',
    icon: '🎨',
    targetTab: 'crossword',
  },
  {
    id: 'word-rush',
    title: 'Word Rush',
    players: '1–10 Players',
    difficulty: 'Hard → Immortal',
    duration: '90s',
    liveCount: 312,
    description: 'Unscramble glowing neon letter tiles faster than live opponents across 10,000 levels.',
    instructions: 'Tap scrambled tiles in order before the countdown hits zero. Faster answers earn streak bonuses.',
    tileClass: 'tile-purple',
    icon: '⚡',
    targetTab: 'puzzle',
  },
  {
    id: 'word-chain',
    title: 'Word Chain',
    players: '1–6 Players',
    difficulty: 'Hard',
    duration: '2 min',
    liveCount: 118,
    description: 'Start your word with the last letter of the previous word to build an unstoppable chain.',
    instructions: 'Look at the highlighted final letter of the active word and submit a valid word starting with that letter.',
    tileClass: 'tile-blue',
    icon: '🔗',
    targetTab: 'chain',
  },
  {
    id: 'missing-letter',
    title: 'Missing Letter',
    players: '1 Player',
    difficulty: 'Medium → Hard',
    duration: '60s',
    liveCount: 94,
    description: 'Fill the glowing missing neon letter to complete words and stack combo points.',
    instructions: 'Pick the right missing letter to complete each word and build a combo streak.',
    tileClass: 'tile-green',
    icon: '🧩',
    targetTab: 'missing',
  },
  {
    id: 'speed-battle',
    title: 'Speed Battle',
    players: '3–10 Players',
    difficulty: 'Pro',
    duration: 'Live Race',
    liveCount: 176,
    description: 'Head-to-head real-time multiplayer race with live opponent progress bars and coin pots.',
    instructions: 'Create or join a live lobby and solve the synchronized crossword board first to claim the prize.',
    tileClass: 'tile-blue',
    icon: '🚀',
    targetTab: 'multiplayer',
  },
  {
    id: 'mystery-word',
    title: 'Mystery Word',
    players: '1 Player',
    difficulty: 'Hard',
    duration: '2 min',
    liveCount: 88,
    description: 'Deduce the hidden neon word using progressive clues and anagram letter banks.',
    instructions: 'Read the clue, inspect the letter slots, and solve with minimal hints for maximum score.',
    tileClass: 'tile-purple',
    icon: '🔍',
    targetTab: 'puzzle',
  },
  {
    id: 'daily-brain-test',
    title: 'Daily Brain Test',
    players: '1 Player',
    difficulty: 'Medium',
    duration: '60s',
    liveCount: 224,
    description: 'One curated daily word challenge for bonus Coins, XP & daily login streaks.',
    instructions: 'Solve today’s Daily Surge puzzle to keep your daily streak and bonus coins alive.',
    tileClass: 'tile-green',
    icon: '🌟',
    targetTab: 'puzzle',
  },
  {
    id: 'brain-arena',
    title: 'Brain Arena',
    players: '3–10 Players',
    difficulty: 'Hard',
    duration: 'Live Race',
    liveCount: 142,
    description: 'High-stakes vocabulary showdown for Pro Players competing for big coin pots.',
    instructions: 'Enter a Pro Lobby with up to 10 players and finish 1st for maximum coins & gems.',
    tileClass: 'tile-purple',
    icon: '🧠',
    targetTab: 'multiplayer',
  },
  {
    id: 'team-challenge',
    title: 'Team Challenge',
    players: '3–10 Squad',
    difficulty: 'Medium',
    duration: 'Live Race',
    liveCount: 79,
    description: 'Squad up with friends and referral teammates in private invite-code rooms.',
    instructions: 'Host a private room code, share on WhatsApp, and race together.',
    tileClass: 'tile-gold',
    icon: '🛡️',
    targetTab: 'multiplayer',
  },
  {
    id: 'multiplayer-tournament',
    title: 'Multiplayer Tournament',
    players: '3–10 Players',
    difficulty: 'Mythic',
    duration: 'Play Until Solved',
    liveCount: 295,
    description: 'Grandmaster multi-player coin-pot challenge with victory blast podium.',
    instructions: 'Join a high-entry tournament lobby and solve first to win the entire coin prize.',
    tileClass: 'tile-gold',
    icon: '🏆',
    targetTab: 'multiplayer',
  },
];

const MISSING_WORDS = [
  { display: 'N _ O N', missing: 'E', full: 'NEON', options: ['A', 'E', 'I', 'O'], hint: 'Glowing arcade gas' },
  { display: 'A R _ N A', missing: 'E', full: 'ARENA', options: ['E', 'O', 'U', 'A'], hint: 'Multiplayer battleground' },
  { display: 'C Y B _ R', missing: 'E', full: 'CYBER', options: ['A', 'I', 'E', 'U'], hint: 'Futuristic tech theme' },
  { display: 'L A S _ R', missing: 'E', full: 'LASER', options: ['O', 'E', 'I', 'A'], hint: 'Focused light beam' },
  { display: 'G A L _ X Y', missing: 'A', full: 'GALAXY', options: ['A', 'E', 'O', 'U'], hint: 'Billions of stars together' },
  { display: 'P L A _ E T', missing: 'N', full: 'PLANET', options: ['M', 'N', 'R', 'T'], hint: 'Orbits around a star' },
  { display: 'V O L _ A N O', missing: 'C', full: 'VOLCANO', options: ['C', 'K', 'G', 'S'], hint: 'Erupts with glowing lava' },
  { display: 'C R Y _ T A L', missing: 'S', full: 'CRYSTAL', options: ['C', 'S', 'Z', 'T'], hint: 'Sparkling geometric mineral' },
  { display: 'T R O _ H Y', missing: 'P', full: 'TROPHY', options: ['B', 'P', 'F', 'V'], hint: 'Champion prize cup' },
  { display: 'P H O _ N I X', missing: 'E', full: 'PHOENIX', options: ['A', 'E', 'I', 'O'], hint: 'Mythical fire bird' },
];

export function GamesCatalogPage({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const [infoGame, setInfoGame] = useState<GameCardSpec | null>(null);
  const [miniMode, setMiniMode] = useState<'none' | 'chain' | 'missing'>('none');

  // Word Chain live mini-mode
  const [chainWords, setChainWords] = useState<string[]>(['NEON']);
  const [chainInput, setChainInput] = useState('');
  const [chainMsg, setChainMsg] = useState('');

  // Missing Letter live mini-mode
  const [mIdx, setMIdx] = useState(0);
  const [mScore, setMScore] = useState(0);
  const [mStreak, setMStreak] = useState(0);
  const [mMsg, setMMsg] = useState('');

  const lastWord = chainWords[chainWords.length - 1];
  const requiredLetter = lastWord[lastWord.length - 1];

  const submitChainWord = (e: React.FormEvent) => {
    e.preventDefault();
    const w = chainInput.trim().toUpperCase();
    if (w.length < 3 || !/^[A-Z]+$/.test(w)) {
      soundEngine.wrong();
      setChainMsg('Enter a valid word (min 3 letters).');
      return;
    }
    if (!w.startsWith(requiredLetter)) {
      soundEngine.wrong();
      setChainMsg(`Word must start with "${requiredLetter}"!`);
      return;
    }
    if (chainWords.includes(w)) {
      soundEngine.wrong();
      setChainMsg('Word already used in this chain!');
      return;
    }
    soundEngine.correct();
    setChainWords((prev) => [...prev, w]);
    setChainInput('');
    setChainMsg(`Chain +1! Next word must start with "${w[w.length - 1]}".`);
  };

  const launchGame = (g: GameCardSpec) => {
    soundEngine.click();
    if (g.targetTab === 'chain' || g.targetTab === 'missing') {
      setMiniMode(g.targetTab);
      setChainMsg('');
      setMMsg('');
    } else {
      onNavigate(g.targetTab);
    }
  };

  const curMissing = MISSING_WORDS[mIdx % MISSING_WORDS.length];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* FULL-SCREEN CENTER-ALIGNED WORD CHAIN ARENA */}
      {miniMode === 'chain' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'radial-gradient(circle at 50% 20%, rgba(54,229,255,0.2), rgba(119,59,255,0.16) 45%, #070916 85%)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '20px 24px 28px',
            overflowY: 'auto',
          }}
        >
          <div style={{ maxWidth: 760, width: '100%', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="btn-ghost" onClick={() => setMiniMode('none')}>
              <ArrowLeft size={15} /> Exit Arena
            </button>
            <div className="font-display text-cyan" style={{ fontSize: '1.15rem' }}>🔗 WORD CHAIN ARENA</div>
            <span className="badge-pill" style={{ background: 'rgba(41,230,140,0.18)', color: 'var(--neon-green)', border: '1px solid rgba(41,230,140,0.4)' }}>
              CHAIN: {chainWords.length}
            </span>
          </div>

          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 0' }}>
            <div className="neon-card pulse-glow" style={{ padding: '32px 28px', maxWidth: 660, width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                {chainWords.slice(-8).map((w, i) => (
                  <span key={i} className="badge-pill" style={{ background: 'rgba(54,229,255,0.14)', color: '#fff', fontSize: '0.88rem', padding: '6px 14px' }}>
                    {w.slice(0, -1)}<strong className="text-gold">{w.slice(-1)}</strong>
                  </span>
                ))}
              </div>
              <div>
                <div className="text-muted" style={{ fontSize: '0.85rem', marginBottom: 6 }}>NEXT WORD MUST START WITH</div>
                <div
                  className="font-display text-gold"
                  style={{
                    display: 'inline-flex',
                    width: 68,
                    height: 68,
                    borderRadius: 18,
                    background: 'rgba(255,202,87,0.15)',
                    border: '2px solid var(--neon-gold)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2.2rem',
                    boxShadow: '0 0 28px rgba(255,202,87,0.35)',
                  }}
                >
                  {requiredLetter}
                </div>
              </div>
              <form onSubmit={submitChainWord} style={{ display: 'flex', gap: 10 }}>
                <input
                  className="neon-input"
                  style={{ fontSize: '1.05rem', textAlign: 'center', fontWeight: 700, letterSpacing: '0.08em' }}
                  placeholder={`Type word starting with ${requiredLetter}...`}
                  value={chainInput}
                  onChange={(e) => setChainInput(e.target.value.toUpperCase())}
                  autoFocus
                />
                <button type="submit" className="btn-neon btn-gold shimmer-btn" style={{ padding: '0 24px' }}>
                  Chain →
                </button>
              </form>
              {chainMsg && <div className="text-cyan" style={{ fontWeight: 700, fontSize: '0.9rem' }}>{chainMsg}</div>}
            </div>
          </div>

          <div style={{ textAlign: 'center' }} className="text-muted">
            Score +100 pts per chained word • No duplicate words allowed
          </div>
        </div>
      )}

      {/* FULL-SCREEN CENTER-ALIGNED MISSING LETTER ARENA */}
      {miniMode === 'missing' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'radial-gradient(circle at 50% 20%, rgba(119,59,255,0.24), rgba(41,230,140,0.12) 50%, #070916 88%)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '20px 24px 28px',
            overflowY: 'auto',
          }}
        >
          <div style={{ maxWidth: 760, width: '100%', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="btn-ghost" onClick={() => setMiniMode('none')}>
              <ArrowLeft size={15} /> Exit Arena
            </button>
            <div className="font-display text-cyan" style={{ fontSize: '1.15rem' }}>🧩 MISSING LETTER ARENA</div>
            <span className="badge-pill" style={{ background: 'rgba(255,202,87,0.18)', color: 'var(--neon-gold)', border: '1px solid rgba(255,202,87,0.4)' }}>
              SCORE: {mScore} • {mStreak}x
            </span>
          </div>

          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 0' }}>
            <div className="neon-card pulse-glow" style={{ padding: '36px 28px', maxWidth: 620, width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="badge-pill" style={{ alignSelf: 'center', background: 'rgba(54,229,255,0.14)', color: 'var(--neon-cyan)' }}>
                WORD #{mIdx + 1}
              </div>
              <div className="font-display" style={{ fontSize: '2.8rem', letterSpacing: '0.22em', color: '#fff', textShadow: '0 0 22px rgba(54,229,255,0.4)' }}>
                {curMissing.display}
              </div>
              <p className="text-muted" style={{ fontSize: '0.96rem' }}>
                Hint: <strong style={{ color: '#F2F6FF' }}>{curMissing.hint}</strong>
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
                {curMissing.options.map((opt) => (
                  <button
                    key={opt}
                    className="letter-tile"
                    style={{ width: 62, height: 66, fontSize: '1.5rem' }}
                    onClick={() => {
                      if (opt === curMissing.missing) {
                        soundEngine.correct();
                        setMScore((s) => s + 100);
                        setMStreak((s) => s + 1);
                        setMMsg(`✓ Correct! ${curMissing.full} (+100 pts)`);
                        setMIdx((i) => i + 1);
                      } else {
                        soundEngine.wrong();
                        setMStreak(0);
                        setMMsg('Not that letter — try another!');
                      }
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {mMsg && <div className={mMsg.startsWith('✓') ? 'text-green' : 'text-magenta'} style={{ fontWeight: 800, fontSize: '0.95rem' }}>{mMsg}</div>}
            </div>
          </div>

          <div style={{ textAlign: 'center' }} className="text-muted">
            Tap the glowing missing letter to build your streak!
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="font-display text-cyan" style={{ fontSize: '1.55rem' }}>
            TOP 10 ARENA GAMES
          </h2>
          <p className="text-muted" style={{ fontSize: '0.88rem' }}>
            Choose your battle mode — full-screen solo crosswords, word chains, 1v1 duels, or 10-player coin tournaments.
          </p>
        </div>
        <span className="badge-pill" style={{ background: 'rgba(255,202,87,0.16)', color: 'var(--neon-gold)', border: '1px solid rgba(255,202,87,0.4)' }}>
          <Trophy size={13} /> 18,600+ WORD POOL
        </span>
      </div>

      {/* Instructions Modal */}
      {infoGame && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 900, background: 'rgba(9,11,26,0.84)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={() => setInfoGame(null)}
        >
          <div className="neon-card winner-popup-card" style={{ maxWidth: 420, width: '100%', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-cyan" style={{ marginBottom: 8 }}>{infoGame.icon} {infoGame.title} — How to Play</h3>
            <p className="text-muted" style={{ lineHeight: 1.6, marginBottom: 18 }}>{infoGame.instructions}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setInfoGame(null)}>Close</button>
              <button className="btn-neon btn-gold" style={{ flex: 1 }} onClick={() => { const g = infoGame; setInfoGame(null); launchGame(g); }}>
                Play Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Beautified Equal-Height Top 10 Game Cards */}
      <div className="grid-3">
        {TEN_GAME_MODES.map((g, index) => (
          <div
            key={g.id}
            className="neon-card"
            style={{
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
              minHeight: 246,
            }}
          >
            <div
              className={`game-tile-3d ${g.tileClass}`}
              style={{ padding: '14px 16px', minHeight: 96, height: 'auto' }}
              onClick={() => launchGame(g)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <span style={{ fontSize: '1.85rem', lineHeight: 1 }}>{g.icon}</span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: '0.64rem', fontWeight: 900, padding: '2px 7px', borderRadius: 999, background: 'rgba(9,11,26,0.42)', color: '#42F5A1' }}>
                    ● {g.liveCount}
                  </span>
                  <span className="badge-pill" style={{ background: 'rgba(9,11,26,0.48)', color: '#fff', fontSize: '0.62rem', padding: '2px 7px' }}>
                    {g.difficulty}
                  </span>
                </div>
              </div>
              <div className="font-display" style={{ fontSize: '1.12rem', marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ opacity: 0.72, fontSize: '0.82rem' }}>#{index + 1}</span> {g.title}
              </div>
            </div>

            <p className="text-muted" style={{ fontSize: '0.83rem', lineHeight: 1.48, flex: 1, margin: 0 }}>
              {g.description}
            </p>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Users size={13} className="text-cyan" /> {g.players}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Clock size={13} className="text-gold" /> {g.duration}</span>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-neon shimmer-btn" style={{ flex: 1, padding: '9px 12px', fontSize: '0.82rem' }} onClick={() => launchGame(g)}>
                <Play size={14} /> Play Full Screen
              </button>
              <button className="btn-ghost" style={{ padding: '9px 11px' }} title="Instructions" onClick={() => setInfoGame(g)}>
                <Info size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
