import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Sparkles, Zap, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { soundEngine } from '../lib/sound';

export function AuthPage() {
  const { loginSuccess } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [forgotResult, setForgotResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [availCheck, setAvailCheck] = useState<{
    usernameAvailable: boolean | null;
    emailAvailable: boolean | null;
    usernameMessage: string | null;
    emailMessage: string | null;
  }>({ usernameAvailable: null, emailAvailable: null, usernameMessage: null, emailMessage: null });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'register') {
      setAvailCheck({ usernameAvailable: null, emailAvailable: null, usernameMessage: null, emailMessage: null });
      return;
    }
    const u = username.trim();
    const em = email.trim();
    if (u.length < 3 && !em.includes('@')) {
      setAvailCheck({ usernameAvailable: null, emailAvailable: null, usernameMessage: null, emailMessage: null });
      return;
    }
    const t = window.setTimeout(() => {
      const qs = new URLSearchParams();
      if (u.length >= 3) qs.set('username', u);
      if (em.includes('@')) qs.set('email', em);
      apiRequest(`/auth/check-availability?${qs.toString()}`)
        .then(setAvailCheck)
        .catch(() => {});
    }, 350);
    return () => clearTimeout(t);
  }, [mode, username, email]);

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotResult(null);
    setBusy(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      soundEngine.correct();
      setForgotResult(res);
    } catch (err: any) {
      soundEngine.wrong();
      setError(err.message || 'Email validation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setBusy(true);
    try {
      const payload =
        mode === 'login'
          ? { emailOrUsername: email, password }
          : {
              username,
              email,
              password,
              referralCode: referralCode.trim() || undefined,
            };
      const res = await apiRequest(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      soundEngine.correct();
      loginSuccess(res.accessToken, res.user);
    } catch (err: any) {
      soundEngine.wrong();
      setError(err.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPassword: string) => {
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ emailOrUsername: demoEmail, password: demoPassword }),
      });
      soundEngine.correct();
      loginSuccess(res.accessToken, res.user);
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className="neon-card pulse-glow" style={{ maxWidth: 460, width: '100%', padding: 32 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            className="badge-pill"
            style={{
              background: 'rgba(0,245,255,0.12)',
              color: 'var(--neon-cyan)',
              border: '1px solid rgba(0,245,255,0.4)',
              marginBottom: 12,
            }}
          >
            <Zap size={13} /> Free-to-Play Neon Word Battles
          </div>
          <h1 className="font-display" style={{ fontSize: '1.85rem', marginBottom: 6 }}>
            <span className="text-cyan">ZYP</span>
            <span className="text-magenta">WORD</span>
          </h1>
          <p className="text-muted" style={{ fontSize: '0.9rem' }}>
            Sign in with your Pro Player account to play and earn money
          </p>
        </div>

        {mode === 'forgot' ? (
          <form onSubmit={handleForgot} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="text-muted" style={{ fontSize: '0.8rem', display: 'block', marginBottom: 6 }}>
                Registered Email Address
              </label>
              <input
                className="neon-input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            {error && (
              <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(255,46,151,0.16)', border: '1px solid rgba(255,46,151,0.5)', color: '#ff94c8', fontSize: '0.86rem' }}>
                {error}
              </div>
            )}
            <button type="submit" className="btn-neon btn-magenta" disabled={busy}>
              {busy ? 'Sending...' : 'Send Reset Link & 1-Hr Temp Password'}
            </button>
            {forgotResult && (
              <div style={{ padding: 12, borderRadius: 12, background: 'rgba(34,243,163,0.12)', border: '1px solid var(--neon-green)', fontSize: '0.84rem' }}>
                <div className="text-green" style={{ fontWeight: 700, marginBottom: 4 }}>{forgotResult.message}</div>
                <div>Temp Password (1-hr expiry): <strong className="font-display text-gold">{forgotResult.devEmailPreview?.tempPassword}</strong></div>
                <button
                  type="button"
                  className="btn-neon"
                  style={{ width: '100%', marginTop: 10 }}
                  onClick={() => {
                    setPassword(forgotResult.devEmailPreview?.tempPassword || '');
                    setMode('login');
                  }}
                >
                  Use Temp Password to Sign In →
                </button>
              </div>
            )}
            <button type="button" className="btn-ghost" onClick={() => { setMode('login'); setError(''); }}>
              ← Back to Login
            </button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {mode === 'register' && (
            <div>
              <label className="text-muted" style={{ fontSize: '0.8rem', display: 'block', marginBottom: 6 }}>
                Player Username
              </label>
              <input
                className="neon-input"
                placeholder="e.g. cyberwolf"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
          )}

          <div>
            <label className="text-muted" style={{ fontSize: '0.8rem', display: 'block', marginBottom: 6 }}>
              {mode === 'login' ? 'Email or Username' : 'Email Address'}
            </label>
            <input
              className="neon-input"
              placeholder={mode === 'login' ? 'nova@zypword.com' : 'you@example.com'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            {mode === 'register' && availCheck.emailMessage && (
              <div style={{ color: '#FF5268', fontSize: '0.76rem', fontWeight: 700, marginTop: 4 }}>
                ✗ {availCheck.emailMessage}
              </div>
            )}
            {mode === 'register' && availCheck.emailAvailable === true && (
              <div style={{ color: '#29E68C', fontSize: '0.76rem', fontWeight: 700, marginTop: 4 }}>
                ✓ Email available
              </div>
            )}
            {mode === 'register' && availCheck.usernameMessage && (
              <div style={{ color: '#FF5268', fontSize: '0.76rem', fontWeight: 700, marginTop: 4 }}>
                ✗ {availCheck.usernameMessage}
              </div>
            )}
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="text-muted" style={{ fontSize: '0.8rem' }}>
                Password
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(''); setForgotResult(null); }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--neon-cyan)', fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline' }}
                >
                  Forgot Password?
                </button>
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <input
                className="neon-input"
                style={{ paddingRight: 42 }}
                type={showPass ? 'text' : 'password'}
                placeholder={mode === 'login' ? 'Password' : 'Password (min 6 chars)'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 4,
                }}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="text-muted" style={{ fontSize: '0.8rem', display: 'block', marginBottom: 6 }}>
                Confirm Password
              </label>
              <input
                className="neon-input"
                type={showPass ? 'text' : 'password'}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="text-muted" style={{ fontSize: '0.8rem', display: 'block', marginBottom: 6 }}>
                Friend Referral Code (Optional)
              </label>
              <input
                className="neon-input"
                placeholder="e.g. WRANOVA1"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              />
            </div>
          )}

          {error && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                background: 'rgba(255, 46, 151, 0.16)',
                border: '1px solid rgba(255, 46, 151, 0.5)',
                color: '#ff94c8',
                fontSize: '0.86rem',
              }}
            >
              {error}
            </div>
          )}

          <button type="submit" className="btn-neon" disabled={busy} style={{ marginTop: 4 }}>
            <Sparkles size={16} />
            {busy ? 'Connecting to Arena...' : mode === 'login' ? 'Enter Arena' : 'Join & Claim 100 Coins'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
          >
            {mode === 'login' ? 'New Player? Register Here' : 'Already have an account? Sign In'}
          </button>
        </form>
        )}

        <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid rgba(147,163,199,0.18)' }}>
          <div className="text-muted" style={{ fontSize: '0.78rem', marginBottom: 10, textAlign: 'center' }}>
            Quick Demo Access
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ flex: 1, fontSize: '0.8rem' }}
              onClick={() => quickLogin('nova@wordrusharena.com', 'Player@1234')}
              disabled={busy}
            >
              Player (Nova)
            </button>
            <button
              type="button"
              className="btn-ghost"
              style={{ flex: 1, fontSize: '0.8rem' }}
              onClick={() => quickLogin('admin@wordrusharena.com', 'Admin@1234')}
              disabled={busy}
            >
              Admin Demo
            </button>
          </div>
        </div>

        {/* Centered Android APK Download Icon at Bottom of Login Page */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
          <a
            href="/downloads/zypword-android.apk"
            download="ZypWord-Android.apk"
            title="Download ZypWord Android APK"
            onClick={() => soundEngine.click()}
            style={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 5,
              textDecoration: 'none',
              color: '#3DDC84',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                background: 'rgba(61, 220, 132, 0.14)',
                border: '1.5px solid rgba(61, 220, 132, 0.55)',
                boxShadow: '0 0 18px rgba(61, 220, 132, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="#3DDC84">
                <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.637.637 0 0 0-.83.22l-1.88 3.24a11.463 11.463 0 0 0-8.94 0L5.65 5.67a.643.643 0 0 0-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 0 0 1 18h22a10.78 10.78 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
              </svg>
            </div>
            <span style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.04em' }}>
              Download Android APK
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}
