import { DIFFICULTY_CONFIGS, DifficultyConfig } from '../data/difficulty';
import { DifficultyLevel, GameState } from './types';

/**
 * Shared Engine Math & Invariant Guards (Phase 1A — L3/L4 Pattern).
 * Centralizes NaN/Infinity sanitization, safe division, locale-stable USD formatting,
 * difficulty config lookup, and crisis-lock checks across all engine modules.
 */

/** Returns `value` if finite, otherwise `fallback` (default 0). */
export function safeFinite(value: number | undefined | null, fallback: number = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Returns a finite non-negative number (`>= 0`). */
export function safeNonNeg(value: number | undefined | null, fallback: number = 0): number {
  const n = safeFinite(value, fallback);
  return n > 0 ? n : 0;
}

/** Returns a finite non-negative floored integer (`>= 0`). */
export function safeNonNegInt(value: number | undefined | null, fallback: number = 0): number {
  return Math.floor(safeNonNeg(value, fallback));
}

/**
 * NaN-safe clamp: orders `[min, max]` if inverted and returns `lo` if `value` is non-finite.
 * Unlike raw `Math.max(min, Math.min(max, val))`, this NEVER propagates `NaN`.
 */
export function clamp(value: number, min: number, max: number): number {
  const lo = Number.isFinite(min) ? min : 0;
  const hi = Number.isFinite(max) ? max : lo;
  const low = lo <= hi ? lo : hi;
  const high = lo <= hi ? hi : lo;
  if (!Number.isFinite(value)) return low;
  if (value < low) return low;
  if (value > high) return high;
  return value;
}

/** NaN-safe decimal rounding (e.g. `roundTo(x, 2)` for 2 decimal places). */
export function roundTo(value: number, decimals: number = 0): number {
  if (!Number.isFinite(value)) return 0;
  const d = Math.max(0, Math.min(8, Math.floor(safeFinite(decimals, 0))));
  if (d === 0) return Math.round(value);
  const factor = Math.pow(10, d);
  return Math.round(value * factor) / factor;
}

/** Division guarded against `0`, `NaN`, and `Infinity`. */
export function safeDivide(
  numerator: number,
  denominator: number,
  fallback: number = 0
): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return fallback;
  }
  const res = numerator / denominator;
  return Number.isFinite(res) ? res : fallback;
}

/**
 * Sanitizes a user/action requested positive integer amount capped by `available` balance.
 * Returns `0` for `NaN`, `Infinity`, `<= 0`, or when `available <= 0`.
 */
export function safeCappedFloor(amount: number, available: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const avail = safeNonNeg(available, 0);
  if (avail <= 0) return 0;
  return Math.floor(Math.min(amount, avail));
}

/** Single Source of Truth for the standard crisis lock preventing normal player actions. */
export function isActionCrisisLocked(state: GameState): boolean {
  return Boolean(
    state.spectatorMode ||
      state.gameOver ||
      state.activeRaid ||
      state.activeTrial ||
      state.activeMafiaAmbush ||
      state.council?.electionPending
  );
}

/** Safe DifficultyConfig lookup with guaranteed fallback to `medium`. */
export function getDifficultyConfig(difficulty?: DifficultyLevel | null): DifficultyConfig {
  return DIFFICULTY_CONFIGS[difficulty || 'medium'] || DIFFICULTY_CONFIGS.medium;
}

/** Deterministic US-English integer formatting for bilingual logs/ledger entries. */
export function formatUsd(amount: number): string {
  return Math.round(safeFinite(amount, 0)).toLocaleString('en-US');
}

/** Prepends "Don " only if the name does not already begin with "Don" (prevents "Don Don Salvatore Morelli"). */
export function withDonTitleEn(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'Don';
  return /^don\b/i.test(trimmed) ? trimmed : `Don ${trimmed}`;
}

/** Prepends "الدون " only if the Arabic name does not already begin with "الدون" or "دون". */
export function withDonTitleAr(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'الدون';
  return /^(?:ال)?دون\s/.test(trimmed) ? trimmed : `الدون ${trimmed}`;
}

/**
 * Pure Anti-Exploit helper (E1-03): computes weighted-average Offshore interest clock
 * so $1K seed-deposit Day 29->30 sniping and Day 20-29 fresh snipes cannot harvest unearned yield.
 */
export function computeWeightedOffshoreInterestClock(
  prevOffshore: number,
  prevClock: number | undefined,
  netAdded: number,
  currentDay: number
): number {
  const cycle = 30;
  const snipeDay = 20;
  const day = Math.max(0, Math.floor(safeNonNeg(currentDay)));
  const prevBal = safeNonNeg(prevOffshore);
  const added = safeNonNeg(netAdded);

  if (prevBal <= 0) {
    return day % cycle >= snipeDay ? day : Math.floor(day / cycle) * cycle;
  }
  const baseClock =
    typeof prevClock === 'number' && Number.isFinite(prevClock)
      ? prevClock
      : Math.floor(day / cycle) * cycle;
  return Math.round((prevBal * baseClock + added * day) / Math.max(1, prevBal + added));
}
