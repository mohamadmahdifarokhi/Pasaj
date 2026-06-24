'use client';

/**
 * Lightweight client-side auth helpers.
 *
 * The backend uses httpOnly cookies for real auth; the frontend mirrors a
 * minimal snapshot in sessionStorage (`loggedIn`, `user`, `username`, `userId`)
 * set at login. These helpers centralise reading that snapshot so UI gating is
 * consistent across components.
 */

export interface SessionUser {
  id?: string;
  username?: string;
  isAdmin?: boolean;
  profile?: { displayName?: string; avatar?: string };
}

export function isLoggedIn(): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem('loggedIn') === '1';
}

export function getSessionUser(): SessionUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem('user');
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function getDisplayName(): string {
  const u = getSessionUser();
  return u?.profile?.displayName || u?.username || 'شما';
}

/**
 * Ensure the user is logged in before performing an action.
 * If not, redirects to /login with a `next` return path and returns false.
 */
export function requireLogin(next?: string): boolean {
  if (isLoggedIn()) return true;
  if (typeof window !== 'undefined') {
    const dest = next || window.location.pathname + window.location.search;
    window.location.href = `/login?next=${encodeURIComponent(dest)}`;
  }
  return false;
}

/** Read the CSRF token from the cookie (double-submit pattern). */
export function getCsrfToken(): string {
  if (typeof document === 'undefined') return '';
  return document.cookie.split('; ').find((r) => r.startsWith('csrf_token='))?.split('=')[1] || '';
}
