import React, { useEffect, useState } from 'react';
import { RotateCcw, Send, Sparkles, CheckCircle2, XCircle, Shuffle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { soundEngine } from '../lib/sound';
import { useAuth } from '../context/AuthContext';

interface PuzzleData {
  id: string;
  scrambled: string;
  letterCount: number;
  hint: string;
  category: string;
  difficulty: string;
  points: number;
  isDaily?: boolean;
}

export function PuzzleGame() {
  const { refreshUser } = useAuth();
  const [mode, setMode] = useState<'daily' | 'practice'>('daily');
  const [puzzles, setPuzzles] = useState<PuzzleData[]>([]);
  const [index, setIndex] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadMode = async (target: 'daily' | 'practice') => {
    setMode(target);
    setSelectedIndices([]);
    setFeedback(null);
    setIndex(0);
    if (target === 'daily') {
      const p = await apiRequest<PuzzleData>('/puzzles/daily');
      setPuzzles([p]);
    } else {
      const list = await apiRequest<PuzzleData[]>('/puzzles/practice');
      setPuzzles(list);
    }
  };

  useEffect(() => {
    loadMode('daily').catch(() => {});
  }, []);

  const current = puzzles[index];
  const letters = current ? current.scrambled.split('') : [];
  const builtWord = selectedIndices.map((i) => letters[i]).join('');

  const tapLetter = (i: number) => {
    if (selectedIndices.includes(i)) return;
    soundEngine.click();
    setSelectedIndices((prev) => [...prev, i]);
  };

  const removeLast = () => {
    soundEngine.click();
    setSelectedIndices((prev) => prev.slice(0, -1));
  };

  const clearAll = () => {
    soundEngine.click();
    setSelectedIndices([]);
  };

  const submitAnswer = async () => {
    if (!current || !builtWord) return;
    setSubmitting(true);
    try {
      const res = await apiRequest(`/puzzles/${current.id}/solve`, {
        method: 'POST',
        body: JSON.stringify({ answer: builtWord }),
      });
      if (res.correct) {
        soundEngine.correct();
        setFeedback({
          ok: true,
          text: res.alreadyRewardedToday
            ? `Correct (${res.word})! Daily bonus already claimed today.`
            : `Correct (${res.word})! +${res.coinsAwarded} Virtual Coins & +${res.xpAwarded} XP`,
        });
        await refreshUser();
      } else {
        soundEngine.wrong();
        setFeedback({ ok: false, text: res.message || 'Try again!' });
      }
    } catch (err: any) {
      setFeedback({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 740, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="font-display text-cyan" style={{ fontSize: '1.45rem' }}>WORD RUSH PUZZLE</h2>
          <p className="text-muted" style={{ fontSize: '0.88rem' }}>
            Tap the glowing neon tiles in order to unscramble the hidden word.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className={mode === 'daily' ? 'btn-neon btn-magenta' : 'btn-ghost'}
            onClick={() => loadMode('daily')}
          >
            <Sparkles size={15} /> Daily Surge
          </button>
          <button
            className={mode === 'practice' ? 'btn-neon' : 'btn-ghost'}
            onClick={() => loadMode('practice')}
          >
            <Shuffle size={15} /> 5-Word Sprint
          </button>
        </div>
      </div>

      {current && (
        <div className="neon-card pulse-glow" style={{ padding: 30, textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
            <span className="badge-pill" style={{ background: 'rgba(0,245,255,0.14)', color: 'var(--neon-cyan)' }}>
              {current.category}
            </span>
            <span className="badge-pill" style={{ background: 'rgba(255,46,151,0.16)', color: 'var(--neon-magenta)' }}>
              {current.difficulty}
            </span>
            <span className="badge-pill" style={{ background: 'rgba(255,209,102,0.16)', color: 'var(--neon-gold)' }}>
              {current.points} PTS
            </span>
            {mode === 'practice' && (
              <span className="badge-pill" style={{ background: 'rgba(155,92,255,0.2)', color: '#d7beff' }}>
                Word {index + 1} / {puzzles.length}
              </span>
            )}
          </div>

          <p style={{ fontSize: '1.05rem', marginBottom: 24, color: '#dbe7ff' }}>
            <strong>Hint:</strong> {current.hint}
          </p>

          {/* Answer Slots */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 26 }}>
            {letters.map((_, slotIdx) => {
              const char = builtWord[slotIdx] || '';
              return (
                <div
                  key={slotIdx}
                  className={`answer-slot ${char ? 'filled' : ''}`}
                  onClick={slotIdx === builtWord.length - 1 ? removeLast : undefined}
                  style={{ cursor: slotIdx === builtWord.length - 1 ? 'pointer' : 'default' }}
                >
                  {char}
                </div>
              );
            })}
          </div>

          {/* Letter Tiles */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
            {letters.map((ch, i) => {
              const used = selectedIndices.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={used}
                  className={`letter-tile ${used ? 'used' : ''}`}
                  onClick={() => tapLetter(i)}
                >
                  {ch}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button className="btn-ghost" onClick={clearAll}>
              <RotateCcw size={15} /> Clear
            </button>
            <button
              className="btn-neon btn-magenta"
              disabled={submitting || builtWord.length !== letters.length}
              onClick={submitAnswer}
            >
              <Send size={15} /> Submit Word
            </button>
            {mode === 'practice' && index < puzzles.length - 1 && (
              <button
                className="btn-neon"
                onClick={() => {
                  setIndex((prev) => prev + 1);
                  setSelectedIndices([]);
                  setFeedback(null);
                }}
              >
                Next Word →
              </button>
            )}
          </div>

          {feedback && (
            <div
              style={{
                marginTop: 22,
                padding: '12px 16px',
                borderRadius: 12,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: feedback.ok ? 'rgba(34,243,163,0.14)' : 'rgba(255,46,151,0.14)',
                border: `1px solid ${feedback.ok ? 'var(--neon-green)' : 'var(--neon-magenta)'}`,
                color: feedback.ok ? 'var(--neon-green)' : '#ff99cc',
                fontWeight: 600,
              }}
            >
              {feedback.ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
