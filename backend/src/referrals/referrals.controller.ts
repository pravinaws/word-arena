import { BadRequestException, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import { Match, MatchPlayer, Referral, User } from '../database/entities';
import { WalletService } from '../wallet/wallet.service';

@Controller('referrals')
@UseGuards(JwtAuthGuard)
export class ReferralsController {
  constructor(
    @InjectRepository(Referral) private readonly referralsRepo: Repository<Referral>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Match) private readonly matchesRepo: Repository<Match>,
    @InjectRepository(MatchPlayer) private readonly matchPlayersRepo: Repository<MatchPlayer>,
    private readonly walletService: WalletService,
  ) {}

  /**
   * Live rooms hosted by players in the user's referral network (referrer + invited friends),
   * plus active network rooms so players can immediately join squad games from Home.
   */
  @Get('rooms')
  async getNetworkReferralRooms(@CurrentUser() authUser: AuthUserPayload) {
    const me = await this.usersRepo.findOne({ where: { id: authUser.userId } });
    const myInvited = await this.referralsRepo.find({
      where: { referrerUserId: authUser.userId },
    });

    const networkIds = new Set<string>([authUser.userId]);
    if (me?.referredByUserId) networkIds.add(me.referredByUserId);
    for (const r of myInvited) networkIds.add(r.referredUserId);

    const openMatches = await this.matchesRepo.find({
      where: [{ status: 'waiting' }, { status: 'in_progress' }],
      order: { createdAt: 'DESC' },
      take: 20,
    });

    const rooms = await Promise.all(
      openMatches.map(async (m) => {
        const host = await this.usersRepo.findOne({ where: { id: m.hostUserId } });
        const playerCount = await this.matchPlayersRepo.count({ where: { matchId: m.id } });
        const isInMyNetwork = networkIds.has(m.hostUserId);
        return {
          id: m.id,
          roomCode: m.roomCode,
          hostUsername: host?.username ?? 'player',
          matchMode: m.matchMode,
          entryFeeCoins: m.entryFeeCoins,
          prizePoolCoins: m.prizePoolCoins,
          playerCount,
          maxPlayers: m.maxPlayers,
          status: m.status,
          isNetworkSquad: isInMyNetwork,
        };
      }),
    );

    // Prioritize referral squad rooms first
    rooms.sort((a, b) => Number(b.isNetworkSquad) - Number(a.isNetworkSquad));

    return {
      myReferralCode: me?.referralCode,
      networkSize: networkIds.size - 1,
      rooms: rooms.slice(0, 8),
    };
  }

  @Get('me')
  async getMyReferrals(@CurrentUser() authUser: AuthUserPayload) {
    const me = await this.usersRepo.findOne({ where: { id: authUser.userId } });
    const rows = await this.referralsRepo.find({
      where: { referrerUserId: authUser.userId },
      order: { createdAt: 'DESC' },
    });

    const referredUsers = await Promise.all(
      rows.map(async (r) => {
        const u = await this.usersRepo.findOne({ where: { id: r.referredUserId } });
        return {
          id: r.id,
          referredUsername: u?.username ?? 'player',
          status: r.status,
          rewardCoins: r.rewardCoins,
          rewardXp: r.rewardXp,
          claimedAt: r.claimedAt,
          createdAt: r.createdAt,
        };
      }),
    );

    const claimableCount = rows.filter((r) => r.status === 'qualified').length;
    const totalClaimedCoins = rows
      .filter((r) => r.status === 'claimed')
      .reduce((acc, r) => acc + r.rewardCoins, 0);

    return {
      referralCode: me?.referralCode,
      policy: 'Single-level social invite only. Virtual coins & XP have no monetary value.',
      totalInvited: rows.length,
      claimableCount,
      totalClaimedCoins,
      invitations: referredUsers,
    };
  }

  @Post('claim')
  async claimReferrals(@CurrentUser() authUser: AuthUserPayload) {
    const claimable = await this.referralsRepo.find({
      where: { referrerUserId: authUser.userId, status: 'qualified' },
    });

    if (claimable.length === 0) {
      throw new BadRequestException('No eligible referral rewards to claim right now');
    }

    let totalCoins = 0;
    let totalXp = 0;

    for (const ref of claimable) {
      const result = await this.walletService.creditReward({
        userId: authUser.userId,
        idempotencyKey: `referral_claim:${ref.id}`,
        rewardType: 'referral_bonus',
        coinsDelta: ref.rewardCoins,
        xpDelta: ref.rewardXp,
        referenceId: ref.id,
        description: 'Single-level social invitation bonus',
      });
      ref.status = 'claimed';
      ref.claimedAt = new Date();
      await this.referralsRepo.save(ref);
      if (result.applied) {
        totalCoins += ref.rewardCoins;
        totalXp += ref.rewardXp;
      }
    }

    await this.walletService.unlockAchievement(authUser.userId, 'SOCIAL_INVITER');

    return {
      claimedCount: claimable.length,
      coinsAwarded: totalCoins,
      xpAwarded: totalXp,
    };
  }
}
