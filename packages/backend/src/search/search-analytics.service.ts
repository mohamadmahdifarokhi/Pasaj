import { Injectable, Logger } from '@nestjs/common';

/**
 * A search event stored in memory (for development) or a database in production.
 */
interface SearchEvent {
  query: string;
  type: string;
  totalHits: number;
  processingTimeMs: number;
  timestamp: Date;
}

/**
 * A click event stored in memory.
 */
interface ClickEvent {
  query: string;
  resultId: string;
  resultType: 'content' | 'product';
  position: number;
  timestamp: Date;
}

/**
 * SearchAnalyticsService
 *
 * Tracks search queries, result click-through rates, popular terms,
 * and zero-result queries.
 *
 * In production this should write to MongoDB (with a 90-day TTL index)
 * and buffer writes in Redis. For this implementation we use an in-process
 * ring buffer so the service is fully functional without extra infrastructure.
 *
 * Requirements: 7.2 (Task 13.9)
 */
@Injectable()
export class SearchAnalyticsService {
  private readonly logger = new Logger(SearchAnalyticsService.name);

  /** In-memory ring buffer: last 10 000 search events */
  private readonly searchEvents: SearchEvent[] = [];
  /** In-memory ring buffer: last 10 000 click events */
  private readonly clickEvents: ClickEvent[] = [];

  private readonly MAX_EVENTS = 10_000;

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Record a search query with its result count and latency.
   */
  async recordSearch(params: {
    query: string;
    type: string;
    totalHits: number;
    processingTimeMs: number;
  }): Promise<void> {
    const event: SearchEvent = {
      ...params,
      timestamp: new Date(),
    };

    this.append(this.searchEvents, event);
    this.logger.debug(
      `Search recorded: "${params.query}" → ${params.totalHits} hits in ${params.processingTimeMs}ms`,
    );
  }

  /**
   * Record a click on a specific search result.
   */
  async recordClick(params: {
    query: string;
    resultId: string;
    resultType: 'content' | 'product';
    position: number;
  }): Promise<void> {
    const event: ClickEvent = {
      ...params,
      timestamp: new Date(),
    };

    this.append(this.clickEvents, event);
    this.logger.debug(
      `Click recorded: "${params.query}" → ${params.resultType}:${params.resultId} at position ${params.position}`,
    );
  }

  /**
   * Return aggregated analytics for the given number of past days.
   *
   * Returns:
   *   - topQueries:         most-searched terms
   *   - zeroResultQueries:  searches that returned no results
   *   - clickThroughRate:   fraction of searches followed by a click
   *   - avgProcessingTimeMs average search latency
   *   - totalSearches:      total number of searches in the period
   */
  async getAnalytics(days: number = 7): Promise<{
    period: { days: number; from: Date; to: Date };
    totalSearches: number;
    avgProcessingTimeMs: number;
    topQueries: { query: string; count: number; avgHits: number }[];
    zeroResultQueries: { query: string; count: number }[];
    clickThroughRate: number;
    topClickedResults: { resultId: string; resultType: string; count: number }[];
  }> {
    const now = new Date();
    const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

    const recentSearches = this.searchEvents.filter(
      (e) => e.timestamp >= cutoff,
    );
    const recentClicks = this.clickEvents.filter((e) => e.timestamp >= cutoff);

    // ── Top queries ──────────────────────────────────────────────────────────
    const queryCounts = new Map<
      string,
      { count: number; totalHits: number }
    >();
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

    // ── Zero-result queries ───────────────────────────────────────────────────
    const zeroCounts = new Map<string, number>();
    for (const ev of recentSearches.filter((e) => e.totalHits === 0)) {
      const key = ev.query.trim().toLowerCase();
      zeroCounts.set(key, (zeroCounts.get(key) ?? 0) + 1);
    }
    const zeroResultQueries = Array.from(zeroCounts.entries())
      .map(([query, count]) => ({ query, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    // ── Click-through rate ───────────────────────────────────────────────────
    // Unique (query, session) pairs that were clicked / total searches
    const totalSearches = recentSearches.length;
    const clickedQueries = new Set(recentClicks.map((e) => e.query.trim().toLowerCase()));
    const searchedQueries = new Set(recentSearches.map((e) => e.query.trim().toLowerCase()));
    const clickThroughRate =
      searchedQueries.size > 0
        ? clickedQueries.size / searchedQueries.size
        : 0;

    // ── Top clicked results ──────────────────────────────────────────────────
    const clickCounts = new Map<string, { resultType: string; count: number }>();
    for (const ev of recentClicks) {
      const cur = clickCounts.get(ev.resultId) ?? { resultType: ev.resultType, count: 0 };
      clickCounts.set(ev.resultId, { ...cur, count: cur.count + 1 });
    }
    const topClickedResults = Array.from(clickCounts.entries())
      .map(([resultId, stats]) => ({ resultId, ...stats }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // ── Avg processing time ──────────────────────────────────────────────────
    const avgProcessingTimeMs =
      totalSearches > 0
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

  // ─── Private helpers ────────────────────────────────────────────────────────

  private append<T>(buffer: T[], item: T): void {
    buffer.push(item);
    if (buffer.length > this.MAX_EVENTS) {
      buffer.splice(0, buffer.length - this.MAX_EVENTS);
    }
  }
}
