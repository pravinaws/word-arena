import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import { Game, Puzzle } from '../database/entities';
import { WalletService } from '../wallet/wallet.service';
import { PICTURE_VOCABULARY } from '../crossword/vocabulary';
import { scrambleWord } from '../database/seed.service';

@Controller()
export class GamesController {
  // Per-user anti-repeat sets so Missing Letter & Practice/Mystery Word never repeat words
  private readonly userMissingUsed = new Map<string, Set<string>>();
  private readonly userPracticeUsed = new Map<string, Set<string>>();

  constructor(
    @InjectRepository(Game) private readonly gamesRepo: Repository<Game>,
    @InjectRepository(Puzzle) private readonly puzzlesRepo: Repository<Puzzle>,
    private readonly walletService: WalletService,
  ) {}

  @Get('games')
  getGames() {
    return this.gamesRepo.find({ where: { isActive: true } });
  }

  @Get('puzzles/daily')
  @UseGuards(JwtAuthGuard)
  async getDailyPuzzle() {
    let puzzle = await this.puzzlesRepo.findOne({ where: { isDaily: true } });
    if (!puzzle) {
      const all = await this.puzzlesRepo.find({ take: 1 });
      puzzle = all[0];
    }
    if (!puzzle) {
      throw new NotFoundException('No puzzles available');
    }
    const hintSlots = puzzle.word.split('').map((ch, idx) => {
      if (puzzle.word.length >= 6 && (idx === 1 || idx === puzzle.word.length - 2)) return ch;
      if (puzzle.word.length < 6 && idx === 1) return ch;
      return '';
    });
    return {
      id: puzzle.id,
      scrambled: puzzle.scrambled,
      letterCount: puzzle.word.length,
      hintSlots,
      hint: puzzle.hint,
      category: puzzle.category,
      difficulty: puzzle.difficulty,
      points: puzzle.points,
      isDaily: true,
    };
  }

  @Get('games/missing-letter')
  @UseGuards(JwtAuthGuard)
  getRandomMissingLetter(@CurrentUser() user: AuthUserPayload) {
    let used = this.userMissingUsed.get(user.userId);
    if (!used) {
      used = new Set<string>();
      this.userMissingUsed.set(user.userId, used);
    }
    const eligible = PICTURE_VOCABULARY.filter(
      (v) => v.word.length >= 4 && v.word.length <= 9 && !used!.has(v.word),
    );
    const pool = eligible.length > 0 ? eligible : PICTURE_VOCABULARY.filter((v) => v.word.length >= 4 && v.word.length <= 9);
    if (eligible.length === 0) used.clear();

    const picked = pool[Math.floor(Math.random() * pool.length)];
    used.add(picked.word);

    // Pick a random inner letter to hide
    const hideIdx = 1 + Math.floor(Math.random() * Math.max(1, picked.word.length - 2));
    const missing = picked.word[hideIdx];
    const display = picked.word
      .split('')
      .map((ch, idx) => (idx === hideIdx ? '_' : ch))
      .join(' ');

    const alphabet = 'AEIOURSTLNMDCPBGKFHVWY';
    const opts = new Set<string>([missing]);
    while (opts.size < 4) {
      opts.add(alphabet[Math.floor(Math.random() * alphabet.length)]);
    }
    const options = Array.from(opts).sort(() => Math.random() - 0.5);

    return {
      display,
      missing,
      full: picked.word,
      options,
      hint: picked.clueText,
      category: picked.category,
    };
  }

  @Get('puzzles/practice')
  @UseGuards(JwtAuthGuard)
  async getPracticePuzzles(@CurrentUser() user: AuthUserPayload) {
    let used = this.userPracticeUsed.get(user.userId);
    if (!used) {
      used = new Set<string>();
      this.userPracticeUsed.set(user.userId, used);
    }
    const fresh = PICTURE_VOCABULARY.filter(
      (v) => v.word.length >= 4 && v.word.length <= 9 && !used!.has(v.word),
    );
    const source = fresh.length >= 5 ? fresh : PICTURE_VOCABULARY;
    if (fresh.length < 5) used.clear();

    const picked: typeof PICTURE_VOCABULARY = [];
    for (let i = 0; i < 5 && source.length > 0; i++) {
      const item = source[Math.floor(Math.random() * source.length)];
      if (!picked.some((p) => p.word === item.word)) {
        picked.push(item);
        used.add(item.word);
      }
    }

    return picked.map((v, idx) => ({
      id: `vocab-${v.word}-${Date.now()}-${idx}`,
      scrambled: scrambleWord(v.word),
      letterCount: v.word.length,
      hint: v.clueText,
      category: v.category,
      difficulty: v.word.length <= 5 ? 'medium' : 'hard',
      points: v.word.length * 30,
    }));
  }

  @Post('puzzles/:id/solve')
  @UseGuards(JwtAuthGuard)
  async solvePuzzle(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() body: { answer: string },
  ) {
    const puzzle = await this.puzzlesRepo.findOne({ where: { id } });
    if (!puzzle) throw new NotFoundException('Puzzle not found');
    const submitted = (body.answer || '').trim().toUpperCase();
    if (!submitted) throw new BadRequestException('Answer is required');

    const isCorrect = submitted === puzzle.word.toUpperCase();
    if (!isCorrect) {
      return {
        correct: false,
        message: 'Not quite — try rearranging the neon tiles!',
      };
    }

    const today = new Date().toISOString().slice(0, 10);
    const coins = puzzle.isDaily ? 100 : 25;
    const xp = puzzle.isDaily ? 80 : 30;
    const reward = await this.walletService.creditReward({
      userId: user.userId,
      idempotencyKey: `puzzle:${user.userId}:${puzzle.id}:${today}`,
      rewardType: 'daily_puzzle',
      coinsDelta: coins,
      xpDelta: xp,
      referenceId: puzzle.id,
      description: `Solved ${puzzle.isDaily ? 'Daily Surge' : 'Practice'} word (${puzzle.category})`,
    });

    if (puzzle.isDaily) {
      await this.walletService.unlockAchievement(user.userId, 'DAILY_SOLVER');
    }

    return {
      correct: true,
      word: puzzle.word,
      alreadyRewardedToday: !reward.applied,
      coinsAwarded: reward.applied ? coins : 0,
      xpAwarded: reward.applied ? xp : 0,
      coinBalance: reward.coinBalance,
      xp: reward.xp,
      level: reward.level,
    };
  }
}
