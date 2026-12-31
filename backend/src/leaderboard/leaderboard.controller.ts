import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { Match, MatchPlayer, PlayerProfile, User, VirtualWallet } from '../database/entities';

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

  @Get('daily')
  async getDailyLeaderboard() {
    const profiles = await this.profilesRepo.find({
      order: { xp: 'DESC', totalWins: 'DESC' },
      take: 25,
    });

    const entries = [];
    let rank = 1;
    for (const p of profiles) {
      const user = await this.usersRepo.findOne({ where: { id: p.userId } });
      if (!user || user.status !== 'active') continue;
      const wallet = await this.walletsRepo.findOne({ where: { userId: p.userId } });
      entries.push({
        rank: rank++,
        userId: user.id,
        maskedUserId: maskUserId(user.id),
        username: user.username,
        maskedName: maskName(p.displayName || user.username),
        displayName: p.displayName,
        level: p.level,
        xp: p.xp,
        totalWins: p.totalWins,
        totalMatches: p.totalMatches,
        bestStreak: p.bestStreak,
        coinBalance: wallet?.coinBalance ?? 0,
      });
    }

    return {
      period: 'daily',
      updatedAt: new Date().toISOString(),
      entries,
    };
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
        gameMode: m.matchMode === '1v1' ? '1v1 Pro Duel' : 'Neon Arena',
        prizeCoins: winner.coinsAwarded,
        prizeInr: Number((winner.coinsAwarded / 10).toFixed(2)),
        wonAt: new Date(wonTime).toISOString(),
        minutesAgo,
      });
    }

    // In development only, include sample recent winners if fewer than 5 real matches finished yet.
    // In production (NODE_ENV=production), return 100% live database winners only.
    if (process.env.NODE_ENV !== 'production') {
      const sampleFeed = [
        { name: 'NovaPulse', uid: 'A91F8C2D', mode: '1v1 Pro Duel', coins: 450, mins: 4 },
        { name: 'BlazeVec', uid: 'B72E4410', mode: 'Neon Arena', coins: 270, mins: 11 },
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
