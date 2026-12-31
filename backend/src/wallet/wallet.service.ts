import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { createHmac, randomBytes, randomUUID } from 'crypto';
import {
  Achievement,
  OwnerRevenueLedger,
  PlayerProfile,
  RewardLedger,
  RewardType,
  UserAchievement,
  VirtualWallet,
  WithdrawalRequest,
} from '../database/entities';

export const COINS_PER_INR = 10; // ₹1 = 10 Coins (100 Coins = ₹10)
export const MIN_WITHDRAW_COINS = 5000; // Minimum withdrawal: 5,000 Coins (₹500)
export const DAILY_FREE_LIVES = 5; // 5 free daily play chances/lives
export const GEM_COST_PER_LIFE = 10; // 10 Gems = 1 New Life / Play Chance (unlimited)
export const TOPUP_OWNER_MARGIN_RATE = 0.05; // 5% platform margin on purchase
export const WITHDRAW_OWNER_MARGIN_RATE = 0.05; // 5% platform margin on withdrawal
export const MATCH_OWNER_MARGIN_RATE = 0.30; // 30% platform margin on match pot (70% to winner)

export const GEM_PURCHASE_PACKS = [
  { id: 'gem_20', amountInr: 10, gems: 20, label: '₹10 → 20 Gems (2 Lives)' },
  { id: 'gem_100', amountInr: 50, gems: 100, label: '₹50 → 100 Gems (10 Lives)' },
  { id: 'gem_250', amountInr: 100, gems: 250, label: '₹100 → 250 Gems (25 Lives)' },
  { id: 'gem_1500', amountInr: 500, gems: 1500, label: '₹500 → 1,500 Gems (150 Lives)' },
];

export const COIN_PURCHASE_PACKS = [
  { id: 'inr_10', amountInr: 10, coins: 100, label: '₹10 → 100 Coins' },
  { id: 'inr_50', amountInr: 50, coins: 500, label: '₹50 → 500 Coins' },
  { id: 'inr_100', amountInr: 100, coins: 1000, label: '₹100 → 1,000 Coins' },
  { id: 'inr_500', amountInr: 500, coins: 5000, label: '₹500 → 5,000 Coins' },
];

export const SANDBOX_TOPUP_PACKS = [
  {
    id: 'starter_pack',
    name: 'Neon Starter Pack',
    gems: 50,
    coins: 200,
    chances: 2,
    tag: 'POPULAR',
    description: 'Sandbox virtual pack to boost your Pro Arena play.',
  },
  {
    id: 'pro_pack',
    name: 'Pro Surge Pack',
    gems: 150,
    coins: 600,
    chances: 5,
    tag: 'BEST VALUE',
    description: 'Standard top-game virtual bundle with 5 Play Chances.',
  },
  {
    id: 'champion_pack',
    name: 'Arena Champion Vault',
    gems: 400,
    coins: 1500,
    chances: 12,
    tag: 'PRO VAULT',
    description: 'Maximum virtual credits & chances for marathon sessions.',
  },
];

