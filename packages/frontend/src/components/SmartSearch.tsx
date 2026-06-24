'use client';

import Image from 'next/image';
import { useState, useEffect, useRef, useCallback } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface SearchResult {
  id: string;
  type: 'content' | 'product';
  title?: string;
  name?: string;
  description?: string;
  thumbnail?: string;
  image?: string;
  price?: number;
  category?: string;
  tags?: string[];
  userId?: string;
  score?: number;
}

interface FilterState {
  type: 'all' | 'content' | 'products';
  categories: string[];
  priceRange: { min: number; max: number } | null;
  tags: string[];
  sortBy: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'popular';
}

interface FacetItem {
  value: string;
  count: number;
}

interface SmartSearchProps {
  onResultClick?: (result: SearchResult) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

const CATEGORIES = [
  'پوشاک', 'کفش و کیف', 'الکترونیک', 'لوازم خانگی', 'زیبایی و بهداشت',
  'ورزش و سفر', 'کتاب و هنر', 'اسباب‌بازی', 'خودرو', 'غذا و نوشیدنی',
];

const PRICE_RANGES = [
  { label: 'زیر ۱۰۰ هزار تومان', min: 0, max: 1_000_000 },
  { label: '۱۰۰ تا ۵۰۰ هزار تومان', min: 1_000_000, max: 5_000_000 },
  { label: '۵۰۰ هزار تا ۲ میلیون', min: 5_000_000, max: 20_000_000 },
  { label: 'بالای ۲ میلیون تومان', min: 20_000_000, max: 999_999_999 },
];

export default function SmartSearch({
  onResultClick,
  placeholder = 'جستجو در محصولات و محتوا...',
  className = '',
  autoFocus = false,
}: SmartSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [facets, setFacets] = useState<{ categories: FacetItem[]; tags: FacetItem[] }>({
    categories: [],
    tags: [],
  });
  const [filters, setFilters] = useState<FilterState>({
    type: 'all',
    categories: [],
    priceRange: null,
    tags: [],
    sortBy: 'relevance',
  });
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [totalHits, setTotalHits] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>();
  const suggestTimeout = useRef<ReturnType<typeof setTimeout>>();

  // Auto-focus
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  // Click outside to close suggestions
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!suggestionsRef.current?.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Debounced suggestions
  const fetchSuggestions = useCallback(async (q: string) => {
    if (q.length < 2) { setSuggestions([]); return; }
    try {
      const res = await fetch(`${API}/search/suggestions?q=${encodeURIComponent(q)}&collection=${filters.type === 'products' ? 'products' : 'content'}`);
      if (res.ok) {
        const data = await res.json();
        setSuggestions(data.suggestions || []);
      }
    } catch { /* silent */ }
  }, [filters.type]);

  // Debounced search
  const performSearch = useCallback(async (q: string, f: FilterState, p = 1) => {
    if (!q.trim() && f.categories.length === 0 && f.tags.length === 0) {
      setResults([]);
      setTotalHits(0);
      return;
    }

    setLoading(true);
    try {
      const body: any = {
        query: q || '*',
        type: f.type,
        page: p,
        perPage: 20,
        filters: {},
      };

      if (f.categories.length > 0) body.filters.categories = f.categories;
      if (f.tags.length > 0) body.filters.tags = f.tags;
      if (f.priceRange) body.filters.priceRange = f.priceRange;

      // Sort
      if (f.sortBy === 'newest') body.filters.sortBy = 'createdAt:desc';
      else if (f.sortBy === 'price_asc') body.filters.sortBy = 'price:asc';
      else if (f.sortBy === 'price_desc') body.filters.sortBy = 'price:desc';
      else if (f.sortBy === 'popular') body.filters.sortBy = 'viewCount:desc';

      const res = await fetch(`${API}/search/cross-store`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        const contentHits: SearchResult[] = (data.content?.hits || []).map((h: any) => ({
          ...h,
          type: 'content' as const,
          title: h.title,
          thumbnail: h.thumbnail,
        }));
        const productHits: SearchResult[] = (data.products?.hits || []).map((h: any) => ({
          ...h,
          type: 'product' as const,
          title: h.name,
          thumbnail: h.image,
        }));

        const allHits = [...contentHits, ...productHits].sort((a, b) => (b.score || 0) - (a.score || 0));

        if (p === 1) {
          setResults(allHits);
        } else {
          setResults((prev) => [...prev, ...allHits]);
        }

        const total = (data.content?.totalHits || 0) + (data.products?.totalHits || 0);
        setTotalHits(total);
        setHasMore(total > p * 20);
        setPage(p);

        // Extract facets
        const catFacets: FacetItem[] = [
          ...(data.content?.facets?.category || []),
          ...(data.products?.facets?.category || []),
        ];
        const tagFacets: FacetItem[] = [
          ...(data.content?.facets?.tags || []),
          ...(data.products?.facets?.tags || []),
        ];
        setFacets({ categories: catFacets, tags: tagFacets });
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Trigger search on query/filter change
  useEffect(() => {
    clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      performSearch(query, filters, 1);
    }, 300);
    return () => clearTimeout(searchTimeout.current);
  }, [query, filters, performSearch]);

  // Trigger suggestions on query change
  useEffect(() => {
    clearTimeout(suggestTimeout.current);
    suggestTimeout.current = setTimeout(() => {
      fetchSuggestions(query);
    }, 150);
    return () => clearTimeout(suggestTimeout.current);
  }, [query, fetchSuggestions]);

  const handleSuggestionClick = (s: string) => {
    setQuery(s);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const toggleCategory = (cat: string) => {
    setFilters((f) => ({
      ...f,
      categories: f.categories.includes(cat)
        ? f.categories.filter((c) => c !== cat)
        : [...f.categories, cat],
    }));
  };

  const toggleTag = (tag: string) => {
    setFilters((f) => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag],
    }));
  };

  const activeFilterCount =
    filters.categories.length +
    filters.tags.length +
    (filters.priceRange ? 1 : 0) +
    (filters.type !== 'all' ? 1 : 0);

  return (
    <div className={`w-full ${className}`} dir="rtl">
      {/* Search bar */}
      <div className="relative" ref={suggestionsRef}>
        <div className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent transition-all px-4 py-3">
          {/* Search icon */}
          <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }}
            onFocus={() => setShowSuggestions(true)}
            placeholder={placeholder}
            className="flex-1 bg-transparent outline-none text-gray-900 dark:text-white placeholder-gray-400 font-vazir text-sm sm:text-base"
            aria-label="جستجو"
            autoComplete="off"
          />

