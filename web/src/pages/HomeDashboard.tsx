import React, { useEffect, useState } from 'react';
import {
  Clock,
  Coins,
  Flame,
  Gamepad2,
  Gift,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';
import { WinnerPopup, WinnerPopupData } from '../components/WinnerPopup';
import { LevelChainGrid } from '../components/LevelChainGrid';

export function HomeDashboard({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { user, refreshUser } = useAuth();
  const [games, setGames] = useState<any[]>([]);
  const [openMatches, setOpenMatches] = useState<any[]>([]);
  const [recentWinners, setRecentWinners] = useState<any[]>([]);
  const [stageMap, setStageMap] = useState<any>(null);
  const [stagePuzzle, setStagePuzzle] = useState<any>(null);
  const [stageSelected, setStageSelected] = useState<number[]>([]);
  const [stageFeedback, setStageFeedback] = useState<string>('');
  const [lockedToast, setLockedToast] = useState<string>('');
  const [winnerPopup, setWinnerPopup] = useState<WinnerPopupData | null>(null);
  const [networkRooms, setNetworkRooms] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [challengeFee, setChallengeFee] = useState(100);
  const [challengeMsg, setChallengeMsg] = useState('');

  const loadHomeData = () => {
    apiRequest('/games').then(setGames).catch(() => {});
    apiRequest('/matches').then(setOpenMatches).catch(() => {});
    apiRequest('/leaderboard/recent-winners')
      .then((d) => setRecentWinners(d.winners || []))
      .catch(() => {});
    apiRequest('/users/search?q=').then(setSearchResults).catch(() => {});
    apiRequest('/stages/map').then(setStageMap).catch(() => {});
    apiRequest('/referrals/rooms').then(setNetworkRooms).catch(() => {});
  };

  useEffect(() => {
    refreshUser();
    loadHomeData();
  }, []);

  const openCurrentStagePuzzle = async () => {
    soundEngine.click();
    setStageFeedback('');
    setStageSelected([]);
    try {
      const p = await apiRequest('/stages/current');
      setStagePuzzle(p);
    } catch (err: any) {
      setStageFeedback(err.message || 'Could not load stage');
    }
  };

  const stageLetters = stagePuzzle ? stagePuzzle.scrambled.split('') : [];
  const stageBuiltWord = stageSelected.map((i) => stageLetters[i]).join('');

  const submitStageAnswer = async () => {
    if (!stagePuzzle || !stageBuiltWord) return;
    try {
      const res = await apiRequest('/stages/solve', {
        method: 'POST',
        body: JSON.stringify({ answer: stageBuiltWord }),
      });
      if (!res.correct) {
        soundEngine.wrong();
        setStageFeedback(res.message || 'Try again!');
        return;
      }
      soundEngine.victory();
      setWinnerPopup({
        winnerName: res.winnerName || user?.displayName || 'Player',
        subtitle: `Cleared Level ${res.clearedStage} (${res.word}) in ${res.completionSec}s / ${res.timerSec}s • +${res.baseCoins} Base + ${res.speedBonusCoins} Speed Bonus Coins!`,
        coinsAwarded: res.coinsAwarded,
        gemsAwarded: res.gemsAwarded,
        xpAwarded: res.xpAwarded,
        gloryMilestone: res.gloryMilestone,
        trophyNumber: res.trophyNumber,
      });
      setStageFeedback(
        res.earnedTrophy
          ? `🏆 TROPHY #${res.trophyNumber} UNLOCKED! Cleared Stage ${res.clearedStage} (${res.word})! +${res.coinsAwarded} Coins & +${res.gemsAwarded} Gems!`
          : res.gloryMilestone
          ? `✨ 10th STEP GLORY! Cleared Stage ${res.clearedStage} (${res.word})! +${res.coinsAwarded} Coins & +${res.gemsAwarded} Gems!`
          : `Stage ${res.clearedStage} Cleared (${res.word})! +${res.coinsAwarded} Coins & +1 Gem → Advancing to Stage ${res.nextStage}`,
      );
      setStageSelected([]);
      await refreshUser();
      const [newMap, nextPuz] = await Promise.all([
        apiRequest('/stages/map'),
        apiRequest('/stages/current'),
      ]);
      setStageMap(newMap);
      setStagePuzzle(nextPuz);
    } catch (err: any) {
      setStageFeedback(err.message);
    }
  };

  const quickBuyLifeWithGems = async () => {
    try {
      await apiRequest('/wallet/buy-chances', {
        method: 'POST',
        body: JSON.stringify({ option: 'gems_1' }),
      });
      soundEngine.correct();
      await refreshUser();
      setStageFeedback('Used 10 Gems → +1 New Life added! Keep playing!');
    } catch (err: any) {
      soundEngine.wrong();
      setStageFeedback(err.message || 'Need 10 Gems — buy more in Pro Wallet!');
    }
  };

  const hostNetworkRoom = async () => {
    try {
      const res = await apiRequest('/matches', {
        method: 'POST',
        body: JSON.stringify({ matchMode: 'multiplayer', maxPlayers: 6, entryFeeCoins: 50, totalRounds: 5 }),
      });
      soundEngine.correct();
      await refreshUser();
      setChallengeMsg(`Hosted Referral Network Room ${res.match.roomCode} (50 Coins entry). Share code with your referral squad!`);
      loadHomeData();
    } catch (err: any) {
      soundEngine.wrong();
      setChallengeMsg(err.message || 'Could not host network room');
    }
  };

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    try {
      const list = await apiRequest(`/users/search?q=${encodeURIComponent(q)}`);
      setSearchResults(list);
    } catch {
      // ignore
    }
  };

  const challengePlayer = async (target: any) => {
    setChallengeMsg('');
    try {
      const res = await apiRequest('/matches', {
        method: 'POST',
        body: JSON.stringify({
          matchMode: '1v1',
          maxPlayers: 2,
          entryFeeCoins: challengeFee,
          invitedUserId: target.userId,
          totalRounds: 5,
        }),
      });
      soundEngine.correct();
      await refreshUser();
      setChallengeMsg(
        `1v1 Pro Duel Room ${res.match.roomCode} created vs ${target.displayName} (Entry: ${challengeFee} Coins • Winner takes ${Math.round(challengeFee * 2 * 0.9)} Coins)! Go to Arena tab to join/start.`,
      );
      apiRequest('/matches').then(setOpenMatches).catch(() => {});
    } catch (err: any) {
      soundEngine.wrong();
      setChallengeMsg(err.message || 'Could not create 1v1 match');
    }
  };

  if (!user) return null;
  const levelProgress = Math.min(100, Math.round(((user.xp % 300) / 300) * 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <WinnerPopup data={winnerPopup} onClose={() => setWinnerPopup(null)} />
      {/* Hero Neon Banner */}
      <div
        className="neon-card pulse-glow"
        style={{
          padding: 26,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
        }}
      >
        <div>
          <div className="badge-pill" style={{ background: 'rgba(34,243,163,0.14)', color: 'var(--neon-green)', marginBottom: 10 }}>
            <Zap size={12} /> 1v1 Pro Duels • ₹1 = 10 Coins • 25 Coins / Referral
          </div>
          <h2 className="font-display" style={{ fontSize: '1.65rem', marginBottom: 6 }}>
            Welcome back, <span className="text-cyan">{user.displayName}</span>
          </h2>
          <p className="text-muted" style={{ maxWidth: 480, fontSize: '0.84rem' }}>
            Play solo levels 1–10,000 or race live multiplayer crosswords to win 70% prize pools.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
            <button className="btn-neon btn-gold" onClick={() => onNavigate('crossword')}>
              <Sparkles size={16} /> Play Picture Crossword →
            </button>
            <button className="btn-ghost" onClick={() => onNavigate('puzzle')}>
              Daily Surge
            </button>
          </div>
        </div>

        <div className="neon-card" style={{ padding: 18, minWidth: 260, background: 'rgba(6,10,24,0.65)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span className="font-display text-cyan">PRO LVL {user.level}</span>
            <span className="text-muted" style={{ fontSize: '0.85rem' }}>{user.xp} XP</span>
          </div>
          <div style={{ height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginBottom: 12 }}>
            <div
              style={{
                width: `${levelProgress}%`,
                height: '100%',
                background: 'linear-gradient(90deg, var(--neon-cyan), var(--neon-magenta))',
                borderRadius: 999,
              }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
            <span className="text-gold" style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
              <Coins size={16} /> {user.coinBalance.toLocaleString()} Coins (₹{(user.coinBalance / 10).toFixed(1)})
            </span>
          </div>
          <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: 6 }}>
            Your ID: <strong className="text-cyan">WRA-{user.id.slice(0, 6).toUpperCase()}</strong> • Ref: <strong className="text-magenta">{user.referralCode}</strong>
          </div>
        </div>
      </div>

      {/* Animated Coin-Earning Live Lobby Feature Card */}
      <button
        type="button"
        onClick={() => {
          soundEngine.coinEarn();
          onNavigate('multiplayer');
        }}
        style={{
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          borderRadius: 22,
          padding: '20px 24px',
          textAlign: 'left',
          cursor: 'pointer',
          minHeight: 192,
          padding: '26px 28px',
          borderRadius: 24,
          background:
            'radial-gradient(circle at 82% 18%, rgba(255,202,87,0.34), transparent 46%), radial-gradient(circle at 12% 85%, rgba(54,229,255,0.28), transparent 50%), linear-gradient(135deg, #161E54, #4C1D95 52%, #0F5E59)',
          border: '2px solid #FFCA57',
          boxShadow: '0 16px 40px rgba(255, 202, 87, 0.3), inset 0 2px 0 rgba(255,255,255,0.32)',
          color: '#fff',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        {[
          { left: '6%', delay: '0s', icon: '🎈', size: '1.8rem' },
          { left: '18%', delay: '0.8s', icon: '🪙', size: '1.4rem' },
          { left: '32%', delay: '0.35s', icon: '🎈', size: '1.65rem' },
          { left: '48%', delay: '1.2s', icon: '🏆', size: '1.45rem' },
          { left: '64%', delay: '0.2s', icon: '🎈', size: '1.85rem' },
          { left: '78%', delay: '1.0s', icon: '💎', size: '1.45rem' },
          { left: '90%', delay: '0.55s', icon: '🪙', size: '1.45rem' },
        ].map((b, idx) => (
          <span
            key={`web-lob-balloon-${idx}`}
            className="balloon-float"
            style={{
              left: b.left,
              bottom: -6,
              animationDelay: b.delay,
              fontSize: b.size,
              filter: 'drop-shadow(0 0 12px rgba(255,202,87,0.85))',
            }}
          >
            {b.icon}
          </span>
        ))}
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span
            className="badge-pill"
            style={{
              background: 'rgba(9, 11, 26, 0.65)',
              border: '1px solid rgba(41, 230, 140, 0.65)',
              color: '#29E68C',
              fontSize: '0.74rem',
              padding: '5px 12px',
            }}
          >
            <span className="live-pulse-dot" /> {openMatches.length || 5} LIVE MULTIPLAYER LOBBIES OPEN
          </span>
          <span
            className="badge-pill"
            style={{
              background: 'rgba(255, 202, 87, 0.22)',
              border: '1px solid rgba(255, 202, 87, 0.65)',
              color: '#FFCA57',
              fontSize: '0.72rem',
            }}
          >
            🏆 PLAY UNTIL SOLVED • INSTANT PAYOUT
          </span>
        </div>

        <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div className="font-display" style={{ fontSize: '1.65rem', margin: '2px 0 6px', textShadow: '0 2px 14px rgba(0,0,0,0.55)' }}>
              ENTER LIVE LOBBY &amp; WIN COINS
            </div>
            <div style={{ fontSize: '0.9rem', color: '#E2ECFF', fontWeight: 600 }}>
              3–10 Live Players • Custom Entry up to 5,00,000 Coins • 18,600+ Non-Repeating Words
            </div>
          </div>
          <span className="btn-neon btn-gold shimmer-btn" style={{ pointerEvents: 'none', padding: '12px 22px', fontSize: '0.95rem' }}>
            Enter Live Lobby →
          </span>
        </div>
      </button>

      {/* 4 Unique Gaming-Style 3D Mode Cards with Textured Backgrounds & Watermarks */}
      <div className="grid-4">
        {[
          {
            id: 'crossword',
            icon: '🎨',
            title: 'Crossword',
            desc: 'Live Solo & MP Boards',
            tag: '18K+ WORDS',
            tile: 'tile-gold',
            bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.38), transparent 48%), linear-gradient(155deg, #FFD66B, #F59E0B 62%, #B45309)',
          },
          {
            id: 'games',
            icon: '🎮',
            title: 'All 10 Games',
            desc: 'Chain • Rush • Missing',
            tag: 'TOP 10',
            tile: 'tile-purple',
            bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.28), transparent 48%), linear-gradient(155deg, #A78BFA, #773BFF 62%, #4C1D95)',
          },
          {
            id: 'multiplayer',
            icon: '👑',
            title: 'Arena Lobby',
            desc: '3–10 & 1v1 Matches',
            tag: `${openMatches.length || 5} LIVE`,
            tile: 'tile-blue',
            bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.3), transparent 48%), linear-gradient(155deg, #36E5FF, #2563EB 62%, #1E3A8A)',
          },
          {
            id: 'leaderboard',
            icon: '🏆',
            title: 'Daily Ranks',
            desc: 'Live Top Podium',
            tag: 'INDIA',
            tile: 'tile-green',
            bg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.3), transparent 48%), linear-gradient(155deg, #42F5A1, #16A34A 62%, #14532D)',
          },
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            className={`game-tile-3d ${card.tile} gaming-card-texture`}
            style={{
              padding: '18px 18px',
              minHeight: 122,
              background: card.bg,
              position: 'relative',
              overflow: 'hidden',
            }}
            onClick={() => {
              soundEngine.click();
              onNavigate(card.id);
            }}
          >
            <span
              style={{
                position: 'absolute',
                right: -6,
                bottom: -12,
                fontSize: '4.2rem',
                opacity: 0.18,
                pointerEvents: 'none',
                transform: 'rotate(-10deg)',
              }}
            >
              {card.icon}
            </span>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', position: 'relative', zIndex: 2 }}>
              <span style={{ fontSize: '2rem', lineHeight: 1 }}>{card.icon}</span>
              <span style={{ fontSize: '0.64rem', fontWeight: 900, padding: '3px 8px', borderRadius: 999, background: 'rgba(9,11,26,0.4)', color: '#fff' }}>
                {card.tag}
              </span>
            </div>
            <div style={{ position: 'relative', zIndex: 2, marginTop: 10 }}>
              <div className="font-display" style={{ fontSize: '1.08rem' }}>{card.title}</div>
              <div style={{ fontSize: '0.78rem', opacity: 0.92, marginTop: 2, fontWeight: 700 }}>{card.desc}</div>
            </div>
          </button>
        ))}
      </div>

      {/* 10,000-Level Progressive Stage Chain (Every 100 Levels = Harder Tier + Trophy Milestone) */}
      {stageMap && (
        <div className="neon-card pulse-glow" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
            <div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className="badge-pill" style={{ background: 'rgba(0,245,255,0.16)', color: 'var(--neon-cyan)' }}>
                  MY CURRENT STEP: LEVEL {stageMap.currentStage} / {stageMap.maxStage.toLocaleString()}
                </span>
                <span className="badge-pill" style={{ background: 'rgba(34,243,163,0.16)', color: 'var(--neon-green)' }}>
                  ● {stageMap.livePlayersOnCurrentStep} LIVE ON THIS STEP
                </span>
                <span className="badge-pill" style={{ background: 'rgba(255,209,102,0.18)', color: 'var(--neon-gold)' }}>
                  🏆 {stageMap.trophies} / {stageMap.maxTrophies} TROPHIES
                </span>
              </div>
              <h3 className="font-display" style={{ fontSize: '1.15rem' }}>
                LEVEL CHAIN — Tier {stageMap.currentTier.tierIndex}: <span className="text-magenta">{stageMap.currentTier.tierName}</span> ({stageMap.currentTier.difficulty.toUpperCase()})
              </h3>
              <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: 3 }}>
                Starts Easy at Level 1 → gets harder every 100 levels up to 10,000. Next Trophy #{stageMap.nextTrophyMilestone.trophyNumber} at <strong>Level {stageMap.nextTrophyMilestone.stage}</strong> ({stageMap.nextTrophyMilestone.stepsRemaining} steps away • +250 Coins &amp; +10 Gems).
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn-neon" onClick={quickBuyLifeWithGems}>
                <Zap size={15} /> +1 New Life (10 Gems)
              </button>
              <button className="btn-neon btn-magenta" onClick={openCurrentStagePuzzle}>
                <Sparkles size={16} /> Play My Current Step (Lvl {stageMap.currentStage})
              </button>
            </div>
          </div>

          {/* Shared 3D Glossy SVG Level Chain Grid (Won Flag, Play Orb, Locked Padlock, Trophy Shield) */}
          <LevelChainGrid stageMap={stageMap} onPlayCurrent={openCurrentStagePuzzle} />

          {/* Inline Playable Current Stage Word Puzzle */}
          {stagePuzzle && (
            <div
              style={{
                marginTop: 16,
                padding: 20,
                borderRadius: 16,
                background: 'rgba(6,10,24,0.85)',
                border: '1px solid rgba(255,46,151,0.45)',
                textAlign: 'center',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="font-display text-cyan" style={{ fontSize: '0.92rem' }}>
                  STAGE {stagePuzzle.stage} • {stagePuzzle.tierName} (+{stagePuzzle.coinReward} Coins)
                </span>
                <button className="btn-ghost" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => setStagePuzzle(null)}>
                  Close
                </button>
              </div>
              <div style={{ marginBottom: 14, color: '#dbe7ff' }}>
                <strong>Hint:</strong> {stagePuzzle.hint} <span className="text-muted">({stagePuzzle.category})</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {stageLetters.map((_: string, i: number) => (
                  <div key={i} className={`answer-slot ${stageBuiltWord[i] ? 'filled' : ''}`} style={{ width: 44, height: 48, fontSize: '1.15rem' }}>
                    {stageBuiltWord[i] || ''}
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {stageLetters.map((ch: string, i: number) => {
                  const used = stageSelected.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={used}
                      className={`letter-tile ${used ? 'used' : ''}`}
                      style={{ width: 48, height: 50, fontSize: '1.2rem' }}
                      onClick={() => {
                        soundEngine.click();
                        setStageSelected((p) => [...p, i]);
                      }}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                <button className="btn-ghost" onClick={() => setStageSelected([])}>Clear</button>
                <button
                  className="btn-neon btn-magenta"
                  disabled={stageBuiltWord.length !== stageLetters.length}
                  onClick={submitStageAnswer}
                >
                  Submit Stage {stagePuzzle.stage}
                </button>
              </div>
              {stageFeedback && (
                <div style={{ marginTop: 12, color: 'var(--neon-green)', fontWeight: 700, fontSize: '0.88rem' }}>
                  {stageFeedback}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Network Referral Rooms */}
      <div className="neon-card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h3 className="font-display text-cyan" style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={19} /> NETWORK REFERRAL ROOMS
            </h3>
            <p className="text-muted" style={{ fontSize: '0.82rem' }}>
              Your Referral Squad Code: <strong className="text-magenta">{networkRooms?.myReferralCode ?? user.referralCode}</strong> • Network Size: <strong>{networkRooms?.networkSize ?? 0}</strong> • +25 Coins per referral!
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-neon" style={{ padding: '7px 13px', fontSize: '0.8rem' }} onClick={hostNetworkRoom}>
              + Host Network Room (50C)
            </button>
            <button className="btn-ghost" style={{ padding: '7px 12px', fontSize: '0.8rem' }} onClick={() => onNavigate('rewards')}>
              Invite Friends
            </button>
          </div>
        </div>

        {!networkRooms?.rooms?.length ? (
          <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center', fontSize: '0.86rem' }}>
            No live referral squad rooms yet — click <strong>Host Network Room</strong> to start one for your referral network!
          </div>
        ) : (
          <div className="grid-3">
            {networkRooms.rooms.map((r: any) => (
              <div
                key={r.id}
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: 'rgba(6,10,24,0.72)',
                  border: r.isNetworkSquad ? '1px solid var(--neon-cyan)' : '1px solid rgba(255,255,255,0.12)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span className="font-display text-cyan">{r.roomCode}</span>
                  {r.isNetworkSquad && (
                    <span className="badge-pill" style={{ background: 'rgba(0,245,255,0.16)', color: 'var(--neon-cyan)', fontSize: '0.65rem' }}>
                      MY SQUAD
                    </span>
                  )}
                </div>
                <div className="text-muted" style={{ fontSize: '0.78rem', marginBottom: 10 }}>
                  Host: <strong>@{r.hostUsername}</strong> • {r.playerCount}/{r.maxPlayers} live • Entry: {r.entryFeeCoins > 0 ? `${r.entryFeeCoins}C` : '1 ⚡'}
                </div>
                <button className="btn-neon" style={{ width: '100%', padding: '7px 10px', fontSize: '0.78rem' }} onClick={() => onNavigate('multiplayer')}>
                  Join Squad Room
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 1v1 Search by User ID & Challenge Pro Player */}
      <div className="neon-card neon-card-magenta" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <h3 className="font-display text-magenta" style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Swords size={19} /> 1-on-1 Pro Player Challenge (Search by User ID or Username)
            </h3>
            <p className="text-muted" style={{ fontSize: '0.82rem' }}>
              Both players pay the Coin Entry Fee → Winner gets 90% of the pot (10% platform margin).
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="text-muted" style={{ fontSize: '0.8rem' }}>Entry Fee:</span>
            {[50, 100, 250, 500].map((fee) => (
              <button
                key={fee}
                className={challengeFee === fee ? 'btn-neon' : 'btn-ghost'}
                style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                onClick={() => setChallengeFee(fee)}
              >
                {fee} C
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              id="search-player-userid"
              name="searchPlayer"
              className="neon-input"
              placeholder="Search Pro Player by Username, User ID, or Referral Code (e.g. blaze, nova)..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
          <button className="btn-neon" onClick={() => handleSearch(searchQuery)}>
            <Search size={16} /> Search
          </button>
        </div>

        {challengeMsg && (
          <div style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 10, background: 'rgba(0,245,255,0.12)', color: 'var(--neon-cyan)', fontSize: '0.86rem', fontWeight: 600 }}>
            {challengeMsg}
          </div>
        )}

        <div className="grid-3">
          {searchResults.slice(0, 6).map((p) => (
            <div
              key={p.userId}
              style={{
                padding: 14,
                borderRadius: 14,
                background: 'rgba(6,10,24,0.7)',
                border: '1px solid rgba(255,46,151,0.28)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{p.displayName}</div>
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  @{p.username} • {p.shortId} • LVL {p.level}
                </div>
              </div>
              <button
                className="btn-neon btn-magenta"
                style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                onClick={() => challengePlayer(p)}
              >
                1v1 ({challengeFee}C)
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Live Last 1 Hour Winners (Masked Names & Masked User IDs) */}
      <div className="neon-card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h3 className="font-display text-gold" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={19} /> LIVE WINNERS — LAST 1 HOUR
          </h3>
          <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => onNavigate('leaderboard')}>
            Full Leaderboard →
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                <th style={{ padding: '10px 12px' }}>Winner</th>
                <th style={{ padding: '10px 12px' }}>Player ID</th>
                <th style={{ padding: '10px 12px' }}>Game Mode</th>
                <th style={{ padding: '10px 12px' }}>Prize Won</th>
                <th style={{ padding: '10px 12px' }}>Time</th>
              </tr>
            </thead>
            <tbody>
              {recentWinners.map((w) => (
                <tr key={w.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '11px 12px', fontWeight: 700, color: '#fff' }}>{w.maskedName}</td>
                  <td className="font-display text-cyan" style={{ padding: '11px 12px', fontSize: '0.82rem' }}>{w.maskedUserId}</td>
                  <td style={{ padding: '11px 12px' }}>
                    <span className="badge-pill" style={{ background: 'rgba(155,92,255,0.2)', color: '#d7beff' }}>
                      {w.gameMode}
                    </span>
                  </td>
                  <td className="text-gold" style={{ padding: '11px 12px', fontWeight: 800 }}>
                    +{w.prizeCoins} Coins <span className="text-green" style={{ fontSize: '0.8rem' }}>(₹{w.prizeInr})</span>
                  </td>
                  <td className="text-muted" style={{ padding: '11px 12px', fontSize: '0.82rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={13} /> {w.minutesAgo}m ago
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid-4">
        <div className="neon-card" style={{ padding: 18 }}>
          <div className="text-muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>Coin Wallet</div>
          <div className="font-display text-gold" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Coins size={21} /> {user.coinBalance}
          </div>
        </div>
        <div className="neon-card" style={{ padding: 18 }}>
          <div className="text-muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>Arena Matches</div>
          <div className="font-display text-cyan" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gamepad2 size={21} /> {user.totalMatches ?? 0}
          </div>
        </div>
        <div className="neon-card" style={{ padding: 18 }}>
          <div className="text-muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>Total Victories</div>
          <div className="font-display text-magenta" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Trophy size={21} /> {user.totalWins ?? 0}
          </div>
        </div>
        <div className="neon-card" style={{ padding: 18 }}>
          <div className="text-muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>Best Streak</div>
          <div className="font-display text-green" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={21} /> {user.bestStreak ?? 0}x
          </div>
        </div>
      </div>

      {/* Game Modes + Active Rooms */}
      <div className="grid-2">
        <div className="neon-card" style={{ padding: 22 }}>
          <h3 className="font-display" style={{ fontSize: '1.05rem', marginBottom: 14 }}>Game Modes</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {games.map((g) => (
              <div
                key={g.id}
                style={{
                  padding: 13,
                  borderRadius: 12,
                  background: 'rgba(6, 10, 24, 0.65)',
                  border: '1px solid rgba(0,245,255,0.18)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 3 }}>{g.name}</div>
                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>{g.description}</div>
                </div>
                <button className="btn-ghost" onClick={() => onNavigate(g.slug === 'daily-surge' ? 'puzzle' : 'multiplayer')}>
                  Play
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="neon-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 className="font-display" style={{ fontSize: '1.05rem' }}>Open Coin-Pot Rooms</h3>
            <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => onNavigate('multiplayer')}>
              Lobby
            </button>
          </div>
          {openMatches.length === 0 ? (
            <div className="text-muted" style={{ padding: '20px 0', textAlign: 'center', fontSize: '0.88rem' }}>
              No open rooms yet — challenge a Pro Player above or create a room!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {openMatches.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: 'rgba(6,10,24,0.65)',
                    border: '1px solid rgba(255,46,151,0.25)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div className="font-display text-cyan" style={{ fontSize: '0.92rem' }}>
                      {m.roomCode} • {m.matchMode === '1v1' ? '1v1 DUEL' : 'ARENA'}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                      Entry: {m.entryFeeCoins > 0 ? `${m.entryFeeCoins} Coins` : '1 ⚡ Chance'} • Pot: {m.prizePoolCoins || 0} Coins
                    </div>
                  </div>
                  <button className="btn-neon" style={{ padding: '7px 14px', fontSize: '0.8rem' }} onClick={() => onNavigate('multiplayer')}>
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.82rem' }}>Invite friends for +25 Coins / referral</span>
            <button className="btn-ghost" onClick={() => onNavigate('rewards')}>
              <Gift size={15} /> Referrals
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
