import { computeElasticProgressiveValue } from './elasticEconomics';
import { CITY_MAP } from '../data/cities';
import { getModeConfig } from '../data/modes';
import { getActiveFirepower } from './combat';
import { isPaxMafiosaActive } from './councilDecrees';
import {
  evaluateOpportunisticWeaknessScore,
  getDonAiProfile,
} from './donStrategyAI';
import { isLayingLow } from './heatOps';
import { createMafiaAmbushEncounter } from './mafiaAmbush';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  safeNonNeg,
  safeNonNegInt,
  withDonTitleAr,
  withDonTitleEn,
} from './mathGuards';
import { nextRand } from './prng';
import { adjustSyndicateDonTreasury } from './rivalSync';
import { isCommissionGraceActive, normalizeSyndicateWorldState } from './syndicates';
import { COMMODITY_MAP } from '../data/commodities';
import { getActorMarketShare } from './monopoly';
import { GameState, MafiaAmbushKind, ProductionAsset, RivalUltimatum, SyndicateActor, UltimatumDemandKind } from './types';
import { getPerceivedActorProfile, hasActiveNonAggressionPact, processWarDepthDailyTick } from './warfareDepth';
import {
  areBloodAllies,
  buildFullDonRelationsMatrix,
  getAiAssassinationContractCost,
  shiftDonPairRelation,
} from './warfareDiplomacy';
import {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  appendWarLog,
  archiveResolvedWar,
  eliminateSyndicateDon,
  getHostileWarDonsInCity,
  isAtWar,
  normalizeWarfareState,
  recordWarClash,
} from './warfareCore';
import { ASSET_BLUEPRINT_MAP } from '../data/assets';
import { escalateUltimatumToWar } from './warfareOperations';
import { processPlotsDailyTick } from './warfarePlots4';
import { processTreatiesDailyTick, triggerDefensivePactAutoJoin } from './warfareTreaties4';
import { hasActiveBloodVendetta } from './treatyQueries';

/** Phase 2: Eliminates AI Dons bankrupt for 3 consecutive days with 0 facilities. */
function processDonBankruptcies(state: GameState): GameState {
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const bankruptIds: string[] = [];
  const updatedDons: Record<string, SyndicateActor> = { ...world.dons };

  for (const [id, don] of Object.entries(updatedDons)) {
    if (don.assets.length === 0 && safeNonNeg(don.cash) < WARFARE_CONFIG.bankruptcyCashFloor) {
      const nextDays = safeNonNegInt(don.bankruptDays) + 1;
      updatedDons[id] = { ...don, bankruptDays: nextDays };
      if (nextDays >= WARFARE_CONFIG.bankruptcyDaysRequired) {
        bankruptIds.push(id);
      }
    } else if (safeNonNegInt(don.bankruptDays) > 0) {
      updatedDons[id] = { ...don, bankruptDays: 0 };
    }
  }

  let cur: GameState = { ...state, syndicateWorld: { ...world, dons: updatedDons } };
  const wfBank = normalizeWarfareState(cur.warfare);
  for (const bid of bankruptIds) {
    const playerDroveBankrupt =
      !cur.spectatorMode &&
      (wfBank.activeWars.some(
        (w) =>
          (w.actorA === 'player' && w.actorB === bid && ((w.sitesBurnedA ?? 0) > 0 || (w.battlesWonA ?? 0) > 0)) ||
          (w.actorB === 'player' && w.actorA === bid && ((w.sitesBurnedB ?? 0) > 0 || (w.battlesWonB ?? 0) > 0))
      ) ||
        (wfBank.warHistory || []).some(
          (h) =>
            (h.actorA === 'player' && h.actorB === bid && h.sitesBurnedA > 0) ||
            (h.actorB === 'player' && h.actorA === bid && h.sitesBurnedB > 0)
        ));
    cur = eliminateSyndicateDon(
      cur,
      bid,
      'إفلاس مالي كامل بعد خسارة جميع الأصول والسيولة',
      'Total economic bankruptcy after losing all facilities and liquidity',
      playerDroveBankrupt ? 'player' : 'bankruptcy'
    );
    if (cur.gameOver) return cur;
  }
  return cur;
}

