import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Coins,
  Copy,
  FileText,
  Gem,
  HelpCircle,
  History,
  LogOut,
  MapPin,
  Music,
  Shield,
  Sliders,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wallet,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';

const INDIA_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

type SettingsSection =
  | 'profile'
  | 'audio'
  | 'leaderboard'
  | 'wallet'
  | 'transactions'
  | 'location'
  | 'terms'
  | 'privacy';

export function SettingsPage({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { user, refreshUser, logout } = useAuth();
  const [active, setActive] = useState<SettingsSection>('profile');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  // Audio state synced with soundEngine
  const [musicOn, setMusicOn] = useState(soundEngine.isMusicEnabled());
  const [sfxOn, setSfxOn] = useState(soundEngine.isSfxEnabled());
  const [musicVol, setMusicVol] = useState(Math.round(soundEngine.getMusicVolume() * 100));
  const [sfxVol, setSfxVol] = useState(Math.round(soundEngine.getSfxVolume() * 100));
  const [vibration, setVibration] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Wallet, transactions & location
  const [txs, setTxs] = useState<any[]>([]);
  const [txFilter, setTxFilter] = useState<'all' | 'added' | 'rewards' | 'spent'>('all');
  const [selectedState, setSelectedState] = useState('Maharashtra');
  const [summary, setSummary] = useState<any>(null);

  useEffect(() => {
    const unsub = soundEngine.subscribe(() => {
      setMusicOn(soundEngine.isMusicEnabled());
      setSfxOn(soundEngine.isSfxEnabled());
      setMusicVol(Math.round(soundEngine.getMusicVolume() * 100));
      setSfxVol(Math.round(soundEngine.getSfxVolume() * 100));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (user?.displayName) setDisplayName(user.displayName);
    apiRequest('/wallet/transactions')
      .then((res) => setTxs(Array.isArray(res) ? res : res?.transactions || []))
      .catch(() => {});
    apiRequest('/leaderboard/my-history')
      .then((mh) => {
        setSummary(mh?.summary || null);
        if (mh?.summary?.stateName) setSelectedState(mh.summary.stateName);
      })
      .catch(() => {});
  }, [user?.id]);

  if (!user) return null;

  const filteredTxs = txs.filter((t) => {
    const amt = Number(t.amount ?? 0);
    const type = String(t.type || t.category || '').toLowerCase();
    if (txFilter === 'added') return amt > 0 && (type.includes('purchase') || type.includes('razorpay') || type.includes('deposit') || type.includes('topup') || type.includes('gem'));
    if (txFilter === 'rewards') return amt > 0 && (type.includes('win') || type.includes('reward') || type.includes('refer') || type.includes('bonus') || type.includes('level'));
    if (txFilter === 'spent') return amt < 0 || type.includes('withdraw') || type.includes('entry') || type.includes('fee');
    return true;
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await apiRequest('/users/settings', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, soundEnabled: sfxOn, musicEnabled: musicOn }),
      });
      await refreshUser();
      setNotice('Profile & audio settings saved.');
      soundEngine.notify();
    } catch (err: any) {
      setNotice(err?.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLocation = async (st: string) => {
    setSelectedState(st);
    setNotice('');
    try {
      await apiRequest('/leaderboard/my-state', {
        method: 'PATCH',
        body: JSON.stringify({ stateName: st }),
      });
      setNotice(`Location updated to ${st}, India (synced with State Leaderboard).`);
      soundEngine.notify();
    } catch {
      setNotice(`Location set to ${st}, India.`);
    }
  };

  const menuGroups: { title: string; items: { id: SettingsSection; label: string; sub: string; icon: any; badge?: string }[] }[] = [
    {
      title: 'PLAYER ACCOUNT',
      items: [
        { id: 'profile', label: 'Profile', sub: `${user.displayName} • Level ${user.level}`, icon: User },
        { id: 'leaderboard', label: 'Leaderboard & Ranks', sub: `${selectedState} • All-India Podium`, icon: Trophy },
      ],
    },
    {
      title: 'WALLET & LEDGER',
      items: [
        { id: 'wallet', label: 'Wallet Balance', sub: `${user.coinBalance.toLocaleString()} C • ${user.gemBalance ?? 50} Gems`, icon: Wallet },
        { id: 'transactions', label: 'Added Transactions', sub: `${txs.length} recorded entries`, icon: History, badge: String(txs.length) },
      ],
    },
    {
      title: 'GAME SETTINGS',
      items: [
        { id: 'audio', label: 'Audio, Music & Controls', sub: `Music ${musicOn ? 'ON' : 'OFF'} • SFX ${sfxOn ? 'ON' : 'OFF'}`, icon: Sliders, badge: musicOn ? 'ON' : 'OFF' },
        { id: 'location', label: 'Location & Region', sub: `${selectedState}, India`, icon: MapPin },
      ],
    },
    {
      title: 'LEGAL & SUPPORT',
      items: [
        { id: 'terms', label: 'Terms & Conditions', sub: 'Fair Play & Arena Rules', icon: FileText },
        { id: 'privacy', label: 'Privacy Policy & Help', sub: 'play@zypword.com • v2.7.0', icon: Shield },
      ],
    },
  ];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) 1fr', gap: 18, alignItems: 'start' }}>
      {/* Left Gaming Settings Menu List */}
      <div className="neon-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottom: '1px solid rgba(54,229,255,0.2)' }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #36E5FF, #773BFF)',
              border: '2px solid #FFCA57',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '1.15rem',
              color: '#090B1A',
            }}
          >
            {user.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="font-display" style={{ fontSize: '0.96rem', fontWeight: 800, color: '#F2F6FF' }}>{user.displayName}</div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>@{user.username} • LVL {user.level}</div>
          </div>
        </div>

        {menuGroups.map((group) => (
          <div key={group.title} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: '0.66rem', fontWeight: 800, letterSpacing: '0.12em', color: '#7c8db5', paddingLeft: 6 }}>
              {group.title}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isAct = active === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.click();
                    setActive(item.id);
                    setNotice('');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: isAct ? '1px solid rgba(54,229,255,0.65)' : '1px solid rgba(255,255,255,0.06)',
                    background: isAct ? 'rgba(54,229,255,0.14)' : 'rgba(9,11,26,0.45)',
                    color: '#F2F6FF',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <Icon size={17} className={isAct ? 'text-cyan' : 'text-muted'} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>{item.label}</div>
                    <div className="text-muted" style={{ fontSize: '0.7rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.sub}</div>
                  </div>
                  {item.badge && (
                    <span className="badge badge-cyan" style={{ fontSize: '0.64rem', padding: '2px 7px' }}>{item.badge}</span>
                  )}
                  <ChevronRight size={15} className="text-muted" />
                </button>
              );
            })}
          </div>
        ))}

        <button
          type="button"
          className="btn-ghost"
          style={{ borderColor: 'rgba(255,82,104,0.45)', color: '#ff8ea0', marginTop: 4 }}
          onClick={logout}
        >
          <LogOut size={15} /> Sign Out
        </button>
      </div>

      {/* Right Detail Panel */}
      <div className="neon-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {notice && (
          <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(41,230,140,0.14)', border: '1px solid rgba(41,230,140,0.45)', color: '#29E68C', fontSize: '0.84rem', fontWeight: 700 }}>
            {notice}
          </div>
        )}

        {active === 'profile' && (
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <User size={18} /> Player Profile
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              <div style={{ background: 'rgba(9,11,26,0.65)', padding: 12, borderRadius: 12 }}>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>Player ID</div>
                <div className="font-display text-cyan" style={{ fontSize: '0.9rem' }}>WRA-{user.id.slice(0, 6).toUpperCase()}</div>
              </div>
              <div style={{ background: 'rgba(9,11,26,0.65)', padding: 12, borderRadius: 12 }}>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>Level &amp; Trophies</div>
                <div className="font-display text-gold" style={{ fontSize: '0.9rem' }}>LVL {user.level} • 🏆 {user.trophies ?? 0}</div>
              </div>
              <div style={{ background: 'rgba(9,11,26,0.65)', padding: 12, borderRadius: 12 }}>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>Total Wins</div>
                <div className="font-display text-green" style={{ fontSize: '0.9rem' }}>{summary?.totalWins ?? user.totalWins ?? 0} Wins</div>
              </div>
            </div>

            <div>
              <label className="text-muted" style={{ fontSize: '0.78rem', display: 'block', marginBottom: 6 }}>Display Name</label>
              <input className="neon-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
            </div>

            <div>
              <label className="text-muted" style={{ fontSize: '0.78rem', display: 'block', marginBottom: 6 }}>Your Referral Code (+25 Coins per invite)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="neon-input font-display text-cyan" style={{ flex: 1 }}>{user.referralCode}</div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    navigator.clipboard?.writeText(user.referralCode);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <button type="submit" className="btn-neon" disabled={saving} style={{ alignSelf: 'flex-start' }}>
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        )}

        {active === 'audio' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sliders size={18} /> Audio, Music &amp; Game Controls
            </h2>

            <div style={{ background: 'rgba(9,11,26,0.6)', padding: 14, borderRadius: 14, border: '1px solid rgba(119,59,255,0.35)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Background Arena Music</div>
                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>Auto-starts ON when game opens; switch OFF manually anytime</div>
                </div>
                <button
                  type="button"
                  className={musicOn ? 'btn-neon btn-magenta' : 'btn-ghost'}
                  onClick={() => soundEngine.setMusicEnabled(!musicOn)}
                >
                  <Music size={14} /> {musicOn ? 'ON' : 'OFF'}
                </button>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.78rem' }}>
                <span className="text-muted" style={{ width: 95 }}>Music Volume</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={musicVol}
                  onChange={(e) => soundEngine.setMusicVolume(Number(e.target.value) / 100)}
                  style={{ flex: 1 }}
                />
                <span style={{ width: 38, textAlign: 'right' }}>{musicVol}%</span>
              </label>
            </div>

            <div style={{ background: 'rgba(9,11,26,0.6)', padding: 14, borderRadius: 14, border: '1px solid rgba(54,229,255,0.3)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Sound Effects (SFX)</div>
                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>Button clicks, coin drops, win fanfare &amp; puzzle feedback</div>
                </div>
                <button
                  type="button"
                  className={sfxOn ? 'btn-neon' : 'btn-ghost'}
                  onClick={() => soundEngine.setSfxEnabled(!sfxOn)}
                >
                  {sfxOn ? <Volume2 size={14} /> : <VolumeX size={14} />} {sfxOn ? 'ON' : 'OFF'}
                </button>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.78rem' }}>
                <span className="text-muted" style={{ width: 95 }}>SFX Volume</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sfxVol}
                  onChange={(e) => soundEngine.setSfxVolume(Number(e.target.value) / 100)}
                  style={{ flex: 1 }}
                />
                <span style={{ width: 38, textAlign: 'right' }}>{sfxVol}%</span>
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
              {[
                { label: 'Push Notifications', val: notifications, set: setNotifications, icon: Bell },
                { label: 'Tile Haptics / Vibration', val: vibration, set: setVibration, icon: Zap },
                { label: 'Reduced Motion', val: reducedMotion, set: setReducedMotion, icon: Sliders },
              ].map((row) => (
                <label
                  key={row.label}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'rgba(9,11,26,0.55)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    cursor: 'pointer',
                    fontSize: '0.84rem',
                  }}
                >
                  <span>{row.label}</span>
                  <input type="checkbox" checked={row.val} onChange={(e) => row.set(e.target.checked)} />
                </label>
              ))}
            </div>
          </div>
        )}

        {active === 'leaderboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 className="font-display text-gold" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Trophy size={18} /> Leaderboard &amp; Competitive Standing
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              <div style={{ background: 'rgba(9,11,26,0.65)', padding: 14, borderRadius: 12 }}>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>Region / State</div>
                <div className="font-display text-cyan">{selectedState}</div>
              </div>
              <div style={{ background: 'rgba(9,11,26,0.65)', padding: 14, borderRadius: 12 }}>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>Matches Won</div>
                <div className="font-display text-green">{summary?.totalWins ?? user.totalWins ?? 0}</div>
              </div>
              <div style={{ background: 'rgba(9,11,26,0.65)', padding: 14, borderRadius: 12 }}>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>XP Score</div>
                <div className="font-display text-gold">{user.xp.toLocaleString()} XP</div>
              </div>
            </div>
            <button type="button" className="btn-neon btn-gold" style={{ alignSelf: 'flex-start' }} onClick={() => onNavigate('leaderboard')}>
              <Trophy size={15} /> Open Full India &amp; State Leaderboard →
            </button>
          </div>
        )}

        {active === 'wallet' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 className="font-display text-gold" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Wallet size={18} /> Wallet Balance Overview
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
              <div style={{ background: 'rgba(255,202,87,0.1)', border: '1px solid rgba(255,202,87,0.35)', padding: 16, borderRadius: 14 }}>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>Coin Balance</div>
                <div className="font-display text-gold" style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Coins size={18} /> {user.coinBalance.toLocaleString()} C
                </div>
                <div className="text-muted" style={{ fontSize: '0.72rem', marginTop: 4 }}>≈ ₹{(user.coinBalance / 10).toFixed(1)}</div>
              </div>
              <div style={{ background: 'rgba(54,229,255,0.1)', border: '1px solid rgba(54,229,255,0.35)', padding: 16, borderRadius: 14 }}>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>Gem Balance</div>
                <div className="font-display text-cyan" style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Gem size={18} /> {(user.gemBalance ?? 50).toLocaleString()}
                </div>
                <div className="text-muted" style={{ fontSize: '0.72rem', marginTop: 4 }}>1 Gem = +1 Play Chance</div>
              </div>
              <div style={{ background: 'rgba(41,230,140,0.1)', border: '1px solid rgba(41,230,140,0.35)', padding: 16, borderRadius: 14 }}>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>Play Chances</div>
                <div className="font-display text-green" style={{ fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={18} /> {user.playChances ?? 5}
                </div>
                <div className="text-muted" style={{ fontSize: '0.72rem', marginTop: 4 }}>Daily Free + Gem Refills</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn-neon btn-gold" onClick={() => onNavigate('rewards')}>
                Add Coins / Manage Wallet →
              </button>
              <button type="button" className="btn-ghost" onClick={() => setActive('transactions')}>
                View Added Transactions ({txs.length})
              </button>
            </div>
          </div>
        )}

        {active === 'transactions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={18} /> Added Transactions &amp; Ledger
              </h2>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    ['all', 'All'],
                    ['added', 'Added'],
                    ['rewards', 'Winnings'],
                    ['spent', 'Spent'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={txFilter === key ? 'btn-neon' : 'btn-ghost'}
                    style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                    onClick={() => setTxFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredTxs.length === 0 ? (
              <div className="text-muted" style={{ padding: 24, textAlign: 'center', background: 'rgba(9,11,26,0.5)', borderRadius: 12 }}>
                No transactions found in this category yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
                {filteredTxs.map((t: any, idx: number) => {
                  const amt = Number(t.amount ?? 0);
                  const positive = amt >= 0;
                  return (
                    <div
                      key={t.id || idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: 'rgba(9,11,26,0.6)',
                        border: '1px solid rgba(255,255,255,0.06)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{t.description || t.type || 'Wallet Activity'}</div>
                        <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                          {t.createdAt ? new Date(t.createdAt).toLocaleString() : 'Recent'}
                        </div>
                      </div>
                      <div className={positive ? 'text-green font-display' : 'text-magenta font-display'} style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                        {positive ? '+' : ''}{amt.toLocaleString()} {t.currency === 'GEMS' ? 'Gems' : 'C'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {active === 'location' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={18} /> Location &amp; State Leaderboard Region
            </h2>
            <p className="text-muted" style={{ fontSize: '0.82rem' }}>
              Select your state to compete on your India State-Level Leaderboard and receive localized arena events.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="text-muted" style={{ fontSize: '0.75rem', display: 'block', marginBottom: 6 }}>Country</label>
                <input className="neon-input" value="India (IN)" readOnly />
              </div>
              <div>
                <label className="text-muted" style={{ fontSize: '0.75rem', display: 'block', marginBottom: 6 }}>State / Union Territory</label>
                <select
                  className="neon-input"
                  value={selectedState}
                  onChange={(e) => handleSaveLocation(e.target.value)}
                >
                  {INDIA_STATES.map((st) => (
                    <option key={st} value={st} style={{ background: '#090B1A', color: '#F2F6FF' }}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {active === 'terms' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={18} /> Terms &amp; Conditions
            </h2>
            <div className="text-muted" style={{ fontSize: '0.82rem', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p><strong>1. Fair Play &amp; Skill Gaming:</strong> ZypWord is a skill-based word and picture-crossword arena. Automated bots, scripts, multiple accounts, or exploiting lobby timers are strictly prohibited and result in account suspension.</p>
              <p><strong>2. Lobby Entry &amp; Auto-Refunds:</strong> Multiplayer rooms require minimum players before the 50-second countdown completes. If minimum players do not join, all entry coins are automatically refunded to your wallet. Leaving an active match forfeits the entry fee.</p>
              <p><strong>3. Wallet &amp; Rewards:</strong> Coins, Gems, XP, and Trophies are tracked on our server-authoritative ledger. Minimum withdrawal thresholds and platform service margins apply as displayed in the Wallet screen.</p>
              <p><strong>4. Account Security:</strong> Keep your credentials private. Sessions remain securely active until you explicitly sign out.</p>
            </div>
          </div>
        )}

        {active === 'privacy' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <HelpCircle size={18} /> Privacy Policy &amp; Player Support
            </h2>
            <div className="text-muted" style={{ fontSize: '0.82rem', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p><strong>Data Protection:</strong> Your email, encrypted password hash, match history, and wallet ledger are stored securely and never sold to third parties.</p>
              <p><strong>Support &amp; Disputes:</strong> For wallet inquiries, account recovery, or bug reports, contact our player support team at <strong className="text-cyan">play@zypword.com</strong>.</p>
              <p><strong>Application Version:</strong> ZypWord Arena v2.7.0 (Web &amp; Android)</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
