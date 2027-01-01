import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Server, Socket } from 'socket.io';
import { randomUUID } from 'crypto';
import { PlayerProfile, User } from '../database/entities';
import { WalletService } from '../wallet/wallet.service';

export interface ChainTopicSpec {
  id: string;
  label: string;
  icon: string;
  starterWords: string[];
}

export const CHAIN_TOPICS: ChainTopicSpec[] = [
  { id: 'cities', label: 'City / Village Name', icon: '🏙️', starterWords: ['MUMBAI', 'PUNE', 'DELHI', 'JAIPUR', 'INDORE', 'SURAT'] },
  { id: 'songs', label: 'Songs', icon: '🎵', starterWords: ['KESARIYA', 'TUMHIHO', 'CHAIYYA', 'KALHO', 'GERUA', 'RAATAAN'] },
  { id: 'fruits', label: 'Fruits', icon: '🍎', starterWords: ['MANGO', 'APPLE', 'BANANA', 'ORANGE', 'GRAPE', 'PAPAYA'] },
  { id: 'home_names', label: 'Home Names', icon: '🏠', starterWords: ['KITCHEN', 'BALCONY', 'GARDEN', 'TERRACE', 'BEDROOM', 'COURTYARD'] },
  { id: 'plants', label: 'Plant Names', icon: '🌿', starterWords: ['LOTUS', 'TULSI', 'NEEM', 'BAMBOO', 'BANYAN', 'JASMINE'] },
  { id: 'animals', label: 'Animals', icon: '🦁', starterWords: ['TIGER', 'ELEPHANT', 'DOLPHIN', 'FALCON', 'PANTHER', 'ZEBRA'] },
  { id: 'movies', label: 'Movies', icon: '🎬', starterWords: ['DANGAL', 'SHOLAY', 'LAGAAN', 'AVATAR', 'INCEPTION', 'TITANIC'] },
  { id: 'countries', label: 'Countries', icon: '🌍', starterWords: ['INDIA', 'JAPAN', 'BRAZIL', 'FRANCE', 'CANADA', 'ITALY'] },
];

interface ChainPlayer {
  userId: string;
  username: string;
  displayName: string;
  score: number;
}

interface PendingWordSubmission {
  word: string;
  submittedByUserId: string;
  submittedByName: string;
  confirmedBy: string[];
}

interface ActiveChainRoom {
  roomCode: string;
  topic: ChainTopicSpec;
  status: 'waiting' | 'typing' | 'confirming' | 'finished';
  maxPlayers: 2;
  players: ChainPlayer[];
  chainWords: Array<{ word: string; by: string }>;
  turnIndex: number;
  turnEndsAtMs: number | null;
  turnTimer: NodeJS.Timeout | null;
  pending: PendingWordSubmission | null;
  winnerUserId: string | null;
  winnerName: string | null;
  finishReason: string | null;
  createdAtMs: number;
}

function genChainCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'WC';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

