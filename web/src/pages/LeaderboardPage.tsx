import React, { useEffect, useState } from 'react';
import { Coins, Crown, Flame, Globe, History, MapPin, Trophy } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';

export function LeaderboardPage() {
  const [view, setView] = useState<'rankings' | 'history'>('rankings');
  const [scope, setScope] = useState<'india' | 'state' | 'global'>('india');
  const [selectedState, setSelectedState] = useState('Maharashtra');
  const [rankings, setRankings] = useState<any>(null);
  const [historyData, setHistoryData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadRankings = async (nextScope = scope, nextState = selectedState) => {
    setLoading(true);
    try {
      const qs = nextScope === 'state' ? `?scope=state&state=${encodeURIComponent(nextState)}` : `?scope=${nextScope}`;
      const res = await apiRequest(`/leaderboard/rankings${qs}`);
      setRankings(res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = async () => {
    try {
      const h = await apiRequest('/leaderboard/my-history');
      setHistoryData(h);
      if (h?.summary?.stateName) {
        setSelectedState(h.summary.stateName);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
    loadRankings('india', 'Maharashtra');
  }, []);

  const handleStateUpdate = async (newState: string) => {
    setSelectedState(newState);
    try {
      await apiRequest('/leaderboard/my-state', {
        method: 'PATCH',
        body: JSON.stringify({ stateName: newState }),
      });
      await loadHistory();
      if (scope === 'state') {
        await loadRankings('state', newState);
      }
    } catch {
      // ignore
    }
  };

  const entries = rankings?.entries ?? [];
  const summary = historyData?.summary;
  const lastMatches = historyData?.lastMatches ?? [];
  const indianStates: string[] = historyData?.indianStates ?? rankings?.indianStates ?? ['Maharashtra', 'Karnataka', 'Delhi', 'Gujarat', 'Tamil Nadu'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header + View Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="font-display text-gold" style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Trophy size={22} /> LEADERBOARD &amp; MATCH HISTORY
          </h2>
          <p className="text-muted" style={{ fontSize: '0.82rem' }}>
            India &amp; State-level rankings, match wins/losses, earnings &amp; your last 10 lobbies.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={view === 'rankings' ? 'btn-neon btn-gold' : 'btn-ghost'}
            style={{ padding: '8px 14px', fontSize: '0.82rem' }}
            onClick={() => { soundEngine.click(); setView('rankings'); }}
          >
            <Trophy size={15} /> Top Rankings
          </button>
          <button
            className={view === 'history' ? 'btn-neon btn-magenta' : 'btn-ghost'}
            style={{ padding: '8px 14px', fontSize: '0.82rem' }}
            onClick={() => { soundEngine.click(); setView('history'); loadHistory(); }}
          >
            <History size={15} /> Last 10 Matches ({lastMatches.length})
          </button>
        </div>
      </div>

      {/* Personal Career Summary Strip (India Rank, State Rank, Wins, Losses, Earnings) */}
      {summary && (
        <div className="neon-card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <span className="font-display text-cyan" style={{ fontSize: '0.82rem' }}>MY CAREER STANDING</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={13} className="text-gold" />
              <span className="text-muted" style={{ fontSize: '0.76rem' }}>My State:</span>
              <select
                value={selectedState}
                onChange={(e) => handleStateUpdate(e.target.value)}
                style={{
                  background: '#0F172A',
                  color: '#F2F6FF',
                  border: '1px solid rgba(54,229,255,0.4)',
                  borderRadius: 8,
                  padding: '4px 8px',
                  fontSize: '0.76rem',
                }}
              >
                {indianStates.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
            <div style={{ padding: 10, borderRadius: 12, background: 'rgba(9,11,26,0.75)', textAlign: 'center' }}>
              <div className="text-muted" style={{ fontSize: '0.68rem' }}>🇮🇳 INDIA RANK</div>
              <div className="font-display text-gold" style={{ fontSize: '1.15rem' }}>#{summary.indiaRank}</div>
            </div>
            <div style={{ padding: 10, borderRadius: 12, background: 'rgba(9,11,26,0.75)', textAlign: 'center' }}>
              <div className="text-muted" style={{ fontSize: '0.68rem' }}>📍 {summary.stateName.toUpperCase()}</div>
              <div className="font-display text-cyan" style={{ fontSize: '1.15rem' }}>#{summary.stateRank}</div>
            </div>
            <div style={{ padding: 10, borderRadius: 12, background: 'rgba(9,11,26,0.75)', textAlign: 'center' }}>
              <div className="text-muted" style={{ fontSize: '0.68rem' }}>WINS / LOSSES</div>
              <div className="font-display" style={{ fontSize: '1.05rem' }}>
                <span className="text-green">{summary.totalWins}W</span> / <span className="text-red">{summary.totalLosses}L</span>
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 12, background: 'rgba(9,11,26,0.75)', textAlign: 'center' }}>
              <div className="text-muted" style={{ fontSize: '0.68rem' }}>WIN RATE</div>
              <div className="font-display text-green" style={{ fontSize: '1.15rem' }}>{summary.winRatePct}%</div>
            </div>
            <div style={{ padding: 10, borderRadius: 12, background: 'rgba(9,11,26,0.75)', textAlign: 'center' }}>
              <div className="text-muted" style={{ fontSize: '0.68rem' }}>TOTAL EARNED</div>
              <div className="font-display text-gold" style={{ fontSize: '1.08rem' }}>{summary.totalCoinsEarned.toLocaleString()}C</div>
            </div>
          </div>
        </div>
      )}

      {view === 'rankings' ? (
        <>
          {/* Scope Filter: India / State Level / Global */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {[
              { id: 'india' as const, label: '🇮🇳 All India' },
              { id: 'state' as const, label: `📍 State (${selectedState})` },
              { id: 'global' as const, label: '🌍 Global' },
            ].map((s) => (
              <button
                key={s.id}
                className={scope === s.id ? 'btn-neon' : 'btn-ghost'}
                style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                onClick={() => {
                  soundEngine.click();
                  setScope(s.id);
                  loadRankings(s.id, selectedState);
                }}
              >
                {s.label}
              </button>
            ))}
            {scope === 'state' && (
              <select
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  loadRankings('state', e.target.value);
                }}
                style={{
                  background: '#0F172A',
                  color: '#36E5FF',
                  border: '1px solid rgba(54,229,255,0.45)',
                  borderRadius: 10,
                  padding: '6px 10px',
                  fontSize: '0.78rem',
                }}
              >
                {indianStates.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            )}
          </div>

          {/* Top 3 Podium */}
          {entries.length > 0 && (
            <div className="grid-3">
              {entries.slice(0, 3).map((e: any) => (
                <div
                  key={e.userId}
                  className="neon-card"
                  style={{
                    padding: 18,
                    textAlign: 'center',
                    borderColor: e.rank === 1 ? 'var(--neon-gold)' : e.rank === 2 ? 'var(--neon-cyan)' : 'var(--neon-magenta)',
                  }}
                >
                  <Crown
                    size={26}
                    style={{
                      color: e.rank === 1 ? 'var(--neon-gold)' : e.rank === 2 ? 'var(--neon-cyan)' : 'var(--neon-magenta)',
                      marginBottom: 6,
                    }}
                  />
                  <div className="font-display" style={{ fontSize: '1.1rem', marginBottom: 2 }}>
                    #{e.rank} {e.displayName}
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.76rem', marginBottom: 8 }}>
                    📍 {e.stateName} • LVL {e.level}
                  </div>
                  <div className="font-display text-gold" style={{ fontSize: '1.1rem' }}>
                    {e.totalCoinsEarned.toLocaleString()} Coins Earned
                  </div>
                  <div style={{ fontSize: '0.78rem', marginTop: 4 }}>
                    <span className="text-green">{e.totalWins}W</span> / <span className="text-red">{e.totalLosses}L</span> ({e.winRatePct}%)
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Full Rankings Table */}
          <div className="neon-card" style={{ padding: 18, overflowX: 'auto' }}>
            {loading ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--neon-cyan)', display: 'flex', justifyContent: 'center', gap: 8 }}>
                <span className="neon-spinner" /> Loading rankings...
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    <th style={{ padding: '9px 10px' }}>Rank</th>
                    <th style={{ padding: '9px 10px' }}>Player</th>
                    <th style={{ padding: '9px 10px' }}>State</th>
                    <th style={{ padding: '9px 10px' }}>Matches</th>
                    <th style={{ padding: '9px 10px' }}>Wins / Losses</th>
                    <th style={{ padding: '9px 10px' }}>Win %</th>
                    <th style={{ padding: '9px 10px' }}>Coins Earned</th>
                    <th style={{ padding: '9px 10px' }}>Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e: any) => (
                    <tr key={e.userId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: '0.84rem' }}>
                      <td className="font-display text-cyan" style={{ padding: '10px' }}>#{e.rank}</td>
                      <td style={{ padding: '10px', fontWeight: 700 }}>{e.displayName}</td>
                      <td className="text-muted" style={{ padding: '10px', fontSize: '0.78rem' }}>{e.stateName}</td>
                      <td style={{ padding: '10px' }}>{e.totalMatches}</td>
                      <td style={{ padding: '10px' }}>
                        <span className="text-green" style={{ fontWeight: 700 }}>{e.totalWins}W</span> /{' '}
                        <span className="text-red">{e.totalLosses}L</span>
                      </td>
                      <td className="text-cyan" style={{ padding: '10px', fontWeight: 700 }}>{e.winRatePct}%</td>
                      <td className="text-gold" style={{ padding: '10px', fontWeight: 800 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Coins size={13} /> {e.totalCoinsEarned.toLocaleString()}
                        </span>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Flame size={13} className="text-magenta" /> {e.bestStreak}x
                        </span>
                      </td>
                    </tr>
                  ))}
                  {entries.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-muted" style={{ textAlign: 'center', padding: 20 }}>
                        No players ranked in {selectedState} yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        /* MY LAST 10 MATCHES / LOBBIES HISTORY */
        <div className="neon-card" style={{ padding: 20, overflowX: 'auto' }}>
          <h3 className="font-display text-cyan" style={{ fontSize: '1rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={18} /> MY LAST 10 MATCHES &amp; LOBBIES
          </h3>
          {lastMatches.length === 0 ? (
            <div className="text-muted" style={{ textAlign: 'center', padding: 24, fontSize: '0.86rem' }}>
              No completed lobbies yet. Join or create a live Crossword Lobby to record your match history!
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                  <th style={{ padding: '9px 10px' }}>Lobby Code</th>
                  <th style={{ padding: '9px 10px' }}>Result</th>
                  <th style={{ padding: '9px 10px' }}>Winner</th>
                  <th style={{ padding: '9px 10px' }}>Coins</th>
                  <th style={{ padding: '9px 10px' }}>Played At</th>
                </tr>
              </thead>
              <tbody>
                {lastMatches.map((m: any) => (
                  <tr key={m.matchId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', fontSize: '0.84rem' }}>
                    <td className="font-display text-cyan" style={{ padding: '10px' }}>
                      {m.roomCode} <span className="text-muted" style={{ fontSize: '0.7rem' }}>({m.difficulty})</span>
                    </td>
                    <td style={{ padding: '10px' }}>
                      <span
                        className="badge-pill"
                        style={{
                          background: m.result === 'WIN' ? 'rgba(41,230,140,0.18)' : 'rgba(255,82,104,0.18)',
                          color: m.result === 'WIN' ? '#29E68C' : '#FF5268',
                          fontSize: '0.72rem',
                        }}
                      >
                        {m.result}
                      </span>
                    </td>
                    <td style={{ padding: '10px', fontWeight: 700 }}>{m.winnerName}</td>
                    <td style={{ padding: '10px', fontWeight: 800, color: m.result === 'WIN' ? '#FFCA57' : '#FF5268' }}>
                      {m.result === 'WIN' ? `+${m.coinsWon}C` : `-${m.entryFeeCoins}C`}
                    </td>
                    <td className="text-muted" style={{ padding: '10px', fontSize: '0.76rem' }}>
                      {new Date(m.playedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
