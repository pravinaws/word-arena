import React, { useEffect, useState } from 'react';
import {
  Coins,
  Crown,
  Gamepad2,
  Gem,
  Gift,
  Home,
  LayoutGrid,
  LogOut,
  Music,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { HomeDashboard } from './pages/HomeDashboard';
import { GamesCatalogPage } from './pages/GamesCatalogPage';
import { PictureCrosswordPage } from './pages/PictureCrosswordPage';
import { PuzzleGame } from './pages/PuzzleGame';
import { MultiplayerRoom } from './pages/MultiplayerRoom';
import { RewardsReferral } from './pages/RewardsReferral';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { KotlinPreviewPage } from './pages/KotlinPreviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { CurrencyPopup } from './components/CurrencyPopup';
import { InstallAppBanner } from './components/InstallAppBanner';
import { soundEngine } from './lib/sound';

function AdminPortalGate() {
  const { user, loginSuccess, logout } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (user && (user.role === 'admin' || user.role === 'moderator')) {
    return (
      <div className="layout-shell" style={{ paddingTop: 18, paddingBottom: 32 }}>
        <AdminDashboard standalone onLogout={logout} />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="neon-card pulse-glow" style={{ width: '100%', maxWidth: 420, padding: 28, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ textAlign: 'center' }}>
          <div className="font-display" style={{ fontSize: '1.4rem', fontWeight: 900, letterSpacing: '0.1em' }}>
            <span className="text-cyan">ZYP</span><span className="text-magenta">WORD</span>
          </div>
          <div className="font-display text-gold" style={{ fontSize: '0.85rem', marginTop: 4 }}>
            ADMIN COMMAND PORTAL
          </div>
          <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
            Sign in with your Administrator credentials to view live players, map &amp; financials.
          </div>
        </div>

        {user && user.role !== 'admin' && user.role !== 'moderator' && (
          <div style={{ padding: 12, borderRadius: 10, background: 'rgba(255,82,104,0.14)', border: '1px solid rgba(255,82,104,0.45)', color: '#ff9eb0', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span>Signed in as <strong>@{user.username}</strong> (Player). Admin access is required for /admin.</span>
            <button type="button" className="btn-ghost" onClick={logout} style={{ alignSelf: 'flex-start', padding: '5px 10px', fontSize: '0.74rem' }}>
              Switch to Admin Account
            </button>
          </div>
        )}

        {err && (
          <div style={{ padding: 10, borderRadius: 10, background: 'rgba(255,82,104,0.15)', color: '#ff8ea0', fontSize: '0.8rem' }}>
            {err}
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr('');
            try {
              const { apiRequest } = await import('./lib/api');
              const res = await apiRequest('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ emailOrUsername: identifier.trim(), password }),
              });
              if (res?.user?.role !== 'admin' && res?.user?.role !== 'moderator') {
                setErr('This account does not have Admin privileges.');
              } else {
                loginSuccess(res.accessToken, res.user);
              }
            } catch (ex: any) {
              setErr(ex?.message || 'Invalid admin credentials');
            } finally {
              setBusy(false);
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <input
            className="neon-input"
            placeholder="Admin Email or Username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
          <input
            className="neon-input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit" className="btn-neon btn-magenta" disabled={busy}>
            <Shield size={15} /> {busy ? 'Signing in...' : 'Sign In to Admin Dashboard'}
          </button>
        </form>

        <a href="/" className="text-muted" style={{ textAlign: 'center', fontSize: '0.76rem', textDecoration: 'none', marginTop: 4 }}>
          ← Return to ZypWord Player App
        </a>
      </div>
    </div>
  );
}

function ArenaAppShell() {
  const { user, loading, logout } = useAuth();
  const isAdminRoute =
    typeof window !== 'undefined' &&
    window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/admin';
  const initialPreview =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === 'kotlin';
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 860 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  });
  const [tab, setTab] = useState(initialPreview ? 'kotlin' : 'home');
  const [sfx, setSfx] = useState(() => soundEngine.isSfxEnabled());
  const [music, setMusic] = useState(() => soundEngine.isMusicEnabled());
  const [currencyPopup, setCurrencyPopup] = useState<'coins' | 'gems' | null>(null);

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setSfx(soundEngine.isSfxEnabled());
      setMusic(soundEngine.isMusicEnabled());
    });
  }, []);

  useEffect(() => {
    const onResize = () => {
      setIsMobileViewport(
        window.innerWidth <= 860 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent),
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="font-display text-cyan">LOADING ZYPWORD...</div>
      </div>
    );
  }

  // Dedicated /admin route — works on desktop & mobile directly
  if (isAdminRoute) {
    return <AdminPortalGate />;
  }

  // On any Mobile Browser / Mobile Tab, automatically display the full-screen Kotlin Mobile UI!
  if (isMobileViewport) {
    return <KotlinPreviewPage fullScreenMobile />;
  }

  if (initialPreview) {
    return (
      <div className="layout-shell">
        <KotlinPreviewPage />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  if (user.mustChangePassword) {
    return (
      <div className="layout-shell" style={{ maxWidth: 460, paddingTop: 60 }}>
        <div className="neon-card pulse-glow" style={{ padding: 28 }}>
          <h2 className="font-display text-cyan" style={{ fontSize: '1.3rem', marginBottom: 8 }}>
            SET YOUR CUSTOM PASSWORD
          </h2>
          <p className="text-muted" style={{ fontSize: '0.86rem', marginBottom: 16 }}>
            You signed in with a temporary password. Set a new custom password to continue playing.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const np = String(fd.get('newPassword') || '');
              const cp = String(fd.get('confirmPassword') || '');
              if (np.length < 6 || np !== cp) {
                alert('Passwords must match and be at least 6 characters.');
                return;
              }
              const { apiRequest } = await import('./lib/api');
              await apiRequest('/auth/update-password', {
                method: 'POST',
                body: JSON.stringify({ newPassword: np }),
              });
              window.location.reload();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <input name="newPassword" type="password" className="neon-input" placeholder="New Custom Password (min 6 chars)" required />
            <input name="confirmPassword" type="password" className="neon-input" placeholder="Confirm Custom Password" required />
            <button type="submit" className="btn-neon btn-magenta">Update Password &amp; Continue →</button>
          </form>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'multiplayer', label: 'Lobby', icon: Users },
    { id: 'rewards', label: 'Wallet', icon: Gift },
    { id: 'crossword', label: 'Crossword', icon: Sparkles },
    { id: 'leaderboard', label: 'Ranks', icon: Trophy },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'kotlin', label: 'Android UI', icon: Smartphone },
  ];
  if (user.role === 'admin' || user.role === 'moderator') {
    navItems.push({ id: 'admin', label: 'Admin', icon: Shield });
  }

  const xpPct = Math.min(100, Math.round(((user.xp % 300) / 300) * 100));

  return (
    <div className="layout-shell">
      <CurrencyPopup
        kind={currencyPopup}
        onClose={() => setCurrencyPopup(null)}
        onOpenWallet={() => setTab('rewards')}
      />

      {/* Floating Transparent 2027 AAA Single-Row Gaming Header */}
      <header
        className="nav-bar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'transparent',
          border: 'none',
          boxShadow: 'none',
          padding: '24px 8px 12px',
          pointerEvents: 'none',
        }}
      >
        {/* Top-Center Subtle Watermark ZYPWORD Logo */}
        <div
          className="font-display"
          style={{
            position: 'absolute',
            top: 6,
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '0.72rem',
            fontWeight: 900,
            letterSpacing: '0.24em',
            opacity: 0.45,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            textShadow: '0 0 12px rgba(54,229,255,0.45)',
          }}
        >
          <span className="text-cyan">ZYP</span>
          <span className="text-magenta">WORD</span>
        </div>
        {/* Left: Compact Avatar + very small username + small Level • Trophies */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', flexShrink: 0, pointerEvents: 'auto' }} onClick={() => setTab('home')}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 11,
              background: 'linear-gradient(135deg, #36E5FF, #773BFF)',
              border: '1.5px solid #FFCA57',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '0.9rem',
              color: '#090B1A',
            }}
          >
            {user.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div style={{ lineHeight: 1.15 }}>
            <div style={{ fontWeight: 700, fontSize: '0.72rem', color: '#F2F6FF', whiteSpace: 'nowrap' }}>
              {user.username || user.displayName}
            </div>
            <div style={{ fontSize: '0.62rem', color: '#98A7CD', marginTop: 1, whiteSpace: 'nowrap' }}>
              Level {user.level} • 🏆 {user.trophies ?? 0}
            </div>
            <div style={{ width: 62, height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.12)', marginTop: 3, overflow: 'hidden' }}>
              <div style={{ width: `${xpPct}%`, height: '100%', background: 'linear-gradient(90deg, #36E5FF, #FFCA57)' }} />
            </div>
          </div>
        </div>

        {/* Center Single-Row Navigation */}
        <nav style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: 5, flexShrink: 0, pointerEvents: 'auto' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                className={active ? 'btn-neon' : 'btn-ghost'}
                style={{ padding: '6px 10px', fontSize: '0.74rem', whiteSpace: 'nowrap', gap: 5 }}
                onClick={() => {
                  soundEngine.click();
                  setTab(item.id);
                }}
              >
                <Icon size={13} /> {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right Compact Currency HUD Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', flexShrink: 0, pointerEvents: 'auto' }}>
          <button type="button" className="hud-currency-pill text-gold" style={{ fontSize: '0.75rem', padding: '3px 5px 3px 8px' }} onClick={() => setCurrencyPopup('coins')}>
            <Coins size={13} /> {user.coinBalance.toLocaleString()}
            <span className="hud-plus-btn" style={{ width: 17, height: 17, fontSize: '0.75rem' }}>+</span>
          </button>
          <button type="button" className="hud-currency-pill text-cyan" style={{ fontSize: '0.75rem', padding: '3px 5px 3px 8px' }} onClick={() => setCurrencyPopup('gems')}>
            <Gem size={13} /> {(user.gemBalance ?? 50).toLocaleString()}
            <span className="hud-plus-btn" style={{ width: 17, height: 17, fontSize: '0.75rem' }}>+</span>
          </button>
          <button type="button" className="hud-currency-pill text-green" style={{ fontSize: '0.75rem', padding: '3px 7px' }} onClick={() => setTab('rewards')} title="Daily Lives">
            <Zap size={13} /> {user.playChances ?? 5}
          </button>
          <button
            className="btn-ghost"
            title="Toggle SFX"
            style={{ padding: 6 }}
            onClick={() => {
              const next = !sfx;
              setSfx(next);
              soundEngine.setSfxEnabled(next);
            }}
          >
            {sfx ? <Volume2 size={14} className="text-cyan" /> : <VolumeX size={14} />}
          </button>
          <button
            className="btn-ghost"
            title="Toggle Music"
            style={{ padding: 6, borderColor: music ? 'var(--neon-purple)' : undefined }}
            onClick={() => setMusic(soundEngine.toggleMusic())}
          >
            <Music size={14} className={music ? 'text-purple' : ''} />
          </button>
          <button className="btn-ghost" title="Logout" style={{ padding: 6 }} onClick={logout}>
            <LogOut size={14} />
          </button>
        </div>
      </header>

      <main>
        {tab === 'home' && <HomeDashboard onNavigate={setTab} />}
        {tab === 'crossword' && <PictureCrosswordPage />}
        {tab === 'games' && <GamesCatalogPage onNavigate={setTab} />}
        {tab === 'multiplayer' && <MultiplayerRoom />}
        {tab === 'puzzle' && <PuzzleGame />}
        {tab === 'leaderboard' && <LeaderboardPage />}
        {tab === 'rewards' && <RewardsReferral />}
        {tab === 'settings' && <SettingsPage onNavigate={setTab} />}
        {tab === 'kotlin' && <KotlinPreviewPage />}
        {tab === 'admin' && <AdminDashboard />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <InstallAppBanner />
      <ArenaAppShell />
    </AuthProvider>
  );
}
