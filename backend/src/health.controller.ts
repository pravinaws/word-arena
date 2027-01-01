import { Controller, Get } from '@nestjs/common';
import { CrosswordGateway } from './crossword/crossword.gateway';

@Controller()
export class HealthController {
  constructor(private readonly crosswordGateway: CrosswordGateway) {}

  @Get('health')
  health() {
    const mem = process.memoryUsage();
    const live = this.crosswordGateway.getLiveStats();
    return {
      status: 'ok',
      service: 'zypword-arena-backend',
      pid: process.pid,
      uptimeSec: Math.round(process.uptime()),
      memoryMb: {
        rss: Math.round(mem.rss / 1024 / 1024),
        heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
      },
      liveLoad: {
        connectedSockets: live.connectedSockets,
        livePlayers: live.livePlayersCount,
        activeLobbies: live.activeLobbiesCount,
        liveMatches: live.liveMatchesCount,
      },
      dbType: process.env.DB_TYPE || 'sqlite',
      timestamp: new Date().toISOString(),
    };
  }
}
