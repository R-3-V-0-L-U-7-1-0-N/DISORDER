import { REPUTATION_CONSTANTS } from '../data/reputation';
import { normalizeGangState } from '../data/upgrades';
import {
  COMBAT_CONSTANTS,
  applyRelocationAndTime,
  clearLayingLowState,
  getTotalLiquidFunds,
  spendCashOrChecking,
  splitCashOrDebt,
} from './combatCore';
import { getUnpledgedOffshore } from './bankFinance2';
import { getPlayerHeatFloor } from './heatOps';
import { recordLedger } from './ledger';
import { clamp, formatUsd, getDifficultyConfig, roundTo, safeNonNeg, safeNonNegInt } from './mathGuards';
import { nextRand } from './prng';
import { awardReputation, penalizeReputation } from './reputation';
import { GameState, LegalCase } from './types';
import { getPlayerUnderworldAlignment, shiftUnderworldRep } from './underworld';
import { addWantedPoints, normalizeWantedState, reduceWantedPoints } from './wanted';

export interface TrialResolutionResult {
  nextState: GameState;
  logType: 'success' | 'warn' | 'danger';
  ar: string;
  en: string;
  deferredDays?: number;
}

function formatSplitFeeText(
  paidCash: number,
  unpaidDebt: number,
  kind: 'fine' | 'defense'
): { ar: string; en: string } {
  if (kind === 'fine') {
    const ar =
      paidCash > 0 && unpaidDebt > 0
        ? `دُفع $${formatUsd(paidCash)} + رُحّل $${formatUsd(unpaidDebt)} للدين`
        : unpaidDebt > 0
        ? `رُحّلت الغرامة ($${formatUsd(unpaidDebt)}) للدين`
        : `غرامة مخففة $${formatUsd(paidCash)}`;
    const en =
      paidCash > 0 && unpaidDebt > 0
        ? `Paid $${formatUsd(paidCash)} + $${formatUsd(unpaidDebt)} added to Debt`
        : unpaidDebt > 0
        ? `$${formatUsd(unpaidDebt)} fine added to Debt`
        : `Reduced fine $${formatUsd(paidCash)}`;
    return { ar, en };
  }
  const ar =
    paidCash > 0 && unpaidDebt > 0
      ? `دُفع $${formatUsd(paidCash)} أتعاب + رُحّل $${formatUsd(unpaidDebt)} للدين`
      : unpaidDebt > 0
      ? `رُحّلت أتعاب المحاماة ($${formatUsd(unpaidDebt)}) للدين`
      : `أتعاب الدفاع القانوني: $${formatUsd(paidCash)}`;
  const en =
    paidCash > 0 && unpaidDebt > 0
      ? `Paid $${formatUsd(paidCash)} legal fee + $${formatUsd(unpaidDebt)} added to Debt`
      : unpaidDebt > 0
      ? `$${formatUsd(unpaidDebt)} legal fee added to Debt`
      : `Legal defense fees: $${formatUsd(paidCash)}`;
  return { ar, en };
}

function resolvePoliceBail(
  state: GameState,
  trial: LegalCase,
  rng: number,
  heatFloor: number
): TrialResolutionResult {
  const tr = COMBAT_CONSTANTS.trial;
  const paid = spendCashOrChecking(state, trial.bailCost);
  if (!paid) {
    return {
      nextState: state,
      logType: 'warn',
      ar: 'لا تملك رصيدًا كافيًا (كاش أو بنك جاري) لدفع الكفالة.',
      en: 'Not enough funds (cash or checking) to post bail.',
    };
  }
  const bailed = recordLedger(
    {
      ...state,
      prngState: rng,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      heat: Math.max(heatFloor, Math.max(tr.policeBailHeatFloor, safeNonNeg(state.heat) - tr.policeBailHeatRelief)),
      activeTrial: null,
    },
    {
      category: 'finance',
      kind: 'trial_bail',
      cityId: state.cityId,
      cashDelta: -trial.bailCost,
      titleAr: 'كفالة قسم الشرطة',
      titleEn: 'Police Precinct Bail',
      detailAr: 'إخلاء سبيل فوري بدون حبس',
      detailEn: 'Immediate release with zero jail time',
      severity: 'warn',
    },
    { totalFinesAndBribes: trial.bailCost }
  );
  return {
    nextState: bailed,
    logType: 'success',
    ar: `دفعت كفالة القسم ($${formatUsd(trial.bailCost)}) وخرجت فورًا بدون سجن.`,
    en: `Posted precinct bail ($${formatUsd(trial.bailCost)}) and walked out immediately.`,
  };
}

