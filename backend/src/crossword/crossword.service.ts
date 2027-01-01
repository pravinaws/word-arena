import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { CrosswordPuzzleEntity, PictureClueEntity } from '../database/entities';
import { WalletService } from '../wallet/wallet.service';
import {
  generateAutomaticCrossword,
  GeneratedCrossword,
  toClientCrosswordBoard,
} from './crossword-generator';
import {
  getLiveVocabularyCount,
  mergeDbVocabularyEntries,
  PICTURE_VOCABULARY,
  VocabEntry,
} from './vocabulary';

@Injectable()
export class CrosswordService implements OnModuleInit {
  private readonly logger = new Logger(CrosswordService.name);
  private readonly liveBoards = new Map<string, GeneratedCrossword>();

  registerLiveBoard(puzzleId: string, board: GeneratedCrossword) {
    this.liveBoards.set(puzzleId, board);
    if (this.liveBoards.size > 2000) {
      const oldestKey = this.liveBoards.keys().next().value;
      if (oldestKey) this.liveBoards.delete(oldestKey);
    }
  }

  removeLiveBoard(puzzleId: string) {
    this.liveBoards.delete(puzzleId);
  }

  constructor(
    @InjectRepository(PictureClueEntity)
    private readonly cluesRepo: Repository<PictureClueEntity>,
    @InjectRepository(CrosswordPuzzleEntity)
    private readonly puzzlesRepo: Repository<CrosswordPuzzleEntity>,
    private readonly walletService: WalletService,
  ) {}

  async onModuleInit() {
    await this.seedPictureClues();
    await this.syncVocabularyFromDb();
    await this.seedInitial20Levels();
    // Auto-sync vocabulary from DB every 5 minutes so multi-node clusters pick up newly added daily words
    setInterval(() => {
      this.syncVocabularyFromDb().catch(() => {});
    }, 5 * 60_000).unref();
  }

  /**
   * Syncs all approved words from the `picture_clues` database table into the live generator pool.
   */
  async syncVocabularyFromDb() {
    const rows = await this.cluesRepo.find({ where: { approved: true } });
    const mapped: VocabEntry[] = rows.map((r) => ({
      word: r.word.toUpperCase(),
      category: (r.category as VocabEntry['category']) || 'objects',
      icon: r.icon || '✨',
      clueText: r.clueText || `${r.word.length}-letter word`,
      colorAccent: r.colorAccent || '#36E5FF',
    }));
    const added = mergeDbVocabularyEntries(mapped);
    this.logger.log(
      `Synced ${rows.length} words from DB (${added} newly merged, ${getLiveVocabularyCount()} total active in generator)`,
    );
    return {
      dbWordCount: rows.length,
      newlyMerged: added,
      liveTotalCount: getLiveVocabularyCount(),
    };
  }

  /**
   * Adds one or many new words into the DB (`picture_clues`) and immediately syncs them live.
   */
  async addDailyWordsToDb(items: Array<{
    word: string;
    category?: string;
    icon?: string;
    clueText?: string;
    colorAccent?: string;
  }>) {
    let inserted = 0;
    let skipped = 0;
    for (const item of items) {
      const clean = (item.word || '').trim().toUpperCase();
      if (!/^[A-Z]{3,15}$/.test(clean)) {
        skipped++;
        continue;
      }
      const exists = await this.cluesRepo.findOne({ where: { word: clean } });
      if (exists) {
        skipped++;
        continue;
      }
      await this.cluesRepo.save(
        this.cluesRepo.create({
          word: clean,
          category: item.category?.trim() || 'objects',
          icon: item.icon?.trim() || '✨',
          clueText:
            item.clueText?.trim() ||
            `${clean.length}-letter word starting with "${clean[0]}" and ending with "${clean[clean.length - 1]}"`,
          colorAccent: item.colorAccent?.trim() || '#36E5FF',
          approved: true,
        }),
      );
      inserted++;
    }
    const sync = await this.syncVocabularyFromDb();
    return { inserted, skipped, ...sync };
  }

  /**
   * Batch-imports the entire 18,600+ built-in dictionary into the `picture_clues` DB table in chunks.
   */
  async seedFullVocabularyToDb() {
    const existingRows = await this.cluesRepo.find({ select: ['word'] });
    const existingSet = new Set(existingRows.map((r) => r.word.toUpperCase()));
    const toInsert = PICTURE_VOCABULARY.filter((v) => !existingSet.has(v.word)).map((v) =>
      this.cluesRepo.create({
        word: v.word,
        category: v.category,
        icon: v.icon,
        clueText: v.clueText,
        colorAccent: v.colorAccent,
        approved: true,
      }),
    );

    const chunkSize = 500;
    for (let i = 0; i < toInsert.length; i += chunkSize) {
      await this.cluesRepo.save(toInsert.slice(i, i + chunkSize));
    }
    const sync = await this.syncVocabularyFromDb();
    return { seededCount: toInsert.length, ...sync };
  }

