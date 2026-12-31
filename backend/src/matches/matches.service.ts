import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import {
  Game,
  Match,
  MatchAnswer,
  MatchPlayer,
  PlayerProfile,
  Puzzle,
  User,
} from '../database/entities';
import { MATCH_OWNER_MARGIN_RATE, WalletService } from '../wallet/wallet.service';

export interface ActiveRoundState {
  roundNumber: number;
  puzzle: Puzzle;
  startedAtMs: number;
  durationSec: number;
  answeredUserIds: Set<string>;
}

export interface ActiveRoomRuntime {
  matchId: string;
  roomCode: string;
  hostUserId: string;
  totalRounds: number;
  roundDurationSec: number;
  puzzles: Puzzle[];
  currentRound: ActiveRoundState | null;
  roundTimer: NodeJS.Timeout | null;
  countdownTimer: NodeJS.Timeout | null;
  onEmit: (event: string, payload: unknown) => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

@Injectable()
export class MatchesService {
  private readonly logger = new Logger(MatchesService.name);
  private readonly activeRooms = new Map<string, ActiveRoomRuntime>();
  // 30-second lobby wait timers (auto-start if >= 3 players, else cancel & refund coins)
  private readonly lobbyTimers = new Map<
    string,
    { endsAtMs: number; timer: NodeJS.Timeout; onEmit?: (event: string, payload: unknown) => void }
  >();

  constructor(
    @InjectRepository(Match) private readonly matchesRepo: Repository<Match>,
    @InjectRepository(MatchPlayer) private readonly matchPlayersRepo: Repository<MatchPlayer>,
    @InjectRepository(MatchAnswer) private readonly matchAnswersRepo: Repository<MatchAnswer>,
    @InjectRepository(Puzzle) private readonly puzzlesRepo: Repository<Puzzle>,
    @InjectRepository(Game) private readonly gamesRepo: Repository<Game>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    private readonly walletService: WalletService,
  ) {}

  private async ensureActiveUser(userId: string): Promise<User> {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user || user.status !== 'active') {
      throw new ForbiddenException('Suspended or deleted accounts cannot enter matches');
    }
    return user;
  }

  async listOpenMatches() {
    let matches = await this.matchesRepo.find({
      where: [{ status: 'waiting' }, { status: 'in_progress' }],
      order: { createdAt: 'DESC' },
      take: 20,
    });

    // Ensure at least 5 common live lobbies exist when searching in Lobby
    if (matches.length < 5) {
      const host = await this.usersRepo.findOne({ where: { status: 'active' } });
      const game = await this.gamesRepo.findOne({ where: { isActive: true } });
      if (host && game) {
        const feeTiers = [50, 100, 250, 500, 1000];
        for (const fee of feeTiers) {
          if (matches.length >= 5) break;
          const alreadyTier = matches.some((m) => m.entryFeeCoins === fee && m.status === 'waiting');
          if (alreadyTier) continue;
          const created = await this.matchesRepo.save({
            id: randomUUID(),
            roomCode: generateRoomCode(),
            gameId: game.id,
            hostUserId: host.id,
            status: 'waiting',
            maxPlayers: 10,
            matchMode: 'multiplayer',
            entryFeeCoins: fee,
            prizePoolCoins: 0,
            ownerMarginCoins: 0,
            invitedUserId: null,
            totalRounds: 5,
            currentRound: 0,
            startedAt: null,
            finishedAt: null,
          });
          matches.push(created);
        }
      }
    }

    return Promise.all(
      matches.slice(0, 8).map(async (m) => {
        const players = await this.getScoreboard(m.id);
        const lobbyTimer = this.lobbyTimers.get(m.roomCode);
        const lobbySecondsLeft = lobbyTimer
          ? Math.max(0, Math.ceil((lobbyTimer.endsAtMs - Date.now()) / 1000))
          : null;
        return {
          ...m,
          playerCount: players.filter((p) => p.connectionStatus !== 'left').length,
          lobbySecondsLeft,
          players,
        };
      }),
    );
  }

