import { getModeConfig } from '../data/modes';
import { isLayingLow } from './heatOps';
import { recordLedger } from './ledger';
import { getActiveFirepower } from './combat';
import {
  clamp,
  formatUsd,
  isActionCrisisLocked,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { applySabotageMarketShareHit } from './monopoly';
import { nextRand } from './prng';
import { adjustSyndicateDonTreasury, syncRivalsToSyndicateWorld } from './rivalSync';
import { normalizeSyndicateWorldState } from './syndicates';
import {
  BloodVendetta,
  CartelWar,
  CasusBelliRecord,
  GameState,
  PendingVassalMutiny,
  SecretPlot,
  SecretPlotKind,
} from './types';
import { shiftUnderworldRep } from './underworld';
import { setActorOathbreakerUntil } from './treatyQueries';
import { getAgencySuppression, recordMoleIntercept } from './wanted';
import {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  appendWarLog,
  isAtWar,
  normalizeWarfareState,
  spendWarFunds,
} from './warfareCore';
import {
  getActiveTreatyBetween,
  triggerDefensivePactAutoJoin,
} from './warfareTreaties4';

export const PLOTS4_CONFIG = {
  maxActivePlots: 3,
  redWeddingBaseCost: 24_000,
  redWeddingPrepDays: 2,
  redWeddingVendettaDays: 30,
  redWeddingOathDays: 30,
  redWeddingHonorPenalty: -250,

  buyCapoBaseCost: 20_000,
  buyCapoPrepDays: 1,
  buyCapoSabotageDays: 5,

  secretFundingBaseCost: 25_000,
  secretFundingFpBoost: 35,

  councilCoupBaseCost: 32_000,
  councilCoupPrepDays: 2,
  councilCoupMinCoConspirators: 2,

  cartelMoleDailyExpBase: 5,
  cartelMoleDailyExpWar: 9,
  cartelMoleBurnThreshold: 85,
  cartelMoleCoverBaseCost: 12_000,
  cartelMoleCoverDrop: 40,

  weaponizeLawMoleCost: 15_000,
  weaponizeLawMoleHeatGain: 32,
  weaponizeLawMoleWpGain: 180,
  weaponizeLawMoleDisruptDays: 4,
  weaponizeLawMoleExposureGain: 22,
} as const;

export function getSecretPlotCost(
  state: GameState,
  kind: SecretPlotKind,
  targetDonId: string
): number {
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  const donNw = safeNonNeg(don?.netWorth, 50_000);
  if (kind === 'red_wedding') {
    return Math.max(PLOTS4_CONFIG.redWeddingBaseCost, Math.round((donNw * 0.05) / 500) * 500);
  }
  if (kind === 'buy_capo' || kind === 'subvert_vassal') {
    return Math.max(PLOTS4_CONFIG.buyCapoBaseCost, Math.round((donNw * 0.04) / 500) * 500);
  }
  if (kind === 'secret_funding') {
    return Math.max(PLOTS4_CONFIG.secretFundingBaseCost, Math.round((donNw * 0.05) / 500) * 500);
  }
  return Math.max(PLOTS4_CONFIG.councilCoupBaseCost, Math.round((donNw * 0.06) / 500) * 500);
}

/**
 * Initiates a Shadow Conspiracy (`red_wedding`, `buy_capo`, `secret_funding`, `council_coup`).
 * Works in BOTH Tycoon and Domination modes!
 */
export function initiateSecretPlot(
  state: GameState,
  payload: {
    kind: SecretPlotKind;
    targetDonId: string;
    coConspiratorIds?: string[];
  },
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const existingPlots = wf.activePlots || [];
  if (existingPlots.filter((p) => p.initiatorId === actorId).length >= PLOTS4_CONFIG.maxActivePlots) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const target = world.dons[payload.targetDonId];
  if (!target) return state;

  // Avoid duplicate active plot of same kind on same target
  if (existingPlots.some((p) => p.initiatorId === actorId && p.kind === payload.kind && p.targetId === payload.targetDonId)) {
    return state;
  }

  let coConspirators: string[] = [];
  if (payload.kind === 'council_coup') {
    if (state.council.godfatherId !== payload.targetDonId || state.council.godfatherId === actorId) {
      return state;
    }
    const eligibleDons = Object.values(world.dons).filter(
      (d) =>
        d.id !== payload.targetDonId &&
        (d.relation >= 15 || Boolean(d.bribedForElection))
    );
    const requested = (payload.coConspiratorIds || []).filter((id) =>
      eligibleDons.some((d) => d.id === id)
    );
    coConspirators =
      requested.length >= PLOTS4_CONFIG.councilCoupMinCoConspirators
        ? requested
        : eligibleDons.slice(0, 3).map((d) => d.id);
    if (coConspirators.length < PLOTS4_CONFIG.councilCoupMinCoConspirators) return state;
  }

  const cost = getSecretPlotCost(state, payload.kind, payload.targetDonId);
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  const hasMole = safeNonNegInt(wf.donIntel?.[payload.targetDonId]?.moleUntilDay) > state.day;
  const prepDays =
    payload.kind === 'red_wedding'
      ? PLOTS4_CONFIG.redWeddingPrepDays
      : payload.kind === 'buy_capo' || payload.kind === 'subvert_vassal'
      ? PLOTS4_CONFIG.buyCapoPrepDays
      : payload.kind === 'secret_funding'
      ? 0
      : PLOTS4_CONFIG.councilCoupPrepDays;

  const baseSecrecy =
    payload.kind === 'red_wedding'
      ? 80
      : payload.kind === 'buy_capo' || payload.kind === 'subvert_vassal'
      ? 82
      : payload.kind === 'secret_funding'
      ? 78
      : 75 - Math.max(0, coConspirators.length - 2) * 8;
  const secrecy = clamp(baseSecrecy + (hasMole ? 12 : 0), 40, 96);

  const plot: SecretPlot = {
    id: `plot-${payload.kind}-${payload.targetDonId}-${state.day}`,
    kind: payload.kind,
    initiatorId: actorId,
    targetId: payload.targetDonId,
    coConspirators,
    secrecyPct: secrecy,
    startedDay: state.day,
    readyDay: state.day + prepDays,
    fundedAmount: cost,
  };

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    warfare: {
      ...wf,
      activePlots: [...existingPlots, plot],
    },
  };

  // Secret funding executes immediately on day 0
  if (payload.kind === 'secret_funding') {
    return executeSecretPlot(next, plot.id, actorId);
  }

  const kindLabelAr =
    payload.kind === 'red_wedding'
      ? 'الزفاف الأحمر (كمين القمة الغادر)'
      : payload.kind === 'buy_capo'
      ? 'شراء كابو / انقلاب تابع'
      : 'مؤامرة انقلاب ليلة السكاكين الطويلة';
  const kindLabelEn =
    payload.kind === 'red_wedding'
      ? 'The Red Wedding (Summit Ambush)'
      : payload.kind === 'buy_capo'
      ? 'Capo / Vassal Subversion'
      : 'Night of the Long Knives (Coup Conspiracy)';

  next = appendWarLog(
    next,
    'warn',
    `مؤامرة سرية قيد الإعداد! بدأت «${kindLabelAr}» ضد ${withDonTitleAr(target.nameAr)} ($${formatUsd(cost)} • جاهزة في اليوم ${plot.readyDay} • سرية ${secrecy}%).`,
    `SHADOW PLOT LAUNCHED! Preparing "${kindLabelEn}" against ${withDonTitleEn(target.nameEn)} ($${formatUsd(cost)} • Ready Day ${plot.readyDay} • ${secrecy}% Secrecy).`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_secret_plot_init',
    cityId: target.homeCityId,
    cashDelta: -cost,
    titleAr: `إعداد مؤامرة: ${kindLabelAr}`,
    titleEn: `Initiated Plot: ${kindLabelEn}`,
    detailAr: `الهدف: ${target.nameAr} • جاهزة باليوم ${plot.readyDay}`,
    detailEn: `Target: ${target.nameEn} • Ready Day ${plot.readyDay}`,
    severity: 'warn',
  });
}