/** Phase 3: Strong hostile Don issues a telegraphed Ultimatum when player NW >= $180K. */
function maybeIssueRivalUltimatum(
  state: GameState,
  actorId: string,
  warAgg: number,
  rngStart: number
): { nextState: GameState; nextPrng: number } {
  const c = WARFARE_CONSTANTS;
  const curWf = normalizeWarfareState(state.warfare);
  if (curWf.pendingUltimatum || isLayingLow(state)) {
    return { nextState: state, nextPrng: rngStart };
  }

  const aiProf = getDonAiProfile(state.difficulty);
  const weakness = evaluateOpportunisticWeaknessScore(state);
  const effectiveUltChance = Math.min(
    c.ultimatumMaxChance + aiProf.opportunisticBonus * 0.5,
    c.ultimatumBaseChance * warAgg + weakness * aiProf.opportunisticBonus
  );

  const rInit = nextRand(rngStart);
  const rng = rInit.nextState;
  if (rInit.value >= effectiveUltChance) {
    return { nextState: state, nextPrng: rng };
  }

  const curWorld = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const isBusyInAnyWar = (donId: string) =>
    curWf.activeWars.some((w) => w.expiresDay >= state.day && (w.actorA === donId || w.actorB === donId));

  const candidate = Object.values(curWorld.dons).find((d) => {
    const perc = getPerceivedActorProfile(state, d.id, actorId);
    return (
      d.relation <= c.ultimatumHostileRelMax &&
      perc.perceivedNetWorth >= c.ultimatumMinPlayerNw &&
      safeNonNegInt(d.disruptedDaysLeft) <= 0 &&
      safeNonNeg(d.firepower) >= Math.max(c.ultimatumMinDonFp, perc.perceivedFirepower * aiProf.ultimatumPlayerFpRatio) &&
      !isBusyInAnyWar(d.id) &&
      !areBloodAllies(curWf, actorId, d.id) &&
      !hasActiveNonAggressionPact(curWf, actorId, d.id, state.day)
    );
  });
  if (!candidate) {
    return { nextState: state, nextPrng: rng };
  }
  // v6.0.2 Symmetric Fog: Don sizes ultimatum from PERCEIVED surface wealth (never sees Offshore or hidden Dirty Cash!)
  const candPerceived = getPerceivedActorProfile(state, candidate.id, actorId);
  const ultRate = c.ultimatumDemandNwRate * (aiProf.tier === 'ruthless' ? 1.2 : 1.0);
  const baseCashDemand = computeElasticProgressiveValue(candPerceived.perceivedNetWorth, ultRate, {
    floor: c.ultimatumDemandMin,
    roundStep: 500,
  });

  const playerVassal = [
    ...Object.values(curWorld.risingCrews || {}),
    ...Object.values(curWorld.dons),
  ].find((v) => v.sponsorId === actorId && v.id !== candidate.id);

  const specCommId = candidate.specialtyCommodities?.[0] || 'cocaine';
  const playerCityShare = getActorMarketShare(state, candidate.homeCityId, specCommId, actorId);
  const daysToElection = Math.max(0, (state.council?.nextElectionDay ?? state.day + 30) - state.day);
  const isCashTrivialForDon = baseCashDemand < Math.round(safeNonNeg(candidate.netWorth) * 0.035);

  let demandKind: UltimatumDemandKind = 'cash_tribute';
  let demandCash = baseCashDemand;
  let demandCommodityId: string | undefined;
  let demandVassalId: string | undefined;
  let demandVassalNameAr: string | undefined;
  let demandVassalNameEn: string | undefined;
  let reasonAr = 'يرى توسّعك تهديدًا لنفوذه ويطالب بإتاوة تهدئة مقابل عدم اعتداء 12 يومًا.';
  let reasonEn = 'Views your expansion as a turf threat and demands tribute for a 12d Non-Aggression Pact.';

  if (
    playerVassal &&
    (candidate.archetype === 'ghost' || candidate.archetype === 'snitch' || candidate.archetype === 'shark' || isCashTrivialForDon)
  ) {
    demandKind = 'vassal_release';
    demandCash = 0;
    demandVassalId = playerVassal.id;
    demandVassalNameAr = playerVassal.nameAr;
    demandVassalNameEn = playerVassal.nameEn;
    reasonAr = `يرى رعايتك لـ «${playerVassal.nameAr}» تطويقًا لنفوذه ويطالبك بفك رعايتهم فورًا مقابل سلام 12 يومًا!`;
    reasonEn = `Views your patronage of "${playerVassal.nameEn}" as encirclement and demands you release them for 12d peace!`;
  } else if (
    playerCityShare >= 12 &&
    (candidate.archetype === 'whale' || candidate.archetype === 'shark' || candidate.archetype === 'smuggler')
  ) {
    const commObj = COMMODITY_MAP[specCommId];
    const cityObj = CITY_MAP[candidate.homeCityId];
    demandKind = 'market_concession';
    demandCommodityId = specCommId;
    demandCash = Math.max(c.minUltimatumDemand, Math.round((baseCashDemand * 0.4) / 500) * 500);
    reasonAr = `يطالبك بالانسحاب من حصته في ${commObj?.nameAr || specCommId} بـ ${cityObj?.nameAr || candidate.homeCityId} + $${formatUsd(demandCash)} مقابل سلام 12 يومًا!`;
    reasonEn = `Demands you cede ${commObj?.nameEn || specCommId} market share in ${cityObj?.nameEn || candidate.homeCityId} + $${formatUsd(demandCash)} for 12d peace!`;
  } else if (
    (candidate.archetype === 'ghost' || candidate.archetype === 'snitch' || candidate.archetype === 'whale') &&
    (daysToElection <= 18 || isCashTrivialForDon)
  ) {
    demandKind = 'election_pledge';
    demandCash = 0;
    reasonAr = 'يطالبك بتعهد سياسي بعدم عرقلة نفوذه في مجلس العرّاب القادم مقابل معاهدة عدم اعتداء 12 يومًا!';
    reasonEn = 'Demands a political non-interference pledge ahead of the Commission vote in exchange for 12d peace!';
  } else if (isCashTrivialForDon) {
    return { nextState: state, nextPrng: rng };
  }

  const ult: RivalUltimatum = {
    id: `ult-${candidate.id}-${state.day}`,
    fromRivalId: candidate.id,
    fromNameAr: candidate.nameAr,
    fromNameEn: candidate.nameEn,
    cityId: candidate.homeCityId,
    demandCash,
    demandKind,
    ...(demandCommodityId ? { demandCommodityId } : {}),
    ...(demandVassalId ? { demandVassalId, demandVassalNameAr, demandVassalNameEn } : {}),
    issuedDay: state.day,
    deadlineDay: state.day + WARFARE_CONFIG.ultimatumWindowDays,
    reasonAr,
    reasonEn,
  };

  const logSummaryAr =
    demandKind === 'vassal_release'
      ? `يطالب بفك رعاية «${demandVassalNameAr}»`
      : demandKind === 'market_concession'
      ? `يطالب بتنازل سوقي + $${formatUsd(demandCash)}`
      : demandKind === 'election_pledge'
      ? 'يطالب بتعهد سياسي في المجلس'
      : `يطالب بـ $${formatUsd(demandCash)}`;
  const logSummaryEn =
    demandKind === 'vassal_release'
      ? `demands releasing "${demandVassalNameEn}"`
      : demandKind === 'market_concession'
      ? `demands turf concession + $${formatUsd(demandCash)}`
      : demandKind === 'election_pledge'
      ? 'demands a Commission political pledge'
      : `demands $${formatUsd(demandCash)}`;

  const nextState = appendWarLog(
    { ...state, warfare: { ...curWf, pendingUltimatum: ult } },
    'danger',
    `إنذار من ${candidate.nameAr}! ${logSummaryAr} خلال يومين — يمكنك التسوية أو العرض المضاد أو كشف الخدعة!`,
    `ULTIMATUM from ${candidate.nameEn}! ${logSummaryEn} within 2d — Settle, Counter-Offer, Call Bluff, or Defy!`
  );
  return { nextState, nextPrng: rng };
}

