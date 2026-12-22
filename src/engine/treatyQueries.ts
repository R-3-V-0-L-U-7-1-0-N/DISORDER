import { safeNonNegInt } from './mathGuards';
import { DiplomaticTreaty, GameState, TreatyTier } from './types';

export const TREATY_TIER_ORDER: Record<TreatyTier, number> = {
  nap: 1,
  trade: 2,
  defensive: 3,
  blood: 4,
};

/** Zero-cycle lookup for highest active treaty between two actors (honors legacy NAPs & Blood Alliances). */
export function getActiveTreatyBetweenPure(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string,
  day: number
): DiplomaticTreaty | null {
  if (!warfare || !actorA || !actorB || actorA === actorB) return null;
  let best: DiplomaticTreaty | null = null;
  for (const t of warfare.treaties || []) {
    if (!t || (t.expiresDay > 0 && t.expiresDay < day)) continue;
    const match =
      (t.actorA === actorA && t.actorB === actorB) ||
      (t.actorA === actorB && t.actorB === actorA);
    if (!match) continue;
    if (!best || (TREATY_TIER_ORDER[t.tier] ?? 0) > (TREATY_TIER_ORDER[best.tier] ?? 0)) {
      best = t;
    }
  }
  if (!best) {
    const hasBlood = (warfare.bloodAlliances || []).some(
      (a) =>
        (a.actorA === actorA && a.actorB === actorB) ||
        (a.actorA === actorB && a.actorB === actorA)
    );
    if (hasBlood) {
      return {
        id: `legacy-blood-${actorA}-${actorB}`,
        actorA,
        actorB,
        tier: 'blood',
        startedDay: 1,
        expiresDay: 0,
      };
    }
    const nap = (warfare.nonAggressionPacts || []).find(
      (p) =>
        p.expiresDay >= day &&
        ((p.actorA === actorA && p.actorB === actorB) ||
          (p.actorA === actorB && p.actorB === actorA))
    );
    if (nap) {
      return {
        id: `legacy-nap-${actorA}-${actorB}`,
        actorA,
        actorB,
        tier: 'nap',
        startedDay: 1,
        expiresDay: nap.expiresDay,
      };
    }
  }
  return best;
}

export function hasTreatyTierOrHigher(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string,
  minTier: TreatyTier,
  day: number
): boolean {
  const active = getActiveTreatyBetweenPure(warfare, actorA, actorB, day);
  if (!active) return false;
  return (TREATY_TIER_ORDER[active.tier] ?? 0) >= (TREATY_TIER_ORDER[minTier] ?? 99);
}

export function hasActiveBloodVendetta(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string,
  day: number
): boolean {
  if (!warfare) return false;
  return (warfare.bloodVendettas || []).some(
    (v) =>
      v &&
      v.expiresDay >= day &&
      ((v.actorA === actorA && v.actorB === actorB) ||
        (v.actorA === actorB && v.actorB === actorA))
  );
}

/** Single Source of Truth for Trade & Smuggling Pact modifiers (used by market.ts, monopoly.ts & warfareTreaties4.ts). */
export function getTradePactModifiers(
  state: Pick<GameState, 'warfare' | 'syndicateWorld' | 'day'>,
  cityId: string,
  commodityId?: string,
  actorId: string = 'player',
  secondaryCityId?: string
): {
  customsRiskMult: number;
  brokerTaxMult: number;
  homePartnerIds: string[];
  homePartnerNames: string[];
} {
  let customsRiskMult = 1.0;
  let brokerTaxMult = 1.0;
  const homePartnerIds: string[] = [];
  const homePartnerNames: string[] = [];
  const dons = state.syndicateWorld?.dons;
  if (!state.warfare || !dons) {
    return { customsRiskMult, brokerTaxMult, homePartnerIds, homePartnerNames };
  }
  for (const don of Object.values(dons)) {
    if (!hasTreatyTierOrHigher(state.warfare, actorId, don.id, 'trade', state.day)) continue;
    const touchesCity =
      don.homeCityId === cityId || (secondaryCityId !== undefined && don.homeCityId === secondaryCityId);
    if (touchesCity) {
      customsRiskMult = Math.min(customsRiskMult, 0.85);
      brokerTaxMult = Math.min(brokerTaxMult, 0.8);
      homePartnerIds.push(don.id);
      homePartnerNames.push(don.nameEn);
    }
    if (commodityId && (don.specialtyCommodities || []).includes(commodityId)) {
      brokerTaxMult = Math.min(brokerTaxMult, 0.8);
    }
  }
  return { customsRiskMult, brokerTaxMult, homePartnerIds, homePartnerNames };
}