export function cancelSecretPlot(state: GameState, plotId: string): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const plot = (wf.activePlots || []).find((p) => p.id === plotId);
  if (!plot) return state;
  const refund = Math.round(safeNonNeg(plot.fundedAmount) * 0.4);
  return appendWarLog(
    {
      ...state,
      dirtyCash: safeNonNeg(state.dirtyCash) + refund,
      warfare: {
        ...wf,
        activePlots: (wf.activePlots || []).filter((p) => p.id !== plotId),
      },
    },
    'info',
    `ألغيت المؤامرة السرية واسترجعت $${formatUsd(refund)} (40% من التكلفة).`,
    `Cancelled Shadow Plot and recovered $${formatUsd(refund)} (40% refund).`
  );
}

/** Executes a ready Shadow Conspiracy (`state.day >= plot.readyDay`). */
export function executeSecretPlot(
  state: GameState,
  plotId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const plot = (wf.activePlots || []).find((p) => p.id === plotId);
  if (!plot || state.day < plot.readyDay) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const target = world.dons[plot.targetId];
  const remainingPlots = (wf.activePlots || []).filter((p) => p.id !== plotId);
  if (!target) {
    return { ...state, warfare: { ...wf, activePlots: remainingPlots } };
  }

  const r = nextRand(((state.prngState ^ Math.imul(state.day + 137, 0x85ebca6b)) >>> 0) || 419);
  const allowWar = getModeConfig(state.gameMode).allowKineticWarfare;

  // --- 1. THE RED WEDDING (Treacherous Summit Ambush — works EVEN on Blood Allies!) ---
  if (plot.kind === 'red_wedding') {
    const hadTreaty = Boolean(getActiveTreatyBetween(wf, actorId, target.id, state.day));
    const siphonCash = Math.min(
      safeNonNeg(target.cash),
      Math.max(15_000, Math.round(safeNonNeg(target.cash) * 0.28))
    );
    const nextTargetFp = Math.max(20, Math.round(safeNonNeg(target.firepower) * 0.62));
    const nextTargetCash = Math.max(0, safeNonNeg(target.cash) - siphonCash);
    const nextTargetNw = Math.max(10_000, safeNonNeg(target.netWorth) - siphonCash);

    // Burn target's highest-tier unsealed site in Domination mode!
    let burnedSiteAr = '';
    let burnedSiteEn = '';
    const nextAssets = target.assets.map((a) => ({ ...a }));
    const bestSite = nextAssets
      .filter((a) => a.sealedDaysLeft <= 0)
      .sort((a, b) => b.tier - a.tier)[0];
    if (allowWar && bestSite) {
      bestSite.sealedDaysLeft = WARFARE_CONFIG.burnSealDays;
      bestSite.storedQty = 0;
      burnedSiteAr = ` وحرق أكبر منشآته (${bestSite.typeId})`;
      burnedSiteEn = ` & torched top site (${bestSite.typeId})`;
    }

    const vendetta: BloodVendetta = {
      actorA: actorId,
      actorB: target.id,
      expiresDay: state.day + PLOTS4_CONFIG.redWeddingVendettaDays,
      reasonAr: 'مذبحة الزفاف الأحمر الغادرة',
      reasonEn: 'The Red Wedding summit betrayal',
    };

    const nextWars = [...wf.activeWars];
    if (allowWar && !isAtWar(wf, actorId, target.id, state.day)) {
      const rwWar: CartelWar = {
        id: `war-rw-${actorId}-${target.id}-${state.day}`,
        actorA: actorId,
        actorB: target.id,
        startedDay: state.day,
        expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
        aggressorId: actorId,
        warGoal: 'blood_vendetta',
        lastClashDay: state.day,
        casualtiesA: 0,
        casualtiesB: 4,
        battlesWonA: 1,
        battlesWonB: 0,
        sitesBurnedA: bestSite ? 1 : 0,
        sitesBurnedB: 0,
        cashLootedA: siphonCash,
        cashLootedB: 0,
        warScoreA: 35,
        stanceA: 'total_war',
        stanceB: 'guerrilla',
        exhaustionA: 5,
        exhaustionB: 28,
        recentEvents: [
          {
            day: state.day,
            kind: 'ambush',
            attackerId: actorId,
            defenderId: target.id,
            winnerId: actorId,
            cityId: target.homeCityId,
            casualtiesAttacker: 0,
            casualtiesDefender: 4,
            cashLooted: siphonCash,
            summaryAr: `كمين الزفاف الأحمر ضد ${target.nameAr}!`,
            summaryEn: `Red Wedding summit ambush on ${target.nameEn}!`,
          },
        ],
        lastStrikeDay: state.day,
      };
      nextWars.push(rwWar);
    }

    const nextMarketControl = applySabotageMarketShareHit(
      state.marketControl,
      target.homeCityId,
      target.specialtyCommodities,
      target.id,
      actorId
    );
    const nextTreaties = (wf.treaties || []).filter(
      (t) =>
        !(
          (t.actorA === actorId && t.actorB === target.id) ||
          (t.actorA === target.id && t.actorB === actorId)
        )
    );
    const nextNaps = (wf.nonAggressionPacts || []).filter(
      (p) =>
        !(
          (p.actorA === actorId && p.actorB === target.id) ||
          (p.actorA === target.id && p.actorB === actorId)
        )
    );
    const nextBlood = (wf.bloodAlliances || []).filter(
      (a) =>
        !(
          (a.actorA === actorId && a.actorB === target.id) ||
          (a.actorA === target.id && a.actorB === actorId)
        )
    );
    const nextDisrupt = Math.max(safeNonNegInt(target.disruptedDaysLeft), 6);

    let next: GameState = {
      ...state,
      prngState: r.nextState,
      dirtyCash: safeNonNeg(state.dirtyCash) + siphonCash,
      marketControl: nextMarketControl,
      rivals: state.rivals.map((rv) =>
        rv.id === target.id
          ? {
              ...rv,
              relation: -100,
              netWorth: nextTargetNw,
              betrayedByPlayer: true,
              disruptedDaysLeft: nextDisrupt,
              lastActionAr: 'تعرّض لمذبحة الزفاف الأحمر الغادرة وأقسم بثأر دم 30 يومًا!',
              lastActionEn: 'Ambushed in your Red Wedding — swore a 30d Blood Vendetta!',
            }
          : rv
      ),
      syndicateWorld: {
        ...world,
        dons: {
          ...world.dons,
          [target.id]: {
            ...target,
            relation: -100,
            firepower: nextTargetFp,
            enforcers: Math.max(1, Math.round(nextTargetFp / 32)),
            cash: nextTargetCash,
            netWorth: nextTargetNw,
            assets: nextAssets,
            betrayedByPlayer: true,
            disruptedDaysLeft: nextDisrupt,
            lastActionAr: 'تعرّض لمذبحة الزفاف الأحمر الغادرة وأقسم بثأر دم 30 يومًا!',
            lastActionEn: 'Ambushed in your Red Wedding — swore a 30d Blood Vendetta!',
          },
        },
      },
      warfare: {
        ...wf,
        activePlots: remainingPlots,
        activeWars: nextWars,
        treaties: nextTreaties,
        nonAggressionPacts: nextNaps,
        bloodAlliances: nextBlood,
        bloodVendettas: [...(wf.bloodVendettas || []), vendetta].slice(-12),
        ...setActorOathbreakerUntil(wf, actorId, state.day + PLOTS4_CONFIG.redWeddingOathDays),
      },
    };
    next = shiftUnderworldRep(
      next,
      PLOTS4_CONFIG.redWeddingHonorPenalty,
      `مذبحة الزفاف الأحمر الغادرة ضد ${withDonTitleAr(target.nameAr)}`,
      `Red Wedding betrayal against ${withDonTitleEn(target.nameEn)}`
    );
    if (allowWar) {
      next = triggerDefensivePactAutoJoin(next, target.id, actorId);
    }
    next = appendWarLog(
      next,
      'danger',
      `الزفاف الأحمر! سحقت قمة ${withDonTitleAr(target.nameAr)} (-38% قوة نارية، +$${formatUsd(siphonCash)}${burnedSiteAr}) — ${hadTreaty ? 'تمزّقت كل المعاهدات' : 'اندلع ثأر دم'}، وصمة غادر 30ي، و-250 سمعة!`,
      `THE RED WEDDING! Ambushed ${withDonTitleEn(target.nameEn)}'s summit (-38% FP, +$${formatUsd(siphonCash)}${burnedSiteEn}) — ${hadTreaty ? 'all treaties shattered' : 'Blood Vendetta sworn'}, 30d Oathbreaker & -250 Honor!`
    );
    return recordLedger(next, {
      category: 'gang',
      kind: 'war_red_wedding',
      cityId: target.homeCityId,
      cashDelta: siphonCash,
      titleAr: `الزفاف الأحمر ضد ${target.nameAr}`,
      titleEn: `The Red Wedding vs ${target.nameEn}`,
      detailAr: `نهب $${formatUsd(siphonCash)} • ثأر دم 30ي • غادر 30ي`,
      detailEn: `Looted $${formatUsd(siphonCash)} • 30d Blood Vendetta & Oathbreaker`,
      severity: 'warn',
    });
  }

  // --- 2. BUY CAPO / SUBVERT VASSAL ---
  if (plot.kind === 'buy_capo' || plot.kind === 'subvert_vassal') {
    // Check if target sponsors a Rising Crew or Vassal Don -> flip them directly to player!
    const targetRisingVassal = Object.values(world.risingCrews).find(
      (c) => c.sponsorId === target.id
    );
    const targetDonVassal = Object.values(world.dons).find(
      (d) => d.sponsorId === target.id && d.id !== target.id
    );

    if (targetRisingVassal || targetDonVassal) {
      const flipped = targetRisingVassal || targetDonVassal!;
      const isRising = Boolean(targetRisingVassal);
      const nextRising = isRising
        ? {
            ...world.risingCrews,
            [flipped.id]: {
              ...flipped,
              sponsorId: actorId,
              sponsorLoyalty: 65,
              lastActionAr: `انقلب على ${target.nameAr} وبايعك سراً!`,
              lastActionEn: `Defected from ${target.nameEn} and pledged loyalty to you!`,
            },
          }
        : world.risingCrews;
      const nextDons = !isRising
        ? {
            ...world.dons,
            [flipped.id]: {
              ...flipped,
              sponsorId: actorId,
              sponsorLoyalty: 65,
              relation: Math.min(100, flipped.relation + 35),
              lastActionAr: `انقلب على ${target.nameAr} وبايعك سراً!`,
              lastActionEn: `Defected from ${target.nameEn} and pledged loyalty to you!`,
            },
          }
        : world.dons;
      return appendWarLog(
        {
          ...state,
          prngState: r.nextState,
          syndicateWorld: { ...world, risingCrews: nextRising, dons: nextDons },
          warfare: { ...wf, activePlots: remainingPlots },
        },
        'success',
        `انقلاب ناجح! اشتريت ولاء «${flipped.nameAr}» فانشق عن ${target.nameAr} وأصبح تابعًا لك فورًا!`,
        `VASSAL SUBVERTED! "${flipped.nameEn}" defected from ${target.nameEn} and pledged loyalty to you!`
      );
    }

    // Otherwise sabotage target's internal Capo (-40% garrison defense for 5 days!)
    const nextCapoSab = {
      ...(wf.capoSabotageUntil || {}),
      [target.id]: state.day + PLOTS4_CONFIG.buyCapoSabotageDays,
    };
    return appendWarLog(
      {
        ...state,
        prngState: r.nextState,
        warfare: {
          ...wf,
          activePlots: remainingPlots,
          capoSabotageUntil: nextCapoSab,
        },
      },
      'success',
      `خيانة داخلية! اشتريت كابو داخل عائلة ${target.nameAr} — دفاعات حامياته أضعف بـ -40% لمدة ${PLOTS4_CONFIG.buyCapoSabotageDays} أيام!`,
      `CAPO BOUGHT! An insider Capo inside ${target.nameEn}'s crew will open the gates (-40% garrison defense for ${PLOTS4_CONFIG.buyCapoSabotageDays}d)!`
    );
  }

  // --- 3. SECRET PROXY FUNDING ---
  if (plot.kind === 'secret_funding') {
    const grantCash = Math.round(safeNonNeg(plot.fundedAmount) * 0.8);
    const leaked = r.value > plot.secrecyPct / 100;
    const nextTargetFp = safeNonNeg(target.firepower) + PLOTS4_CONFIG.secretFundingFpBoost;
    const nextRel = Math.min(100, target.relation + 15);
    const nextDons = {
      ...world.dons,
      [target.id]: {
        ...target,
        cash: safeNonNeg(target.cash) + grantCash,
        netWorth: safeNonNeg(target.netWorth) + grantCash,
        firepower: nextTargetFp,
        relation: nextRel,
        lastActionAr: 'تلقى تمويلاً وسلاحًا سريًا عزّز قواته (+35 FP)!',
        lastActionEn: 'Received clandestine cash & arms shipment (+35 FP)!',
      },
    };

    // If leaked, check who target is currently fighting -> victim learns you funded their enemy!
    const activeTargetWar = wf.activeWars.find(
      (w) =>
        w.expiresDay >= state.day &&
        (w.actorA === target.id || w.actorB === target.id) &&
        w.actorA !== actorId &&
        w.actorB !== actorId
    );
    const victimId = activeTargetWar
      ? activeTargetWar.actorA === target.id
        ? activeTargetWar.actorB
        : activeTargetWar.actorA
      : null;
    const victimDon = victimId ? nextDons[victimId] : undefined;

    const nextGrievances = [...wf.grievances];
    let nextTreaties = [...(wf.treaties || [])];
    let nextBlood = [...(wf.bloodAlliances || [])];
    const hadTreatyWithVictim =
      Boolean(victimDon) &&
      (Boolean(getActiveTreatyBetween(wf, actorId, victimDon!.id, state.day)) ||
        (wf.bloodAlliances || []).some(
          (a) =>
            (a.actorA === actorId && a.actorB === victimDon!.id) ||
            (a.actorA === victimDon!.id && a.actorB === actorId)
        ));
    let nextOathPatch: { oathbreakerUntilDay: number; oathbreakerByActor: Record<string, number> } = {
      oathbreakerUntilDay: safeNonNegInt(wf.oathbreakerUntilDay),
      oathbreakerByActor: { ...(wf.oathbreakerByActor || {}) },
    };
    if (leaked && victimDon) {
      nextDons[victimDon.id] = {
        ...victimDon,
        relation: Math.max(-100, victimDon.relation - 45),
      };
      nextTreaties = nextTreaties.filter(
        (t) =>
          !(
            (t.actorA === actorId && t.actorB === victimDon.id) ||
            (t.actorA === victimDon.id && t.actorB === actorId)
          )
      );
      nextBlood = nextBlood.filter(
        (a) =>
          !(
            (a.actorA === actorId && a.actorB === victimDon.id) ||
            (a.actorA === victimDon.id && a.actorB === actorId)
          )
      );
      if (hadTreatyWithVictim) {
        nextOathPatch = setActorOathbreakerUntil(wf, actorId, state.day + 15);
      }
      const cb: CasusBelliRecord = {
        id: `cb-sfun-${victimDon.id}-${actorId}-${state.day}`,
        victimId: victimDon.id,
        againstId: actorId,
        reasonAr: `موّلت عدوّه ${target.nameAr} سرًا أثناء الحرب`,
        reasonEn: `Secretly funded their enemy ${target.nameEn} during war`,
        createdDay: state.day,
        expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
        consumed: false,
      };
      nextGrievances.push(cb);
    }

    return appendWarLog(
      {
        ...state,
        prngState: r.nextState,
        rivals: state.rivals.map((rv) =>
          nextDons[rv.id]
            ? { ...rv, netWorth: nextDons[rv.id].netWorth, relation: nextDons[rv.id].relation }
            : rv
        ),
        syndicateWorld: { ...world, dons: nextDons },
        warfare: {
          ...wf,
          activePlots: remainingPlots,
          treaties: nextTreaties,
          bloodAlliances: nextBlood,
          grievances: nextGrievances.slice(-WARFARE_CONSTANTS.grievancesCap),
          ...nextOathPatch,
        },
      },
      leaked && victimDon ? 'danger' : 'success',
      leaked && victimDon
        ? `تمويل سري مكشوف! عزّزت ${target.nameAr} (+35 FP) لكن اكتشف ${victimDon.nameAr} الأمر (-45 علاقة${hadTreatyWithVictim ? ' ووصمة غادر' : ''})!`
        : `تمويل سري ناجح! زوّدت ${target.nameAr} بـ +$${formatUsd(grantCash)} و+35 FP (+15 علاقة) دون أن يكشفك أحد!`,
      leaked && victimDon
        ? `FUNDING LEAKED! Boosted ${target.nameEn} (+35 FP), but ${victimDon.nameEn} uncovered it (-45 rel${hadTreatyWithVictim ? ' & Oathbreaker' : ''})!`
        : `SECRET FUNDING DELIVERED! Sent +$${formatUsd(grantCash)} & +35 FP to ${target.nameEn} (+15 rel) undetected!`
    );
  }

  // --- 4. SECRET GODFATHER COUP CONSPIRACY (Night of the Long Knives) ---
  if (plot.kind !== 'council_coup') {
    return { ...state, warfare: { ...wf, activePlots: remainingPlots } };
  }
  if (state.council.godfatherId !== plot.targetId) {
    const abortRefund = Math.round(safeNonNeg(plot.fundedAmount) * 0.5);
    return appendWarLog(
      {
        ...state,
        dirtyCash: safeNonNeg(state.dirtyCash) + abortRefund,
        warfare: { ...wf, activePlots: remainingPlots },
      },
      'info',
      `أُلغي انقلاب العرّاب تلقائيًا لأن ${target.nameAr} لم يعد في كرسي العرّاب (استرداد 50%: $${formatUsd(abortRefund)}).`,
      `Council Coup aborted automatically because ${target.nameEn} is no longer Godfather (50% refund: $${formatUsd(abortRefund)}).`
    );
  }
  const conspiratorSet = new Set(plot.coConspirators || []);
  const nextRivals = state.rivals.map((rv) => {
    if (rv.id === target.id) {
      return {
        ...rv,
        relation: Math.max(-100, rv.relation - 55),
        lastActionAr: 'تعرّض لانقلاب ليلة السكاكين الطويلة وسقطت شرعيته!',
        lastActionEn: 'Hit by a Night of the Long Knives coup — legitimacy collapsed!',
      };
    }
    if (conspiratorSet.has(rv.id)) {
      return {
        ...rv,
        bribedForElection: true,
        relation: Math.min(100, rv.relation + 12),
      };
    }
    return rv;
  });

  const syncedWorld = syncRivalsToSyndicateWorld(world, nextRivals);
  const nextDons = { ...(syncedWorld?.dons || world.dons) };
  if (nextDons[target.id]) {
    nextDons[target.id] = {
      ...nextDons[target.id],
      firepower: Math.max(30, Math.round(safeNonNeg(nextDons[target.id].firepower) * 0.75)),
    };
  }

  return appendWarLog(
    {
      ...state,
      prngState: r.nextState,
      rivals: nextRivals,
      syndicateWorld: { ...world, dons: nextDons },
      council: {
        ...state.council,
        legitimacy: 45,
        electionPending: true,
        electionDeadlineTs: null,
      },
      warfare: { ...wf, activePlots: remainingPlots },
    },
    'success',
    `ليلة السكاكين الطويلة! نفّذت الانقلاب السري ضد العرّاب ${target.nameAr} مع ${conspiratorSet.size} متآمرين (أصواتهم مضمونة لك) وفُرضت انتخابات طارئة فورية!`,
    `NIGHT OF THE LONG KNIVES! Coup triggered against Godfather ${target.nameEn} with ${conspiratorSet.size} locked conspirators — Emergency Snap Election called!`
  );
}