  /**
   * Starts a 30-second server-authoritative lobby timer for newly created rooms.
   * - If >= 3 active players join within 30s (or room fills), auto-starts the challenge.
   * - If < 3 players when 30s expires, cancels the lobby and refunds every joined player's entry coins!
   */
  scheduleLobbyTimeout(
    roomCode: string,
    onEmit: (event: string, payload: unknown) => void,
    waitSeconds = 30,
  ) {
    const code = roomCode.toUpperCase();
    const existing = this.lobbyTimers.get(code);
    if (existing) clearTimeout(existing.timer);

    const endsAtMs = Date.now() + waitSeconds * 1000;
    const timer = setTimeout(async () => {
      this.lobbyTimers.delete(code);
      const match = await this.matchesRepo.findOne({ where: { roomCode: code } });
      if (!match || match.status !== 'waiting') return;

      const activePlayers = await this.matchPlayersRepo.find({
        where: { matchId: match.id, connectionStatus: 'connected' },
      });
      const minNeeded = match.matchMode === '1v1' ? 2 : 3;

      if (activePlayers.length >= minNeeded) {
        this.logger.log(`Lobby ${code} reached ${activePlayers.length} players at ${waitSeconds}s — auto-starting!`);
        try {
          await this.startMatch(code, match.hostUserId, onEmit, { roundDurationSec: 15 });
        } catch (e: any) {
          this.logger.warn(`Auto-start failed for ${code}: ${e?.message}`);
        }
      } else {
        await this.cancelAndRefundLobby(match, onEmit);
      }
    }, waitSeconds * 1000);

    this.lobbyTimers.set(code, { endsAtMs, timer, onEmit });
    onEmit('lobby:timer', { roomCode: code, secondsLeft: waitSeconds, endsAtMs });
  }

  async cancelAndRefundLobby(
    match: Match,
    onEmit?: (event: string, payload: unknown) => void,
  ) {
    match.status = 'cancelled';
    match.finishedAt = new Date();
    await this.matchesRepo.save(match);

    const players = await this.matchPlayersRepo.find({ where: { matchId: match.id } });
    let refundedCount = 0;
    for (const mp of players) {
      if (mp.connectionStatus === 'left') continue;
      if (match.entryFeeCoins > 0) {
        await this.walletService.creditReward({
          userId: mp.userId,
          idempotencyKey: `match_refund:${match.id}:${mp.userId}`,
          rewardType: 'match_refund',
          coinsDelta: match.entryFeeCoins,
          referenceId: match.id,
          description: `Refunded ${match.entryFeeCoins} Coins — Lobby ${match.roomCode} cancelled (< 3 players joined in 50s)`,
        });
        refundedCount++;
      } else {
        await this.walletService.creditReward({
          userId: mp.userId,
          idempotencyKey: `match_refund:${match.id}:${mp.userId}`,
          rewardType: 'match_refund',
          chancesDelta: 1,
          referenceId: match.id,
          description: `Refunded 1 Play Chance — Lobby ${match.roomCode} cancelled`,
        });
        refundedCount++;
      }
    }

    this.logger.log(`Lobby ${match.roomCode} cancelled (< min players). Refunded ${refundedCount} player(s).`);
    onEmit?.('lobby:cancelled', {
      roomCode: match.roomCode,
      reason: 'Not enough players joined within 50 seconds (minimum 3 required). Entry coins refunded!',
      refundedCoins: match.entryFeeCoins,
    });
  }

  clearLobbyTimer(roomCode: string) {
    const code = roomCode.toUpperCase();
    const entry = this.lobbyTimers.get(code);
    if (entry) {
      clearTimeout(entry.timer);
      this.lobbyTimers.delete(code);
    }
  }

  getLobbySecondsLeft(roomCode: string): number | null {
    const entry = this.lobbyTimers.get(roomCode.toUpperCase());
    if (!entry) return null;
    return Math.max(0, Math.ceil((entry.endsAtMs - Date.now()) / 1000));
  }

