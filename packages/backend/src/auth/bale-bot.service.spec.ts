/**
 * BaleBotService unit tests
 *
 * Covers webhook-secret validation and the code-matching flow against a
 * mocked verification model. sendMessage is a no-op when no bot token is set.
 */

import { BaleBotService } from './bale-bot.service';

function makeConfig(overrides: Record<string, any> = {}) {
  const defaults: Record<string, any> = {
    'bale.botToken': '',
    'bale.webhookSecret': '',
    'bale.apiBase': 'https://tapi.bale.ai',
  };
  return {
    get: (key: string) => (key in overrides ? overrides[key] : defaults[key]),
  } as any;
}

describe('BaleBotService', () => {
  describe('validateWebhookSecret', () => {
    it('passes when no secret configured', () => {
      const svc = new BaleBotService(makeConfig(), {} as any);
      expect(svc.validateWebhookSecret(undefined)).toBe(true);
    });

    it('requires exact match when secret configured', () => {
      const svc = new BaleBotService(makeConfig({ 'bale.webhookSecret': 's3cret' }), {} as any);
      expect(svc.validateWebhookSecret('s3cret')).toBe(true);
      expect(svc.validateWebhookSecret('wrong')).toBe(false);
      expect(svc.validateWebhookSecret(undefined)).toBe(false);
    });
  });

  describe('handleUpdate', () => {
    it('ignores updates without text', async () => {
      const svc = new BaleBotService(makeConfig(), { findOne: jest.fn() } as any);
      const res = await svc.handleUpdate({});
      expect(res.matched).toBe(false);
    });

    it('matches an 8-char code and marks the request bot-received', async () => {
      const save = jest.fn().mockResolvedValue(undefined);
      const request: any = {
        _id: 'req1',
        method: 'manual_review',
        status: 'pending',
        attempts: [],
        expiresAt: new Date(Date.now() + 60000),
        save,
      };
      const exec = jest.fn().mockResolvedValue(request);
      const sort = jest.fn(() => ({ exec }));
      const findOne = jest.fn(() => ({ sort }));
      const model = { findOne } as any;

      const svc = new BaleBotService(makeConfig(), model);
      const res = await svc.handleUpdate({
        message: { text: 'سلام کد من ABCD2345 است', from: { id: 555 }, chat: { id: 555 } },
      });

      expect(res.matched).toBe(true);
      expect(findOne).toHaveBeenCalledWith(
        expect.objectContaining({ platform: 'bale', verificationCode: 'ABCD2345' }),
      );
      expect(request.botReceivedAt).toBeInstanceOf(Date);
      expect(request.botSenderId).toBe('555');
      expect(request.status).toBe('in_progress');
      expect(save).toHaveBeenCalled();
    });

    it('does not match when no pending request exists', async () => {
      const exec = jest.fn().mockResolvedValue(null);
      const sort = jest.fn(() => ({ exec }));
      const findOne = jest.fn(() => ({ sort }));
      const svc = new BaleBotService(makeConfig(), { findOne } as any);

      const res = await svc.handleUpdate({
        message: { text: 'ZZZZ2345', from: { id: 1 }, chat: { id: 1 } },
      });
      expect(res.matched).toBe(false);
    });

    it('rejects an expired code', async () => {
      const request: any = {
        _id: 'req2',
        method: 'manual_review',
        status: 'pending',
        attempts: [],
        expiresAt: new Date(Date.now() - 1000),
        save: jest.fn(),
      };
      const exec = jest.fn().mockResolvedValue(request);
      const sort = jest.fn(() => ({ exec }));
      const findOne = jest.fn(() => ({ sort }));
      const svc = new BaleBotService(makeConfig(), { findOne } as any);

      const res = await svc.handleUpdate({
        message: { text: 'ABCD2345', from: { id: 2 }, chat: { id: 2 } },
      });
      expect(res.matched).toBe(false);
      expect(request.save).not.toHaveBeenCalled();
    });
  });
});
