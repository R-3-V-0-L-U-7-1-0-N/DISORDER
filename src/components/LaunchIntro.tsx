import { CSSProperties, useEffect, useRef, useState } from 'react';
import devLogo from '../assets/dev-logo.webp';
import gameLogoCutout from '../assets/game-logo-cutout.webp';
import splashBg from '../assets/splash-bg.webp';
import { hideNativeSplash, isNativeApp } from '../utils/nativeBridge';

type IntroPhase =
  | 'preload'
  | 'dev-in'
  | 'dev-out'
  | 'black-gap'
  | 'game-loading'
  | 'exit'
  | 'done';

interface LaunchIntroProps {
  isAppReady?: boolean;
  nativeOnly?: boolean;
  onComplete?: () => void;
}

const LOADING_MESSAGES = [
  { threshold: 0, text: 'INITIALIZING ENGINE...' },
  { threshold: 30, text: 'LOADING SYNDICATE DATA...' },
  { threshold: 65, text: 'ESTABLISHING UNDERWORLD...' },
  { threshold: 90, text: 'PREPARING GAME...' },
] as const;

function preloadAndDecodeImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const done = () => resolve();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.src = src;
  });
}

function waitTwoFrames(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

export function LaunchIntro({
  isAppReady = true,
  nativeOnly = true,
  onComplete,
}: LaunchIntroProps) {
  const shouldSkip = nativeOnly && !isNativeApp();
  const [phase, setPhase] = useState<IntroPhase>(shouldSkip ? 'done' : 'preload');
  const [progress, setProgress] = useState(0);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Step 1: Decode textures on GPU layer -> clear native splash -> calm black settle -> silky Fade-In -> Hold -> silky Fade-Out
  useEffect(() => {
    if (shouldSkip) {
      onCompleteRef.current?.();
      return;
    }

    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(resolve, ms);
        timers.push(id);
      });

    const runIntro = async () => {
      await Promise.race([
        Promise.all([
          preloadAndDecodeImage(devLogo),
          preloadAndDecodeImage(gameLogoCutout),
          preloadAndDecodeImage(splashBg),
        ]),
        wait(1200),
      ]);
      if (cancelled) return;

      await hideNativeSplash(0);
      if (cancelled) return;

      // Let Android WebView cold-start layout/paint settle completely on pure black so Fade-In runs at full 60/120fps from 0.0
      await wait(480);
      await waitTwoFrames();
      if (cancelled) return;

      setPhase('dev-in');

      // 1350ms silky fade-in + 1050ms calm hold
      await wait(2400);
      if (cancelled) return;

      setPhase('dev-out');

      // 950ms silky fade-out + 50ms buffer
      await wait(1000);
      if (cancelled) return;

      setPhase('black-gap');

      // Brief cinematic black beat before DISORDER splash
      await wait(280);
      if (cancelled) return;

      setPhase('game-loading');
    };

    void runIntro();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [shouldSkip]);

  // Step 2: DISORDER full-bleed smoky splash + molten loading bar
  useEffect(() => {
    if (phase !== 'game-loading') return;

    let rafId = 0;
    let exitTimerId: number | null = null;
    const startTime = performance.now();
    const minDuration = 2300;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const rawRatio = Math.min(elapsed / minDuration, 1);
      const eased = 1 - Math.pow(1 - rawRatio, 3);
      const target = isAppReady ? eased * 100 : Math.min(eased * 100, 92);

      setProgress(target);

      if (target >= 100 && isAppReady) {
        exitTimerId = window.setTimeout(() => setPhase('exit'), 280);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (exitTimerId !== null) window.clearTimeout(exitTimerId);
    };
  }, [phase, isAppReady]);

  // Step 3: Smooth fade-out into Main Menu
  useEffect(() => {
    if (phase !== 'exit') return;
    const id = window.setTimeout(() => {
      setPhase('done');
      onCompleteRef.current?.();
    }, 550);
    return () => window.clearTimeout(id);
  }, [phase]);

  if (phase === 'done') return null;

  const isDevStage =
    phase === 'preload' ||
    phase === 'dev-in' ||
    phase === 'dev-out' ||
    phase === 'black-gap';
  const isGameStage = phase === 'game-loading' || phase === 'exit';

  const currentStatus =
    [...LOADING_MESSAGES]
      .reverse()
      .find((m) => progress >= m.threshold)?.text ?? 'PREPARING GAME...';

  const devLayerStyle: CSSProperties =
    phase === 'dev-in'
      ? {
          opacity: 1,
          transform: 'translate3d(0, 0, 0) scale3d(1, 1, 1)',
          transition:
            'opacity 1350ms cubic-bezier(0.45, 0, 0.25, 1), transform 1450ms cubic-bezier(0.33, 1, 0.68, 1)',
          willChange: 'opacity, transform',
          backfaceVisibility: 'hidden',
        }
      : phase === 'dev-out'
      ? {
          opacity: 0,
          transform: 'translate3d(0, 0, 0) scale3d(0.98, 0.98, 1)',
          transition:
            'opacity 950ms cubic-bezier(0.4, 0, 0.2, 1), transform 950ms cubic-bezier(0.4, 0, 0.2, 1)',
          willChange: 'opacity, transform',
          backfaceVisibility: 'hidden',
        }
      : {
          opacity: 0,
          transform: 'translate3d(0, 0, 0) scale3d(0.96, 0.96, 1)',
          transition: 'none',
          willChange: 'opacity, transform',
          backfaceVisibility: 'hidden',
        };

  return (
    <div
      dir="ltr"
      aria-busy="true"
      aria-label="Loading DISORDER"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center select-none overflow-hidden transition-opacity duration-500 ease-out ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ backgroundColor: '#000000' }}
    >
      {/* STEP 1: Pre-mounted persistent GPU layer so texture is uploaded before Fade-In starts */}
      {isDevStage && (
        <div
          className="flex items-center justify-center px-8"
          style={devLayerStyle}
        >
          <img
            src={devLogo}
            alt="Revolution Games"
            draggable={false}
            decoding="sync"
            loading="eager"
            className="w-72 max-w-[78vw] h-auto object-contain"
          />
        </div>
      )}

      {/* STEP 2: DISORDER Full-Bleed Smoky Underworld Splash & Molten Loading Bar */}
      {isGameStage && (
        <div
          className="relative flex flex-col items-center justify-between w-full h-full bl-intro-game-in"
          style={{
            paddingTop: 'max(env(safe-area-inset-top), 24px)',
            paddingBottom: 'max(env(safe-area-inset-bottom), 28px)',
          }}
        >
          <img
            src={splashBg}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 w-full h-full object-cover"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 44%, transparent 32%, rgba(0, 0, 0, 0.72) 100%)',
            }}
          />

          <div className="h-6 shrink-0" />

          <div className="relative z-10 flex items-center justify-center px-5">
            <img
              src={gameLogoCutout}
              alt="DISORDER - Mafia Simulator"
              draggable={false}
              className="w-[82vw] max-w-[350px] h-auto object-contain"
              style={{
                filter: 'drop-shadow(0 20px 38px rgba(0, 0, 0, 0.9))',
              }}
            />
          </div>

          <div className="relative z-10 w-full max-w-[290px] flex flex-col items-center gap-2.5 px-2 pb-6">
            <span className="text-xs font-bold tracking-[0.26em] text-zinc-100/95 uppercase drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              LOADING...
            </span>

            <div className="w-full h-3 rounded-full bg-black/85 border border-zinc-500/40 p-[2px] shadow-[0_6px_20px_rgba(0,0,0,0.95),inset_0_1px_3px_rgba(0,0,0,0.95)] overflow-hidden">
              <div
                className="h-full rounded-full relative overflow-hidden transition-[width] duration-75 ease-linear"
                style={{
                  width: `${Math.round(progress)}%`,
                  background:
                    'linear-gradient(90deg, #5c0c0c 0%, #b91c1c 48%, #ea580c 82%, #fcd34d 100%)',
                  boxShadow:
                    '0 0 14px rgba(239, 68, 68, 0.8), 0 0 6px rgba(251, 191, 36, 0.7)',
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-b from-white/30 via-transparent to-black/25" />
              </div>
            </div>

            <span className="text-[10px] font-medium tracking-[0.22em] text-zinc-400 uppercase drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {currentStatus}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