  async createMatch(
    hostUserId: string,
    opts?: {
      maxPlayers?: number;
      totalRounds?: number;
      gameSlug?: string;
      entryFeeCoins?: number;
      matchMode?: '1v1' | 'multiplayer';
      difficulty?: 'soft' | 'easy' | 'hard';
      invitedUserId?: string;
    },
  ) {
    await this.ensureActiveUser(hostUserId);

    const matchMode = opts?.matchMode === '1v1' ? '1v1' : 'multiplayer';
    const difficulty =
      opts?.difficulty === 'soft' || opts?.difficulty === 'hard' ? opts.difficulty : 'easy';
    const maxPlayers =
      matchMode === '1v1' ? 2 : Math.min(10, Math.max(3, opts?.maxPlayers ?? 10));
    const totalRounds = Math.min(10, Math.max(3, opts?.totalRounds ?? 5));
    const entryFeeCoins = Math.max(0, Math.floor(Number(opts?.entryFeeCoins ?? 100)));

    let game = opts?.gameSlug
      ? await this.gamesRepo.findOne({ where: { slug: opts.gameSlug } })
      : await this.gamesRepo.findOne({ where: { isActive: true } });
    if (!game) {
      game = await this.gamesRepo.findOne({ where: {} });
    }

    const matchId = randomUUID();
    const roomCode = generateRoomCode();

    // Deduct coin entry fee (or 1 Play Chance if free room) from host's Pro Wallet
    await this.walletService.consumeMatchEntry(hostUserId, matchId, roomCode, entryFeeCoins);

    const match = await this.matchesRepo.save({
      id: matchId,
      roomCode,
      gameId: game?.id ?? '11111111-1111-1111-1111-111111111111',
      hostUserId,
      status: 'waiting',
      maxPlayers,
      matchMode,
      difficulty,
      entryFeeCoins,
      prizePoolCoins: entryFeeCoins,
      ownerMarginCoins: 0,
      invitedUserId: opts?.invitedUserId ?? null,
      totalRounds,
      currentRound: 0,
      startedAt: null,
      finishedAt: null,
    });

    await this.matchPlayersRepo.save({
      id: randomUUID(),
      matchId,
      userId: hostUserId,
      score: 0,
      correctAnswers: 0,
      currentStreak: 0,
      connectionStatus: 'connected',
      placement: null,
      coinsAwarded: 0,
      xpAwarded: 0,
    });

    const scoreboard = await this.getScoreboard(matchId);
    return { match, players: scoreboard };
  }

  async joinMatch(userId: string, idOrCode: string) {
    await this.ensureActiveUser(userId);

    const match = await this.matchesRepo.findOne({
      where: [{ id: idOrCode }, { roomCode: idOrCode.toUpperCase() }],
    });
    if (!match) {
      throw new NotFoundException('Match room not found');
    }

    const existing = await this.matchPlayersRepo.findOne({
      where: { matchId: match.id, userId },
    });

    if (existing) {
      existing.connectionStatus = 'connected';
      await this.matchPlayersRepo.save(existing);
      const players = await this.getScoreboard(match.id);
      return {
        match,
        players,
        reconnected: true,
        activeQuestion: this.getActiveQuestionPayload(match.roomCode),
      };
    }

    if (match.status !== 'waiting') {
      throw new BadRequestException('Match has already started or finished');
    }

    const currentCount = await this.matchPlayersRepo.count({ where: { matchId: match.id } });
    if (currentCount >= match.maxPlayers) {
      throw new BadRequestException('Room is full');
    }

    // Deduct coin entry fee (or 1 Play Chance if free room) and grow match prize pool
    await this.walletService.consumeMatchEntry(
      userId,
      match.id,
      match.roomCode,
      match.entryFeeCoins || 0,
    );

    if (match.entryFeeCoins > 0) {
      match.prizePoolCoins = (match.prizePoolCoins || 0) + match.entryFeeCoins;
      await this.matchesRepo.save(match);
    }

    await this.matchPlayersRepo.save({
      id: randomUUID(),
      matchId: match.id,
      userId,
      score: 0,
      correctAnswers: 0,
      currentStreak: 0,
      connectionStatus: 'connected',
      placement: null,
      coinsAwarded: 0,
      xpAwarded: 0,
    });

    const players = await this.getScoreboard(match.id);
    return { match, players, reconnected: false, activeQuestion: null };
  }

  async getMatchDetails(idOrCode: string) {
    const match = await this.matchesRepo.findOne({
      where: [{ id: idOrCode }, { roomCode: idOrCode.toUpperCase() }],
    });
    if (!match) throw new NotFoundException('Match not found');
    const players = await this.getScoreboard(match.id);
    return {
      match,
      players,
      activeQuestion: this.getActiveQuestionPayload(match.roomCode),
    };
  }

