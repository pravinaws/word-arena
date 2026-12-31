import React, { useEffect, useState } from 'react';
import { Crown, Flame, Trophy } from 'lucide-react';
import { apiRequest } from '../lib/api';

export function LeaderboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiRequest('/leaderboard/daily').then(setData).catch(() => {});
  }, []);

  const entries = data?.entries ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 className="font-display text-gold" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Trophy size={24} /> DAILY ARENA LEADERBOARD
          </h2>
          <p className="text-muted" style={{ fontSize: '0.88rem' }}>
            Ranked live by XP and arena victories.
          </p>
        </div>
      </div>

      {/* Top 3 Podium */}
      {entries.length > 0 && (
        <div className="grid-3">
          {entries.slice(0, 3).map((e: any) => (
            <div
              key={e.userId}
              className="neon-card"
              style={{
                padding: 22,
                textAlign: 'center',
                borderColor:
                  e.rank === 1
                    ? 'var(--neon-gold)'
                    : e.rank === 2
                    ? 'var(--neon-cyan)'
                    : 'var(--neon-magenta)',
              }}
            >
              <Crown
                size={28}
                style={{
                  color:
                    e.rank === 1
                      ? 'var(--neon-gold)'
                      : e.rank === 2
                      ? 'var(--neon-cyan)'
                      : 'var(--neon-magenta)',
                  marginBottom: 8,
                }}
              />
              <div className="font-display" style={{ fontSize: '1.2rem', marginBottom: 4 }}>
                #{e.rank} {e.displayName}
              </div>
              <div className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 10 }}>
                @{e.username} • LVL {e.level}
              </div>
              <div className="font-display text-cyan" style={{ fontSize: '1.25rem' }}>
                {e.xp.toLocaleString()} XP
              </div>
              <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                {e.totalWins} Wins • {e.totalMatches} Matches
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Full Table */}
      <div className="neon-card" style={{ padding: 20, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              <th style={{ padding: '10px 12px' }}>Rank</th>
              <th style={{ padding: '10px 12px' }}>Player</th>
              <th style={{ padding: '10px 12px' }}>Level</th>
              <th style={{ padding: '10px 12px' }}>XP</th>
              <th style={{ padding: '10px 12px' }}>Wins</th>
              <th style={{ padding: '10px 12px' }}>Streak</th>
              <th style={{ padding: '10px 12px' }}>Virtual Coins</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e: any) => (
              <tr key={e.userId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <td className="font-display text-cyan" style={{ padding: '12px' }}>#{e.rank}</td>
                <td style={{ padding: '12px', fontWeight: 700 }}>{e.displayName}</td>
                <td style={{ padding: '12px' }}>LVL {e.level}</td>
                <td className="text-cyan" style={{ padding: '12px', fontWeight: 700 }}>{e.xp}</td>
                <td style={{ padding: '12px' }}>{e.totalWins}</td>
                <td style={{ padding: '12px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Flame size={14} className="text-magenta" /> {e.bestStreak}x
                  </span>
                </td>
                <td className="text-gold" style={{ padding: '12px', fontWeight: 700 }}>{e.coinBalance}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
