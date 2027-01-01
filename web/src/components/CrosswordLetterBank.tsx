import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface CrosswordLetterBankProps {
  letterBank: string[];
  letterCounts?: Record<string, number>;
  entries: Record<string, string>;
  prefilledCells?: Record<string, string>;
  onPickLetter: (ch: string) => void;
  onBackspace: () => void;
  compact?: boolean;
}

/**
 * Displays each unique remaining letter ONCE with a small remaining insertion count below it.
 * - Prefilled hint letters are excluded from required counts.
 * - When all insertions of a letter are used (remaining === 0), the tile dims & disables until cleared.
 * - Includes generous spacing between suggestion tiles + a Back Arrow (←) clear button.
 */
export function CrosswordLetterBank({
  letterBank,
  letterCounts,
  entries,
  prefilledCells = {},
  onPickLetter,
  onBackspace,
  compact = false,
}: CrosswordLetterBankProps) {
  // Count letters currently entered by the player (excluding locked prefilled hint cells)
  const usedCounts: Record<string, number> = {};
  for (const [cellKey, val] of Object.entries(entries)) {
    if (!val || prefilledCells[cellKey]) continue;
    const ch = String(val).toUpperCase();
    usedCounts[ch] = (usedCounts[ch] || 0) + 1;
  }

  // Deduplicate letterBank preserving order, and filter out letters not needed at all
  const uniqueLetters: string[] = [];
  const seen = new Set<string>();
  for (const raw of letterBank || []) {
    const ch = String(raw).toUpperCase();
    if (seen.has(ch)) continue;
    seen.add(ch);
    if (letterCounts && (letterCounts[ch] ?? 0) <= 0) continue;
    uniqueLetters.push(ch);
  }

  const tileW = compact ? 38 : 46;
  const tileH = compact ? 44 : 52;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'center',
        gap: compact ? 10 : 12,
        marginBottom: compact ? 10 : 16,
        padding: compact ? '4px 2px' : '6px 4px',
      }}
    >
      {uniqueLetters.map((ch) => {
        const hasCounts = Boolean(letterCounts && typeof letterCounts[ch] === 'number');
        const totalNeeded = hasCounts ? (letterCounts![ch] || 0) : 99;
        const used = usedCounts[ch] || 0;
        const remaining = hasCounts ? Math.max(0, totalNeeded - used) : 1;
        const exhausted = hasCounts && remaining <= 0;

        return (
          <button
            key={ch}
            type="button"
            disabled={exhausted}
            className="letter-tile"
            onClick={() => {
              if (exhausted) return;
              soundEngine.click();
              onPickLetter(ch);
            }}
            style={{
              width: tileW,
              height: tileH,
              borderRadius: compact ? 10 : 12,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              padding: 0,
              lineHeight: 1,
              transition: 'all 0.14s ease',
              ...(exhausted
                ? {
                    background: 'rgba(8, 12, 26, 0.85)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    color: '#465270',
                    boxShadow: 'none',
                    opacity: 0.42,
                    cursor: 'not-allowed',
                    transform: 'scale(0.95)',
                  }
                : {
                    cursor: 'pointer',
                  }),
            }}
            title={
              hasCounts
                ? exhausted
                  ? `${ch}: all used (clear a box to reuse)`
                  : `${ch}: ${remaining} remaining`
                : ch
            }
          >
            <span style={{ fontSize: compact ? '0.95rem' : '1.1rem', fontWeight: 900 }}>{ch}</span>
            {hasCounts && (
              <span
                style={{
                  fontSize: compact ? '0.58rem' : '0.64rem',
                  fontWeight: 800,
                  color: exhausted ? '#465270' : '#FFCA57',
                  lineHeight: 1,
                  marginTop: 2,
                }}
              >
                {remaining}
              </span>
            )}
          </button>
        );
      })}

      {/* Dedicated Back Arrow Clear Button */}
      <button
        type="button"
        className="btn-ghost"
        onClick={() => {
          soundEngine.click();
          onBackspace();
        }}
        title="Clear current box"
        style={{
          height: tileH,
          minWidth: tileW + 8,
          padding: compact ? '0 10px' : '0 14px',
          borderRadius: compact ? 10 : 12,
          borderColor: 'rgba(255, 82, 104, 0.5)',
          background: 'rgba(255, 82, 104, 0.12)',
          color: '#ff8ea0',
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
          cursor: 'pointer',
        }}
      >
        <ArrowLeft size={compact ? 16 : 18} />
        <span style={{ fontSize: compact ? '0.55rem' : '0.6rem', fontWeight: 800, lineHeight: 1 }}>
          CLEAR
        </span>
      </button>
    </div>
  );
}
