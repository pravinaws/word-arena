import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { MatchesService } from './matches.service';

interface SocketUser {
  userId: string;
  username: string;
  roomCode?: string;
}

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
})
export class MatchesGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MatchesGateway.name);
  private readonly socketUsers = new Map<string, SocketUser>();
  private readonly roomReadyUsers = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly matchesService: MatchesService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        client.emit('error', { message: 'Authentication token required' });
        client.disconnect();
        return;
      }
      const payload = this.jwtService.verify<{ sub: string; username: string }>(token);
      this.socketUsers.set(client.id, {
        userId: payload.sub,
        username: payload.username,
      });
      this.logger.log(`Socket connected: ${payload.username} (${client.id})`);
    } catch {
      client.emit('error', { message: 'Invalid or expired JWT token' });
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const info = this.socketUsers.get(client.id);
    if (!info) return;
    if (info.roomCode) {
      await this.matchesService.markPlayerDisconnected(info.userId, info.roomCode);
      this.server.to(info.roomCode).emit('player:disconnect', {
        roomCode: info.roomCode,
        userId: info.userId,
        username: info.username,
        status: 'disconnected',
      });
    }
    this.socketUsers.delete(client.id);
  }

  @SubscribeMessage('room:create')
  async handleCreateRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    body: {
      maxPlayers?: number;
      totalRounds?: number;
      gameSlug?: string;
      entryFeeCoins?: number;
      matchMode?: '1v1' | 'multiplayer';
      difficulty?: 'soft' | 'easy' | 'hard';
      invitedUserId?: string;
    },
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user) return { error: 'Unauthorized' };
    try {
      const result = await this.matchesService.createMatch(user.userId, body);
      const code = result.match.roomCode;
      user.roomCode = code;
      this.roomReadyUsers.set(code, new Set([user.userId]));
      await client.join(code);

      // Start 50-second server-authoritative lobby timer (auto-start if >=3, else cancel & refund coins)
      this.matchesService.scheduleLobbyTimeout(
        code,
        (event, payload) => this.server.to(code).emit(event, payload),
        50,
      );

      this.server.to(code).emit('room:updated', {
        ...result,
        lobbySecondsLeft: 50,
        readyUserIds: Array.from(this.roomReadyUsers.get(code) || []),
      });
      return {
        ok: true,
        ...result,
        lobbySecondsLeft: 50,
        readyUserIds: Array.from(this.roomReadyUsers.get(code) || []),
      };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to create room' };
    }
  }

  @SubscribeMessage('room:join')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string },
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user) return { error: 'Unauthorized' };
    try {
      const result = await this.matchesService.joinMatch(user.userId, body.roomCode);
      const code = result.match.roomCode;
      user.roomCode = code;
      if (!this.roomReadyUsers.has(code)) {
        this.roomReadyUsers.set(code, new Set());
      }
      this.roomReadyUsers.get(code)!.add(user.userId);
      await client.join(code);
      const readyUserIds = Array.from(this.roomReadyUsers.get(code) || []);
      let lobbySecondsLeft = this.matchesService.getLobbySecondsLeft(code);
      if (lobbySecondsLeft === null && result.match.status === 'waiting') {
        this.matchesService.scheduleLobbyTimeout(
          code,
          (event, payload) => this.server.to(code).emit(event, payload),
          50,
        );
        lobbySecondsLeft = 50;
      }
      this.server.to(code).emit('room:updated', {
        match: result.match,
        players: result.players,
        lobbySecondsLeft,
        readyUserIds,
      });

      // Quick Auto-Start: if all seats are filled, start immediately without waiting for 50s!
      const connectedCount = result.players.filter((p: any) => p.connectionStatus !== 'left').length;
      if (
        result.match.status === 'waiting' &&
        connectedCount >= result.match.maxPlayers
      ) {
        this.logger.log(`Lobby ${code} full (${connectedCount}/${result.match.maxPlayers}) — quick auto-starting!`);
        this.matchesService.clearLobbyTimer(code);
        setTimeout(() => {
          this.matchesService
            .startMatch(
              code,
              result.match.hostUserId,
              (event, payload) => this.server.to(code).emit(event, payload),
              { roundDurationSec: 15 },
            )
            .catch((e) => this.logger.warn(`Quick start failed for ${code}: ${e?.message}`));
        }, 800);
      }
      if (result.reconnected) {
        this.server.to(code).emit('player:disconnect', {
          roomCode: code,
          userId: user.userId,
          username: user.username,
          status: 'connected',
        });
      }
      return { ok: true, ...result, lobbySecondsLeft, readyUserIds };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to join room' };
    }
  }

  @SubscribeMessage('player:ready')
  async handlePlayerReady(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; ready: boolean },
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user) return { ok: false, error: 'Unauthorized' };
    const code = (body.roomCode || user.roomCode || '').toUpperCase();
    if (!code) return { ok: false, error: 'Room code required' };
    if (!this.roomReadyUsers.has(code)) {
      this.roomReadyUsers.set(code, new Set());
    }
    const set = this.roomReadyUsers.get(code)!;
    if (body.ready) set.add(user.userId);
    else set.delete(user.userId);

    const readyUserIds = Array.from(set);
    this.server.to(code).emit('room:state', {
      roomCode: code,
      readyUserIds,
      lastReadyChange: { userId: user.userId, username: user.username, ready: !!body.ready },
    });
    return { ok: true, readyUserIds };
  }

  @SubscribeMessage('room:leave')
  async handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string },
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user) return { ok: false, error: 'Unauthorized' };
    try {
      const code = (body?.roomCode || user.roomCode || '').toUpperCase();
      const res = await this.matchesService.leaveMatch(user.userId, code);
      await client.leave(code);
      user.roomCode = undefined;
      this.server.to(code).emit('room:updated', {
        match: res.match,
        players: res.players,
        readyUserIds: Array.from(this.roomReadyUsers.get(code) || []),
      });
      this.server.to(code).emit('player:disconnect', {
        roomCode: code,
        userId: user.userId,
        username: user.username,
        status: 'left (forfeited — entry coins stay in pot!)',
      });
      return { ok: true, ...res };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to leave room' };
    }
  }

  @SubscribeMessage('game:start')
  async handleStartGame(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; allowSolo?: boolean; roundDurationSec?: number },
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user) return { error: 'Unauthorized' };
    try {
      const code = body.roomCode.toUpperCase();
      const res = await this.matchesService.startMatch(
        code,
        user.userId,
        (event, payload) => {
          this.server.to(code).emit(event, payload);
        },
        {
          allowSolo: body.allowSolo,
          roundDurationSec: body.roundDurationSec,
        },
      );
      return { ok: true, ...res };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to start match' };
    }
  }

  @SubscribeMessage('game:answer')
  async handleAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomCode: string; puzzleId?: string; answer: string },
  ) {
    const user = this.socketUsers.get(client.id);
    if (!user) return { error: 'Unauthorized' };
    try {
      const result = await this.matchesService.submitAnswer({
        userId: user.userId,
        matchIdOrCode: body.roomCode,
        puzzleId: body.puzzleId,
        answer: body.answer,
      });
      return { ok: true, ...result };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Answer rejected' };
    }
  }
}
