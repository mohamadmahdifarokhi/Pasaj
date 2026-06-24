import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * cn — merge Tailwind classes intelligently (the standard helper used by
 * shadcn/ui, Aceternity UI and Magic UI). Resolves conflicting utilities
 * so later classes win, e.g. cn('px-2', 'px-4') => 'px-4'.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