/** Cover Cartel Mole Tracks (-40% moleExposure) or Extract Cartel Mole safely before burn! */
export function manageCartelMole(
  state: GameState,
  targetDonId: string,
  action: 'cover_tracks' | 'extract'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const rec = wf.donIntel?.[targetDonId];
  if (!rec || rec.moleUntilDay <= state.day) return state;

  if (action === 'extract') {
    return appendWarLog(
      {
        ...state,
        warfare: {
          ...wf,
          donIntel: {
            ...(wf.donIntel || {}),
            [targetDonId]: { ...rec, moleUntilDay: 0, moleExposure: 0 },
          },
        },
      },
      'info',
      `تم سحب مخبر الكارتيل «${rec.moleCodenameAr || targetDonId}» بأمان قبل انكشافه.`,
      `Safely extracted Cartel Mole "${rec.moleCodenameEn || targetDonId}" before burn.`
    );
  }

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  const cost = Math.max(
    PLOTS4_CONFIG.cartelMoleCoverBaseCost,
    Math.round((safeNonNeg(don?.netWorth, 50_000) * 0.025) / 500) * 500
  );
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  const nextExp = Math.max(0, safeNonNegInt(rec.moleExposure) - PLOTS4_CONFIG.cartelMoleCoverDrop);
  return appendWarLog(
    {
      ...state,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      warfare: {
        ...wf,
        donIntel: {
          ...(wf.donIntel || {}),
          [targetDonId]: { ...rec, moleExposure: nextExp },
        },
      },
    },
    'success',
    `تم تغطية آثار مخبرك «${rec.moleCodenameAr || targetDonId}» (-$${formatUsd(cost)}) — انخفض الانكشاف إلى ${nextExp}%.`,
    `Covered Cartel Mole "${rec.moleCodenameEn || targetDonId}" tracks (-$${formatUsd(cost)}) — Exposure dropped to ${nextExp}%.`
  );
}

