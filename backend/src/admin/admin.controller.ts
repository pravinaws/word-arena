import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { AdminGuard, JwtAuthGuard } from '../auth/jwt.guard';
import {
  Game,
  Match,
  MatchPlayer,
  OwnerRevenueLedger,
  PictureClueEntity,
  PlayerProfile,
  Puzzle,
  RewardLedger,
  User,
  UserReport,
  VirtualWallet,
  WithdrawalRequest,
} from '../database/entities';
import { scrambleWord } from '../database/seed.service';
import { WalletService } from '../wallet/wallet.service';
import { CrosswordGateway } from '../crossword/crossword.gateway';
import { CrosswordService } from '../crossword/crossword.service';
import { getLiveVocabularyCount } from '../crossword/vocabulary';

const STATE_GEO: Record<string, { city: string; lat: number; lng: number }> = {
  Maharashtra: { city: 'Mumbai', lat: 19.076, lng: 72.8777 },
  Delhi: { city: 'New Delhi', lat: 28.6139, lng: 77.209 },
  Karnataka: { city: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  'Tamil Nadu': { city: 'Chennai', lat: 13.0827, lng: 80.2707 },
  Gujarat: { city: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  Telangana: { city: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  'West Bengal': { city: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  Rajasthan: { city: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  'Uttar Pradesh': { city: 'Lucknow', lat: 26.8467, lng: 80.9462 },
  Kerala: { city: 'Kochi', lat: 9.9312, lng: 76.2673 },
  Punjab: { city: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
  'Madhya Pradesh': { city: 'Indore', lat: 22.7196, lng: 75.8577 },
  'Andhra Pradesh': { city: 'Visakhapatnam', lat: 17.6868, lng: 83.2185 },
  Bihar: { city: 'Patna', lat: 25.5941, lng: 85.1376 },
  Haryana: { city: 'Gurugram', lat: 28.4595, lng: 77.0266 },
  Goa: { city: 'Panaji', lat: 15.4909, lng: 73.8278 },
  Odisha: { city: 'Bhubaneswar', lat: 20.2961, lng: 85.8245 },
  Assam: { city: 'Guwahati', lat: 26.1445, lng: 91.7362 },
  Jharkhand: { city: 'Ranchi', lat: 23.3441, lng: 85.3096 },
  Chhattisgarh: { city: 'Raipur', lat: 21.2514, lng: 81.6296 },
  Uttarakhand: { city: 'Dehradun', lat: 30.3165, lng: 78.0322 },
  'Himachal Pradesh': { city: 'Shimla', lat: 31.1048, lng: 77.1734 },
};

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(VirtualWallet) private readonly walletsRepo: Repository<VirtualWallet>,
    @InjectRepository(Match) private readonly matchesRepo: Repository<Match>,
    @InjectRepository(MatchPlayer) private readonly matchPlayersRepo: Repository<MatchPlayer>,
    @InjectRepository(Puzzle) private readonly puzzlesRepo: Repository<Puzzle>,
    @InjectRepository(Game) private readonly gamesRepo: Repository<Game>,
    @InjectRepository(UserReport) private readonly reportsRepo: Repository<UserReport>,
    @InjectRepository(WithdrawalRequest) private readonly withdrawalsRepo: Repository<WithdrawalRequest>,
    @InjectRepository(OwnerRevenueLedger) private readonly ownerRevenueRepo: Repository<OwnerRevenueLedger>,
    @InjectRepository(RewardLedger) private readonly ledgerRepo: Repository<RewardLedger>,
    @InjectRepository(PictureClueEntity) private readonly cluesRepo: Repository<PictureClueEntity>,
    private readonly walletService: WalletService,
    private readonly crosswordGateway: CrosswordGateway,
    private readonly crosswordService: CrosswordService,
  ) {}

  @Get('overview')
  async getOverview() {
    const [
      totalUsers,
      activeUsers,
      totalMatches,
      dbLiveMatches,
      totalPuzzles,
      openReports,
      pendingWithdrawals,
      revenueRows,
      allLedger,
      allWithdrawals,
    ] = await Promise.all([
      this.usersRepo.count(),
      this.usersRepo.count({ where: { status: 'active' } }),
      this.matchesRepo.count(),
      this.matchesRepo.count({ where: { status: 'in_progress' } }),
      this.puzzlesRepo.count(),
      this.reportsRepo.count({ where: { status: 'open' } }),
      this.withdrawalsRepo.count({ where: { status: 'pending' } }),
      this.ownerRevenueRepo.find(),
      this.ledgerRepo.find(),
      this.withdrawalsRepo.find(),
    ]);

    const liveStats = this.crosswordGateway.getLiveStats();

    const totalOwnerRevenueInr = Number(
      revenueRows.reduce((acc, r) => acc + (r.inrMargin || 0), 0).toFixed(2),
    );
    const totalOwnerMarginCoins = revenueRows.reduce(
      (acc, r) => acc + (r.coinsMargin || 0),
      0,
    );

    const totalDepositedCoins = allLedger
      .filter((l) => l.coinsDelta > 0 && (String(l.rewardType).includes('purchase') || String(l.description || '').toLowerCase().includes('razorpay') || String(l.description || '').toLowerCase().includes('deposit')))
      .reduce((acc, l) => acc + l.coinsDelta, 0);

    const totalPlayerWinningsCoins = allLedger
      .filter((l) => l.coinsDelta > 0 && (l.rewardType === 'match_reward' || String(l.description || '').toLowerCase().includes('won')))
      .reduce((acc, l) => acc + l.coinsDelta, 0);

    const totalWithdrawnCoins = allWithdrawals
      .filter((w) => w.status !== 'rejected')
      .reduce((acc, w) => acc + (w.coinsRequested || 0), 0);

    const totalWithdrawnInr = Number(
      allWithdrawals
        .filter((w) => w.status !== 'rejected')
        .reduce((acc, w) => acc + (w.netPayoutInr || 0), 0)
        .toFixed(2),
    );

    return {
      totalUsers,
      totalInstallations: totalUsers,
      activeUsers,
      livePlayersCount: liveStats.livePlayersCount,
      activeLobbiesCount: liveStats.activeLobbiesCount,
      totalMatches,
      liveMatches: dbLiveMatches + liveStats.liveMatchesCount,
      totalPuzzles,
      openReports,
      pendingWithdrawals,
      totalDepositedCoins,
      totalDepositedInr: Number((totalDepositedCoins / 10).toFixed(2)),
      totalPlayerWinningsCoins,
      totalWithdrawnCoins,
      totalWithdrawnInr,
      totalOwnerRevenueInr,
      totalOwnerMarginCoins,
      activeRooms: liveStats.activeRooms,
      complianceMode: 'ZYPWORD_LIVE_ECONOMY',
    };
  }

  @Get('live-map')
  async getLiveMap() {
    const [users, profiles, wallets] = await Promise.all([
      this.usersRepo.find(),
      this.profilesRepo.find(),
      this.walletsRepo.find(),
    ]);
    const liveStats = this.crosswordGateway.getLiveStats();
    const liveSet = new Set(liveStats.livePlayerIds);

    const profileByUser = new Map(profiles.map((p) => [p.userId, p]));
    const walletByUser = new Map(wallets.map((w) => [w.userId, w]));

    const byState = new Map<
      string,
      {
        state: string;
        city: string;
        lat: number;
        lng: number;
        totalPlayers: number;
        livePlayers: number;
        totalCoinsBalance: number;
        totalWins: number;
        usernames: string[];
      }
    >();

    for (const u of users) {
      const prof = profileByUser.get(u.id);
      const wal = walletByUser.get(u.id);
      const state = prof?.stateName || 'Maharashtra';
      const geo = STATE_GEO[state] || { city: state, lat: 20.5937, lng: 78.9629 };
      const curr = byState.get(state) || {
        state,
        city: geo.city,
        lat: geo.lat,
        lng: geo.lng,
        totalPlayers: 0,
        livePlayers: 0,
        totalCoinsBalance: 0,
        totalWins: 0,
        usernames: [],
      };
      curr.totalPlayers += 1;
      if (liveSet.has(u.id)) curr.livePlayers += 1;
      curr.totalCoinsBalance += wal?.coinBalance ?? 0;
      curr.totalWins += prof?.totalWins ?? 0;
      if (curr.usernames.length < 6) curr.usernames.push(u.username);
      byState.set(state, curr);
    }

    const locations = Array.from(byState.values()).sort(
      (a, b) => b.livePlayers - a.livePlayers || b.totalPlayers - a.totalPlayers,
    );

    return {
      totalPlayers: users.length,
      livePlayersCount: liveStats.livePlayersCount,
      connectedSockets: liveStats.connectedSockets,
      locations,
    };
  }

  @Get('financials')
  async getFinancials() {
    const [users, profiles, wallets, ledger, withdrawals] = await Promise.all([
      this.usersRepo.find({ order: { createdAt: 'DESC' }, take: 200 }),
      this.profilesRepo.find(),
      this.walletsRepo.find(),
      this.ledgerRepo.find({ order: { createdAt: 'DESC' }, take: 200 }),
      this.withdrawalsRepo.find({ order: { createdAt: 'DESC' }, take: 100 }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const profMap = new Map(profiles.map((p) => [p.userId, p]));
    const walMap = new Map(wallets.map((w) => [w.userId, w]));

    const depositsByUser = new Map<string, number>();
    const winsByUser = new Map<string, number>();
    for (const l of ledger) {
      if (l.coinsDelta > 0 && (String(l.rewardType).includes('purchase') || String(l.description || '').toLowerCase().includes('razorpay'))) {
        depositsByUser.set(l.userId, (depositsByUser.get(l.userId) || 0) + l.coinsDelta);
      }
      if (l.coinsDelta > 0 && (l.rewardType === 'match_reward' || String(l.description || '').toLowerCase().includes('won'))) {
        winsByUser.set(l.userId, (winsByUser.get(l.userId) || 0) + l.coinsDelta);
      }
    }

    const withdrawnByUser = new Map<string, number>();
    for (const w of withdrawals) {
      if (w.status !== 'rejected') {
        withdrawnByUser.set(w.userId, (withdrawnByUser.get(w.userId) || 0) + (w.netPayoutInr || 0));
      }
    }

    const gamerLedger = users.map((u) => {
      const p = profMap.get(u.id);
      const w = walMap.get(u.id);
      const depCoins = depositsByUser.get(u.id) || 0;
      return {
        userId: u.id,
        username: u.username,
        email: u.email,
        stateName: p?.stateName || 'Maharashtra',
        level: p?.level ?? 1,
        coinBalance: w?.coinBalance ?? 0,
        gemBalance: w?.gemBalance ?? 0,
        totalDepositedCoins: depCoins,
        totalDepositedInr: Number((depCoins / 10).toFixed(2)),
        totalWonCoins: winsByUser.get(u.id) || 0,
        totalWithdrawnInr: Number((withdrawnByUser.get(u.id) || 0).toFixed(2)),
        totalMatches: p?.totalMatches ?? 0,
        totalWins: p?.totalWins ?? 0,
        installedAt: u.createdAt,
      };
    });

    const recentTransactions = ledger.slice(0, 80).map((l) => ({
      id: l.id,
      userId: l.userId,
      username: userMap.get(l.userId)?.username || 'player',
      rewardType: l.rewardType,
      coinsDelta: l.coinsDelta,
      gemsDelta: l.gemsDelta,
      description: l.description,
      createdAt: l.createdAt,
    }));

    return {
      gamerLedger,
      recentTransactions,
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
    const users = await this.usersRepo.find({ order: { createdAt: 'DESC' }, take: 200 });
    const liveSet = new Set(this.crosswordGateway.getLiveStats().livePlayerIds);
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
          stateName: profile?.stateName || 'Maharashtra',
          level: profile?.level ?? 1,
          xp: profile?.xp ?? 0,
          totalMatches: profile?.totalMatches ?? 0,
          totalWins: profile?.totalWins ?? 0,
          coinBalance: wallet?.coinBalance ?? 0,
          gemBalance: wallet?.gemBalance ?? 0,
          isLive: liveSet.has(u.id),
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

  // ==================== DB VOCABULARY MANAGEMENT (DAILY SYNC) ====================

  @Get('vocabulary')
  async listVocabulary(@Query('q') q?: string, @Query('limit') limit?: string) {
    const take = Math.min(200, Math.max(20, Number(limit || 80)));
    const dbCount = await this.cluesRepo.count();
    const all = await this.cluesRepo.find({
      order: { word: 'ASC' },
      take: q ? 5000 : take,
    });
    const search = (q || '').trim().toUpperCase();
    const filtered = search
      ? all.filter(
          (w) =>
            w.word.toUpperCase().includes(search) ||
            (w.category || '').toUpperCase().includes(search) ||
            (w.clueText || '').toUpperCase().includes(search),
        )
      : all;

    return {
      dbWordCount: dbCount,
      liveTotalCount: getLiveVocabularyCount(),
      words: filtered.slice(0, take),
    };
  }

  @Post('vocabulary')
  async addVocabulary(
    @Body()
    body: {
      word?: string;
      bulkWords?: string;
      category?: string;
      icon?: string;
      clueText?: string;
    },
  ) {
    const items: Array<{ word: string; category?: string; icon?: string; clueText?: string }> = [];
    if (body.word?.trim()) {
      items.push({
        word: body.word.trim(),
        category: body.category,
        icon: body.icon,
        clueText: body.clueText,
      });
    }
    if (body.bulkWords?.trim()) {
      const tokens = body.bulkWords
        .split(/[\s,;|]+/)
        .map((t) => t.trim().toUpperCase())
        .filter((t) => /^[A-Z]{3,15}$/.test(t));
      for (const w of tokens) {
        items.push({ word: w, category: body.category || 'objects', icon: body.icon || '✨' });
      }
    }
    if (items.length === 0) {
      throw new BadRequestException('Provide a valid word (3–15 A–Z letters) or bulkWords list.');
    }
    return this.crosswordService.addDailyWordsToDb(items);
  }

  @Post('vocabulary/sync')
  syncVocabulary() {
    return this.crosswordService.syncVocabularyFromDb();
  }

  @Post('vocabulary/seed-all')
  seedAllVocabulary() {
    return this.crosswordService.seedFullVocabularyToDb();
  }

  @Delete('vocabulary/:word')
  async deleteVocabulary(@Param('word') word: string) {
    const clean = decodeURIComponent(word || '').trim().toUpperCase();
    const row = await this.cluesRepo.findOne({ where: { word: clean } });
    if (!row) throw new NotFoundException('Vocabulary word not found');
    await this.cluesRepo.remove(row);
    return { deleted: true, word: row.word };
  }
}
