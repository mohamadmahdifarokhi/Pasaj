"use strict";
var AnalyticsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const bull_1 = require("@nestjs/bull");
const analytics_event_schema_1 = require("../schemas/analytics-event.schema");
let AnalyticsService = AnalyticsService_1 = class AnalyticsService {
    eventModel;
    analyticsQueue;
    logger = new common_1.Logger(AnalyticsService_1.name);
    constructor(eventModel, analyticsQueue) {
        this.eventModel = eventModel;
        this.analyticsQueue = analyticsQueue;
    }
    async track(dto) {
        await this.analyticsQueue.add('track', dto, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 1000 },
            removeOnComplete: true,
            removeOnFail: false,
        });
        this.logger.debug(`Queued ${dto.type} event for user ${dto.userId}`);
    }
    async persistEvent(dto) {
        await this.eventModel.create({
            type: dto.type,
            userId: new mongoose_2.Types.ObjectId(dto.userId),
            contentId: dto.contentId ? new mongoose_2.Types.ObjectId(dto.contentId) : undefined,
            productId: dto.productId ? new mongoose_2.Types.ObjectId(dto.productId) : undefined,
            sessionId: dto.sessionId,
            metadata: dto.metadata,
            timestamp: new Date(),
        });
    }
    async getSummary(userId, days = 30) {
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const pipeline = [
            {
                $match: {
                    userId: new mongoose_2.Types.ObjectId(userId),
                    timestamp: { $gte: since },
                },
            },
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 },
                    uniqueSessions: { $addToSet: '$sessionId' },
                },
            },
        ];
        const results = await this.eventModel.aggregate(pipeline);
        const counts = {};
        const uniqueCounts = {};
        for (const r of results) {
            counts[r._id] = r.count;
            uniqueCounts[r._id] = r.uniqueSessions.length;
        }
        const totalViews = counts['view'] ?? 0;
        const uniqueViews = uniqueCounts['view'] ?? 0;
        const totalClicks = counts['click'] ?? 0;
        const productClicks = counts['product_click'] ?? 0;
        const totalShares = counts['share'] ?? 0;
        const totalSaves = counts['save'] ?? 0;
        const engagementRate = totalViews > 0
            ? (totalClicks + productClicks + totalShares + totalSaves) / totalViews
            : 0;
        return {
            totalViews,
            uniqueViews,
            totalClicks,
            totalShares,
            totalSaves,
            productClicks,
            engagementRate: Math.round(engagementRate * 10000) / 10000,
        };
    }
    async getDailyStats(userId, days = 30) {
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const pipeline = [
            {
                $match: {
                    userId: new mongoose_2.Types.ObjectId(userId),
                    timestamp: { $gte: since },
                },
            },
            {
                $group: {
                    _id: {
                        date: {
                            $dateToString: { format: '%Y-%m-%d', date: '$timestamp' },
                        },
                        type: '$type',
                    },
                    count: { $sum: 1 },
                    uniqueSessions: { $addToSet: '$sessionId' },
                },
            },
            { $sort: { '_id.date': 1 } },
        ];
        const results = await this.eventModel.aggregate(pipeline);
        const dayMap = new Map();
        for (const r of results) {
            const date = r._id.date;
            if (!dayMap.has(date)) {
                dayMap.set(date, { date, views: 0, uniqueViews: 0, engagements: 0 });
            }
            const day = dayMap.get(date);
            if (r._id.type === 'view') {
                day.views += r.count;
                day.uniqueViews += r.uniqueSessions.length;
            }
            else {
                day.engagements += r.count;
            }
        }
        return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    }
    async getTopContent(userId, days = 30, limit = 10) {
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const pipeline = [
            {
                $match: {
                    userId: new mongoose_2.Types.ObjectId(userId),
                    contentId: { $exists: true, $ne: null },
                    timestamp: { $gte: since },
                },
            },
            {
                $group: {
                    _id: { contentId: '$contentId', type: '$type' },
                    count: { $sum: 1 },
                    uniqueSessions: { $addToSet: '$sessionId' },
                },
            },
            {
                $group: {
                    _id: '$_id.contentId',
                    metrics: {
                        $push: {
                            type: '$_id.type',
                            count: '$count',
                            uniqueCount: { $size: '$uniqueSessions' },
                        },
                    },
                },
            },
            { $sort: { _id: -1 } },
            { $limit: limit * 3 },
        ];
        const results = await this.eventModel.aggregate(pipeline);
        const performances = results.map((r) => {
            const metricsMap = {};
            for (const m of r.metrics) {
                metricsMap[m.type] = m;
            }
            const views = metricsMap['view']?.count ?? 0;
            const uniqueViews = metricsMap['view']?.uniqueCount ?? 0;
            const productClicks = metricsMap['product_click']?.count ?? 0;
            const shares = metricsMap['share']?.count ?? 0;
            const saves = metricsMap['save']?.count ?? 0;
            const ctr = views > 0 ? productClicks / views : 0;
            return {
                contentId: r._id.toString(),
                views,
                uniqueViews,
                productClicks,
                shares,
                saves,
                ctr: Math.round(ctr * 10000) / 10000,
            };
        });
        return performances.sort((a, b) => b.views - a.views).slice(0, limit);
    }
    async getTrafficSources(userId, days = 30) {
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const pipeline = [
            {
                $match: {
                    userId: new mongoose_2.Types.ObjectId(userId),
                    type: 'view',
                    timestamp: { $gte: since },
                },
            },
            {
                $addFields: {
                    source: {
                        $switch: {
                            branches: [
                                {
                                    case: {
                                        $or: [
                                            { $eq: ['$metadata.referrer', null] },
                                            { $eq: ['$metadata.referrer', ''] },
                                            { $not: ['$metadata.referrer'] },
                                        ],
                                    },
                                    then: 'direct',
                                },
                                {
                                    case: { $regexMatch: { input: '$metadata.referrer', regex: /instagram\.com/i } },
                                    then: 'instagram',
                                },
                                {
                                    case: { $regexMatch: { input: '$metadata.referrer', regex: /t\.me|telegram/i } },
                                    then: 'telegram',
                                },
                                {
                                    case: { $regexMatch: { input: '$metadata.referrer', regex: /google\./i } },
                                    then: 'google',
                                },
                            ],
                            default: 'other',
                        },
                    },
                },
            },
            { $group: { _id: '$source', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
        ];
        const results = await this.eventModel.aggregate(pipeline);
        const total = results.reduce((sum, r) => sum + r.count, 0);
        return results.map((r) => ({
            source: r._id,
            count: r.count,
            percentage: total > 0 ? Math.round((r.count / total) * 10000) / 100 : 0,
        }));
    }
    async getGeoDistribution(userId, days = 30, limit = 20) {
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const pipeline = [
            {
                $match: {
                    userId: new mongoose_2.Types.ObjectId(userId),
                    type: 'view',
                    timestamp: { $gte: since },
                    'metadata.country': { $exists: true, $ne: null },
                },
            },
            {
                $group: {
                    _id: { country: '$metadata.country', city: '$metadata.city' },
                    count: { $sum: 1 },
                },
            },
            { $sort: { count: -1 } },
            { $limit: limit },
        ];
        const results = await this.eventModel.aggregate(pipeline);
        return results.map((r) => ({
            country: r._id.country,
            city: r._id.city,
            count: r.count,
        }));
    }
    async exportCsv(userId, from, to) {
        const events = await this.eventModel
            .find({
            userId: new mongoose_2.Types.ObjectId(userId),
            timestamp: { $gte: from, $lte: to },
        })
            .sort({ timestamp: -1 })
            .limit(10000)
            .lean();
        const headers = ['timestamp', 'type', 'contentId', 'productId', 'device', 'country', 'city', 'referrer'];
        const rows = events.map((e) => [
            e.timestamp.toISOString(),
            e.type,
            e.contentId?.toString() ?? '',
            e.productId?.toString() ?? '',
            e.metadata.device,
            e.metadata.country ?? '',
            e.metadata.city ?? '',
            e.metadata.referrer ?? '',
        ]);
        return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }
    extractMetadata(req) {
        const userAgent = req.headers['user-agent'] ?? '';
        const ipAddress = req.headers['x-forwarded-for']?.split(',')[0]?.trim() ??
            req.socket?.remoteAddress ??
            '0.0.0.0';
        return {
            ipAddress,
            userAgent,
            referrer: req.headers['referer'],
            device: this.detectDevice(userAgent),
            browser: this.detectBrowser(userAgent),
            os: this.detectOs(userAgent),
        };
    }
    detectDevice(userAgent) {
        const ua = userAgent.toLowerCase();
        if (/tablet|ipad/.test(ua))
            return 'tablet';
        if (/mobile|android|iphone/.test(ua))
            return 'mobile';
        return 'desktop';
    }
    detectBrowser(userAgent) {
        if (/chrome/i.test(userAgent) && !/chromium/i.test(userAgent))
            return 'Chrome';
        if (/firefox/i.test(userAgent))
            return 'Firefox';
        if (/safari/i.test(userAgent) && !/chrome/i.test(userAgent))
            return 'Safari';
        if (/edg/i.test(userAgent))
            return 'Edge';
        return 'Other';
    }
    detectOs(userAgent) {
        if (/windows/i.test(userAgent))
            return 'Windows';
        if (/mac os/i.test(userAgent) && !/iphone|ipad/i.test(userAgent))
            return 'macOS';
        if (/iphone|ipad/i.test(userAgent))
            return 'iOS';
        if (/android/i.test(userAgent))
            return 'Android';
        if (/linux/i.test(userAgent))
            return 'Linux';
        return 'Other';
    }
};
exports.AnalyticsService = AnalyticsService;
exports.AnalyticsService = AnalyticsService = AnalyticsService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)(),
    tslib_1.__param(0, (0, mongoose_1.InjectModel)(analytics_event_schema_1.AnalyticsEvent.name)),
    tslib_1.__param(1, (0, bull_1.InjectQueue)('analytics-events')),
    tslib_1.__metadata("design:paramtypes", [mongoose_2.Model, Object])
], AnalyticsService);
//# sourceMappingURL=analytics.service.js.map