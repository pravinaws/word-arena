import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import {
  Friendship,
  Notification,
  Team,
  TeamMember,
  User,
} from '../database/entities';

@Controller()
@UseGuards(JwtAuthGuard)
export class SocialController {
  constructor(
    @InjectRepository(Friendship) private readonly friendshipsRepo: Repository<Friendship>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Team) private readonly teamsRepo: Repository<Team>,
    @InjectRepository(TeamMember) private readonly teamMembersRepo: Repository<TeamMember>,
    @InjectRepository(Notification) private readonly notificationsRepo: Repository<Notification>,
  ) {}

  @Get('friends')
  async getFriends(@CurrentUser() user: AuthUserPayload) {
    const rows = await this.friendshipsRepo.find({
      where: [{ requesterId: user.userId }, { addresseeId: user.userId }],
    });
    const list = await Promise.all(
      rows.map(async (f) => {
        const friendId = f.requesterId === user.userId ? f.addresseeId : f.requesterId;
        const friend = await this.usersRepo.findOne({ where: { id: friendId } });
        return {
          id: f.id,
          username: friend?.username ?? 'unknown',
          status: f.status,
          direction: f.requesterId === user.userId ? 'outgoing' : 'incoming',
        };
      }),
    );
    return list;
  }

  @Post('friends/request')
  async addFriend(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { username: string },
  ) {
    const target = await this.usersRepo.findOne({
      where: { username: (body.username || '').trim().toLowerCase(), status: 'active' },
    });
    if (!target || target.id === user.userId) {
      throw new BadRequestException('Valid friend username is required');
    }
    const existing = await this.friendshipsRepo.findOne({
      where: [
        { requesterId: user.userId, addresseeId: target.id },
        { requesterId: target.id, addresseeId: user.userId },
      ],
    });
    if (existing) {
      return existing;
    }
    const f = await this.friendshipsRepo.save({
      id: randomUUID(),
      requesterId: user.userId,
      addresseeId: target.id,
      status: 'accepted',
    });
    await this.notificationsRepo.save({
      id: randomUUID(),
      userId: target.id,
      title: 'New Friend Connected',
      body: `${user.username} added you to their Word Rush squad.`,
      isRead: false,
    });
    return f;
  }

  @Get('teams')
  async getTeams() {
    const teams = await this.teamsRepo.find({ order: { createdAt: 'DESC' } });
    return Promise.all(
      teams.map(async (t) => {
        const memberCount = await this.teamMembersRepo.count({ where: { teamId: t.id } });
        return { ...t, memberCount };
      }),
    );
  }

  @Post('teams')
  async createTeam(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { name: string; tag: string },
  ) {
    const name = body.name?.trim();
    const tag = body.tag?.trim().toUpperCase();
    if (!name || !tag || tag.length < 2 || tag.length > 6) {
      throw new BadRequestException('Team name and 2–6 character tag are required');
    }
    const existing = await this.teamsRepo.findOne({ where: [{ name }, { tag }] });
    if (existing) {
      throw new ConflictException('Team name or tag already exists');
    }
    const team = await this.teamsRepo.save({
      id: randomUUID(),
      name,
      tag,
      ownerUserId: user.userId,
    });
    await this.teamMembersRepo.save({
      id: randomUUID(),
      teamId: team.id,
      userId: user.userId,
      role: 'owner',
    });
    return team;
  }

  @Get('notifications')
  getNotifications(@CurrentUser() user: AuthUserPayload) {
    return this.notificationsRepo.find({
      where: { userId: user.userId },
      order: { createdAt: 'DESC' },
      take: 30,
    });
  }
}
