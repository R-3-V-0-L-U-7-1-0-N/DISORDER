import { CITY_MAP } from '../data/cities';
import { getModeConfig } from '../data/modes';
import { getActiveFirepower } from './combat';
import {
  evaluateOpportunisticWeaknessScore,
  getDonAiProfile,
} from './donStrategyAI';
import { isLayingLow } from './heatOps';
import { createMafiaAmbushEncounter } from './mafiaAmbush';
import { getNetWorth } from './market';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  safeNonNeg,
  safeNonNegInt,
} from './mathGuards';
import { nextRand } from './prng';
import { normalizeSyndicateWorldState } from './syndicates';
import { GameState, MafiaAmbushKind, ProductionAsset, RivalUltimatum, SyndicateActor } from './types';
import {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  appendWarLog,
  eliminateSyndicateDon,
  getHostileWarDonsInCity,
  isAtWar,
  normalizeWarfareState,
} from './warfareCore';
import { escalateUltimatumToWar } from './warfareOperations';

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
  for (const bid of bankruptIds) {
    cur = eliminateSyndicateDon(
      cur,
      bid,
      'إفلاس مالي كامل بعد خسارة جميع الأصول والسيولة',
      'Total economic bankruptcy after losing all facilities and liquidity'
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
  const playerNw = getNetWorth(state, actorId);
  const playerFp = getActiveFirepower(state);
  const curWf = normalizeWarfareState(state.warfare);

  if (curWf.pendingUltimatum || playerNw < c.ultimatumMinPlayerNw || isLayingLow(state)) {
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
  const candidate = Object.values(curWorld.dons).find(
    (d) =>
      d.relation <= c.ultimatumHostileRelMax &&
      safeNonNegInt(d.disruptedDaysLeft) <= 0 &&
      safeNonNeg(d.firepower) >= Math.max(c.ultimatumMinDonFp, playerFp * aiProf.ultimatumPlayerFpRatio) &&
      !isAtWar(curWf, actorId, d.id, state.day)
  );
  if (!candidate) {
    return { nextState: state, nextPrng: rng };
  }

  const dynamicUltCap =
    aiProf.tier === 'ruthless'
      ? 250_000
      : aiProf.tier === 'tactical'
      ? 150_000
      : c.ultimatumDemandMax;
  const demandCash = clamp(
    Math.round(playerNw * c.ultimatumDemandNwRate * (aiProf.tier === 'ruthless' ? 1.2 : 1.0)),
    c.ultimatumDemandMin,
    dynamicUltCap
  );
  const ult: RivalUltimatum = {
    id: `ult-${candidate.id}-${state.day}`,
    fromRivalId: candidate.id,
    fromNameAr: candidate.nameAr,
    fromNameEn: candidate.nameEn,
    cityId: candidate.homeCityId,
    demandCash,
    issuedDay: state.day,
    deadlineDay: state.day + WARFARE_CONFIG.ultimatumWindowDays,
    reasonAr: 'يرى توسّعك تهديدًا لنفوذه ويطالب بإتاوة تهدئة قبل شن غارة.',
    reasonEn: 'Views your expansion as a turf threat and demands tribute before striking.',
  };

  const nextState = appendWarLog(
    { ...state, warfare: { ...curWf, pendingUltimatum: ult } },
    'danger',
    `إنذار من ${candidate.nameAr}! يطالب بـ $${formatUsd(demandCash)} خلال يومين وإلا سيعلن الحرب ويضرب مصانعك!`,
    `ULTIMATUM from ${candidate.nameEn}! Demands $${formatUsd(demandCash)} within 2 days or war breaks out!`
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
  rngStart: number
): { nextState: GameState; nextPrng: number } {
  const c = WARFARE_CONSTANTS;
  const afterWf = normalizeWarfareState(state.warfare);
  if (
    state.activeRaid ||
    state.activeTrial ||
    state.activeMafiaAmbush ||
    state.council?.electionPending ||
    state.gameOver ||
    isLayingLow(state)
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
    const effectiveRetalChance = Math.min(
      0.78,
      c.retaliationBaseChance * warAgg + weakness * aiProf.opportunisticBonus + turfBonus
    );
    if (rStrike.value >= effectiveRetalChance) continue;

    const hasActiveFacilities = activePlayerAssets.length > 0;
    const localStash = state.stashHouses?.[state.cityId];
    const hasLocalStashGoods = Boolean(
      localStash && Object.values(localStash.items || {}).some((it) => safeNonNegInt(it?.qty) > 0)
    );
    const donOutgunsPlayer =
      safeNonNeg(enemyDon.firepower) >= Math.max(150, playerFp * 1.25);

    let kind: MafiaAmbushKind;
    let targetAsset: ProductionAsset | undefined = activePlayerAssets[0];
    if (
      (!hasActiveFacilities && donOutgunsPlayer) ||
      (inHostileTurf && donOutgunsPlayer && (aiProf.tier === 'tactical' || aiProf.tier === 'ruthless')) ||
      (playerFp === 0 && state.day >= 10)
    ) {
      kind = 'assassination_hit';
      targetAsset = undefined;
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
        ? `الدون ${enemyDon.nameAr} أصدر عقد تصفية دموي مباشر لاغتيالك في ${cityAr}! هذه معركة حياة أو موت.`
        : kind === 'facility_siege'
        ? `فرقة مسلحة من عائلة ${enemyDon.nameAr} تحاصر منشأتك في ${cityAr} لنهبها وإحراقها!`
        : kind === 'stash_raid'
        ? `رجال الدون ${enemyDon.nameAr} اقتحموا مخزنك السري في ${cityAr} لنهب بضاعتك!`
        : `فرقة اغتيال تابعة للدون ${enemyDon.nameAr} نصبت لك كمينًا مسلحًا في شوارع ${cityAr}!`;
    const reasonEn =
      kind === 'assassination_hit'
        ? `Don ${enemyDon.nameEn} issued a lethal execution contract to assassinate you in ${cityEn}! Life or death.`
        : kind === 'facility_siege'
        ? `Don ${enemyDon.nameEn}'s armed crew is storming your facility in ${cityEn} to loot & torch it!`
        : kind === 'stash_raid'
        ? `Don ${enemyDon.nameEn}'s crew breached your Stash House in ${cityEn} to seize stored cargo!`
        : `Don ${enemyDon.nameEn}'s hit squad boxed you into a street ambush in ${cityEn}!`;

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

    const nextState = appendWarLog(
      { ...state, activeMafiaAmbush: encounter },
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

/** Daily Cartel Warfare Tick (kinetic AI actions run only in Domination mode; expires old wars/CBs in all modes). */
export function processDailyWarfareTick(
  state: GameState,
  actorId: string = 'player'
): GameState {
  const wf = normalizeWarfareState(state.warfare);
  const modeCfg = getModeConfig(state.gameMode);

  const nextWars = wf.activeWars.filter((w) => w.expiresDay >= state.day);
  const nextGrievances = wf.grievances.filter((g) => !g.consumed && g.expiresDay >= state.day);

  let cur: GameState = {
    ...state,
    warfare: { ...wf, activeWars: nextWars, grievances: nextGrievances },
  };
  if (!modeCfg.allowKineticWarfare) {
    return cur;
  }

  // 1. Auto-escalate expired unanswered Ultimatum cleanly (even if an Election is pending today!)
  if (wf.pendingUltimatum && state.day > wf.pendingUltimatum.deadlineDay) {
    const curWf = normalizeWarfareState(cur.warfare);
    cur = escalateUltimatumToWar(cur, curWf, wf.pendingUltimatum, actorId);
  }

  // Preserve exact deterministic PRNG seed mixing & draw order
  let rng = ((cur.prngState ^ Math.imul(cur.day + 109, 0x9e3779b9)) >>> 0) || 777;

  // 2. AI Don bankruptcy eliminations
  cur = processDonBankruptcies(cur);
  if (cur.gameOver) return cur;

  const warAgg = getDifficultyConfig(cur.difficulty).warAggressionMult;

  // 3. Rational AI Ultimatum initiative
  const ultRes = maybeIssueRivalUltimatum(cur, actorId, warAgg, rng);
  cur = ultRes.nextState;
  rng = ultRes.nextPrng;

  // 4. Active Blood Feud retaliatory strike
  const retRes = processBloodFeudRetaliation(cur, actorId, warAgg, rng);
  cur = retRes.nextState;
  rng = retRes.nextPrng;

  return { ...cur, prngState: rng };
}
