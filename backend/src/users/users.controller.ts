import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import {
  PlayerProfile,
  User,
  UserReport,
  VirtualWallet,
} from '../database/entities';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(VirtualWallet) private readonly walletsRepo: Repository<VirtualWallet>,
    @InjectRepository(UserReport) private readonly reportsRepo: Repository<UserReport>,
  ) {}

  @Get('search')
  async searchPlayers(
    @CurrentUser() authUser: AuthUserPayload,
    @Query('q') q: string,
  ) {
    const query = (q || '').trim().toLowerCase();
    const allUsers = await this.usersRepo.find({ where: { status: 'active' }, take: 50 });
    const filtered = allUsers.filter((u) => {
      if (u.id === authUser.userId) return false;
      if (!query) return true;
      return (
        u.username.toLowerCase().includes(query) ||
        u.id.toLowerCase().includes(query) ||
        u.referralCode.toLowerCase().includes(query)
      );
    });

    return Promise.all(
      filtered.slice(0, 12).map(async (u) => {
        const profile = await this.profilesRepo.findOne({ where: { userId: u.id } });
        const wallet = await this.walletsRepo.findOne({ where: { userId: u.id } });
        return {
          userId: u.id,
          shortId: `WRA-${u.id.slice(0, 6).toUpperCase()}`,
          username: u.username,
          displayName: profile?.displayName ?? u.username,
          level: profile?.level ?? 1,
          totalWins: profile?.totalWins ?? 0,
          isPro: wallet?.isPro ?? true,
        };
      }),
    );
  }

  @Get('me')
  async getMe(@CurrentUser() authUser: AuthUserPayload) {
    const user = await this.usersRepo.findOne({ where: { id: authUser.userId } });
    const profile = await this.profilesRepo.findOne({ where: { userId: authUser.userId } });
    const wallet = await this.walletsRepo.findOne({ where: { userId: authUser.userId } });
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      status: user.status,
      referralCode: user.referralCode,
      mustChangePassword: !!user.mustChangePassword,
      profile,
      wallet: {
        isPro: wallet?.isPro ?? true,
        coinBalance: wallet?.coinBalance ?? 0,
        gemBalance: wallet?.gemBalance ?? 50,
        playChances: wallet?.playChances ?? 5,
        lifetimeCoinsEarned: wallet?.lifetimeCoinsEarned ?? 0,
        lifetimeGemsEarned: wallet?.lifetimeGemsEarned ?? 0,
      },
    };
  }

  @Patch('me')
  async updateMe(
    @CurrentUser() authUser: AuthUserPayload,
    @Body()
    body: {
      displayName?: string;
      soundEnabled?: boolean;
      musicEnabled?: boolean;
    },
  ) {
    const profile = await this.profilesRepo.findOne({
      where: { userId: authUser.userId },
    });
    if (body.displayName?.trim()) {
      profile.displayName = body.displayName.trim().slice(0, 60);
    }
    if (typeof body.soundEnabled === 'boolean') {
      profile.soundEnabled = body.soundEnabled;
    }
    if (typeof body.musicEnabled === 'boolean') {
      profile.musicEnabled = body.musicEnabled;
    }
    await this.profilesRepo.save(profile);
    return profile;
  }

  @Delete('me')
  async deleteAccount(@CurrentUser() authUser: AuthUserPayload) {
    await this.usersRepo.update(authUser.userId, {
      status: 'deleted',
      deletedAt: new Date(),
    });
    return {
      deleted: true,
      message: 'Account marked as deleted and blocked from new matches.',
    };
  }

  @Post('report')
  async reportUser(
    @CurrentUser() authUser: AuthUserPayload,
    @Body() body: { reportedUsername: string; reason: string },
  ) {
    if (!body.reportedUsername || !body.reason?.trim()) {
      throw new BadRequestException('reportedUsername and reason are required');
    }
    const target = await this.usersRepo.findOne({
      where: { username: body.reportedUsername.trim().toLowerCase() },
    });
    if (!target) {
      throw new BadRequestException('Reported user not found');
    }
    const report = await this.reportsRepo.save({
      id: randomUUID(),
      reporterUserId: authUser.userId,
      reportedUserId: target.id,
      reason: body.reason.trim().slice(0, 255),
      status: 'open',
    });
    return { submitted: true, reportId: report.id };
  }
}
