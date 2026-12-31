import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
  ManyToOne,
  Index,
} from 'typeorm';

export type UserRole = 'player' | 'moderator' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'deleted';

@Entity('users')
export class User {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { length: 40, unique: true })
  username: string;

  @Column('varchar', { length: 160, unique: true })
  email: string;

  @Column('varchar', { name: 'password_hash', length: 255 })
  passwordHash: string;

  @Column('varchar', { name: 'temp_password_hash', length: 255, nullable: true })
  tempPasswordHash: string | null;

  @Column('datetime', { name: 'temp_password_expires_at', nullable: true })
  tempPasswordExpiresAt: Date | null;

  @Column('varchar', { name: 'reset_token', length: 64, nullable: true })
  resetToken: string | null;

  @Column('boolean', { name: 'must_change_password', default: false })
  mustChangePassword: boolean;

  @Column('varchar', { length: 20, default: 'player' })
  role: UserRole;

  @Index()
  @Column('varchar', { length: 20, default: 'active' })
  status: UserStatus;

  @Column('varchar', { name: 'referral_code', length: 16, unique: true })
  referralCode: string;

  @Column('varchar', { name: 'referred_by_user_id', length: 36, nullable: true })
  referredByUserId: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column('datetime', { name: 'deleted_at', nullable: true })
  deletedAt: Date | null;
}

