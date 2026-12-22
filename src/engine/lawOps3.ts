import { computeElasticWealthCost, getLawPressureMultiplier } from './elasticEconomics';
import { recordLedger } from './ledger';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  isActionCrisisLocked,
  roundTo,
  safeNonNeg,
  safeNonNegInt,
} from './mathGuards';
import { syncRivalsToSyndicateWorld } from './rivalSync';
import { GameState, LawAgencyId, PagerMessage, WantedState } from './types';
import { shiftUnderworldRep } from './underworld';

export const LAW_OPS3_CONFIG = {
  precinctPayrollBaseCost: 14_000,
  precinctPayrollDays: 5,
  precinctPayrollCaseCut: 14,
  precinctPayrollWpCut: 55,
  precinctPayrollRaidReduction: 0.25,

  portGreenlaneBaseCost: 22_000,
  portGreenlaneDays: 3,
  portGreenlaneCaseCut: 16,
  portGreenlaneWpCut: 65,
  portGreenlaneCustomsCut: 0.3,
  portGreenlaneBribeCut: 0.25,
  portGreenlaneSiteRaidCut: 0.35,

  sweepBaseCost: 18_000,
  sweepCaseCut: 14,
  sweepWpCut: 65,
  sweepSuspCut: 6,

  plantRicoBaseCost: 28_000,
  plantRicoCaseCut: 24,
  plantRicoWpCut: 180,
  plantRicoRivalNwLossRatio: 0.14,
  plantRicoRivalDisruptDays: 4,
  plantRicoCooldownDays: 6,

  cleanIdentityBaseCost: 42_000,
  cleanIdentityCharges: 3,
  cleanIdentityCaseCut: 20,
  cleanIdentityWpCut: 140,

  identityPurgeBaseCost: 150_000,
  identityPurgeCaseCut: 35,
  identityPurgeWpCut: 350,

  agencyOpCooldownDays: 3,
} as const;

function pushLawOpLog(
  state: GameState,
  type: PagerMessage['type'],
  textAr: string,
  textEn: string
): GameState {
  const nextSeq = safeNonNegInt(state.logSeq) + 1;
  return {
    ...state,
    logSeq: nextSeq,
    pagerLog: [
      { id: `law3-${state.day}-${nextSeq}`, day: state.day, type, textAr, textEn },
      ...(state.pagerLog || []),
    ].slice(0, 60),
  };
}

function spendLawFunds(state: GameState, cost: number): GameState | null {
  if (!Number.isFinite(cost) || cost <= 0) return null;
  let dirtyCash = safeNonNeg(state.dirtyCash);
  let cleanCash = safeNonNeg(state.cleanCash);
  let checking = safeNonNeg(state.bank?.checking);
  if (dirtyCash + cleanCash + checking < cost) return null;
  let rem = Math.round(cost);
  const d = Math.min(dirtyCash, rem);
  dirtyCash -= d;
  rem -= d;
  const c = Math.min(cleanCash, rem);
  cleanCash -= c;
  rem -= c;
  if (rem > 0) checking = Math.max(0, checking - rem);
  return { ...state, dirtyCash, cleanCash, bank: { ...state.bank, checking } };
}

function getPlayerLiquidNw(state: GameState): number {
  return (
    safeNonNeg(state.dirtyCash) +
    safeNonNeg(state.cleanCash) +
    safeNonNeg(state.bank?.checking) +
    safeNonNeg(state.bank?.offshore)
  );
}

function getWantedStarsQuick(state: GameState): number {
  const p = safeNonNeg(state.wanted?.points);
  if (p >= 2000) return 5;
  if (p >= 1200) return 4;
  if (p >= 650) return 3;
  if (p >= 300) return 2;
  if (p >= 100) return 1;
  return 0;
}