/** Defensive Pact City Overwatch bonus (+15% tactical defense inside a Defensive/Blood Pact partner's home city). */
export function getDefensiveOverwatchBonus(
  state: Pick<GameState, 'warfare' | 'syndicateWorld' | 'day'>,
  cityId: string,
  actorId: string = 'player'
): number {
  const dons = state.syndicateWorld?.dons;
  if (!state.warfare || !dons) return 0;
  for (const don of Object.values(dons)) {
    if (don.homeCityId !== cityId && don.cityId !== cityId) continue;
    if (hasTreatyTierOrHigher(state.warfare, actorId, don.id, 'defensive', state.day)) {
      return 0.15;
    }
  }
  return 0;
}

function isHumanActorId(actorId: string): boolean {
  return actorId === 'player' || actorId.startsWith('pl-');
}

/** Symmetric Oathbreaker lookup for any actor (solo 'player' & MP 'pl-*' slots sync with legacy oathbreakerUntilDay). */
export function getActorOathbreakerUntil(
  warfare: GameState['warfare'] | undefined,
  actorId: string = 'player'
): number {
  if (!warfare) return 0;
  const byActor = safeNonNegInt(warfare.oathbreakerByActor?.[actorId]);
  if (isHumanActorId(actorId)) {
    return Math.max(byActor, safeNonNegInt(warfare.oathbreakerUntilDay));
  }
  return byActor;
}

export function isActorOathbreaker(
  warfare: GameState['warfare'] | undefined,
  actorId: string,
  day: number
): boolean {
  return getActorOathbreakerUntil(warfare, actorId) > day;
}

export function setActorOathbreakerUntil(
  warfare: NonNullable<GameState['warfare']>,
  actorId: string,
  untilDay: number
): { oathbreakerUntilDay: number; oathbreakerByActor: Record<string, number> } {
  const nextVal = Math.max(0, Math.round(untilDay));
  const nextMap: Record<string, number> = { ...(warfare.oathbreakerByActor || {}) };
  if (nextVal > 0) nextMap[actorId] = Math.max(safeNonNegInt(nextMap[actorId]), nextVal);
  else delete nextMap[actorId];
  const playerVal = isHumanActorId(actorId)
    ? nextVal > 0
      ? Math.max(safeNonNegInt(warfare.oathbreakerUntilDay), nextVal)
      : 0
    : Math.max(safeNonNegInt(nextMap.player), safeNonNegInt(warfare.oathbreakerUntilDay));
  return {
    oathbreakerUntilDay: playerVal,
    oathbreakerByActor: nextMap,
  };
}

/**
 * Pure zero-cycle surface-footprint estimate for symmetric Fog of War!
 * Never reads Bank Offshore or hidden Dirty Cash — only visible Front, unhidden Assets & Gang presence.
 */
export function estimatePlayerSurfaceWealth(state: GameState): number {
  const frontValues = [15_000, 45_000, 120_000, 300_000, 750_000, 1_800_000];
  const frontEst = frontValues[Math.min(frontValues.length - 1, Math.max(0, Math.floor(state.frontLevel || 0)))];
  const assetEst = (state.assets || [])
    .filter((a) => !a.mothballed && a.sealedDaysLeft <= 0)
    .reduce((sum, a) => sum + Math.max(15_000, a.tier * 45_000 + a.garrison * 5_000), 0);
  const gangEst = Math.max(0, state.gang?.enforcers || 0) * 6_000 + Math.max(0, state.gang?.runners || 0) * 2_500;
  const checkVisible = Math.round(Math.max(0, state.bank?.checking || 0) * 0.35);
  return Math.max(20_000, frontEst + assetEst + gangEst + checkVisible);
}

/**
 * Zero-cycle perceived firepower estimator so syndicates.ts NEVER leaks exact Player FP to AI Dons!
 * Mirrors L0-L3 Fog of War without introducing a circular import on warfareDepth.ts.
 */
export function estimatePerceivedPlayerFirepower(
  state: GameState,
  observerId: string,
  realPlayerFp: number
): number {
  const wf = state.warfare;
  const rec = wf?.intelMatrix?.[observerId]?.player;
  const hasRecon = Boolean(rec && safeNonNegInt(rec.reconUntilDay) > state.day);
  const hasMole = Boolean(rec && safeNonNegInt(rec.moleUntilDay) > state.day);
  const hasTradeOrHigher = hasTreatyTierOrHigher(wf, observerId, 'player', 'trade', state.day);
  if (hasMole || hasRecon || hasTradeOrHigher) {
    return Math.max(0, Math.round(realPlayerFp));
  }
  const hash =
    ((Math.imul(state.day + 47, 0x9e3779b9) ^ Math.imul(observerId.length + 11, 0x85ebca6b)) >>> 0) /
    0xffffffff;
  const mult = 0.65 + hash * 0.7;
  return Math.max(10, Math.round(realPlayerFp * mult));
}
