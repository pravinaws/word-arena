import { randomBytes } from 'crypto';
import { PICTURE_VOCABULARY, VocabEntry } from './vocabulary';

export type Direction = 'H' | 'V';

export interface PlacedWord {
  id: string;
  word: string;
  direction: Direction;
  startRow: number;
  startCol: number;
  length: number;
  clueRow: number;
  clueCol: number;
  pictureIcon: string;
  category: string;
  clueText: string;
  colorAccent: string;
}

export interface BoardCell {
  row: number;
  col: number;
  letter: string;
  wordIds: string[];
  isIntersection: boolean;
}

export interface GeneratedCrossword {
  levelNumber: number;
  rows: number;
  cols: number;
  words: PlacedWord[];
  cells: BoardCell[];
  intersections: Array<{ row: number; col: number; letter: string; wordIds: string[] }>;
  letterBank: string[];
  difficultyLabel: string;
  timeLimitSec: number;
}

export interface LevelDifficultySpec {
  minWords: number;
  maxWords: number;
  minLen: number;
  maxLen: number;
  label: string;
  timeLimitSec: number;
}

/**
 * Exact Section 3 Difficulty Progression Table (Levels 1 -> 1000+).
 */
export function getCrosswordDifficulty(level: number): LevelDifficultySpec {
  if (level <= 10) return { minWords: 2, maxWords: 3, minLen: 3, maxLen: 3, label: 'Beginner (3-Letter)', timeLimitSec: 90 };
  if (level <= 40) return { minWords: 3, maxWords: 4, minLen: 3, maxLen: 4, label: 'Starter (3–4 Letters)', timeLimitSec: 110 };
  if (level <= 100) return { minWords: 4, maxWords: 6, minLen: 4, maxLen: 5, label: 'Explorer (4–5 Letters)', timeLimitSec: 130 };
  if (level <= 200) return { minWords: 2, maxWords: 4, minLen: 4, maxLen: 6, label: 'Challenger (4–6 Letters)', timeLimitSec: 140 };
  if (level <= 300) return { minWords: 3, maxWords: 6, minLen: 4, maxLen: 7, label: 'Tactician (4–7 Letters)', timeLimitSec: 160 };
  if (level <= 400) return { minWords: 3, maxWords: 5, minLen: 5, maxLen: 7, label: 'Veteran (5–7 Letters)', timeLimitSec: 170 };
  if (level <= 500) return { minWords: 4, maxWords: 6, minLen: 5, maxLen: 8, label: 'Expert (5–8 Letters)', timeLimitSec: 185 };
  if (level <= 600) return { minWords: 5, maxWords: 8, minLen: 6, maxLen: 9, label: 'Master (6–9 Letters)', timeLimitSec: 210 };
  if (level <= 700) return { minWords: 6, maxWords: 8, minLen: 6, maxLen: 10, label: 'Grandmaster (6–10 Letters)', timeLimitSec: 230 };
  return { minWords: 6, maxWords: 10, minLen: 7, maxLen: 12, label: 'Mythic (7–12 Letters)', timeLimitSec: 260 };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Huge 4,000-word anti-repeat ring buffer with O(1) Set lookup across 18,600+ words
const RECENT_WORDS_LIMIT = 4000;
const recentlyUsedQueue: string[] = [];
const recentlyUsedSet = new Set<string>();

function recordUsedWords(words: string[]) {
  for (const w of words) {
    if (!recentlyUsedSet.has(w)) {
      recentlyUsedSet.add(w);
      recentlyUsedQueue.push(w);
    }
  }
  while (recentlyUsedQueue.length > RECENT_WORDS_LIMIT) {
    const oldest = recentlyUsedQueue.shift();
    if (oldest) recentlyUsedSet.delete(oldest);
  }
}

function sampleRandomSubset<T>(arr: T[], count: number, rng: () => number): T[] {
  if (arr.length <= count) return shuffleWithRng(arr, rng);
  const picked = new Set<number>();
  const out: T[] = [];
  while (out.length < count && picked.size < arr.length) {
    const idx = Math.floor(rng() * arr.length);
    if (!picked.has(idx)) {
      picked.add(idx);
      out.push(arr[idx]);
    }
  }
  return out;
}

function makeAnagram(word: string, rng: () => number): string {
  const letters = word.split('');
  for (let tries = 0; tries < 8; tries++) {
    const shuffled = shuffleWithRng(letters, rng).join('');
    if (shuffled !== word) return shuffled;
  }
  return letters.reverse().join('');
}

/**
 * Automatic Picture-Clue Crossword Generator.
 * Dynamically creates interconnected horizontal & vertical layouts (Plus, Cross, T, L, Irregular),
 * verifies every intersection and graph connectivity, and rejects invalid/disconnected boards.
 */
export function generateAutomaticCrossword(
  levelNumber: number,
  seedOffset = 0,
): GeneratedCrossword {
  const spec = getCrosswordDifficulty(levelNumber);
  const cryptoEntropy = randomBytes(4).readUInt32BE(0);
  const rng = mulberry32((levelNumber * 7919 + seedOffset * 104729 + cryptoEntropy) >>> 0);

  let pool = PICTURE_VOCABULARY.filter(
    (v) => v.word.length >= spec.minLen && v.word.length <= spec.maxLen,
  );
  if (pool.length < spec.maxWords + 2) {
    pool = PICTURE_VOCABULARY.filter(
      (v) => v.word.length >= Math.max(3, spec.minLen - 1) && v.word.length <= spec.maxLen + 1,
    );
  }
  // Prefer fresh words not played in the last 4,000 words so repetition is ultra-rare
  const freshPool = pool.filter((v) => !recentlyUsedSet.has(v.word));
  if (freshPool.length >= spec.minWords + 2) {
    pool = freshPool;
  }

  const targetCount =
    spec.minWords +
    Math.floor(rng() * (spec.maxWords - spec.minWords + 1));

  for (let attempt = 0; attempt < 40; attempt++) {
    // Fast O(160) uniform random sample from the 18,600+ word pool per attempt
    const candidates = sampleRandomSubset(pool, 160, rng);
    const grid = new Map<string, string>(); // "r,c" -> letter
    const placed: Array<{ entry: VocabEntry; dir: Direction; row: number; col: number }> = [];

    const key = (r: number, c: number) => `${r},${c}`;

    const canPlace = (word: string, dir: Direction, row: number, col: number): number => {
      let intersections = 0;
      // Check cell immediately before start and after end must be empty
      const beforeR = dir === 'H' ? row : row - 1;
      const beforeC = dir === 'H' ? col - 1 : col;
      const afterR = dir === 'H' ? row : row + word.length;
      const afterC = dir === 'H' ? col + word.length : col;
      if (grid.has(key(beforeR, beforeC)) || grid.has(key(afterR, afterC))) {
        return -1;
      }

      for (let i = 0; i < word.length; i++) {
        const r = dir === 'H' ? row : row + i;
        const c = dir === 'H' ? col + i : col;
        const existing = grid.get(key(r, c));

        if (existing) {
          if (existing !== word[i]) return -1;
          intersections++;
        } else {
          // Ensure perpendicular neighbors are empty so words don't accidentally fuse
          const n1 = dir === 'H' ? key(r - 1, c) : key(r, c - 1);
          const n2 = dir === 'H' ? key(r + 1, c) : key(r, c + 1);
          if (grid.has(n1) || grid.has(n2)) return -1;
        }
      }
      return intersections;
    };

    const placeWord = (entry: VocabEntry, dir: Direction, row: number, col: number) => {
      for (let i = 0; i < entry.word.length; i++) {
        const r = dir === 'H' ? row : row + i;
        const c = dir === 'H' ? col + i : col;
        grid.set(key(r, c), entry.word[i]);
      }
      placed.push({ entry, dir, row, col });
    };

    // Place first word horizontally or vertically based on level parity for variety
    const firstDir: Direction = (levelNumber + attempt) % 2 === 0 ? 'H' : 'V';
    placeWord(candidates[0], firstDir, 0, 0);

    for (let idx = 1; idx < candidates.length && placed.length < targetCount; idx++) {
      const cand = candidates[idx];
      const options: Array<{ dir: Direction; row: number; col: number; score: number }> = [];

      // Try intersecting with every already-placed word
      for (const p of placed) {
        const tryDir: Direction = p.dir === 'H' ? 'V' : 'H';
        for (let pi = 0; pi < p.entry.word.length; pi++) {
          const pr = p.dir === 'H' ? p.row : p.row + pi;
          const pc = p.dir === 'H' ? p.col + pi : p.col;
          const sharedChar = p.entry.word[pi];

          for (let ci = 0; ci < cand.word.length; ci++) {
            if (cand.word[ci] !== sharedChar) continue;
            const startR = tryDir === 'H' ? pr : pr - ci;
            const startC = tryDir === 'H' ? pc - ci : pc;
            const inter = canPlace(cand.word, tryDir, startR, startC);
            if (inter >= 1) {
              // Favor multiple intersections + balanced H/V spread
              options.push({
                dir: tryDir,
                row: startR,
                col: startC,
                score: inter * 10 + rng() * 3,
              });
            }
          }
        }
      }

      if (options.length > 0) {
        options.sort((a, b) => b.score - a.score);
        const best = options[0];
        placeWord(cand, best.dir, best.row, best.col);
      }
    }

    if (placed.length < spec.minWords) continue;

    // Normalize coordinates with 1-cell padding for picture clue badges
    let minR = Infinity;
    let minC = Infinity;
    let maxR = -Infinity;
    let maxC = -Infinity;

    for (const k of grid.keys()) {
      const [r, c] = k.split(',').map(Number);
      minR = Math.min(minR, r);
      minC = Math.min(minC, c);
      maxR = Math.max(maxR, r);
      maxC = Math.max(maxC, c);
    }

    const offsetR = -minR + 1;
    const offsetC = -minC + 1;

    const cellMap = new Map<string, BoardCell>();
    const placedWords: PlacedWord[] = [];

    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const wordId = `w${i + 1}`;
      const startRow = p.row + offsetR;
      const startCol = p.col + offsetC;
      const clueRow = p.dir === 'H' ? startRow : startRow - 1;
      const clueCol = p.dir === 'H' ? startCol - 1 : startCol;

      placedWords.push({
        id: wordId,
        word: p.entry.word,
        direction: p.dir,
        startRow,
        startCol,
        length: p.entry.word.length,
        clueRow,
        clueCol,
        pictureIcon: p.entry.icon,
        category: p.entry.category,
        clueText: p.entry.clueText,
        colorAccent: p.entry.colorAccent,
      });

      for (let li = 0; li < p.entry.word.length; li++) {
        const r = p.dir === 'H' ? startRow : startRow + li;
        const c = p.dir === 'H' ? startCol + li : startCol;
        const ck = key(r, c);
        const existing = cellMap.get(ck);
        if (existing) {
          existing.wordIds.push(wordId);
          existing.isIntersection = true;
        } else {
          cellMap.set(ck, {
            row: r,
            col: c,
            letter: p.entry.word[li],
            wordIds: [wordId],
            isIntersection: false,
          });
        }
      }
    }

    // Verify graph connectivity (every word reachable via shared intersections)
    const adj = new Map<string, Set<string>>();
    for (const pw of placedWords) adj.set(pw.id, new Set());
    for (const cell of cellMap.values()) {
      if (cell.wordIds.length > 1) {
        for (const a of cell.wordIds) {
          for (const b of cell.wordIds) {
            if (a !== b) adj.get(a)?.add(b);
          }
        }
      }
    }
    const visited = new Set<string>();
    const queue = [placedWords[0].id];
    visited.add(placedWords[0].id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const nxt of adj.get(cur) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    if (visited.size !== placedWords.length) continue;

    // Trim final bounding box including clue badges
    let finalMaxR = maxR + offsetR;
    let finalMaxC = maxC + offsetC;
    for (const pw of placedWords) {
      finalMaxR = Math.max(finalMaxR, pw.clueRow);
      finalMaxC = Math.max(finalMaxC, pw.clueCol);
    }

    const cells = Array.from(cellMap.values());
    const intersections = cells
      .filter((c) => c.isIntersection)
      .map((c) => ({ row: c.row, col: c.col, letter: c.letter, wordIds: c.wordIds }));

    const letterBank = shuffleWithRng(
      Array.from(new Set(cells.map((c) => c.letter))),
      rng,
    );

    recordUsedWords(placedWords.map((pw) => pw.word));

    return {
      levelNumber,
      rows: finalMaxR + 1,
      cols: finalMaxC + 1,
      words: placedWords,
      cells,
      intersections,
      letterBank,
      difficultyLabel: spec.label,
      timeLimitSec: spec.timeLimitSec,
    };
  }

  throw new Error(`Could not generate valid crossword for level ${levelNumber}`);
}

/**
 * Strips all solution letters & hidden clue explanations before sending to clients.
 * - Adds anagramHint (scrambled letters) for challenge mode support.
 * - Pre-fills starter hint letters inside the boxes so players can guess words easily (e.g. MEAT -> _ E _ _):
 *   - 2-word boards: 1 letter per word
 *   - 3+ word boards: 2 letters per word
 *   - Big words (length >= 6): always at least 2 letters (3 for 10+ letters)
 */
export function toClientCrosswordBoard(puzzleId: string, board: GeneratedCrossword) {
  const rng = mulberry32(board.levelNumber * 4099 + puzzleId.charCodeAt(0) * 131);
  const prefilledCells: Record<string, string> = {};
  const wordCount = board.words.length;

  for (const w of board.words) {
    let prefillCount = wordCount >= 3 ? 2 : 1;
    if (w.length >= 6) prefillCount = Math.max(prefillCount, 2);
    if (w.length >= 10) prefillCount = Math.max(prefillCount, 3);
    // Never reveal the entire word — always leave at least 2 blank boxes to guess
    prefillCount = Math.min(prefillCount, Math.max(1, w.length - 2));

    const wordCells = board.cells.filter((c) => c.wordIds.includes(w.id));
    // Prefer middle/inner non-intersection letters (like _ E _ _ for MEAT)
    const nonInter = wordCells.filter((c) => !c.isIntersection);
    const pickPool = shuffleWithRng(nonInter.length >= prefillCount ? nonInter : wordCells, rng);

    let added = 0;
    for (const chosen of pickPool) {
      if (added >= prefillCount) break;
      const ck = `${chosen.row},${chosen.col}`;
      if (!prefilledCells[ck]) {
        prefilledCells[ck] = chosen.letter;
        added++;
      }
    }
  }

  // Compute exact remaining letter counts ONLY for non-prefilled (empty) cells
  const letterCounts: Record<string, number> = {};
  for (const c of board.cells) {
    const ck = `${c.row},${c.col}`;
    if (prefilledCells[ck]) continue;
    letterCounts[c.letter] = (letterCounts[c.letter] || 0) + 1;
  }
  const remainingLetterBank = shuffleWithRng(Object.keys(letterCounts), rng);

  return {
    puzzleId,
    levelNumber: board.levelNumber,
    rows: board.rows,
    cols: board.cols,
    difficultyLabel: board.difficultyLabel,
    timeLimitSec: board.timeLimitSec,
    letterBank: remainingLetterBank,
    letterCounts,
    prefilledCells,
    words: board.words.map((w, idx) => ({
      id: w.id,
      number: idx + 1,
      direction: w.direction,
      startRow: w.startRow,
      startCol: w.startCol,
      length: w.length,
      clueRow: w.clueRow,
      clueCol: w.clueCol,
      pictureIcon: w.pictureIcon,
      anagramHint: makeAnagram(w.word, rng),
      category: w.category,
      colorAccent: w.colorAccent,
    })),
    cells: board.cells.map((c) => ({
      row: c.row,
      col: c.col,
      wordIds: c.wordIds,
      isIntersection: c.isIntersection,
    })),
    intersectionCount: board.intersections.length,
  };
}