function resolvePoliceAcquittal(
  state: GameState,
  trial: LegalCase,
  roll: number,
  rng: number,
  heatFloor: number,
  actorId: string,
  deferTimeAdvance: boolean
): TrialResolutionResult {
  const tr = COMBAT_CONSTANTS.trial;
  if (roll <= trial.acquittalChance) {
    const acqPol = recordLedger(
      {
        ...state,
        prngState: rng,
        heat: Math.max(heatFloor, Math.max(tr.policeAcqHeatFloor, safeNonNeg(state.heat) - tr.policeAcqHeatRelief)),
        suspicion: Math.max(0, safeNonNeg(state.suspicion) - tr.policeAcqSuspRelief),
        activeTrial: null,
      },
      {
        category: 'finance',
        kind: 'trial_police_acquittal',
        cityId: state.cityId,
        titleAr: 'براءة في قسم الشرطة (عدم كفاية الأدلة)',
        titleEn: 'Police Custody Acquittal (Dismissed)',
        detailAr: `إخلاء سبيل فوري بدون غرامة أو حبس • تبريد -${tr.policeAcqHeatRelief}% Heat`,
        detailEn: `Immediate free release with $0 fine & 0d jail • -${tr.policeAcqHeatRelief}% Heat`,
        severity: 'positive',
      }
    );
    return {
      nextState: acqPol,
      logType: 'success',
      ar: 'حكم القاضي بالبراءة لعدم كفاية الأدلة! خرجت فورًا بدون غرامة أو حبس.',
      en: 'Case dismissed for insufficient evidence! Acquitted with zero fine or jail time.',
    };
  }

  const fine = Math.min(getTotalLiquidFunds(state), tr.policeDeniedFineMax);
  const paid = spendCashOrChecking(state, fine);
  const days = tr.policeDetentionDays;
  const relocated = applyRelocationAndTime(state, rng, 'bronx', deferTimeAdvance ? 0 : days, true, actorId);
  const spanAr = deferTimeAdvance ? `${days} أيام احتجاز` : `${days} أيام احتجاز (يوم ${state.day} ← ${relocated.day})`;
  const spanEn = deferTimeAdvance ? `${days}d detention` : `${days}d detention (Day ${state.day} → ${relocated.day})`;

  const deniedPol = recordLedger(
    {
      ...state,
      ...relocated,
      dirtyCash: paid ? paid.dirtyCash : safeNonNeg(state.dirtyCash),
      cleanCash: paid ? paid.cleanCash : safeNonNeg(state.cleanCash),
      bank: { ...state.bank, checking: paid ? paid.checking : safeNonNeg(state.bank.checking) },
      heat: Math.max(heatFloor, Math.min(safeNonNeg(state.heat), tr.policeDeniedHeatFloor)),
      activeTrial: null,
    },
    {
      category: 'finance',
      kind: 'trial_police_detention',
      cityId: 'bronx',
      cashDelta: fine > 0 ? -fine : undefined,
      titleAr: 'رفض الطعن واحتجاز قسم الشرطة',
      titleEn: 'Motion Denied — Police Detention',
      detailAr: `${spanAr} • ${fine > 0 ? `غرامة $${formatUsd(fine)}` : 'بدون غرامة ($0)'}`,
      detailEn: `${spanEn} • ${fine > 0 ? `Fine $${formatUsd(fine)}` : 'No fine ($0)'}`,
      severity: 'warn',
    },
    fine > 0 ? { totalFinesAndBribes: fine } : undefined
  );
  return {
    nextState: deniedPol,
    logType: 'warn',
    ar: `رُفض الطعن! قضيت ${days} أيام حبسًا في القسم مع غرامة $${formatUsd(fine)} ثم خرجت لتكمل طريقك.`,
    en: `Dismissal motion denied! Served ${days} days detention and fined $${formatUsd(fine)}, now back on the streets.`,
    deferredDays: deferTimeAdvance ? days : 0,
  };
}

function resolvePoliceDetention(
  state: GameState,
  rng: number,
  heatFloor: number,
  actorId: string,
  deferTimeAdvance: boolean
): TrialResolutionResult {
  const tr = COMBAT_CONSTANTS.trial;
  const days = tr.policeDetentionDays;
  const relocated = applyRelocationAndTime(state, rng, 'bronx', deferTimeAdvance ? 0 : days, true, actorId);
  const detSpanAr = deferTimeAdvance ? `${days} أيام احتجاز` : `${days} أيام احتجاز (يوم ${state.day} ← ${relocated.day})`;
  const detSpanEn = deferTimeAdvance ? `${days}d custody` : `${days}d custody (Day ${state.day} → ${relocated.day})`;

  const detPol = recordLedger(
    {
      ...state,
      ...relocated,
      heat: Math.max(heatFloor, Math.min(safeNonNeg(state.heat), tr.policeDetentionHeatFloor)),
      activeTrial: null,
    },
    {
      category: 'gang',
      kind: 'trial_police_detention',
      cityId: 'bronx',
      titleAr: 'احتجاز قصير في قسم الشرطة',
      titleEn: 'Police Precinct Short Detention',
      detailAr: `${detSpanAr} • البنك والأوفشور سليمان • الـ Heat هبط إلى ${tr.policeDetentionHeatFloor}%`,
      detailEn: `${detSpanEn} • Bank & Offshore untouched • Heat cooled to ${tr.policeDetentionHeatFloor}%`,
      severity: 'warn',
    }
  );
  return {
    nextState: detPol,
    logType: 'warn',
    ar: `قضيت ${days} أيام احتجاز لدى الشرطة وخرجت بحساباتك البنكية والأوفشور سليمة.`,
    en: `Served ${days} days in police custody; Bank & Offshore accounts remained untouched.`,
    deferredDays: deferTimeAdvance ? days : 0,
  };
}

