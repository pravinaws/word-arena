import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser, JwtAuthGuard } from '../auth/jwt.guard';
import { WalletService } from './wallet.service';

@Controller('wallet')
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  getWallet(@CurrentUser() user: AuthUserPayload) {
    return this.walletService.getWalletSummary(user.userId);
  }

  @Get('transactions')
  getTransactions(@CurrentUser() user: AuthUserPayload) {
    return this.walletService.getTransactions(user.userId);
  }

  @Get('withdrawals')
  getWithdrawals(@CurrentUser() user: AuthUserPayload) {
    return this.walletService.getMyWithdrawals(user.userId);
  }

  @Post('purchase-coins')
  purchaseCoins(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { amountInr: number },
  ) {
    return this.walletService.purchaseCoinsWithInr(user.userId, body.amountInr);
  }

  @Post('purchase-gems')
  purchaseGems(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { packId: string },
  ) {
    return this.walletService.purchaseGemsWithInr(user.userId, body.packId);
  }

  @Post('withdraw')
  requestWithdrawal(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { coins: number; payoutDestination: string },
  ) {
    return this.walletService.requestWithdrawal(
      user.userId,
      body.coins,
      body.payoutDestination,
    );
  }

  @Post('topup')
  sandboxTopUp(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { packId: string },
  ) {
    return this.walletService.sandboxTopUp(user.userId, body.packId);
  }

  @Post('convert')
  convertCurrency(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { direction: 'GEMS_TO_COINS' | 'COINS_TO_GEMS'; units: number },
  ) {
    return this.walletService.convertCurrency(user.userId, body.direction, body.units);
  }

  @Post('buy-chances')
  buyPlayChances(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { option: 'gem_1_quick' | 'gems_1' | 'gems_5' | 'coins_1' | 'coins_5' },
  ) {
    return this.walletService.buyPlayChances(user.userId, body.option);
  }

  @Post('claim-free-chance')
  claimFreeChance(@CurrentUser() user: AuthUserPayload) {
    return this.walletService.claimFreeChance(user.userId);
  }

  @Post('razorpay/create-order')
  createRazorpayOrder(
    @CurrentUser() user: AuthUserPayload,
    @Body() body: { amountInr?: number; targetType?: 'coins' | 'gems'; packId?: string },
  ) {
    return this.walletService.createRazorpayOrder(user.userId, body);
  }

  @Post('razorpay/verify')
  verifyRazorpayPayment(
    @CurrentUser() user: AuthUserPayload,
    @Body()
    body: {
      orderId: string;
      paymentId?: string;
      signature?: string;
      paymentMethod?: string;
      bankName?: string;
    },
  ) {
    return this.walletService.verifyRazorpayPayment(user.userId, body);
  }
}