  async getScoreboard(matchId: string) {
    const rows = await this.matchPlayersRepo.find({
      where: { matchId },
      order: { score: 'DESC', correctAnswers: 'DESC', joinedAt: 'ASC' },
    });
    return Promise.all(
      rows.map(async (r, index) => {
        const user = await this.usersRepo.findOne({ where: { id: r.userId } });
        const profile = await this.profilesRepo.findOne({ where: { userId: r.userId } });
        return {
          rank: index + 1,
          userId: r.userId,
          username: user?.username ?? 'player',
          displayName: profile?.displayName ?? user?.username ?? 'Player',
          level: profile?.level ?? 1,
          score: r.score,
          correctAnswers: r.correctAnswers,
          currentStreak: r.currentStreak,
          connectionStatus: r.connectionStatus,
          placement: r.placement,
          coinsAwarded: r.coinsAwarded,
          xpAwarded: r.xpAwarded,
        };
      }),
    );
  }

  getActiveQuestionPayload(roomCode: string) {
    const runtime = this.activeRooms.get(roomCode.toUpperCase());
    if (!runtime || !runtime.currentRound) return null;
    const elapsedSec = Math.floor((Date.now() - runtime.currentRound.startedAtMs) / 1000);
    const remainingSec = Math.max(0, runtime.currentRound.durationSec - elapsedSec);
    return {
      roomCode: runtime.roomCode,
      round: runtime.currentRound.roundNumber,
      totalRounds: runtime.totalRounds,
      puzzleId: runtime.currentRound.puzzle.id,
      scrambledLetters: runtime.currentRound.puzzle.scrambled,
      letterCount: runtime.currentRound.puzzle.word.length,
      hint: runtime.currentRound.puzzle.hint,
      category: runtime.currentRound.puzzle.category,
      difficulty: runtime.currentRound.puzzle.difficulty,
      durationSec: runtime.currentRound.durationSec,
      remainingSec,
      serverTimestamp: Date.now(),
    };
  }

  async startMatch(
    roomCode: string,
    requesterUserId: string,
    onEmit: (event: string, payload: unknown) => void,
    options?: { allowSolo?: boolean; roundDurationSec?: number },
  ) {
    const code = roomCode.toUpperCase();
    const match = await this.matchesRepo.findOne({ where: { roomCode: code } });
    if (!match) throw new NotFoundException('Match room not found');
    if (match.hostUserId !== requesterUserId) {
      throw new ForbiddenException('Only the room host can start the match');
    }
    if (match.status !== 'waiting') {
      throw new BadRequestException('Match has already started');
    }

    const activePlayerCount = await this.matchPlayersRepo.count({
      where: { matchId: match.id, connectionStatus: 'connected' },
    });
    const minRequired = match.matchMode === '1v1' ? 2 : 3;
    if (!options?.allowSolo && activePlayerCount < minRequired) {
      throw new BadRequestException(
        `Minimum ${minRequired} active players are required to start this room (currently ${activePlayerCount})`,
      );
    }

    // Clear any pending 30s lobby auto-start timer now that match is launching
    const pendingLobby = this.lobbyTimers.get(code);
    if (pendingLobby) {
      clearTimeout(pendingLobby.timer);
      this.lobbyTimers.delete(code);
    }

    const targetDiff = match.difficulty === 'soft' ? 'easy' : match.difficulty;
    let allPuzzles = await this.puzzlesRepo.find({ where: { difficulty: targetDiff as any } });
    if (allPuzzles.length < match.totalRounds) {
      allPuzzles = await this.puzzlesRepo.find();
    }
    if (allPuzzles.length === 0) {
      throw new BadRequestException('No puzzles available in database');
    }
    const selected = [...allPuzzles]
      .sort(() => Math.random() - 0.5)
      .slice(0, Math.min(match.totalRounds, allPuzzles.length));

    match.status = 'countdown';
    match.totalRounds = selected.length;
    await this.matchesRepo.save(match);

    const runtime: ActiveRoomRuntime = {
      matchId: match.id,
      roomCode: code,
      hostUserId: match.hostUserId,
      totalRounds: selected.length,
      roundDurationSec: options?.roundDurationSec ?? 15,
      puzzles: selected,
      currentRound: null,
      roundTimer: null,
      countdownTimer: null,
      onEmit,
    };
    this.activeRooms.set(code, runtime);

    let secondsLeft = 3;
    onEmit('game:countdown', { roomCode: code, secondsLeft });

    runtime.countdownTimer = setInterval(async () => {
      secondsLeft -= 1;
      if (secondsLeft > 0) {
        onEmit('game:countdown', { roomCode: code, secondsLeft });
      } else {
        if (runtime.countdownTimer) clearInterval(runtime.countdownTimer);
        runtime.countdownTimer = null;
        await this.beginMatchRounds(runtime);
      }
    }, 1000);

    return { started: true, roomCode: code, totalRounds: selected.length };
  }