function resolveFederalPlea(
  state: GameState,
  trial: LegalCase,
  rng: number,
  heatFloor: number,
  actorId: string,
  deferTimeAdvance: boolean
): TrialResolutionResult {
  const tr = COMBAT_CONSTANTS.trial;
  const paid = spendCashOrChecking(state, trial.pleaFine);
  if (!paid) {
    return {
      nextState: state,
      logType: 'warn',
      ar: `لا تملك رصيدًا كافيًا ($${formatUsd(trial.pleaFine)} في الكاش أو الجاري) لإبرام صفقة الإقرار بالذنب! اختر المرافعة أو الوشاية بمنافس.`,
      en: `Insufficient Cash/Checking ($${formatUsd(trial.pleaFine)} required) for the Federal Plea Deal! Fight the charges or flip on a rival.`,
    };
  }

  const diffId = getDifficultyConfig(state.difficulty).id;
  const days = deferTimeAdvance
    ? tr.pleaPrisonDays
    : diffId === 'legendary'
    ? tr.pleaPrisonDays + 2
    : diffId === 'hard'
    ? tr.pleaPrisonDays + 1
    : tr.pleaPrisonDays;
  const relocated = applyRelocationAndTime(state, rng, 'bronx', deferTimeAdvance ? 0 : days, true, actorId);
  const spanAr = deferTimeAdvance ? `${days} أيام سجن` : `${days} أيام سجن (يوم ${state.day} ← ${relocated.day})`;
  const spanEn = deferTimeAdvance ? `${days}d prison` : `${days}d prison (Day ${state.day} → ${relocated.day})`;

  const pleaState = recordLedger(
    {
      ...state,
      ...relocated,
      dirtyCash: paid.dirtyCash,
      cleanCash: paid.cleanCash,
      bank: { ...state.bank, checking: paid.checking },
      heat: Math.max(heatFloor, Math.min(safeNonNeg(state.heat), tr.pleaHeatFloor)),
      suspicion: Math.min(safeNonNeg(state.suspicion), tr.pleaSuspicionReset),
      activeTrial: null,
    },
    {
      category: 'finance',
      kind: 'trial_plea',
      cityId: 'bronx',
      cashDelta: -trial.pleaFine,
      titleAr: 'صفقة إقرار بالذنب (محكمة فيدرالية)',
      titleEn: 'Federal Trial Plea Deal',
      detailAr: `غرامة $${formatUsd(trial.pleaFine)} • ${spanAr} • حساب الأوفشور سليم`,
      detailEn: `Settlement fine $${formatUsd(trial.pleaFine)} • ${spanEn} • Offshore safe`,
      severity: 'danger',
    },
    { totalFinesAndBribes: trial.pleaFine }
  );
  return {
    nextState: pleaState,
    logType: 'warn',
    ar: `وقّعت صفقة إقرار بالذنب! دفعت غرامة فيدرالية $${formatUsd(trial.pleaFine)} وقضيت ${days} أيام سجنًا، لكنك نجوت وحميت حساب الأوفشور.`,
    en: `Accepted Federal Plea Deal! Paid $${formatUsd(trial.pleaFine)} fine and served ${days} days, surviving with Offshore intact.`,
    deferredDays: deferTimeAdvance ? days : 0,
  };
}