function ensureWantedObj(state: GameState): WantedState {
  const w = state.wanted;
  return {
    points: safeNonNeg(w?.points),
    identified: Boolean(w?.identified),
    timesArrested: safeNonNegInt(w?.timesArrested),
    calmStreakDays: safeNonNegInt(w?.calmStreakDays),
    aftermathFloor: safeNonNeg(w?.aftermathFloor),
    aftermathDaysLeft: safeNonNegInt(w?.aftermathDaysLeft),
    leverageFiles: w?.leverageFiles || [],
    compromisedOfficials: w?.compromisedOfficials || [],
    hasWiretapNetwork: Boolean(w?.hasWiretapNetwork),
    hasMediaFixer: Boolean(w?.hasMediaFixer),
    hasIronNerve: Boolean(w?.hasIronNerve),
    intelCooldownUntil: Math.max(1, safeNonNegInt(w?.intelCooldownUntil, 1)),
    blackmailCooldownUntil: Math.max(1, safeNonNegInt(w?.blackmailCooldownUntil, 1)),
    threatCooldownUntil: Math.max(1, safeNonNegInt(w?.threatCooldownUntil, 1)),
    moleCustomsCorridorUntilDay: safeNonNegInt(w?.moleCustomsCorridorUntilDay),
    agencyCases: {
      local_pd: clamp(Math.round(safeNonNeg(w?.agencyCases?.local_pd)), 0, 100),
      customs_dea: clamp(Math.round(safeNonNeg(w?.agencyCases?.customs_dea)), 0, 100),
      fbi: clamp(Math.round(safeNonNeg(w?.agencyCases?.fbi)), 0, 100),
      interpol: clamp(Math.round(safeNonNeg(w?.agencyCases?.interpol)), 0, 100),
    },
    activeWiretaps: { ...(w?.activeWiretaps || {}) },
    intimidatedAgencies: { ...(w?.intimidatedAgencies || {}) },
    precinctPayrollUntilDay: safeNonNegInt(w?.precinctPayrollUntilDay),
    portGreenlaneUntilDay: safeNonNegInt(w?.portGreenlaneUntilDay),
    cleanIdentityCharges: safeNonNegInt(w?.cleanIdentityCharges),
    cleanIdentityUses: safeNonNegInt(w?.cleanIdentityUses),
    activeRaidTipoff: w?.activeRaidTipoff ?? null,
    agencyOpCooldownUntil: Math.max(1, safeNonNegInt(w?.agencyOpCooldownUntil, 1)),
    plantEvidenceCooldownUntil: Math.max(1, safeNonNegInt(w?.plantEvidenceCooldownUntil, 1)),
  };
}

export function isPrecinctPayrollActive(state: GameState): boolean {
  return safeNonNegInt(state.wanted?.precinctPayrollUntilDay) > state.day;
}

export function isPortGreenlaneActive(state: GameState): boolean {
  return safeNonNegInt(state.wanted?.portGreenlaneUntilDay) > state.day;
}

export function getActiveWiretapsCount(state: GameState): number {
  return Object.keys(state.wanted?.activeWiretaps || {}).length;
}

export function getDetectedWiretaps(state: GameState): LawAgencyId[] {
  const taps = state.wanted?.activeWiretaps || {};
  const hasNet = Boolean(state.wanted?.hasWiretapNetwork);
  return (Object.entries(taps) as Array<[LawAgencyId, { plantedDay: number; detected: boolean }]>)
    .filter(([, t]) => Boolean(t && (t.detected || hasNet)))
    .map(([ag]) => ag);
}