  private async seedPictureClues() {
    // Only persist the ~260 curated picture clues in DB; the 18,600+ extended words live in fast O(1) RAM
    const curatedVocabulary = Array.from(
      new Map(PICTURE_VOCABULARY.slice(0, 260).map((v) => [v.word, v])).values(),
    );
    const existingCount = await this.cluesRepo.count();
    if (existingCount >= curatedVocabulary.length) return;

    for (const v of curatedVocabulary) {
      const existing = await this.cluesRepo.findOne({ where: { word: v.word } });
      if (existing) continue;
      await this.cluesRepo.save({
        word: v.word,
        category: v.category,
        icon: v.icon,
        clueText: v.clueText,
        colorAccent: v.colorAccent,
        approved: true,
      });
    }
    this.logger.log(`Cached ${curatedVocabulary.length} curated picture clues (${PICTURE_VOCABULARY.length} total words in RAM)`);
  }

  /**
   * Prototype requirement: Pre-generate & cache 20 automatically generated unique picture-crossword levels.
   */
  private async seedInitial20Levels() {
    const existing = await this.puzzlesRepo.count();
    if (existing >= 20) return;
    for (let lvl = 1; lvl <= 20; lvl++) {
      await this.getOrGenerateEntity(lvl);
    }
    this.logger.log('Pre-generated and verified 20 automatic picture-crossword levels');
  }

  async getOrGenerateEntity(levelNumber: number): Promise<CrosswordPuzzleEntity> {
    const lvl = Math.max(1, Math.min(10000, Math.floor(levelNumber)));
    const found = await this.puzzlesRepo.findOne({ where: { levelNumber: lvl } });
    if (found) return found;

    const generated = generateAutomaticCrossword(lvl);
    const entity = this.puzzlesRepo.create({
      id: randomUUID(),
      levelNumber: lvl,
      rowsCount: generated.rows,
      colsCount: generated.cols,
      wordCount: generated.words.length,
      intersectionCount: generated.intersections.length,
      difficultyLabel: generated.difficultyLabel,
      timeLimitSec: generated.timeLimitSec,
      boardJson: JSON.stringify(generated),
    });
    return this.puzzlesRepo.save(entity);
  }

  async listLevels() {
    const rows = await this.puzzlesRepo.find({
      order: { levelNumber: 'ASC' },
      take: 50,
    });
    return rows.map((r) => ({
      puzzleId: r.id,
      levelNumber: r.levelNumber,
      rows: r.rowsCount,
      cols: r.colsCount,
      wordCount: r.wordCount,
      intersectionCount: r.intersectionCount,
      difficultyLabel: r.difficultyLabel,
      timeLimitSec: r.timeLimitSec,
    }));
  }

  async getClientLevelBoard(levelNumber: number) {
    const entity = await this.getOrGenerateEntity(levelNumber);
    const board = JSON.parse(entity.boardJson) as GeneratedCrossword;
    return toClientCrosswordBoard(entity.id, board);
  }

  async getInternalBoardById(puzzleId: string): Promise<{ entity: CrosswordPuzzleEntity | null; board: GeneratedCrossword }> {
    const live = this.liveBoards.get(puzzleId);
    if (live) {
      return { entity: null, board: live };
    }
    const entity = await this.puzzlesRepo.findOne({ where: { id: puzzleId } });
    if (!entity) throw new NotFoundException('Crossword puzzle not found');
    return { entity, board: JSON.parse(entity.boardJson) as GeneratedCrossword };
  }

  /**
   * Server-side validation of a single word (never exposes the answer).
   */
  async checkWord(puzzleId: string, wordId: string, letters: string) {
    const { board } = await this.getInternalBoardById(puzzleId);
    const target = board.words.find((w) => w.id === wordId);
    if (!target) throw new BadRequestException('Invalid wordId');
    const submitted = (letters || '').trim().toUpperCase();
    const isCorrect = submitted === target.word;
    return { wordId, isCorrect };
  }

