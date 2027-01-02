import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Server, Socket } from 'socket.io';
import { randomUUID } from 'crypto';
import { Game, Match, MatchPlayer, PlayerProfile, User } from '../database/entities';
import { MATCH_OWNER_MARGIN_RATE, WalletService } from '../wallet/wallet.service';
import { CrosswordService } from './crossword.service';
import {
  generateAutomaticCrossword,
  GeneratedCrossword,
  toClientCrosswordBoard,
} from './crossword-generator';

interface CrosswordRoomPlayer {
  userId: string;
  username: string;
  displayName: string;
  socketId?: string;
  ready: boolean;
  progressPct: number;
  correctWordsCount: number;
  left: boolean;
}

export interface ActiveCrosswordRoom {
  roomCode: string;
  name: string;
  difficulty: 'soft' | 'easy' | 'hard';
  hostUserId: string | null;
  levelNumber: number;
  entryFeeCoins: number;
  prizePoolCoins: number;
  maxPlayers: number;
  status: 'waiting' | 'countdown' | 'in_progress' | 'finished';
  puzzleId: string;
  board: GeneratedCrossword;
  players: Map<string, CrosswordRoomPlayer>;
  startedAtMs: number | null;
  finishedAtMs?: number | null;
  countdownSec?: number | null;
  lastFinishedPayload?: any;
  matchTimer: NodeJS.Timeout | null;
  lobbyEndsAtMs: number | null;
  lobbyTimer: NodeJS.Timeout | null;
  isPublicCommon: boolean;
}

function genRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'CW';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

