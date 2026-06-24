"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUBSCRIPTION_FEATURES = void 0;
exports.SUBSCRIPTION_FEATURES = {
    free: {
        maxStorageGB: 10,
        maxVideos: 50,
        maxProducts: 100,
        customDomain: false,
        advancedAnalytics: false,
        prioritySupport: false,
        whiteLabel: false,
        apiAccess: false,
        bulkImport: false,
    },
    starter: {
        maxStorageGB: 50,
        maxVideos: 500,
        maxProducts: 1000,
        customDomain: false,
        advancedAnalytics: false,
        prioritySupport: false,
        whiteLabel: false,
        apiAccess: false,
        bulkImport: false,
    },
    growth: {
        maxStorageGB: 150,
        maxVideos: 5000,
        maxProducts: 10000,
        customDomain: true,
        advancedAnalytics: true,
        prioritySupport: true,
        whiteLabel: false,
        apiAccess: true,
        bulkImport: true,
    },
    enterprise: {
        maxStorageGB: -1,
        maxVideos: -1,
        maxProducts: -1,
        customDomain: true,
        advancedAnalytics: true,
        prioritySupport: true,
        whiteLabel: true,
        apiAccess: true,
        bulkImport: true,
    },
};
//# sourceMappingURL=subscription.types.js.map