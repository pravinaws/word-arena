import React, { useState } from 'react';
import { Clock, Info, Play, Sparkles, Trophy, Users, Zap } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface GameCardSpec {
  id: string;
  title: string;
  players: string;
  difficulty: string;
  duration: string;
  description: string;
  instructions: string;
  tileClass: 'tile-gold' | 'tile-blue' | 'tile-purple' | 'tile-green';
  icon: string;
  targetTab: 'puzzle' | 'multiplayer' | 'crossword' | 'chain' | 'missing';
}

const TEN_GAME_MODES: GameCardSpec[] = [
  {
    id: 'word-rush',
    title: 'Word Rush',
    players: '1–10 Players',
    difficulty: 'Easy → Immortal',
    duration: '90s',
    description: 'Unscramble glowing neon letter tiles faster than live opponents.',
    instructions: 'Tap scrambled tiles in order before the countdown bar hits zero. Faster answers earn speed + streak bonuses.',
    tileClass: 'tile-gold',
    icon: '⚡',
    targetTab: 'puzzle',
  },
  {
    id: 'word-chain',
    title: 'Word Chain',
    players: '2–6 Players',
    difficulty: 'Medium',
    duration: '2 min',
    description: 'Start your word with the last letter of the previous word to keep the chain alive.',
    instructions: 'Look at the highlighted final letter of the active word and submit a valid word starting with that letter.',
    tileClass: 'tile-blue',
    icon: '🔗',
    targetTab: 'chain',
  },
  {
    id: 'speed-battle',
    title: 'Speed Battle',
    players: '2–10 Players',
    difficulty: 'Medium',
    duration: '60s',
    description: 'Head-to-head real-time sprint with live opponent cards and instant scoreboard.',
    instructions: 'Create or join a live Socket.IO room, toggle Ready, and race through 5 rapid rounds.',
    tileClass: 'tile-purple',
    icon: '🚀',
    targetTab: 'multiplayer',
  },
  {
    id: 'mystery-word',
    title: 'Mystery Word',
    players: '1 Player',
    difficulty: 'Medium',
    duration: '2 min',
    description: 'Deduce the hidden neon word using progressive clues and hints.',
    instructions: 'Read the clue, inspect the letter slots, and solve with minimal hints for maximum score.',
    tileClass: 'tile-green',
    icon: '🔍',
    targetTab: 'puzzle',
  },
  {
    id: 'picture-puzzle',
    title: 'Picture Crossword',
    players: '1–10 Players',
    difficulty: 'Easy → Mythic',
    duration: '90s–260s',
    description: 'Automatically generated interconnected picture-clue crosswords with shared intersections.',
    instructions: 'Identify each picture clue beside the grid, fill intersecting boxes, and race to complete all words.',
    tileClass: 'tile-gold',
    icon: '🎨',
    targetTab: 'crossword',
  },
  {
    id: 'missing-letter',
    title: 'Missing Letter',
    players: '1 Player',
    difficulty: 'Easy',
    duration: '60s',
    description: 'Fill the glowing missing neon letters to complete the word.',
    instructions: 'Pick the right missing letter to complete each word and build a combo streak.',
    tileClass: 'tile-blue',
    icon: '🧩',
    targetTab: 'missing',
  },
  {
    id: 'brain-arena',
    title: 'Brain Arena',
    players: '2–10 Players',
    difficulty: 'Hard',
    duration: '3 min',
    description: 'High-stakes vocabulary showdown for Pro Players.',
    instructions: 'Enter a Pro Lobby with up to 10 players and climb to 1st place for maximum coins & gems.',
    tileClass: 'tile-purple',
    icon: '🧠',
    targetTab: 'multiplayer',
  },
  {
    id: 'daily-brain-test',
    title: 'Daily Brain Test',
    players: '1 Player',
    difficulty: 'Medium',
    duration: '60s',
    description: 'One curated daily word challenge for bonus Coins, XP & streaks.',
    instructions: 'Solve today’s Daily Surge puzzle to keep your daily login & solver streak alive.',
    tileClass: 'tile-green',
    icon: '🌟',
    targetTab: 'puzzle',
  },
  {
    id: 'team-challenge',
    title: 'Team Challenge',
    players: '2v2 – 5v5',
    difficulty: 'Medium',
    duration: '3 min',
    description: 'Squad up with friends and referral teammates for collective scores.',
    instructions: 'Host a private room code, invite your squad, and ready up together.',
    tileClass: 'tile-gold',
    icon: '🛡️',
    targetTab: 'multiplayer',
  },
  {
    id: 'multiplayer-tournament',
    title: 'Multiplayer Tournament',
    players: '2–10 Players',
    difficulty: 'Pro',
    duration: '5 min',
    description: 'Multi-round arena bracket with 3D trophy podium & coin prize pot.',
    instructions: 'Join a 1v1 or 10-player coin-pot room and finish #1 on the podium.',
    tileClass: 'tile-purple',
    icon: '🏆',
    targetTab: 'multiplayer',
  },
];