  private async beginMatchRounds(runtime: ActiveRoomRuntime) {
    await this.matchesRepo.update(runtime.matchId, {
      status: 'in_progress',
      startedAt: new Date(),
    });
    await this.startRound(runtime, 1);
  }

  private async startRound(runtime: ActiveRoomRuntime, roundNumber: number) {
    if (roundNumber > runtime.totalRounds) {
      await this.finishMatch(runtime);
      return;
    }

    const puzzle = runtime.puzzles[roundNumber - 1];
    runtime.currentRound = {
      roundNumber,
      puzzle,
      startedAtMs: Date.now(),
      durationSec: runtime.roundDurationSec,
      answeredUserIds: new Set<string>(),
    };

    await this.matchesRepo.update(runtime.matchId, { currentRound: roundNumber });

    runtime.onEmit('game:question', this.getActiveQuestionPayload(runtime.roomCode));

    if (runtime.roundTimer) clearTimeout(runtime.roundTimer);
    runtime.roundTimer = setTimeout(async () => {
      await this.advanceAfterRound(runtime);
    }, runtime.roundDurationSec * 1000);
  }

  async submitAnswer(params: {
    userId: string;
    matchIdOrCode: string;
    puzzleId?: string;
    answer: string;
  }) {
    const match = await this.matchesRepo.findOne({
      where: [
        { id: params.matchIdOrCode },
        { roomCode: params.matchIdOrCode.toUpperCase() },
      ],
    });
    if (!match) throw new NotFoundException('Match not found');

    const runtime = this.activeRooms.get(match.roomCode);
    if (!runtime || !runtime.currentRound || match.status !== 'in_progress') {
      throw new BadRequestException('No active round accepting answers');
    }

    const round = runtime.currentRound;
    if (params.puzzleId && params.puzzleId !== round.puzzle.id) {
      throw new BadRequestException('Answer does not match the current round puzzle');
    }

    const mp = await this.matchPlayersRepo.findOne({
      where: { matchId: match.id, userId: params.userId },
    });
    if (!mp) {
      throw new ForbiddenException('You are not a participant in this match');
    }
    if (mp.connectionStatus === 'left') {
      throw new ForbiddenException('You left this match and forfeited your entry');
    }

    if (round.answeredUserIds.has(params.userId)) {
      throw new BadRequestException('You already submitted an answer for this round');
    }

    const responseTimeMs = Math.max(0, Date.now() - round.startedAtMs);
    const maxTimeMs = round.durationSec * 1000;
    if (responseTimeMs > maxTimeMs + 500) {
      throw new BadRequestException('Round timer has expired');
    }

    const normalized = (params.answer || '').trim().toUpperCase();
    const isCorrect = normalized === round.puzzle.word.toUpperCase();

    let pointsAwarded = 0;
    if (isCorrect) {
      const speedRatio = Math.max(0, (maxTimeMs - responseTimeMs) / maxTimeMs);
      const speedBonus = Math.round(speedRatio * 100);
      mp.currentStreak += 1;
      mp.correctAnswers += 1;
      const streakBonus = (mp.currentStreak - 1) * 25;
      pointsAwarded = round.puzzle.points + speedBonus + streakBonus;
      mp.score += pointsAwarded;
    } else {
      mp.currentStreak = 0;
    }

    round.answeredUserIds.add(params.userId);
    await this.matchPlayersRepo.save(mp);

    await this.matchAnswersRepo.save({
      id: randomUUID(),
      matchId: match.id,
      userId: params.userId,
      puzzleId: round.puzzle.id,
      roundNumber: round.roundNumber,
      submittedAnswer: normalized.slice(0, 80),
      isCorrect,
      responseTimeMs,
      pointsAwarded,
    });

    const leaderboard = await this.getScoreboard(match.id);
    const user = await this.usersRepo.findOne({ where: { id: params.userId } });

    runtime.onEmit('game:score', {
      roomCode: match.roomCode,
      round: round.roundNumber,
      leaderboard,
      lastEvent: {
        userId: params.userId,
        username: user?.username ?? 'player',
        isCorrect,
        pointsAwarded,
        responseTimeMs,
      },
    });

    // Advance early if all connected players have answered
    const connectedCount = await this.matchPlayersRepo.count({
      where: { matchId: match.id, connectionStatus: 'connected' },
    });
    if (connectedCount > 0 && round.answeredUserIds.size >= connectedCount) {
      if (runtime.roundTimer) clearTimeout(runtime.roundTimer);
      runtime.roundTimer = setTimeout(async () => {
        await this.advanceAfterRound(runtime);
      }, 1200);
    }

    return {
      isCorrect,
      pointsAwarded,
      responseTimeMs,
      totalScore: mp.score,
      streak: mp.currentStreak,
    };
  }

