'use client';

/**
 * InstaVideoPlayer
 *
 * A faithful re-creation of the Instagram (May 2026) in-feed / Reels video
 * player, adapted for the web:
 *   • Muted autoplay with a circular mute/unmute toggle (bottom corner)
 *   • Tap anywhere to play / pause, with a center icon "flash"
 *   • Thin scrubber at the very bottom that thickens on hover and is draggable
 *   • Remaining-time pill + buffering spinner
 *   • Loops by default, plays inline, respects reduced-data autoplay rules
 *
 * It is resilient: it does NOT rely on a URL ending in ".mp4". Whether a source
 * is a video is decided by the caller (content.type === 'video'). If the first
 * source fails, an onError callback lets the parent fall back gracefully.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export interface InstaVideoPlayerProps {
  src: string;
  poster?: string;
  /** Called when the underlying <video> emits an error (e.g. expired CDN URL). */
  onError?: () => void;
  /** Start muted (Instagram default). Autoplay only works reliably when muted. */
  startMuted?: boolean;
  /**
   * Controlled mute state. When provided, the player reflects this value and
   * reports user toggles via `onMuteChange` instead of keeping local state.
   * Lets a parent (e.g. ReelsViewer) share one global mute across all reels.
   */
  muted?: boolean;
  /** Called when the user toggles mute (for the global/shared mute state). */
  onMuteChange?: (muted: boolean) => void;
  /** Enable press-and-hold on the right side to play at 2×. Default true. */
  enableHoldToSpeed?: boolean;
  /** Loop playback (Reels behaviour). Default true. */
  loop?: boolean;
  /** Autoplay on mount. Default true. */
  autoPlay?: boolean;
  className?: string;
  /** Forwarded ref so parents (e.g. product tags) can read currentTime. */
  videoRef?: React.RefObject<HTMLVideoElement>;
  /** RTL UI (Persian). Default true. */
  rtl?: boolean;
}