export function getLawOpCost(
  state: GameState,
  op:
    | 'precinct_payroll'
    | 'port_greenlane'
    | 'counter_sweep'
    | 'plant_rico'
    | 'clean_identity'
    | 'identity_purge',
  hasIntelOnTarget: boolean = true
): number {
  const cfg = LAW_OPS3_CONFIG;
  const diff = getDifficultyConfig(state.difficulty);
  const pressure = getLawPressureMultiplier(getWantedStarsQuick(state), state.heat);
  const nw = getPlayerLiquidNw(state);
  const baseMap = {
    precinct_payroll: { floor: cfg.precinctPayrollBaseCost, rate: 0.012 },
    port_greenlane: { floor: cfg.portGreenlaneBaseCost, rate: 0.016 },
    counter_sweep: { floor: cfg.sweepBaseCost, rate: 0.014 },
    plant_rico: { floor: cfg.plantRicoBaseCost, rate: 0.02 },
    clean_identity: { floor: cfg.cleanIdentityBaseCost, rate: 0.024 },
    identity_purge: { floor: cfg.identityPurgeBaseCost, rate: 0.045 },
  } as const;
  const spec = baseMap[op];
  const intelMult = op === 'plant_rico' && !hasIntelOnTarget ? 1.85 : 1.0;
  return computeElasticWealthCost(nw, {
    floor: Math.round(spec.floor * intelMult),
    graceThreshold: 350_000,
    baseRate: spec.rate * intelMult,
    contextMult: diff.bribeCostMult * pressure,
    roundStep: 500,
  });
}

/** 1. Local PD: Precinct Payroll Retainer (5d -25% Police raid chance, -14% Local PD case, -55 WP). */
export function activatePrecinctPayroll(state: GameState): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = ensureWantedObj(state);
  if (state.day < (w.agencyOpCooldownUntil ?? 1)) return state;
  const cost = getLawOpCost(state, 'precinct_payroll');
  const paid = spendLawFunds(state, cost);
  if (!paid) return state;

  const cfg = LAW_OPS3_CONFIG;
  const untilDay = Math.max(w.precinctPayrollUntilDay ?? 0, state.day + cfg.precinctPayrollDays);
  const nextCases = {
    ...w.agencyCases!,
    local_pd: Math.max(0, (w.agencyCases?.local_pd ?? 0) - cfg.precinctPayrollCaseCut),
  };
  let next: GameState = {
    ...paid,
    wanted: {
      ...w,
      points: Math.max(0, w.points - cfg.precinctPayrollWpCut),
      agencyCases: nextCases,
      precinctPayrollUntilDay: untilDay,
      agencyOpCooldownUntil: state.day + cfg.agencyOpCooldownDays,
    },
  };
  next = pushLawOpLog(
    next,
    'success',
    `كشف رواتب القسم (Local PD): دفعت $${formatUsd(cost)} — خفض مداهمات الشرطة -25% لـ ${cfg.precinctPayrollDays} أيام (-${cfg.precinctPayrollCaseCut}% ملف الشرطة و-${cfg.precinctPayrollWpCut} WP).`,
    `Precinct Payroll Active: Paid $${formatUsd(cost)} — Local PD raid risk -25% for ${cfg.precinctPayrollDays}d (-${cfg.precinctPayrollCaseCut}% PD Case, -${cfg.precinctPayrollWpCut} WP).`
  );
  return recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_precinct_payroll',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: 'كشف رواتب قسم الشرطة المحلية',
      titleEn: 'Local PD Precinct Payroll',
      detailAr: `-25% خطر مداهمات محلية (${cfg.precinctPayrollDays}ي) • -${cfg.precinctPayrollCaseCut}% ملف`,
      detailEn: `-25% Local PD raid risk (${cfg.precinctPayrollDays}d) • -${cfg.precinctPayrollCaseCut}% Case`,
      severity: 'positive',
    },
    { totalFinesAndBribes: cost }
  );
}

