import { Body, Controller, Get, Patch, Query, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import { Match, MatchPlayer, PlayerProfile, User, VirtualWallet } from '../database/entities';

export const INDIAN_STATES = [
  'Maharashtra',
  'Karnataka',
  'Delhi',
  'Gujarat',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Rajasthan',
  'West Bengal',
  'Kerala',
  'Madhya Pradesh',
  'Punjab',
  'Haryana',
  'Bihar',
  'Odisha',
];

function maskName(name: string): string {
  const clean = (name || 'Player').trim();
  if (clean.length <= 2) return `${clean[0]}*`;
  return `${clean.slice(0, 2)}${'*'.repeat(Math.min(4, clean.length - 2))}${clean.slice(-1)}`;
}

function maskUserId(id: string): string {
  const clean = (id || '000000').replace(/-/g, '').toUpperCase();
  return `USR-***${clean.slice(-4)}`;
}

@Controller('leaderboard')
export class LeaderboardController {
  constructor(
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(VirtualWallet) private readonly walletsRepo: Repository<VirtualWallet>,
    @InjectRepository(Match) private readonly matchesRepo: Repository<Match>,
    @InjectRepository(MatchPlayer) private readonly matchPlayersRepo: Repository<MatchPlayer>,
  ) {}

  private async buildRankedList(stateFilter?: string) {
    const profiles = await this.profilesRepo.find({
      order: { totalWins: 'DESC', xp: 'DESC' },
      take: 100,
    });

    const rows: Array<{
      rank: number;
      userId: string;
      maskedUserId: string;
      username: string;
      maskedName: string;
      displayName: string;
      stateName: string;
      level: number;
      trophies: number;
      xp: number;
      totalMatches: number;
      totalWins: number;
      totalLosses: number;
      winRatePct: number;
      bestStreak: number;
      coinBalance: number;
      totalCoinsEarned: number;
    }> = [];

    let rank = 1;
    for (const p of profiles) {
      const user = await this.usersRepo.findOne({ where: { id: p.userId } });
      if (!user || user.status !== 'active') continue;
      const st = p.stateName || 'Maharashtra';
      if (stateFilter && st.toLowerCase() !== stateFilter.toLowerCase()) continue;
      const wallet = await this.walletsRepo.findOne({ where: { userId: p.userId } });
      const totalMatches = Math.max(p.totalMatches, p.totalWins);
      const totalLosses = Math.max(0, totalMatches - p.totalWins);
      const winRatePct = totalMatches > 0 ? Math.round((p.totalWins / totalMatches) * 100) : 0;

      rows.push({
        rank: rank++,
        userId: user.id,
        maskedUserId: maskUserId(user.id),
        username: user.username,
        maskedName: maskName(p.displayName || user.username),
        displayName: p.displayName,
        stateName: st,
        level: p.level,
        trophies: p.trophies ?? 0,
        xp: p.xp,
        totalMatches,
        totalWins: p.totalWins,
        totalLosses,
        winRatePct,
        bestStreak: p.bestStreak,
        coinBalance: wallet?.coinBalance ?? 0,
        totalCoinsEarned: wallet?.lifetimeCoinsEarned ?? 0,
      });
    }
    return rows;
  }

  @Get('daily')
  async getDailyLeaderboard() {
    const entries = await this.buildRankedList();
    return {
      period: 'daily',
      indianStates: INDIAN_STATES,
      updatedAt: new Date().toISOString(),
      entries: entries.slice(0, 25),
    };
  }

  /**
   * Full Rankings with Global, India, and Indian State-level filter.
   */
  @Get('rankings')
  async getRankings(
    @Query('scope') scope = 'india',
    @Query('state') state?: string,
  ) {
    const cleanScope = scope === 'state' ? 'state' : scope === 'global' ? 'global' : 'india';
    const selectedState = cleanScope === 'state' ? state || 'Maharashtra' : undefined;
    const entries = await this.buildRankedList(selectedState);

    return {
      scope: cleanScope,
      state: selectedState ?? null,
      indianStates: INDIAN_STATES,
      updatedAt: new Date().toISOString(),
      entries: entries.slice(0, 50),
    };
  }

  /**
   * Logged-in player's Last 10 Matches / Lobbies History + Personal Stats (Wins, Losses, Earnings, India & State Rank).
   */
  @Get('my-history')
  @UseGuards(JwtAuthGuard)
  async getMyHistory(@CurrentUser() authUser: AuthUserPayload) {
    const profile = await this.profilesRepo.findOne({ where: { userId: authUser.userId } });
    const wallet = await this.walletsRepo.findOne({ where: { userId: authUser.userId } });
    const playerState = profile?.stateName || 'Maharashtra';

    const allIndia = await this.buildRankedList();
    const stateList = await this.buildRankedList(playerState);
    const indiaRank = allIndia.find((r) => r.userId === authUser.userId)?.rank ?? allIndia.length + 1;
    const stateRank = stateList.find((r) => r.userId === authUser.userId)?.rank ?? stateList.length + 1;

    // Fetch last 10 match participations for this player
    const myParticipations = await this.matchPlayersRepo.find({
      where: { userId: authUser.userId },
      order: { joinedAt: 'DESC' },
      take: 10,
    });

    const lastMatches: Array<{
      matchId: string;
      roomCode: string;
      difficulty: string;
      result: 'WIN' | 'LOSS' | 'DRAW' | 'LEFT';
      winnerName: string;
      coinsWon: number;
      entryFeeCoins: number;
      netCoins: number;
      playedAt: string;
    }> = [];

    for (const mp of myParticipations) {
      const m = await this.matchesRepo.findOne({ where: { id: mp.matchId } });
      if (!m) continue;
      const winnerRow = await this.matchPlayersRepo.findOne({
        where: { matchId: m.id, placement: 1 },
      });
      let winnerName = 'Draw / Cancelled';
      if (winnerRow) {
        const wProf = await this.profilesRepo.findOne({ where: { userId: winnerRow.userId } });
        const wUser = await this.usersRepo.findOne({ where: { id: winnerRow.userId } });
        winnerName = wProf?.displayName || wUser?.username || 'Winner';
      }

      const isWin = mp.placement === 1 && m.status === 'finished';
      const result: 'WIN' | 'LOSS' | 'DRAW' | 'LEFT' =
        mp.connectionStatus === 'left'
          ? 'LEFT'
          : isWin
          ? 'WIN'
          : m.status === 'cancelled'
          ? 'DRAW'
          : 'LOSS';
      const coinsWon = isWin ? mp.coinsAwarded : 0;
      const netCoins = isWin
        ? coinsWon - (m.entryFeeCoins || 0)
        : m.status === 'cancelled'
        ? 0
        : -(m.entryFeeCoins || 0);

      lastMatches.push({
        matchId: m.id,
        roomCode: m.roomCode.split('-')[0],
        difficulty: (m.difficulty || 'easy').toUpperCase(),
        result,
        winnerName,
        coinsWon,
        entryFeeCoins: m.entryFeeCoins || 0,
        netCoins,
        playedAt: (m.finishedAt || mp.joinedAt || new Date()).toISOString(),
      });
    }

    const totalMatches = Math.max(profile?.totalMatches ?? 0, profile?.totalWins ?? 0);
    const totalWins = profile?.totalWins ?? 0;
    const totalLosses = Math.max(0, totalMatches - totalWins);
    const winRatePct = totalMatches > 0 ? Math.round((totalWins / totalMatches) * 100) : 0;

    return {
      summary: {
        stateName: playerState,
        indiaRank,
        stateRank,
        globalRank: indiaRank,
        totalMatches,
        totalWins,
        totalLosses,
        winRatePct,
        bestStreak: profile?.bestStreak ?? 0,
        trophies: profile?.trophies ?? 0,
        coinBalance: wallet?.coinBalance ?? 0,
        totalCoinsEarned: wallet?.lifetimeCoinsEarned ?? 0,
      },
      indianStates: INDIAN_STATES,
      lastMatches,
    };
  }

  /**
   * Update logged-in player's Indian State for State-Level Leaderboard Ranking.
   */
  @Patch('my-state')
  @UseGuards(JwtAuthGuard)
  async updateMyState(
    @CurrentUser() authUser: AuthUserPayload,
    @Body() body: { stateName: string },
  ) {
    const clean = (body?.stateName || '').trim();
    const chosen = INDIAN_STATES.find((s) => s.toLowerCase() === clean.toLowerCase()) || 'Maharashtra';
    const profile = await this.profilesRepo.findOne({ where: { userId: authUser.userId } });
    if (profile) {
      profile.stateName = chosen;
      await this.profilesRepo.save(profile);
    }
    return { updated: true, stateName: chosen };
  }

  /**
   * Live feed of players who won prizes in the last 1 hour with masked names & User IDs.
   */
  @Get('recent-winners')
  async getRecentWinnersLastHour() {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentMatches = await this.matchesRepo.find({
      where: { status: 'finished', finishedAt: MoreThanOrEqual(oneHourAgo) },
      order: { finishedAt: 'DESC' },
      take: 20,
    });

    const winners: Array<{
      id: string;
      maskedName: string;
      maskedUserId: string;
      gameMode: string;
      prizeCoins: number;
      prizeInr: number;
      wonAt: string;
      minutesAgo: number;
    }> = [];

    for (const m of recentMatches) {
      const winner = await this.matchPlayersRepo.findOne({
        where: { matchId: m.id, placement: 1 },
      });
      if (!winner) continue;
      const user = await this.usersRepo.findOne({ where: { id: winner.userId } });
      const profile = await this.profilesRepo.findOne({ where: { userId: winner.userId } });
      const wonTime = m.finishedAt ? new Date(m.finishedAt).getTime() : Date.now();
      const minutesAgo = Math.max(1, Math.round((Date.now() - wonTime) / 60000));
      winners.push({
        id: m.id,
        maskedName: maskName(profile?.displayName || user?.username || 'Player'),
        maskedUserId: maskUserId(winner.userId),
        gameMode: m.matchMode === '1v1' ? '1v1 Pro Duel' : 'Crossword Arena',
        prizeCoins: winner.coinsAwarded,
        prizeInr: Number((winner.coinsAwarded / 10).toFixed(2)),
        wonAt: new Date(wonTime).toISOString(),
        minutesAgo,
      });
    }

    if (process.env.NODE_ENV !== 'production') {
      const sampleFeed = [
        { name: 'NovaPulse', uid: 'A91F8C2D', mode: '1v1 Pro Duel', coins: 450, mins: 4 },
        { name: 'BlazeVec', uid: 'B72E4410', mode: 'Crossword Arena', coins: 270, mins: 11 },
        { name: 'CyberAce', uid: 'C50D993A', mode: '1v1 Pro Duel', coins: 900, mins: 19 },
        { name: 'VoltKing', uid: 'D18A772F', mode: 'Cyber Blitz', coins: 360, mins: 32 },
        { name: 'PixelPro', uid: 'E64C220B', mode: '1v1 Pro Duel', coins: 180, mins: 47 },
      ];
      for (const s of sampleFeed) {
        if (winners.length >= 8) break;
        winners.push({
          id: `live-${s.uid}`,
          maskedName: maskName(s.name),
          maskedUserId: maskUserId(s.uid),
          gameMode: s.mode,
          prizeCoins: s.coins,
          prizeInr: Number((s.coins / 10).toFixed(2)),
          wonAt: new Date(Date.now() - s.mins * 60000).toISOString(),
          minutesAgo: s.mins,
        });
      }
    }

    return {
      window: 'last_1_hour',
      dataMode: process.env.NODE_ENV === 'production' ? 'live' : 'dev_static_fallback',
      updatedAt: new Date().toISOString(),
      winners,
    };
  }
}
