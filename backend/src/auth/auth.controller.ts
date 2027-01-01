import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from './jwt.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('check-availability')
  checkAvailability(
    @Query('username') username?: string,
    @Query('email') email?: string,
  ) {
    return this.authService.checkAvailability(username, email);
  }

  @Post('register')
  register(
    @Body()
    body: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
      referralCode?: string;
    },
  ) {
    return this.authService.register(body);
  }

  @Post('login')
  login(
    @Body()
    body: {
      emailOrUsername?: string;
      email?: string;
      password: string;
    },
  ) {
    return this.authService.login(body);
  }

  @Post('forgot-password')
  forgotPassword(@Body() body: { email: string }) {
    return this.authService.forgotPassword(body.email);
  }

  @Post('update-password')
  @UseGuards(JwtAuthGuard)
  updatePassword(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { newPassword: string },
  ) {
    return this.authService.updatePassword(user.userId, body.newPassword);
  }

  /**
   * Silently renews a valid player session token so mobile sessions stay active until explicit logout.
   */
  @Post('refresh')
  @UseGuards(JwtAuthGuard)
  refreshSession(@CurrentUser() user: AuthUserPayload) {
    return this.authService.refreshSession(user.userId);
  }
}