/** 2. Customs & DEA: Port Authority Greenlane (3d -30% Customs, -25% Bribe, -35% Site Raids, -16% DEA case). */
export function activatePortGreenlane(state: GameState): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = ensureWantedObj(state);
  if (state.day < (w.agencyOpCooldownUntil ?? 1)) return state;
  const cost = getLawOpCost(state, 'port_greenlane');
  const paid = spendLawFunds(state, cost);
  if (!paid) return state;

  const cfg = LAW_OPS3_CONFIG;
  const untilDay = Math.max(w.portGreenlaneUntilDay ?? 0, state.day + cfg.portGreenlaneDays);
  const nextCases = {
    ...w.agencyCases!,
    customs_dea: Math.max(0, (w.agencyCases?.customs_dea ?? 0) - cfg.portGreenlaneCaseCut),
  };
  let next: GameState = {
    ...paid,
    wanted: {
      ...w,
      points: Math.max(0, w.points - cfg.portGreenlaneWpCut),
      agencyCases: nextCases,
      portGreenlaneUntilDay: untilDay,
      agencyOpCooldownUntil: state.day + cfg.agencyOpCooldownDays,
    },
  };
  next = pushLawOpLog(
    next,
    'success',
    `ممر سلطة الميناء (Port Greenlane): دفعت $${formatUsd(cost)} — خصم -30% جمارك، -25% رشوة حدود، و-35% مداهمات مصانع لـ ${cfg.portGreenlaneDays} أيام!`,
    `Port Authority Greenlane: Paid $${formatUsd(cost)} — -30% Customs risk, -25% Customs bribe & -35% DEA Site Raid risk for ${cfg.portGreenlaneDays}d!`
  );
  return recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_port_greenlane',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: 'رشوة سلطة الميناء (Port Greenlane)',
      titleEn: 'Port Authority Greenlane',
      detailAr: `-30% جمارك • -35% مداهمات مصانع (${cfg.portGreenlaneDays}ي)`,
      detailEn: `-30% Customs • -35% Facility Site Raids (${cfg.portGreenlaneDays}d)`,
      severity: 'positive',
    },
    { totalFinesAndBribes: cost }
  );
}

/** 3. FBI: Counter-Surveillance Sweep (purges ALL active Wiretaps, cuts FBI case -14%, Suspicion -6%, WP -65). */
export function runCounterSurveillanceSweep(state: GameState): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = ensureWantedObj(state);
  if (state.day < (w.agencyOpCooldownUntil ?? 1)) return state;
  const cost = getLawOpCost(state, 'counter_sweep');
  const paid = spendLawFunds(state, cost);
  if (!paid) return state;

  const cfg = LAW_OPS3_CONFIG;
  const tapsCleared = Object.keys(w.activeWiretaps || {}).length;
  const nextCases = {
    ...w.agencyCases!,
    fbi: Math.max(0, (w.agencyCases?.fbi ?? 0) - cfg.sweepCaseCut),
  };
  const nextSusp = Math.max(0, roundTo(safeNonNeg(paid.suspicion) - cfg.sweepSuspCut, 1));
  let next: GameState = {
    ...paid,
    suspicion: nextSusp,
    wanted: {
      ...w,
      points: Math.max(0, w.points - cfg.sweepWpCut),
      agencyCases: nextCases,
      activeWiretaps: {},
      agencyOpCooldownUntil: state.day + cfg.agencyOpCooldownDays,
    },
  };
  next = pushLawOpLog(
    next,
    'success',
    `تمشيط مضاد للتنصت (Counter-Sweep): ${
      tapsCleared > 0 ? `تم اكتشاف وتدمير ${tapsCleared} جهاز تنصّت نشط!` : 'تأمين الخطوط والمقار.'
    } (-${cfg.sweepCaseCut}% ملف FBI، -${cfg.sweepSuspCut}% شك، -${cfg.sweepWpCut} WP).`,
    `Counter-Surveillance Sweep: ${
      tapsCleared > 0 ? `Found & destroyed ${tapsCleared} active federal wiretap(s)!` : 'All comms swept clean.'
    } (-${cfg.sweepCaseCut}% FBI Case, -${cfg.sweepSuspCut}% Suspicion, -${cfg.sweepWpCut} WP).`
  );
  return recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_counter_sweep',
      cityId: state.cityId,
      cashDelta: -cost,
      suspicionDelta: -cfg.sweepSuspCut,
      titleAr: 'تمشيط مضاد للتنصت الفيدرالي',
      titleEn: 'Counter-Surveillance Wiretap Sweep',
      detailAr: tapsCleared > 0 ? `تدمير ${tapsCleared} تنصت نشط • -${cfg.sweepCaseCut}% ملف FBI` : `تأمين كامل • -${cfg.sweepCaseCut}% ملف FBI`,
      detailEn: tapsCleared > 0 ? `Purged ${tapsCleared} wiretap(s) • -${cfg.sweepCaseCut}% FBI Case` : `Clean sweep • -${cfg.sweepCaseCut}% FBI Case`,
      severity: 'positive',
    },
    { totalFinesAndBribes: cost }
  );
}

