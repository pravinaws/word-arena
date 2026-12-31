import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Check,
  Coins,
  Copy,
  Crown,
  Gem,
  Gift,
  History,
  PlusCircle,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';
import { RazorpayCheckoutModal, RazorpayOrderData } from '../components/RazorpayCheckoutModal';

export function RewardsReferral() {
  const { refreshUser } = useAuth();
  const [wallet, setWallet] = useState<any>(null);
  const [txs, setTxs] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [units, setUnits] = useState(1);
  const [customInr, setCustomInr] = useState(100);
  const [rzpOrder, setRzpOrder] = useState<RazorpayOrderData | null>(null);
  const [withdrawCoins, setWithdrawCoins] = useState(5000);
  const [payoutDest, setPayoutDest] = useState('player@upi');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const loadAll = async () => {
    const [w, t, r, wd] = await Promise.all([
      apiRequest('/wallet'),
      apiRequest('/wallet/transactions'),
      apiRequest('/referrals/me'),
      apiRequest('/wallet/withdrawals'),
    ]);
    setWallet(w);
    setTxs(t);
    setReferrals(r);
    setWithdrawals(wd);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const runAction = async (fn: () => Promise<string>) => {
    setBusy(true);
    setToast(null);
    try {
      const msg = await fn();
      soundEngine.correct();
      setToast({ ok: true, text: msg });
      await loadAll();
      await refreshUser();
    } catch (err: any) {
      soundEngine.wrong();
      setToast({ ok: false, text: err.message || 'Action failed' });
    } finally {
      setBusy(false);
    }
  };

  const openRazorpayCheckout = async (payload: { amountInr?: number; targetType: 'coins' | 'gems'; packId?: string }) => {
    setBusy(true);
    setToast(null);
    try {
      const order = await apiRequest('/wallet/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      soundEngine.click();
      setRzpOrder(order);
    } catch (err: any) {
      soundEngine.wrong();
      setToast({ ok: false, text: err.message || 'Could not start Razorpay checkout' });
    } finally {
      setBusy(false);
    }
  };

  const handlePurchaseCoins = (amountInr: number) =>
    openRazorpayCheckout({ amountInr, targetType: 'coins' });

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    runAction(async () => {
      const res = await apiRequest('/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({ coins: withdrawCoins, payoutDestination: payoutDest }),
      });
      return `Withdrawal request submitted! ${res.withdrawal.coinsRequested} Coins → ₹${res.withdrawal.netPayoutInr} net (after ₹${res.withdrawal.ownerMarginInr} 5% platform margin).`;
    });
  };

  const handleTopUp = (packId: string, name: string) =>
    runAction(async () => {
      await apiRequest('/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ packId }),
      });
      return `Added ${name} to your Pro Virtual Wallet!`;
    });

  const handleConvert = (direction: 'GEMS_TO_COINS' | 'COINS_TO_GEMS') =>
    runAction(async () => {
      await apiRequest('/wallet/convert', {
        method: 'POST',
        body: JSON.stringify({ direction, units }),
      });
      return direction === 'GEMS_TO_COINS'
        ? `Converted ${units * 10} Gems → ${units * 250} Virtual Coins!`
        : `Converted ${units * 300} Coins → ${units * 10} Arena Gems!`;
    });

  const handlePurchaseGems = (packId: string) =>
    openRazorpayCheckout({ targetType: 'gems', packId });

  const handleBuyChances = (option: 'gems_1' | 'gems_5' | 'coins_1' | 'coins_5', label: string) =>
    runAction(async () => {
      await apiRequest('/wallet/buy-chances', {
        method: 'POST',
        body: JSON.stringify({ option }),
      });
      return `Refilled Play Chances (${label})!`;
    });

  const handleFreeChance = () =>
    runAction(async () => {
      await apiRequest('/wallet/claim-free-chance', { method: 'POST' });
      return 'Claimed +1 Free Hourly Pro Play Chance!';
    });

  const copyCode = () => {
    if (!referrals?.referralCode) return;
    navigator.clipboard?.writeText(referrals.referralCode);
    soundEngine.click();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const claimReferrals = () =>
    runAction(async () => {
      const res = await apiRequest('/referrals/claim', { method: 'POST' });
      return `Claimed +${res.coinsAwarded} Virtual Coins & +${res.xpAwarded} XP!`;
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <RazorpayCheckoutModal
        order={rzpOrder}
        onClose={() => setRzpOrder(null)}
        onSuccess={async (res) => {
          setToast({
            ok: true,
            text: `Razorpay Verified (${res.paymentId}) • Credited ${
              res.coinsCredited > 0 ? `+${res.coinsCredited} Coins` : `+${res.gemsCredited} Gems`
            }!`,
          });
          await loadAll();
          await refreshUser();
        }}
      />

      {/* Header + Pro Badge */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="font-display text-gold" style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Crown size={22} /> GAMING WALLET • RAZORPAY
          </h2>
          <p className="text-muted" style={{ fontSize: '0.82rem' }}>
            Add Coins via Bank / UPI / Card (₹1 = 10 Coins) • Withdraw ≥ 5,000 Coins • Unlimited Gems
          </p>
        </div>
        <span
          className="badge-pill"
          style={{
            background: 'linear-gradient(135deg, rgba(255,46,151,0.3), rgba(155,92,255,0.35))',
            color: '#fff',
            border: '1px solid rgba(255,46,151,0.65)',
            padding: '7px 14px',
          }}
        >
          <Crown size={14} className="text-gold" /> PRO PLAYER ACTIVE
        </span>
      </div>

      {toast && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            background: toast.ok ? 'rgba(34,243,163,0.14)' : 'rgba(255,46,151,0.16)',
            border: `1px solid ${toast.ok ? 'var(--neon-green)' : 'var(--neon-magenta)'}`,
            color: toast.ok ? 'var(--neon-green)' : '#ff99cc',
            fontWeight: 600,
          }}
        >
          {toast.text}
        </div>
      )}

      {/* 3-Bucket Virtual Wallet Cards */}
      <div className="grid-3">
        <div className="neon-card" style={{ padding: 22 }}>
          <div className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 6 }}>Virtual Coins (Soft Currency)</div>
          <div className="font-display text-gold" style={{ fontSize: '2rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Coins size={26} /> {wallet?.coinBalance?.toLocaleString() ?? 0}
          </div>
          <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: 6 }}>
            Lifetime Won/Earned: {wallet?.lifetimeCoinsEarned?.toLocaleString() ?? 0}
          </div>
        </div>

        <div className="neon-card" style={{ padding: 22, borderColor: 'rgba(0,245,255,0.45)' }}>
          <div className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 6 }}>Arena Gems (Pro Credits)</div>
          <div className="font-display text-cyan" style={{ fontSize: '2rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Gem size={26} /> {wallet?.gemBalance?.toLocaleString() ?? 50}
          </div>
          <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: 6 }}>
            Lifetime Gems: {wallet?.lifetimeGemsEarned?.toLocaleString() ?? 50}
          </div>
        </div>

        <div className="neon-card neon-card-magenta" style={{ padding: 22 }}>
          <div className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 6 }}>Play Chances (Arena Energy)</div>
          <div className="font-display text-green" style={{ fontSize: '2rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Zap size={26} /> {wallet?.playChances ?? 5}
          </div>
          <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: 6 }}>
            1 Chance enters a Pro Arena (1st place wins +1 Bonus Chance!)
          </div>
        </div>
      </div>

      {/* Add Balance via Razorpay (Bank / UPI / Card → Coins) + Withdraw Coins */}
      <div className="grid-2">
        <div className="neon-card" style={{ padding: 24, borderColor: 'rgba(51,149,255,0.55)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h3 className="font-display text-gold" style={{ fontSize: '1.04rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Coins size={19} /> Add Balance → Coins
            </h3>
            <span className="badge-pill" style={{ background: 'rgba(51,149,255,0.2)', color: '#60A5FA', fontSize: '0.68rem' }}>
              RAZORPAY BANK / UPI
            </span>
          </div>
          <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: 12 }}>
            ₹1 = <strong>10 Coins</strong> • Instant Bank / UPI / NetBanking / Card credit
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            {(wallet?.coinPurchasePacks ?? [
              { id: 'inr_10', amountInr: 10, coins: 100 },
              { id: 'inr_50', amountInr: 50, coins: 500 },
              { id: 'inr_100', amountInr: 100, coins: 1000 },
              { id: 'inr_500', amountInr: 500, coins: 5000 },
            ]).map((p: any) => (
              <button
                key={p.id}
                className="btn-neon"
                style={{ flexDirection: 'column', gap: 2, padding: '11px 10px' }}
                disabled={busy}
                onClick={() => handlePurchaseCoins(p.amountInr)}
              >
                <span style={{ fontSize: '0.92rem' }}>₹{p.amountInr} → {p.coins.toLocaleString()} C</span>
                <span style={{ fontSize: '0.68rem', opacity: 0.85 }}>Pay via Razorpay</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="number"
              min={10}
              step={10}
              className="neon-input"
              style={{ flex: 1, padding: '9px 12px', fontSize: '0.86rem' }}
              placeholder="Custom ₹ (min 10)"
              value={customInr}
              onChange={(e) => setCustomInr(Math.max(10, Number(e.target.value) || 10))}
            />
            <button
              type="button"
              className="btn-neon btn-gold"
              disabled={busy}
              onClick={() => handlePurchaseCoins(customInr)}
            >
              Add ₹{customInr} ({(customInr * 10).toLocaleString()} C)
            </button>
          </div>
        </div>

        <div className="neon-card neon-card-magenta" style={{ padding: 24 }}>
          <h3 className="font-display text-magenta" style={{ fontSize: '1.08rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ArrowLeftRight size={19} /> Convert &amp; Withdraw (100 Coins = ₹10)
          </h3>
          <p className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 12 }}>
            Minimum withdrawal: <strong className="text-gold">5,000 Coins (₹500)</strong> • 5% Platform Margin deducted on payout.
          </p>
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <span className="text-muted">Progress to 5,000 Coins Minimum</span>
              <span className="text-cyan">{Math.min(100, Math.round(((wallet?.coinBalance ?? 0) / 5000) * 100))}%</span>
            </div>
            <div style={{ height: 8, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(100, Math.round(((wallet?.coinBalance ?? 0) / 5000) * 100))}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--neon-gold), var(--neon-green))',
                }}
              />
            </div>
          </div>
          <form onSubmit={handleWithdraw} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="number"
                min={5000}
                step={100}
                className="neon-input"
                value={withdrawCoins}
                onChange={(e) => setWithdrawCoins(Number(e.target.value) || 5000)}
                placeholder="Coins (min 5000)"
              />
              <input
                className="neon-input"
                value={payoutDest}
                onChange={(e) => setPayoutDest(e.target.value)}
                placeholder="Sandbox UPI ID"
              />
            </div>
            <div className="text-muted" style={{ fontSize: '0.78rem' }}>
              Gross: <strong className="text-gold">₹{(withdrawCoins / 10).toFixed(2)}</strong> • 5% Owner Margin: <strong className="text-magenta">-₹{((withdrawCoins / 10) * 0.05).toFixed(2)}</strong> • Net Payout: <strong className="text-green">₹{((withdrawCoins / 10) * 0.95).toFixed(2)}</strong>
            </div>
            <button
              type="submit"
              className="btn-neon btn-magenta"
              disabled={busy || (wallet?.coinBalance ?? 0) < 5000}
            >
              {(wallet?.coinBalance ?? 0) < 5000
                ? `Need ${(5000 - (wallet?.coinBalance ?? 0)).toLocaleString()} More Coins to Withdraw`
                : `Request Withdraw (₹${((withdrawCoins / 10) * 0.95).toFixed(2)} Net)`}
            </button>
          </form>
          {withdrawals.length > 0 && (
            <div style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Latest Request: <strong>{withdrawals[0].coinsRequested} Coins</strong> → ₹{withdrawals[0].netPayoutInr} ({withdrawals[0].status})
            </div>
          )}
        </div>
      </div>

      {/* Sandbox Top-Up Packs */}
      <div className="neon-card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <h3 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <PlusCircle size={19} /> Add Virtual Credits (Sandbox Packs)
          </h3>
          <span className="text-muted" style={{ fontSize: '0.78rem' }}>
            Free-to-Play Sandbox Mode • Non-Cashable Virtual Credits
          </span>
        </div>
        <div className="grid-3">
          {(wallet?.topUpPacks ?? []).map((pack: any) => (
            <div
              key={pack.id}
              style={{
                padding: 18,
                borderRadius: 16,
                background: 'rgba(6, 10, 24, 0.72)',
                border: '1px solid rgba(0,245,255,0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '1rem' }}>{pack.name}</strong>
                <span className="badge-pill" style={{ background: 'rgba(255,46,151,0.2)', color: 'var(--neon-magenta)' }}>
                  {pack.tag}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 12, fontSize: '0.88rem', fontWeight: 700, flexWrap: 'wrap' }}>
                <span className="text-cyan">+{pack.gems} Gems</span>
                <span className="text-gold">+{pack.coins} Coins</span>
                <span className="text-green">+{pack.chances} Chances</span>
              </div>
              <div className="text-muted" style={{ fontSize: '0.8rem', flex: 1 }}>{pack.description}</div>
              <button
                className="btn-neon btn-magenta"
                disabled={busy}
                onClick={() => handleTopUp(pack.id, pack.name)}
              >
                <PlusCircle size={15} /> Add Sandbox Pack
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Converter + Refill Play Chances */}
      <div className="grid-2">
        <div className="neon-card" style={{ padding: 24 }}>
          <h3 className="font-display text-cyan" style={{ fontSize: '1.08rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ArrowLeftRight size={18} /> Instant Coins ↔ Gems Converter
          </h3>
          <p className="text-muted" style={{ fontSize: '0.84rem', marginBottom: 14 }}>
            Rates: <strong className="text-cyan">10 Gems → 250 Coins</strong> • <strong className="text-gold">300 Coins → 10 Gems</strong>
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <label className="text-muted" style={{ fontSize: '0.85rem' }}>Units:</label>
            <input
              type="number"
              min={1}
              max={50}
              className="neon-input"
              style={{ width: 90 }}
              value={units}
              onChange={(e) => setUnits(Math.max(1, Number(e.target.value) || 1))}
            />
            <span className="text-muted" style={{ fontSize: '0.8rem' }}>
              ({units * 10} Gems ↔ {units * 250}/{units * 300} Coins)
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              className="btn-neon"
              style={{ flex: 1 }}
              disabled={busy}
              onClick={() => handleConvert('GEMS_TO_COINS')}
            >
              {units * 10} Gems → {units * 250} Coins
            </button>
            <button
              className="btn-neon btn-magenta"
              style={{ flex: 1 }}
              disabled={busy}
              onClick={() => handleConvert('COINS_TO_GEMS')}
            >
              {units * 300} Coins → {units * 10} Gems
            </button>
          </div>
        </div>

        <div className="neon-card neon-card-magenta" style={{ padding: 24 }}>
          <h3 className="font-display text-green" style={{ fontSize: '1.08rem', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={18} /> Daily 5 Free Lives &amp; Unlimited Gem Lives
          </h3>
          <p className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 14 }}>
            You get <strong>5 Free Daily Lives</strong> every day. Need more? Use <strong className="text-cyan">10 Gems = +1 New Life</strong> (unlimited!) or Coins.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn-neon btn-magenta" disabled={busy} onClick={() => handleBuyChances('gems_1', '10 Gems')}>
              +1 New Life (10 Gems)
            </button>
            <button className="btn-neon" disabled={busy} onClick={() => handleBuyChances('gems_5', '50 Gems')}>
              +5 Lives (50 Gems)
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => handleBuyChances('coins_1', '100 Coins')}>
              +1 Life (100 Coins)
            </button>
            <button className="btn-ghost" disabled={busy} onClick={() => handleBuyChances('coins_5', '400 Coins')}>
              +5 Lives (400 Coins)
            </button>
          </div>
        </div>
      </div>

      {/* Separate Unlimited Gem Store */}
      <div className="neon-card" style={{ padding: 24, borderColor: 'rgba(0,245,255,0.4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h3 className="font-display text-cyan" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gem size={19} /> Separate Gem Store (Unlimited Purchases for Extra Lives)
          </h3>
          <span className="text-muted" style={{ fontSize: '0.78rem' }}>
            10 Gems = 1 New Life • Unlimited Purchases &amp; Unlimited Plays
          </span>
        </div>
        <div className="grid-4">
          {(wallet?.gemPurchasePacks ?? [
            { id: 'gem_20', amountInr: 10, gems: 20 },
            { id: 'gem_100', amountInr: 50, gems: 100 },
            { id: 'gem_250', amountInr: 100, gems: 250 },
            { id: 'gem_1500', amountInr: 500, gems: 1500 },
          ]).map((gp: any) => (
            <button
              key={gp.id}
              className="btn-neon"
              style={{ flexDirection: 'column', gap: 4, padding: '14px 10px' }}
              disabled={busy}
              onClick={() => handlePurchaseGems(gp.id)}
            >
              <span className="font-display text-cyan" style={{ fontSize: '1.05rem' }}>+{gp.gems} GEMS</span>
              <span style={{ fontSize: '0.8rem' }}>₹{gp.amountInr} ({gp.gems / 10} New Lives)</span>
              <span style={{ fontSize: '0.68rem', opacity: 0.78 }}>+₹{(gp.amountInr * 0.05).toFixed(2)} platform fee</span>
            </button>
          ))}
        </div>
      </div>

      {/* Referrals + Compliance Note */}
      <div className="grid-2">
        <div className="neon-card" style={{ padding: 22 }}>
          <h3 className="font-display text-magenta" style={{ fontSize: '1.05rem', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gift size={18} /> Single-Level Squad Referrals
          </h3>
          <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
            <div className="neon-input font-display text-cyan" style={{ flex: 1, textAlign: 'center', letterSpacing: '0.14em', fontWeight: 800 }}>
              {referrals?.referralCode ?? '------'}
            </div>
            <button className="btn-neon" onClick={copyCode}>
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="text-muted" style={{ fontSize: '0.84rem' }}>
              Invited: <strong>{referrals?.totalInvited ?? 0}</strong> • Claimable: <strong className="text-green">{referrals?.claimableCount ?? 0}</strong>
            </span>
            <button className="btn-neon btn-magenta" disabled={!referrals?.claimableCount || busy} onClick={claimReferrals}>
              Claim Rewards
            </button>
          </div>
        </div>

        <div className="neon-card" style={{ padding: 22, display: 'flex', alignItems: 'center', gap: 12 }}>
          <ShieldCheck size={28} className="text-green" style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '0.84rem', color: '#c4f5e2', lineHeight: 1.55 }}>
            <strong>Economy Rules &amp; Compliance Notice:</strong> Signup bonus: <strong>100 Coins</strong> • Referral bonus: <strong>25 Coins/friend</strong> • Rate: <strong>₹1 = 10 Coins</strong> • Withdraw min: <strong>5,000 Coins (₹500)</strong>. Running in <strong>Sandbox Ledger Mode</strong>; live real-money payouts require legal review under India PROGA 2025.
          </div>
        </div>
      </div>

      {/* Achievements */}
      <div className="neon-card" style={{ padding: 22 }}>
        <h3 className="font-display" style={{ fontSize: '1.05rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Award size={18} className="text-cyan" /> Badges &amp; Achievements
        </h3>
        <div className="grid-4">
          {wallet?.achievements?.map((a: any) => (
            <div
              key={a.id}
              style={{
                padding: 16,
                borderRadius: 14,
                background: a.unlocked ? 'rgba(0,245,255,0.1)' : 'rgba(6,10,24,0.55)',
                border: a.unlocked ? '1px solid var(--neon-cyan)' : '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{a.title}</div>
              <div className="text-muted" style={{ fontSize: '0.78rem', marginBottom: 8 }}>{a.description}</div>
              <div className="text-gold" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                {a.unlocked ? 'UNLOCKED ✓' : `+${a.coinReward} Coins • +${a.xpReward} XP`}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Immutable Wallet Ledger */}
      <div className="neon-card" style={{ padding: 22 }}>
        <h3 className="font-display" style={{ fontSize: '1.05rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <History size={18} className="text-cyan" /> Immutable Wallet &amp; Reward Ledger
        </h3>
        {txs.length === 0 ? (
          <div className="text-muted" style={{ fontSize: '0.88rem' }}>No transactions yet. Add a sandbox pack, convert coins, or play a match!</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {txs.map((tx) => (
              <div
                key={tx.id}
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(6,10,24,0.6)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{tx.description}</div>
                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                    {tx.rewardType} • {new Date(tx.createdAt).toLocaleString()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, fontWeight: 700, fontSize: '0.84rem' }}>
                  {tx.coinsDelta !== 0 && (
                    <span className={tx.coinsDelta > 0 ? 'text-gold' : 'text-magenta'}>
                      {tx.coinsDelta > 0 ? `+${tx.coinsDelta}` : tx.coinsDelta} Coins
                    </span>
                  )}
                  {tx.gemsDelta !== 0 && (
                    <span className={tx.gemsDelta > 0 ? 'text-cyan' : 'text-magenta'}>
                      {tx.gemsDelta > 0 ? `+${tx.gemsDelta}` : tx.gemsDelta} Gems
                    </span>
                  )}
                  {tx.chancesDelta !== 0 && (
                    <span className={tx.chancesDelta > 0 ? 'text-green' : 'text-magenta'}>
                      {tx.chancesDelta > 0 ? `+${tx.chancesDelta}` : tx.chancesDelta} Chances
                    </span>
                  )}
                  {tx.xpDelta > 0 && <span className="text-green">+{tx.xpDelta} XP</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
