"use strict";
var ZarinpalService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZarinpalService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const axios_1 = tslib_1.__importDefault(require("axios"));
let ZarinpalService = ZarinpalService_1 = class ZarinpalService {
    config;
    logger = new common_1.Logger(ZarinpalService_1.name);
    constructor(config) {
        this.config = config;
    }
    get merchantId() {
        return this.config.get('ZARINPAL_MERCHANT_ID') || 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx';
    }
    get isSandbox() {
        const val = this.config.get('ZARINPAL_SANDBOX');
        return val !== 'false';
    }
    get baseUrl() {
        return this.isSandbox
            ? 'https://sandbox.zarinpal.com/pg/v4/payment'
            : 'https://api.zarinpal.com/pg/v4/payment';
    }
    get gatewayBase() {
        return this.isSandbox
            ? 'https://sandbox.zarinpal.com/pg/StartPay'
            : 'https://www.zarinpal.com/pg/StartPay';
    }
    async requestPayment(amount, description, callbackUrl, email, mobile) {
        this.logger.log(`Requesting payment: ${amount} IRR — ${description} (sandbox: ${this.isSandbox})`);
        if (this.isSandbox) {
            const fakeAuthority = 'SANDBOX_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
            const gatewayUrl = `${callbackUrl}?Authority=${fakeAuthority}&Status=OK`;
            this.logger.log(`[SANDBOX] Simulated payment: authority=${fakeAuthority}`);
            return { authority: fakeAuthority, gatewayUrl };
        }
        try {
            const res = await axios_1.default.post(`${this.baseUrl}/request.json`, {
                merchant_id: this.merchantId,
                amount,
                description,
                callback_url: callbackUrl,
                metadata: {
                    email: email || undefined,
                    mobile: mobile || undefined,
                },
            }, { timeout: 15000 });
            const data = res.data?.data;
            if (!data?.authority || data?.code !== 100) {
                const errCode = data?.code || res.data?.errors?.code || 'unknown';
                throw new Error(`ZarinPal error code: ${errCode}`);
            }
            const authority = data.authority;
            const gatewayUrl = `${this.gatewayBase}/${authority}`;
            this.logger.log(`Payment requested: authority=${authority}`);
            return { authority, gatewayUrl };
        }
        catch (err) {
            this.logger.error(`ZarinPal request failed: ${err.message}`);
            throw new Error(`خطا در اتصال به درگاه پرداخت: ${err.message}`);
        }
    }
    async verifyPayment(authority, amount) {
        this.logger.log(`Verifying payment: authority=${authority}, amount=${amount}`);
        if (this.isSandbox || authority.startsWith('SANDBOX_')) {
            const fakeRefId = Math.floor(Math.random() * 900000000) + 100000000;
            this.logger.log(`[SANDBOX] Payment verified: refId=${fakeRefId}`);
            return { refId: fakeRefId, cardPan: '6219-****-****-3456' };
        }
        try {
            const res = await axios_1.default.post(`${this.baseUrl}/verify.json`, {
                merchant_id: this.merchantId,
                authority,
                amount,
            }, { timeout: 15000 });
            const data = res.data?.data;
            if (!data || (data.code !== 100 && data.code !== 101)) {
                const errCode = data?.code || res.data?.errors?.code || 'unknown';
                throw new Error(`Verification failed: code ${errCode}`);
            }
            const refId = data.ref_id;
            const cardPan = data.card_pan || '';
            this.logger.log(`Payment verified: refId=${refId}, cardPan=${cardPan}`);
            return { refId, cardPan };
        }
        catch (err) {
            this.logger.error(`ZarinPal verify failed: ${err.message}`);
            throw new Error(`خطا در تایید پرداخت: ${err.message}`);
        }
    }
};
exports.ZarinpalService = ZarinpalService;
exports.ZarinpalService = ZarinpalService = ZarinpalService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService])
], ZarinpalService);
//# sourceMappingURL=zarinpal.service.js.map