/** 4. FBI: Plant RICO Evidence on Rival Don (diverts FBI case & WP onto a rival Don; cheaper with real donIntel!). */
export function plantRicoEvidenceOnRival(
  state: GameState,
  targetRivalId: string,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = ensureWantedObj(state);
  if (state.day < (w.plantEvidenceCooldownUntil ?? 1)) return state;
  const target = (state.rivals || []).find((r) => r.id === targetRivalId);
  if (!target) return state;

  const intelRec = state.warfare?.donIntel?.[targetRivalId];
  const hasIntel = Boolean(
    intelRec && (intelRec.reconUntilDay >= state.day || intelRec.moleUntilDay >= state.day)
  );
  const cost = getLawOpCost(state, 'plant_rico', hasIntel);
  const paid = spendLawFunds(state, cost);
  if (!paid) return state;

  const cfg = LAW_OPS3_CONFIG;
  const nextCases = {
    ...w.agencyCases!,
    fbi: Math.max(0, (w.agencyCases?.fbi ?? 0) - cfg.plantRicoCaseCut),
  };
  const nwKeep = 1 - cfg.plantRicoRivalNwLossRatio;
  const nextRivals = paid.rivals.map((r) =>
    r.id === targetRivalId
      ? {
          ...r,
          netWorth: Math.max(5_000, Math.round(safeNonNeg(r.netWorth) * nwKeep)),
          relation: Math.max(-100, r.relation - (hasIntel ? 20 : 45)),
          disruptedDaysLeft: Math.max(safeNonNegInt(r.disruptedDaysLeft), cfg.plantRicoRivalDisruptDays),
          lastActionAr: 'وُجّهت إليه تهمة RICO ملفّقة وتعطّلت قوافله!',
          lastActionEn: 'Targeted by planted RICO dossier — convoys disrupted!',
        }
      : r
  );
  let nextSynWorld = syncRivalsToSyndicateWorld(paid.syndicateWorld, nextRivals);
  if (nextSynWorld?.dons?.[targetRivalId]) {
    const don = nextSynWorld.dons[targetRivalId];
    nextSynWorld = {
      ...nextSynWorld,
      dons: {
        ...nextSynWorld.dons,
        [targetRivalId]: {
          ...don,
          wantedPoints: Math.min(2500, safeNonNeg(don.wantedPoints) + 200),
          disruptedDaysLeft: Math.max(safeNonNegInt(don.disruptedDaysLeft), cfg.plantRicoRivalDisruptDays),
        },
      },
    };
  }

  // If planted blind without donIntel, rival traces the leak and gains Casus Belli!
  const nextWarfare =
    !hasIntel && paid.warfare
      ? {
          ...paid.warfare,
          grievances: [
            ...(paid.warfare.grievances || []),
            {
              id: `cb-rico-${targetRivalId}-${actorId}-${state.day}`,
              victimId: targetRivalId,
              againstId: actorId,
              reasonAr: 'تلفيق أدلة RICO فيدرالية ضده',
              reasonEn: 'Planted federal RICO evidence against them',
              createdDay: state.day,
              expiresDay: state.day + 18,
              consumed: false,
            },
          ].slice(-40),
        }
      : paid.warfare;

  let next: GameState = {
    ...paid,
    rivals: nextRivals,
    syndicateWorld: nextSynWorld,
    warfare: nextWarfare,
    wanted: {
      ...w,
      points: Math.max(0, w.points - cfg.plantRicoWpCut),
      agencyCases: nextCases,
      plantEvidenceCooldownUntil: state.day + cfg.plantRicoCooldownDays,
    },
  };
  next = shiftUnderworldRep(
    next,
    hasIntel ? -25 : -65,
    `تلفيق ملف RICO ضد ${target.nameAr}`,
    `Planted RICO evidence on ${target.nameEn}`
  );
  next = pushLawOpLog(
    next,
    'success',
    `تلفيق أدلة RICO ضد ${target.nameAr}: حوّلت انتباه الـ FBI بعيدًا عنك (-${cfg.plantRicoCaseCut}% ملف FBI، -${cfg.plantRicoWpCut} WP) وعطّلت إمداده ${cfg.plantRicoRivalDisruptDays} أيام!${
      !hasIntel ? ' (تعرّف على مصدر التسريب — حق ثأر!)' : ''
    }`,
    `Planted RICO Dossier on ${target.nameEn}: Diverted FBI scrutiny (-${cfg.plantRicoCaseCut}% FBI Case, -${cfg.plantRicoWpCut} WP) & disrupted them ${cfg.plantRicoRivalDisruptDays}d!${
      !hasIntel ? ' (Exposed without intel — Casus Belli granted!)' : ''
    }`
  );
  return recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_plant_rico',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: `تلفيق ملف RICO ضد ${target.nameAr}`,
      titleEn: `Planted RICO Evidence on ${target.nameEn}`,
      detailAr: `-${cfg.plantRicoCaseCut}% ملف FBI • -${cfg.plantRicoWpCut} WP • تعطيل المنافس ${cfg.plantRicoRivalDisruptDays}ي`,
      detailEn: `-${cfg.plantRicoCaseCut}% FBI Case • -${cfg.plantRicoWpCut} WP • Rival disrupted ${cfg.plantRicoRivalDisruptDays}d`,
      severity: 'warn',
    },
    { totalFinesAndBribes: cost }
  );
}