          {/* Clear */}
          {query && (
            <button
              onClick={() => { setQuery(''); setResults([]); setSuggestions([]); }}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="پاک کردن"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}

          {/* Filter toggle */}
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-vazir transition-all ${
              showFilters || activeFilterCount > 0
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
            }`}
            aria-label="فیلترها"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <span className="hidden sm:inline">فیلتر</span>
            {activeFilterCount > 0 && (
              <span className="bg-white text-blue-600 rounded-full w-4 h-4 text-[10px] flex items-center justify-center font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Suggestions dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-full end-0 start-0 mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 overflow-hidden">
            {suggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => handleSuggestionClick(s)}
                className="w-full text-right px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-3 transition-colors"
              >
                <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span className="text-sm text-gray-700 dark:text-gray-300 font-vazir">{s}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filter panel — Digikala style */}
      {showFilters && (
        <div className="mt-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl p-4 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Type filter */}
            <div>
              <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2 font-iransans">نوع محتوا</h4>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'all', label: 'همه' },
                  { value: 'content', label: 'محتوا' },
                  { value: 'products', label: 'محصولات' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setFilters((f) => ({ ...f, type: opt.value as any }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-vazir transition-all ${
                      filters.type === opt.value
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category filter */}
            <div>
              <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2 font-iransans">دسته‌بندی</h4>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {(facets.categories.length > 0 ? facets.categories.map((f) => f.value) : CATEGORIES).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-vazir transition-all ${
                      filters.categories.includes(cat)
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                    }`}
                  >
                    {cat}
                    {facets.categories.find((f) => f.value === cat) && (
                      <span className="me-1 opacity-60">
                        ({facets.categories.find((f) => f.value === cat)?.count})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Price range */}
            <div>
              <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2 font-iransans">محدوده قیمت</h4>
              <div className="space-y-1.5">
                {PRICE_RANGES.map((range) => (
                  <button
                    key={range.label}
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        priceRange:
                          f.priceRange?.min === range.min ? null : { min: range.min, max: range.max },
                      }))
                    }
                    className={`w-full text-right px-3 py-1.5 rounded-lg text-xs font-vazir transition-all ${
                      filters.priceRange?.min === range.min
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                    }`}
                  >
                    {range.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sort */}
            <div>
              <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2 font-iransans">مرتب‌سازی</h4>
              <div className="space-y-1.5">
                {[
                  { value: 'relevance', label: 'مرتبط‌ترین' },
                  { value: 'newest', label: 'جدیدترین' },
                  { value: 'popular', label: 'پربازدیدترین' },
                  { value: 'price_asc', label: 'ارزان‌ترین' },
                  { value: 'price_desc', label: 'گران‌ترین' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setFilters((f) => ({ ...f, sortBy: opt.value as any }))}
                    className={`w-full text-right px-3 py-1.5 rounded-lg text-xs font-vazir transition-all ${
                      filters.sortBy === opt.value
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Active filters + clear */}
          {activeFilterCount > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                {filters.categories.map((cat) => (
                  <span
                    key={cat}
                    className="flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full text-xs font-vazir"
                  >
                    {cat}
                    <button onClick={() => toggleCategory(cat)} className="hover:text-red-500">×</button>
                  </span>
                ))}
                {filters.priceRange && (
                  <span className="flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full text-xs font-vazir">
                    محدوده قیمت
                    <button onClick={() => setFilters((f) => ({ ...f, priceRange: null }))} className="hover:text-red-500">×</button>
                  </span>
                )}
              </div>
              <button
                onClick={() => setFilters({ type: 'all', categories: [], priceRange: null, tags: [], sortBy: 'relevance' })}
                className="text-xs text-red-500 hover:text-red-700 font-vazir"
              >
                پاک کردن همه
              </button>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {(results.length > 0 || loading) && (
        <div className="mt-4">
          {/* Result count */}
          {!loading && totalHits > 0 && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 font-vazir">
              {totalHits.toLocaleString('fa-IR')} نتیجه یافت شد
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {results.map((result) => (
              <SearchResultCard
                key={`${result.type}-${result.id}`}
                result={result}
                onClick={() => onResultClick?.(result)}
              />
            ))}
          </div>

          {/* Load more */}
          {hasMore && !loading && (
            <div className="text-center mt-6">
              <button
                onClick={() => performSearch(query, filters, page + 1)}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-vazir text-sm hover:bg-blue-700 transition-colors"
              >
                نمایش بیشتر
              </button>
            </div>
          )}

          {loading && (
            <div className="flex justify-center py-8">
              <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SearchResultCard({ result, onClick }: { result: SearchResult; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="text-right bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-xl overflow-hidden hover:shadow-md hover:border-blue-200 dark:hover:border-blue-800 transition-all group"
    >
      <div className="relative aspect-square bg-gray-100 dark:bg-gray-800">
        <Image
          src={result.thumbnail || result.image || '/icons/icon-192x192.png'}
          alt={result.title || result.name || ''}
          fill
          sizes="(max-width: 640px) 50vw, 20vw"
          className="object-cover group-hover:scale-105 transition-transform duration-200"
          loading="lazy"
          quality={70}
          placeholder="blur"
          blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        />
        <div className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${
          result.type === 'product' ? 'bg-emerald-500 text-white' : 'bg-blue-500 text-white'
        }`}>
          {result.type === 'product' ? 'محصول' : 'محتوا'}
        </div>
      </div>
      <div className="p-2">
        <p className="text-xs font-iransans text-gray-900 dark:text-white line-clamp-2 mb-1">
          {result.title || result.name}
        </p>
        {result.price !== undefined && (
          <p className="text-xs font-bold text-blue-600 dark:text-blue-400 font-iransans">
            {result.price.toLocaleString('fa-IR')} ریال
          </p>
        )}
        {result.category && (
          <p className="text-[10px] text-gray-400 font-vazir mt-0.5">{result.category}</p>
        )}
      </div>
    </button>
  );
}
