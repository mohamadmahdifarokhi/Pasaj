import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Res,
  UseGuards,
  Request,
  ParseIntPipe,
  DefaultValuePipe,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { WalletService } from './wallet.service';
import { ZarinpalService } from './zarinpal.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoleGuard } from '../auth/guards/admin-role.guard';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaymentTransaction, PaymentTransactionDocument } from '../schemas/payment-transaction.schema';

@Controller('wallet')
export class WalletController {
  private readonly logger = new Logger(WalletController.name);

  constructor(
    private readonly walletService: WalletService,
    private readonly zarinpalService: ZarinpalService,
    @InjectModel(PaymentTransaction.name) private readonly paymentTxModel: Model<PaymentTransactionDocument>,
  ) {}

  /** GET /api/wallet — get current user's wallet */
  @Get()
  @UseGuards(JwtAuthGuard)
  async getWallet(@Request() req: any) {
    const userId = req.user.userId || req.user._id?.toString();
    const balance = await this.walletService.getBalance(userId);
    // Get full wallet info from raw collection
    const rawCol = (this.walletService as any).walletModel?.collection;
    if (rawCol) {
      const doc = await rawCol.findOne({ userId: new Types.ObjectId(userId) });
      if (doc) {
        return {
          balance: doc.balance || 0,
          totalCharged: doc.totalCharged || 0,
          totalTopUp: doc.totalTopUp || 0,
        };
      }
    }
    return { balance, totalCharged: 0, totalTopUp: 0 };
  }

  /** GET /api/wallet/transactions */
  @Get('transactions')
  @UseGuards(JwtAuthGuard)
  async getTransactions(
    @Request() req: any,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    const userId = req.user.userId || req.user._id?.toString();
    return this.walletService.getTransactions(userId, page, Math.min(limit, 100));
  }

  /** POST /api/wallet/top-up — direct top up (dev/admin) */
  @Post('top-up')
  @UseGuards(JwtAuthGuard)
  async topUp(@Request() req: any, @Body() body: { amount: number; description?: string }) {
    const userId = req.user.userId || req.user._id?.toString();
    return this.walletService.topUp(userId, body.amount, body.description);
  }

  // ─── ZarinPal Payment Gateway ─────────────────────────────────────────────

  /**
   * POST /api/wallet/topup/request — create payment request, return gateway URL
   * Body: { amount: number } (in Rials, minimum 10000)
   */
  @Post('topup/request')
  @UseGuards(JwtAuthGuard)
  async topupRequest(@Request() req: any, @Body() body: { amount: number }) {
    const userId = req.user.userId || req.user._id?.toString();
    const amount = body.amount;

    if (!amount || amount < 10000) {
      throw new BadRequestException('حداقل مبلغ شارژ ۱۰,۰۰۰ ریال است');
    }

    if (amount > 500000000) {
      throw new BadRequestException('حداکثر مبلغ شارژ ۵۰۰,۰۰۰,۰۰۰ ریال است');
    }

    const callbackUrl = `${process.env.API_URL || 'http://localhost:3001/api'}/wallet/topup/verify`;

    const { authority, gatewayUrl } = await this.zarinpalService.requestPayment(
      amount,
      'شارژ کیف پول پاساژ',
      callbackUrl,
    );

    // Store pending transaction using raw collection to avoid Mongoose 8 bugs
    const rawCol = this.paymentTxModel.collection;
    await rawCol.insertOne({
      userId: new Types.ObjectId(userId),
      authority,
      amount,
      status: 'pending',
      description: 'شارژ کیف پول از درگاه زرین‌پال',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.logger.log(`Payment request created: user=${userId}, amount=${amount}, authority=${authority}`);

    return { gatewayUrl, authority };
  }

  /**
   * GET /api/wallet/topup/verify — callback from ZarinPal after payment
   * Query: Authority, Status
   * Redirects to frontend wallet page with status
   */
  @Get('topup/verify')
  async topupVerify(
    @Query('Authority') authority: string,
    @Query('Status') status: string,
    @Res() res: Response,
  ) {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const rawCol = this.paymentTxModel.collection;

    // Find the pending transaction
    const tx = await rawCol.findOne({ authority, status: 'pending' });

    if (!tx) {
      this.logger.warn(`Payment verify: no pending transaction found for authority=${authority}`);
      return res.redirect(`${frontendUrl}/dashboard/wallet?status=failed&reason=not_found`);
    }

    // If user cancelled
    if (status !== 'OK') {
      await rawCol.updateOne(
        { _id: tx._id },
        { $set: { status: 'failed', updatedAt: new Date() } },
      );
      this.logger.log(`Payment cancelled by user: authority=${authority}`);
      return res.redirect(`${frontendUrl}/dashboard/wallet?status=failed&reason=cancelled`);
    }

    // Verify with ZarinPal
    try {
      const { refId, cardPan } = await this.zarinpalService.verifyPayment(authority, tx.amount);

      // Mark transaction as successful
      await rawCol.updateOne(
        { _id: tx._id },
        { $set: { status: 'success', refId, cardPan, updatedAt: new Date() } },
      );

      // Credit the wallet
      const userId = tx.userId.toString();
      await this.walletService.topUp(userId, tx.amount, 'شارژ از درگاه زرین‌پال');

      this.logger.log(`Payment successful: user=${userId}, amount=${tx.amount}, refId=${refId}`);
      return res.redirect(`${frontendUrl}/dashboard/wallet?status=success&amount=${tx.amount}&refId=${refId}`);
    } catch (err: any) {
      // Mark as failed
      await rawCol.updateOne(
        { _id: tx._id },
        { $set: { status: 'failed', updatedAt: new Date() } },
      );
      this.logger.error(`Payment verification failed: authority=${authority}, error=${err.message}`);
      return res.redirect(`${frontendUrl}/dashboard/wallet?status=failed&reason=verify_failed`);
    }
  }

  // ─── Utility endpoints ────────────────────────────────────────────────────

  /** GET /api/wallet/preview-cost?sizeBytes=... */
  @Get('preview-cost')
  @UseGuards(JwtAuthGuard)
  async previewCost(@Query('sizeBytes', ParseIntPipe) sizeBytes: number) {
    return this.walletService.previewCost(sizeBytes);
  }

  /** GET /api/wallet/pricing — get current pricing config */
  @Get('pricing')
  @UseGuards(JwtAuthGuard)
  async getPricing() {
    return this.walletService.getPricingConfig();
  }

  // ─── Admin endpoints ──────────────────────────────────────────────────────

  /** POST /api/wallet/admin/pricing — admin updates pricing config */
  @Post('admin/pricing')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  async updatePricing(@Body() body: any) {
    return this.walletService.updatePricingConfig(body);
  }
}