/**
 * Cross-Pillar Synergy (Law 3.0 × Mafia 4.0):
 * Weaponize an active FBI or DEA Law Mole against a rival Don — hits rival with +32% Heat, +180 WP,
 * -12% cash & 4d disruption with ZERO Mafia Infamy (only raises your Law Mole's exposure +22%)!
 */
export function weaponizeLawMoleAgainstDon(
  state: GameState,
  targetDonId: string,
  agency: 'fbi' | 'customs_dea',
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state) || isLayingLow(state)) return state;
  if (getAgencySuppression(state, agency) <= 0) return state;

  const wf = normalizeWarfareState(state.warfare);
  if (state.day < safeNonNegInt(wf.proxyStrikeCooldownUntil, 1)) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const don = world.dons[targetDonId];
  if (!don) return state;

  const cost = Math.max(
    PLOTS4_CONFIG.weaponizeLawMoleCost,
    Math.round((safeNonNeg(don.netWorth) * 0.03) / 500) * 500
  );
  const paid = spendWarFunds(state, cost);
  if (!paid) return state;

  const cashHit = Math.round(safeNonNeg(don.cash) * 0.12);
  const nextDonCash = Math.max(0, safeNonNeg(don.cash) - cashHit);
  const nextDonNw = Math.max(10_000, safeNonNeg(don.netWorth) - cashHit);
  const nextDisrupt = Math.max(safeNonNegInt(don.disruptedDaysLeft), PLOTS4_CONFIG.weaponizeLawMoleDisruptDays);

  let next: GameState = {
    ...state,
    dirtyCash: paid.dirtyCash,
    cleanCash: paid.cleanCash,
    bank: { ...state.bank, checking: paid.checking },
    rivals: state.rivals.map((rv) =>
      rv.id === don.id
        ? {
            ...rv,
            netWorth: nextDonNw,
            disruptedDaysLeft: nextDisrupt,
            lastActionAr: `داهمته فرقة ${agency === 'fbi' ? 'الـ FBI' : 'الجمارك DEA'} بعملية تفتيش مفاجئة!`,
            lastActionEn: `Hit by a surprise ${agency === 'fbi' ? 'FBI' : 'DEA'} enforcement raid!`,
          }
        : rv
    ),
    syndicateWorld: {
      ...world,
      dons: {
        ...world.dons,
        [don.id]: {
          ...don,
          heat: Math.min(100, safeNonNeg(don.heat) + PLOTS4_CONFIG.weaponizeLawMoleHeatGain),
          wantedPoints: Math.min(2500, safeNonNeg(don.wantedPoints) + PLOTS4_CONFIG.weaponizeLawMoleWpGain),
          cash: nextDonCash,
          netWorth: nextDonNw,
          disruptedDaysLeft: nextDisrupt,
        },
      },
    },
    warfare: {
      ...wf,
      proxyStrikeCooldownUntil: state.day + 5,
    },
  };

  next = recordMoleIntercept(
    next,
    agency,
    'raid',
    `وجّه فرقة ${agency === 'fbi' ? 'FBI' : 'DEA'} لمداهمة ${don.nameAr} دون أي أثر عليك!`,
    `Directed ${agency === 'fbi' ? 'FBI' : 'DEA'} strike force onto ${don.nameEn} with zero Mafia blowback!`
  );

  next = appendWarLog(
    next,
    'success',
    `تسليح جاسوس القانون! وجّه عميلك في ${agency === 'fbi' ? 'الـ FBI' : 'الـ DEA'} مداهمة ضد ${don.nameAr} (+32% Heat، -12% كاش، تعطيل 4ي — 0 عقوبة شرف عليك)!`,
    `LAW MOLE WEAPONIZED! Your ${agency === 'fbi' ? 'FBI' : 'DEA'} mole directed a raid on ${don.nameEn} (+32% Heat, -12% cash, 4d disruption — 0 Infamy on ${actorId})!`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'war_law_mole_strike',
    cityId: don.homeCityId,
    cashDelta: -cost,
    titleAr: `تسليح جاسوس ${agency === 'fbi' ? 'FBI' : 'DEA'} ضد ${don.nameAr}`,
    titleEn: `Weaponized ${agency === 'fbi' ? 'FBI' : 'DEA'} Mole vs ${don.nameEn}`,
    detailAr: `0 عقوبة شرف • تعطيل ${PLOTS4_CONFIG.weaponizeLawMoleDisruptDays}ي`,
    detailEn: `0 Infamy • ${PLOTS4_CONFIG.weaponizeLawMoleDisruptDays}d disruption`,
    severity: 'positive',
  });
}