/** 5. Interpol: Acquire Clean Identity / Diplomatic Pouch (wipes Route Heat, +3 Red-Notice crossings, -20% Interpol case). */
export function acquireCleanIdentity(state: GameState): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = ensureWantedObj(state);
  if (state.day < (w.agencyOpCooldownUntil ?? 1)) return state;
  const cost = getLawOpCost(state, 'clean_identity');
  const paid = spendLawFunds(state, cost);
  if (!paid) return state;

  const cfg = LAW_OPS3_CONFIG;
  const nextCases = {
    ...w.agencyCases!,
    interpol: Math.max(0, (w.agencyCases?.interpol ?? 0) - cfg.cleanIdentityCaseCut),
  };
  let next: GameState = {
    ...paid,
    routeHeat: {},
    wanted: {
      ...w,
      points: Math.max(0, w.points - cfg.cleanIdentityWpCut),
      agencyCases: nextCases,
      cleanIdentityCharges: (w.cleanIdentityCharges ?? 0) + cfg.cleanIdentityCharges,
      cleanIdentityUses: (w.cleanIdentityUses ?? 0) + 1,
      agencyOpCooldownUntil: state.day + cfg.agencyOpCooldownDays,
    },
  };
  next = pushLawOpLog(
    next,
    'success',
    `هوية نظيفة وحقيبة دبلوماسية (Interpol): مُسحت حرارة المسارات الدولية بالكامل وحصلت على ${cfg.cleanIdentityCharges} عبورات تتجاوز النشرة الحمراء 5★ (-${cfg.cleanIdentityCaseCut}% ملف إنتربول)!`,
    `Clean Identity & Diplomatic Pouch: Wiped all Route Heat and gained ${cfg.cleanIdentityCharges} Biometric Red-Notice border crossings (-${cfg.cleanIdentityCaseCut}% Interpol Case)!`
  );
  return recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_clean_identity',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: 'هوية نظيفة وحقيبة دبلوماسية (Interpol)',
      titleEn: 'Clean Identity & Diplomatic Pouch',
      detailAr: `مسح المسارات • +${cfg.cleanIdentityCharges} عبورات دولية 5★ • -${cfg.cleanIdentityWpCut} WP`,
      detailEn: `Wiped Route Heat • +${cfg.cleanIdentityCharges} 5★ crossings • -${cfg.cleanIdentityWpCut} WP`,
      severity: 'positive',
    },
    { totalFinesAndBribes: cost }
  );
}