function resolveFederalFlip(
  state: GameState,
  trial: LegalCase,
  targetRivalId: string | undefined,
  rng: number,
  heatFloor: number,
  actorId: string,
  deferTimeAdvance: boolean
): TrialResolutionResult {
  const tr = COMBAT_CONSTANTS.trial;
  const target = targetRivalId ? state.rivals.find((rv) => rv.id === targetRivalId) : undefined;
  if (!target || !targetRivalId) {
    return {
      nextState: state,
      logType: 'warn',
      ar: 'اختر منافسًا للوشاية به أولاً.',
      en: 'Select a rival to flip on first.',
    };
  }

  const intelRec = state.warfare?.donIntel?.[targetRivalId];
  const hasRivalIntel = Boolean(
    intelRec && (intelRec.reconUntilDay >= state.day || intelRec.moleUntilDay >= state.day)
  );
  const diffId = getDifficultyConfig(state.difficulty).id;
  const flipRetention =
    diffId === 'legendary'
      ? 0.82
      : diffId === 'hard'
      ? 0.78
      : tr.flipRivalWealthRetention;
  // Law 3.0: Holding Recon/Mole intel on the flipped Don yields a much stronger federal deal (-50% fine & +120 WP cleared!)
  const reducedFine = Math.round(
    safeNonNeg(trial.pleaFine) * tr.flipFineShare * (hasRivalIntel ? 0.5 : 1.0)
  );
  const flipWpCut = tr.flipWpReduction + (hasRivalIntel ? 120 : 0);
  const split = splitCashOrDebt(state, reducedFine);
  const days = tr.flipCustodyDays;
  const relocated = applyRelocationAndTime(state, rng, 'bronx', deferTimeAdvance ? 0 : days, true, actorId);

  const nextRivals = state.rivals.map((rv) =>
    rv.id === targetRivalId
      ? {
          ...rv,
          netWorth: Math.max(tr.flipRivalMinNetWorth, Math.round(rv.netWorth * flipRetention)),
          relation: -100,
          bribedForElection: false,
          betrayedByPlayer: true,
          disruptedDaysLeft: Math.max(rv.disruptedDaysLeft ?? 0, tr.flipDisruptDays),
          lastActionAr: 'تعرّض لملاحقة فيدرالية بسبب وشايتك ضده!',
          lastActionEn: 'Hit by a federal indictment after you flipped on them!',
        }
      : { ...rv, relation: Math.max(-100, rv.relation - tr.flipOtherRivalRelDrop) }
  );
  const nextListings = (relocated.wholesaleListings || []).filter((l) => l.sellerId !== targetRivalId);
  const normGang = normalizeGangState(state.gang);

  const flippedBase = shiftUnderworldRep(
    reduceWantedPoints(state, flipWpCut),
    tr.flipUnderworldPenalty,
    `وشاية فيدرالية ضد ${target.nameAr}`,
    `Turned informant against ${target.nameEn}`
  );
  const flipDon = state.syndicateWorld?.dons?.[targetRivalId];
  const nextSynWorldFlip = state.syndicateWorld
    ? {
        ...state.syndicateWorld,
        dons: flipDon
          ? {
              ...state.syndicateWorld.dons,
              [targetRivalId]: {
                ...flipDon,
                netWorth: Math.max(tr.flipRivalMinNetWorth, Math.round(flipDon.netWorth * flipRetention)),
                cash: Math.max(tr.flipRivalMinCash, Math.round(flipDon.cash * flipRetention)),
                relation: -100,
                bribedForElection: false,
                betrayedByPlayer: true,
                disruptedDaysLeft: Math.max(flipDon.disruptedDaysLeft ?? 0, tr.flipDisruptDays),
              },
            }
          : state.syndicateWorld.dons,
      }
    : state.syndicateWorld;

  const isPairWithTarget = (a: string, b: string) =>
    (a === actorId && b === targetRivalId) || (a === targetRivalId && b === actorId);
  const hadTreatyOrAlliance = Boolean(
    state.warfare?.bloodAlliances?.some((al) => isPairWithTarget(al.actorA, al.actorB)) ||
      state.warfare?.nonAggressionPacts?.some((p) => p.expiresDay >= state.day && isPairWithTarget(p.actorA, p.actorB)) ||
      state.warfare?.treaties?.some((t) => t.expiresDay >= state.day && isPairWithTarget(t.actorA, t.actorB))
  );
  const nextWarfareFlip = state.warfare
    ? {
        ...state.warfare,
        // M-03 Fix: Flipping on a Don to the FBI immediately severs any Blood Alliance, NAP, or Diplomatic Treaty & brands Oathbreaker!
        bloodAlliances: (state.warfare.bloodAlliances || []).filter(
          (al) => !isPairWithTarget(al.actorA, al.actorB)
        ),
        nonAggressionPacts: (state.warfare.nonAggressionPacts || []).filter(
          (p) => !isPairWithTarget(p.actorA, p.actorB)
        ),
        treaties: (state.warfare.treaties || []).filter(
          (t) => !isPairWithTarget(t.actorA, t.actorB)
        ),
        ...(hadTreatyOrAlliance
          ? {
              oathbreakerUntilDay: Math.max(
                safeNonNeg(state.warfare.oathbreakerUntilDay),
                state.day + 20
              ),
            }
          : {}),
        grievances: [
          ...(state.warfare.grievances || []),
          {
            id: `cb-flip-${targetRivalId}-${actorId}-${state.day}`,
            victimId: targetRivalId,
            againstId: actorId,
            reasonAr: 'وشاية فيدرالية غادرة في المحكمة',
            reasonEn: 'Turned federal informant in court',
            createdDay: state.day,
            expiresDay: state.day + tr.flipGrievanceDays,
            consumed: false,
          },
        ].slice(-tr.flipGrievanceCap),
      }
    : state.warfare;

  const flippedState = penalizeReputation(
    {
      ...flippedBase,
      ...relocated,
      dirtyCash: split.dirtyCash,
      cleanCash: split.cleanCash,
      debt: safeNonNeg(state.debt) + split.unpaidDebt,
      bank: { ...state.bank, checking: split.checking },
      heat: Math.max(heatFloor, Math.min(safeNonNeg(state.heat), tr.flipHeatFloor)),
      suspicion: Math.min(safeNonNeg(state.suspicion), tr.flipSuspicionReset),
      rivals: nextRivals,
      syndicateWorld: nextSynWorldFlip,
      warfare: nextWarfareFlip,
      wholesaleListings: nextListings,
      gang: normalizeGangState({
        ...normGang,
        loyalty: Math.max(COMBAT_CONSTANTS.minLoyaltyFloor, normGang.loyalty - tr.flipLoyaltyLoss),
      }),
      activeTrial: null,
    },
    {
      ratioPenalty: REPUTATION_CONSTANTS.flipRpPenaltyRatio,
      flatPenalty: REPUTATION_CONSTANTS.flipFlatPenalty,
      markSnitch: true,
      reasonAr: `وشاية فيدرالية ضد ${target.nameAr} (وسم وشّاي 15 يومًا)`,
      reasonEn: `Flipped on ${target.nameEn} (Marked Snitch for 15d)`,
      actorId,
    }
  );

  const spanAr = deferTimeAdvance ? 'يومان سجن' : `يومان سجن (يوم ${state.day} ← ${relocated.day})`;
  const spanEn = deferTimeAdvance ? '2d custody' : `2d custody (Day ${state.day} → ${relocated.day})`;
  const fineDesc = formatSplitFeeText(split.paidCash, split.unpaidDebt, 'fine');

  const flipLogged = recordLedger(
    flippedState,
    {
      category: 'empire',
      kind: 'trial_flip',
      cityId: 'bronx',
      cashDelta: split.paidCash > 0 ? -split.paidCash : undefined,
      debtDelta: split.unpaidDebt > 0 ? split.unpaidDebt : undefined,
      titleAr: `وشاية فيدرالية ضد ${target.nameAr}`,
      titleEn: `Flipped on ${target.nameEn} (FBI Informant)`,
      detailAr: `${fineDesc.ar} • ${spanAr} • وسم وشّاي 15 يومًا • -${tr.flipLoyaltyLoss} ولاء`,
      detailEn: `${fineDesc.en} • ${spanEn} • Snitch 15d • -${tr.flipLoyaltyLoss} Loyalty`,
      severity: 'danger',
    },
    split.paidCash > 0 ? { totalFinesAndBribes: split.paidCash } : undefined
  );
  return {
    nextState: flipLogged,
    logType: 'warn',
    ar: `سلّمت ملف ${target.nameAr} للـ FBI! خرجت بعد يومين (${fineDesc.ar})، لكن سمعتك تضررت وانهار ولاء العصابة (-${tr.flipLoyaltyLoss}).`,
    en: `Flipped on ${target.nameEn} to the FBI! Out in 2 days (${fineDesc.en}), but Council hates you and Gang Loyalty plunged (-${tr.flipLoyaltyLoss}).`,
    deferredDays: deferTimeAdvance ? days : 0,
  };
}