/**
 * Phase 4 + v4.2.0 Symmetric Multi-Front Blood Feud Retaliation:
 * Iterates ALL active enemy Dons at war with the player (no longer ignoring 2nd/3rd fronts!)
 * and ALWAYS opens a LIVE interactive Crisis Modal (`activeMafiaAmbush`) — Facility Siege,
 * Stash Raid, Street Hit Squad, or Lethal Assassination Hit — so the player ALWAYS reacts live!
 */
function processBloodFeudRetaliation(
  state: GameState,
  actorId: string,
  warAgg: number,
  rngStart: number,
  isInTransitOrCustody: boolean = false
): { nextState: GameState; nextPrng: number } {
  const c = WARFARE_CONSTANTS;
  const afterWf = normalizeWarfareState(state.warfare);
  if (
    state.activeRaid ||
    state.activeTrial ||
    state.activeMafiaAmbush ||
    state.council?.electionPending ||
    state.gameOver ||
    isLayingLow(state) ||
    isInTransitOrCustody ||
    isPaxMafiosaActive(state.council, state.day)
  ) {
    return { nextState: state, nextPrng: rngStart };
  }

  const aiProf = getDonAiProfile(state.difficulty);
  const minInterval =
    aiProf.tier === 'ruthless'
      ? 2
      : aiProf.tier === 'tactical'
      ? 3
      : c.retaliationMinIntervalDays;

  const readyWars = afterWf.activeWars.filter(
    (w) =>
      w.expiresDay >= state.day &&
      !(w.frozenUntilDay && w.frozenUntilDay > state.day) &&
      (w.actorA === actorId || w.actorB === actorId) &&
      state.day >= safeNonNeg(w.lastStrikeDay) + minInterval
  );
  if (readyWars.length === 0) {
    return { nextState: state, nextPrng: rngStart };
  }

  const curWorld = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const weakness = evaluateOpportunisticWeaknessScore(state);
  const playerFp = getActiveFirepower(state);
  const hostileDonsHere = new Set(
    getHostileWarDonsInCity(state, state.cityId, actorId).map((d) => d.id)
  );
  const activePlayerAssets = [...state.assets]
    .filter((a) => a.sealedDaysLeft <= 0 && !a.mothballed)
    .sort((a, b) => safeNonNegInt(a.garrison) - safeNonNegInt(b.garrison));

  let rng = rngStart;
  for (const war of readyWars) {
    const enemyId = war.actorA === actorId ? war.actorB : war.actorA;
    const enemyDon = curWorld.dons[enemyId];
    const rStrike = nextRand(rng);
    rng = rStrike.nextState;

    if (!enemyDon || safeNonNegInt(enemyDon.disruptedDaysLeft) > 0) continue;

    const inHostileTurf = hostileDonsHere.has(enemyId);
    const turfBonus = inHostileTurf ? 0.18 : 0;
    const vendettaBonus = hasActiveBloodVendetta(afterWf, enemyId, actorId, state.day) ? 0.15 : 0;
    const effectiveRetalChance = Math.min(
      0.88,
      c.retaliationBaseChance * warAgg + weakness * aiProf.opportunisticBonus + turfBonus + vendettaBonus
    );
    if (rStrike.value >= effectiveRetalChance) continue;

    const hasActiveFacilities = activePlayerAssets.length > 0;
    const localStash = state.stashHouses?.[state.cityId];
    const hasLocalStashGoods = Boolean(
      localStash && Object.values(localStash.items || {}).some((it) => safeNonNegInt(it?.qty) > 0)
    );
    const enemyPerc = getPerceivedActorProfile(state, enemyId, actorId);
    const donOutgunsPlayer =
      safeNonNeg(enemyDon.firepower) >= Math.max(150, enemyPerc.perceivedFirepower * 1.25);

    const warAgeDays = Math.max(0, state.day - safeNonNegInt(war.startedDay, state.day));
    const aiAssassCost = getAiAssassinationContractCost(state, enemyDon, actorId);
    const aiEscalated = warAgeDays >= 5 || inHostileTurf || enemyDon.relation <= -70;
    const aiCanFundHit = safeNonNeg(enemyDon.cash) >= aiAssassCost + 5_000;

    let kind: MafiaAmbushKind;
    let targetAsset: ProductionAsset | undefined = activePlayerAssets[0];
    let aiPaidHitCost = 0;
    if (
      aiEscalated &&
      aiCanFundHit &&
      ((!hasActiveFacilities && donOutgunsPlayer) ||
        (inHostileTurf && donOutgunsPlayer && (aiProf.tier === 'tactical' || aiProf.tier === 'ruthless')) ||
        (playerFp === 0 && state.day >= 12))
    ) {
      kind = 'assassination_hit';
      targetAsset = undefined;
      aiPaidHitCost = aiAssassCost;
    } else if (hasActiveFacilities && (!inHostileTurf || rStrike.value < effectiveRetalChance * 0.55)) {
      kind = 'facility_siege';
    } else if (hasLocalStashGoods) {
      kind = 'stash_raid';
      targetAsset = undefined;
    } else {
      kind = 'hit_squad';
      targetAsset = undefined;
    }

    const cityObj = CITY_MAP[targetAsset?.cityId || state.cityId];
    const cityAr = cityObj?.nameAr || state.cityId;
    const cityEn = cityObj?.nameEn || state.cityId;

    const reasonAr =
      kind === 'assassination_hit'
        ? `${withDonTitleAr(enemyDon.nameAr)} أصدر عقد تصفية دموي مباشر لاغتيالك في ${cityAr}! هذه معركة حياة أو موت.`
        : kind === 'facility_siege'
        ? `فرقة مسلحة من عائلة ${enemyDon.nameAr} تحاصر منشأتك في ${cityAr} لنهبها وإحراقها!`
        : kind === 'stash_raid'
        ? `رجال ${withDonTitleAr(enemyDon.nameAr)} اقتحموا مخزنك السري في ${cityAr} لنهب بضاعتك!`
        : `فرقة اغتيال تابعة للدون ${enemyDon.nameAr} نصبت لك كمينًا مسلحًا في شوارع ${cityAr}!`;
    const reasonEn =
      kind === 'assassination_hit'
        ? `${withDonTitleEn(enemyDon.nameEn)} issued a lethal execution contract to assassinate you in ${cityEn}! Life or death.`
        : kind === 'facility_siege'
        ? `${withDonTitleEn(enemyDon.nameEn)}'s armed crew is storming your facility in ${cityEn} to loot & torch it!`
        : kind === 'stash_raid'
        ? `${withDonTitleEn(enemyDon.nameEn)}'s crew breached your Stash House in ${cityEn} to seize stored cargo!`
        : `${withDonTitleEn(enemyDon.nameEn)}'s hit squad boxed you into a street ambush in ${cityEn}!`;

    const encounter = createMafiaAmbushEncounter({
      state,
      attacker: enemyDon,
      kind,
      inHostileTurf,
      targetAsset,
      reasonAr,
      reasonEn,
      actorId,
    });

    const stateAfterAiSpend: GameState =
      aiPaidHitCost > 0
        ? {
            ...state,
            rivals: state.rivals.map((rv) =>
              rv.id === enemyId
                ? { ...rv, netWorth: Math.max(2_000, safeNonNeg(rv.netWorth) - aiPaidHitCost) }
                : rv
            ),
            syndicateWorld: {
              ...curWorld,
              dons: {
                ...curWorld.dons,
                [enemyId]: {
                  ...enemyDon,
                  cash: Math.max(2_000, safeNonNeg(enemyDon.cash) - aiPaidHitCost),
                  netWorth: Math.max(2_000, safeNonNeg(enemyDon.netWorth) - aiPaidHitCost),
                  heat: Math.min(100, safeNonNeg(enemyDon.heat) + 20),
                  wantedPoints: Math.min(2500, safeNonNeg(enemyDon.wantedPoints) + 120),
                },
              },
            },
          }
        : state;

    const nextState = appendWarLog(
      { ...stateAfterAiSpend, activeMafiaAmbush: encounter },
      'danger',
      kind === 'assassination_hit'
        ? `إنذار تصفية! فرقة اغتيال ${enemyDon.nameAr} تستهدف حياتك الآن!`
        : `هجوم مافيا مباشر! فرقة ${enemyDon.nameAr} تهاجمك في ${cityAr} — اتخذ قرارك فورًا!`,
      kind === 'assassination_hit'
        ? `LETHAL HIT! ${enemyDon.nameEn}'s assassination squad is moving in to kill you!`
        : `DIRECT MAFIA STRIKE! ${enemyDon.nameEn}'s crew struck you in ${cityEn} — respond now!`
    );
    return { nextState, nextPrng: rng };
  }

  return { nextState: state, nextPrng: rng };
}