/** Interactive resolution for a pending Vassal Mutiny crisis ('appease' | 'crush' | 'release'). */
export function resolveVassalMutiny(
  state: GameState,
  choice: 'appease' | 'crush' | 'release',
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const wf = normalizeWarfareState(state.warfare);
  const mutiny = wf.pendingVassalMutiny;
  if (!mutiny) return state;

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const isRising = Boolean(world.risingCrews[mutiny.vassalId]);
  const vassal = isRising ? world.risingCrews[mutiny.vassalId] : world.dons[mutiny.vassalId];
  if (!vassal) {
    return { ...state, warfare: { ...wf, pendingVassalMutiny: null } };
  }

  if (choice === 'appease') {
    const cost = Math.max(15_000, Math.round(safeNonNeg(vassal.netWorth) * 0.08));
    const paid = spendWarFunds(state, cost);
    if (!paid) return state;
    const updated = {
      ...vassal,
      cash: safeNonNeg(vassal.cash) + cost,
      netWorth: safeNonNeg(vassal.netWorth) + cost,
      sponsorLoyalty: 62,
      ambition: Math.max(20, safeNonNegInt(vassal.ambition) - 25),
      tributeRate: Math.max(0.05, safeNonNeg(vassal.tributeRate, 0.12) - 0.04),
    };
    return appendWarLog(
      {
        ...state,
        dirtyCash: paid.dirtyCash,
        cleanCash: paid.cleanCash,
        bank: { ...state.bank, checking: paid.checking },
        syndicateWorld: isRising
          ? { ...world, risingCrews: { ...world.risingCrews, [vassal.id]: updated } }
          : { ...world, dons: { ...world.dons, [vassal.id]: updated } },
        warfare: { ...wf, pendingVassalMutiny: null },
      },
      'success',
      `احتويت تمرد «${vassal.nameAr}» بمنحة $${formatUsd(cost)} وتخفيض الجزية (ولاء 62%).`,
      `Appeased "${vassal.nameEn}" mutiny with $${formatUsd(cost)} stipend & tribute cut (Loyalty 62%).`
    );
  }

  if (choice === 'release') {
    const updated = {
      ...vassal,
      sponsorId: null,
      sponsorLoyalty: 0,
      relation: Math.min(100, vassal.relation + 20),
    };
    let next: GameState = {
      ...state,
      syndicateWorld: isRising
        ? { ...world, risingCrews: { ...world.risingCrews, [vassal.id]: updated } }
        : { ...world, dons: { ...world.dons, [vassal.id]: updated } },
      warfare: { ...wf, pendingVassalMutiny: null },
    };
    next = shiftUnderworldRep(next, 25, `تحرير التابع ${vassal.nameAr} بشرف`, `Honorably released vassal ${vassal.nameEn}`);
    return appendWarLog(
      next,
      'info',
      `منحت «${vassal.nameAr}» استقلاله بشرف (+20 علاقة و+25 شرف).`,
      `Honorably granted "${vassal.nameEn}" independence (+20 relation & +25 Honor).`
    );
  }

  // 'crush': Power test!
  const playerFp = getActiveFirepower(state);
  const vassalFp = Math.max(40, safeNonNeg(vassal.firepower));
  const won = playerFp >= vassalFp * 1.15;
  if (won) {
    const updated = {
      ...vassal,
      sponsorLoyalty: 55,
      ambition: 15,
      firepower: Math.max(20, Math.round(vassalFp * 0.8)),
    };
    let next: GameState = {
      ...state,
      syndicateWorld: isRising
        ? { ...world, risingCrews: { ...world.risingCrews, [vassal.id]: updated } }
        : { ...world, dons: { ...world.dons, [vassal.id]: updated } },
      warfare: { ...wf, pendingVassalMutiny: null },
    };
    next = shiftUnderworldRep(next, -40, `سحق تمرد التابع ${vassal.nameAr}`, `Crushed ${vassal.nameEn} mutiny by force`);
    return appendWarLog(
      next,
      'warn',
      `سحقت تمرد «${vassal.nameAr}» بقبضة حديدية! عاد للطاعة (ولاء 55% • طموح 15% • -40 سمعة).`,
      `CRUSHED MUTINY! "${vassal.nameEn}" forced back into submission (Loyalty 55%, Ambition 15%, -40 Standing).`
    );
  }

  // Failed crush -> breaks free hostile!
  const freed = {
    ...vassal,
    sponsorId: null,
    sponsorLoyalty: 0,
    relation: -75,
  };
  const nextWars = [...wf.activeWars];
  if (!isRising && getModeConfig(state.gameMode).allowKineticWarfare && !isAtWar(wf, actorId, vassal.id, state.day)) {
    nextWars.push({
      id: `war-mutiny-${vassal.id}-${state.day}`,
      actorA: vassal.id,
      actorB: actorId,
      startedDay: state.day,
      expiresDay: state.day + WARFARE_CONFIG.warDurationDays,
      aggressorId: vassal.id,
      warGoal: 'blood_vendetta',
      lastClashDay: state.day,
      casualtiesA: 0,
      casualtiesB: 0,
      warScoreA: 0,
      stanceA: 'total_war',
      stanceB: 'guerrilla',
      exhaustionA: 0,
      exhaustionB: 0,
      recentEvents: [],
      lastStrikeDay: state.day,
    });
  }
  return appendWarLog(
    {
      ...state,
      syndicateWorld: isRising
        ? { ...world, risingCrews: { ...world.risingCrews, [vassal.id]: freed } }
        : { ...world, dons: { ...world.dons, [vassal.id]: freed } },
      warfare: { ...wf, activeWars: nextWars, pendingVassalMutiny: null },
    },
    'danger',
    `فشل سحق التمرد! استقلّ «${vassal.nameAr}» بالقوة وأعلن العداء الكامل ضدك!`,
    `MUTINY SUCCEEDED! "${vassal.nameEn}" broke free by force and turned openly hostile!`
  );
}

