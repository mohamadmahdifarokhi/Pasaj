"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailTemplate = exports.EmailProviderType = void 0;
var EmailProviderType;
(function (EmailProviderType) {
    EmailProviderType["SMTP"] = "smtp";
    EmailProviderType["SENDGRID"] = "sendgrid";
    EmailProviderType["MAILGUN"] = "mailgun";
    EmailProviderType["IRANIAN"] = "iranian";
})(EmailProviderType || (exports.EmailProviderType = EmailProviderType = {}));
var EmailTemplate;
(function (EmailTemplate) {
    EmailTemplate["ACCOUNT_CREATED"] = "account_created";
    EmailTemplate["VERIFICATION_COMPLETE"] = "verification_complete";
    EmailTemplate["IMPORT_COMPLETE"] = "import_complete";
    EmailTemplate["STORAGE_WARNING"] = "storage_warning";
    EmailTemplate["STORAGE_EXCEEDED"] = "storage_exceeded";
    EmailTemplate["SUBSCRIPTION_RENEWAL"] = "subscription_renewal";
    EmailTemplate["SSL_EXPIRY_WARNING"] = "ssl_expiry_warning";
    EmailTemplate["CONTENT_REMOVED"] = "content_removed";
    EmailTemplate["PASSWORD_RESET"] = "password_reset";
})(EmailTemplate || (exports.EmailTemplate = EmailTemplate = {}));
//# sourceMappingURL=email.interfaces.js.map