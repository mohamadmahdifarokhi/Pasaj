"use strict";
var EmailService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const email_service_1 = require("../email/email.service");
let EmailService = EmailService_1 = class EmailService {
    configService;
    coreEmailService;
    logger = new common_1.Logger(EmailService_1.name);
    constructor(configService, coreEmailService) {
        this.configService = configService;
        this.coreEmailService = coreEmailService;
    }
    async sendConfirmationEmail(email, username) {
        const result = await this.coreEmailService.sendConfirmationEmail(email, username);
        if (!result.accepted) {
            this.logger.error(`Failed to send confirmation email to ${email}: ${result.error}`);
        }
        else {
            this.logger.log(`Confirmation email sent to ${email} (messageId=${result.messageId})`);
        }
    }
    async sendPasswordResetEmail(email, resetToken) {
        const frontendUrl = this.configService.get('FRONTEND_URL') ?? 'http://localhost:3000';
        const resetUrl = `${frontendUrl}/auth/reset-password?token=${resetToken}`;
        const result = await this.coreEmailService.sendPasswordResetEmail(email, resetUrl);
        if (!result.accepted) {
            this.logger.error(`Failed to send password reset email to ${email}: ${result.error}`);
            throw new Error(`Failed to send password reset email: ${result.error}`);
        }
        else {
            this.logger.log(`Password reset email sent to ${email} (messageId=${result.messageId})`);
        }
    }
};
exports.EmailService = EmailService;
exports.EmailService = EmailService = EmailService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__metadata("design:paramtypes", [config_1.ConfigService,
        email_service_1.EmailService])
], EmailService);
//# sourceMappingURL=email.service.js.map