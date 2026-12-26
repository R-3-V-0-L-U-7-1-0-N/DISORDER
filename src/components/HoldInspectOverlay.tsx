import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, Lock, Sparkles, X } from 'lucide-react';
import { HoldInspectSnapshot, buildInspectSnapshot } from '../data/buttonHelpCatalog';
import { Lang } from '../engine/types';
import { OverlayPortal } from './ui/OverlayPortal';

interface HoldInspectOverlayProps {
  enabled: boolean;
  lang: Lang;
  holdDurationMs?: number;
}

const MOVE_CANCEL_PX = 10;
const RING_SHOW_DELAY_MS = 150;

function findInteractiveTargetAtPoint(
  clientX: number,
  clientY: number,
  fallbackTarget: EventTarget | null
): HTMLElement | null {
  if (typeof document !== 'undefined' && typeof document.elementsFromPoint === 'function') {
    const stack = document.elementsFromPoint(clientX, clientY);
    for (const node of stack) {
      if (!(node instanceof HTMLElement)) continue;
      if (node.closest('[data-hold-inspect-card="true"]')) return null;
      const btn = node.closest('button, [data-help], [role="button"]') as HTMLElement | null;
      if (btn) return btn;
    }
  }
  if (fallbackTarget instanceof HTMLElement) {
    if (fallbackTarget.closest('[data-hold-inspect-card="true"]')) return null;
    return fallbackTarget.closest('button, [data-help], [role="button"]') as HTMLElement | null;
  }
  return null;
}

export const HoldInspectOverlay: React.FC<HoldInspectOverlayProps> = ({
  enabled,
  lang,
  holdDurationMs = 450,
}) => {
  const isAr = lang === 'ar';
  const [snapshot, setSnapshot] = useState<HoldInspectSnapshot | null>(null);
  const [ringPos, setRingPos] = useState<{ x: number; y: number } | null>(null);

  const ringTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);
  const suppressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const clearTimers = () => {
      if (ringTimerRef.current !== null) {
        window.clearTimeout(ringTimerRef.current);
        ringTimerRef.current = null;
      }
      if (openTimerRef.current !== null) {
        window.clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = null;
      }
      startPosRef.current = null;
      setRingPos(null);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const targetEl = findInteractiveTargetAtPoint(e.clientX, e.clientY, e.target);
      if (!targetEl) return;

      clearTimers();
      startPosRef.current = { x: e.clientX, y: e.clientY };

      ringTimerRef.current = window.setTimeout(() => {
        setRingPos({ x: e.clientX, y: e.clientY });
      }, RING_SHOW_DELAY_MS);

      openTimerRef.current = window.setTimeout(() => {
        const snap = buildInspectSnapshot(targetEl, lang);
        clearTimers();
        if (snap) {
          window.getSelection?.()?.removeAllRanges?.();
          suppressNextClickRef.current = true;
          setSnapshot(snap);
          suppressTimerRef.current = window.setTimeout(() => {
            suppressNextClickRef.current = false;
            suppressTimerRef.current = null;
          }, 400);
        }
      }, holdDurationMs);
    };

    const onPointerMove = (e: PointerEvent) => {
      const start = startPosRef.current;
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) {
        clearTimers();
      }
    };

    const onPointerEnd = () => {
      clearTimers();
    };

    const onClickCapture = (e: MouseEvent) => {
      if (suppressNextClickRef.current) {
        if (e.target instanceof Element && e.target.closest('[data-hold-inspect-card]')) {
          suppressNextClickRef.current = false;
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        suppressNextClickRef.current = false;
      }
    };

    const onContextMenuCapture = (e: MouseEvent) => {
      if (startPosRef.current || suppressNextClickRef.current) {
        e.preventDefault();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearTimers();
        setSnapshot(null);
      }
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('pointermove', onPointerMove, true);
    document.addEventListener('pointerup', onPointerEnd, true);
    document.addEventListener('pointercancel', onPointerEnd, true);
    document.addEventListener('click', onClickCapture, true);
    document.addEventListener('contextmenu', onContextMenuCapture, true);
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      clearTimers();
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointermove', onPointerMove, true);
      document.removeEventListener('pointerup', onPointerEnd, true);
      document.removeEventListener('pointercancel', onPointerEnd, true);
      document.removeEventListener('click', onClickCapture, true);
      document.removeEventListener('contextmenu', onContextMenuCapture, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [enabled, holdDurationMs, lang]);

  const dismissSnapshot = () => {
    window.getSelection?.()?.removeAllRanges?.();
    setSnapshot(null);
  };

  if (!enabled && !snapshot) return null;

  return (
    <OverlayPortal>
      {ringPos && (
        <div
          data-hold-inspect-ring="true"
          className="fixed z-[95] pointer-events-none -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full border-2 border-amber-400/90 bg-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.55)] animate-ping"
          style={{ left: ringPos.x, top: ringPos.y }}
        />
      )}

      {snapshot && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
          className="fixed inset-0 z-[96] flex items-end sm:items-center justify-center p-4 bg-black/55 backdrop-blur-[2px] select-none"
          onClick={dismissSnapshot}
        >
          <div
            data-hold-inspect-card="true"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
            className="w-full max-w-md rounded-2xl bg-zinc-950/98 border border-amber-400/50 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-4 space-y-3 text-xs select-none"
          >
            <div className="flex items-start justify-between gap-2.5 border-b border-white/[0.08] pb-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300/90">
                    {snapshot.category}
                  </div>
                  <h3 className="font-black text-sm text-zinc-100 leading-snug">
                    {snapshot.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق' : 'Close'}
                onClick={dismissSnapshot}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-zinc-200 leading-relaxed text-[12px]">
              {snapshot.description}
            </p>

            {snapshot.costOrRule && (
              <div className="rounded-xl bg-zinc-900/85 border border-white/[0.07] px-3 py-2 font-mono text-[11px] text-amber-200">
                {snapshot.costOrRule}
              </div>
            )}

            {snapshot.isDisabled && (
              <div
                data-hold-inspect-locked="true"
                className="rounded-xl bg-rose-950/45 border border-rose-500/45 px-3 py-2 flex items-start gap-2 text-[11px] text-rose-200"
              >
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                <div>
                  <div className="font-bold">
                    {isAr ? 'الزر مقفل حاليًا:' : 'Currently Locked:'}
                  </div>
                  <div className="opacity-90">
                    {snapshot.lockReason ||
                      (isAr
                        ? 'تحقّق من السيولة أو فترة التبريد أو شروط التشغيل.'
                        : 'Check funds, cooldown, or active requirements.')}
                  </div>
                </div>
              </div>
            )}

            {snapshot.tip && (
              <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 px-3 py-2 flex items-start gap-2 text-[11px] text-emerald-200">
                <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                <span>{snapshot.tip}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 text-[10px] text-zinc-500 font-mono">
              <span>
                {isAr
                  ? 'ضغط مطوّل (0.45ث) • لا يُنفّذ الزر بالخطأ'
                  : 'Hold-to-Inspect (450ms) • Safe preview'}
              </span>
              <button
                type="button"
                onClick={dismissSnapshot}
                className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-sans font-bold cursor-pointer"
              >
                {isAr ? 'فهمت' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </OverlayPortal>
  );
};
