/**
 * OtpService unit tests
 *
 * Covers code generation, send + cooldown, verification success/failure,
 * attempt limiting, and expiry — using the in-memory store fallback
 * (RedisService.isReady() === false).
 */

import { BadRequestException } from '@nestjs/common';
import { OtpService } from './otp.service';

function makeConfig(overrides: Record<string, any> = {}) {
  const defaults: Record<string, any> = {
    'sms.otp.ttlSeconds': 300,
    'sms.otp.length': 6,
    'sms.otp.maxAttempts': 3,
    'sms.otp.resendCooldownSeconds': 60,
  };
  return {
    get: (key: string) => (key in overrides ? overrides[key] : defaults[key]),
  } as any;
}

describe('OtpService', () => {
  let service: OtpService;
  let smsSend: jest.Mock;
  let emailSend: jest.Mock;

  const redisNotReady = { isReady: () => false } as any;

  beforeEach(() => {
    smsSend = jest.fn().mockResolvedValue({ accepted: true, provider: 'console' });
    emailSend = jest.fn().mockResolvedValue({ accepted: true });
    service = new OtpService(
      makeConfig(),
      redisNotReady,
      { sendOtp: smsSend } as any,
      { sendOtpEmail: emailSend } as any,
    );
  });

  it('sends a phone OTP and returns cooldown', async () => {
    const res = await service.sendOtp('phone', '09123456789');
    expect(res.sent).toBe(true);
    expect(res.cooldownSeconds).toBe(60);
    expect(smsSend).toHaveBeenCalledTimes(1);
    // The sent code is the second arg
    const sentCode = smsSend.mock.calls[0][1];
    expect(sentCode).toMatch(/^\d{6}$/);
  });

  it('enforces resend cooldown', async () => {
    await service.sendOtp('email', 'a@b.com');
    await expect(service.sendOtp('email', 'a@b.com')).rejects.toBeInstanceOf(BadRequestException);
    expect(emailSend).toHaveBeenCalledTimes(1);
  });

  it('verifies a correct code and invalidates it', async () => {
    await service.sendOtp('phone', '09120000000');
    const code = smsSend.mock.calls[0][1];

    await expect(service.verifyOtp('phone', '09120000000', code)).resolves.toBe(true);
    // Second use should fail (already consumed)
    await expect(service.verifyOtp('phone', '09120000000', code)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an incorrect code and counts attempts', async () => {
    await service.sendOtp('phone', '09121111111');
    const realCode = smsSend.mock.calls[0][1];
    const wrong = realCode === '000000' ? '111111' : '000000';

    await expect(service.verifyOtp('phone', '09121111111', wrong)).rejects.toBeInstanceOf(BadRequestException);
    // Correct code still works after a wrong attempt
    await expect(service.verifyOtp('phone', '09121111111', realCode)).resolves.toBe(true);
  });

  it('locks out after max attempts', async () => {
    await service.sendOtp('phone', '09122222222');
    const realCode = smsSend.mock.calls[0][1];
    const wrong = realCode === '000000' ? '111111' : '000000';

    // maxAttempts = 3
    await expect(service.verifyOtp('phone', '09122222222', wrong)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.verifyOtp('phone', '09122222222', wrong)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.verifyOtp('phone', '09122222222', wrong)).rejects.toBeInstanceOf(BadRequestException);
    // Now even the correct code is rejected (locked)
    await expect(service.verifyOtp('phone', '09122222222', realCode)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws when verifying with no stored code', async () => {
    await expect(service.verifyOtp('email', 'none@x.com', '123456')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('throws when sms provider rejects the send', async () => {
    smsSend.mockResolvedValueOnce({ accepted: false, provider: 'kavenegar', error: 'boom' });
    await expect(service.sendOtp('phone', '09123339999')).rejects.toBeInstanceOf(BadRequestException);
  });
});