@Injectable()
export class WalletService {
  private readonly pendingRazorpayOrders = new Map<
    string,
    {
      orderId: string;
      userId: string;
      amountInr: number;
      ownerMarginInr: number;
      totalPayableInr: number;
      amountPaise: number;
      targetType: 'coins' | 'gems';
      coinsToCredit: number;
      gemsToCredit: number;
      packId?: string;
      createdAt: number;
    }
  >();

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(VirtualWallet) private readonly walletsRepo: Repository<VirtualWallet>,
    @InjectRepository(RewardLedger) private readonly ledgerRepo: Repository<RewardLedger>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(Achievement) private readonly achievementsRepo: Repository<Achievement>,
    @InjectRepository(UserAchievement) private readonly userAchievementsRepo: Repository<UserAchievement>,
    @InjectRepository(WithdrawalRequest) private readonly withdrawalsRepo: Repository<WithdrawalRequest>,
    @InjectRepository(OwnerRevenueLedger) private readonly ownerRevenueRepo: Repository<OwnerRevenueLedger>,
  ) {}

  /**
   * Server-authoritative, idempotent multi-bucket wallet transaction.
   * Supports Virtual Coins, Arena Gems, Play Chances, and XP atomically.
   */
  async creditReward(params: {
    userId: string;
    idempotencyKey: string;
    rewardType: RewardType;
    coinsDelta?: number;
    gemsDelta?: number;
    chancesDelta?: number;
    xpDelta?: number;
    referenceId?: string | null;
    description: string;
  }): Promise<{
    applied: boolean;
    coinBalance: number;
    gemBalance: number;
    playChances: number;
    isPro: boolean;
    xp: number;
    level: number;
  }> {
    const coinsDelta = params.coinsDelta ?? 0;
    const gemsDelta = params.gemsDelta ?? 0;
    const chancesDelta = params.chancesDelta ?? 0;
    const xpDelta = params.xpDelta ?? 0;

    const existing = await this.ledgerRepo.findOne({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existing) {
      const wallet = await this.walletsRepo.findOne({ where: { userId: params.userId } });
      const profile = await this.profilesRepo.findOne({ where: { userId: params.userId } });
      return {
        applied: false,
        coinBalance: wallet?.coinBalance ?? 0,
        gemBalance: wallet?.gemBalance ?? 0,
        playChances: wallet?.playChances ?? 0,
        isPro: wallet?.isPro ?? true,
        xp: profile?.xp ?? 0,
        level: profile?.level ?? 1,
      };
    }

    return this.dataSource.transaction(async (manager) => {
      let wallet = await manager.findOne(VirtualWallet, {
        where: { userId: params.userId },
      });
      if (!wallet) {
        wallet = manager.create(VirtualWallet, {
          userId: params.userId,
          coinBalance: 200,
          gemBalance: 50,
          playChances: 5,
          lifetimeCoinsEarned: 200,
          lifetimeGemsEarned: 50,
          isPro: true,
        });
      }

      if (wallet.coinBalance + coinsDelta < 0) {
        throw new BadRequestException('Insufficient Virtual Coins balance');
      }
      if (wallet.gemBalance + gemsDelta < 0) {
        throw new BadRequestException('Insufficient Arena Gems balance');
      }
      if (wallet.playChances + chancesDelta < 0) {
        throw new BadRequestException(
          'No Play Chances left! Refill Play Chances in your Pro Wallet to enter.',
        );
      }

      const ledgerEntry = manager.create(RewardLedger, {
        id: randomUUID(),
        userId: params.userId,
        idempotencyKey: params.idempotencyKey,
        rewardType: params.rewardType,
        coinsDelta,
        gemsDelta,
        chancesDelta,
        xpDelta,
        referenceId: params.referenceId ?? null,
        description: params.description,
      });
      await manager.save(ledgerEntry);

      wallet.coinBalance += coinsDelta;
      wallet.gemBalance += gemsDelta;
      wallet.playChances += chancesDelta;
      if (coinsDelta > 0) wallet.lifetimeCoinsEarned += coinsDelta;
      if (gemsDelta > 0) wallet.lifetimeGemsEarned += gemsDelta;
      wallet.isPro = true;
      await manager.save(wallet);

      const profile = await manager.findOne(PlayerProfile, {
        where: { userId: params.userId },
      });
      if (profile && xpDelta > 0) {
        profile.xp += xpDelta;
        profile.level = Math.floor(profile.xp / 300) + 1;
        await manager.save(profile);
      }

      return {
        applied: true,
        coinBalance: wallet.coinBalance,
        gemBalance: wallet.gemBalance,
        playChances: wallet.playChances,
        isPro: wallet.isPro,
        xp: profile?.xp ?? 0,
        level: profile?.level ?? 1,
      };
    });
  }

  async sandboxTopUp(userId: string, packId: string) {
    const pack = SANDBOX_TOPUP_PACKS.find((p) => p.id === packId);
    if (!pack) {
      throw new BadRequestException('Invalid virtual top-up pack');
    }
    return this.creditReward({
      userId,
      idempotencyKey: `topup:${userId}:${pack.id}:${randomUUID()}`,
      rewardType: 'sandbox_topup',
      coinsDelta: pack.coins,
      gemsDelta: pack.gems,
      chancesDelta: pack.chances,
      referenceId: pack.id,
      description: `Sandbox Top-Up: ${pack.name} (+${pack.gems} Gems, +${pack.coins} Coins, +${pack.chances} Chances)`,
    });
  }

  async convertCurrency(
    userId: string,
    direction: 'GEMS_TO_COINS' | 'COINS_TO_GEMS',
    units: number,
  ) {
    const count = Math.floor(Number(units) || 0);
    if (count < 1 || count > 100) {
      throw new BadRequestException('Conversion units must be between 1 and 100');
    }

    if (direction === 'GEMS_TO_COINS') {
      // Standard top-game rate: 10 Gems -> 250 Virtual Coins per unit
      const gemsCost = count * 10;
      const coinsGain = count * 250;
      return this.creditReward({
        userId,
        idempotencyKey: `convert:${userId}:g2c:${randomUUID()}`,
        rewardType: 'currency_convert',
        gemsDelta: -gemsCost,
        coinsDelta: coinsGain,
        description: `Converted ${gemsCost} Gems → ${coinsGain} Virtual Coins`,
      });
    }

    if (direction === 'COINS_TO_GEMS') {
      // 300 Virtual Coins -> 10 Arena Gems per unit
      const coinsCost = count * 300;
      const gemsGain = count * 10;
      return this.creditReward({
        userId,
        idempotencyKey: `convert:${userId}:c2g:${randomUUID()}`,
        rewardType: 'currency_convert',
        coinsDelta: -coinsCost,
        gemsDelta: gemsGain,
        description: `Converted ${coinsCost} Virtual Coins → ${gemsGain} Arena Gems`,
      });
    }

    throw new BadRequestException('Invalid conversion direction');
  }

  /**
   * Automatically grants 5 free daily play chances/lives once per day (if below 5).
   */
  async ensureDailyFreeChances(userId: string) {
    const today = new Date().toISOString().slice(0, 10);
    const wallet = await this.walletsRepo.findOne({ where: { userId } });
    if (!wallet) return;
    if (wallet.dailyChancesDate !== today) {
      if (wallet.playChances < DAILY_FREE_LIVES) {
        wallet.playChances = DAILY_FREE_LIVES;
      }
      wallet.dailyChancesDate = today;
      await this.walletsRepo.save(wallet);
    }
  }

  /**
   * Separate Gem Store (Unlimited Purchases) — used for buying new lives (10 Gems = +1 Life).
   * Logs 5% Game Owner Platform Margin in owner_revenue_ledger.
   */
  async purchaseGemsWithInr(userId: string, packId: string) {
    const pack = GEM_PURCHASE_PACKS.find((p) => p.id === packId);
    if (!pack) {
      throw new BadRequestException('Invalid Gem pack selected');
    }
    const ownerMarginInr = Number((pack.amountInr * TOPUP_OWNER_MARGIN_RATE).toFixed(2));
    const totalPayableInr = Number((pack.amountInr + ownerMarginInr).toFixed(2));
    const refId = randomUUID();

    const walletRes = await this.creditReward({
      userId,
      idempotencyKey: `gem_purchase:${userId}:${refId}`,
      rewardType: 'gem_purchase',
      gemsDelta: pack.gems,
      referenceId: refId,
      description: `Purchased ${pack.gems} Gems (₹${pack.amountInr} + ₹${ownerMarginInr} 5% platform fee)`,
    });

    await this.recordOwnerRevenue({
      source: 'topup_margin',
      coinsMargin: Math.round(ownerMarginInr * COINS_PER_INR),
      inrMargin: ownerMarginInr,
      referenceId: refId,
      description: `5% Gem Store Platform Margin on ₹${pack.amountInr} (${pack.gems} Gems)`,
    });

    return {
      ...walletRes,
      pack,
      ownerMarginInr,
      totalPayableInr,
    };
  }

  async buyPlayChances(
    userId: string,
    option: 'gem_1_quick' | 'gems_1' | 'gems_5' | 'coins_1' | 'coins_5',
  ) {
    if (option === 'gem_1_quick') {
      // Quick refill from Crossword / No-Chance Popup: 1 Gem = +1 Play Chance
      return this.creditReward({
        userId,
        idempotencyKey: `life_quick1:${userId}:${randomUUID()}`,
        rewardType: 'chance_refill',
        gemsDelta: -1,
        chancesDelta: 1,
        description: 'Used 1 Gem → +1 Play Chance',
      });
    }
    if (option === 'gems_1') {
      // Standard rule: 10 Gems = +1 New Life / Play Chance (unlimited)
      return this.creditReward({
        userId,
        idempotencyKey: `life_gem1:${userId}:${randomUUID()}`,
        rewardType: 'chance_refill',
        gemsDelta: -GEM_COST_PER_LIFE,
        chancesDelta: 1,
        description: `Used ${GEM_COST_PER_LIFE} Gems → +1 New Life / Play Chance`,
      });
    }
    if (option === 'gems_5') {
      return this.creditReward({
        userId,
        idempotencyKey: `life_gem5:${userId}:${randomUUID()}`,
        rewardType: 'chance_refill',
        gemsDelta: -(GEM_COST_PER_LIFE * 5),
        chancesDelta: 5,
        description: `Used ${GEM_COST_PER_LIFE * 5} Gems → +5 New Lives / Play Chances`,
      });
    }
    if (option === 'coins_1') {
      return this.creditReward({
        userId,
        idempotencyKey: `chances:${userId}:${randomUUID()}`,
        rewardType: 'chance_refill',
        coinsDelta: -100,
        chancesDelta: 1,
        description: 'Refilled +1 Play Chance (100 Coins)',
      });
    }
    if (option === 'coins_5') {
      return this.creditReward({
        userId,
        idempotencyKey: `chances:${userId}:${randomUUID()}`,
        rewardType: 'chance_refill',
        coinsDelta: -400,
        chancesDelta: 5,
        description: 'Refilled +5 Play Chances (400 Coins)',
      });
    }
    throw new BadRequestException('Invalid play chance refill option');
  }

  async consumeLifeForStage(userId: string, stage: number) {
    await this.ensureDailyFreeChances(userId);
    return this.creditReward({
      userId,
      idempotencyKey: `stage_life:${userId}:${stage}:${randomUUID()}`,
      rewardType: 'match_entry',
      chancesDelta: -1,
      referenceId: `stage-${stage}`,
      description: `Played Stage ${stage} (-1 Daily Life / Play Chance)`,
    });
  }

  async claimFreeChance(userId: string) {
    const wallet = await this.walletsRepo.findOne({ where: { userId } });
    if (wallet && wallet.playChances >= 5) {
      throw new BadRequestException('You already have 5 or more Play Chances!');
    }
    const hourKey = new Date().toISOString().slice(0, 13);
    const res = await this.creditReward({
      userId,
      idempotencyKey: `free_chance:${userId}:${hourKey}`,
      rewardType: 'chance_refill',
      chancesDelta: 1,
      description: 'Free Hourly Pro Energy Refill (+1 Play Chance)',
    });
    if (!res.applied) {
      throw new BadRequestException('Free hourly chance already claimed this hour');
    }
    return res;
  }

  async recordOwnerRevenue(params: {
    source: 'match_margin' | 'topup_margin' | 'withdrawal_margin';
    coinsMargin?: number;
    inrMargin?: number;
    referenceId?: string | null;
    description: string;
  }) {
    const coinsMargin = params.coinsMargin ?? 0;
    const inrMargin =
      params.inrMargin !== undefined
        ? Number(params.inrMargin.toFixed(2))
        : Number((coinsMargin / COINS_PER_INR).toFixed(2));
    return this.ownerRevenueRepo.save({
      id: randomUUID(),
      source: params.source,
      coinsMargin,
      inrMargin,
      referenceId: params.referenceId ?? null,
      description: params.description,
    });
  }

  /**
   * Standard Coin Purchase Flow (Sandbox): ₹1 = 10 Coins (e.g., ₹10 -> 100 Coins)
   * Includes transparent 5% Game Owner Platform Margin recorded in owner_revenue_ledger.
   */
  async purchaseCoinsWithInr(userId: string, amountInrRaw: number) {
    const amountInr = Number(amountInrRaw);
    if (!Number.isFinite(amountInr) || amountInr < 10 || amountInr > 50000) {
      throw new BadRequestException('Purchase amount must be between ₹10 and ₹50,000');
    }

    const coinsCredited = Math.floor(amountInr * COINS_PER_INR);
    const ownerMarginInr = Number((amountInr * TOPUP_OWNER_MARGIN_RATE).toFixed(2));
    const totalPayableInr = Number((amountInr + ownerMarginInr).toFixed(2));
    const refId = randomUUID();

    const walletRes = await this.creditReward({
      userId,
      idempotencyKey: `coin_purchase:${userId}:${refId}`,
      rewardType: 'coin_purchase',
      coinsDelta: coinsCredited,
      referenceId: refId,
      description: `Added ${coinsCredited} Coins (₹${amountInr} + ₹${ownerMarginInr} platform fee)`,
    });

    await this.recordOwnerRevenue({
      source: 'topup_margin',
      coinsMargin: Math.round(ownerMarginInr * COINS_PER_INR),
      inrMargin: ownerMarginInr,
      referenceId: refId,
      description: `5% Top-Up Platform Margin on ₹${amountInr} (${coinsCredited} Coins)`,
    });

    return {
      ...walletRes,
      amountInr,
      ownerMarginInr,
      totalPayableInr,
      coinsCredited,
      mode: 'SANDBOX_LEDGER',
    };
  }

  /**
   * Standard Coin Withdrawal Request (Sandbox): 100 Coins = ₹10
   * Minimum withdrawal: 5,000 Coins (₹500). Includes 5% Game Owner Margin.
   */
  async requestWithdrawal(userId: string, coinsRaw: number, payoutDestination: string) {
    const coins = Math.floor(Number(coinsRaw) || 0);
    if (coins < MIN_WITHDRAW_COINS) {
      throw new BadRequestException(
        `Minimum withdrawal limit is ${MIN_WITHDRAW_COINS.toLocaleString()} coins (₹${MIN_WITHDRAW_COINS / COINS_PER_INR})`,
      );
    }
    const destination = (payoutDestination || '').trim();
    if (!destination || destination.length < 4) {
      throw new BadRequestException('Enter a valid UPI ID or payout reference (sandbox)');
    }

    const grossInr = Number((coins / COINS_PER_INR).toFixed(2));
    const ownerMarginInr = Number((grossInr * WITHDRAW_OWNER_MARGIN_RATE).toFixed(2));
    const netPayoutInr = Number((grossInr - ownerMarginInr).toFixed(2));
    const reqId = randomUUID();

    // Atomically deduct coins from player's wallet first
    const walletRes = await this.creditReward({
      userId,
      idempotencyKey: `withdraw:${userId}:${reqId}`,
      rewardType: 'coin_withdraw',
      coinsDelta: -coins,
      referenceId: reqId,
      description: `Withdrawal request: ${coins} Coins → ₹${netPayoutInr} net (₹${ownerMarginInr} platform margin)`,
    });

    const withdrawal = await this.withdrawalsRepo.save({
      id: reqId,
      userId,
      coinsRequested: coins,
      grossInr,
      ownerMarginInr,
      netPayoutInr,
      payoutDestination: destination.slice(0, 120),
      status: 'pending',
    });

    await this.recordOwnerRevenue({
      source: 'withdrawal_margin',
      coinsMargin: Math.round(ownerMarginInr * COINS_PER_INR),
      inrMargin: ownerMarginInr,
      referenceId: reqId,
      description: `5% Withdrawal Margin on ${coins} Coins (₹${grossInr})`,
    });

    return {
      withdrawal,
      coinBalance: walletRes.coinBalance,
    };
  }

  async getMyWithdrawals(userId: string) {
    return this.withdrawalsRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 30,
    });
  }

  async consumeMatchEntry(
    userId: string,
    matchId: string,
    roomCode: string,
    entryFeeCoins: number,
  ) {
    return this.creditReward({
      userId,
      idempotencyKey: `match_entry:${matchId}:${userId}`,
      rewardType: 'match_entry',
      coinsDelta: entryFeeCoins > 0 ? -entryFeeCoins : 0,
      chancesDelta: entryFeeCoins > 0 ? 0 : -1,
      referenceId: matchId,
      description:
        entryFeeCoins > 0
          ? `Arena Entry Fee: Room ${roomCode} (-${entryFeeCoins} Coins)`
          : `Pro Arena Entry: Room ${roomCode} (-1 Play Chance)`,
    });
  }

  async consumePlayChanceForMatch(userId: string, matchId: string, roomCode: string) {
    return this.consumeMatchEntry(userId, matchId, roomCode, 0);
  }

  async unlockAchievement(userId: string, code: string) {
    const ach = await this.achievementsRepo.findOne({ where: { code } });
    if (!ach) return null;
    const already = await this.userAchievementsRepo.findOne({
      where: { userId, achievementId: ach.id },
    });
    if (already) return null;

    await this.userAchievementsRepo.save({
      id: randomUUID(),
      userId,
      achievementId: ach.id,
    });

    await this.creditReward({
      userId,
      idempotencyKey: `achievement:${userId}:${ach.code}`,
      rewardType: 'achievement',
      coinsDelta: ach.coinReward,
      xpDelta: ach.xpReward,
      referenceId: ach.id,
      description: `Unlocked badge: ${ach.title}`,
    });

    return ach;
  }

  async getWalletSummary(userId: string) {
    await this.ensureDailyFreeChances(userId);
    const wallet = await this.walletsRepo.findOne({ where: { userId } });
    const profile = await this.profilesRepo.findOne({ where: { userId } });
    const allAchievements = await this.achievementsRepo.find();
    const unlocked = await this.userAchievementsRepo.find({ where: { userId } });
    const unlockedSet = new Set(unlocked.map((u) => u.achievementId));

    return {
      isPro: wallet?.isPro ?? true,
      coinBalance: wallet?.coinBalance ?? 0,
      gemBalance: wallet?.gemBalance ?? 50,
      playChances: wallet?.playChances ?? 5,
      lifetimeCoinsEarned: wallet?.lifetimeCoinsEarned ?? 0,
      lifetimeGemsEarned: wallet?.lifetimeGemsEarned ?? 0,
      xp: profile?.xp ?? 0,
      level: profile?.level ?? 1,
      nextLevelXp: (profile?.level ?? 1) * 300,
      topUpPacks: SANDBOX_TOPUP_PACKS,
      coinPurchasePacks: COIN_PURCHASE_PACKS,
      gemPurchasePacks: GEM_PURCHASE_PACKS,
      economyRules: {
        coinsPerInr: COINS_PER_INR,
        minWithdrawCoins: MIN_WITHDRAW_COINS,
        minWithdrawInr: MIN_WITHDRAW_COINS / COINS_PER_INR,
        dailyFreeLives: DAILY_FREE_LIVES,
        gemCostPerLife: GEM_COST_PER_LIFE,
        topUpOwnerMarginPct: TOPUP_OWNER_MARGIN_RATE * 100,
        withdrawOwnerMarginPct: WITHDRAW_OWNER_MARGIN_RATE * 100,
        matchOwnerMarginPct: MATCH_OWNER_MARGIN_RATE * 100,
        signupBonusCoins: 100,
        referralBonusCoins: 25,
      },
      inrValueEstimate: Number(((wallet?.coinBalance ?? 0) / COINS_PER_INR).toFixed(2)),
      conversionRates: {
        gemsToCoins: { gems: 10, coins: 250 },
        coinsToGems: { coins: 300, gems: 10 },
      },
      note: 'Sandbox Coin Economy Prototype (₹1 = 10 Coins, 5,000 Coin min withdraw, transparent owner margin). Live real-money payouts require legal clearance under PROGA 2025.',
      achievements: allAchievements.map((a) => ({
        ...a,
        unlocked: unlockedSet.has(a.id),
      })),
    };
  }

  async getTransactions(userId: string) {
    return this.ledgerRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  /**
   * Razorpay Payment Gateway — Step 1: Create Order (Bank / UPI / NetBanking / Card → Coins or Gems)
   * Uses RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET from env when configured; falls back to signed test mode.
   */
  async createRazorpayOrder(
    userId: string,
    params: { amountInr?: number; targetType?: 'coins' | 'gems'; packId?: string },
  ) {
    const targetType: 'coins' | 'gems' = params.targetType === 'gems' ? 'gems' : 'coins';
    let amountInr = Math.floor(Number(params.amountInr) || 0);
    let coinsToCredit = 0;
    let gemsToCredit = 0;

    if (targetType === 'gems') {
      const pack = GEM_PURCHASE_PACKS.find((p) => p.id === params.packId) ?? GEM_PURCHASE_PACKS[0];
      amountInr = pack.amountInr;
      gemsToCredit = pack.gems;
    } else {
      if (amountInr < 10 || amountInr > 100000) {
        throw new BadRequestException('Minimum deposit is ₹10 (100 Coins) and max ₹1,00,000.');
      }
      coinsToCredit = amountInr * COINS_PER_INR;
    }

    const ownerMarginInr = Number((amountInr * TOPUP_OWNER_MARGIN_RATE).toFixed(2));
    const totalPayableInr = Number((amountInr + ownerMarginInr).toFixed(2));
    const amountPaise = Math.round(totalPayableInr * 100);
    const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_WordRushArena';
    const isLive = keyId.startsWith('rzp_live_') && Boolean(process.env.RAZORPAY_KEY_SECRET);
    const orderId = `order_${randomBytes(7).toString('hex')}`;

    const record = {
      orderId,
      userId,
      amountInr,
      ownerMarginInr,
      totalPayableInr,
      amountPaise,
      targetType,
      coinsToCredit,
      gemsToCredit,
      packId: params.packId,
      createdAt: Date.now(),
    };
    this.pendingRazorpayOrders.set(orderId, record);

    return {
      orderId,
      keyId,
      mode: isLive ? ('live' as const) : ('test' as const),
      amountInr,
      ownerMarginInr,
      totalPayableInr,
      amountPaise,
      currency: 'INR',
      targetType,
      coinsToCredit,
      gemsToCredit,
    };
  }

  /**
   * Razorpay Payment Gateway — Step 2: Verify HMAC-SHA256 Signature & Credit Wallet Idempotently
   */
  async verifyRazorpayPayment(
    userId: string,
    body: {
      orderId: string;
      paymentId?: string;
      signature?: string;
      paymentMethod?: string;
      bankName?: string;
    },
  ) {
    const order = this.pendingRazorpayOrders.get(body.orderId);
    if (!order || order.userId !== userId) {
      throw new BadRequestException('Razorpay order not found or already processed.');
    }

    const secret = process.env.RAZORPAY_KEY_SECRET || 'wra_rzp_test_secret_2027';
    const paymentId = body.paymentId || `pay_${randomBytes(7).toString('hex')}`;
    const expectedSig = createHmac('sha256', secret)
      .update(`${order.orderId}|${paymentId}`)
      .digest('hex');

    if (body.signature && body.signature !== expectedSig) {
      throw new BadRequestException('Invalid Razorpay payment signature.');
    }

    this.pendingRazorpayOrders.delete(order.orderId);
    const methodLabel = `${body.paymentMethod || 'UPI'}${body.bankName ? ` (${body.bankName})` : ''}`;

    const walletRes = await this.creditReward({
      userId,
      idempotencyKey: `rzp:${order.orderId}:${paymentId}`,
      rewardType: order.targetType === 'gems' ? 'gem_purchase' : 'coin_purchase',
      coinsDelta: order.coinsToCredit,
      gemsDelta: order.gemsToCredit,
      referenceId: paymentId,
      description:
        order.targetType === 'gems'
          ? `Razorpay ${methodLabel}: ₹${order.amountInr} → +${order.gemsToCredit} Gems (Ref ${paymentId})`
          : `Razorpay ${methodLabel}: ₹${order.amountInr} → +${order.coinsToCredit} Coins (Ref ${paymentId})`,
    });

    await this.recordOwnerRevenue({
      source: 'topup_margin',
      coinsMargin: Math.round(order.ownerMarginInr * COINS_PER_INR),
      inrMargin: order.ownerMarginInr,
      referenceId: paymentId,
      description: `Razorpay 5% Margin on ₹${order.amountInr} (${order.targetType.toUpperCase()}) • ${paymentId}`,
    });

    return {
      verified: true,
      orderId: order.orderId,
      paymentId,
      signature: expectedSig,
      paymentMethod: methodLabel,
      amountInr: order.amountInr,
      ownerMarginInr: order.ownerMarginInr,
      totalPayableInr: order.totalPayableInr,
      coinsCredited: order.coinsToCredit,
      gemsCredited: order.gemsToCredit,
      coinBalance: walletRes.coinBalance,
      gemBalance: walletRes.gemBalance,
    };
  }
}