function applyFederalConviction(
  state: GameState,
  rng: number,
  heatFloor: number,
  actorId: string,
  deferTimeAdvance: boolean
): TrialResolutionResult {
  const tr = COMBAT_CONSTANTS.trial;
  const offshoreBal = getUnpledgedOffshore(state);

  if (offshoreBal >= tr.offshoreSafetyNetMin) {
    const frozenDomestic =
      getTotalLiquidFunds(state) +
      (state.bank?.cds || []).reduce((s, c) => s + safeNonNeg(c.principal), 0) +
      (state.bank?.bonds || []).reduce((s, b) => s + safeNonNeg(b.principal), 0);
    const diffId = getDifficultyConfig(state.difficulty).id;
    const days = deferTimeAdvance
      ? tr.convictionPrisonDays
      : diffId === 'legendary'
      ? tr.convictionPrisonDays + 4
      : diffId === 'hard'
      ? tr.convictionPrisonDays + 2
      : tr.convictionPrisonDays;
    const relocated = applyRelocationAndTime(state, rng, 'bronx', deferTimeAdvance ? 0 : days, true, actorId);
    const spanAr = deferTimeAdvance ? `${days} أيام سجن` : `${days} أيام سجن (يوم ${state.day} ← ${relocated.day})`;
    const spanEn = deferTimeAdvance ? `${days}d prison` : `${days}d prison (Day ${state.day} → ${relocated.day})`;

    let prisonState = penalizeReputation(
      {
        ...state,
        ...relocated,
        dirtyCash: 0,
        cleanCash: 0,
        inventory: {},
        heat: Math.max(heatFloor, Math.min(safeNonNeg(state.heat), tr.convictionHeatFloor)),
        suspicion: Math.min(safeNonNeg(state.suspicion), tr.convictionSuspicionReset),
        bank: { ...state.bank, checking: 0, cds: [], bonds: [] },
        heatOps: clearLayingLowState(state),
        activeTrial: null,
      },
      {
        ratioPenalty: REPUTATION_CONSTANTS.federalPrisonRpPenaltyRatio,
        flatPenalty: REPUTATION_CONSTANTS.federalPrisonFlatPenalty,
        reasonAr: 'إدانة فيدرالية وتجميد الأصول المحلية',
        reasonEn: 'Federal conviction & domestic asset freeze',
        actorId,
      }
    );
    prisonState = addWantedPoints(prisonState, tr.convictionWpGain, {
      identifyOnAdd: true,
      frontCoverApplies: false,
      agency: 'fbi',
    });
    prisonState = recordLedger(
      prisonState,
      {
        category: 'finance',
        kind: 'trial_conviction_prison',
        cityId: 'bronx',
        cashDelta: frozenDomestic > 0 ? -frozenDomestic : undefined,
        titleAr: 'إدانة فيدرالية وتجميد الأصول المحلية',
        titleEn: 'Federal Conviction — Domestic Asset Freeze',
        detailAr: `${spanAr} • تجميد $${formatUsd(frozenDomestic)} (كاش وحساب جاري) • نجاة عبر الأوفشور ($${formatUsd(offshoreBal)})`,
        detailEn: `${spanEn} • Froze $${formatUsd(frozenDomestic)} (Cash & Checking) • Rescued by Offshore ($${formatUsd(offshoreBal)})`,
        severity: 'danger',
      },
      frozenDomestic > 0 ? { totalFinesAndBribes: frozenDomestic } : undefined
    );
    return {
      nextState: prisonState,
      logType: 'danger',
      ar: `خسرت المحاكمة الفيدرالية! تم تجميد حسابك الجاري ومصادرة كاشك وبضاعتك، لكن حساب الأوفشور أنقذك بعد ${days} أيام سجن للعودة من جديد.`,
      en: `Convicted in Federal Court! Domestic Cash, Checking & Cargo were frozen, but your Offshore vault rescued you after ${days} days to rebuild.`,
      deferredDays: deferTimeAdvance ? days : 0,
    };
  }

  const gameOverState = recordLedger(
    {
      ...state,
      prngState: rng,
      activeTrial: null,
      gameOver: true,
      victory: false,
      endReasonAr:
        'أُدنت في المحكمة الفيدرالية وتمت مصادرة كامل أصولك المحلية دون حساب أوفشور ($10K+) للنجاة.',
      endReasonEn:
        'Convicted in Federal Trial with all domestic assets seized and no Offshore safety net ($10K+).',
    },
    {
      category: 'finance',
      kind: 'trial_conviction_gameover',
      cityId: state.cityId,
      titleAr: 'إدانة فيدرالية نهائية (Game Over)',
      titleEn: 'Federal Conviction — Empire Collapsed',
      detailAr: 'مصادرة كامل الأصول المحلية بدون شبكة أمان أوفشور ($10,000+)',
      detailEn: 'All domestic assets seized without $10,000+ Offshore safety net',
      severity: 'danger',
    }
  );
  return {
    nextState: gameOverState,
    logType: 'danger',
    ar: 'انتهت الإمبراطورية! خسرت المحاكمة الفيدرالية بدون شبكة أمان أوفشور.',
    en: 'Game Over! Lost Federal Trial with no Offshore backup.',
  };
}