@Entity('player_profiles')
export class PlayerProfile {
  @PrimaryColumn('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column('varchar', { name: 'display_name', length: 60 })
  displayName: string;

  @Column('varchar', { name: 'avatar_url', length: 255, nullable: true })
  avatarUrl: string | null;

  @Column('int', { default: 1 })
  level: number;

  @Column('int', { name: 'current_stage', default: 1 })
  currentStage: number;

  @Column('int', { default: 0 })
  trophies: number;

  @Column('int', { default: 0 })
  xp: number;

  @Column('varchar', { name: 'state_name', length: 64, default: 'Maharashtra' })
  stateName: string;

  @Column('int', { name: 'total_matches', default: 0 })
  totalMatches: number;

  @Column('int', { name: 'total_wins', default: 0 })
  totalWins: number;

  @Column('int', { name: 'best_streak', default: 0 })
  bestStreak: number;

  @Column('boolean', { name: 'sound_enabled', default: true })
  soundEnabled: boolean;

  @Column('boolean', { name: 'music_enabled', default: true })
  musicEnabled: boolean;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

@Entity('virtual_wallets')
export class VirtualWallet {
  @PrimaryColumn('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column('int', { name: 'coin_balance', default: 0 })
  coinBalance: number;

  @Column('int', { name: 'gem_balance', default: 50 })
  gemBalance: number;

  @Column('int', { name: 'play_chances', default: 5 })
  playChances: number;

  @Column('varchar', { name: 'daily_chances_date', length: 16, nullable: true })
  dailyChancesDate: string | null;

  @Column('int', { name: 'lifetime_coins_earned', default: 0 })
  lifetimeCoinsEarned: number;

  @Column('int', { name: 'lifetime_gems_earned', default: 0 })
  lifetimeGemsEarned: number;

  @Column('boolean', { name: 'is_pro', default: true })
  isPro: boolean;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

export type RewardType =
  | 'match_reward'
  | 'match_entry'
  | 'match_refund'
  | 'daily_puzzle'
  | 'referral_bonus'
  | 'achievement'
  | 'cosmetic_unlock'
  | 'sandbox_topup'
  | 'coin_purchase'
  | 'gem_purchase'
  | 'coin_withdraw'
  | 'withdraw_refund'
  | 'currency_convert'
  | 'chance_refill'
  | 'admin_adjustment';

@Entity('reward_ledger')
export class RewardLedger {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Index()
  @Column('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @Column('varchar', { name: 'idempotency_key', length: 120, unique: true })
  idempotencyKey: string;

  @Column('varchar', { name: 'reward_type', length: 32 })
  rewardType: RewardType;

  @Column('int', { name: 'coins_delta', default: 0 })
  coinsDelta: number;

  @Column('int', { name: 'gems_delta', default: 0 })
  gemsDelta: number;

  @Column('int', { name: 'chances_delta', default: 0 })
  chancesDelta: number;

  @Column('int', { name: 'xp_delta', default: 0 })
  xpDelta: number;

  @Column('varchar', { name: 'reference_id', length: 64, nullable: true })
  referenceId: string | null;

  @Column('varchar', { length: 255 })
  description: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('games')
export class Game {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { length: 50, unique: true })
  slug: string;

  @Column('varchar', { length: 80 })
  name: string;

  @Column('varchar', { length: 255 })
  description: string;

  @Column('int', { name: 'min_players', default: 2 })
  minPlayers: number;

  @Column('int', { name: 'max_players', default: 10 })
  maxPlayers: number;

  @Column('varchar', { name: 'match_mode', length: 20, default: 'multiplayer' })
  matchMode: '1v1' | 'multiplayer';

  @Column('varchar', { length: 16, default: 'easy' })
  difficulty: 'soft' | 'easy' | 'hard';

  @Column('int', { name: 'entry_fee_coins', default: 0 })
  entryFeeCoins: number;

  @Column('int', { name: 'prize_pool_coins', default: 0 })
  prizePoolCoins: number;

  @Column('int', { name: 'owner_margin_coins', default: 0 })
  ownerMarginCoins: number;

  @Column('varchar', { name: 'invited_user_id', length: 36, nullable: true })
  invitedUserId: string | null;

  @Column('boolean', { name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('puzzles')
export class Puzzle {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { name: 'game_id', length: 36 })
  gameId: string;

  @Column('varchar', { length: 40 })
  word: string;

  @Column('varchar', { length: 40 })
  scrambled: string;

  @Column('varchar', { length: 200 })
  hint: string;

  @Column('varchar', { length: 60 })
  category: string;

  @Column('varchar', { length: 16, default: 'medium' })
  difficulty: 'easy' | 'medium' | 'hard';

  @Column('int', { default: 100 })
  points: number;

  @Column('boolean', { name: 'is_daily', default: false })
  isDaily: boolean;

  @Column('varchar', { name: 'daily_date', length: 16, nullable: true })
  dailyDate: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

export type MatchStatus =
  | 'waiting'
  | 'countdown'
  | 'in_progress'
  | 'finished'
  | 'cancelled';

@Entity('matches')
export class Match {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { name: 'room_code', length: 12, unique: true })
  roomCode: string;

  @Column('varchar', { name: 'game_id', length: 36 })
  gameId: string;

  @Column('varchar', { name: 'host_user_id', length: 36 })
  hostUserId: string;

  @Index()
  @Column('varchar', { length: 20, default: 'waiting' })
  status: MatchStatus;

  @Column('int', { name: 'max_players', default: 10 })
  maxPlayers: number;

  @Column('varchar', { name: 'match_mode', length: 20, default: 'multiplayer' })
  matchMode: '1v1' | 'multiplayer';

  @Column('varchar', { length: 16, default: 'easy' })
  difficulty: 'soft' | 'easy' | 'hard';

  @Column('int', { name: 'entry_fee_coins', default: 0 })
  entryFeeCoins: number;

  @Column('int', { name: 'prize_pool_coins', default: 0 })
  prizePoolCoins: number;

  @Column('int', { name: 'owner_margin_coins', default: 0 })
  ownerMarginCoins: number;

  @Column('varchar', { name: 'invited_user_id', length: 36, nullable: true })
  invitedUserId: string | null;

  @Column('int', { name: 'total_rounds', default: 5 })
  totalRounds: number;

  @Column('int', { name: 'current_round', default: 0 })
  currentRound: number;

  @Column('datetime', { name: 'started_at', nullable: true })
  startedAt: Date | null;

  @Column('datetime', { name: 'finished_at', nullable: true })
  finishedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('match_players')
export class MatchPlayer {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Index()
  @Column('varchar', { name: 'match_id', length: 36 })
  matchId: string;

  @ManyToOne(() => Match, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match: Match;

  @Column('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column('int', { default: 0 })
  score: number;

  @Column('int', { name: 'correct_answers', default: 0 })
  correctAnswers: number;

  @Column('int', { name: 'current_streak', default: 0 })
  currentStreak: number;

  @Column('varchar', { name: 'connection_status', length: 20, default: 'connected' })
  connectionStatus: 'connected' | 'disconnected' | 'left';

  @Column('int', { nullable: true })
  placement: number | null;

  @Column('int', { name: 'coins_awarded', default: 0 })
  coinsAwarded: number;

  @Column('int', { name: 'xp_awarded', default: 0 })
  xpAwarded: number;

  @CreateDateColumn({ name: 'joined_at' })
  joinedAt: Date;
}

@Entity('match_answers')
export class MatchAnswer {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Index()
  @Column('varchar', { name: 'match_id', length: 36 })
  matchId: string;

  @Column('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @Column('varchar', { name: 'puzzle_id', length: 36 })
  puzzleId: string;

  @Column('int', { name: 'round_number' })
  roundNumber: number;

  @Column('varchar', { name: 'submitted_answer', length: 80 })
  submittedAnswer: string;

  @Column('boolean', { name: 'is_correct', default: false })
  isCorrect: boolean;

  @Column('int', { name: 'response_time_ms', default: 0 })
  responseTimeMs: number;

  @Column('int', { name: 'points_awarded', default: 0 })
  pointsAwarded: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('referrals')
export class Referral {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { name: 'referrer_user_id', length: 36 })
  referrerUserId: string;

  @Column('varchar', { name: 'referred_user_id', length: 36, unique: true })
  referredUserId: string;

  @Column('varchar', { length: 20, default: 'qualified' })
  status: 'pending' | 'qualified' | 'claimed';

  @Column('int', { name: 'reward_coins', default: 25 })
  rewardCoins: number;

  @Column('int', { name: 'reward_xp', default: 100 })
  rewardXp: number;

  @Column('datetime', { name: 'claimed_at', nullable: true })
  claimedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('friendships')
export class Friendship {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { name: 'requester_id', length: 36 })
  requesterId: string;

  @Column('varchar', { name: 'addressee_id', length: 36 })
  addresseeId: string;

  @Column('varchar', { length: 20, default: 'pending' })
  status: 'pending' | 'accepted' | 'blocked';

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('teams')
export class Team {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { length: 60, unique: true })
  name: string;

  @Column('varchar', { length: 8, unique: true })
  tag: string;

  @Column('varchar', { name: 'owner_user_id', length: 36 })
  ownerUserId: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('team_members')
export class TeamMember {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { name: 'team_id', length: 36 })
  teamId: string;

  @Column('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @Column('varchar', { length: 16, default: 'member' })
  role: 'owner' | 'member';

  @CreateDateColumn({ name: 'joined_at' })
  joinedAt: Date;
}

@Entity('achievements')
export class Achievement {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { length: 50, unique: true })
  code: string;

  @Column('varchar', { length: 80 })
  title: string;

  @Column('varchar', { length: 255 })
  description: string;

  @Column('varchar', { name: 'badge_icon', length: 60 })
  badgeIcon: string;

  @Column('int', { name: 'coin_reward', default: 50 })
  coinReward: number;

  @Column('int', { name: 'xp_reward', default: 100 })
  xpReward: number;
}

@Entity('user_achievements')
export class UserAchievement {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @Column('varchar', { name: 'achievement_id', length: 36 })
  achievementId: string;

  @CreateDateColumn({ name: 'unlocked_at' })
  unlockedAt: Date;
}

@Entity('notifications')
export class Notification {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Index()
  @Column('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @Column('varchar', { length: 120 })
  title: string;

  @Column('varchar', { length: 255 })
  body: string;

  @Column('boolean', { name: 'is_read', default: false })
  isRead: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('user_reports')
export class UserReport {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { name: 'reporter_user_id', length: 36 })
  reporterUserId: string;

  @Column('varchar', { name: 'reported_user_id', length: 36 })
  reportedUserId: string;

  @Column('varchar', { length: 255 })
  reason: string;

  @Column('varchar', { length: 20, default: 'open' })
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('withdrawal_requests')
export class WithdrawalRequest {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Index()
  @Column('varchar', { name: 'user_id', length: 36 })
  userId: string;

  @Column('int', { name: 'coins_requested' })
  coinsRequested: number;

  @Column('float', { name: 'gross_inr' })
  grossInr: number;

  @Column('float', { name: 'owner_margin_inr' })
  ownerMarginInr: number;

  @Column('float', { name: 'net_payout_inr' })
  netPayoutInr: number;

  @Column('varchar', { name: 'payout_destination', length: 120 })
  payoutDestination: string;

  @Column('varchar', { length: 20, default: 'pending' })
  status: 'pending' | 'approved' | 'rejected';

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('owner_revenue_ledger')
export class OwnerRevenueLedger {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { length: 32 })
  source: 'match_margin' | 'topup_margin' | 'withdrawal_margin';

  @Column('int', { name: 'coins_margin', default: 0 })
  coinsMargin: number;

  @Column('float', { name: 'inr_margin', default: 0 })
  inrMargin: number;

  @Column('varchar', { name: 'reference_id', length: 64, nullable: true })
  referenceId: string | null;

  @Column('varchar', { length: 255 })
  description: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

@Entity('picture_clues')
export class PictureClueEntity {
  @PrimaryColumn('varchar', { length: 40 })
  word: string;

  @Column('varchar', { length: 40 })
  category: string;

  @Column('varchar', { length: 32 })
  icon: string;

  @Column('varchar', { name: 'clue_text', length: 255 })
  clueText: string;

  @Column('varchar', { name: 'color_accent', length: 16 })
  colorAccent: string;

  @Column('boolean', { default: true })
  approved: boolean;
}

@Entity('crossword_puzzles')
export class CrosswordPuzzleEntity {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Index()
  @Column('int', { name: 'level_number', unique: true })
  levelNumber: number;

  @Column('int', { name: 'rows_count' })
  rowsCount: number;

  @Column('int', { name: 'cols_count' })
  colsCount: number;

  @Column('int', { name: 'word_count' })
  wordCount: number;

  @Column('int', { name: 'intersection_count' })
  intersectionCount: number;

  @Column('varchar', { name: 'difficulty_label', length: 64 })
  difficultyLabel: string;

  @Column('int', { name: 'time_limit_sec', default: 120 })
  timeLimitSec: number;

  @Column('text', { name: 'board_json' })
  boardJson: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

export const ALL_ENTITIES = [
  User,
  PlayerProfile,
  VirtualWallet,
  RewardLedger,
  Game,
  Puzzle,
  Match,
  MatchPlayer,
  MatchAnswer,
  Referral,
  Friendship,
  Team,
  TeamMember,
  Achievement,
  UserAchievement,
  Notification,
  UserReport,
  WithdrawalRequest,
  OwnerRevenueLedger,
  PictureClueEntity,
  CrosswordPuzzleEntity,
];
