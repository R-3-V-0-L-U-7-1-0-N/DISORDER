import { safeNonNeg } from './mathGuards';

export interface ElasticWealthSpec {
  /** Minimum early-game floor (prevents $0 exploits and keeps Day 1–15 fair) */
  floor: number;
  /** Wealth threshold where elastic scaling begins (0 = scales from $0) */
  graceThreshold?: number;
  /** Base marginal rate on wealth from graceThreshold up to midBreak ($5M default) */
  baseRate: number;
  /** Optional situational multiplier (Heat, Wanted Stars, Legitimacy, Difficulty, etc.) */
  contextMult?: number;
  /** Rounding increment (default $100) */
  roundStep?: number;
  /** Mid-to-high soft-taper breakpoint (default $5,000,000) */
  midBreak?: number;
  /** Ultra-wealth soft-taper breakpoint (default $50,000,000) */
  ultraBreak?: number;
}

/**
 * Elastic Progressive Wealth Calculator (Single Source of Truth — v5.2.0):
 * - Below `graceThreshold`: returns `floor` (early-game stays accessible & crisp).
 * - From `graceThreshold` to `midBreak` ($5M): scales at 1.00× `baseRate`.
 * - From $5M to $50M: scales at 0.72× `baseRate` (rewarding scale while keeping costs meaningful!).
 * - Above $50M (Billionaire tier): scales at 0.52× `baseRate` with ZERO hard ceiling
 *   so nothing in the game EVER becomes pocket lint ("dirt cheap") when you are wealthy!
 */
export function computeElasticWealthCost(
  wealth: number,
  spec: ElasticWealthSpec
): number {
  const safeW = safeNonNeg(wealth, 0);
  const floor = Math.max(0, safeNonNeg(spec.floor, 0));
  const grace = Math.max(0, safeNonNeg(spec.graceThreshold ?? 0, 0));
  const rate = Math.max(0, safeNonNeg(spec.baseRate, 0));
  const ctx = Math.max(0.25, safeNonNeg(spec.contextMult ?? 1, 1));
  const step = Math.max(1, Math.round(spec.roundStep ?? 100));
  const midBreak = Math.max(grace + 1_000_000, spec.midBreak ?? 5_000_000);
  const ultraBreak = Math.max(midBreak + 10_000_000, spec.ultraBreak ?? 50_000_000);

  let elasticPortion = 0;
  if (safeW > grace && rate > 0) {
    const slice1 = Math.min(safeW, midBreak) - grace;
    const slice2 = Math.max(0, Math.min(safeW, ultraBreak) - midBreak);
    const slice3 = Math.max(0, safeW - ultraBreak);
    elasticPortion =
      slice1 * rate +
      slice2 * rate * 0.72 +
      slice3 * rate * 0.52;
  }

  const raw = Math.max(floor, grace > 0 ? floor + elasticPortion : elasticPortion) * ctx;
  const rounded = Math.round(raw / step) * step;
  return Math.max(Math.round((floor * Math.min(1, ctx)) / step) * step, rounded);
}

/**
 * Elastic pure progressive amount (starts from $0 without adding floor on top of excess;
 * ideal for bribes, bail, tributes, market tax, sabotage, and reparations).
 */
export function computeElasticProgressiveValue(
  wealth: number,
  baseRate: number,
  opts?: { floor?: number; midBreak?: number; ultraBreak?: number; roundStep?: number }
): number {
  const safeW = safeNonNeg(wealth, 0);
  const floor = Math.max(0, safeNonNeg(opts?.floor ?? 0, 0));
  const rate = Math.max(0, safeNonNeg(baseRate, 0));
  const midBreak = opts?.midBreak ?? 5_000_000;
  const ultraBreak = opts?.ultraBreak ?? 50_000_000;
  const step = Math.max(1, Math.round(opts?.roundStep ?? 100));

  const slice1 = Math.min(safeW, midBreak);
  const slice2 = Math.max(0, Math.min(safeW, ultraBreak) - midBreak);
  const slice3 = Math.max(0, safeW - ultraBreak);
  const scaled = slice1 * rate + slice2 * rate * 0.72 + slice3 * rate * 0.52;
  return Math.max(floor, Math.round(scaled / step) * step);
}

/** Contextual Law Pressure Multiplier (1.00× at 0★–2★ up to 1.46× at 5★ Wanted + high Heat). */
export function getLawPressureMultiplier(wantedStars: number, heat: number): number {
  const starExtra = Math.max(0, Math.min(5, Math.floor(safeNonNeg(wantedStars, 0))) - 2) * 0.12;
  const heatExtra = safeNonNeg(heat, 0) >= 75 ? 0.1 : safeNonNeg(heat, 0) >= 50 ? 0.05 : 0;
  return Number((1 + starExtra + heatExtra).toFixed(2));
}

/** Contextual Regime Instability Multiplier for Godfather Council decrees. */
export function getRegimeInstabilityMultiplier(legitimacy: number): number {
  const leg = safeNonNeg(legitimacy, 75);
  if (leg < 30) return 1.35;
  if (leg < 45) return 1.22;
  if (leg >= 85) return 0.9;
  return 1.0;
}
