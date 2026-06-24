"use strict";
var SearchAnalyticsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SearchAnalyticsService = void 0;
const tslib_1 = require("tslib");
const common_1 = require("@nestjs/common");
let SearchAnalyticsService = SearchAnalyticsService_1 = class SearchAnalyticsService {
    logger = new common_1.Logger(SearchAnalyticsService_1.name);
    searchEvents = [];
    clickEvents = [];
    MAX_EVENTS = 10_000;
    async recordSearch(params) {
        const event = {
            ...params,
            timestamp: new Date(),
        };
        this.append(this.searchEvents, event);
        this.logger.debug(`Search recorded: "${params.query}" → ${params.totalHits} hits in ${params.processingTimeMs}ms`);
    }
    async recordClick(params) {
        const event = {
            ...params,
            timestamp: new Date(),
        };
        this.append(this.clickEvents, event);
        this.logger.debug(`Click recorded: "${params.query}" → ${params.resultType}:${params.resultId} at position ${params.position}`);
    }
    async getAnalytics(days = 7) {
        const now = new Date();
        const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
        const recentSearches = this.searchEvents.filter((e) => e.timestamp >= cutoff);
        const recentClicks = this.clickEvents.filter((e) => e.timestamp >= cutoff);
        const queryCounts = new Map();
        for (const ev of recentSearches) {
            const key = ev.query.trim().toLowerCase();
            const cur = queryCounts.get(key) ?? { count: 0, totalHits: 0 };
            queryCounts.set(key, {
                count: cur.count + 1,
                totalHits: cur.totalHits + ev.totalHits,
            });
        }
        const topQueries = Array.from(queryCounts.entries())
            .map(([query, stats]) => ({
            query,
            count: stats.count,
            avgHits: stats.totalHits / stats.count,
        }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 20);
        const zeroCounts = new Map();
        for (const ev of recentSearches.filter((e) => e.totalHits === 0)) {
            const key = ev.query.trim().toLowerCase();
            zeroCounts.set(key, (zeroCounts.get(key) ?? 0) + 1);
        }
        const zeroResultQueries = Array.from(zeroCounts.entries())
            .map(([query, count]) => ({ query, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 20);
        const totalSearches = recentSearches.length;
        const clickedQueries = new Set(recentClicks.map((e) => e.query.trim().toLowerCase()));
        const searchedQueries = new Set(recentSearches.map((e) => e.query.trim().toLowerCase()));
        const clickThroughRate = searchedQueries.size > 0
            ? clickedQueries.size / searchedQueries.size
            : 0;
        const clickCounts = new Map();
        for (const ev of recentClicks) {
            const cur = clickCounts.get(ev.resultId) ?? { resultType: ev.resultType, count: 0 };
            clickCounts.set(ev.resultId, { ...cur, count: cur.count + 1 });
        }
        const topClickedResults = Array.from(clickCounts.entries())
            .map(([resultId, stats]) => ({ resultId, ...stats }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);
        const avgProcessingTimeMs = totalSearches > 0
            ? recentSearches.reduce((sum, e) => sum + e.processingTimeMs, 0) /
                totalSearches
            : 0;
        return {
            period: { days, from: cutoff, to: now },
            totalSearches,
            avgProcessingTimeMs: Math.round(avgProcessingTimeMs),
            topQueries,
            zeroResultQueries,
            clickThroughRate: Math.round(clickThroughRate * 10000) / 10000,
            topClickedResults,
        };
    }
    append(buffer, item) {
        buffer.push(item);
        if (buffer.length > this.MAX_EVENTS) {
            buffer.splice(0, buffer.length - this.MAX_EVENTS);
        }
    }
};
exports.SearchAnalyticsService = SearchAnalyticsService;
exports.SearchAnalyticsService = SearchAnalyticsService = SearchAnalyticsService_1 = tslib_1.__decorate([
    (0, common_1.Injectable)()
], SearchAnalyticsService);
//# sourceMappingURL=search-analytics.service.js.map