function fmtTime(s: number): string {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function InstaVideoPlayer({
  src,
  poster,
  onError,
  startMuted = false,
  muted: mutedProp,
  onMuteChange,
  enableHoldToSpeed = true,
  loop = true,
  autoPlay = true,
  className = '',
  videoRef: externalRef,
  rtl = true,
}: InstaVideoPlayerProps) {
  const internalRef = useRef<HTMLVideoElement>(null);
  const videoRef = externalRef || internalRef;
  const barRef = useRef<HTMLDivElement>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>();
  const holdTimer = useRef<ReturnType<typeof setTimeout>>();
  const suppressClick = useRef(false);

  const isMuteControlled = mutedProp !== undefined;

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(isMuteControlled ? mutedProp! : startMuted);
  const [progress, setProgress] = useState(0); // 0..1
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [buffering, setBuffering] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [flash, setFlash] = useState<'play' | 'pause' | null>(null);
  const [errored, setErrored] = useState(false);
  const [speeding, setSpeeding] = useState(false);

  // Reflect controlled mute changes onto local state + the media element.
  useEffect(() => {
    if (!isMuteControlled) return;
    setMuted(mutedProp!);
    const v = videoRef.current;
    if (v) v.muted = mutedProp!;
  }, [mutedProp, isMuteControlled, videoRef]);

  // Reset state when the source changes (carousel navigation, etc.)
  useEffect(() => {
    setErrored(false);
    setBuffering(true);
    setProgress(0);
    setCurrent(0);
  }, [src]);

  const showFlash = useCallback((kind: 'play' | 'pause') => {
    setFlash(kind);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 450);
  }, []);

  const togglePlay = useCallback(() => {
    // Swallow the click that immediately follows a hold-to-speed release.
    if (suppressClick.current) { suppressClick.current = false; return; }
    if (speeding) return;
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().catch(() => {});
      showFlash('play');
    } else {
      v.pause();
      showFlash('pause');
    }
  }, [videoRef, showFlash, speeding]);

  const toggleMute = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      const v = videoRef.current;
      if (!v) return;
      const next = !v.muted;
      v.muted = next;
      setMuted(next);
      onMuteChange?.(next);
    },
    [videoRef, onMuteChange],
  );

  // ── Press-and-hold the right half to play at 2× (release to restore) ──────
  const setRate = useCallback((rate: number) => {
    const v = videoRef.current;
    if (v) v.playbackRate = rate;
  }, [videoRef]);

  const startHold = useCallback((clientX: number, target: HTMLElement) => {
    if (!enableHoldToSpeed) return;
    const rect = target.getBoundingClientRect();
    // "Right side" of the video regardless of RTL UI — physical right third.
    const onRight = clientX >= rect.left + rect.width * 0.6;
    if (!onRight) return;
    holdTimer.current = setTimeout(() => {
      setRate(2);
      setSpeeding(true);
    }, 220); // small delay so quick taps still toggle play/pause
  }, [enableHoldToSpeed, setRate]);

  const endHold = useCallback(() => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (speeding) {
      setRate(1);
      setSpeeding(false);
      suppressClick.current = true; // swallow the click that follows release
    }
  }, [speeding, setRate]);

  // ── wire up <video> events ──────────────────────────────────────────────
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => {
      if (scrubbing) return;
      setCurrent(v.currentTime);
      if (v.duration) setProgress(v.currentTime / v.duration);
    };
    const onLoaded = () => {
      setDuration(v.duration || 0);
      setBuffering(false);
    };
    const onWaiting = () => setBuffering(true);
    const onPlaying = () => setBuffering(false);
    const onCanPlay = () => setBuffering(false);
    const onErr = () => {
      setErrored(true);
      setBuffering(false);
      onError?.();
    };

    v.addEventListener('play', onPlay);
    v.addEventListener('pause', onPause);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('loadedmetadata', onLoaded);
    v.addEventListener('waiting', onWaiting);
    v.addEventListener('playing', onPlaying);
    v.addEventListener('canplay', onCanPlay);
    v.addEventListener('error', onErr);

    return () => {
      v.removeEventListener('play', onPlay);
      v.removeEventListener('pause', onPause);
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('loadedmetadata', onLoaded);
      v.removeEventListener('waiting', onWaiting);
      v.removeEventListener('playing', onPlaying);
      v.removeEventListener('canplay', onCanPlay);
      v.removeEventListener('error', onErr);
    };
  }, [videoRef, scrubbing, onError]);

  // ── scrubbing (seek) ──────────────────────────────────────────────────────
  const seekFromClientX = useCallback(
    (clientX: number) => {
      const bar = barRef.current;
      const v = videoRef.current;
      if (!bar || !v || !v.duration) return;
      const rect = bar.getBoundingClientRect();
      // Media timelines flow left→right universally, even in RTL UIs.
      let ratio = (clientX - rect.left) / rect.width;
      ratio = Math.min(1, Math.max(0, ratio));
      setProgress(ratio);
      setCurrent(ratio * v.duration);
      v.currentTime = ratio * v.duration;
    },
    [videoRef],
  );

  const onBarDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    setScrubbing(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    seekFromClientX(e.clientX);
  };
  const onBarMove = (e: React.PointerEvent) => {
    if (!scrubbing) return;
    seekFromClientX(e.clientX);
  };
  const onBarUp = (e: React.PointerEvent) => {
    if (!scrubbing) return;
    setScrubbing(false);
    seekFromClientX(e.clientX);
  };

  if (errored) {
    // Graceful poster fallback so the modal never looks "broken".
    return (
      <div className={`relative flex items-center justify-center bg-black ${className}`}>
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="w-full h-full object-contain" />
        ) : null}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/70 bg-black/40">
          <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          <span className="text-xs font-vazir">پخش این ویدیو ممکن نشد</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative group/player select-none ${className}`}
      onClick={togglePlay}
      onPointerDown={(e) => startHold(e.clientX, e.currentTarget)}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onContextMenu={(e) => { if (speeding) e.preventDefault(); }}
      dir={rtl ? 'rtl' : 'ltr'}
    >
      <video
        ref={videoRef}
        key={src}
        src={src}
        poster={poster}
        className="w-full h-full object-contain bg-black"
        autoPlay={autoPlay}
        muted={isMuteControlled ? muted : startMuted}
        loop={loop}
        playsInline
        preload="metadata"
      />

      {/* Buffering spinner */}
      {buffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-10 h-10 rounded-full border-[3px] border-white/30 border-t-white animate-spin" />
        </div>
      )}

      {/* 2× speed indicator (press-and-hold right side) */}
      {speeding && (
        <div className="absolute top-3 inset-x-0 z-30 flex justify-center pointer-events-none">
          <span className="flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-sm px-3 py-1 text-white text-xs font-vazir font-bold">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" /></svg>
            ۲× سرعت
          </span>
        </div>
      )}

      {/* Center play/pause flash (Instagram-style) */}
      {flash && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="flex items-center justify-center w-16 h-16 rounded-full bg-black/45 backdrop-blur-sm animate-insta-pop">
            {flash === 'play' ? (
              <svg className="w-8 h-8 text-white ms-0.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            ) : (
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
              </svg>
            )}
          </span>
        </div>
      )}

      {/* Persistent large play button when paused & not buffering */}
      {!playing && !buffering && !flash && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="flex items-center justify-center w-[68px] h-[68px] rounded-full bg-black/40 backdrop-blur-sm">
            <svg className="w-9 h-9 text-white ms-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </div>
      )}

      {/* Mute / unmute — circular, bottom corner (IG places it bottom-right) */}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'صدا روشن' : 'بی‌صدا'}
        className="absolute bottom-3 start-3 z-20 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm flex items-center justify-center text-white transition-colors"
      >
        {muted ? (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
          </svg>
        )}
      </button>

      {/* Remaining-time pill (top corner) */}
      {duration > 0 && (
        <div className="absolute top-3 start-3 z-20 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-sm text-white text-[11px] font-vazir tabular-nums pointer-events-none">
          {fmtTime(duration - current)}
        </div>
      )}

      {/* Scrubber — thin, thickens on hover/scrub (Instagram bottom bar).
          The timeline always flows left→right (LTR), the universal media
          convention, regardless of the surrounding RTL UI. */}
      <div
        ref={barRef}
        dir="ltr"
        onPointerDown={onBarDown}
        onPointerMove={onBarMove}
        onPointerUp={onBarUp}
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-0 inset-x-0 z-20 px-0 flex items-end cursor-pointer"
        style={{ height: 18 }}
      >
        <div
          className={`relative w-full rounded-full bg-white/25 transition-all ${
            scrubbing ? 'h-[5px]' : 'h-[3px] group-hover/player:h-[5px]'
          }`}
        >
          <div
            className="absolute inset-y-0 rounded-full bg-white"
            style={{ left: 0, width: `${progress * 100}%` }}
          />
          {/* Scrubber handle */}
          <div
            className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-white shadow transition-opacity ${
              scrubbing ? 'opacity-100' : 'opacity-0 group-hover/player:opacity-100'
            }`}
            style={{ width: 12, height: 12, left: `calc(${progress * 100}% - 6px)` }}
          />
        </div>
      </div>
    </div>
  );
}
