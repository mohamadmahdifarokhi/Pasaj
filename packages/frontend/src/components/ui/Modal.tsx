'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useScrollLock } from '../../hooks/useScrollLock';
import { trapFocus } from '../../lib/landing/focusTrap';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  labelledBy: string;
  describedBy?: string;
  /** 'modal' = centered overlay (desktop); 'sheet' = bottom sheet (mobile) */
  variant?: 'modal' | 'sheet';
  initialFocusRef?: React.RefObject<HTMLElement>;
  children: React.ReactNode;
}

/**
 * Generic accessible dialog primitive.
 *
 * Features:
 * - Renders into document.body via React portal (SSR-safe)
 * - role="dialog", aria-modal, aria-labelledby, aria-describedby
 * - Body scroll locked while open (iOS-safe via useScrollLock)
 * - Focus trapped inside; restored to opener element on close
 * - Closes on Escape key and backdrop click
 * - Respects prefers-reduced-motion (instant show/hide)
 *
 * Requirements: 4.5, 4.6, 4.10, 5.2
 */
export default function Modal({
  isOpen,
  onClose,
  labelledBy,
  describedBy,
  variant = 'modal',
  initialFocusRef,
  children,
}: ModalProps) {
  // SSR-safety: only portal after mount
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const reducedMotion = useReducedMotion();
  useScrollLock(isOpen);

  const dialogRef = useRef<HTMLDivElement>(null);
  // Keep track of the element that triggered the modal so we can restore focus
  const openerRef = useRef<Element | null>(null);

  // Capture opener and start focus trap when opening
  useEffect(() => {
    if (!isOpen) return;

    // Save currently focused element (opener)
    openerRef.current = document.activeElement;

    const container = dialogRef.current;
    if (!container) return;

    // Move initial focus
    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    }

    // Activate focus trap
    const cleanup = trapFocus(container);
    return cleanup;
  }, [isOpen, initialFocusRef]);

  // Restore focus to opener on close
  useEffect(() => {
    if (!isOpen && openerRef.current) {
      (openerRef.current as HTMLElement).focus?.();
      openerRef.current = null;
    }
  }, [isOpen]);

  // Escape key handler
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    },
    [onClose],
  );

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleKeyDown]);

  if (!mounted) return null;
  if (!isOpen) return null;

  const isSheet = variant === 'sheet';

  // Animation classes (skipped when reduced motion)
  const backdropClass = reducedMotion
    ? 'bg-black/60 backdrop-blur-sm'
    : 'bg-black/60 backdrop-blur-sm animate-fade-in';

  const dialogClass = isSheet
    ? [
        'fixed inset-x-0 bottom-0 z-[100]',
        'rounded-t-3xl',
        'max-h-[90vh] overflow-y-auto',
        reducedMotion ? '' : 'animate-slide-up',
      ].join(' ')
    : [
        'fixed inset-0 flex items-center justify-center z-[100] p-4',
      ].join(' ');

  return createPortal(
    <div className="fixed inset-0 z-[99]">
      {/* Backdrop */}
      <div
        className={`absolute inset-0 ${backdropClass}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={dialogClass}
        dir="rtl"
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
