/**
 * Task 13.7 – Add search suggestions
 * Tests: GET /api/search/suggestions returns autocomplete suggestions.
 * Requirements: 7.7
 */

import { Test, TestingModule } from '@nestjs/testing';
import { SearchController } from './search.controller';
import { TypesenseService } from './typesense.service';
import { SearchAnalyticsService } from './search-analytics.service';

describe('13.7 Search Suggestions – GET /api/search/suggestions', () => {
  let controller: SearchController;
  let typesenseService: any;

  beforeEach(async () => {
    typesenseService = {
      searchContent: jest.fn(),
      searchProducts: jest.fn(),
      getSuggestions: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [
        { provide: TypesenseService, useValue: typesenseService },
        SearchAnalyticsService,
      ],
    }).compile();

    controller = module.get<SearchController>(SearchController);
  });

  it('should return suggestions for a partial Persian query', async () => {
    typesenseService.getSuggestions.mockResolvedValue([
      'کتاب درسی',
      'کتاب داستان',
      'کتاب آموزشی',
    ]);

    const result = await controller.getSuggestions('کتاب', 'content');
    expect(result.query).toBe('کتاب');
    expect(result.suggestions).toEqual([
      'کتاب درسی',
      'کتاب داستان',
      'کتاب آموزشی',
    ]);
    expect(typesenseService.getSuggestions).toHaveBeenCalledWith('کتاب', 'content');
  });

  it('should default to "content" collection when not specified', async () => {
    typesenseService.getSuggestions.mockResolvedValue(['محصول جدید']);

    await controller.getSuggestions('محصول');
    expect(typesenseService.getSuggestions).toHaveBeenCalledWith('محصول', 'content');
  });

  it('should return suggestions from products collection when requested', async () => {
    typesenseService.getSuggestions.mockResolvedValue(['پیراهن زنانه']);

    const result = await controller.getSuggestions('پیراهن', 'products');
    expect(result.suggestions).toEqual(['پیراهن زنانه']);
    expect(typesenseService.getSuggestions).toHaveBeenCalledWith('پیراهن', 'products');
  });

  it('should return empty suggestions for empty query', async () => {
    const result = await controller.getSuggestions('');
    expect(result.suggestions).toEqual([]);
    expect(typesenseService.getSuggestions).not.toHaveBeenCalled();
  });

  it('should return empty suggestions when Typesense fails', async () => {
    typesenseService.getSuggestions.mockRejectedValue(new Error('Connection failed'));

    const result = await controller.getSuggestions('کتاب', 'content');
    expect(result.suggestions).toEqual([]);
  });

  it('should trim whitespace from query', async () => {
    typesenseService.getSuggestions.mockResolvedValue(['محصول']);

    await controller.getSuggestions('  محصول  ', 'products');
    expect(typesenseService.getSuggestions).toHaveBeenCalledWith('محصول', 'products');
  });

  it('should return empty array for whitespace-only query', async () => {
    const result = await controller.getSuggestions('   ');
    expect(result.suggestions).toEqual([]);
    expect(typesenseService.getSuggestions).not.toHaveBeenCalled();
  });
});