/** Daily Shadow Plots, Cartel Mole Exposure & Vassal Mutiny Tick (runs in BOTH Tycoon & Domination!). */
export function processPlotsDailyTick(
  state: GameState,
  actorId: string = 'player'
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  let rng = ((state.prngState ^ Math.imul(state.day + 173, 0x9e3779b9)) >>> 0) || 881;

  // 1. Prune expired Capo sabotage
  const nextCapoSab: Record<string, number> = {};
  for (const [donId, until] of Object.entries(wf.capoSabotageUntil || {})) {
    if (until >= state.day && world.dons[donId]) nextCapoSab[donId] = until;
  }

  // 2. Cartel Mole Exposure Drift & Burn Check
  const nextIntel = { ...(wf.donIntel || {}) };
  const nextGrievances = [...wf.grievances];
  const burnedLogs: Array<{ ar: string; en: string }> = [];
  const nextDons = { ...world.dons };

  for (const [donId, rec] of Object.entries(nextIntel)) {
    if (rec.moleUntilDay <= state.day || !nextDons[donId]) continue;
    const atWar = isAtWar(wf, actorId, donId, state.day);
    const expGain = atWar ? PLOTS4_CONFIG.cartelMoleDailyExpWar : PLOTS4_CONFIG.cartelMoleDailyExpBase;
    const nextExp = clamp(safeNonNegInt(rec.moleExposure) + expGain, 0, 100);
    if (nextExp >= PLOTS4_CONFIG.cartelMoleBurnThreshold) {
      const rBurn = nextRand(rng);
      rng = rBurn.nextState;
      if (rBurn.value < 0.35) {
        nextIntel[donId] = { ...rec, moleUntilDay: 0, moleExposure: 0 };
        const don = nextDons[donId];
        nextDons[donId] = { ...don, relation: Math.max(-100, don.relation - 35) };
        nextGrievances.push({
          id: `cb-moleburn-${donId}-${state.day}`,
          victimId: donId,
          againstId: actorId,
          reasonAr: 'كشف مخبرك المزروع داخل عائلته',
          reasonEn: 'Uncovered your Cartel Mole inside their family',
          createdDay: state.day,
          expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
          consumed: false,
        });
        burnedLogs.push({
          ar: `انكشاف مخبر كارتيل! كشف ${don.nameAr} عميلك «${rec.moleCodenameAr || don.nameAr}» (-35 علاقة ومبرر ثأر)!`,
          en: `CARTEL MOLE BURNED! ${don.nameEn} caught your mole "${rec.moleCodenameEn || don.nameEn}" (-35 rel & Casus Belli)!`,
        });
        continue;
      }
    }
    nextIntel[donId] = { ...rec, moleExposure: nextExp };
  }

  // 3. Plot Secrecy Drift, Co-Conspirator Leak Check & Symmetric AI Plot Execution against Player!
  const keptPlots: SecretPlot[] = [];
  const executedAiPlotsAgainstPlayer: SecretPlot[] = [];
  for (const plot of wf.activePlots || []) {
    // v6.9.0 Grand Symmetry: Preserve & trigger incoming AI plots targeting the Player instead of silently dropping them!
    if (plot.targetId === actorId && plot.initiatorId !== actorId) {
      const plotterDon = nextDons[plot.initiatorId];
      if (!plotterDon || safeNonNegInt(plotterDon.disruptedDaysLeft) > 0) continue;
      if (state.day >= plot.readyDay) {
        if (isLayingLow(state)) {
          keptPlots.push({ ...plot, readyDay: plot.readyDay + 1 });
        } else {
          executedAiPlotsAgainstPlayer.push(plot);
        }
      } else {
        const moleDetected =
          Boolean(plot.exposed) ||
          Boolean(wf.intelMatrix?.[actorId]?.[plotterDon.id]?.moleUntilDay && wf.intelMatrix[actorId][plotterDon.id].moleUntilDay > state.day) ||
          Boolean(nextIntel[plotterDon.id]?.moleUntilDay && nextIntel[plotterDon.id].moleUntilDay > state.day);
        keptPlots.push({ ...plot, exposed: moleDetected });
      }
      continue;
    }

    const target = nextDons[plot.targetId];
    if (!target) continue;
    const hasSnitch = (plot.coConspirators || []).some(
      (cid: string) => nextDons[cid]?.archetype === 'snitch'
    );
    const nextSecrecy = clamp(plot.secrecyPct - (hasSnitch ? 9 : 4), 20, 100);
    const rLeak = nextRand(rng);
    rng = rLeak.nextState;
    const leakChance = Math.max(0.02, (100 - nextSecrecy) * 0.004);
    if (rLeak.value < leakChance) {
      nextDons[target.id] = { ...target, relation: Math.max(-100, target.relation - 50) };
      nextGrievances.push({
        id: `cb-plotleak-${target.id}-${state.day}`,
        victimId: target.id,
        againstId: actorId,
        reasonAr: 'تسرّبت مؤامرتك السرية ضده',
        reasonEn: 'Your secret conspiracy against them leaked',
        createdDay: state.day,
        expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
        consumed: false,
      });
      burnedLogs.push({
        ar: `تسريب مؤامرة! علم ${target.nameAr} بمخططك السري ضده فأُجهضت المؤامرة (-50 علاقة ومبرر ثأر)!`,
        en: `PLOT LEAKED! ${target.nameEn} uncovered your shadow conspiracy (-50 rel & Casus Belli)!`,
      });
      continue;
    }
    keptPlots.push({ ...plot, secrecyPct: nextSecrecy });
  }

  // 4. Interactive Vassal Mutiny Trigger & REAL Breakaway Consequence on Expiry!
  let nextRising = { ...world.risingCrews };
  let nextMutiny: PendingVassalMutiny | null = wf.pendingVassalMutiny ?? null;
  if (nextMutiny && state.day > nextMutiny.issuedDay + 2) {
    const rebelId = nextMutiny.vassalId;
    if (nextRising[rebelId]) {
      const rCrew = nextRising[rebelId];
      nextRising[rebelId] = {
        ...rCrew,
        sponsorId: undefined,
        sponsorLoyalty: 0,
        tributeRate: 0,
        relation: Math.max(-100, safeNonNeg(rCrew.relation, 0) - 35),
        lastActionAr: 'انشقّ رسميًا بعد تجاهل تمرده وتوقفت إتاوته!',
        lastActionEn: 'Broke free after ignored mutiny — tribute halted!',
      };
    } else if (nextDons[rebelId]) {
      const rDon = nextDons[rebelId];
      nextDons[rebelId] = {
        ...rDon,
        sponsorId: undefined,
        sponsorLoyalty: 0,
        tributeRate: 0,
        relation: Math.max(-100, rDon.relation - 35),
        lastActionAr: 'انشقّ رسميًا عنك وأعلن عداءه!',
        lastActionEn: 'Mutinied and broke vassalage openly!',
      };
    }
    burnedLogs.push({
      ar: `انشقاق تابع! تجاهلت تمرد «${nextMutiny.vassalNameAr}» فانفصل عنك وتوقفت إتاوته (-35 علاقة)!`,
      en: `VASSAL BROKE FREE! Ignoring "${nextMutiny.vassalNameEn}" triggered open defection (-35 relation & tribute lost)!`,
    });
    nextMutiny = null;
  }
  if (!nextMutiny && !state.spectatorMode) {
    const allPlayerVassals = [
      ...Object.values(world.risingCrews),
      ...Object.values(nextDons),
    ].filter(
      (v) =>
        v.sponsorId === actorId &&
        safeNonNegInt(v.sponsorLoyalty, 60) <= 25 &&
        safeNonNegInt(v.ambition, 20) >= 65
    );
    if (allPlayerVassals.length > 0) {
      const rebel = allPlayerVassals[0];
      const buyoutCost = Math.max(15_000, Math.round(safeNonNeg(rebel.netWorth) * 0.08));
      nextMutiny = {
        vassalId: rebel.id,
        vassalNameAr: rebel.nameAr,
        vassalNameEn: rebel.nameEn,
        issuedDay: state.day,
        buyoutCost,
      };
      burnedLogs.push({
        ar: `إنذار تمرد تابع! هدّد «${rebel.nameAr}» بالانشقاق (الولاء ${rebel.sponsorLoyalty}% / الطموح ${rebel.ambition}%) — افتح «التابعون والعصابات» للرد!`,
        en: `VASSAL MUTINY CRISIS! "${rebel.nameEn}" threatens mutiny (Loyalty ${rebel.sponsorLoyalty}% / Ambition ${rebel.ambition}%) — respond in Vassals & Crews!`,
      });
    }
  }

  let cur: GameState = {
    ...state,
    prngState: rng,
    rivals: state.rivals.map((rv) =>
      nextDons[rv.id] ? { ...rv, relation: nextDons[rv.id].relation } : rv
    ),
    syndicateWorld: { ...world, dons: nextDons, risingCrews: nextRising },
    warfare: {
      ...wf,
      donIntel: nextIntel,
      activePlots: keptPlots,
      capoSabotageUntil: nextCapoSab,
      grievances: nextGrievances.slice(-WARFARE_CONSTANTS.grievancesCap),
      pendingVassalMutiny: nextMutiny,
    },
  };
  for (const b of burnedLogs) {
    cur = appendWarLog(cur, 'danger', b.ar, b.en);
  }
  // 4b. v6.9.0 Grand Symmetry: Resolve matured AI Shadow Plots targeting the Player!
  for (const aiPlot of executedAiPlotsAgainstPlayer) {
    const liveW = normalizeSyndicateWorldState(cur.syndicateWorld, cur.rivals, cur.difficulty);
    const plotter = liveW.dons[aiPlot.initiatorId];
    if (!plotter) continue;
    if (aiPlot.exposed) {
      const nextLoy = clamp(safeNonNeg(cur.gang?.loyalty, 75) - 4, 0, 100);
      const liveWf = normalizeWarfareState(cur.warfare);
      cur = appendWarLog(
        {
          ...cur,
          gang: { ...cur.gang, loyalty: nextLoy },
          warfare: {
            ...liveWf,
            grievances: [
              ...(liveWf.grievances || []),
              {
                id: `cb-aiplot-${plotter.id}-${state.day}`,
                victimId: actorId,
                againstId: plotter.id,
                reasonAr: `محاولة شراء كابو داخل عصابتك (${plotter.nameAr})`,
                reasonEn: `Attempted Buy Capo conspiracy against your crew (${plotter.nameEn})`,
                createdDay: state.day,
                expiresDay: state.day + WARFARE_CONFIG.casusBelliDays,
                consumed: false,
              },
            ].slice(-40),
          },
        },
        'warn',
        `إحباط مؤامرة! كشف مخبرك الخائن الذي استأجره ${plotter.nameAr} وأوقف الاختراق (-4% ولاء ومبرر ثأر ضده)!`,
        `CONSPIRACY FOILED! Your intel caught ${plotter.nameEn}'s bribed insider before cash leaked (-4% Loyalty + Casus Belli)!`
      );
    } else {
      const skim = Math.min(15_000, Math.round(safeNonNeg(cur.dirtyCash) * 0.03));
      const nextLoy = clamp(safeNonNeg(cur.gang?.loyalty, 75) - 12, 0, 100);
      const creditedPlotter = adjustSyndicateDonTreasury(cur.rivals, cur.syndicateWorld, plotter.id, skim);
      cur = appendWarLog(
        {
          ...cur,
          dirtyCash: Math.max(0, safeNonNeg(cur.dirtyCash) - skim),
          gang: { ...cur.gang, loyalty: nextLoy },
          rivals: creditedPlotter.rivals,
          syndicateWorld: creditedPlotter.syndicateWorld,
        },
        'danger',
        `اختراق داخلي (Buy Capo)! اشترى ${plotter.nameAr} أحد رجالك (-12% ولاء${skim > 0 ? ` وتسريب $${formatUsd(skim)}` : ''})!`,
        `INSIDE JOB (BUY CAPO)! ${plotter.nameEn} flipped one of your lieutenants (-12% Loyalty${skim > 0 ? ` & $${formatUsd(skim)} siphoned` : ''})!`
      );
      if (skim > 0) {
        cur = recordLedger(cur, {
          category: 'gang',
          kind: 'war_raid',
          cityId: cur.cityId,
          cashDelta: -skim,
          titleAr: `اختراق كابو من ${plotter.nameAr}`,
          titleEn: `Buy Capo Breach by ${plotter.nameEn}`,
          detailAr: `خيانة داخلية (-12% ولاء • -$${formatUsd(skim)})`,
          detailEn: `Insider betrayal (-12% Loyalty • -$${formatUsd(skim)})`,
          severity: 'danger',
        });
      }
    }
  }
  // 5. v6.0.2 + v6.9.0 Symmetric AI Shadow Plots (hostile/cunning AI Dons spend real treasury cash to plot against Player)
  if (
    state.day >= 10 &&
    state.day % 6 === 0 &&
    (cur.warfare?.activePlots || []).filter((p) => p.initiatorId !== actorId).length < PLOTS4_CONFIG.maxActivePlots
  ) {
    const rAi = nextRand(((cur.prngState ^ Math.imul(state.day + 509, 0x85ebca6b)) >>> 0) || 331);
    cur = { ...cur, prngState: rAi.nextState };
    if (rAi.value < 0.25) {
      const liveWf = normalizeWarfareState(cur.warfare);
      const liveW = normalizeSyndicateWorldState(cur.syndicateWorld, cur.rivals, cur.difficulty);
      const plotter = Object.values(liveW.dons).find(
        (d) =>
          (d.archetype === 'ghost' || d.archetype === 'snitch' || d.archetype === 'shark') &&
          d.relation <= -20 &&
          safeNonNeg(d.cash) >= PLOTS4_CONFIG.buyCapoBaseCost + 10_000
      );
      if (plotter) {
        const plotCost = PLOTS4_CONFIG.buyCapoBaseCost;
        const nextPlot: SecretPlot = {
          id: `plot-ai-${plotter.id}-${state.day}`,
          kind: 'buy_capo',
          initiatorId: plotter.id,
          targetId: actorId,
          startedDay: state.day,
          readyDay: state.day + 2,
          secrecyPct: 68,
          fundedAmount: plotCost,
          exposed:
            Boolean(liveWf.intelMatrix?.player?.[plotter.id]?.moleUntilDay && liveWf.intelMatrix.player[plotter.id].moleUntilDay > state.day) ||
            Boolean(liveWf.donIntel?.[plotter.id]?.moleUntilDay && liveWf.donIntel[plotter.id].moleUntilDay > state.day),
        };
        const debitedPlotter = adjustSyndicateDonTreasury(cur.rivals, liveW, plotter.id, -plotCost, {
          minFloor: 2_000,
        });
        cur = {
          ...cur,
          rivals: debitedPlotter.rivals,
          syndicateWorld: debitedPlotter.syndicateWorld,
          warfare: { ...liveWf, activePlots: [...(liveWf.activePlots || []), nextPlot].slice(0, 10) },
        };
        if (nextPlot.exposed) {
          cur = appendWarLog(
            cur,
            'danger',
            `تحذير مخبر! كشف مخبرك مؤامرة «شراء كابو» يدبّرها ${plotter.nameAr} ضدك (جاهزة ي${nextPlot.readyDay})!`,
            `MOLE ALERT! Your insider uncovered a Buy Capo plot by ${plotter.nameEn} against you (ready D${nextPlot.readyDay})!`
          );
        }
      }
    }
  }
  return cur;
}