function resolveFederalDefense(
  state: GameState,
  trial: LegalCase,
  roll: number,
  rng: number,
  heatFloor: number,
  actorId: string,
  deferTimeAdvance: boolean
): TrialResolutionResult {
  const tr = COMBAT_CONSTANTS.trial;
  if (roll > trial.defenseWinChance) {
    return applyFederalConviction(state, rng, heatFloor, actorId, deferTimeAdvance);
  }

  const split = splitCashOrDebt(state, trial.defenseLegalFee);
  const acquittedState = awardReputation(
    {
      ...state,
      prngState: rng,
      dirtyCash: split.dirtyCash,
      cleanCash: split.cleanCash,
      debt: safeNonNeg(state.debt) + split.unpaidDebt,
      bank: { ...state.bank, checking: split.checking },
      heat: Math.max(heatFloor, Math.min(safeNonNeg(state.heat), tr.defenseAcqHeatFloor)),
      suspicion: Math.min(safeNonNeg(state.suspicion), tr.defenseAcqSuspicionReset),
      activeTrial: null,
    },
    tr.defenseAcqRpReward,
    'براءة فيدرالية أمام محكمة الـ FBI',
    'Federal Trial Acquittal against FBI',
    { actorId, milestoneKey: `fed_acq_w${Math.floor(state.day / tr.defenseAcqRpWindowDays)}` }
  );
  const feeDesc = formatSplitFeeText(split.paidCash, split.unpaidDebt, 'defense');

  const acqLogged = recordLedger(
    acquittedState,
    {
      category: 'finance',
      kind: 'trial_acquittal',
      cityId: state.cityId,
      cashDelta: split.paidCash > 0 ? -split.paidCash : undefined,
      debtDelta: split.unpaidDebt > 0 ? split.unpaidDebt : undefined,
      titleAr: 'براءة فيدرالية أمام محكمة الـ FBI',
      titleEn: 'Federal Trial Acquittal',
      detailAr: feeDesc.ar,
      detailEn: feeDesc.en,
      severity: 'positive',
    },
    split.paidCash > 0 ? { totalFinesAndBribes: split.paidCash } : undefined
  );
  return {
    nextState: acqLogged,
    logType: 'success',
    ar: `براءة فيدرالية! نجح دفاعك القانوني في إسقاط التهم (${feeDesc.ar}) وحساباتك البنكية سليمة بالكامل.`,
    en: `FEDERAL ACQUITTAL! Your defense beat the charges (${feeDesc.en}). All bank accounts remain intact!`,
  };
}

export function resolveTrialChoice(
  state: GameState,
  choice: 'bail' | 'acquittal' | 'detention' | 'defense' | 'plea' | 'flip',
  targetRivalId?: string,
  actorId: string = 'player',
  deferTimeAdvance: boolean = false
): TrialResolutionResult {
  const trial = state.activeTrial;
  if (!trial || state.gameOver) {
    return { nextState: state, logType: 'warn', ar: '', en: '' };
  }

  const heatFloor = getPlayerHeatFloor(state, actorId);
  const r = nextRand(state.prngState);
  const rng = r.nextState;
  const roll = r.value * 100;

  if (trial.agency === 'police') {
    if (choice === 'bail') return resolvePoliceBail(state, trial, rng, heatFloor);
    if (choice === 'acquittal') {
      return resolvePoliceAcquittal(state, trial, roll, rng, heatFloor, actorId, deferTimeAdvance);
    }
    if (choice === 'detention') {
      return resolvePoliceDetention(state, rng, heatFloor, actorId, deferTimeAdvance);
    }
    return { nextState: state, logType: 'warn', ar: '', en: '' };
  }

  if (choice === 'plea') {
    return resolveFederalPlea(state, trial, rng, heatFloor, actorId, deferTimeAdvance);
  }
  if (choice === 'flip') {
    return resolveFederalFlip(state, trial, targetRivalId, rng, heatFloor, actorId, deferTimeAdvance);
  }
  if (choice === 'defense') {
    return resolveFederalDefense(state, trial, roll, rng, heatFloor, actorId, deferTimeAdvance);
  }
  return { nextState: state, logType: 'warn', ar: '', en: '' };
}