/** 6. Burn Identity & Witness Purge (late-game deep reset of all 4 agency cases, Wiretaps & Ghost recovery). */
export function executeIdentityPurge(state: GameState): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = ensureWantedObj(state);
  if (state.day < (w.agencyOpCooldownUntil ?? 1)) return state;
  const cost = getLawOpCost(state, 'identity_purge');
  const paid = spendLawFunds(state, cost);
  if (!paid) return state;

  const cfg = LAW_OPS3_CONFIG;
  const nextPoints = Math.max(0, w.points - cfg.identityPurgeWpCut);
  const nextCases: Record<LawAgencyId, number> = {
    local_pd: Math.max(0, (w.agencyCases?.local_pd ?? 0) - cfg.identityPurgeCaseCut),
    customs_dea: Math.max(0, (w.agencyCases?.customs_dea ?? 0) - cfg.identityPurgeCaseCut),
    fbi: Math.max(0, (w.agencyCases?.fbi ?? 0) - cfg.identityPurgeCaseCut),
    interpol: Math.max(0, (w.agencyCases?.interpol ?? 0) - cfg.identityPurgeCaseCut),
  };
  // If Wanted drops back into Ghost territory (< 300 WP) & FBI/DEA cases < 30%, restore Ghost anonymity!
  const restoredGhost = nextPoints < 300 && nextCases.fbi < 30 && nextCases.customs_dea < 30;
  let next: GameState = {
    ...paid,
    routeHeat: {},
    wanted: {
      ...w,
      points: nextPoints,
      identified: restoredGhost ? false : w.identified,
      agencyCases: nextCases,
      activeWiretaps: {},
      cleanIdentityUses: (w.cleanIdentityUses ?? 0) + 1,
      agencyOpCooldownUntil: state.day + 6,
    },
  };
  next = pushLawOpLog(
    next,
    'success',
    `حرق الهوية وتطهير الشهود: هبطت كل ملفات الأجهزة الأربعة -${cfg.identityPurgeCaseCut}% ودُمّر التنصت (-${cfg.identityPurgeWpCut} WP)${
      restoredGhost ? ' — استعدت غطاء الشبح المجهول (Ghost)!' : ''
    }`,
    `Burned Identity & Witness Purge: All 4 agency Case Files cut -${cfg.identityPurgeCaseCut}%, Wiretaps purged (-${cfg.identityPurgeWpCut} WP)${
      restoredGhost ? ' — Ghost anonymity restored!' : ''
    }`
  );
  return recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_identity_purge',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: 'حرق الهوية وتطهير الشهود',
      titleEn: 'Burn Identity & Witness Purge',
      detailAr: `-${cfg.identityPurgeCaseCut}% لجميع الأجهزة • -${cfg.identityPurgeWpCut} WP`,
      detailEn: `-${cfg.identityPurgeCaseCut}% all 4 agency cases • -${cfg.identityPurgeWpCut} WP`,
      severity: 'positive',
    },
    { totalFinesAndBribes: cost }
  );
}
