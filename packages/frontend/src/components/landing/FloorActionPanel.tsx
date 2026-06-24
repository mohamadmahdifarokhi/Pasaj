'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useScrollLock } from '../../hooks/useScrollLock';
import type { Floor } from '../../lib/landing/floors';
import { trapFocus } from '../../lib/landing/focusTrap';

interface FloorActionPanelProps {
  floor: Floor | null;
  onClose: () => void;
  openerRef?: React.RefObject<HTMLElement>;
}

// ─── Icon registry ────────────────────────────────────────────────────────────
const ICONS: Record<string, string> = {
  truck:         'M9 17a2 2 0 11-4 0 2 2 0 014 0zm10 0a2 2 0 11-4 0 2 2 0 014 0zM1 1h15l1 9H2L1 1zm5 9V5m4 5V5',
  headset:       'M3 18v-6a9 9 0 0118 0v6M3 18a3 3 0 006 0M15 18a3 3 0 006 0',
  box:           'M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z',
  'credit-card': 'M1 4h22v15H1zM1 9h22',
  shirt:         'M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.57a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.57a2 2 0 00-1.34-2.23z',
  sparkles:      'M12 3v1m0 16v1M3 12H2m20 0h-1M5.64 5.64l-.7-.7m13.42 13.42l-.7-.7M5.64 18.36l-.7.7m13.42-13.42l-.7.7M12 8a4 4 0 100 8 4 4 0 000-8z',
  gem:           'M12 2L2 7l10 13L22 7z',
  home:          'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  dumbbell:      'M6 4v16M18 4v16M2 8h4m12 0h4M2 16h4m12 0h4',
  cpu:           'M9 3H5a2 2 0 00-2 2v4m6-6h6m-6 0v18m6-18h4a2 2 0 012 2v4m-6-6v18m0 0H5a2 2 0 01-2-2v-4m18 6h-4m4 0V9a2 2 0 00-2-2m-4 12v-6',
  gamepad:       'M21 6H3a2 2 0 00-2 2v8a2 2 0 002 2h18a2 2 0 002-2V8a2 2 0 00-2-2zm-7 7h-2v2h-2v-2H8v-2h2V9h2v2h2v2z',
  music:         'M9 18V5l12-2v13M9 18a3 3 0 01-6 0 3 3 0 016 0zm12-2a3 3 0 01-6 0 3 3 0 016 0z',
  coffee:        'M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zM6 1v3M10 1v3M14 1v3',
  utensils:      'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 002-2V2M7 2v20M21 15V2a5 5 0 00-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
  glass:         'M8 21h8M12 15v6M7 3l5 12 5-12',
  cake:          'M18 9h-2a6 6 0 10-8 0H6a3 3 0 00-3 3v7a2 2 0 002 2h14a2 2 0 002-2v-7a3 3 0 00-3-3zM12 3a2 2 0 110-4 2 2 0 010 4z',
};

function Icon({ iconKey }: { iconKey?: string }) {
  const d = iconKey ? ICONS[iconKey] : null;
  if (!d) return null;
  return (
    <svg
      className="w-4 h-4 flex-shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

// ─── Drag-to-dismiss hook ─────────────────────────────────────────────────────
const DRAG_THRESHOLD = 100; // pixels downward to trigger dismiss

function useDragToDismiss(
  enabled: boolean,
  onDismiss: () => void,
): {
  dragY: number;
  dragHandlers: {
    onPointerDown: (e: React.PointerEvent) => void;
  };
} {
  const [dragY, setDragY] = useState(0);
  const startY = useRef<number | null>(null);
  const isDragging = useRef(false);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      startY.current = e.clientY;
      isDragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [enabled],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!isDragging.current || startY.current === null) return;
      const delta = Math.max(0, e.clientY - startY.current);
      setDragY(delta);
    },
    [],
  );

  const onPointerUp = useCallback(
    (e: PointerEvent) => {
      if (!isDragging.current || startY.current === null) return;
      const delta = e.clientY - startY.current;
      isDragging.current = false;
      startY.current = null;
      if (delta >= DRAG_THRESHOLD) {
        setDragY(0);
        onDismiss();
      } else {
        setDragY(0);
      }
    },
    [onDismiss],
  );

  useEffect(() => {
    if (!enabled) return;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [enabled, onPointerMove, onPointerUp]);

  return { dragY, dragHandlers: { onPointerDown } };
}

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * FloorActionPanel — per-floor interactive panel.
 *
 * Desktop (≥768px): centered modal overlay, max-width 640px.
 * Mobile (<768px):  bottom sheet, max-height 90vh, drag-to-dismiss.
 *
 * Requirements: 4.1, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 5.1, 5.2
 */
