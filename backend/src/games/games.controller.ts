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

@Controller()
export class GamesController {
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

  @Get('puzzles/practice')
  @UseGuards(JwtAuthGuard)
  async getPracticePuzzles() {
    const all = await this.puzzlesRepo.find();
    const shuffled = [...all].sort(() => Math.random() - 0.5).slice(0, 5);
    return shuffled.map((p) => ({
      id: p.id,
      scrambled: p.scrambled,
      letterCount: p.word.length,
      hint: p.hint,
      category: p.category,
      difficulty: p.difficulty,
      points: p.points,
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
