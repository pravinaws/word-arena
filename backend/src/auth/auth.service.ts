import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import {
  Notification,
  PlayerProfile,
  Referral,
  User,
  VirtualWallet,
} from '../database/entities';
import { WalletService } from '../wallet/wallet.service';
import { MailService } from './mail.service';

function generateReferralCode(username: string): string {
  const prefix = username.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ZYP${prefix}${suffix}`.slice(0, 12);
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(VirtualWallet) private readonly walletsRepo: Repository<VirtualWallet>,
    @InjectRepository(Referral) private readonly referralsRepo: Repository<Referral>,
    @InjectRepository(Notification) private readonly notificationsRepo: Repository<Notification>,
    private readonly jwtService: JwtService,
    private readonly walletService: WalletService,
    private readonly mailService: MailService,
  ) {}

  async register(dto: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
    referralCode?: string;
  }) {
    const username = dto.username?.trim().toLowerCase();
    const email = dto.email?.trim().toLowerCase();
    if (!username || username.length < 3) {
      throw new BadRequestException('Username must be at least 3 characters');
    }
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Valid email is required');
    }
    if (!dto.password || dto.password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }

    const [existingUser, existingEmail] = await Promise.all([
      this.usersRepo.findOne({ where: { username } }),
      this.usersRepo.findOne({ where: { email } }),
    ]);
    if (existingUser && existingEmail) {
      throw new ConflictException(
        'Both username and email are already taken. Please find a new username and email.',
      );
    }
    if (existingUser) {
      throw new ConflictException(
        `Username "@${username}" is already taken. Please find a new username.`,
      );
    }
    if (existingEmail) {
      throw new ConflictException(
        `Email "${email}" is already registered. Please use a new email or sign in.`,
      );
    }

    let referrer: User | null = null;
    if (dto.referralCode?.trim()) {
      referrer = await this.usersRepo.findOne({
        where: { referralCode: dto.referralCode.trim().toUpperCase(), status: 'active' },
      });
      if (!referrer) {
        throw new BadRequestException('Invalid referral code');
      }
    }

    const userId = randomUUID();
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const referralCode = generateReferralCode(username);

    const user = this.usersRepo.create({
      id: userId,
      username,
      email,
      passwordHash,
      role: 'player',
      status: 'active',
      referralCode,
      referredByUserId: referrer ? referrer.id : null,
      deletedAt: null,
    });
    await this.usersRepo.save(user);

    await this.profilesRepo.save({
      userId,
      displayName: dto.displayName?.trim() || username,
      avatarUrl: null,
      level: 1,
      xp: 0,
      totalMatches: 0,
      totalWins: 0,
      bestStreak: 0,
      soundEnabled: true,
      musicEnabled: true,
    });

    // Default registration bonus: 100 Coins + Pro starter Gems & Play Chances
    await this.walletsRepo.save({
      userId,
      coinBalance: 100,
      gemBalance: 50,
      playChances: 5,
      lifetimeCoinsEarned: 100,
      lifetimeGemsEarned: 50,
      isPro: true,
    });

    if (referrer) {
      // Single-level referral attribution: immediately credit +25 Coins & +50 XP to referrer
      const refId = randomUUID();
      await this.referralsRepo.save({
        id: refId,
        referrerUserId: referrer.id,
        referredUserId: userId,
        status: 'claimed',
        rewardCoins: 25,
        rewardXp: 50,
        claimedAt: new Date(),
      });
      await this.walletService.creditReward({
        userId: referrer.id,
        idempotencyKey: `ref_instant:${refId}`,
        rewardType: 'referral_bonus',
        coinsDelta: 25,
        xpDelta: 50,
        referenceId: refId,
        description: `Referral Bonus: @${username} joined with your code (+25 Coins)`,
      });
      await this.notificationsRepo.save({
        id: randomUUID(),
        userId: referrer.id,
        title: 'Referral Bonus +25 Coins!',
        body: `@${username} joined using your referral code. +25 Coins & +50 XP credited instantly!`,
        isRead: false,
      });
      this.mailService
        .sendEmail(
          referrer.email,
          'ZypWord — You Earned +25 Referral Coins!',
          `<h2>🎉 +25 Coins Credited!</h2><p>Your friend <strong>@${username}</strong> just joined ZypWord using your referral code <strong>${referrer.referralCode}</strong>.</p><p><strong>+25 Coins</strong> &amp; <strong>+50 XP</strong> have been added directly to your wallet!</p>`,
        )
        .catch(() => {});
    }

    await this.notificationsRepo.save({
      id: randomUUID(),
      userId,
      title: 'Welcome to ZypWord!',
      body: 'You received 100 starter Coins (₹10 value) and 5 Play Chances!',
      isRead: false,
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: { emailOrUsername?: string; email?: string; password: string }) {
    const identifier = (dto.emailOrUsername || dto.email || '').trim().toLowerCase();
    if (!identifier || !dto.password) {
      throw new BadRequestException('Email/username and password are required');
    }

    const user = await this.usersRepo.findOne({
      where: [{ email: identifier }, { username: identifier }],
    });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.status !== 'active') {
      throw new UnauthorizedException(`Account is ${user.status}`);
    }

    const validPrimary = await bcrypt.compare(dto.password, user.passwordHash);
    let loggedInWithTemp = false;

    if (!validPrimary) {
      if (user.tempPasswordHash) {
        const matchesTemp = await bcrypt.compare(dto.password, user.tempPasswordHash);
        if (matchesTemp) {
          const expiresAt = user.tempPasswordExpiresAt
            ? new Date(user.tempPasswordExpiresAt).getTime()
            : 0;
          if (Date.now() > expiresAt) {
            throw new UnauthorizedException(
              'Temporary password has expired (1-hour limit). Please request a new one.',
            );
          }
          loggedInWithTemp = true;
          user.mustChangePassword = true;
          await this.usersRepo.save(user);
        } else {
          throw new UnauthorizedException('Invalid credentials');
        }
      } else {
        throw new UnauthorizedException('Invalid credentials');
      }
    }

    return this.buildAuthResponse(user, loggedInWithTemp || user.mustChangePassword);
  }

  /**
   * Validates registered email, generates a 1-hour temporary password + reset link.
   */
  async forgotPassword(emailRaw: string) {
    const email = (emailRaw || '').trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      throw new BadRequestException('Please enter a valid email address');
    }

    const user = await this.usersRepo.findOne({ where: { email, status: 'active' } });
    if (!user) {
      throw new BadRequestException('No active player account found for this email');
    }

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomPart = '';
    for (let i = 0; i < 6; i++) {
      randomPart += chars[Math.floor(Math.random() * chars.length)];
    }
    const tempPassword = `ZYP-${randomPart}`;
    const resetToken = randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry

    user.tempPasswordHash = await bcrypt.hash(tempPassword, 10);
    user.tempPasswordExpiresAt = expiresAt;
    user.resetToken = resetToken;
    user.mustChangePassword = true;
    await this.usersRepo.save(user);

    const resetLink = `http://localhost:5173/?preview=kotlin&resetToken=${resetToken}&email=${encodeURIComponent(email)}`;

    const mailRes = await this.mailService.sendEmail(
      email,
      'ZypWord — Temporary Password & Reset Link (Valid 1 Hr)',
      `<div style="font-family:sans-serif;max-width:500px;margin:auto;padding:20px;background:#090B1A;color:#F2F6FF;border-radius:14px;">
        <h2 style="color:#36E5FF;">ZYPWORD</h2>
        <p>You requested a password reset. Use the temporary password below to sign in (valid for <strong>1 hour</strong>), then set your new custom password:</p>
        <div style="font-size:22px;font-weight:bold;letter-spacing:2px;padding:12px;background:#121A36;color:#FFCA57;border-radius:10px;text-align:center;">${tempPassword}</div>
        <p style="margin-top:16px;"><a href="${resetLink}" style="display:inline-block;padding:10px 18px;background:#773BFF;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">Open Reset Link →</a></p>
      </div>`,
    );

    await this.notificationsRepo.save({
      id: randomUUID(),
      userId: user.id,
      title: 'Temporary Password Issued',
      body: 'A 1-hour temporary password was sent to your email. Update your password after login.',
      isRead: false,
    });

    return {
      sent: true,
      emailDelivered: mailRes.delivered,
      email,
      expiresInMinutes: 60,
      expiresAt: expiresAt.toISOString(),
      message: mailRes.delivered
        ? 'Temporary password & reset link sent to your email! Valid for 1 hour.'
        : 'Temporary password generated! Valid for 1 hour.',
      devEmailPreview: {
        tempPassword,
        resetLink,
      },
    };
  }

  /**
   * Updates password after logging in with a temporary password (or from settings).
   */
  async updatePassword(userId: string, newPassword: string) {
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('New password must be at least 6 characters');
    }
    const user = await this.usersRepo.findOne({ where: { id: userId, status: 'active' } });
    if (!user) throw new UnauthorizedException('Account not found');

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.tempPasswordHash = null;
    user.tempPasswordExpiresAt = null;
    user.resetToken = null;
    user.mustChangePassword = false;
    await this.usersRepo.save(user);

    return {
      updated: true,
      mustChangePassword: false,
      message: 'Custom password updated! You can now continue playing.',
    };
  }

  async checkAvailability(usernameRaw?: string, emailRaw?: string) {
    const username = (usernameRaw || '').trim().toLowerCase();
    const email = (emailRaw || '').trim().toLowerCase();
    const [uExists, eExists] = await Promise.all([
      username.length >= 3 ? this.usersRepo.findOne({ where: { username } }) : Promise.resolve(null),
      email.includes('@') ? this.usersRepo.findOne({ where: { email } }) : Promise.resolve(null),
    ]);
    return {
      usernameAvailable: username.length >= 3 ? !uExists : null,
      emailAvailable: email.includes('@') ? !eExists : null,
      usernameMessage: uExists ? `Username "@${username}" is already taken — find a new one.` : null,
      emailMessage: eExists ? `Email "${email}" is already taken — use a new email.` : null,
    };
  }

  async refreshSession(userId: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId, status: 'active' } });
    if (!user) throw new UnauthorizedException('Account not active');
    return this.buildAuthResponse(user, user.mustChangePassword);
  }

  private async buildAuthResponse(user: User, mustChangePassword = false) {
    const profile = await this.profilesRepo.findOne({ where: { userId: user.id } });
    let wallet = await this.walletsRepo.findOne({ where: { userId: user.id } });
    // Auto-activate Pro Player tier with starter Gems & Play Chances on login
    if (wallet && !wallet.isPro) {
      wallet.isPro = true;
      if (wallet.playChances < 5) wallet.playChances = 5;
      if (wallet.gemBalance < 50) wallet.gemBalance = 50;
      await this.walletsRepo.save(wallet);
    }
    const accessToken = this.jwtService.sign({
      sub: user.id,
      username: user.username,
      role: user.role,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        referralCode: user.referralCode,
        displayName: profile?.displayName ?? user.username,
        level: profile?.level ?? 1,
        xp: profile?.xp ?? 0,
        isPro: wallet?.isPro ?? true,
        coinBalance: wallet?.coinBalance ?? 0,
        gemBalance: wallet?.gemBalance ?? 50,
        playChances: wallet?.playChances ?? 5,
        mustChangePassword,
      },
    };
  }
}
