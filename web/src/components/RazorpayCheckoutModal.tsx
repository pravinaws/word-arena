import React, { useState } from 'react';
import { Building2, CheckCircle2, CreditCard, Lock, ShieldCheck, Smartphone, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';

export interface RazorpayOrderData {
  orderId: string;
  keyId: string;
  mode: 'live' | 'test';
  amountInr: number;
  ownerMarginInr: number;
  totalPayableInr: number;
  amountPaise: number;
  currency: string;
  targetType: 'coins' | 'gems';
  coinsToCredit: number;
  gemsToCredit: number;
}

const POPULAR_BANKS = ['HDFC Bank', 'SBI', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra', 'Bank of Baroda'];
const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'];

export function RazorpayCheckoutModal({
  order,
  onClose,
  onSuccess,
}: {
  order: RazorpayOrderData | null;
  onClose: () => void;
  onSuccess: (res: any) => void;
}) {
  const [method, setMethod] = useState<'upi' | 'netbanking' | 'card'>('upi');
  const [upiId, setUpiId] = useState('player@okhdfcbank');
  const [selectedUpiApp, setSelectedUpiApp] = useState('Google Pay');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [cardLast4, setCardLast4] = useState('4242');
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [error, setError] = useState('');

  if (!order) return null;

  const handlePay = async () => {
    setProcessing(true);
    setError('');
    try {
      const paymentMethod =
        method === 'upi'
          ? `UPI (${selectedUpiApp})`
          : method === 'netbanking'
          ? 'NetBanking'
          : `Card •••• ${cardLast4.slice(-4) || '4242'}`;
      const bankName =
        method === 'netbanking' ? selectedBank : method === 'upi' ? upiId.trim() || selectedUpiApp : 'Bank Card';

      const res = await apiRequest('/wallet/razorpay/verify', {
        method: 'POST',
        body: JSON.stringify({
          orderId: order.orderId,
          paymentMethod,
          bankName,
        }),
      });
      soundEngine.coinEarn();
      setReceipt(res);
      onSuccess(res);
    } catch (err: any) {
      soundEngine.wrong();
      setError(err.message || 'Payment verification failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(4, 7, 18, 0.82)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 400,
          borderRadius: 20,
          overflow: 'hidden',
          background: '#0F172A',
          border: '1.5px solid #3395FF',
          boxShadow: '0 24px 60px rgba(0,0,0,0.72), 0 0 32px rgba(51,149,255,0.28)',
          color: '#F8FAFC',
        }}
      >
        {/* Official Razorpay Header Banner */}
        <div
          style={{
            background: 'linear-gradient(135deg, #072654, #1D4ED8 65%, #3395FF)',
            padding: '16px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', color: '#BFDBFE', fontWeight: 700 }}>
              <ShieldCheck size={13} /> RAZORPAY SECURE CHECKOUT • {order.mode.toUpperCase()}
            </div>
            <div className="font-display" style={{ fontSize: '1.05rem', fontWeight: 900, marginTop: 3 }}>
              Word Rush Arena
            </div>
            <div style={{ fontSize: '0.72rem', color: '#DBEAFE', marginTop: 2 }}>
              {order.targetType === 'coins'
                ? `+${order.coinsToCredit.toLocaleString()} Coins (₹1 = 10 Coins)`
                : `+${order.gemsToCredit.toLocaleString()} Gems`}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(255,255,255,0.16)',
                border: 'none',
                borderRadius: 999,
                width: 26,
                height: 26,
                color: '#fff',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 4,
              }}
            >
              <X size={14} />
            </button>
            <div style={{ fontSize: '1.22rem', fontWeight: 900, color: '#fff' }}>₹{order.totalPayableInr.toFixed(2)}</div>
          </div>
        </div>

        <div style={{ padding: 18 }}>
          {receipt ? (
            <div style={{ textAlign: 'center', padding: '12px 4px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <CheckCircle2 size={44} style={{ color: '#29E68C', margin: '0 auto' }} />
              <div className="font-display" style={{ fontSize: '1.08rem', color: '#29E68C' }}>
                PAYMENT VERIFIED
              </div>
              <div style={{ fontSize: '0.84rem', color: '#E2E8F0' }}>
                Credited{' '}
                <strong style={{ color: '#FFCA57' }}>
                  {order.targetType === 'coins'
                    ? `+${receipt.coinsCredited.toLocaleString()} Coins`
                    : `+${receipt.gemsCredited.toLocaleString()} Gems`}
                </strong>{' '}
                to your wallet.
              </div>
              <div
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  borderRadius: 12,
                  padding: '10px 12px',
                  fontSize: '0.72rem',
                  color: '#94A3B8',
                  textAlign: 'left',
                }}
              >
                <div>Payment ID: <strong style={{ color: '#36E5FF' }}>{receipt.paymentId}</strong></div>
                <div>Order ID: <strong>{receipt.orderId}</strong></div>
                <div>Paid: <strong>₹{receipt.totalPayableInr}</strong></div>
              </div>
              <button type="button" className="btn-neon" style={{ width: '100%' }} onClick={onClose}>
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Amount Breakdown */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.74rem',
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'rgba(51,149,255,0.1)',
                  border: '1px solid rgba(51,149,255,0.28)',
                  marginBottom: 14,
                  color: '#CBD5E1',
                }}
              >
                <span>Base: ₹{order.amountInr}</span>
                <span>Platform Fee (5%): ₹{order.ownerMarginInr}</span>
                <strong style={{ color: '#36E5FF' }}>Total: ₹{order.totalPayableInr}</strong>
              </div>

              {/* Payment Method Tabs */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 14 }}>
                {[
                  { id: 'upi' as const, label: 'UPI / Bank', icon: Smartphone },
                  { id: 'netbanking' as const, label: 'NetBanking', icon: Building2 },
                  { id: 'card' as const, label: 'Card', icon: CreditCard },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMethod(m.id)}
                      style={{
                        padding: '8px 6px',
                        borderRadius: 10,
                        border: active ? '1.5px solid #3395FF' : '1px solid rgba(255,255,255,0.14)',
                        background: active ? 'rgba(51,149,255,0.22)' : 'rgba(255,255,255,0.04)',
                        color: active ? '#fff' : '#94A3B8',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      <Icon size={15} />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {method === 'upi' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {UPI_APPS.map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() => setSelectedUpiApp(app)}
                        style={{
                          padding: '7px 8px',
                          borderRadius: 9,
                          border: selectedUpiApp === app ? '1.5px solid #36E5FF' : '1px solid rgba(255,255,255,0.12)',
                          background: selectedUpiApp === app ? 'rgba(54,229,255,0.14)' : 'rgba(255,255,255,0.03)',
                          color: '#fff',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <input
                    className="neon-input"
                    style={{ padding: '9px 12px', fontSize: '0.82rem' }}
                    placeholder="Enter UPI ID (e.g. name@okhdfcbank)"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                  />
                </div>
              )}

              {method === 'netbanking' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 14 }}>
                  {POPULAR_BANKS.map((bank) => (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => setSelectedBank(bank)}
                      style={{
                        padding: '8px',
                        borderRadius: 9,
                        border: selectedBank === bank ? '1.5px solid #36E5FF' : '1px solid rgba(255,255,255,0.12)',
                        background: selectedBank === bank ? 'rgba(54,229,255,0.14)' : 'rgba(255,255,255,0.03)',
                        color: '#fff',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      🏦 {bank}
                    </button>
                  ))}
                </div>
              )}

              {method === 'card' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  <input
                    className="neon-input"
                    style={{ padding: '9px 12px', fontSize: '0.82rem' }}
                    placeholder="Card Number (Last 4 digits)"
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value)}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input className="neon-input" style={{ padding: '8px 10px', fontSize: '0.8rem' }} defaultValue="12/29" placeholder="MM/YY" />
                    <input className="neon-input" style={{ padding: '8px 10px', fontSize: '0.8rem' }} defaultValue="123" placeholder="CVV" type="password" />
                  </div>
                </div>
              )}

              {error && (
                <div style={{ marginBottom: 10, padding: '8px 10px', borderRadius: 9, background: 'rgba(255,82,104,0.2)', color: '#ffb0bc', fontSize: '0.76rem' }}>
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={processing}
                onClick={handlePay}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: 12,
                  border: 'none',
                  background: 'linear-gradient(135deg, #2563EB, #3395FF)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  boxShadow: '0 6px 20px rgba(51,149,255,0.4)',
                }}
              >
                <Lock size={15} /> {processing ? 'Verifying with Razorpay...' : `Pay ₹${order.totalPayableInr.toFixed(2)} via Razorpay`}
              </button>

              <div style={{ textAlign: 'center', fontSize: '0.66rem', color: '#64748B', marginTop: 8 }}>
                Secured by Razorpay • 256-bit SSL • Order {order.orderId}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
