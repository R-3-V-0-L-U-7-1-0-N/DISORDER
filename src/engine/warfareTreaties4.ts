import { recordLedger } from './ledger';
import { getNetWorth } from './market';
import { isLayingLow } from './heatOps';
import {
  formatUsd,
  isActionCrisisLocked,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { nextRand } from './prng';
import { isCommissionGraceActive, normalizeSyndicateWorldState } from './syndicates';
import {
  BloodAlliance,
  CartelWar,
  DiplomaticTreaty,
  GameState,
  NonAggressionPact,
  TreatyTier,
} from './types';
import { shiftUnderworldRep } from './underworld';
import {
  WARFARE_CONFIG,
  appendWarLog,
  isAtWar,
  normalizeWarfareState,
  spendWarFunds,
} from './warfareCore';
import {
  DIPLOMACY_CONFIG,
  areBloodAllies,
  buildFullDonRelationsMatrix,
  getActorAllies,
  getCommonEnemies,
  shiftDonPairRelation,
} from './warfareDiplomacy';

export const TREATY_TIER_ORDER: Record<TreatyTier, number> = {
  nap: 1,
  trade: 2,
  defensive: 3,
  blood: 4,
};

export const TREATY_CONFIG: Record<
  TreatyTier,
  {
    tier: TreatyTier;
    level: number;
    nameAr: string;
    nameEn: string;
    minRelation: number;
    durationDays: number; // 0 = indefinite until broken
    baseCost: number;
    nwRate: number;
    relGain: number;
    honorGain: number;
    breakRelPenalty: number;
    breakHonorPenalty: number;
    breakOathDays: number;
    descAr: string;
    descEn: string;
  }
> = {
  nap: {
    tier: 'nap',
    level: 1,
    nameAr: 'معاهدة عدم اعتداء (NAP)',
    nameEn: 'Non-Aggression Pact (NAP)',
    minRelation: -15,
    durationDays: 20,
    baseCost: 5_000,
    nwRate: 0.012,
    relGain: 8,
    honorGain: 15,
    breakRelPenalty: -30,
    breakHonorPenalty: -65,
    breakOathDays: 10,
    descAr: 'حماية متبادلة من الإنذارات والغارات لمدة 20 يومًا.',
    descEn: '20d mutual protection against ultimatums and hostile strikes.',
  },
  trade: {
    tier: 'trade',
    level: 2,
    nameAr: 'اتفاقية تجارة وتهريب (Trade Pact)',
    nameEn: 'Trade & Smuggling Pact',
    minRelation: 10,
    durationDays: 30,
    baseCost: 12_000,
    nwRate: 0.018,
    relGain: 12,
    honorGain: 25,
    breakRelPenalty: -40,
    breakHonorPenalty: -90,
    breakOathDays: 14,
    descAr: '-15% خطر جمارك بمدينة الشريك، -20% عمولة بسلعته، منع إغراق السوق، وفتح ائتمان النقابة.',
    descEn: '-15% Customs in partner city, -20% broker fee on specialty, zero Counter-Dump, unlocks Syndicate Credit.',
  },
  defensive: {
    tier: 'defensive',
    level: 3,
    nameAr: 'حلف دفاع مشترك (Defensive Pact)',
    nameEn: 'Defensive Pact',
    minRelation: 30,
    durationDays: 30,
    baseCost: 22_000,
    nwRate: 0.024,
    relGain: 14,
    honorGain: 35,
    breakRelPenalty: -45,
    breakHonorPenalty: -120,
    breakOathDays: 18,
    descAr: 'دخول تلقائي للدفاع عن الشريك فور تعرضه لهجوم + 15% غطاء دفاعي بمدينته (مزايا Trade مشمولة).',
    descEn: 'Auto-joins defensive wars when either partner is attacked + 15% City Overwatch (includes Trade Pact).',
  },
  blood: {
    tier: 'blood',
    level: 4,
    nameAr: 'ميثاق دم / كتلة نقابة (Blood Pact)',
    nameEn: 'Blood Pact (Syndicate Bloc)',
    minRelation: 45,
    durationDays: 0,
    baseCost: 30_000,
    nwRate: 0.025,
    relGain: 16,
    honorGain: 50,
    breakRelPenalty: -55,
    breakHonorPenalty: -150,
    breakOathDays: 22,
    descAr: 'أعلى تحالف: استخبارات Lv.3، تصويت كتلة بالمجلس، ضربات منسّقة مشتركة، ودفاع مشترك كامل.',
    descEn: 'Apex alliance: Lv.3 Intel, Bloc Election voting, Joint Coordinated Strikes & full mutual defense.',
  },
};

export interface OathbreakerPenalties {
  isActive: boolean;
  daysLeft: number;
  peaceLeveragePenalty: number;
  costMult: number;
  relationReqPenalty: number;
  vassalLoyaltyDailyDrop: number;
  legitimacyHit: number;
}

/** Single Source of Truth for Mafia 4.0 Oathbreaker diplomatic & governance teeth. */
export function getOathbreakerPenalties(
  warfare: GameState['warfare'] | undefined,
  day: number
): OathbreakerPenalties {
  const wf = normalizeWarfareState(warfare);
  const daysLeft = Math.max(0, safeNonNegInt(wf.oathbreakerUntilDay) - day);
  const isActive = daysLeft > 0;
  return {
    isActive,
    daysLeft,
    peaceLeveragePenalty: isActive ? 20 : 0,
    costMult: isActive ? 1.35 : 1.0,
    relationReqPenalty: isActive ? 25 : 0,
    vassalLoyaltyDailyDrop: isActive ? 2 : 0,
    legitimacyHit: isActive ? 10 : 0,
  };
}

/** Returns the highest active diplomatic treaty between two actors (backward-compatible with bloodAlliances & nonAggressionPacts). */
export function getActiveTreatyBetween(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string,
  day: number
): DiplomaticTreaty | null {
  const wf = normalizeWarfareState(warfare);
  let best: DiplomaticTreaty | null = null;
  for (const t of wf.treaties || []) {
    if (t.expiresDay > 0 && t.expiresDay < day) continue;
    const match =
      (t.actorA === actorA && t.actorB === actorB) ||
      (t.actorA === actorB && t.actorB === actorA);
    if (!match) continue;
    if (!best || TREATY_TIER_ORDER[t.tier] > TREATY_TIER_ORDER[best.tier]) {
      best = t;
    }
  }
  if (!best || TREATY_TIER_ORDER[best.tier] < 4) {
    if (areBloodAllies(wf, actorA, actorB)) {
      return {
        id: `legacy-blood-${actorA}-${actorB}`,
        actorA,
        actorB,
        tier: 'blood',
        startedDay: 1,
        expiresDay: 0,
      };
    }
  }
  if (!best) {
    const legacyNap = (wf.nonAggressionPacts || []).find(
      (p) =>
        p.expiresDay >= day &&
        ((p.actorA === actorA && p.actorB === actorB) ||
          (p.actorA === actorB && p.actorB === actorA))
    );
    if (legacyNap) {
      return {
        id: `legacy-nap-${actorA}-${actorB}`,
        actorA: legacyNap.actorA,
        actorB: legacyNap.actorB,
        tier: 'nap',
        startedDay: 1,
        expiresDay: legacyNap.expiresDay,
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
  const active = getActiveTreatyBetween(warfare, actorA, actorB, day);
  if (!active) return false;
  return TREATY_TIER_ORDER[active.tier] >= TREATY_TIER_ORDER[minTier];
}

export function hasActiveBloodVendetta(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string,
  day: number
): boolean {
  const wf = normalizeWarfareState(warfare);
  return (wf.bloodVendettas || []).some(
    (v) =>
      v.expiresDay >= day &&
      ((v.actorA === actorA && v.actorB === actorB) ||
        (v.actorA === actorB && v.actorB === actorA))
  );
}

/** Market/Smuggling Pact modifiers: -15% customs in partner home city, -20% broker tax on partner specialties. */
export function getTradePactModifiers(
  state: GameState,
  cityId: string,
  commodityId?: string,
  actorId: string = 'player'
): { customsRiskMult: number; brokerTaxMult: number; homePartnerNames: string[] } {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  let customsRiskMult = 1.0;
  let brokerTaxMult = 1.0;
  const homePartnerNames: string[] = [];

  for (const don of Object.values(world.dons)) {
    if (!hasTreatyTierOrHigher(wf, actorId, don.id, 'trade', state.day)) continue;
    if (don.homeCityId === cityId) {
      customsRiskMult = Math.min(customsRiskMult, 0.85);
      homePartnerNames.push(don.nameEn);
    }
    if (commodityId && (don.specialtyCommodities || []).includes(commodityId)) {
      brokerTaxMult = Math.min(brokerTaxMult, 0.8);
    }
  }
  return { customsRiskMult, brokerTaxMult, homePartnerNames };
}

/** Defensive Pact City Overwatch bonus (+15% tactical defense inside a Defensive/Blood Pact partner's home city). */
export function getDefensiveOverwatchBonus(
  state: GameState,
  cityId: string,
  actorId: string = 'player'
): number {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  for (const don of Object.values(world.dons)) {
    if (don.homeCityId !== cityId) continue;
    if (hasTreatyTierOrHigher(wf, actorId, don.id, 'defensive', state.day)) {
      return 0.15;
    }
  }
  return 0;
}

export interface DiplomaticTreatyPreview {
  eligible: boolean;
  tier: TreatyTier;
  cost: number;
  requiredRelation: number;
  currentRelation: number;
  currentTier: TreatyTier | null;
  commonEnemyDiscount: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
}

export function getDiplomaticTreatyPreview(
  state: GameState,
  targetDonId: string,
  tier: TreatyTier,
  actorId: string = 'player'
): DiplomaticTreatyPreview {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  const cfg = TREATY_CONFIG[tier];
  const oath = getOathbreakerPenalties(wf, state.day);
  const currentTreaty = don ? getActiveTreatyBetween(wf, actorId, targetDonId, state.day) : null;
  const currentTier = currentTreaty?.tier ?? null;
  const commonEnemies = don ? getCommonEnemies(state, targetDonId, actorId) : [];
  const hasCommonEnemy = commonEnemies.length > 0 && (tier === 'defensive' || tier === 'blood');

  const combinedNw = safeNonNeg(don?.netWorth) + safeNonNeg(getNetWorth(state, actorId));
  const rawCost = Math.max(cfg.baseCost, Math.round((combinedNw * cfg.nwRate) / 500) * 500);
  const discountedCost = hasCommonEnemy ? Math.max(3_000, Math.round((rawCost * 0.65) / 500) * 500) : rawCost;
  const cost = Math.round((discountedCost * oath.costMult) / 500) * 500;

  const baseReqRel = hasCommonEnemy ? Math.max(-10, cfg.minRelation - 20) : cfg.minRelation;
  const requiredRelation = Math.min(95, baseReqRel + oath.relationReqPenalty);
  const currentRelation = don?.relation ?? 0;
  const totalFunds =
    safeNonNeg(state.dirtyCash) + safeNonNeg(state.cleanCash) + safeNonNeg(state.bank?.checking);

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (isActionCrisisLocked(state) || isLayingLow(state)) {
    lockReasonAr = 'مقفل أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Locked during crisis or Go Dark.';
  } else if (!don) {
    lockReasonAr = 'العائلة غير موجودة.';
    lockReasonEn = 'Target family not found.';
  } else if (isAtWar(wf, actorId, targetDonId, state.day)) {
    lockReasonAr = 'لا يمكن توقيع معاهدة أثناء حرب مفتوحة.';
    lockReasonEn = 'Cannot sign a treaty during open war.';
  } else if (hasActiveBloodVendetta(wf, actorId, targetDonId, state.day)) {
    lockReasonAr = 'بينكما ثأر دم مفتوح (Blood Vendetta) — الدبلوماسية مغلقة حتى انتهائه.';
    lockReasonEn = 'Active Blood Vendetta — diplomacy blocked until it expires.';
  } else if (currentTier && TREATY_TIER_ORDER[currentTier] >= TREATY_TIER_ORDER[tier]) {
    lockReasonAr = 'لديك معاهدة مساوية أو أعلى بالفعل مع هذه العائلة.';
    lockReasonEn = 'You already hold an equal or higher treaty with this family.';
  } else if (
    tier === 'blood' &&
    getActorAllies(wf, actorId).length >= DIPLOMACY_CONFIG.maxAlliancesPerActor
  ) {
    lockReasonAr = `وصلت لسقف مواثيق الدم (${DIPLOMACY_CONFIG.maxAlliancesPerActor} حلفاء كحد أقصى).`;
    lockReasonEn = `Max Blood Pacts reached (${DIPLOMACY_CONFIG.maxAlliancesPerActor} max).`;
  } else if (
    tier === 'blood' &&
    getActorAllies(wf, targetDonId).length >= DIPLOMACY_CONFIG.maxAlliancesPerActor
  ) {
    lockReasonAr = 'هذه العائلة وصلت للحد الأقصى من مواثيق الدم (2).';
    lockReasonEn = 'This Don already holds the maximum 2 Blood Pacts.';
  } else if (currentRelation < requiredRelation) {
    lockReasonAr = `يتطلب علاقة ${requiredRelation}+ (الحالية ${currentRelation})${oath.isActive ? ' [عقوبة الغدر +25]' : ''}.`;
    lockReasonEn = `Requires ${requiredRelation}+ relation (currently ${currentRelation})${oath.isActive ? ' [Oathbreaker +25]' : ''}.`;
  } else if (totalFunds < cost) {
    lockReasonAr = `تحتاج $${formatUsd(cost)} لتوقيع ${cfg.nameAr}.`;
    lockReasonEn = `Need $${formatUsd(cost)} to seal ${cfg.nameEn}.`;
  }

  return {
    eligible: lockReasonEn === '',
    tier,
    cost,
    requiredRelation,
    currentRelation,
    currentTier,
    commonEnemyDiscount: hasCommonEnemy,
    lockReasonAr,
    lockReasonEn,
  };
}

/** Signs or upgrades a Diplomatic Treaty (Works in BOTH Tycoon and Domination modes!). */
export function signDiplomaticTreaty(
  state: GameState,
  targetDonId: string,
  tier: TreatyTier,
  actorId: string = 'player'
): GameState {
  const prev = getDiplomaticTreatyPreview(state, targetDonId, tier, actorId);
  if (!prev.eligible) return state;

  const paid = spendWarFunds(state, prev.cost);
  if (!paid) return state;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  if (!don) return state;

  const cfg = TREATY_CONFIG[tier];
  const expiresDay = cfg.durationDays > 0 ? state.day + cfg.durationDays : 0;
  const treaty: DiplomaticTreaty = {
    id: `treaty-${tier}-${actorId}-${targetDonId}-${state.day}`,
    actorA: actorId,
    actorB: targetDonId,
    tier,
    startedDay: state.day,
    expiresDay,
  };

  const nextTreaties = [
    ...(wf.treaties || []).filter(
      (t) =>
        !(
          (t.actorA === actorId && t.actorB === targetDonId) ||
          (t.actorA === targetDonId && t.actorB === actorId)
        )
    ),
    treaty,
  ].slice(-32);

  // Sync legacy nonAggressionPacts & bloodAlliances so all existing checks honor Treaties 4.0 automatically
  const nextNaps: NonAggressionPact[] = [
    ...(wf.nonAggressionPacts || []).filter(
      (p) =>
        !(
          (p.actorA === actorId && p.actorB === targetDonId) ||
          (p.actorA === targetDonId && p.actorB === actorId)
        )
    ),
    {
      actorA: actorId,
      actorB: targetDonId,
      expiresDay: expiresDay > 0 ? expiresDay : state.day + 90,
    },
  ].slice(-24);

  let nextBloodAlliances = [...(wf.bloodAlliances || [])];
  if (tier === 'blood' && !areBloodAllies(wf, actorId, targetDonId)) {
    const ba: BloodAlliance = {
      id: `ally-${actorId}-${targetDonId}-${state.day}`,
      actorA: actorId,
      actorB: targetDonId,
      formedDay: state.day,
    };
    nextBloodAlliances = [...nextBloodAlliances, ba];
  }

  const nextRel = Math.min(100, don.relation + cfg.relGain);
  const shareCash = Math.round(prev.cost * 0.45);
  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    rivals: state.rivals.map((rv) =>
      rv.id === targetDonId
        ? {
            ...rv,
            relation: nextRel,
            netWorth: safeNonNeg(rv.netWorth) + shareCash,
            lastActionAr: `وقّع معك ${cfg.nameAr}.`,
            lastActionEn: `Signed a ${cfg.nameEn} with you.`,
          }
        : rv
    ),
    syndicateWorld: {
      ...world,
      dons: {
        ...world.dons,
        [targetDonId]: {
          ...don,
          relation: nextRel,
          cash: safeNonNeg(don.cash) + shareCash,
          netWorth: safeNonNeg(don.netWorth) + shareCash,
          lastActionAr: `وقّع معك ${cfg.nameAr}.`,
          lastActionEn: `Signed a ${cfg.nameEn} with you.`,
        },
      },
    },
    warfare: {
      ...wf,
      donRelations: buildFullDonRelationsMatrix(state),
      treaties: nextTreaties,
      nonAggressionPacts: nextNaps,
      bloodAlliances: nextBloodAlliances,
    },
  };

  next = shiftUnderworldRep(
    next,
    cfg.honorGain,
    `توقيع ${cfg.nameAr} مع ${withDonTitleAr(don.nameAr)}`,
    `Signed ${cfg.nameEn} with ${withDonTitleEn(don.nameEn)}`
  );
  next = appendWarLog(
    next,
    'success',
    `معاهدة دبلوماسية! وقّعت ${cfg.nameAr} مع ${withDonTitleAr(don.nameAr)} ($${formatUsd(prev.cost)}) — ${cfg.descAr}`,
    `TREATY SEALED! Signed ${cfg.nameEn} with ${withDonTitleEn(don.nameEn)} ($${formatUsd(prev.cost)}) — ${cfg.descEn}`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_treaty_signed',
    cityId: don.homeCityId,
    cashDelta: -prev.cost,
    titleAr: `${cfg.nameAr} مع ${don.nameAr}`,
    titleEn: `${cfg.nameEn} with ${don.nameEn}`,
    detailAr: cfg.descAr,
    detailEn: cfg.descEn,
    severity: 'positive',
  });
}

/** Formally dissolves any active treaty (NAP / Trade / Defensive / Blood Pact) with tiered penalties. */
export function breakDiplomaticTreaty(
  state: GameState,
  targetDonId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const existing = getActiveTreatyBetween(wf, actorId, targetDonId, state.day);
  if (!existing) return state;

  const cfg = TREATY_CONFIG[existing.tier];
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  const nextRel = don ? Math.max(-100, don.relation + cfg.breakRelPenalty) : -40;

  const nextTreaties = (wf.treaties || []).filter(
    (t) =>
      !(
        (t.actorA === actorId && t.actorB === targetDonId) ||
        (t.actorA === targetDonId && t.actorB === actorId)
      )
  );
  const nextNaps = (wf.nonAggressionPacts || []).filter(
    (p) =>
      !(
        (p.actorA === actorId && p.actorB === targetDonId) ||
        (p.actorA === targetDonId && p.actorB === actorId)
      )
  );
  const nextBlood = (wf.bloodAlliances || []).filter(
    (a) =>
      !(
        (a.actorA === actorId && a.actorB === targetDonId) ||
        (a.actorA === targetDonId && a.actorB === actorId)
      )
  );

  let next: GameState = {
    ...state,
    rivals: state.rivals.map((rv) =>
      rv.id === targetDonId
        ? {
            ...rv,
            relation: nextRel,
            betrayedByPlayer: existing.tier === 'blood' || existing.tier === 'defensive' ? true : rv.betrayedByPlayer,
            lastActionAr: `فسختَ ${cfg.nameAr} معه!`,
            lastActionEn: `You dissolved your ${cfg.nameEn}!`,
          }
        : rv
    ),
    syndicateWorld: don
      ? {
          ...world,
          dons: {
            ...world.dons,
            [targetDonId]: {
              ...don,
              relation: nextRel,
              betrayedByPlayer: existing.tier === 'blood' || existing.tier === 'defensive' ? true : don.betrayedByPlayer,
            },
          },
        }
      : state.syndicateWorld,
    warfare: {
      ...wf,
      treaties: nextTreaties,
      nonAggressionPacts: nextNaps,
      bloodAlliances: nextBlood,
      pendingCallToArms:
        wf.pendingCallToArms?.allyId === targetDonId ? null : wf.pendingCallToArms ?? null,
      oathbreakerUntilDay: Math.max(
        safeNonNegInt(wf.oathbreakerUntilDay),
        state.day + cfg.breakOathDays
      ),
    },
  };
  next = shiftUnderworldRep(
    next,
    cfg.breakHonorPenalty,
    `فسخ ${cfg.nameAr} مع ${don?.nameAr || targetDonId}`,
    `Dissolved ${cfg.nameEn} with ${don?.nameEn || targetDonId}`
  );
  return appendWarLog(
    next,
    'warn',
    `فسخ معاهدة! ألغيت ${cfg.nameAr} مع ${don?.nameAr || targetDonId} (${cfg.breakRelPenalty} علاقة • ${cfg.breakHonorPenalty} سمعة • غادر ${cfg.breakOathDays}ي).`,
    `TREATY BROKEN! Dissolved ${cfg.nameEn} with ${don?.nameEn || targetDonId} (${cfg.breakRelPenalty} rel • ${cfg.breakHonorPenalty} Standing • ${cfg.breakOathDays}d Oathbreaker).`
  );
}

/**
 * Mafia 4.0 Blood-Price Penance: Pay 10% NW (floor $30,000) to the Commission families
 * to clear the Oathbreaker mark early and restore +50 Underworld Honor!
 */
export function getBloodPricePenanceCost(state: GameState, actorId: string = 'player'): number {
  const nw = safeNonNeg(getNetWorth(state, actorId));
  return Math.max(30_000, Math.round((nw * 0.1) / 1_000) * 1_000);
}

export function payBloodPricePenance(
  state: GameState,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const oath = getOathbreakerPenalties(wf, state.day);
  if (!oath.isActive) return state;

  const cost = getBloodPricePenanceCost(state, actorId);
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    warfare: {
      ...wf,
      oathbreakerUntilDay: 0,
    },
  };
  next = shiftUnderworldRep(
    next,
    50,
    'دفع دية الدم لتطهير وصمة الغادر أمام المجلس',
    'Paid Blood-Price Penance to clear Oathbreaker mark'
  );
  next = appendWarLog(
    next,
    'success',
    `تطهير الشرف! دفعت دية الدم ($${formatUsd(cost)}) فأُلغيت وصمة الغادر فورًا (+50 شرف)!`,
    `BLOOD-PRICE PENANCE PAID! Spent $${formatUsd(cost)} to erase your Oathbreaker mark (+50 Honor)!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_blood_penance',
    cityId: state.cityId,
    cashDelta: -cost,
    titleAr: 'دية الدم (تطهير وصمة الغادر)',
    titleEn: 'Blood-Price Penance (Clear Oathbreaker)',
    detailAr: 'إلغاء فوري لوصمة الغادر +50 شرف',
    detailEn: 'Cleared Oathbreaker mark & restored +50 Honor',
    severity: 'neutral',
  });
}

/**
 * Symmetric Defensive Pact Auto-Join:
 * Whenever `attackerId` starts an open war against `defenderId`, every AI Don holding
 * a Defensive Pact or Blood Pact with `defenderId` automatically enters war against `attackerId`!
 */
export function triggerDefensivePactAutoJoin(
  state: GameState,
  defenderId: string,
  attackerId: string
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const attackerDon = world.dons[attackerId];
  const defenderDon = world.dons[defenderId];
  const addedWars: CartelWar[] = [];
  let matrix = buildFullDonRelationsMatrix(state);
  const joinedNamesAr: string[] = [];
  const joinedNamesEn: string[] = [];

  for (const candidate of Object.values(world.dons)) {
    if (candidate.id === defenderId || candidate.id === attackerId) continue;
    if (!hasTreatyTierOrHigher(wf, candidate.id, defenderId, 'defensive', state.day)) continue;
    if (hasTreatyTierOrHigher(wf, candidate.id, attackerId, 'defensive', state.day)) continue;
    if (isAtWar(wf, candidate.id, attackerId, state.day)) continue;
    if (attackerDon && isCommissionGraceActive(attackerDon, state.day)) continue;

    addedWars.push({
      id: `war-defpact-${candidate.id}-${attackerId}-${state.day}`,
      actorA: candidate.id,
      actorB: attackerId,
      startedDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
      aggressorId: attackerId,
      warGoal: 'turf_conquest',
      lastClashDay: state.day,
      casualtiesA: 0,
      casualtiesB: 0,
      battlesWonA: 0,
      battlesWonB: 0,
      sitesBurnedA: 0,
      sitesBurnedB: 0,
      cashLootedA: 0,
      cashLootedB: 0,
      warScoreA: 0,
      stanceA: 'guerrilla',
      stanceB: 'guerrilla',
      exhaustionA: 0,
      exhaustionB: 0,
      recentEvents: [],
      lastStrikeDay: state.day,
    });
    if (attackerDon) {
      matrix = shiftDonPairRelation(matrix, candidate.id, attackerId, -45);
    }
    joinedNamesAr.push(candidate.nameAr);
    joinedNamesEn.push(candidate.nameEn);
  }

  if (addedWars.length === 0) return state;

  const defNameAr = defenderDon ? defenderDon.nameAr : 'عائلتك';
  const defNameEn = defenderDon ? defenderDon.nameEn : 'your syndicate';
  const attNameAr = attackerDon ? attackerDon.nameAr : 'عائلتك';
  const attNameEn = attackerDon ? attackerDon.nameEn : 'you';

  return appendWarLog(
    {
      ...state,
      warfare: {
        ...wf,
        donRelations: matrix,
        activeWars: [...wf.activeWars, ...addedWars],
      },
    },
    'danger',
    `تفعيل حلف الدفاع المشترك! انضم ${joinedNamesAr.join(' و')} تلقائيًا للحرب دفاعًا عن ${defNameAr} ضد ${attNameAr}!`,
    `DEFENSIVE PACT TRIGGERED! ${joinedNamesEn.join(' & ')} automatically entered war defending ${defNameEn} against ${attNameEn}!`
  );
}

/** Daily Treaties Tick (runs in BOTH Tycoon & Domination): prunes expired treaties, applies Oathbreaker vassal decay, & runs symmetric AI treaty formation. */
export function processTreatiesDailyTick(
  state: GameState,
  actorId: string = 'player'
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);

  // 1. Prune expired treaties & blood vendettas
  const liveTreaties = (wf.treaties || []).filter(
    (t) =>
      (t.expiresDay === 0 || t.expiresDay >= state.day) &&
      (t.actorA === actorId || Boolean(world.dons[t.actorA])) &&
      (t.actorB === actorId || Boolean(world.dons[t.actorB]))
  );
  const liveVendettas = (wf.bloodVendettas || []).filter((v) => v.expiresDay >= state.day);

  // 2. Oathbreaker real teeth: -2 vassal loyalty/day while Oathbreaker mark is active
  const oath = getOathbreakerPenalties(wf, state.day);
  let nextRising = world.risingCrews;
  let nextDons = world.dons;
  if (oath.isActive) {
    nextRising = Object.fromEntries(
      Object.entries(world.risingCrews).map(([id, c]) => [
        id,
        c.sponsorId === actorId
          ? { ...c, sponsorLoyalty: Math.max(0, (c.sponsorLoyalty ?? 60) - oath.vassalLoyaltyDailyDrop) }
          : c,
      ])
    );
    nextDons = Object.fromEntries(
      Object.entries(world.dons).map(([id, d]) => [
        id,
        d.sponsorId === actorId
          ? { ...d, sponsorLoyalty: Math.max(0, (d.sponsorLoyalty ?? 60) - oath.vassalLoyaltyDailyDrop) }
          : d,
      ])
    );
  }

  let cur: GameState = {
    ...state,
    syndicateWorld: { ...world, risingCrews: nextRising, dons: nextDons },
    warfare: {
      ...wf,
      treaties: liveTreaties,
      bloodVendettas: liveVendettas,
    },
  };

  // 3. Symmetric AI-to-AI Treaty Ladder (forms Trade / Defensive Pacts every 5 days so living Blocs emerge in both Tycoon & Domination)
  const dons = Object.values(nextDons);
  if (dons.length >= 2 && state.day >= 5 && state.day % 5 === 0) {
    const r = nextRand(((cur.prngState ^ Math.imul(state.day + 43, 0x9e3779b9)) >>> 0) || 613);
    cur = { ...cur, prngState: r.nextState };
    if (r.value < 0.42) {
      const curWf = normalizeWarfareState(cur.warfare);
      const matrix = buildFullDonRelationsMatrix(cur);
      for (let i = 0; i < dons.length; i++) {
        let signed = false;
        for (let j = i + 1; j < dons.length; j++) {
          const a = dons[i];
          const b = dons[j];
          if (isAtWar(curWf, a.id, b.id, state.day)) continue;
          const rel = matrix[a.id]?.[b.id] ?? 0;
          const existing = getActiveTreatyBetween(curWf, a.id, b.id, state.day);
          let nextTier: TreatyTier | null = null;
          if (!existing && rel >= 10) nextTier = 'trade';
          else if (existing?.tier === 'trade' && rel >= 26) nextTier = 'defensive';
          if (!nextTier) continue;

          const cfg = TREATY_CONFIG[nextTier];
          const aiTreaty: DiplomaticTreaty = {
            id: `treaty-ai-${nextTier}-${a.id}-${b.id}-${state.day}`,
            actorA: a.id,
            actorB: b.id,
            tier: nextTier,
            startedDay: state.day,
            expiresDay: state.day + cfg.durationDays,
          };
          const updatedMatrix = shiftDonPairRelation(matrix, a.id, b.id, 10);
          cur = appendWarLog(
            {
              ...cur,
              warfare: {
                ...curWf,
                donRelations: updatedMatrix,
                treaties: [
                  ...(curWf.treaties || []).filter(
                    (t) =>
                      !(
                        (t.actorA === a.id && t.actorB === b.id) ||
                        (t.actorA === b.id && t.actorB === a.id)
                      )
                  ),
                  aiTreaty,
                ].slice(-32),
              },
            },
            'rival',
            `تحرك دبلوماسي! وقّع ${withDonTitleAr(a.nameAr)} و${withDonTitleAr(b.nameAr)} ${cfg.nameAr}!`,
            `AI DIPLOMACY! ${withDonTitleEn(a.nameEn)} & ${withDonTitleEn(b.nameEn)} signed a ${cfg.nameEn}!`
          );
          signed = true;
          break;
        }
        if (signed) break;
      }
    }
  }

  return cur;
}
