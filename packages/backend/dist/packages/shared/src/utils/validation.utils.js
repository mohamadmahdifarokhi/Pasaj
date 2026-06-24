"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidEmail = isValidEmail;
exports.isValidIranianPhone = isValidIranianPhone;
exports.isValidUsername = isValidUsername;
exports.isValidPassword = isValidPassword;
exports.sanitizeFilename = sanitizeFilename;
exports.isValidFileSize = isValidFileSize;
exports.isValidMimeType = isValidMimeType;
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}
function isValidIranianPhone(phone) {
    const phoneRegex = /^(\+98|0)?9\d{9}$/;
    return phoneRegex.test(phone.replace(/\s/g, ''));
}
function isValidUsername(username) {
    const usernameRegex = /^[a-zA-Z0-9_-]{3,30}$/;
    return usernameRegex.test(username);
}
function isValidPassword(password) {
    if (password.length < 8)
        return false;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /\d/.test(password);
    return hasUpperCase && hasLowerCase && hasNumber;
}
function sanitizeFilename(filename) {
    return filename
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/_{2,}/g, '_')
        .toLowerCase();
}
function isValidFileSize(size, maxSizeMB) {
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    return size > 0 && size <= maxSizeBytes;
}
function isValidMimeType(mimeType, allowedTypes) {
    return allowedTypes.includes(mimeType);
}
//# sourceMappingURL=validation.utils.js.map