  private async advanceAfterRound(runtime: ActiveRoomRuntime) {
    if (!runtime.currentRound) return;
    const finishedRound = runtime.currentRound;
    runtime.onEmit('game:round_end', {
      roomCode: runtime.roomCode,
      round: finishedRound.roundNumber,
      correctWord: finishedRound.puzzle.word,
    });

    const nextRound = finishedRound.roundNumber + 1;
    runtime.currentRound = null;

    if (nextRound > runtime.totalRounds) {
      await this.finishMatch(runtime);
    } else {
      runtime.roundTimer = setTimeout(async () => {
        await this.startRound(runtime, nextRound);
      }, 1500);
    }
  }

  private async finishMatch(runtime: ActiveRoomRuntime) {
    if (runtime.roundTimer) clearTimeout(runtime.roundTimer);
    if (runtime.countdownTimer) clearInterval(runtime.countdownTimer);

    const matchEntity = await this.matchesRepo.findOne({ where: { id: runtime.matchId } });
    const totalPot = matchEntity?.prizePoolCoins ?? 0;
    const ownerMarginCoins =
      totalPot > 0 ? Math.round(totalPot * MATCH_OWNER_MARGIN_RATE) : 0;
    const winnerPotCoins = Math.max(0, totalPot - ownerMarginCoins);

    await this.matchesRepo.update(runtime.matchId, {
      status: 'finished',
      finishedAt: new Date(),
      ownerMarginCoins,
    });

    if (ownerMarginCoins > 0) {
      await this.walletService.recordOwnerRevenue({
        source: 'match_margin',
        coinsMargin: ownerMarginCoins,
        referenceId: runtime.matchId,
        description: `10% Match Pot Margin on room ${runtime.roomCode} (Pot: ${totalPot} Coins)`,
      });
    }

    const allPlayers = await this.matchPlayersRepo.find({
      where: { matchId: runtime.matchId },
      order: { score: 'DESC', correctAnswers: 'DESC', joinedAt: 'ASC' },
    });
    // Players who stayed win the full pot paid by all players (including forfeited leavers)
    const stayedPlayers = allPlayers.filter((p) => p.connectionStatus !== 'left');
    const leftPlayers = allPlayers.filter((p) => p.connectionStatus === 'left');
    const players = [...stayedPlayers, ...leftPlayers];

    const rewardsSummary = [];
    for (let i = 0; i < players.length; i++) {
      const mp = players[i];
      const placement = i + 1;
      const forfeited = mp.connectionStatus === 'left';
      const isCoinFeeMatch = totalPot > 0;
      const coinsAwarded = forfeited
        ? 0
        : isCoinFeeMatch
        ? placement === 1
          ? winnerPotCoins
          : 0
        : (placement === 1 ? 250 : placement === 2 ? 150 : placement === 3 ? 100 : 50) +
          Math.floor(mp.score / 50);
      const gemsAwarded = forfeited ? 0 : placement === 1 ? 15 : placement === 2 ? 8 : placement === 3 ? 4 : 2;
      const bonusChance = !forfeited && placement === 1 ? 1 : 0;
      const xpAwarded = forfeited ? 0 : 60 + mp.correctAnswers * 25 + (placement === 1 ? 50 : 0);

      mp.placement = placement;
      mp.coinsAwarded = coinsAwarded;
      mp.xpAwarded = xpAwarded;
      await this.matchPlayersRepo.save(mp);

      const profile = await this.profilesRepo.findOne({ where: { userId: mp.userId } });
      if (profile) {
        profile.totalMatches += 1;
        if (placement === 1 && players.length >= 2) {
          profile.totalWins += 1;
        }
        if (mp.currentStreak > profile.bestStreak) {
          profile.bestStreak = mp.currentStreak;
        }
        await this.profilesRepo.save(profile);
      }

      const walletResult = await this.walletService.creditReward({
        userId: mp.userId,
        idempotencyKey: `match_reward:${runtime.matchId}:${mp.userId}`,
        rewardType: 'match_reward',
        coinsDelta: coinsAwarded,
        gemsDelta: gemsAwarded,
        chancesDelta: bonusChance,
        xpDelta: xpAwarded,
        referenceId: runtime.matchId,
        description: isCoinFeeMatch
          ? placement === 1
            ? `Won ${matchEntity?.matchMode === '1v1' ? '1v1 Duel' : 'Arena'} (70% Pot: ${winnerPotCoins} Coins)`
            : `Completed ${matchEntity?.matchMode === '1v1' ? '1v1 Duel' : 'Arena'} (#${placement})`
          : `Pro Arena #${placement} finish in room ${runtime.roomCode}`,
      });

      await this.walletService.unlockAchievement(mp.userId, 'FIRST_MATCH');
      if (placement === 1 && players.length >= 2) {
        await this.walletService.unlockAchievement(mp.userId, 'FIRST_WIN');
      }

      rewardsSummary.push({
        userId: mp.userId,
        placement,
        coinsAwarded,
        gemsAwarded,
        bonusChance,
        xpAwarded,
        ownerMarginCoins: placement === 1 ? ownerMarginCoins : 0,
        newCoinBalance: walletResult.coinBalance,
        newGemBalance: walletResult.gemBalance,
        newPlayChances: walletResult.playChances,
        newLevel: walletResult.level,
      });
    }

    const rankings = await this.getScoreboard(runtime.matchId);
    runtime.onEmit('game:finished', {
      roomCode: runtime.roomCode,
      matchId: runtime.matchId,
      rankings,
      rewards: rewardsSummary,
    });

    this.activeRooms.delete(runtime.roomCode);
    this.logger.log(`Match ${runtime.roomCode} finished (${players.length} players)`);
  }