/**
 * Law 3.0: Spend a matching agency Kompromat file INSIDE an active trial to blackmail the prosecutor/judge!
 * Cuts Case Strength by -25% (-32% for Tier 3), immediately boosting Acquittal & Legal Defense odds.
 */
export function applyKompromatInTrial(state: GameState, fileId: string): GameState {
  const trial = state.activeTrial;
  if (!trial || trial.kompromatUsed || state.gameOver) return state;

  const w = normalizeWantedState(state.wanted);
  const file = w.leverageFiles.find((f) => f.id === fileId);
  if (!file) return state;

  const validAgency =
    trial.agency === 'police'
      ? file.agency === 'local_pd'
      : file.agency === 'fbi' || file.agency === 'interpol';
  if (!validAgency) return state;

  const tr = COMBAT_CONSTANTS.trial;
  const cut = file.tier === 3 ? 32 : file.tier === 2 ? 25 : 18;
  const nextStrength = Math.max(tr.caseMinStrength, trial.caseStrength - cut);
  const actualDrop = Math.max(0, trial.caseStrength - nextStrength);
  const nextAcq = Math.min(tr.acquittalMax, trial.acquittalChance + actualDrop);
  const nextDef = Math.min(tr.defenseMax, trial.defenseWinChance + actualDrop);

  let next: GameState = {
    ...state,
    wanted: {
      ...w,
      leverageFiles: w.leverageFiles.filter((f) => f.id !== fileId),
    },
    activeTrial: {
      ...trial,
      caseStrength: nextStrength,
      acquittalChance: nextAcq,
      defenseWinChance: nextDef,
      kompromatUsed: true,
    },
  };
  next = shiftUnderworldRep(
    next,
    -30,
    'ابتزاز المدّعي العام داخل قاعة المحكمة بملف Kompromat',
    'Blackmailed trial prosecutor using Kompromat dossier'
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'trial_kompromat_blackmail',
    cityId: state.cityId,
    titleAr: `ابتزاز المحكمة بملف T${file.tier} (-${actualDrop}% قوة الأدلة)`,
    titleEn: `Courtroom Kompromat Blackmail (-${actualDrop}% Case Strength)`,
    detailAr: `قوة الأدلة ${trial.caseStrength}% → ${nextStrength}% • فوز الدفاع الآن ${nextDef}%`,
    detailEn: `Case Strength ${trial.caseStrength}% → ${nextStrength}% • Defense Odds now ${nextDef}%`,
    severity: 'positive',
  });
}


/**
 * Law 4.0 Courtroom Tactic #2: Witness Intimidation (once per trial, requires >= 2 Enforcers).
 * Success cuts Prosecution Case Strength by -24%; failure adds Obstruction of Justice (+14% Case, +110 WP, +8% Heat)!
 */
export function intimidateTrialWitness(
  state: GameState,
  actorId: string = 'player'
): GameState {
  const trial = state.activeTrial;
  if (!trial || trial.witnessIntimidated || state.gameOver) return state;
  const ng = normalizeGangState(state.gang);
  if (ng.enforcers < 2) return state;

  const tr = COMBAT_CONSTANTS.trial;
  const uw = getPlayerUnderworldAlignment(state);
  const infamyBonus = uw.side === 'infamy' ? uw.level * 6 : 0;
  const nerveBonus = state.wanted?.hasIronNerve ? 10 : 0;
  const successOdds = clamp(Math.round(35 + ng.enforcers * 3 + infamyBonus + nerveBonus), 30, 85);

  const r = nextRand(state.prngState);
  const succeeded = r.value * 100 <= successOdds;

  if (succeeded) {
    const nextStrength = Math.max(tr.caseMinStrength, trial.caseStrength - 24);
    const drop = Math.max(0, trial.caseStrength - nextStrength);
    const nextAcq = Math.min(tr.acquittalMax, trial.acquittalChance + drop);
    const nextDef = Math.min(tr.defenseMax, trial.defenseWinChance + drop);
    let next: GameState = {
      ...state,
      prngState: r.nextState,
      activeTrial: {
        ...trial,
        caseStrength: nextStrength,
        acquittalChance: nextAcq,
        defenseWinChance: nextDef,
        witnessIntimidated: true,
      },
    };
    next = shiftUnderworldRep(
      next,
      -45,
      'ترهيب شهود الادعاء قبل جلسة الحكم',
      'Intimidated prosecution key witnesses before verdict'
    );
    return recordLedger(next, {
      category: 'empire',
      kind: 'trial_witness_intimidation',
      cityId: state.cityId,
      titleAr: `ترهيب شهود القضية (-${drop}% قوة الأدلة)`,
      titleEn: `Key Witnesses Silenced (-${drop}% Case Strength)`,
      detailAr: `انهارت شهادة الادعاء (${trial.caseStrength}% → ${nextStrength}%) • -45 رهبة`,
      detailEn: `Prosecution witness recanted (${trial.caseStrength}% → ${nextStrength}%) • -45 Infamy`,
      severity: 'positive',
    });
  }

  const nextStrength = Math.min(tr.caseMaxStrength, trial.caseStrength + 14);
  const bump = Math.max(0, nextStrength - trial.caseStrength);
  const nextAcq = Math.max(tr.acquittalMin, trial.acquittalChance - bump);
  const nextDef = Math.max(tr.defenseMin, trial.defenseWinChance - bump);
  let failState: GameState = {
    ...state,
    prngState: r.nextState,
    heat: clamp(roundTo(safeNonNeg(state.heat) + 8, 1), 0, 100),
    activeTrial: {
      ...trial,
      caseStrength: nextStrength,
      acquittalChance: nextAcq,
      defenseWinChance: nextDef,
      witnessIntimidated: true,
    },
  };
  failState = addWantedPoints(failState, 110, {
    identifyOnAdd: true,
    frontCoverApplies: false,
    actorId,
    agency: trial.agency === 'fbi' ? 'fbi' : 'local_pd',
  });
  failState = shiftUnderworldRep(
    failState,
    -55,
    'فشل ترهيب شاهد وإضافة تهمة إعاقة العدالة',
    'Botched witness intimidation — Obstruction of Justice added'
  );
  return recordLedger(failState, {
    category: 'empire',
    kind: 'trial_witness_backfire',
    cityId: state.cityId,
    heatDelta: 8,
    titleAr: `فشل ترهيب الشهود (+${bump}% أدلة و+110 WP)`,
    titleEn: `Witness Intimidation Backfired (+${bump}% Case & +110 WP)`,
    detailAr: 'أُضيفت تهمة إعاقة العدالة الفيدرالية لملف المحاكمة',
    detailEn: 'Obstruction of Justice charge added to active trial',
    severity: 'danger',
  });
}