/**
 * v4.3.0 AI-vs-AI Cartel Warfare Simulator (runs in Offline Spectator Mode):
 * Rival Commission Dons declare open Blood Feuds against EACH OTHER, raid & torch rival
 * facilities, and execute lethal Stronghold Assassinations on crippled Dons!
 */
function processAiVsAiWarfare(
  state: GameState,
  warAgg: number,
  rngStart: number,
  opts?: { maxConcurrent?: number; minDay?: number; decScale?: number; preserveFinalTwo?: boolean }
): { nextState: GameState; nextPrng: number } {
  const maxConcurrent = opts?.maxConcurrent ?? 3;
  const minDay = opts?.minDay ?? 6;
  const decScale = opts?.decScale ?? 1.0;
  const preserveFinalTwo = Boolean(opts?.preserveFinalTwo);
  let cur = state;
  let rng = rngStart;
  if (isPaxMafiosaActive(cur.council, cur.day)) {
    return { nextState: cur, nextPrng: rng };
  }
  const world = normalizeSyndicateWorldState(cur.syndicateWorld, cur.rivals, cur.difficulty);
  const aliveDons = Object.values(world.dons).filter((d) => safeNonNegInt(d.disruptedDaysLeft) <= 0);
  if (aliveDons.length < 2) {
    return { nextState: cur, nextPrng: rng };
  }

  let wf = normalizeWarfareState(cur.warfare);
  // Recognize AI-vs-AI wars strictly by checking both participants exist in world.dons (works for MP pl-... human IDs too!)
  const aiWars = wf.activeWars.filter(
    (w) => w.expiresDay >= cur.day && Boolean(world.dons[w.actorA]) && Boolean(world.dons[w.actorB])
  );

  // 1. AI-vs-AI War Declaration (up to 3 in Spectator Mode, up to 1 live background feud in regular Cartel War!)
  if (aiWars.length < maxConcurrent && cur.day >= minDay) {
    const rDec = nextRand(rng);
    rng = rDec.nextState;
    const decProb = Math.min(0.45, 0.16 * warAgg * decScale);
    if (rDec.value < decProb) {
      const rA = nextRand(rng);
      rng = rA.nextState;
      const rB = nextRand(rng);
      rng = rB.nextState;
      const ranked = [...aliveDons].sort((a, b) => safeNonNeg(b.firepower) - safeNonNeg(a.firepower));
      const aggressor = ranked[Math.floor(rA.value * Math.min(4, ranked.length))];
      const relMatrix = buildFullDonRelationsMatrix(cur);
      const targets = aliveDons
        .filter(
          (d) =>
            d.id !== aggressor.id &&
            !isCommissionGraceActive(d, cur.day) &&
            !isAtWar(wf, aggressor.id, d.id, cur.day) &&
            !areBloodAllies(wf, aggressor.id, d.id)
        )
        .sort(
          (a, b) =>
            (relMatrix[aggressor.id]?.[a.id] ?? 0) - (relMatrix[aggressor.id]?.[b.id] ?? 0)
        );
      if (aggressor && targets.length > 0) {
        const pickPool = Math.min(2, targets.length);
        const defender = targets[Math.floor(rB.value * pickPool)];
        const updatedMatrix = shiftDonPairRelation(relMatrix, aggressor.id, defender.id, -45);
        const newWar = {
          id: `aiwar-${aggressor.id}-${defender.id}-${cur.day}`,
          actorA: aggressor.id,
          actorB: defender.id,
          startedDay: cur.day,
          expiresDay: cur.day + WARFARE_CONFIG.warDurationDays,
          aggressorId: aggressor.id,
          casualtiesA: 0,
          casualtiesB: 0,
          battlesWonA: 0,
          battlesWonB: 0,
          sitesBurnedA: 0,
          sitesBurnedB: 0,
          cashLootedA: 0,
          cashLootedB: 0,
          warScoreA: 0,
          recentEvents: [],
          lastStrikeDay: cur.day,
        };
        wf = { ...wf, donRelations: updatedMatrix, activeWars: [...wf.activeWars, newWar] };
        cur = appendWarLog(
          { ...cur, warfare: wf },
          'danger',
          `حرب كارتيلات بين العائلات! أعلن ${withDonTitleAr(aggressor.nameAr)} حربًا مفتوحة ضد ${defender.nameAr}!`,
          `AI CARTEL WAR! ${withDonTitleEn(aggressor.nameEn)} declared an open Blood Feud against ${defender.nameEn}!`
        );
        cur = triggerDefensivePactAutoJoin(cur, defender.id, aggressor.id);
      }
    }
  }

  // 2. Resolve active AI-vs-AI clashes (Facility Raids & Stronghold Assassinations)
  const freshWf = normalizeWarfareState(cur.warfare);
  const freshWorld = normalizeSyndicateWorldState(cur.syndicateWorld, cur.rivals, cur.difficulty);
  const readyAiWars = freshWf.activeWars.filter(
    (w) =>
      w.expiresDay >= cur.day &&
      !(w.frozenUntilDay && w.frozenUntilDay > cur.day) &&
      Boolean(freshWorld.dons[w.actorA]) &&
      Boolean(freshWorld.dons[w.actorB]) &&
      cur.day >= safeNonNeg(w.lastStrikeDay) + 2
  );

  for (const war of readyAiWars) {
    const liveWorld = normalizeSyndicateWorldState(cur.syndicateWorld, cur.rivals, cur.difficulty);
    const donA = liveWorld.dons[war.actorA];
    const donB = liveWorld.dons[war.actorB];
    if (!donA || !donB) continue;

    const rAct = nextRand(rng);
    rng = rAct.nextState;
    if (rAct.value >= Math.min(0.75, 0.42 * warAgg)) continue;

    // Pick attacker (slightly favors stronger Don, but both sides strike back!)
    const rSide = nextRand(rng);
    rng = rSide.nextState;
    const aShare = safeNonNeg(donA.firepower, 50) / Math.max(1, safeNonNeg(donA.firepower, 50) + safeNonNeg(donB.firepower, 50));
    const attacker = rSide.value < aShare ? donA : donB;
    const defender = attacker.id === donA.id ? donB : donA;
    if (safeNonNegInt(attacker.disruptedDaysLeft) > 0) continue;

    const defActiveSites = defender.assets.filter((a) => a.sealedDaysLeft <= 0 && !a.mothballed);

    // Path A: Defender has 0 active sites -> Attempt Lethal Stronghold Elimination (preserve >=2 Dons in regular player Cartel War so player claims Last Don Standing!)
    if (defActiveSites.length === 0 && (!preserveFinalTwo || Object.keys(liveWorld.dons).length > 2)) {
      const attFp = safeNonNeg(attacker.firepower, 80);
      const guardFp = Math.max(60, Math.round(safeNonNeg(defender.firepower, 80) * 0.72));
      const winOdds = clamp(attFp / Math.max(1, attFp + guardFp * 0.75), 0.25, 0.88);
      const rHit = nextRand(rng);
      rng = rHit.nextState;
      if (rHit.value < winOdds) {
        const spoils = Math.min(safeNonNeg(defender.cash), computeElasticProgressiveValue(safeNonNeg(defender.cash), 0.55, { floor: 0, roundStep: 100 }));
        const boostedDons = {
          ...liveWorld.dons,
          [attacker.id]: {
            ...attacker,
            cash: safeNonNeg(attacker.cash) + spoils,
            netWorth: safeNonNeg(attacker.netWorth) + spoils,
            influence: attacker.influence + 10,
            lastActionAr: `صفّى مقر ${withDonTitleAr(defender.nameAr)} نهائيًا!`,
            lastActionEn: `Assassinated ${withDonTitleEn(defender.nameEn)}'s stronghold!`,
          },
        };
        const preElim: GameState = {
          ...cur,
          rivals: cur.rivals.map((r) =>
            r.id === attacker.id ? { ...r, netWorth: boostedDons[attacker.id].netWorth, influence: boostedDons[attacker.id].influence } : r
          ),
          syndicateWorld: { ...liveWorld, dons: boostedDons },
        };
        cur = eliminateSyndicateDon(
          preElim,
          defender.id,
          `اقتحمت فرقة ${attacker.nameAr} مقره (+$${formatUsd(spoils)})`,
          `Stronghold wiped out by ${attacker.nameEn}'s hit squad (+$${formatUsd(spoils)})`,
          attacker.id
        );
        if (cur.spectatorMode && cur.council.godfatherId === 'player') {
          cur = {
            ...cur,
            council: {
              ...cur.council,
              godfatherId: attacker.id,
              godfatherNameAr: attacker.nameAr,
              godfatherNameEn: attacker.nameEn,
            },
          };
        }
        // Never trigger player GameOver screen in Spectator Mode; crown the AI Last Don Standing when 1 Don remains!
        const remainingDons = Object.values(cur.syndicateWorld?.dons || {});
        if (cur.spectatorMode && (cur.gameOver || remainingDons.length === 1)) {
          const champ = remainingDons[0];
          cur = appendWarLog(
            { ...cur, gameOver: false, victory: false, endReasonAr: '', endReasonEn: '' },
            'success',
            `تُوّج ${withDonTitleAr(champ?.nameAr || attacker.nameAr)} حاكمًا أوحد للعالم السفلي كالناجي الأخير في اليوم ${cur.day}!`,
            `SUPREME DON CROWNED! ${withDonTitleEn(champ?.nameEn || attacker.nameEn)} stands as Last Don Standing on Day ${cur.day}!`
          );
        }
        continue;
      }
    } else if (defActiveSites.length > 0) {
      // Path B: Raid & Burn an active rival facility!
      const targetSite = defActiveSites[0];
      const attFp = safeNonNeg(attacker.firepower, 80);
      const defFp = Math.max(
        45,
        Math.round(targetSite.garrison * 42 + targetSite.tier * 35 + safeNonNeg(defender.firepower) * 0.25)
      );
      const winOdds = clamp((attFp / Math.max(1, attFp + defFp)) * 1.15, 0.2, 0.88);
      const rRaid = nextRand(rng);
      rng = rRaid.nextState;
      const bp = ASSET_BLUEPRINT_MAP[targetSite.typeId];
      const city = CITY_MAP[targetSite.cityId];

      const nextWf = normalizeWarfareState(cur.warfare);
      const raidWon = rRaid.value < winOdds;
      const lootCash = raidWon ? Math.min(safeNonNeg(defender.cash), computeElasticProgressiveValue(safeNonNeg(defender.cash), 0.14, { floor: 0, roundStep: 100 })) : 0;
      const stampedWars = recordWarClash(nextWf.activeWars, {
        day: cur.day,
        kind: raidWon ? 'burn' : 'raid',
        attackerId: attacker.id,
        defenderId: defender.id,
        winnerId: raidWon ? attacker.id : defender.id,
        cityId: targetSite.cityId,
        casualtiesAttacker: raidWon ? 1 : 2,
        casualtiesDefender: raidWon ? 2 : 1,
        cashLooted: lootCash,
        siteBurned: raidWon,
        summaryAr: raidWon
          ? `أحرق ${attacker.nameAr} منشأة ${defender.nameAr} في ${city?.nameAr || targetSite.cityId} (+$${formatUsd(lootCash)})`
          : `صدّ ${defender.nameAr} هجوم ${attacker.nameAr} في ${city?.nameAr || targetSite.cityId}`,
        summaryEn: raidWon
          ? `${attacker.nameEn} burned ${defender.nameEn}'s site in ${city?.nameEn || targetSite.cityId} (+$${formatUsd(lootCash)})`
          : `${defender.nameEn} repelled ${attacker.nameEn}'s raid in ${city?.nameEn || targetSite.cityId}`,
      });

      if (raidWon) {
        const nextDefAssets = defender.assets.map((a) =>
          a.id === targetSite.id ? { ...a, storedQty: 0, sealedDaysLeft: WARFARE_CONFIG.burnSealDays } : a
        );
        const nextDefFp = Math.max(25, Math.round(safeNonNeg(defender.firepower) * 0.84));
        const nextDefCash = Math.max(0, safeNonNeg(defender.cash) - lootCash);
        const nextDefNw = Math.max(0, safeNonNeg(defender.netWorth) - lootCash);
        const nextAttCash = safeNonNeg(attacker.cash) + lootCash;
        const nextAttNw = safeNonNeg(attacker.netWorth) + lootCash;

        const nextDefDisrupt = Math.max(safeNonNegInt(defender.disruptedDaysLeft), 3);
        // BUG-3 Fix: Always update defender lastActionAr/En to match the live disruptedDaysLeft badge!
        const defRaidActAr = `تعرّض لغارة من ${attacker.nameAr} — قوافله معطّلة (${nextDefDisrupt}ي متبقية).`;
        const defRaidActEn = `Raided by ${attacker.nameEn} — supply convoys disrupted (${nextDefDisrupt}d left).`;
        const nextDons = {
          ...liveWorld.dons,
          [attacker.id]: { ...attacker, cash: nextAttCash, netWorth: nextAttNw },
          [defender.id]: {
            ...defender,
            assets: nextDefAssets,
            firepower: nextDefFp,
            enforcers: Math.max(1, Math.round(nextDefFp / 32)),
            cash: nextDefCash,
            netWorth: nextDefNw,
            disruptedDaysLeft: nextDefDisrupt,
            lastActionAr: defRaidActAr,
            lastActionEn: defRaidActEn,
          },
        };
        cur = appendWarLog(
          {
            ...cur,
            rivals: cur.rivals.map((r) =>
              r.id === attacker.id
                ? { ...r, netWorth: nextAttNw }
                : r.id === defender.id
                ? {
                    ...r,
                    netWorth: nextDefNw,
                    disruptedDaysLeft: nextDefDisrupt,
                    lastActionAr: defRaidActAr,
                    lastActionEn: defRaidActEn,
                  }
                : r
            ),
            syndicateWorld: { ...liveWorld, dons: nextDons },
            warfare: { ...nextWf, activeWars: stampedWars },
          },
          'rival',
          `غارة مافيا! أحرق رجال ${attacker.nameAr} منشأة ${defender.nameAr} (${bp?.nameAr || targetSite.typeId} في ${city?.nameAr || targetSite.cityId}) ونهبوا $${formatUsd(lootCash)}!`,
          `AI CARTEL RAID! ${attacker.nameEn} torched ${defender.nameEn}'s ${bp?.nameEn || targetSite.typeId} in ${city?.nameEn || targetSite.cityId} & looted $${formatUsd(lootCash)}!`
        );
      } else {
        const nextAttFp = Math.max(25, Math.round(safeNonNeg(attacker.firepower) * 0.92));
        cur = appendWarLog(
          {
            ...cur,
            syndicateWorld: {
              ...liveWorld,
              dons: {
                ...liveWorld.dons,
                [attacker.id]: { ...attacker, firepower: nextAttFp },
              },
            },
            warfare: { ...nextWf, activeWars: stampedWars },
          },
          'info',
          `صدّت حامية ${defender.nameAr} هجومًا مسلحًا من ${attacker.nameAr} في ${city?.nameAr || targetSite.cityId}!`,
          `${defender.nameEn}'s garrison repelled an armed raid by ${attacker.nameEn} in ${city?.nameEn || targetSite.cityId}!`
        );
      }
    }
  }

  return { nextState: cur, nextPrng: rng };
}

