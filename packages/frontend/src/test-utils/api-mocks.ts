/**
 * API Mock Utilities
 *
 * Provides helpers for mocking API responses in frontend tests.
 * Works with the project's axios-based API client.
 */

import { vi } from 'vitest';

/**
 * Create a mock successful API response.
 *
 * @example
 * vi.spyOn(api, 'get').mockResolvedValue(mockApiResponse({ users: [] }));
 */
export function mockApiResponse<T>(data: T, status: number = 200) {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config: {},
  };
}

/**
 * Create a mock API error response.
 *
 * @example
 * vi.spyOn(api, 'get').mockRejectedValue(mockApiError(404, 'Not found'));
 */
export function mockApiError(status: number, message: string = 'Error') {
  const error = new Error(message) as Error & {
    response: { status: number; data: { message: string } };
    isAxiosError: boolean;
  };
  error.response = {
    status,
    data: { message },
  };
  error.isAxiosError = true;
  return error;
}

/**
 * Create a mock fetch response (for Next.js server components).
 */
export function mockFetchResponse<T>(data: T, options: { status?: number; ok?: boolean } = {}) {
  const { status = 200, ok = true } = options;
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(data),
    text: vi.fn().mockResolvedValue(JSON.stringify(data)),
    headers: new Headers(),
  } as unknown as Response;
}