@WebSocketGateway({ cors: { origin: '*', credentials: true } })
export class CrosswordGateway implements OnModuleInit {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(CrosswordGateway.name);
  private readonly rooms = new Map<string, ActiveCrosswordRoom>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly crosswordService: CrosswordService,
    private readonly walletService: WalletService,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
    @InjectRepository(Match) private readonly matchesRepo: Repository<Match>,
    @InjectRepository(MatchPlayer) private readonly matchPlayersRepo: Repository<MatchPlayer>,
    @InjectRepository(Game) private readonly gamesRepo: Repository<Game>,
  ) {}

  onModuleInit() {
    this.ensureFiveCommonLobbies();
    // Periodic 60s garbage collector: prunes finished rooms > 5 min old so unlimited matches never leak RAM
    setInterval(() => this.pruneFinishedRooms(), 60_000).unref();
  }

  private pruneFinishedRooms() {
    const cutoff = Date.now() - 5 * 60_000;
    let pruned = 0;
    for (const [code, room] of this.rooms.entries()) {
      if (room.status === 'finished' && (room.finishedAtMs || 0) < cutoff) {
        this.clearLobbyTimer(room);
        if (room.matchTimer) clearTimeout(room.matchTimer);
        this.crosswordService.removeLiveBoard(room.puzzleId);
        this.rooms.delete(code);
        pruned++;
      }
    }
    if (pruned > 0) {
      this.logger.log(`Pruned ${pruned} completed rooms (active rooms in memory: ${this.rooms.size})`);
    }
    this.replenishLiveLobbies();
  }

  /**
   * Ensures at least 5 common live lobbies are always available when players click "Search Lobby".
   */
  ensureFiveCommonLobbies() {
    const presets = [
      { code: 'CW50A1', name: 'Neon Challenge Table', fee: 50, level: 120, diff: 'soft' as const },
      { code: 'CW100B', name: 'Pro Surge Challenge', fee: 100, level: 240, diff: 'easy' as const },
      { code: 'CW250C', name: 'Cyber Blitz Challenge', fee: 250, level: 360, diff: 'easy' as const },
      { code: 'CW500D', name: 'Champion Vault Hard', fee: 500, level: 520, diff: 'hard' as const },
      { code: 'CW1000', name: 'Grandmaster Hard Arena', fee: 1000, level: 720, diff: 'hard' as const },
    ];

    for (const p of presets) {
      const existing = this.rooms.get(p.code);
      if (!existing || existing.status === 'finished') {
        const board = generateAutomaticCrossword(p.level, Math.floor(Math.random() * 10000));
        const puzzleId = randomUUID();
        this.crosswordService.registerLiveBoard(puzzleId, board);
        this.rooms.set(p.code, {
          roomCode: p.code,
          name: p.name,
          difficulty: p.diff,
          hostUserId: null,
          levelNumber: p.level,
          entryFeeCoins: p.fee,
          prizePoolCoins: 0,
          maxPlayers: 6,
          status: 'waiting',
          puzzleId,
          board,
          players: new Map(),
          startedAtMs: null,
          matchTimer: null,
          lobbyEndsAtMs: null,
          lobbyTimer: null,
          isPublicCommon: true,
        });
      }
    }
  }

  /**
   * Returns live multiplayer stats & active player IDs for the Admin Command Dashboard & Live Map.
   */
  getLiveStats() {
    const connectedSockets = this.server?.sockets?.sockets?.size ?? 0;
    const livePlayerIds = new Set<string>();
    const activeRooms: Array<{
      roomCode: string;
      name: string;
      status: string;
      difficulty: string;
      entryFeeCoins: number;
      prizePoolCoins: number;
      playerCount: number;
      maxPlayers: number;
    }> = [];

    for (const r of this.rooms.values()) {
      const activePlayers = Array.from(r.players.values()).filter((p) => !p.left);
      for (const p of activePlayers) livePlayerIds.add(p.userId);
      if (r.status === 'waiting' || r.status === 'in_progress' || r.status === 'countdown') {
        activeRooms.push({
          roomCode: r.roomCode,
          name: r.name,
          status: r.status,
          difficulty: r.difficulty,
          entryFeeCoins: r.entryFeeCoins,
          prizePoolCoins: r.prizePoolCoins,
          playerCount: activePlayers.length,
          maxPlayers: r.maxPlayers,
        });
      }
    }

    return {
      connectedSockets,
      livePlayerIds: Array.from(livePlayerIds),
      livePlayersCount: Math.max(connectedSockets, livePlayerIds.size),
      activeLobbiesCount: activeRooms.filter((r) => r.status === 'waiting').length,
      liveMatchesCount: activeRooms.filter((r) => r.status === 'in_progress').length,
      activeRooms,
    };
  }

  private autoRoomCounter = 1;

  /**
   * Auto-creates 2 brand-new live lobbies whenever all open waiting lobbies are consumed
   * (or fewer than 2 open waiting lobbies remain), so live rooms are ALWAYS ready.
   */
  replenishLiveLobbies() {
    const openWaiting = Array.from(this.rooms.values()).filter((r) => {
      if (r.status !== 'waiting') return false;
      const active = Array.from(r.players.values()).filter((p) => !p.left).length;
      return active < r.maxPlayers;
    });

    if (openWaiting.length < 2) {
      const templates = [
        { name: 'Live Neon Challenge', fee: 50, level: 140, diff: 'soft' as const, maxP: 4 },
        { name: 'Live Pro Challenge', fee: 100, level: 280, diff: 'easy' as const, maxP: 6 },
        { name: 'Live Cyber Challenge', fee: 250, level: 420, diff: 'hard' as const, maxP: 6 },
        { name: 'Live Master Hard', fee: 500, level: 650, diff: 'hard' as const, maxP: 6 },
      ];
      // Always auto-create 2 fresh live lobbies when consumed
      for (let i = 0; i < 2; i++) {
        const tpl = templates[(this.autoRoomCounter++) % templates.length];
        const code = genRoomCode();
        const puzzleId = randomUUID();
        const board = generateAutomaticCrossword(tpl.level, Math.floor(Math.random() * 10000));
        this.crosswordService.registerLiveBoard(puzzleId, board);
        this.rooms.set(code, {
          roomCode: code,
          name: `${tpl.name} #${this.autoRoomCounter}`,
          difficulty: tpl.diff,
          hostUserId: null,
          levelNumber: tpl.level,
          entryFeeCoins: tpl.fee,
          prizePoolCoins: 0,
          maxPlayers: tpl.maxP,
          status: 'waiting',
          puzzleId,
          board,
          players: new Map(),
          startedAtMs: null,
          matchTimer: null,
          lobbyEndsAtMs: null,
          lobbyTimer: null,
          isPublicCommon: true,
        });
      }
      this.logger.log(`Auto-created 2 fresh live lobbies (open waiting was ${openWaiting.length})`);
    }
  }

  private broadcastLiveLobbies() {
    this.replenishLiveLobbies();
    if (this.server) {
      this.server.emit('cw:lobbies_updated', this.getLiveLobbies());
    }
  }

  /**
   * Returns live open lobbies (player-created + common tables) for "Search Lobby".
   */
  getLiveLobbies(query?: string) {
    this.ensureFiveCommonLobbies();
    this.replenishLiveLobbies();
    const q = (query || '').trim().toLowerCase();
    const all = Array.from(this.rooms.values())
      .filter((r) => r.status === 'waiting')
      .filter((r) => {
        if (!q) return true;
        return (
          r.roomCode.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          String(r.entryFeeCoins).includes(q)
        );
      })
      // Show player-created / active rooms first, then common tables
      .sort((a, b) => b.players.size - a.players.size || a.entryFeeCoins - b.entryFeeCoins);

    return all.slice(0, 7).map((r) => ({
      roomCode: r.roomCode,
      name: r.name,
      levelNumber: r.levelNumber,
      entryFeeCoins: r.entryFeeCoins,
      prizePoolCoins: r.prizePoolCoins,
      estimatedWinnerPayout: Math.round(
        Math.max(r.prizePoolCoins, r.entryFeeCoins * 3) * (1 - MATCH_OWNER_MARGIN_RATE),
      ),
      playerCount: Array.from(r.players.values()).filter((p) => !p.left).length,
      maxPlayers: r.maxPlayers,
      status: r.status,
      players: Array.from(r.players.values()),
    }));
  }

  private async authenticateSocket(client: Socket) {
    const token =
      client.handshake.auth?.token ||
      client.handshake.headers?.authorization?.replace('Bearer ', '');
    if (!token) return null;
    try {
      const payload = this.jwtService.verify<{ sub: string; username: string }>(token);
      const user = await this.usersRepo.findOne({ where: { id: payload.sub, status: 'active' } });
      if (!user) return null;
      const profile = await this.profilesRepo.findOne({ where: { userId: user.id } });
      return {
        userId: user.id,
        username: user.username,
        displayName: profile?.displayName ?? user.username,
      };
    } catch {
      return null;
    }
  }

  private serializeRoom(room: ActiveCrosswordRoom) {
    const lobbySecondsLeft =
      room.status === 'waiting' && room.lobbyEndsAtMs
        ? Math.max(0, Math.ceil((room.lobbyEndsAtMs - Date.now()) / 1000))
        : null;
    return {
      roomCode: room.roomCode,
      name: room.name,
      difficulty: room.difficulty,
      hostUserId: room.hostUserId,
      levelNumber: room.levelNumber,
      entryFeeCoins: room.entryFeeCoins,
      prizePoolCoins: room.prizePoolCoins,
      winnerSharePct: Math.round((1 - MATCH_OWNER_MARGIN_RATE) * 100), // 70%
      maxPlayers: room.maxPlayers,
      status: room.status,
      lobbySecondsLeft,
      countdownSec: room.status === 'countdown' ? (room.countdownSec ?? 3) : null,
      players: Array.from(room.players.values()),
    };
  }

  private clearLobbyTimer(room: ActiveCrosswordRoom) {
    if (room.lobbyTimer) {
      clearTimeout(room.lobbyTimer);
      room.lobbyTimer = null;
    }
    room.lobbyEndsAtMs = null;
  }

  private scheduleLobbyWait(room: ActiveCrosswordRoom, waitSeconds = 50) {
    this.clearLobbyTimer(room);
    room.lobbyEndsAtMs = Date.now() + waitSeconds * 1000;
    this.server.to(room.roomCode).emit('cw:timer', {
      roomCode: room.roomCode,
      secondsLeft: waitSeconds,
    });
    room.lobbyTimer = setTimeout(async () => {
      room.lobbyTimer = null;
      room.lobbyEndsAtMs = null;
      if (room.status !== 'waiting') return;
      const activePlayers = Array.from(room.players.values()).filter((p) => !p.left);
      if (activePlayers.length >= 3) {
        this.logger.log(`Crossword lobby ${room.roomCode} reached ${activePlayers.length} players at 50s — auto-starting!`);
        this.launchCountdownAndBoard(room);
      } else {
        // Cancel & refund entry coins to all non-left players
        room.status = 'finished';
        for (const p of activePlayers) {
          if (room.entryFeeCoins > 0) {
            await this.walletService.creditReward({
              userId: p.userId,
              idempotencyKey: `cw_refund:${room.puzzleId}:${p.userId}`,
              rewardType: 'match_refund',
              coinsDelta: room.entryFeeCoins,
              referenceId: room.puzzleId,
              description: `Refunded ${room.entryFeeCoins} Coins — Lobby ${room.roomCode} cancelled (< 3 players in 50s)`,
            });
          } else {
            await this.walletService.creditReward({
              userId: p.userId,
              idempotencyKey: `cw_refund:${room.puzzleId}:${p.userId}`,
              rewardType: 'match_refund',
              chancesDelta: 1,
              referenceId: room.puzzleId,
              description: `Refunded 1 Play Chance — Lobby ${room.roomCode} cancelled`,
            });
          }
        }
        this.server.to(room.roomCode).emit('cw:cancelled', {
          roomCode: room.roomCode,
          reason: 'Minimum 3 players did not join in 50s. Coins refunded!',
          refundedCoins: room.entryFeeCoins,
        });
        this.ensureFiveCommonLobbies();
      }
    }, waitSeconds * 1000);
  }

  private emitToRoomAndSeats(room: ActiveCrosswordRoom, event: string, payload: any) {
    if (!this.server) return;
    const emittedSockets = new Set<string>();
    const roomSockets = this.server.sockets.adapter.rooms.get(room.roomCode);
    if (roomSockets) {
      roomSockets.forEach((sid) => emittedSockets.add(sid));
    }
    this.server.to(room.roomCode).emit(event, payload);
    // Guarantee delivery to every seated player's latest socketId even if they missed a room join
    for (const p of room.players.values()) {
      if (p.socketId && !p.left && !emittedSockets.has(p.socketId)) {
        this.server.to(p.socketId).emit(event, payload);
      }
    }
  }

  private launchCountdownAndBoard(room: ActiveCrosswordRoom) {
    if (room.status !== 'waiting') return;
    this.clearLobbyTimer(room);
    const code = room.roomCode;
    room.status = 'countdown';
    let sec = 3;
    room.countdownSec = sec;
    this.broadcastLiveLobbies();
    this.emitToRoomAndSeats(room, 'cw:countdown', { roomCode: code, secondsLeft: sec, room: this.serializeRoom(room) });
    this.emitToRoomAndSeats(room, 'cw:room_state', this.serializeRoom(room));

    const cd = setInterval(() => {
      sec -= 1;
      if (sec > 0) {
        room.countdownSec = sec;
        this.emitToRoomAndSeats(room, 'cw:countdown', { roomCode: code, secondsLeft: sec, room: this.serializeRoom(room) });
      } else {
        clearInterval(cd);
        room.countdownSec = null;
        room.status = 'in_progress';
        room.startedAtMs = Date.now();
        const clientBoard = {
          ...toClientCrosswordBoard(room.puzzleId, room.board),
          timeLimitSec: 1800,
          playUntilSolved: true,
        };
        const startPayload = {
          roomCode: code,
          serverStartedAt: room.startedAtMs,
          playUntilSolved: true,
          board: clientBoard,
          room: this.serializeRoom(room),
        };
        this.emitToRoomAndSeats(room, 'cw:start_board', startPayload);
        this.emitToRoomAndSeats(room, 'cw:room_state', startPayload.room);

        // Players keep playing until someone solves the harder challenge and wins the coin prize
        // (30-minute safety cap only to prevent stale memory rooms if all players disconnect)
        room.matchTimer = setTimeout(() => {
          if (room.status === 'in_progress') {
            room.status = 'finished';
            this.server.to(code).emit('cw:finished', {
              roomCode: code,
              draw: true,
              reason: 'Match expired after 30 minutes without a solution.',
              completedSolution: Object.fromEntries(
                room.board.cells.map((c) => [`${c.row},${c.col}`, c.letter]),
              ),
              completedWords: room.board.words.map((w) => ({
                id: w.id,
                word: w.word,
                pictureIcon: w.pictureIcon,
                direction: w.direction,
              })),
              players: Array.from(room.players.values()),
            });
            this.ensureFiveCommonLobbies();
          }
        }, 1800 * 1000);
      }
    }, 1000);
  }

  private async declareWinner(
    room: ActiveCrosswordRoom,
    winner: { userId: string; username: string; displayName: string },
    reason?: string,
  ) {
    if (room.status === 'finished') return;
    room.status = 'finished';
    room.finishedAtMs = Date.now();
    this.clearLobbyTimer(room);
    if (room.matchTimer) clearTimeout(room.matchTimer);

    const completionMs = Math.max(100, Date.now() - (room.startedAtMs || Date.now()));
    const totalPot = room.prizePoolCoins;
    const winnerCoins =
      totalPot > 0
        ? Math.round(totalPot * (1 - MATCH_OWNER_MARGIN_RATE)) // 70% to winner
        : 200;
    const ownerMarginCoins = totalPot > 0 ? totalPot - winnerCoins : 0; // 30% platform margin
    const winnerXp = 150;
    const winnerGems = 5;

    if (ownerMarginCoins > 0) {
      await this.walletService.recordOwnerRevenue({
        source: 'match_margin',
        coinsMargin: ownerMarginCoins,
        referenceId: room.puzzleId,
        description: `30% Crossword Pot Margin on ${room.roomCode} (Pot: ${totalPot} Coins, Winner 70%: ${winnerCoins} Coins)`,
      });
    }

    await this.walletService.creditReward({
      userId: winner.userId,
      idempotencyKey: `cw_mp_win:${room.puzzleId}:${winner.userId}`,
      rewardType: 'match_reward',
      coinsDelta: winnerCoins,
      gemsDelta: winnerGems,
      xpDelta: winnerXp,
      referenceId: room.puzzleId,
      description: `Won Crossword Lobby ${room.roomCode} (+${winnerCoins.toLocaleString()} Coins)`,
    });

    // Persist finished Crossword Lobby to Match History & update player Win/Match stats
    try {
      const game = await this.gamesRepo.findOne({ where: {} });
      const matchId = room.puzzleId;
      const existingMatch = await this.matchesRepo.findOne({ where: { id: matchId } });
      if (!existingMatch && game) {
        const matchEntity = this.matchesRepo.create({
          id: matchId,
          roomCode: `${room.roomCode}-${Date.now().toString().slice(-3)}`.slice(0, 12),
          gameId: game.id,
          hostUserId: room.hostUserId || winner.userId,
          matchMode: 'multiplayer',
          difficulty: room.difficulty,
          entryFeeCoins: room.entryFeeCoins,
          prizePoolCoins: totalPot,
          ownerMarginCoins,
          maxPlayers: room.maxPlayers,
          totalRounds: room.board.words.length,
          status: 'finished',
          startedAt: room.startedAtMs ? new Date(room.startedAtMs) : new Date(),
          finishedAt: new Date(),
        });
        await this.matchesRepo.save(matchEntity);

        let place = 2;
        for (const p of room.players.values()) {
          const isW = p.userId === winner.userId;
          await this.matchPlayersRepo.save(
            this.matchPlayersRepo.create({
              id: randomUUID(),
              matchId,
              userId: p.userId,
              score: p.progressPct * 10,
              correctAnswers: p.correctWordsCount,
              placement: isW ? 1 : place++,
              coinsAwarded: isW ? winnerCoins : 0,
              xpAwarded: isW ? winnerXp : 25,
              connectionStatus: p.left ? 'left' : 'connected',
            }),
          );
          const prof = await this.profilesRepo.findOne({ where: { userId: p.userId } });
          if (prof) {
            prof.totalMatches += 1;
            if (isW) {
              prof.totalWins += 1;
              prof.bestStreak = Math.max(prof.bestStreak, 1);
            }
            await this.profilesRepo.save(prof);
          }
        }
      }
    } catch (err: any) {
      this.logger.warn(`Could not persist crossword match history for ${room.roomCode}: ${err?.message}`);
    }

    const finishedPayload = {
      roomCode: room.roomCode,
      draw: false,
      reason: reason || `Completed Crossword in ${(completionMs / 1000).toFixed(1)}s!`,
      winner,
      completionMs,
      completionSec: Number((completionMs / 1000).toFixed(2)),
      totalPotCoins: totalPot,
      coinsAwarded: winnerCoins,
      ownerMarginCoins,
      gemsAwarded: winnerGems,
      xpAwarded: winnerXp,
      nextLevel: room.levelNumber + 1,
      completedSolution: Object.fromEntries(
        room.board.cells.map((c) => [`${c.row},${c.col}`, c.letter]),
      ),
      completedWords: room.board.words.map((w) => ({
        id: w.id,
        word: w.word,
        pictureIcon: w.pictureIcon,
        direction: w.direction,
      })),
      players: Array.from(room.players.values()),
    };
    room.lastFinishedPayload = finishedPayload;
    this.server.to(room.roomCode).emit('cw:finished', finishedPayload);

    this.logger.log(`Crossword lobby ${room.roomCode} won by ${winner.username} (70% pot: ${winnerCoins} coins)`);
    this.ensureFiveCommonLobbies();
  }

  @SubscribeMessage('cw:create')
  async handleCreate(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    body: {
      levelNumber?: number;
      maxPlayers?: number;
      entryFeeCoins?: number;
      difficulty?: 'soft' | 'easy' | 'hard';
      name?: string;
    },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    const difficulty: 'soft' | 'easy' | 'hard' =
      body?.difficulty === 'soft' || body?.difficulty === 'hard' ? body.difficulty : 'easy';
    // Harder challenge boards across all difficulties so players race and keep playing until solved
    const defaultLevel = difficulty === 'soft' ? 120 : difficulty === 'hard' ? 620 : 320;
    const levelNumber = Math.max(100, Math.min(1000, Number(body?.levelNumber || defaultLevel)));
    const maxPlayers = Math.min(10, Math.max(3, Number(body?.maxPlayers || 3)));
    const entryFeeCoins = Math.min(500000, Math.max(0, Math.floor(Number(body?.entryFeeCoins ?? 100))));
    const roomCode = genRoomCode();
    const puzzleId = randomUUID();

    try {
      await this.walletService.consumeMatchEntry(u.userId, puzzleId, roomCode, entryFeeCoins);
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Insufficient coins/lives to create room' };
    }

    const board = generateAutomaticCrossword(levelNumber, Math.floor(Math.random() * 10000));
    this.crosswordService.registerLiveBoard(puzzleId, board);
    const room: ActiveCrosswordRoom = {
      roomCode,
      name: body?.name?.trim() || `${u.displayName}'s ${difficulty.toUpperCase()} Lobby`,
      difficulty,
      hostUserId: u.userId,
      levelNumber,
      entryFeeCoins,
      prizePoolCoins: entryFeeCoins,
      maxPlayers,
      status: 'waiting',
      puzzleId,
      board,
      players: new Map([
        [
          u.userId,
          {
            userId: u.userId,
            username: u.username,
            displayName: u.displayName,
            socketId: client.id,
            ready: true,
            progressPct: 0,
            correctWordsCount: 0,
            left: false,
          },
        ],
      ]),
      startedAtMs: null,
      matchTimer: null,
      lobbyEndsAtMs: null,
      lobbyTimer: null,
      isPublicCommon: true,
    };

    this.rooms.set(roomCode, room);
    await client.join(roomCode);
    this.scheduleLobbyWait(room, 50);
    const snapshot = this.serializeRoom(room);
    this.server.to(roomCode).emit('cw:room_state', snapshot);
    this.broadcastLiveLobbies();
    return { ok: true, room: snapshot };
  }

  @SubscribeMessage('cw:join')
  async handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    this.ensureFiveCommonLobbies();
    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Crossword lobby not found — click Search Lobby to see 5 live rooms!' };
    if (room.status !== 'waiting' && !room.players.has(u.userId)) {
      return { ok: false, error: 'Match already in progress or finished' };
    }
    if (!room.players.has(u.userId) && room.players.size >= room.maxPlayers) {
      return { ok: false, error: 'Lobby is full' };
    }

    if (!room.players.has(u.userId)) {
      try {
        await this.walletService.consumeMatchEntry(
          u.userId,
          room.puzzleId,
          room.roomCode,
          room.entryFeeCoins,
        );
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Insufficient coins/lives to join lobby' };
      }

      if (room.entryFeeCoins > 0) {
        room.prizePoolCoins += room.entryFeeCoins;
      }
      if (!room.hostUserId) {
        room.hostUserId = u.userId;
      }
      room.players.set(u.userId, {
        userId: u.userId,
        username: u.username,
        displayName: u.displayName,
        socketId: client.id,
        ready: true,
        progressPct: 0,
        correctWordsCount: 0,
        left: false,
      });
    } else {
      const existingPlayer = room.players.get(u.userId);
      if (existingPlayer) existingPlayer.socketId = client.id;
    }

    await client.join(code);
    if (room.status === 'waiting' && !room.lobbyTimer) {
      this.scheduleLobbyWait(room, 50);
    }
    const snapshot = this.serializeRoom(room);
    this.emitToRoomAndSeats(room, 'cw:room_state', snapshot);
    client.emit('cw:room_state', snapshot);
    this.broadcastLiveLobbies();

    // Quick Auto-Start: if all seats in the lobby are filled, start right away!
    const activeCount = Array.from(room.players.values()).filter((p) => !p.left).length;
    if (room.status === 'waiting' && activeCount >= room.maxPlayers) {
      this.logger.log(`Crossword lobby ${code} full (${activeCount}/${room.maxPlayers}) — quick auto-starting!`);
      setTimeout(() => this.launchCountdownAndBoard(room), 700);
    }

    return {
      ok: true,
      room: snapshot,
      board: room.status === 'in_progress' ? toClientCrosswordBoard(room.puzzleId, room.board) : null,
    };
  }

  /**
   * Re-attaches a client socket to its active Socket.IO room (e.g. after reconnect or tab focus)
   * and returns the latest authoritative room snapshot + board if the match already started.
   */
  @SubscribeMessage('cw:sync')
  async handleSync(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string },
  ) {
    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found' };
    await client.join(code);
    const u = await this.authenticateSocket(client);
    if (u) {
      const p = room.players.get(u.userId);
      if (p) p.socketId = client.id;
    }
    const snapshot = this.serializeRoom(room);
    return {
      ok: true,
      room: snapshot,
      board:
        room.status === 'in_progress'
          ? {
              ...toClientCrosswordBoard(room.puzzleId, room.board),
              timeLimitSec: 1800,
              playUntilSolved: true,
            }
          : null,
      finishedPayload: room.status === 'finished' ? room.lastFinishedPayload || null : null,
    };
  }

  @SubscribeMessage('cw:leave')
  async handleLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };
    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found' };
    const p = room.players.get(u.userId);
    if (p) {
      p.left = true;
    }
    await client.leave(code);
    const snapshot = this.serializeRoom(room);
    this.server.to(code).emit('cw:room_state', snapshot);
    this.broadcastLiveLobbies();

    // If match is in progress and only 1 active player remains, they win the pot!
    const remaining = Array.from(room.players.values()).filter((pl) => !pl.left);
    if (room.status === 'in_progress' && remaining.length === 1) {
      const sole = remaining[0];
      await this.declareWinner(
        room,
        { userId: sole.userId, username: sole.username, displayName: sole.displayName },
        'All other players left — Last Player Standing Wins 70% Pot!',
      );
    }
    return { ok: true, room: snapshot };
  }

  @SubscribeMessage('cw:start')
  async handleStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; allowSolo?: boolean },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Room not found' };
    await client.join(code);
    const hostPlayer = room.players.get(u.userId);
    if (hostPlayer) hostPlayer.socketId = client.id;
    if (room.hostUserId && room.hostUserId !== u.userId) {
      return { ok: false, error: 'Only the lobby host can start' };
    }

    const activeCount = Array.from(room.players.values()).filter((p) => !p.left).length;
    if (!body?.allowSolo && activeCount < 3) {
      return {
        ok: false,
        error: `Minimum 3 players required to start multiplayer lobby (currently ${activeCount})`,
      };
    }

    this.launchCountdownAndBoard(room);
    return { ok: true };
  }

  /**
   * Silent live progress check as player fills cells separately:
   * - Updates only percentage progress for opponents (never leaks letters!).
   * - Auto-declares winner the instant all cells are filled correctly!
   */
  @SubscribeMessage('cw:progress')
  async handleProgress(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; cells: Record<string, string> },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false };
    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room || room.status !== 'in_progress') return { ok: false };
    const player = room.players.get(u.userId);
    if (!player || player.left) return { ok: false };

    const validation = this.crosswordService.validateAnswers(room.board, body.cells || {});
    player.correctWordsCount = validation.correctWords.length;
    player.progressPct = Math.round((validation.correctCellCount / validation.totalCells) * 100);
    this.server.to(code).emit('cw:room_state', this.serializeRoom(room));

    if (validation.isComplete) {
      await this.declareWinner(room, {
        userId: u.userId,
        username: u.username,
        displayName: u.displayName,
      });
      return { ok: true, solved: true, correctWords: validation.correctWords };
    }
    return { ok: true, solved: false, correctWords: validation.correctWords, progressPct: player.progressPct };
  }

  /**
   * Authoritative full-board submission:
   * - Updates only percentage progress for opponents (never leaks letters!).
   * - First valid completion wins 70% of the total pot (30% owner margin).
   * - Broadcasts the completed matched crossword board to EVERYONE in the lobby!
   */
  @SubscribeMessage('cw:submit')
  async handleSubmit(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; cells: Record<string, string> },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room || room.status !== 'in_progress') {
      return { ok: false, error: 'Match is not active' };
    }
    const player = room.players.get(u.userId);
    if (!player || player.left) return { ok: false, error: 'Not an active player in this lobby' };

    const validation = this.crosswordService.validateAnswers(room.board, body.cells || {});
    player.correctWordsCount = validation.correctWords.length;
    player.progressPct = Math.round((validation.correctCellCount / validation.totalCells) * 100);

    // Broadcast ONLY percentage progress (never words/letters!)
    this.server.to(code).emit('cw:room_state', this.serializeRoom(room));

    if (!validation.isComplete) {
      return { ok: true, solved: false, ...validation };
    }

    await this.declareWinner(room, {
      userId: u.userId,
      username: u.username,
      displayName: u.displayName,
    });

    return { ok: true, solved: true };
  }
}