/** Daily Cartel Warfare Tick (kinetic AI actions run only in Domination mode; expires old wars/CBs in all modes). */
export function processDailyWarfareTick(
  state: GameState,
  actorId: string = 'player',
  isInTransitOrCustody: boolean = false
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const modeCfg = getModeConfig(state.gameMode);

  const expiredWars = wf.activeWars.filter((w) => w.expiresDay < state.day);
  const nextWars = wf.activeWars.filter((w) => w.expiresDay >= state.day);
  const nextGrievances = wf.grievances.filter((g) => !g.consumed && g.expiresDay >= state.day);
  const newlyArchived = expiredWars.map((w) =>
    archiveResolvedWar(state, w, undefined, undefined, actorId)
  );
  const nextWarHistory = [...newlyArchived, ...(wf.warHistory || [])].slice(0, 16);

  let cur: GameState = {
    ...state,
    warfare: {
      ...wf,
      activeWars: nextWars,
      grievances: nextGrievances,
      warHistory: nextWarHistory,
    },
  };
  for (const arch of newlyArchived) {
    cur = appendWarLog(
      cur,
      'info',
      `انتهت حرب الكارتيلات! ${arch.summaryAr}`,
      `CARTEL WAR CONCLUDED! ${arch.summaryEn}`
    );
  }
  // Mafia 4.0: Treaties, Shadow Conspiracies, Cartel Moles & Vassal Mutiny run in BOTH Tycoon & Domination!
  cur = processTreatiesDailyTick(cur, actorId);
  cur = processPlotsDailyTick(cur, actorId);
  if (!modeCfg.allowKineticWarfare && !cur.spectatorMode) {
    return cur;
  }

  // 1. Auto-escalate expired unanswered Ultimatum cleanly (even if an Election is pending today!)
  if (wf.pendingUltimatum && state.day > wf.pendingUltimatum.deadlineDay) {
    const curWf = normalizeWarfareState(cur.warfare);
    cur = escalateUltimatumToWar(cur, curWf, wf.pendingUltimatum, actorId);
  }

  // Preserve exact deterministic PRNG seed mixing & draw order
  let rng = ((cur.prngState ^ Math.imul(cur.day + 109, 0x9e3779b9)) >>> 0) || 777;

  // 1b. v4.7.0 War Depth Daily Tick (Indemnities, Exhaustion & AI Stance Adaptation)
  cur = processWarDepthDailyTick(cur, actorId);

  // 2. AI Don bankruptcy eliminations
  cur = processDonBankruptcies(cur);
  if (cur.spectatorMode) {
    if (cur.gameOver) {
      cur = { ...cur, gameOver: false, victory: false, endReasonAr: '', endReasonEn: '' };
    }
    if (cur.council.godfatherId === 'player' && cur.rivals.length > 0) {
      const topRival = [...cur.rivals].sort((a, b) => safeNonNeg(b.netWorth) - safeNonNeg(a.netWorth))[0];
      cur = {
        ...cur,
        council: {
          ...cur.council,
          godfatherId: topRival.id,
          godfatherNameAr: topRival.nameAr,
          godfatherNameEn: topRival.nameEn,
        },
      };
    }
  } else if (cur.gameOver) {
    return cur;
  }

  const warAgg = getDifficultyConfig(cur.difficulty).warAggressionMult;

  if (cur.spectatorMode) {
    // v4.3.0 Spectator Mode: Run full AI-vs-AI Cartel Warfare (skip player ultimatums/ambushes)
    const aiWarRes = processAiVsAiWarfare(cur, warAgg, rng);
    cur = aiWarRes.nextState;
    rng = aiWarRes.nextPrng;
    return { ...cur, prngState: rng };
  }

  // 2b. v6.0.2 Symmetric AI Intel: Hostile Dons pay cash to run Field Recon on Player (triggers intel alert!)
  if (cur.day >= 8 && cur.day % 4 === 0) {
    const rIntel = nextRand(rng);
    rng = rIntel.nextState;
    if (rIntel.value < 0.35) {
      const liveW = normalizeSyndicateWorldState(cur.syndicateWorld, cur.rivals, cur.difficulty);
      const liveWf = normalizeWarfareState(cur.warfare);
      const scout = Object.values(liveW.dons).find(
        (d) =>
          d.relation <= -20 &&
          safeNonNeg(d.cash) >= 20_000 &&
          !(liveWf.intelMatrix?.[d.id]?.player?.reconUntilDay && liveWf.intelMatrix[d.id].player.reconUntilDay > cur.day)
      );
      if (scout) {
        const intelRec = {
          donId: actorId,
          reconUntilDay: cur.day + 6,
          moleUntilDay: liveWf.intelMatrix?.[scout.id]?.[actorId]?.moleUntilDay ?? 0,
        };
        const scoutDebited = adjustSyndicateDonTreasury(cur.rivals, liveW, scout.id, -6_000, {
          minFloor: 2_000,
        });
        cur = appendWarLog(
          {
            ...cur,
            rivals: scoutDebited.rivals,
            syndicateWorld: scoutDebited.syndicateWorld,
            warfare: {
              ...liveWf,
              intelMatrix: {
                ...(liveWf.intelMatrix || {}),
                [scout.id]: { ...(liveWf.intelMatrix?.[scout.id] || {}), [actorId]: intelRec },
              },
            },
          },
          'warn',
          `تحذير استخباراتي! رصدت رجال ${scout.nameAr} يراقبون أصولك ومخازنك (استطلاع معادٍ لمدة 6 أيام).`,
          `COUNTER-INTEL ALERT! ${scout.nameEn}'s scouts are running Field Recon on your visible sites (6d).`
        );
      }
    }
  }

  // 3. Rational AI Ultimatum initiative
  const ultRes = maybeIssueRivalUltimatum(cur, actorId, warAgg, rng);
  cur = ultRes.nextState;
  rng = ultRes.nextPrng;

  // 4. Active Blood Feud retaliatory strike (blocked during transit/custody & Pax Mafiosa)
  const retRes = processBloodFeudRetaliation(cur, actorId, warAgg, rng, isInTransitOrCustody);
  cur = retRes.nextState;
  rng = retRes.nextPrng;

  // 5. v4.6.0 Living Symmetric Underworld: Allow up to 1 active AI-vs-AI cartel feud in regular Cartel War (Day 12+)
  if (!cur.activeMafiaAmbush && !cur.gameOver && cur.day >= 12) {
    const bgAiWar = processAiVsAiWarfare(cur, warAgg, rng, {
      maxConcurrent: 1,
      minDay: 12,
      decScale: 0.45,
      preserveFinalTwo: true,
    });
    cur = bgAiWar.nextState;
    rng = bgAiWar.nextPrng;
  }

  return { ...cur, prngState: rng };
}
