import { BadRequestException, Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import { PlayerProfile, Puzzle } from '../database/entities';
import { scrambleWord } from '../database/seed.service';
import { PICTURE_VOCABULARY } from '../crossword/vocabulary';
import { WalletService } from '../wallet/wallet.service';

export const MAX_STAGE = 10000;

export function getStageTierInfo(stage: number) {
  const clamped = Math.min(MAX_STAGE, Math.max(1, stage));
  const tierIndex = Math.floor((clamped - 1) / 100) + 1; // 1..100
  const tierNames = [
    'Easy Starter',
    'Neon Challenger',
    'Cyber Striker',
    'Hard Voltage',
    'Expert Pulse',
    'Master Vector',
    'Legend Prism',
    'Grandmaster',
    'Mythic Quantum',
    'Immortal Apex',
  ];
  const tierName = tierNames[Math.min(tierNames.length - 1, tierIndex - 1)];
  const difficulty: 'easy' | 'medium' | 'hard' =
    tierIndex === 1 ? 'easy' : tierIndex === 2 ? 'medium' : 'hard';
  const timerSec = Math.max(10, 26 - tierIndex * 2);
  const coinReward = 15 + Math.min(85, (tierIndex - 1) * 10);
  const xpReward = 25 + Math.min(125, (tierIndex - 1) * 15);
  const nextTrophyStage = Math.min(MAX_STAGE, Math.ceil(clamped / 100) * 100);
  const nextTrophyNumber = Math.floor(nextTrophyStage / 100);

  return {
    stage: clamped,
    tierIndex,
    tierName,
    difficulty,
    timerSec,
    coinReward,
    xpReward,
    nextTrophyStage,
    nextTrophyNumber,
  };
}

function computeLiveStepPlayers(stage: number, realPlayersAtStage: number): number {
  // In production, always return 100% real live player counts (zero static/synthetic numbers)
  if (process.env.NODE_ENV === 'production') {
    return realPlayersAtStage;
  }
  // In local dev mode, supplement with static preview activity for UI testing
  const wave = Math.floor((Date.now() / 30000 + stage * 7) % 19);
  const base = stage <= 10 ? 24 : stage <= 100 ? 14 : stage <= 500 ? 7 : 3;
  return realPlayersAtStage + base + wave;
}

@Controller('stages')
@UseGuards(JwtAuthGuard)
export class StagesController {
  // Per-user active random word & server start timestamp for exact speed-bonus calculation
  private readonly activeStageWords = new Map<
    string,
    { stage: number; word: string; scrambled: string; hint: string; category: string; startedAtMs: number }
  >();
  // Per-user anti-repeat tracker (up to 4,000 words) so stages never repeat words
  private readonly userUsedStageWords = new Map<string, Set<string>>();

  constructor(
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(Puzzle) private readonly puzzlesRepo: Repository<Puzzle>,
    private readonly walletService: WalletService,
  ) {}

  private async pickRandomWordForStage(userId: string, stage: number) {
    const cached = this.activeStageWords.get(userId);
    if (cached && cached.stage === stage) return cached;

    const tier = getStageTierInfo(stage);
    // Word length scales with tier (Easy: 3-4, Moderate: 4-5, Challenging: 5-6, Hard+: 6-10)
    const minLen = tier.tierIndex === 1 ? 3 : tier.tierIndex === 2 ? 4 : tier.tierIndex === 3 ? 5 : 6;
    const maxLen = tier.tierIndex === 1 ? 4 : tier.tierIndex === 2 ? 5 : tier.tierIndex === 3 ? 6 : 12;

    const dbPuzzles = await this.puzzlesRepo.find();
    const combined = [
      ...dbPuzzles.map((p) => ({ word: p.word.toUpperCase(), hint: p.hint, category: p.category })),
      ...PICTURE_VOCABULARY.map((v) => ({ word: v.word.toUpperCase(), hint: v.clueText, category: v.category })),
    ];

    let pool = combined.filter((w) => w.word.length >= minLen && w.word.length <= maxLen);
    if (pool.length === 0) pool = combined;

    // Exclude words this player has already seen so words never repeat
    let usedSet = this.userUsedStageWords.get(userId);
    if (!usedSet) {
      usedSet = new Set<string>();
      this.userUsedStageWords.set(userId, usedSet);
    }
    const freshPool = pool.filter((w) => !usedSet!.has(w.word));
    if (freshPool.length > 0) {
      pool = freshPool;
    } else if (usedSet.size > 4000) {
      usedSet.clear();
    }

    const picked = pool[Math.floor(Math.random() * pool.length)];
    usedSet.add(picked.word);
    // Build starter hint pattern (e.g. MEAT -> _ E _ _, big 6+ letter words -> 2 hint letters)
    const hintCount = picked.word.length >= 6 ? 2 : 1;
    const hintSlots = Array(picked.word.length).fill('_');
    const midIdx = Math.min(picked.word.length - 1, Math.max(1, Math.floor(picked.word.length / 3)));
    hintSlots[midIdx] = picked.word[midIdx];
    if (hintCount >= 2 && picked.word.length >= 5) {
      const secondIdx = Math.min(picked.word.length - 2, Math.floor((picked.word.length * 2) / 3));
      hintSlots[secondIdx] = picked.word[secondIdx];
    }
    const hintPattern = hintSlots.join(' ');

    const entry = {
      stage,
      word: picked.word,
      scrambled: scrambleWord(picked.word),
      hint: `${picked.hint} (${hintPattern})`,
      hintPattern,
      category: picked.category,
      startedAtMs: Date.now(),
    };
    this.activeStageWords.set(userId, entry);
    return entry;
  }

  // Live active player heartbeats per stage (used for real-time production counts)
  private readonly liveStagePresence = new Map<string, { stage: number; lastSeenMs: number }>();

  private recordLivePresence(userId: string, stage: number) {
    const now = Date.now();
    this.liveStagePresence.set(userId, { stage, lastSeenMs: now });
    // Prune stale sessions older than 5 minutes
    for (const [uid, entry] of this.liveStagePresence.entries()) {
      if (now - entry.lastSeenMs > 5 * 60 * 1000) {
        this.liveStagePresence.delete(uid);
      }
    }
  }

  @Get('map')
  async getStageMap(
    @CurrentUser() user: AuthUserPayload,
    @Query('offset') offsetQ?: string,
    @Query('limit') limitQ?: string,
  ) {
    const profile = await this.profilesRepo.findOne({ where: { userId: user.userId } });
    const currentStage = profile?.currentStage ?? 1;
    const trophies = profile?.trophies ?? 0;
    const tier = getStageTierInfo(currentStage);
    this.recordLivePresence(user.userId, currentStage);

    // 1,000-level chapter window:
    // - Playing levels 1..900 -> shows consecutive levels 1..1000
    // - Once playing above 900 (>900) -> unlocks & loads next 1000 levels up to 2000 (and so on up to 10,000)
    const chapterIndex = currentStage > 900 ? Math.floor((currentStage - 901) / 1000) + 2 : 1;
    const maxLoadedStage = Math.min(MAX_STAGE, chapterIndex * 1000);
    const nextUnlockTrigger = maxLoadedStage - 100; // e.g. >900 unlocks 1001..2000

    // Count real live players currently active on each stage
    const stageCounts = new Map<number, number>();
    if (process.env.NODE_ENV === 'production') {
      for (const entry of this.liveStagePresence.values()) {
        stageCounts.set(entry.stage, (stageCounts.get(entry.stage) || 0) + 1);
      }
    } else {
      const allProfiles = await this.profilesRepo.find();
      for (const p of allProfiles) {
        const s = p.currentStage ?? 1;
        stageCounts.set(s, (stageCounts.get(s) || 0) + 1);
      }
    }

    const startStep = Math.max(1, Math.min(maxLoadedStage, Number(offsetQ) || 1));
    const pageLimit = Math.min(100, Math.max(20, Number(limitQ) || 50));
    const endStep = Math.min(maxLoadedStage, startStep + pageLimit - 1);

    const chain = [];
    for (let step = startStep; step <= endStep; step++) {
      const stepTier = getStageTierInfo(step);
      chain.push({
        step,
        tierIndex: stepTier.tierIndex,
        tierName: stepTier.tierName,
        difficulty: stepTier.difficulty,
        isTrophyMilestone: step % 100 === 0,
        trophyNumber: step % 100 === 0 ? step / 100 : null,
        status:
          step < currentStage ? 'completed' : step === currentStage ? 'current' : 'locked',
        livePlayers: computeLiveStepPlayers(step, stageCounts.get(step) || 0),
      });
    }

    return {
      dataMode: process.env.NODE_ENV === 'production' ? 'live' : 'dev_static_fallback',
      currentStage,
      maxStage: MAX_STAGE,
      maxLoadedStage,
      nextUnlockTrigger,
      hasMoreInChapter: endStep < maxLoadedStage,
      nextOffset: endStep < maxLoadedStage ? endStep + 1 : null,
      trophies,
      maxTrophies: MAX_STAGE / 100,
      currentTier: tier,
      livePlayersOnCurrentStep: computeLiveStepPlayers(
        currentStage,
        stageCounts.get(currentStage) || 0,
      ),
      nextTrophyMilestone: {
        stage: tier.nextTrophyStage,
        trophyNumber: tier.nextTrophyNumber,
        stepsRemaining: tier.nextTrophyStage - currentStage + 1,
        bonusCoins: 250,
        bonusGems: 10,
      },
      chain,
    };
  }

  @Get('current')
  async getCurrentStagePuzzle(@CurrentUser() user: AuthUserPayload) {
    const profile = await this.profilesRepo.findOne({ where: { userId: user.userId } });
    const currentStage = profile?.currentStage ?? 1;
    const tier = getStageTierInfo(currentStage);
    const puzzle = await this.pickRandomWordForStage(user.userId, currentStage);

    return {
      stage: currentStage,
      maxStage: MAX_STAGE,
      tierName: tier.tierName,
      tierIndex: tier.tierIndex,
      difficulty: tier.difficulty,
      timerSec: tier.timerSec,
      coinReward: tier.coinReward,
      xpReward: tier.xpReward,
      isTrophyMilestone: currentStage % 100 === 0,
      puzzleId: `stage-${currentStage}-${puzzle.word.length}`,
      scrambled: puzzle.scrambled,
      letterCount: puzzle.word.length,
      hint: puzzle.hint,
      category: puzzle.category,
    };
  }

  @Post('solve')
  async solveCurrentStage(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { answer: string },
  ) {
    const profile = await this.profilesRepo.findOne({ where: { userId: user.userId } });
    if (!profile) throw new BadRequestException('Player profile not found');

    const stage = profile.currentStage ?? 1;
    const tier = getStageTierInfo(stage);
    const puzzle = await this.pickRandomWordForStage(user.userId, stage);

    const submitted = (body.answer || '').trim().toUpperCase();
    if (!submitted) throw new BadRequestException('Answer is required');

    // Enforce Daily 5 Free Lives / Play Chances limit (players can buy +1 Life for 10 Gems unlimited)
    await this.walletService.consumeLifeForStage(user.userId, stage);

    if (submitted !== puzzle.word.toUpperCase()) {
      return {
        correct: false,
        stage,
        message: 'Wrong answer (-1 Life). Try again or use 10 Gems for a new life!',
      };
    }

    const completionMs = Math.max(200, Date.now() - (puzzle.startedAtMs || Date.now()));
    const completionSec = Number((completionMs / 1000).toFixed(1));
    const speedRatio = Math.max(0, (tier.timerSec - completionSec) / tier.timerSec);
    const speedBonusCoins = Math.round(speedRatio * 50); // Early-finish speed bonus up to +50 coins!

    const baseGems = 1; // Every 1 step earns +1 Gem
    const gloryMilestone = stage % 10 === 0; // Every 10th step earns +2 Glory Bonus Gems
    const gloryBonusGems = gloryMilestone ? 2 : 0;
    const earnedTrophy = stage % 100 === 0; // Every 100th step earns Trophy #N + 10 Bonus Gems
    const trophyBonusGems = earnedTrophy ? 10 : 0;
    const newTrophies = earnedTrophy ? Math.floor(stage / 100) : profile.trophies ?? 0;
    const nextStage = Math.min(MAX_STAGE, stage + 1);

    profile.currentStage = nextStage;
    profile.trophies = Math.max(profile.trophies ?? 0, newTrophies);
    await this.profilesRepo.save(profile);
    this.activeStageWords.delete(user.userId);

    const totalCoins = tier.coinReward + speedBonusCoins + (earnedTrophy ? 250 : 0);
    const totalGems = baseGems + gloryBonusGems + trophyBonusGems;
    const totalXp = tier.xpReward + (earnedTrophy ? 200 : gloryMilestone ? 50 : 0);

    const walletRes = await this.walletService.creditReward({
      userId: user.userId,
      idempotencyKey: `stage_clear:${user.userId}:${stage}`,
      rewardType: 'daily_puzzle',
      coinsDelta: totalCoins,
      gemsDelta: totalGems,
      xpDelta: totalXp,
      referenceId: `stage-${stage}`,
      description: earnedTrophy
        ? `Cleared Stage ${stage} in ${completionSec}s • Trophy #${newTrophies} (+${totalCoins} Coins, +${totalGems} Gems)`
        : gloryMilestone
        ? `Cleared Stage ${stage} in ${completionSec}s • Glory (+${totalCoins} Coins, +${totalGems} Gems)`
        : `Cleared Stage ${stage} in ${completionSec}s (+${tier.coinReward} + ${speedBonusCoins} speed bonus Coins, +1 Gem)`,
    });

    return {
      correct: true,
      winnerName: profile.displayName || user.username,
      clearedStage: stage,
      nextStage,
      word: puzzle.word,
      completionMs,
      completionSec,
      timerSec: tier.timerSec,
      baseCoins: tier.coinReward,
      speedBonusCoins,
      baseGems,
      gloryMilestone,
      gloryBonusGems,
      earnedTrophy,
      trophyNumber: earnedTrophy ? newTrophies : null,
      totalTrophies: profile.trophies,
      coinsAwarded: totalCoins,
      gemsAwarded: totalGems,
      xpAwarded: totalXp,
      coinBalance: walletRes.coinBalance,
      gemBalance: walletRes.gemBalance,
      level: walletRes.level,
    };
  }
}