  /**
   * Hidden Hint System: costs 10 Coins per hint (server-authoritative),
   * reveals 1 letter + clue for the single selected word on demand.
   */
  async getHint(
    userId: string,
    puzzleId: string,
    params: {
      type: 'reveal_letter' | 'explain_clue' | 'highlight_intersection';
      wordId?: string;
      filledCells?: Record<string, string>;
    },
  ) {
    const { board } = await this.getInternalBoardById(puzzleId);
    const hintCostCoins = 10;

    // Deduct 10 Coins server-side before returning the hint
    const walletRes = await this.walletService.creditReward({
      userId,
      idempotencyKey: `cw_hint:${userId}:${puzzleId}:${randomUUID()}`,
      rewardType: 'cosmetic_unlock',
      coinsDelta: -hintCostCoins,
      referenceId: puzzleId,
      description: `Used Picture Crossword Hint (-${hintCostCoins} Coins)`,
    });

    const target = board.words.find((w) => w.id === params.wordId) || board.words[0];

    if (params.type === 'explain_clue') {
      return {
        type: 'explain_clue',
        wordId: target.id,
        direction: target.direction === 'H' ? 'Horizontal (→)' : 'Vertical (↓)',
        clueText: target.clueText,
        category: target.category,
        coinsSpent: hintCostCoins,
        coinBalance: walletRes.coinBalance,
      };
    }

    if (params.type === 'highlight_intersection') {
      const inter = board.intersections[0];
      return {
        type: 'highlight_intersection',
        row: inter?.row ?? 0,
        col: inter?.col ?? 0,
        wordIds: inter?.wordIds ?? [],
        message: 'Highlighted a shared intersection cell where two words cross!',
        coinsSpent: hintCostCoins,
        coinBalance: walletRes.coinBalance,
      };
    }

    // reveal_letter: pick one unfilled (or wrong) cell in the selected word + include clue text
    const filled = params.filledCells || {};
    const candidateCells = params.wordId
      ? board.cells.filter((c) => c.wordIds.includes(params.wordId!))
      : board.cells;
    const targetCell =
      candidateCells.find(
        (c) => (filled[`${c.row},${c.col}`] || '').toUpperCase() !== c.letter,
      ) || candidateCells[0];

    return {
      type: 'reveal_letter',
      wordId: target.id,
      row: targetCell.row,
      col: targetCell.col,
      letter: targetCell.letter,
      clueText: target.clueText,
      pictureIcon: target.pictureIcon,
      coinsSpent: hintCostCoins,
      coinBalance: walletRes.coinBalance,
    };
  }

  /**
   * Strict server-authoritative full crossword validation:
   * Verifies every cell, every word, and every shared intersection.
   */
  validateAnswers(
    board: GeneratedCrossword,
    submittedCells: Record<string, string>,
  ): {
    isComplete: boolean;
    correctWords: string[];
    incorrectWords: string[];
    correctCellCount: number;
    totalCells: number;
  } {
    let correctCellCount = 0;
    for (const cell of board.cells) {
      const val = (submittedCells[`${cell.row},${cell.col}`] || '').trim().toUpperCase();
      if (val === cell.letter) correctCellCount++;
    }

    const correctWords: string[] = [];
    const incorrectWords: string[] = [];

    for (const w of board.words) {
      let ok = true;
      for (let i = 0; i < w.length; i++) {
        const r = w.direction === 'H' ? w.startRow : w.startRow + i;
        const c = w.direction === 'H' ? w.startCol + i : w.startCol;
        const val = (submittedCells[`${r},${c}`] || '').trim().toUpperCase();
        if (val !== w.word[i]) {
          ok = false;
          break;
        }
      }
      if (ok) correctWords.push(w.id);
      else incorrectWords.push(w.id);
    }

    // Verify all intersections match
    const allIntersectionsValid = board.intersections.every(
      (inter) =>
        (submittedCells[`${inter.row},${inter.col}`] || '').trim().toUpperCase() ===
        inter.letter,
    );

    const isComplete =
      correctCellCount === board.cells.length &&
      incorrectWords.length === 0 &&
      allIntersectionsValid;

    return {
      isComplete,
      correctWords,
      incorrectWords,
      correctCellCount,
      totalCells: board.cells.length,
    };
  }

  async submitSoloCrossword(
    userId: string,
    puzzleId: string,
    submittedCells: Record<string, string>,
  ) {
    const { entity, board } = await this.getInternalBoardById(puzzleId);
    const check = this.validateAnswers(board, submittedCells);
    if (!check.isComplete) {
      return {
        solved: false,
        ...check,
        message: `${check.correctWords.length}/${board.words.length} words correct. Check highlighted cells and try again!`,
      };
    }

    const coins = 50 + board.words.length * 15;
    const xp = 60 + board.words.length * 20;
    const gems = 1;

    const reward = await this.walletService.creditReward({
      userId,
      idempotencyKey: `cw_solo:${userId}:${entity.id}`,
      rewardType: 'daily_puzzle',
      coinsDelta: coins,
      gemsDelta: gems,
      xpDelta: xp,
      referenceId: entity.id,
      description: `Solved Picture Crossword Level ${entity.levelNumber}`,
    });

    return {
      solved: true,
      levelNumber: entity.levelNumber,
      nextLevel: entity.levelNumber + 1,
      ...check,
      completedSolution: Object.fromEntries(
        board.cells.map((c) => [`${c.row},${c.col}`, c.letter]),
      ),
      coinsAwarded: reward.applied ? coins : 0,
      gemsAwarded: reward.applied ? gems : 0,
      xpAwarded: reward.applied ? xp : 0,
      coinBalance: reward.coinBalance,
      gemBalance: reward.gemBalance,
    };
  }
}
