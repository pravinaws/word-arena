import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import {
  Achievement,
  Game,
  Notification,
  PlayerProfile,
  Puzzle,
  User,
  VirtualWallet,
} from './entities';

export function scrambleWord(word: string): string {
  const letters = word.toUpperCase().split('');
  if (letters.length <= 1) return word.toUpperCase();
  let scrambled = word.toUpperCase();
  for (let attempt = 0; attempt < 10; attempt++) {
    const arr = [...letters];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    scrambled = arr.join('');
    if (scrambled !== word.toUpperCase()) break;
  }
  return scrambled;
}

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(Game) private readonly gamesRepo: Repository<Game>,
    @InjectRepository(Puzzle) private readonly puzzlesRepo: Repository<Puzzle>,
    @InjectRepository(Achievement) private readonly achievementsRepo: Repository<Achievement>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(VirtualWallet) private readonly walletsRepo: Repository<VirtualWallet>,
    @InjectRepository(Notification) private readonly notificationsRepo: Repository<Notification>,
  ) {}

  async onModuleInit() {
    await this.seedGames();
    await this.seedPuzzles();
    await this.seedAchievements();
    await this.seedDemoUsers();
  }

  private async seedGames() {
    const count = await this.gamesRepo.count();
    if (count > 0) return;
    await this.gamesRepo.save([
      {
        id: '11111111-1111-1111-1111-111111111111',
        slug: 'word-rush-classic',
        name: 'Word Rush Classic',
        description: 'Unscramble glowing neon words faster than 2–10 live rivals.',
        minPlayers: 2,
        maxPlayers: 10,
        isActive: true,
      },
      {
        id: '22222222-2222-2222-2222-222222222222',
        slug: 'cyber-blitz',
        name: 'Cyber Blitz',
        description: 'High-voltage sci-fi and tech vocabulary sprint.',
        minPlayers: 2,
        maxPlayers: 10,
        isActive: true,
      },
      {
        id: '33333333-3333-3333-3333-333333333333',
        slug: 'daily-surge',
        name: 'Daily Surge',
        description: 'Daily brain teaser for bonus virtual coins and XP.',
        minPlayers: 1,
        maxPlayers: 1,
        isActive: true,
      },
    ]);
    this.logger.log('Seeded game modes');
  }

  private async seedPuzzles() {
    const count = await this.puzzlesRepo.count();
    if (count > 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const classicId = '11111111-1111-1111-1111-111111111111';
    const cyberId = '22222222-2222-2222-2222-222222222222';

    const seedList: Array<{
      word: string;
      hint: string;
      category: string;
      difficulty: 'easy' | 'medium' | 'hard';
      points: number;
      gameId: string;
      isDaily?: boolean;
    }> = [
      { word: 'NEON', hint: 'Bright glowing gas in arcade lights', category: 'Arcade', difficulty: 'easy', points: 100, gameId: classicId, isDaily: true },
      { word: 'ARENA', hint: 'Live battleground for competitors', category: 'Gaming', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'LASER', hint: 'Focused beam of intense light', category: 'Sci-Fi', difficulty: 'easy', points: 100, gameId: cyberId },
      { word: 'PIXEL', hint: 'Smallest glowing dot on a screen', category: 'Tech', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'TURBO', hint: 'High-speed power boost', category: 'Arcade', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'SPARK', hint: 'Sudden flash of electric energy', category: 'Energy', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'PULSE', hint: 'Rhythmic beat of light or sound', category: 'Music', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'VECTOR', hint: 'Direction and magnitude in geometry', category: 'Tech', difficulty: 'medium', points: 150, gameId: cyberId },
      { word: 'CIPHER', hint: 'Secret code or encryption method', category: 'Cyber', difficulty: 'medium', points: 150, gameId: cyberId },
      { word: 'MATRIX', hint: 'Grid of numbers or digital realm', category: 'Cyber', difficulty: 'medium', points: 150, gameId: cyberId },
      { word: 'STREAK', hint: 'Consecutive correct answers in a row', category: 'Gaming', difficulty: 'medium', points: 150, gameId: classicId },
      { word: 'GALAXY', hint: 'System of billions of stars', category: 'Space', difficulty: 'medium', points: 150, gameId: classicId },
      { word: 'PRISM', hint: 'Splits white light into a spectrum', category: 'Science', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'SYNTH', hint: 'Electronic music instrument', category: 'Music', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'COMBO', hint: 'Chained sequence of rapid hits', category: 'Gaming', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'ORBIT', hint: 'Curved path around a planet or star', category: 'Space', difficulty: 'easy', points: 100, gameId: classicId },
      { word: 'VERTEX', hint: 'Corner point where edges meet', category: 'Math', difficulty: 'medium', points: 150, gameId: cyberId },
      { word: 'SOCKET', hint: 'Real-time two-way network channel', category: 'Tech', difficulty: 'medium', points: 150, gameId: cyberId },
      { word: 'PHOTON', hint: 'Elementary particle of light', category: 'Science', difficulty: 'medium', points: 150, gameId: cyberId },
      { word: 'QUANTUM', hint: 'Discrete packet of energy in physics', category: 'Science', difficulty: 'hard', points: 200, gameId: cyberId },
      { word: 'SPECTRUM', hint: 'Band of glowing colors', category: 'Science', difficulty: 'hard', points: 200, gameId: classicId },
      { word: 'VELOCITY', hint: 'Speed in a given direction', category: 'Physics', difficulty: 'hard', points: 200, gameId: classicId },
      { word: 'PROTOCOL', hint: 'Set of rules governing data exchange', category: 'Cyber', difficulty: 'hard', points: 200, gameId: cyberId },
      { word: 'CHAMPION', hint: 'Winner of the arena tournament', category: 'Gaming', difficulty: 'hard', points: 200, gameId: classicId },
    ];

    await this.puzzlesRepo.save(
      seedList.map((item) => ({
        id: randomUUID(),
        gameId: item.gameId,
        word: item.word,
        scrambled: scrambleWord(item.word),
        hint: item.hint,
        category: item.category,
        difficulty: item.difficulty,
        points: item.points,
        isDaily: !!item.isDaily,
        dailyDate: item.isDaily ? today : null,
      })),
    );
    this.logger.log(`Seeded ${seedList.length} word puzzles`);
  }

  private async seedAchievements() {
    const count = await this.achievementsRepo.count();
    if (count > 0) return;
    await this.achievementsRepo.save([
      {
        id: 'ach-001',
        code: 'FIRST_MATCH',
        title: 'Arena Rookie',
        description: 'Complete your first multiplayer Word Rush match.',
        badgeIcon: 'zap',
        coinReward: 100,
        xpReward: 100,
      },
      {
        id: 'ach-002',
        code: 'FIRST_WIN',
        title: 'Neon Victor',
        description: 'Finish 1st place in a multiplayer arena.',
        badgeIcon: 'trophy',
        coinReward: 250,
        xpReward: 200,
      },
      {
        id: 'ach-003',
        code: 'DAILY_SOLVER',
        title: 'Daily Spark',
        description: 'Solve a Daily Surge puzzle.',
        badgeIcon: 'sparkles',
        coinReward: 75,
        xpReward: 75,
      },
      {
        id: 'ach-004',
        code: 'SOCIAL_INVITER',
        title: 'Squad Builder',
        description: 'Invite a friend and claim a referral reward.',
        badgeIcon: 'users',
        coinReward: 150,
        xpReward: 150,
      },
    ]);
    this.logger.log('Seeded achievements');
  }

  private async seedDemoUsers() {
    const existingAdmin = await this.usersRepo.findOne({
      where: { email: 'admin@wordrusharena.com' },
    });
    if (existingAdmin) return;

    const demos = [
      {
        username: 'admin',
        email: 'admin@wordrusharena.com',
        pass: 'Admin@1234',
        role: 'admin' as const,
        displayName: 'Arena Commander',
        referralCode: 'WRAADMIN',
        coins: 2500,
        xp: 1850,
        level: 6,
        wins: 14,
        matches: 20,
      },
      {
        username: 'nova',
        email: 'nova@wordrusharena.com',
        pass: 'Player@1234',
        role: 'player' as const,
        displayName: 'Nova Pulse',
        referralCode: 'WRANOVA1',
        coins: 950,
        xp: 1240,
        level: 4,
        wins: 9,
        matches: 15,
      },
      {
        username: 'blaze',
        email: 'blaze@wordrusharena.com',
        pass: 'Player@1234',
        role: 'player' as const,
        displayName: 'Blaze Vector',
        referralCode: 'WRABLAZ2',
        coins: 720,
        xp: 890,
        level: 3,
        wins: 5,
        matches: 11,
      },
    ];

    for (const d of demos) {
      const id = randomUUID();
      const passwordHash = await bcrypt.hash(d.pass, 10);
      await this.usersRepo.save({
        id,
        username: d.username,
        email: d.email,
        passwordHash,
        role: d.role,
        status: 'active',
        referralCode: d.referralCode,
        referredByUserId: null,
        deletedAt: null,
      });
      await this.profilesRepo.save({
        userId: id,
        displayName: d.displayName,
        avatarUrl: null,
        level: d.level,
        xp: d.xp,
        totalMatches: d.matches,
        totalWins: d.wins,
        bestStreak: 4,
        soundEnabled: true,
        musicEnabled: true,
      });
      await this.walletsRepo.save({
        userId: id,
        coinBalance: d.coins,
        gemBalance: 100,
        playChances: 5,
        lifetimeCoinsEarned: d.coins,
        lifetimeGemsEarned: 100,
        isPro: true,
      });
      await this.notificationsRepo.save({
        id: randomUUID(),
        userId: id,
        title: 'Welcome to Word Rush Arena!',
        body: 'Free-to-play neon word battles. Earn virtual coins & XP to unlock cosmetics.',
        isRead: false,
      });
    }
    this.logger.log('Seeded demo accounts (admin, nova, blaze)');
  }
}
