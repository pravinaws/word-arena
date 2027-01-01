import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownCircle,
  ArrowUpCircle,
  BookOpen,
  Coins,
  Database,
  Globe,
  History,
  LogOut,
  MapPin,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api';

type AdminTab = 'overview' | 'map' | 'players' | 'financials' | 'vocabulary' | 'puzzles';

export function AdminDashboard({
  standalone = false,
  onLogout,
}: {
  standalone?: boolean;
  onLogout?: () => void;
} = {}) {
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<any>(null);
  const [liveMap, setLiveMap] = useState<any>(null);
  const [financials, setFinancials] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [puzzles, setPuzzles] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [revenue, setRevenue] = useState<any[]>([]);
  const [vocabData, setVocabData] = useState<{ dbWordCount: number; liveTotalCount: number; words: any[] } | null>(null);
  const [vocabSearch, setVocabSearch] = useState('');
  const [newVocabWord, setNewVocabWord] = useState('');
  const [newVocabClue, setNewVocabClue] = useState('');
  const [newVocabIcon, setNewVocabIcon] = useState('✨');
  const [newVocabCat, setNewVocabCat] = useState('objects');
  const [bulkVocabText, setBulkVocabText] = useState('');
  const [vocabNotice, setVocabNotice] = useState('');
  const [vocabBusy, setVocabBusy] = useState(false);

  const [selectedLoc, setSelectedLoc] = useState<{ state: string; city: string; lat: number; lng: number } | null>(null);
  const [playerSearch, setPlayerSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [category, setCategory] = useState('Arcade');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('hard');
  const [error, setError] = useState('');

  const loadVocab = async (q = vocabSearch) => {
    try {
      const res = await apiRequest(`/admin/vocabulary${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
      setVocabData(res);
    } catch {
      // ignore
    }
  };

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const [ov, lm, fin, u, p, r, wd, rev, vc] = await Promise.all([
        apiRequest('/admin/overview'),
        apiRequest('/admin/live-map'),
        apiRequest('/admin/financials'),
        apiRequest('/admin/users'),
        apiRequest('/admin/puzzles'),
        apiRequest('/admin/reports'),
        apiRequest('/admin/withdrawals'),
        apiRequest('/admin/revenue'),
        apiRequest('/admin/vocabulary'),
      ]);
      setOverview(ov);
      setLiveMap(lm);
      setFinancials(fin);
      setUsers(u);
      setPuzzles(p);
      setReports(r);
      setWithdrawals(wd);
      setRevenue(rev);
      setVocabData(vc);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Admin access required');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
    const timer = window.setInterval(loadAdmin, 15000);
    return () => clearInterval(timer);
  }, []);

  const handleWithdrawalAction = async (id: string, status: 'approved' | 'rejected') => {
    await apiRequest(`/admin/withdrawals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadAdmin();
  };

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

  const mapQuery = selectedLoc
    ? `${selectedLoc.city}, ${selectedLoc.state}, India`
    : 'India';
  const mapZoom = selectedLoc ? 10 : 5;
  const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${mapZoom}&output=embed`;

  const gamerLedger: any[] = financials?.gamerLedger || [];
  const filteredGamers = gamerLedger.filter((g) => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(g.username || '').toLowerCase().includes(q) ||
      String(g.email || '').toLowerCase().includes(q) ||
      String(g.stateName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Admin Header Bar */}
      <div
        className="neon-card"
        style={{
          padding: '14px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2 className="font-display text-magenta" style={{ fontSize: '1.35rem', margin: 0 }}>
            ZYPWORD ADMIN COMMAND CENTER
          </h2>
          <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
            Live Installations • Google Maps Geo Telemetry • Gamer Earnings &amp; Withdrawals
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn-ghost" onClick={loadAdmin} disabled={loading} style={{ padding: '7px 12px', fontSize: '0.78rem' }}>
            <RefreshCw size={14} /> {loading ? 'Syncing...' : 'Refresh Live'}
          </button>
          {standalone && (
            <a href="/" className="btn-ghost" style={{ padding: '7px 12px', fontSize: '0.78rem', textDecoration: 'none' }}>
              ← Player App
            </a>
          )}
          {onLogout && (
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '7px 12px', fontSize: '0.78rem', borderColor: 'rgba(255,82,104,0.5)', color: '#ff8ea0' }}
              onClick={onLogout}
            >
              <LogOut size={14} /> Sign Out
            </button>
          )}
        </div>
      </div>

      {/* Admin Sub-Navigation */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            ['overview', 'Overall Dashboard', Activity],
            ['map', 'Live Players Map', Globe],
            ['players', `Installations & Players (${users.length})`, Users],
            ['financials', `Earnings & Withdrawals (${withdrawals.length})`, Coins],
            ['vocabulary', `Vocabulary DB (${vocabData?.dbWordCount ?? 0})`, BookOpen],
            ['puzzles', `Puzzles & Reports (${puzzles.length})`, Plus],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            className={adminTab === id ? 'btn-neon' : 'btn-ghost'}
            style={{ padding: '8px 14px', fontSize: '0.8rem' }}
            onClick={() => setAdminTab(id)}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* KPI Cards (Always visible on Overview & Map) */}
      {overview && (adminTab === 'overview' || adminTab === 'map') && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <div className="neon-card" style={{ padding: 16 }}>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Total Installations / Gamers</div>
            <div className="font-display text-cyan" style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Users size={18} /> {overview.totalInstallations ?? overview.totalUsers}
            </div>
            <div className="text-muted" style={{ fontSize: '0.7rem' }}>{overview.activeUsers} active accounts</div>
          </div>

          <div className="neon-card" style={{ padding: 16, borderColor: 'rgba(41,230,140,0.4)' }}>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Live Players Right Now</div>
            <div className="font-display text-green" style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Radio size={18} /> {overview.livePlayersCount ?? 0}
            </div>
            <div className="text-muted" style={{ fontSize: '0.7rem' }}>
              {overview.activeLobbiesCount ?? 0} lobbies • {overview.liveMatches ?? 0} live matches
            </div>
          </div>

          <div className="neon-card" style={{ padding: 16 }}>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Total Gamer Deposits</div>
            <div className="font-display text-gold" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <ArrowDownCircle size={18} /> ₹{overview.totalDepositedInr ?? 0}
            </div>
            <div className="text-muted" style={{ fontSize: '0.7rem' }}>{(overview.totalDepositedCoins ?? 0).toLocaleString()} Coins added</div>
          </div>

          <div className="neon-card" style={{ padding: 16 }}>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Gamer Prize Winnings</div>
            <div className="font-display text-cyan" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <TrendingUp size={18} /> {(overview.totalPlayerWinningsCoins ?? 0).toLocaleString()} C
            </div>
            <div className="text-muted" style={{ fontSize: '0.7rem' }}>{overview.totalMatches} total matches completed</div>
          </div>

          <div className="neon-card" style={{ padding: 16 }}>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Gamer Withdrawals</div>
            <div className="font-display text-magenta" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <ArrowUpCircle size={18} /> ₹{overview.totalWithdrawnInr ?? 0}
            </div>
            <div className="text-muted" style={{ fontSize: '0.7rem' }}>{overview.pendingWithdrawals ?? 0} pending approvals</div>
          </div>

          <div className="neon-card" style={{ padding: 16, borderColor: 'rgba(255,202,87,0.45)' }}>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Game Owner Net Margin</div>
            <div className="font-display text-green" style={{ fontSize: '1.45rem', marginTop: 4 }}>
              ₹{overview.totalOwnerRevenueInr ?? 0}
            </div>
            <div className="text-muted" style={{ fontSize: '0.7rem' }}>
              +{(overview.totalOwnerMarginCoins ?? 0).toLocaleString()} Coins platform margin
            </div>
          </div>
        </div>
      )}

      {/* LIVE PLAYERS GOOGLE MAP SECTION (Shown on Overview & Live Map tabs) */}
      {(adminTab === 'overview' || adminTab === 'map') && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1.45fr) minmax(260px, 1fr)', gap: 16 }}>
          <div className="neon-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div className="font-display text-cyan" style={{ fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                <MapPin size={16} /> Live Players Google Map — {selectedLoc ? `${selectedLoc.city}, ${selectedLoc.state}` : 'All India'}
              </div>
              {selectedLoc && (
                <button type="button" className="btn-ghost" style={{ padding: '4px 10px', fontSize: '0.72rem' }} onClick={() => setSelectedLoc(null)}>
                  Reset to All India
                </button>
              )}
            </div>
            <div style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(54,229,255,0.3)', height: adminTab === 'map' ? 460 : 340, background: '#070a18' }}>
              <iframe
                title="ZypWord Live Players Google Map"
                src={googleMapsEmbedUrl}
                width="100%"
                height="100%"
                style={{ border: 0, filter: 'contrast(1.05)' }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          <div className="neon-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="font-display text-gold" style={{ fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Players by Location</span>
              <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}>
                {liveMap?.livePlayersCount ?? 0} Live / {liveMap?.totalPlayers ?? 0} Installed
              </span>
            </div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>
              Click any state/city to zoom Google Maps directly to that gamer hub.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: adminTab === 'map' ? 410 : 290, overflowY: 'auto' }}>
              {(liveMap?.locations || []).map((loc: any) => {
                const isSelected = selectedLoc?.state === loc.state;
                return (
                  <button
                    key={loc.state}
                    type="button"
                    onClick={() => setSelectedLoc({ state: loc.state, city: loc.city, lat: loc.lat, lng: loc.lng })}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: isSelected ? 'rgba(54,229,255,0.16)' : 'rgba(6,10,24,0.68)',
                      border: isSelected ? '1px solid rgba(54,229,255,0.65)' : '1px solid rgba(255,255,255,0.07)',
                      color: '#F2F6FF',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={13} className="text-cyan" /> {loc.state} <span className="text-muted" style={{ fontSize: '0.72rem' }}>({loc.city})</span>
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.7rem', marginTop: 2 }}>
                        Gamers: {loc.usernames.join(', ')}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="font-display text-cyan" style={{ fontSize: '0.88rem', fontWeight: 800 }}>
                        {loc.totalPlayers} Players
                      </div>
                      <div style={{ fontSize: '0.7rem', color: loc.livePlayers > 0 ? '#29E68C' : '#98A7CD', fontWeight: 700 }}>
                        ● {loc.livePlayers} Live Now
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Active Live Challenge Rooms Monitor (Overview) */}
      {adminTab === 'overview' && overview?.activeRooms && (
        <div className="neon-card" style={{ padding: 18 }}>
          <h3 className="font-display text-cyan" style={{ fontSize: '1rem', marginBottom: 12 }}>
            Live Multiplayer Challenge Lobbies ({overview.activeRooms.length})
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {overview.activeRooms.map((r: any) => (
              <div key={r.roomCode} style={{ padding: 12, borderRadius: 12, background: 'rgba(6,10,24,0.65)', border: '1px solid rgba(54,229,255,0.2)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong className="font-display text-cyan">{r.roomCode}</strong>
                  <span className="badge badge-cyan" style={{ fontSize: '0.66rem' }}>{r.status.toUpperCase()}</span>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginTop: 4 }}>{r.name}</div>
                <div className="text-muted" style={{ fontSize: '0.72rem', marginTop: 4 }}>
                  {r.difficulty.toUpperCase()} • Entry: {r.entryFeeCoins} C • Pot: {r.prizePoolCoins} C • Players: {r.playerCount}/{r.maxPlayers}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PLAYERS & INSTALLATIONS HISTORY TAB */}
      {adminTab === 'players' && (
        <div className="neon-card" style={{ padding: 20, overflowX: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <h3 className="font-display text-cyan" style={{ fontSize: '1.05rem', margin: 0 }}>
              Installed Players, Location &amp; Earnings History ({filteredGamers.length})
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(6,10,24,0.7)', border: '1px solid rgba(54,229,255,0.25)', borderRadius: 10, padding: '4px 10px' }}>
              <Search size={14} className="text-muted" />
              <input
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                placeholder="Search username, email, state..."
                style={{ background: 'transparent', border: 'none', color: '#F2F6FF', outline: 'none', fontSize: '0.8rem', width: 210 }}
              />
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.12)', color: 'var(--text-muted)' }}>
                <th style={{ padding: 9 }}>Gamer</th>
                <th style={{ padding: 9 }}>Location</th>
                <th style={{ padding: 9 }}>Installed Date</th>
                <th style={{ padding: 9 }}>Matches / Wins</th>
                <th style={{ padding: 9 }}>Wallet</th>
                <th style={{ padding: 9 }}>Deposited</th>
                <th style={{ padding: 9 }}>Won</th>
                <th style={{ padding: 9 }}>Withdrawn</th>
                <th style={{ padding: 9 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredGamers.map((g) => {
                const uRow = users.find((u) => u.id === g.userId);
                return (
                  <tr key={g.userId} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <td style={{ padding: 9 }}>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {uRow?.isLive && <span style={{ color: '#29E68C', fontSize: '0.7rem' }}>●</span>}
                        {g.username}
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.7rem' }}>{g.email}</div>
                    </td>
                    <td style={{ padding: 9 }}>{g.stateName}</td>
                    <td className="text-muted" style={{ padding: 9 }}>
                      {g.installedAt ? new Date(g.installedAt).toLocaleDateString() : '—'}
                    </td>
                    <td style={{ padding: 9 }}>{g.totalMatches} / <strong className="text-green">{g.totalWins}W</strong></td>
                    <td style={{ padding: 9 }}>
                      <span className="text-gold">{g.coinBalance.toLocaleString()} C</span>
                      <div className="text-cyan" style={{ fontSize: '0.7rem' }}>{g.gemBalance} Gems</div>
                    </td>
                    <td className="text-cyan" style={{ padding: 9 }}>₹{g.totalDepositedInr}</td>
                    <td className="text-green" style={{ padding: 9 }}>{g.totalWonCoins.toLocaleString()} C</td>
                    <td className="text-magenta" style={{ padding: 9 }}>₹{g.totalWithdrawnInr}</td>
                    <td style={{ padding: 9 }}>
                      {uRow && uRow.role !== 'admin' && (
                        <button
                          className="btn-ghost"
                          style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                          onClick={() => toggleUserStatus(uRow.id, uRow.status)}
                        >
                          {uRow.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* FINANCIALS: WITHDRAWALS, OWNER REVENUE & GAMER TRANSACTIONS */}
      {adminTab === 'financials' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="grid-2">
            <div className="neon-card" style={{ padding: 18 }}>
              <h3 className="font-display text-gold" style={{ fontSize: '1rem', marginBottom: 12 }}>
                Gamer Withdrawal Requests ({withdrawals.length})
              </h3>
              {withdrawals.length === 0 ? (
                <div className="text-muted" style={{ fontSize: '0.84rem' }}>No withdrawal requests yet (min 5,000 Coins).</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                  {withdrawals.map((w) => (
                    <div key={w.id} style={{ padding: 10, borderRadius: 10, background: 'rgba(6,10,24,0.65)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{w.username} • {w.coinsRequested.toLocaleString()} C → ₹{w.netPayoutInr} net</div>
                        <div className="text-muted" style={{ fontSize: '0.74rem' }}>
                          Owner Margin: ₹{w.ownerMarginInr} • UPI: {w.payoutDestination} • <strong>{w.status.toUpperCase()}</strong>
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

            <div className="neon-card" style={{ padding: 18 }}>
              <h3 className="font-display text-green" style={{ fontSize: '1rem', marginBottom: 12 }}>
                Game Owner Margin Ledger ({revenue.length})
              </h3>
              {revenue.length === 0 ? (
                <div className="text-muted" style={{ fontSize: '0.84rem' }}>No owner margin entries yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                  {revenue.map((r) => (
                    <div key={r.id} style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(6,10,24,0.65)', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', gap: 8 }}>
                      <span>{r.description}</span>
                      <strong className="text-green" style={{ whiteSpace: 'nowrap' }}>+₹{r.inrMargin}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="neon-card" style={{ padding: 18 }}>
            <h3 className="font-display text-cyan" style={{ fontSize: '1rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
              <History size={16} /> Recent Gamer Wallet Transactions ({(financials?.recentTransactions || []).length})
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 340, overflowY: 'auto' }}>
              {(financials?.recentTransactions || []).map((t: any) => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderRadius: 10, background: 'rgba(6,10,24,0.65)', fontSize: '0.8rem' }}>
                  <div>
                    <strong>@{t.username}</strong> — {t.description || t.rewardType}
                    <div className="text-muted" style={{ fontSize: '0.68rem' }}>
                      {t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}
                    </div>
                  </div>
                  <div className={t.coinsDelta >= 0 ? 'text-green font-display' : 'text-magenta font-display'} style={{ fontWeight: 800 }}>
                    {t.coinsDelta >= 0 ? '+' : ''}{t.coinsDelta} C
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VOCABULARY DB & DAILY WORD SYNC TAB */}
      {adminTab === 'vocabulary' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="neon-card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="font-display text-cyan" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Database size={18} /> Database Word Vocabulary (Auto-Synced Daily)
              </div>
              <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: 3 }}>
                Stored in DB (`picture_clues`): <strong className="text-gold">{(vocabData?.dbWordCount ?? 0).toLocaleString()} words</strong> •
                Active in Live Generator: <strong className="text-green">{(vocabData?.liveTotalCount ?? 0).toLocaleString()} words</strong>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-neon"
                disabled={vocabBusy}
                style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                onClick={async () => {
                  setVocabBusy(true);
                  setVocabNotice('');
                  try {
                    const res = await apiRequest('/admin/vocabulary/sync', { method: 'POST' });
                    setVocabNotice(`Synced ${res.dbWordCount.toLocaleString()} DB words into live game (${res.liveTotalCount.toLocaleString()} total active).`);
                    await loadVocab();
                  } finally {
                    setVocabBusy(false);
                  }
                }}
              >
                <RefreshCw size={14} /> Sync From DB Now
              </button>
              <button
                type="button"
                className="btn-neon btn-gold"
                disabled={vocabBusy}
                style={{ padding: '7px 12px', fontSize: '0.78rem' }}
                onClick={async () => {
                  setVocabBusy(true);
                  setVocabNotice('Batch importing all 18,600+ words into DB...');
                  try {
                    const res = await apiRequest('/admin/vocabulary/seed-all', { method: 'POST' });
                    setVocabNotice(`Imported ${res.seededCount.toLocaleString()} words into DB! Total DB words: ${res.dbWordCount.toLocaleString()}.`);
                    await loadVocab();
                  } finally {
                    setVocabBusy(false);
                  }
                }}
              >
                <Database size={14} /> Import Full 18,600+ Words to DB
              </button>
            </div>
          </div>

          {vocabNotice && (
            <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(41,230,140,0.14)', border: '1px solid rgba(41,230,140,0.45)', color: '#29E68C', fontSize: '0.84rem', fontWeight: 700 }}>
              {vocabNotice}
            </div>
          )}

          <div className="grid-2">
            {/* Add Single Word with Custom Clue & Icon */}
            <form
              className="neon-card"
              style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                setVocabBusy(true);
                setVocabNotice('');
                try {
                  const res = await apiRequest('/admin/vocabulary', {
                    method: 'POST',
                    body: JSON.stringify({
                      word: newVocabWord,
                      category: newVocabCat,
                      icon: newVocabIcon,
                      clueText: newVocabClue,
                    }),
                  });
                  setVocabNotice(`Added ${res.inserted} word to DB & synced live (Skipped: ${res.skipped}).`);
                  setNewVocabWord('');
                  setNewVocabClue('');
                  await loadVocab();
                } catch (err: any) {
                  setVocabNotice(err?.message || 'Could not add word.');
                } finally {
                  setVocabBusy(false);
                }
              }}
            >
              <h3 className="font-display text-cyan" style={{ fontSize: '0.95rem', margin: 0 }}>
                + Add Single Word to DB
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                <input
                  className="neon-input"
                  placeholder="Word (3–15 letters, e.g. GALAXY)"
                  value={newVocabWord}
                  onChange={(e) => setNewVocabWord(e.target.value.toUpperCase())}
                  required
                />
                <input
                  className="neon-input"
                  placeholder="Icon (✨)"
                  value={newVocabIcon}
                  onChange={(e) => setNewVocabIcon(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
                <select className="neon-input" value={newVocabCat} onChange={(e) => setNewVocabCat(e.target.value)}>
                  {['objects', 'nature', 'animals', 'food', 'transport', 'science', 'geography'].map((c) => (
                    <option key={c} value={c} style={{ background: '#090B1A' }}>{c}</option>
                  ))}
                </select>
                <input
                  className="neon-input"
                  placeholder="Clue (optional — auto-generated if empty)"
                  value={newVocabClue}
                  onChange={(e) => setNewVocabClue(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-neon btn-magenta" disabled={vocabBusy}>
                <Plus size={15} /> Save Word to DB &amp; Sync Live
              </button>
            </form>

            {/* Bulk Paste Daily Words */}
            <form
              className="neon-card"
              style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                setVocabBusy(true);
                setVocabNotice('');
                try {
                  const res = await apiRequest('/admin/vocabulary', {
                    method: 'POST',
                    body: JSON.stringify({ bulkWords: bulkVocabText, category: newVocabCat }),
                  });
                  setVocabNotice(`Bulk added ${res.inserted} new words to DB & synced live (Skipped duplicates: ${res.skipped}).`);
                  setBulkVocabText('');
                  await loadVocab();
                } catch (err: any) {
                  setVocabNotice(err?.message || 'Could not bulk add words.');
                } finally {
                  setVocabBusy(false);
                }
              }}
            >
              <h3 className="font-display text-gold" style={{ fontSize: '0.95rem', margin: 0 }}>
                + Bulk Add Daily Words (Comma / Space / Newline)
              </h3>
              <textarea
                className="neon-input"
                rows={3}
                placeholder="Paste words e.g. QUANTUM, NEBULA, HORIZON, VORTEX, PRISM..."
                value={bulkVocabText}
                onChange={(e) => setBulkVocabText(e.target.value.toUpperCase())}
                required
              />
              <button type="submit" className="btn-neon btn-gold" disabled={vocabBusy}>
                <Plus size={15} /> Bulk Save &amp; Sync to Live Game
              </button>
            </form>
          </div>

          {/* Searchable DB Words Table */}
          <div className="neon-card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <h3 className="font-display text-cyan" style={{ fontSize: '0.95rem', margin: 0 }}>
                Stored Database Words (Showing {(vocabData?.words || []).length} of {(vocabData?.dbWordCount ?? 0).toLocaleString()})
              </h3>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="neon-input"
                  style={{ width: 220, padding: '6px 10px', fontSize: '0.8rem' }}
                  placeholder="Search DB words..."
                  value={vocabSearch}
                  onChange={(e) => setVocabSearch(e.target.value)}
                />
                <button type="button" className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.78rem' }} onClick={() => loadVocab(vocabSearch)}>
                  <Search size={14} /> Search
                </button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
              {(vocabData?.words || []).map((w: any) => (
                <div
                  key={w.word}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(6,10,24,0.68)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="font-display text-cyan" style={{ fontSize: '0.84rem' }}>
                      {w.icon} {w.word}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.68rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {w.category} • {w.clueText}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost"
                    title="Delete word"
                    style={{ padding: 5, color: '#ff8ea0', borderColor: 'rgba(255,82,104,0.35)' }}
                    onClick={async () => {
                      await apiRequest(`/admin/vocabulary/${encodeURIComponent(w.word)}`, { method: 'DELETE' });
                      await loadVocab();
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PUZZLES & MODERATION REPORTS TAB */}
      {adminTab === 'puzzles' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="neon-card" style={{ padding: 20 }}>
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

          <div className="neon-card" style={{ padding: 20 }}>
            <h3 className="font-display text-gold" style={{ fontSize: '1rem', marginBottom: 10 }}>
              Player Reports ({reports.length})
            </h3>
            {reports.length === 0 ? (
              <div className="text-muted" style={{ fontSize: '0.84rem' }}>No open player reports.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {reports.map((r) => (
                  <div key={r.id} style={{ padding: 10, borderRadius: 10, background: 'rgba(6,10,24,0.65)', fontSize: '0.82rem' }}>
                    <strong>@{r.reporterUsername}</strong> reported <strong>@{r.reportedUsername}</strong>: {r.reason} ({r.status})
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
