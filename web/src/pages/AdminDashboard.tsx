import React, { useEffect, useState } from 'react';
import { Plus, ShieldAlert, Users, Layers, Activity } from 'lucide-react';
import { apiRequest } from '../lib/api';

export function AdminDashboard() {
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [puzzles, setPuzzles] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [revenue, setRevenue] = useState<any[]>([]);
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [category, setCategory] = useState('Arcade');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [error, setError] = useState('');

  const loadAdmin = async () => {
    try {
      const [ov, u, p, r, wd, rev] = await Promise.all([
        apiRequest('/admin/overview'),
        apiRequest('/admin/users'),
        apiRequest('/admin/puzzles'),
        apiRequest('/admin/reports'),
        apiRequest('/admin/withdrawals'),
        apiRequest('/admin/revenue'),
      ]);
      setOverview(ov);
      setUsers(u);
      setPuzzles(p);
      setReports(r);
      setWithdrawals(wd);
      setRevenue(rev);
    } catch (err: any) {
      setError(err.message || 'Admin access required');
    }
  };

  const handleWithdrawalAction = async (id: string, status: 'approved' | 'rejected') => {
    await apiRequest(`/admin/withdrawals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadAdmin();
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const toggleUserStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    await apiRequest(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadAdmin();
  };

  const addPuzzle = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/puzzles', {
      method: 'POST',
      body: JSON.stringify({ word, hint, category, difficulty }),
    });
    setWord('');
    setHint('');
    loadAdmin();
  };

  if (error) {
    return (
      <div className="neon-card" style={{ padding: 30, textAlign: 'center', color: '#ff99cc' }}>
        {error}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <h2 className="font-display text-magenta" style={{ fontSize: '1.45rem' }}>
        ADMIN COMMAND CENTER
      </h2>

      {/* KPIs */}
      {overview && (
        <div className="grid-4">
          <div className="neon-card" style={{ padding: 18 }}>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>Total Players</div>
            <div className="font-display text-cyan" style={{ fontSize: '1.6rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={20} /> {overview.totalUsers}
            </div>
          </div>
          <div className="neon-card" style={{ padding: 18 }}>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>Total Matches</div>
            <div className="font-display text-gold" style={{ fontSize: '1.6rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Activity size={20} /> {overview.totalMatches}
            </div>
          </div>
          <div className="neon-card" style={{ padding: 18 }}>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>Game Owner Margin</div>
            <div className="font-display text-green" style={{ fontSize: '1.5rem' }}>
              ₹{overview.totalOwnerRevenueInr ?? 0}
            </div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>
              ({overview.totalOwnerMarginCoins ?? 0} Coins margin)
            </div>
          </div>
          <div className="neon-card" style={{ padding: 18 }}>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>Pending Withdrawals</div>
            <div className="font-display text-magenta" style={{ fontSize: '1.6rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={20} /> {overview.pendingWithdrawals ?? 0}
            </div>
          </div>
        </div>
      )}

      {/* Owner Revenue Ledger & Withdrawal Approval Queue */}
      <div className="grid-2">
        <div className="neon-card" style={{ padding: 20 }}>
          <h3 className="font-display text-gold" style={{ fontSize: '1rem', marginBottom: 12 }}>
            Withdrawal Requests ({withdrawals.length})
          </h3>
          {withdrawals.length === 0 ? (
            <div className="text-muted" style={{ fontSize: '0.85rem' }}>No withdrawal requests yet (min 5,000 Coins).</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {withdrawals.map((w) => (
                <div key={w.id} style={{ padding: 10, borderRadius: 10, background: 'rgba(6,10,24,0.65)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{w.username} • {w.coinsRequested} Coins → ₹{w.netPayoutInr} net</div>
                    <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                      Owner Margin: ₹{w.ownerMarginInr} • UPI: {w.payoutDestination} • <strong>{w.status}</strong>
                    </div>
                  </div>
                  {w.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn-neon" style={{ padding: '5px 10px', fontSize: '0.74rem' }} onClick={() => handleWithdrawalAction(w.id, 'approved')}>
                        Approve
                      </button>
                      <button className="btn-ghost" style={{ padding: '5px 10px', fontSize: '0.74rem' }} onClick={() => handleWithdrawalAction(w.id, 'rejected')}>
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="neon-card" style={{ padding: 20 }}>
          <h3 className="font-display text-green" style={{ fontSize: '1rem', marginBottom: 12 }}>
            Game Owner Margin Ledger ({revenue.length})
          </h3>
          {revenue.length === 0 ? (
            <div className="text-muted" style={{ fontSize: '0.85rem' }}>No owner margin entries yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
              {revenue.slice(0, 10).map((r) => (
                <div key={r.id} style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(6,10,24,0.65)', display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                  <span>{r.description}</span>
                  <strong className="text-green">+₹{r.inrMargin}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Word Puzzle */}
      <div className="neon-card" style={{ padding: 22 }}>
        <h3 className="font-display" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
          Add New Word Puzzle
        </h3>
        <form onSubmit={addPuzzle} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <input
            className="neon-input"
            placeholder="Word (e.g. NEBULA)"
            value={word}
            onChange={(e) => setWord(e.target.value.toUpperCase())}
            required
          />
          <input
            className="neon-input"
            placeholder="Hint"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            required
          />
          <input
            className="neon-input"
            placeholder="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <select
            className="neon-input"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as any)}
          >
            <option value="easy">Easy (100 pts)</option>
            <option value="medium">Medium (150 pts)</option>
            <option value="hard">Hard (200 pts)</option>
          </select>
          <button type="submit" className="btn-neon btn-magenta">
            <Plus size={16} /> Add Puzzle
          </button>
        </form>
      </div>

      {/* Player Moderation Table */}
      <div className="neon-card" style={{ padding: 22, overflowX: 'auto' }}>
        <h3 className="font-display" style={{ fontSize: '1.05rem', marginBottom: 14 }}>
          Player Accounts &amp; Moderation ({users.length})
        </h3>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              <th style={{ padding: 10 }}>Username</th>
              <th style={{ padding: 10 }}>Email</th>
              <th style={{ padding: 10 }}>Role</th>
              <th style={{ padding: 10 }}>Status</th>
              <th style={{ padding: 10 }}>Coins / XP</th>
              <th style={{ padding: 10 }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <td style={{ padding: 10, fontWeight: 700 }}>{u.username}</td>
                <td className="text-muted" style={{ padding: 10 }}>{u.email}</td>
                <td style={{ padding: 10 }}>{u.role}</td>
                <td style={{ padding: 10 }}>
                  <span
                    className="badge-pill"
                    style={{
                      background: u.status === 'active' ? 'rgba(34,243,163,0.15)' : 'rgba(255,46,151,0.2)',
                      color: u.status === 'active' ? 'var(--neon-green)' : 'var(--neon-magenta)',
                    }}
                  >
                    {u.status}
                  </span>
                </td>
                <td style={{ padding: 10 }}>{u.coinBalance} / {u.xp} XP</td>
                <td style={{ padding: 10 }}>
                  {u.role !== 'admin' && (
                    <button
                      className="btn-ghost"
                      style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                      onClick={() => toggleUserStatus(u.id, u.status)}
                    >
                      {u.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Puzzles & Reports Summary */}
      <div className="grid-2">
        <div className="neon-card" style={{ padding: 20 }}>
          <h3 className="font-display" style={{ fontSize: '1rem', marginBottom: 12 }}>
            Recent Puzzles ({puzzles.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
            {puzzles.slice(0, 12).map((p) => (
              <div key={p.id} style={{ padding: '8px 12px', borderRadius: 10, background: 'rgba(6,10,24,0.6)', display: 'flex', justifyContent: 'space-between' }}>
                <span><strong className="text-cyan">{p.word}</strong> — {p.hint}</span>
                <span className="text-muted" style={{ fontSize: '0.78rem' }}>{p.difficulty}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="neon-card" style={{ padding: 20 }}>
          <h3 className="font-display" style={{ fontSize: '1rem', marginBottom: 12 }}>
            Moderation Reports ({reports.length})
          </h3>
          {reports.length === 0 ? (
            <div className="text-muted" style={{ fontSize: '0.88rem' }}>No user reports filed.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {reports.map((r) => (
                <div key={r.id} style={{ padding: 10, borderRadius: 10, background: 'rgba(6,10,24,0.6)' }}>
                  <div style={{ fontWeight: 700 }}>{r.reportedUsername} (by {r.reporterUsername})</div>
                  <div className="text-muted" style={{ fontSize: '0.82rem' }}>{r.reason} • {r.status}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