@WebSocketGateway({ cors: { origin: '*', credentials: true } })
export class WordChainGateway {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(WordChainGateway.name);
  private readonly rooms = new Map<string, ActiveChainRoom>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly walletService: WalletService,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(PlayerProfile) private readonly profilesRepo: Repository<PlayerProfile>,
  ) {
    // Periodic cleanup of finished/stale 1v1 chain rooms
    setInterval(() => {
      const cutoff = Date.now() - 10 * 60_000;
      for (const [code, room] of this.rooms.entries()) {
        if (room.status === 'finished' && room.createdAtMs < cutoff) {
          this.clearTurnTimer(room);
          this.rooms.delete(code);
        }
      }
    }, 60_000).unref();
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

  private clearTurnTimer(room: ActiveChainRoom) {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    room.turnEndsAtMs = null;
  }

  private serialize(room: ActiveChainRoom) {
    const lastEntry = room.chainWords[room.chainWords.length - 1];
    const requiredLetter = lastEntry ? lastEntry.word.slice(-1) : 'A';
    const turnPlayer = room.players[room.turnIndex] || null;
    const secondsLeft =
      room.status === 'typing' && room.turnEndsAtMs
        ? Math.max(0, Math.ceil((room.turnEndsAtMs - Date.now()) / 1000))
        : null;

    return {
      roomCode: room.roomCode,
      topic: { id: room.topic.id, label: room.topic.label, icon: room.topic.icon },
      status: room.status,
      maxPlayers: room.maxPlayers,
      players: room.players,
      chainWords: room.chainWords,
      requiredLetter,
      turnUserId: turnPlayer?.userId || null,
      turnPlayerName: turnPlayer?.displayName || null,
      secondsLeft,
      pending: room.pending,
      winnerUserId: room.winnerUserId,
      winnerName: room.winnerName,
      finishReason: room.finishReason,
    };
  }

  private emitState(room: ActiveChainRoom) {
    if (this.server) {
      this.server.to(room.roomCode).emit('wc:state', this.serialize(room));
    }
  }

  private startTurnTimer(room: ActiveChainRoom, seconds = 15) {
    this.clearTurnTimer(room);
    room.status = 'typing';
    room.pending = null;
    room.turnEndsAtMs = Date.now() + seconds * 1000;
    this.emitState(room);

    room.turnTimer = setTimeout(async () => {
      if (room.status !== 'typing') return;
      const timedOutPlayer = room.players[room.turnIndex];
      const winner = room.players.find((p) => p.userId !== timedOutPlayer?.userId) || null;
      await this.finishRoom(
        room,
        winner,
        `${timedOutPlayer?.displayName || 'Player'} ran out of 15s time!`,
      );
    }, seconds * 1000);
  }

  private async finishRoom(room: ActiveChainRoom, winner: ChainPlayer | null, reason: string) {
    if (room.status === 'finished') return;
    this.clearTurnTimer(room);
    room.status = 'finished';
    room.pending = null;
    room.winnerUserId = winner?.userId || null;
    room.winnerName = winner?.displayName || null;
    room.finishReason = reason;

    if (winner) {
      try {
        await this.walletService.creditReward({
          userId: winner.userId,
          idempotencyKey: `wc_win:${room.roomCode}:${winner.userId}`,
          rewardType: 'match_reward',
          coinsDelta: 50,
          xpDelta: 40,
          referenceId: randomUUID(),
          description: `Won 1v1 Word Chain (${room.topic.label}) +50 Coins`,
        });
      } catch (err: any) {
        this.logger.warn(`WordChain reward error: ${err?.message}`);
      }
    }
    this.emitState(room);
  }

  @SubscribeMessage('wc:join')
  async handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { topicId?: string },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    const topic =
      CHAIN_TOPICS.find((t) => t.id === body?.topicId) || CHAIN_TOPICS[0];

    // Check if user is already in an active/waiting room for this topic
    for (const r of this.rooms.values()) {
      if (
        r.status !== 'finished' &&
        r.topic.id === topic.id &&
        r.players.some((p) => p.userId === u.userId)
      ) {
        await client.join(r.roomCode);
        const snap = this.serialize(r);
        client.emit('wc:state', snap);
        return { ok: true, room: snap };
      }
    }

    // Find an existing waiting 1v1 room (1/2 players) for this topic
    let targetRoom: ActiveChainRoom | null = null;
    for (const r of this.rooms.values()) {
      if (
        r.status === 'waiting' &&
        r.topic.id === topic.id &&
        r.players.length < 2 &&
        !r.players.some((p) => p.userId === u.userId)
      ) {
        targetRoom = r;
        break;
      }
    }

    if (!targetRoom) {
      const code = genChainCode();
      const starter =
        topic.starterWords[Math.floor(Math.random() * topic.starterWords.length)];
      targetRoom = {
        roomCode: code,
        topic,
        status: 'waiting',
        maxPlayers: 2,
        players: [
          {
            userId: u.userId,
            username: u.username,
            displayName: u.displayName,
            score: 0,
          },
        ],
        chainWords: [{ word: starter, by: 'ARENA' }],
        turnIndex: 0,
        turnEndsAtMs: null,
        turnTimer: null,
        pending: null,
        winnerUserId: null,
        winnerName: null,
        finishReason: null,
        createdAtMs: Date.now(),
      };
      this.rooms.set(code, targetRoom);
      await client.join(code);
      const snap = this.serialize(targetRoom);
      this.emitState(targetRoom);
      return { ok: true, room: snap };
    }

    // Player 2 joins -> max 2 players reached -> immediately start 15s turn for Player 1!
    targetRoom.players.push({
      userId: u.userId,
      username: u.username,
      displayName: u.displayName,
      score: 0,
    });
    await client.join(targetRoom.roomCode);
    this.startTurnTimer(targetRoom, 15);
    return { ok: true, room: this.serialize(targetRoom) };
  }

  @SubscribeMessage('wc:sync')
  async handleSync(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string },
  ) {
    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Chain room not found' };
    await client.join(code);
    return { ok: true, room: this.serialize(room) };
  }

  @SubscribeMessage('wc:submit')
  async handleSubmit(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; word: string },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room || room.status !== 'typing') {
      return { ok: false, error: 'Not currently accepting a word' };
    }

    const turnPlayer = room.players[room.turnIndex];
    if (!turnPlayer || turnPlayer.userId !== u.userId) {
      return { ok: false, error: 'Wait for your turn!' };
    }

    const clean = (body?.word || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (clean.length < 2) {
      return { ok: false, error: 'Enter a valid word (min 2 letters)' };
    }

    const reqLetter = room.chainWords[room.chainWords.length - 1].word.slice(-1);
    if (!clean.startsWith(reqLetter)) {
      return { ok: false, error: `Word must start with "${reqLetter}"!` };
    }

    if (room.chainWords.some((c) => c.word === clean)) {
      return { ok: false, error: `"${clean}" was already used in this chain!` };
    }

    // Pause 15s timer & ask ALL players to click GO to confirm the word is valid for the topic
    this.clearTurnTimer(room);
    room.status = 'confirming';
    room.pending = {
      word: clean,
      submittedByUserId: u.userId,
      submittedByName: u.displayName,
      confirmedBy: [],
    };
    this.emitState(room);
    return { ok: true, room: this.serialize(room) };
  }

  @SubscribeMessage('wc:confirm')
  async handleConfirm(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; approve: boolean },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false, error: 'Unauthorized' };

    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room || room.status !== 'confirming' || !room.pending) {
      return { ok: false, error: 'Nothing to confirm' };
    }
    if (!room.players.some((p) => p.userId === u.userId)) {
      return { ok: false, error: 'Not a player in this room' };
    }

    if (!body.approve) {
      // Word rejected -> same player gets 12s to enter a valid topic word
      room.pending = null;
      this.startTurnTimer(room, 12);
      return { ok: true, rejected: true, room: this.serialize(room) };
    }

    if (!room.pending.confirmedBy.includes(u.userId)) {
      room.pending.confirmedBy.push(u.userId);
    }

    // Once ALL players click GO -> accept word, award points, switch turn & start fresh 15s timer!
    if (room.pending.confirmedBy.length >= room.players.length) {
      const accepted = room.pending;
      room.chainWords.push({ word: accepted.word, by: accepted.submittedByName });
      const scorer = room.players.find((p) => p.userId === accepted.submittedByUserId);
      if (scorer) scorer.score += 100;
      room.pending = null;
      room.turnIndex = (room.turnIndex + 1) % room.players.length;
      this.startTurnTimer(room, 15);
    } else {
      this.emitState(room);
    }

    return { ok: true, room: this.serialize(room) };
  }

  @SubscribeMessage('wc:leave')
  async handleLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string },
  ) {
    const u = await this.authenticateSocket(client);
    if (!u) return { ok: false };

    const code = (body?.roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { ok: true };

    await client.leave(code);
    if (room.status === 'waiting') {
      room.players = room.players.filter((p) => p.userId !== u.userId);
      if (room.players.length === 0) {
        this.rooms.delete(code);
      } else {
        this.emitState(room);
      }
      return { ok: true };
    }

    if (room.status === 'typing' || room.status === 'confirming') {
      const remaining = room.players.find((p) => p.userId !== u.userId) || null;
      await this.finishRoom(room, remaining, `${u.displayName} left the 1v1 Word Chain match.`);
    }
    return { ok: true };
  }
}