const MISSING_WORDS = [
  { display: 'N _ O N', missing: 'E', full: 'NEON', options: ['A', 'E', 'I', 'O'], hint: 'Glowing arcade gas' },
  { display: 'A R _ N A', missing: 'E', full: 'ARENA', options: ['E', 'O', 'U', 'A'], hint: 'Multiplayer battleground' },
  { display: 'C Y B _ R', missing: 'E', full: 'CYBER', options: ['A', 'I', 'E', 'U'], hint: 'Futuristic tech theme' },
  { display: 'L A S _ R', missing: 'E', full: 'LASER', options: ['O', 'E', 'I', 'A'], hint: 'Focused light beam' },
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="font-display text-cyan" style={{ fontSize: '1.5rem' }}>
            GAME ARENA CATALOG (10 MODES)
          </h2>
          <p className="text-muted" style={{ fontSize: '0.88rem' }}>
            Choose your battle mode — solo brain sprints, word chains, 1v1 duels, or 10-player tournaments.
          </p>
        </div>
        {miniMode !== 'none' && (
          <button className="btn-ghost" onClick={() => setMiniMode('none')}>
            ← Back to All 10 Games
          </button>
        )}
      </div>

      {/* Inline Playable Word Chain Mode */}
      {miniMode === 'chain' && (
        <div className="neon-card pulse-glow" style={{ padding: 26, maxWidth: 680, margin: '0 auto', width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 className="font-display text-cyan">🔗 WORD CHAIN ARENA</h3>
            <span className="badge-pill" style={{ background: 'rgba(41,230,140,0.18)', color: 'var(--neon-green)' }}>
              CHAIN LENGTH: {chainWords.length}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
            {chainWords.map((w, i) => (
              <span key={i} className="badge-pill" style={{ background: 'rgba(54,229,255,0.14)', color: '#fff', fontSize: '0.82rem', padding: '6px 12px' }}>
                {w.slice(0, -1)}<strong className="text-gold">{w.slice(-1)}</strong>
              </span>
            ))}
          </div>
          <p style={{ marginBottom: 14, fontSize: '0.95rem' }}>
            Next word must start with: <strong className="font-display text-gold" style={{ fontSize: '1.3rem' }}>{requiredLetter}</strong>
          </p>
          <form onSubmit={submitChainWord} style={{ display: 'flex', gap: 10 }}>
            <input
              className="neon-input"
              placeholder={`Type a word starting with ${requiredLetter}...`}
              value={chainInput}
              onChange={(e) => setChainInput(e.target.value.toUpperCase())}
              autoFocus
            />
            <button type="submit" className="btn-neon btn-gold">Chain →</button>
          </form>
          {chainMsg && <div className="text-cyan" style={{ marginTop: 12, fontWeight: 700, fontSize: '0.86rem' }}>{chainMsg}</div>}
        </div>
      )}

      {/* Inline Playable Missing Letter Mode */}
      {miniMode === 'missing' && (
        <div className="neon-card pulse-glow" style={{ padding: 28, maxWidth: 620, margin: '0 auto', width: '100%', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
            <span className="font-display text-cyan">🧩 MISSING LETTER</span>
            <span className="font-display text-gold">SCORE: {mScore}</span>
          </div>
          <div className="font-display" style={{ fontSize: '2.3rem', letterSpacing: '0.2em', marginBottom: 10 }}>
            {curMissing.display}
          </div>
          <p className="text-muted" style={{ marginBottom: 20 }}>Hint: {curMissing.hint}</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginBottom: 18 }}>
            {curMissing.options.map((opt) => (
              <button
                key={opt}
                className="letter-tile"
                onClick={() => {
                  if (opt === curMissing.missing) {
                    soundEngine.correct();
                    setMScore((s) => s + 100);
                    setMMsg(`Correct! ${curMissing.full} (+100 pts)`);
                    setMIdx((i) => i + 1);
                  } else {
                    soundEngine.wrong();
                    setMMsg('Not that letter — try another!');
                  }
                }}
              >
                {opt}
              </button>
            ))}
          </div>
          {mMsg && <div className="text-green" style={{ fontWeight: 700 }}>{mMsg}</div>}
        </div>
      )}

      {/* Instructions Modal */}
      {infoGame && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 900, background: 'rgba(9,11,26,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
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

      {/* 10 Animated 3D Game Mode Cards */}
      <div className="grid-3">
        {TEN_GAME_MODES.map((g) => (
          <div key={g.id} className="neon-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className={`game-tile-3d ${g.tileClass}`} style={{ padding: '14px 16px' }} onClick={() => launchGame(g)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.8rem' }}>{g.icon}</span>
                <span className="badge-pill" style={{ background: 'rgba(9,11,26,0.45)', color: '#fff', fontSize: '0.66rem' }}>
                  {g.difficulty}
                </span>
              </div>
              <div className="font-display" style={{ fontSize: '1.08rem', marginTop: 8 }}>{g.title}</div>
            </div>

            <p className="text-muted" style={{ fontSize: '0.82rem', lineHeight: 1.5, flex: 1 }}>{g.description}</p>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Users size={13} /> {g.players}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={13} /> {g.duration}</span>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-neon" style={{ flex: 1, padding: '8px 12px', fontSize: '0.8rem' }} onClick={() => launchGame(g)}>
                <Play size={14} /> Play
              </button>
              <button className="btn-ghost" style={{ padding: '8px 10px' }} title="Instructions" onClick={() => setInfoGame(g)}>
                <Info size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
