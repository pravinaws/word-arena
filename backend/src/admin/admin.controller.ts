import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { AdminGuard, JwtAuthGuard } from '../auth/jwt.guard';
import {
  Game,
  Match,
  OwnerRevenueLedger,
  PlayerProfile,
  Puzzle,
  User,
  UserReport,
  VirtualWallet,
  WithdrawalRequest,
} from '../database/entities';
import { scrambleWord } from '../database/seed.service';
import { WalletService } from '../wallet/wallet.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(VirtualWallet) private readonly walletsRepo: Repository<VirtualWallet>,
    @InjectRepository(Match) private readonly matchesRepo: Repository<Match>,
    @InjectRepository(Puzzle) private readonly puzzlesRepo: Repository<Puzzle>,
    @InjectRepository(Game) private readonly gamesRepo: Repository<Game>,
    @InjectRepository(UserReport) private readonly reportsRepo: Repository<UserReport>,
    @InjectRepository(WithdrawalRequest) private readonly withdrawalsRepo: Repository<WithdrawalRequest>,
    @InjectRepository(OwnerRevenueLedger) private readonly ownerRevenueRepo: Repository<OwnerRevenueLedger>,
    private readonly walletService: WalletService,
  ) {}

  @Get('overview')
  async getOverview() {
    const [
      totalUsers,
      activeUsers,
      totalMatches,
      liveMatches,
      totalPuzzles,
      openReports,
      pendingWithdrawals,
      revenueRows,
    ] = await Promise.all([
      this.usersRepo.count(),
      this.usersRepo.count({ where: { status: 'active' } }),
      this.matchesRepo.count(),
      this.matchesRepo.count({ where: { status: 'in_progress' } }),
      this.puzzlesRepo.count(),
      this.reportsRepo.count({ where: { status: 'open' } }),
      this.withdrawalsRepo.count({ where: { status: 'pending' } }),
      this.ownerRevenueRepo.find(),
    ]);

    const totalOwnerRevenueInr = Number(
      revenueRows.reduce((acc, r) => acc + (r.inrMargin || 0), 0).toFixed(2),
    );
    const totalOwnerMarginCoins = revenueRows.reduce(
      (acc, r) => acc + (r.coinsMargin || 0),
      0,
    );

    return {
      totalUsers,
      activeUsers,
      totalMatches,
      liveMatches,
      totalPuzzles,
      openReports,
      pendingWithdrawals,
      totalOwnerRevenueInr,
      totalOwnerMarginCoins,
      complianceMode: 'SANDBOX_COIN_ECONOMY',
    };
  }

  @Get('revenue')
  listOwnerRevenue() {
    return this.ownerRevenueRepo.find({
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  @Get('withdrawals')
  async listWithdrawals() {
    const rows = await this.withdrawalsRepo.find({
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return Promise.all(
      rows.map(async (w) => {
        const u = await this.usersRepo.findOne({ where: { id: w.userId } });
        return { ...w, username: u?.username ?? 'player' };
      }),
    );
  }

  @Patch('withdrawals/:id')
  async updateWithdrawal(
    @Param('id') id: string,
    @Body() body: { status: 'approved' | 'rejected' },
  ) {
    const row = await this.withdrawalsRepo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Withdrawal request not found');
    if (row.status !== 'pending') {
      throw new BadRequestException('Withdrawal already processed');
    }
    row.status = body.status;
    await this.withdrawalsRepo.save(row);

    if (body.status === 'rejected') {
      await this.walletService.creditReward({
        userId: row.userId,
        idempotencyKey: `withdraw_refund:${row.id}`,
        rewardType: 'withdraw_refund',
        coinsDelta: row.coinsRequested,
        referenceId: row.id,
        description: `Refunded rejected withdrawal (${row.coinsRequested} Coins)`,
      });
    }
    return row;
  }

  @Get('users')
  async listUsers() {
    const users = await this.usersRepo.find({ order: { createdAt: 'DESC' }, take: 100 });
    return Promise.all(
      users.map(async (u) => {
        const profile = await this.profilesRepo.findOne({ where: { userId: u.id } });
        const wallet = await this.walletsRepo.findOne({ where: { userId: u.id } });
        return {
          id: u.id,
          username: u.username,
          email: u.email,
          role: u.role,
          status: u.status,
          referralCode: u.referralCode,
          level: profile?.level ?? 1,
          xp: profile?.xp ?? 0,
          coinBalance: wallet?.coinBalance ?? 0,
          createdAt: u.createdAt,
        };
      }),
    );
  }

  @Patch('users/:id/status')
  async updateUserStatus(
    @Param('id') id: string,
    @Body() body: { status: 'active' | 'suspended' | 'deleted' },
  ) {
    if (!['active', 'suspended', 'deleted'].includes(body.status)) {
      throw new BadRequestException('Invalid status');
    }
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    user.status = body.status;
    if (body.status === 'deleted') user.deletedAt = new Date();
    await this.usersRepo.save(user);
    return { id: user.id, username: user.username, status: user.status };
  }

  @Get('puzzles')
  listPuzzles() {
    return this.puzzlesRepo.find({ order: { createdAt: 'DESC' } });
  }

  @Post('puzzles')
  async createPuzzle(
    @Body()
    body: {
      word: string;
      hint: string;
      category: string;
      difficulty?: 'easy' | 'medium' | 'hard';
      points?: number;
      isDaily?: boolean;
    },
  ) {
    const word = (body.word || '').trim().toUpperCase();
    if (!word || word.length < 3 || !body.hint?.trim()) {
      throw new BadRequestException('Word (min 3 letters) and hint are required');
    }
    const game = await this.gamesRepo.findOne({ where: { isActive: true } });
    const puzzle = await this.puzzlesRepo.save({
      id: randomUUID(),
      gameId: game?.id ?? '11111111-1111-1111-1111-111111111111',
      word,
      scrambled: scrambleWord(word),
      hint: body.hint.trim(),
      category: body.category?.trim() || 'Arcade',
      difficulty: body.difficulty || 'medium',
      points: body.points || 150,
      isDaily: !!body.isDaily,
      dailyDate: body.isDaily ? new Date().toISOString().slice(0, 10) : null,
    });
    return puzzle;
  }

  @Get('reports')
  async listReports() {
    const reports = await this.reportsRepo.find({ order: { createdAt: 'DESC' } });
    return Promise.all(
      reports.map(async (r) => {
        const reporter = await this.usersRepo.findOne({ where: { id: r.reporterUserId } });
        const reported = await this.usersRepo.findOne({ where: { id: r.reportedUserId } });
        return {
          ...r,
          reporterUsername: reporter?.username ?? 'unknown',
          reportedUsername: reported?.username ?? 'unknown',
        };
      }),
    );
  }

  @Patch('reports/:id')
  async updateReport(
    @Param('id') id: string,
    @Body() body: { status: 'reviewed' | 'resolved' | 'dismissed' },
  ) {
    const report = await this.reportsRepo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Report not found');
    report.status = body.status;
    await this.reportsRepo.save(report);
    return report;
  }
}
