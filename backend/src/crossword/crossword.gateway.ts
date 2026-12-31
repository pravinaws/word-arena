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
import { PlayerProfile, User } from '../database/entities';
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
  ready: boolean;
  progressPct: number;
  correctWordsCount: number;
  left: boolean;
}

export interface ActiveCrosswordRoom {
  roomCode: string;
  name: string;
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
  matchTimer: NodeJS.Timeout | null;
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
  ) {}

  onModuleInit() {
    this.ensureFiveCommonLobbies();
  }

  /**
   * Ensures at least 5 common live lobbies are always available when players click "Search Lobby".
   */
  ensureFiveCommonLobbies() {
    const presets = [
      { code: 'CW50A1', name: 'Rookie Neon Table', fee: 50, level: 2 },
      { code: 'CW100B', name: 'Pro Surge Table', fee: 100, level: 5 },
      { code: 'CW250C', name: 'Cyber Blitz Table', fee: 250, level: 12 },
      { code: 'CW500D', name: 'Champion Vault Table', fee: 500, level: 25 },
      { code: 'CW1000', name: 'Grandmaster Arena', fee: 1000, level: 50 },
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
          hostUserId: null,
          levelNumber: p.level,
          entryFeeCoins: p.fee,
          prizePoolCoins: 0,
          maxPlayers: 10,
          status: 'waiting',
          puzzleId,
          board,
          players: new Map(),
          startedAtMs: null,
          matchTimer: null,
          isPublicCommon: true,
        });
      }
    }
  }

  /**
   * Returns 5 live open lobbies (player-created + common tables) for "Search Lobby".
   */
  getLiveLobbies(query?: string) {
    this.ensureFiveCommonLobbies();
    const q = (query || '').trim().toLowerCase();
    const all = Array.from(this.rooms.values())
      .filter((r) => r.status === 'waiting' || r.status === 'in_progress')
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

    return all.slice(0, 5).map((r) => ({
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
    return {
      roomCode: room.roomCode,
      name: room.name,
      hostUserId: room.hostUserId,
      levelNumber: room.levelNumber,
      entryFeeCoins: room.entryFeeCoins,
      prizePoolCoins: room.prizePoolCoins,
      winnerSharePct: Math.round((1 - MATCH_OWNER_MARGIN_RATE) * 100), // 70%
      maxPlayers: room.maxPlayers,
      status: room.status,
      players: Array.from(room.players.values()),
    };
  }

  @SubscribeMessage('cw:create')
  async handleCreate(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { levelNumber?: number; maxPlayers?: number; entryFeeCoins?: number; name?: string },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    const levelNumber = Math.max(1, Math.min(1000, Number(body?.levelNumber || 1)));
    const maxPlayers = Math.min(10, Math.max(3, Number(body?.maxPlayers || 10)));
    const entryFeeCoins = Math.max(0, Math.floor(Number(body?.entryFeeCoins ?? 100)));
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
      name: body?.name?.trim() || `${u.displayName}'s Live Lobby`,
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
            ready: true,
            progressPct: 0,
            correctWordsCount: 0,
            left: false,
          },
        ],
      ]),
      startedAtMs: null,
      matchTimer: null,
      isPublicCommon: true,
    };

    this.rooms.set(roomCode, room);
    await client.join(roomCode);
    const snapshot = this.serializeRoom(room);
    this.server.to(roomCode).emit('cw:room_state', snapshot);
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
        ready: true,
        progressPct: 0,
        correctWordsCount: 0,
        left: false,
      });
    }

    await client.join(code);
    const snapshot = this.serializeRoom(room);
    this.server.to(code).emit('cw:room_state', snapshot);
    return {
      ok: true,
      room: snapshot,
      board: room.status === 'in_progress' ? toClientCrosswordBoard(room.puzzleId, room.board) : null,
    };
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

    room.status = 'countdown';
    let sec = 3;
    this.server.to(code).emit('cw:countdown', { roomCode: code, secondsLeft: sec });

    const cd = setInterval(() => {
      sec -= 1;
      if (sec > 0) {
        this.server.to(code).emit('cw:countdown', { roomCode: code, secondsLeft: sec });
      } else {
        clearInterval(cd);
        room.status = 'in_progress';
        room.startedAtMs = Date.now();
        // Same board & same words pushed simultaneously — players solve privately without seeing others' letters!
        this.server.to(code).emit('cw:start_board', {
          roomCode: code,
          serverStartedAt: room.startedAtMs,
          board: toClientCrosswordBoard(room.puzzleId, room.board),
        });

        room.matchTimer = setTimeout(() => {
          if (room.status === 'in_progress') {
            room.status = 'finished';
            this.server.to(code).emit('cw:finished', {
              roomCode: code,
              draw: true,
              reason: 'Time Up — Match Draw!',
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
          }
        }, room.board.timeLimitSec * 1000);
      }
    }, 1000);

    return { ok: true };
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

    // FIRST VALID COMPLETE BOARD WINS 70% OF TOTAL POT!
    room.status = 'finished';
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
        description: `30% Crossword Pot Margin on ${code} (Pot: ${totalPot} Coins, Winner 70%: ${winnerCoins} Coins)`,
      });
    }

    await this.walletService.creditReward({
      userId: u.userId,
      idempotencyKey: `cw_mp_win:${room.puzzleId}:${u.userId}`,
      rewardType: 'match_reward',
      coinsDelta: winnerCoins,
      gemsDelta: winnerGems,
      xpDelta: winnerXp,
      referenceId: room.puzzleId,
      description: `Won Crossword Lobby ${code} (70% Pot: ${winnerCoins} Coins) in ${(completionMs / 1000).toFixed(1)}s`,
    });

    this.server.to(code).emit('cw:finished', {
      roomCode: code,
      draw: false,
      winner: {
        userId: u.userId,
        username: u.username,
        displayName: u.displayName,
      },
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
    });

    this.logger.log(`Crossword lobby ${code} won by ${u.username} (70% pot: ${winnerCoins} coins)`);
    return { ok: true, solved: true, completionMs, coinsAwarded: winnerCoins };
  }
}