export default function FloorActionPanel({
  floor,
  onClose,
  openerRef,
}: FloorActionPanelProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const reducedMotion = useReducedMotion();
  useScrollLock(!!floor);

  const panelRef = useRef<HTMLDivElement>(null);
  const openerSavedRef = useRef<Element | null>(null);

  // Focus trap — activate when floor opens
  useEffect(() => {
    if (!floor) return;
    openerSavedRef.current = openerRef?.current ?? document.activeElement;
    const container = panelRef.current;
    if (!container) return;
    return trapFocus(container);
  }, [floor, openerRef]);

  // Restore focus on close
  useEffect(() => {
    if (!floor && openerSavedRef.current) {
      (openerSavedRef.current as HTMLElement).focus?.();
      openerSavedRef.current = null;
    }
  }, [floor]);

  // Escape key
  useEffect(() => {
    if (!floor) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [floor, onClose]);

  // Drag-to-dismiss (only on mobile sheet, skip when reduced motion)
  const dragEnabled = !!floor && !reducedMotion;
  const { dragY, dragHandlers } = useDragToDismiss(dragEnabled, onClose);

  if (!mounted || !floor) return null;

  const accentHex = floor.accent;

  // ─── Panel inner content ───────────────────────────────────────────────────
  const inner = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`floor-panel-title-${floor.index}`}
      aria-describedby={`floor-panel-desc-${floor.index}`}
      className="relative w-full bg-gradient-to-b from-[#050c18] to-[#020812] border border-white/10 rounded-t-3xl md:rounded-3xl overflow-hidden"
      style={{
        maxWidth: 640,
        maxHeight: '90vh',
        overflowY: 'auto',
        transform: dragY ? `translateY(${dragY}px)` : undefined,
        transition: dragY ? 'none' : 'transform 280ms cubic-bezier(0.16,1,0.3,1)',
      }}
      dir="rtl"
    >
      {/* Drag handle — mobile only */}
      <div
        className="flex justify-center pt-3 pb-1 md:hidden touch-none cursor-grab active:cursor-grabbing"
        aria-hidden="true"
        {...dragHandlers}
      >
        <div className="w-10 h-1 rounded-full bg-white/20" />
      </div>

      {/* Accent gradient top bar */}
      <div
        className="h-1 w-full"
        style={{ background: `linear-gradient(90deg, ${accentHex}, ${accentHex}44)` }}
      />

      {/* Header */}
      <div className="flex items-start justify-between p-5 pb-3">
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm shrink-0"
            style={{
              background: `linear-gradient(135deg, ${accentHex}33, ${accentHex}11)`,
              border: `1px solid ${accentHex}44`,
              color: accentHex,
            }}
          >
            {floor.short}
          </div>
          <div>
            <h2
              id={`floor-panel-title-${floor.index}`}
              className="text-xl font-black text-white font-iransans leading-tight"
            >
              {floor.label}
            </h2>
            <p
              className="text-xs tracking-widest uppercase mt-0.5 font-semibold font-vazir"
              style={{ color: accentHex }}
            >
              {floor.sub}
            </p>
          </div>
        </div>

        {/* Close button — 44×44 tap target */}
        <button
          onClick={onClose}
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-sky-400"
          aria-label="بستن"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Description */}
      <p
        id={`floor-panel-desc-${floor.index}`}
        className="px-5 pb-4 text-sm text-gray-300 font-vazir leading-relaxed"
      >
        {floor.description}
      </p>

      <div className="mx-5 h-px bg-white/[0.06]" />

      {/* Categories */}
      <div className="p-5 pb-4">
        <p className="text-[10px] uppercase tracking-[3px] text-gray-500 font-vazir font-bold mb-3">
          دسته‌بندی‌ها
        </p>
        <div className="grid grid-cols-2 gap-2">
          {floor.categories.map((cat: import('../../lib/landing/floors').FloorCategory) => (
            <div
              key={cat.id}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] text-sm font-vazir select-none"
              style={{ color: accentHex + 'cc' }}
            >
              <Icon iconKey={cat.iconKey} />
              <span>{cat.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-5 h-px bg-white/[0.06]" />

      {/* CTAs */}
      <div className="p-5 flex flex-col sm:flex-row gap-3">
        {floor.ctas.map((cta: import('../../lib/landing/floors').FloorCTA) => {
          const isPrimary = cta.variant === 'primary';
          return (
            <a
              key={cta.id}
              href={cta.href}
              className={[
                'flex-1 text-center py-3 px-5 rounded-xl text-sm font-bold font-iransans',
                'min-h-[44px] flex items-center justify-center',
                'transition-all duration-200',
                'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#050c18] focus:ring-sky-400',
                isPrimary
                  ? 'text-white shadow-lg hover:scale-[1.02] hover:shadow-xl'
                  : 'border border-white/20 text-gray-200 hover:bg-white/5 hover:border-white/30',
              ].join(' ')}
              style={
                isPrimary
                  ? {
                      background: `linear-gradient(135deg, ${accentHex}, ${accentHex}99)`,
                      boxShadow: `0 4px 24px ${accentHex}44`,
                    }
                  : {}
              }
            >
              {cta.label}
            </a>
          );
        })}
      </div>

      {/* Bottom safe-area spacer for mobile */}
      <div className="h-safe-bottom pb-2 md:hidden" />
    </div>
  );

  // ─── Portal wrapper ────────────────────────────────────────────────────────
  const backdropAnim = reducedMotion ? '' : 'animate-fade-in';
  const panelAnim    = reducedMotion ? '' : 'animate-slide-up md:animate-fade-in';

  return createPortal(
    <div className="fixed inset-0 z-[99]" dir="rtl">
      {/* Backdrop */}
      <div
        className={`absolute inset-0 bg-black/70 backdrop-blur-sm ${backdropAnim}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel wrapper: bottom on mobile, centered on desktop */}
      <div
        className={`absolute inset-x-0 bottom-0 md:inset-0 md:flex md:items-center md:justify-center md:p-4 ${panelAnim}`}
      >
        {inner}
      </div>
    </div>,
    document.body,
  );
}
