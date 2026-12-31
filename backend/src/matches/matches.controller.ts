import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import { MatchesService } from './matches.service';

@Controller('matches')
@UseGuards(JwtAuthGuard)
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get()
  listMatches() {
    return this.matchesService.listOpenMatches();
  }

  @Post()
  createMatch(
    @CurrentUser() user: AuthUserPayload,
    @Body()
    body: {
      maxPlayers?: number;
      totalRounds?: number;
      gameSlug?: string;
      entryFeeCoins?: number;
      matchMode?: '1v1' | 'multiplayer';
      invitedUserId?: string;
    },
  ) {
    return this.matchesService.createMatch(user.userId, body);
  }

  @Get(':id')
  getMatch(@Param('id') id: string) {
    return this.matchesService.getMatchDetails(id);
  }

  @Post(':id/join')
  joinMatch(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.matchesService.joinMatch(user.userId, id);
  }

  @Post(':id/leave')
  leaveMatch(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.matchesService.leaveMatch(user.userId, id);
  }

  @Post(':id/answer')
  submitAnswer(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() body: { puzzleId?: string; answer: string },
  ) {
    return this.matchesService.submitAnswer({
      userId: user.userId,
      matchIdOrCode: id,
      puzzleId: body.puzzleId,
      answer: body.answer,
    });
  }
}