/**
 * Law 4.0 Courtroom Tactic #3: Courtroom Fall Guy (sacrifice 1 crew member to take the indictment fall).
 * Cuts Case Strength -16%, reduces Plea Fine & Bail by -35%, costs -1 crew member & -18 Gang Loyalty.
 */
export function deployCourtFallGuy(state: GameState): GameState {
  const trial = state.activeTrial;
  if (!trial || trial.fallGuyDeployed || state.gameOver) return state;
  const ng = normalizeGangState(state.gang);
  if (ng.runners <= 0 && ng.enforcers <= 0) return state;

  let nextGang = ng;
  let sacrificedAr = 'موزّع';
  let sacrificedEn = 'Dealer';
  if (ng.runners > 0) {
    const ru = { ...ng.runnerUnits };
    const pick = (['mules', 'couriers', 'lieutenants', 'capos'] as const).find(
      (k) => safeNonNegInt(ru[k]) > 0
    );
    if (pick) ru[pick] = Math.max(0, ru[pick] - 1);
    nextGang = {
      ...ng,
      runners: Math.max(0, ng.runners - 1),
      runnerUnits: ru,
      loyalty: Math.max(0, ng.loyalty - 18),
    };
  } else {
    const cu = { ...ng.combatUnits };
    const pick = (['soldiers', 'sicarios', 'militia', 'specops'] as const).find(
      (k) => safeNonNegInt(cu[k]) > 0
    );
    if (pick) cu[pick] = Math.max(0, cu[pick] - 1);
    sacrificedAr = 'مقاتل';
    sacrificedEn = 'Fighter';
    nextGang = {
      ...ng,
      enforcers: Math.max(0, ng.enforcers - 1),
      combatUnits: cu,
      loyalty: Math.max(0, ng.loyalty - 18),
    };
  }

  const tr = COMBAT_CONSTANTS.trial;
  const nextStrength = Math.max(tr.caseMinStrength, trial.caseStrength - 16);
  const drop = Math.max(0, trial.caseStrength - nextStrength);
  const nextAcq = Math.min(tr.acquittalMax, trial.acquittalChance + drop);
  const nextDef = Math.min(tr.defenseMax, trial.defenseWinChance + drop);
  const maxFallGuySavings = 120_000;
  const bailBase = safeNonNeg(trial.bailCost);
  const pleaBase = safeNonNeg(trial.pleaFine);
  const nextBail = Math.max(500, Math.round(bailBase - Math.min(maxFallGuySavings, bailBase * 0.35)));
  const nextPlea = Math.max(1_000, Math.round(pleaBase - Math.min(maxFallGuySavings, pleaBase * 0.35)));

  let next: GameState = {
    ...state,
    gang: nextGang,
    activeTrial: {
      ...trial,
      caseStrength: nextStrength,
      acquittalChance: nextAcq,
      defenseWinChance: nextDef,
      bailCost: nextBail,
      pleaFine: nextPlea,
      fallGuyDeployed: true,
    },
  };
  next = shiftUnderworldRep(
    next,
    -35,
    `تقديم كبش فداء (${sacrificedAr}) لتحمّل التهمة بالمحكمة`,
    `Sacrificed a crew ${sacrificedEn} as courtroom Fall Guy`
  );
  return recordLedger(next, {
    category: 'gang',
    kind: 'trial_fall_guy',
    cityId: state.cityId,
    loyaltyDelta: -18,
    titleAr: `كبش فداء في المحكمة (-${drop}% أدلة • -35% غرامات)`,
    titleEn: `Courtroom Fall Guy (-${drop}% Case • -35% Fines)`,
    detailAr: `التضحية بـ 1 ${sacrificedAr} • -18 ولاء العصابة`,
    detailEn: `Sacrificed 1 ${sacrificedEn} • -18 Gang Loyalty`,
    severity: 'warn',
  });
}