  /**
   * Player voluntarily leaves a room/match:
   * - Marked as 'left' (forfeited — paid entry coins remain in the prize pool, non-refundable).
   * - Remaining players continue playing for the full pot.
   * - If only 1 active player remains during an in-progress match, that last player wins immediately!
   */
  async leaveMatch(userId: string, roomCodeOrId: string) {
    const match = await this.matchesRepo.findOne({
      where: [{ roomCode: roomCodeOrId.toUpperCase() }, { id: roomCodeOrId }],
    });
    if (!match) throw new NotFoundException('Match room not found');

    const mp = await this.matchPlayersRepo.findOne({
      where: { matchId: match.id, userId },
    });
    if (!mp) throw new NotFoundException('Player not in this room');

    mp.connectionStatus = 'left';
    await this.matchPlayersRepo.save(mp);

    const remainingActive = await this.matchPlayersRepo.find({
      where: { matchId: match.id, connectionStatus: 'connected' },
    });

    // Transfer host if host left during waiting lobby
    if (match.status === 'waiting' && match.hostUserId === userId && remainingActive.length > 0) {
      match.hostUserId = remainingActive[0].userId;
      await this.matchesRepo.save(match);
    }

    const runtime = this.activeRooms.get(match.roomCode);
    const players = await this.getScoreboard(match.id);

    // If match is in progress and only 1 active player remains, they win the full pot immediately!
    if (runtime && match.status === 'in_progress' && remainingActive.length === 1) {
      await this.finishMatch(runtime);
      return {
        left: true,
        forfeitedCoins: match.entryFeeCoins,
        remainingPlayers: 1,
        autoFinished: true,
        match,
        players: await this.getScoreboard(match.id),
      };
    }

    return {
      left: true,
      forfeitedCoins: match.entryFeeCoins,
      remainingPlayers: remainingActive.length,
      autoFinished: false,
      match,
      players,
    };
  }

  async markPlayerDisconnected(userId: string, roomCode: string) {
    const match = await this.matchesRepo.findOne({ where: { roomCode: roomCode.toUpperCase() } });
    if (!match) return null;
    const mp = await this.matchPlayersRepo.findOne({
      where: { matchId: match.id, userId },
    });
    if (!mp) return null;
    mp.connectionStatus = 'disconnected';
    await this.matchPlayersRepo.save(mp);
    return { matchId: match.id, roomCode: match.roomCode };
  }
}
