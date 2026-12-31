import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import { CrosswordService } from './crossword.service';
import { CrosswordGateway } from './crossword.gateway';

@Controller('crossword')
@UseGuards(JwtAuthGuard)
export class CrosswordController {
  constructor(
    private readonly crosswordService: CrosswordService,
    private readonly crosswordGateway: CrosswordGateway,
  ) {}

  @Get('lobbies')
  searchLobbies(@Query('q') q?: string) {
    return this.crosswordGateway.getLiveLobbies(q);
  }

  @Get('levels')
  listLevels() {
    return this.crosswordService.listLevels();
  }

  @Get('level/:level')
  getLevel(@Param('level') level: string) {
    return this.crosswordService.getClientLevelBoard(Number(level) || 1);
  }

  @Post(':puzzleId/check-word')
  checkWord(
    @Param('puzzleId') puzzleId: string,
    @Body() body: { wordId: string; letters: string },
  ) {
    return this.crosswordService.checkWord(puzzleId, body.wordId, body.letters);
  }

  @Post(':puzzleId/hint')
  getHint(
    @CurrentUser() user: AuthUserPayload,
    @Param('puzzleId') puzzleId: string,
    @Body()
    body: {
      type: 'reveal_letter' | 'explain_clue' | 'highlight_intersection';
      wordId?: string;
      filledCells?: Record<string, string>;
    },
  ) {
    return this.crosswordService.getHint(user.userId, puzzleId, body);
  }

  @Post(':puzzleId/submit')
  submitSolo(
    @CurrentUser() user: AuthUserPayload,
    @Param('puzzleId') puzzleId: string,
    @Body() body: { cells: Record<string, string> },
  ) {
    return this.crosswordService.submitSoloCrossword(user.userId, puzzleId, body.cells || {});
  }
}
