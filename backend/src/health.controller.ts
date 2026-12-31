import { Controller, Get } from '@nestjs/common';

@Controller()
export class HealthController {
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'word-rush-arena-backend',
      dbType: process.env.DB_TYPE || 'sqlite',
      compliance: 'FREE_TO_PLAY_VIRTUAL_ONLY',
      timestamp: new Date().toISOString(),
    };
  }
}
