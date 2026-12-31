import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BankFrontTab } from '../../components/BankFrontTab';
import { CouncilTab } from '../../components/CouncilTab';
import { LawEnforcementTab } from '../../components/LawEnforcementTab';
import { TrialModal } from '../../components/TrialModal';
import { WarDecisionModal } from '../../components/WarDecisionModal';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { buildSaveEnvelope, parseAndValidateSaveFile } from '../../utils/saveManager';
import {
  borrowFromSyndicateDon,
  consolidateStreetDebtWithBankCredit,
  factorPlayerLoan,
  getActiveLendingDeals,
  getCreditScoreProfile,
  getTotalBankCreditOwed,
  issuePlayerLoan,
  recallPlayerLoanEarly,
  refinanceBankCreditLoan,
  repayPawnBridgeLoan,
  repaySyndicateLoan,
  reroutePlayerLoanPayout,
  resolveDefaultedLoan,
  takeBankCreditLoan,
  takePawnBridgeLoan,
  takeSwissLombardLoan,
} from '../bankingOverhaul';
import { applyKompromatInTrial, createRaidEncounter } from '../combat';
import { issueExpandedCouncilDecree } from '../council';
import { calculateCustomsRisk, getCustomsBribeCost } from '../market';
import { getEffectiveLobbyCost } from '../reputation';
import { createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  acquireCleanIdentity,
  activatePortGreenlane,
  activatePrecinctPayroll,
  executeDirectThreat,
  getDetectedWiretaps,
  getDirectThreatPreview,
  isWantedNoFlyActive,
  normalizeWantedState,
  plantRicoEvidenceOnRival,
  runCounterSurveillanceSweep,
} from '../wanted';
import {
  breakDiplomaticTreaty,
  executePeaceTreaty,
  executePlannedStrike,
  executeSecretPlot,
  getActiveTreatyBetween,
  getPeaceTreatyPreview,
  initiateSecretPlot,
  payBloodPricePenance,
  signDiplomaticTreaty,
  triggerDefensivePactAutoJoin,
  weaponizeLawMoleAgainstDon,
} from '../warfare';

const noop = () => {};

describe('DISORDER v6.0.0 — Tri-Pillar Restructuring (Bank 2.0, Law 3.0 & Mafia 4.0)', () => {
  it('1. Bank & Finance 2.0: Credit Rating, Swiss Lombard, Pawn Bridge, Syndicate Credit, Deal Board & 4-Panel UI', () => {
    const base = createInitialState('90d', 60001, 'medium', 'tycoon');
    const rich: GameState = {
      ...base,
      day: 12,
      frontLevel: 3,
      dirtyCash: 300_000,
      cleanCash: 150_000,
      debt: 12_000,
      inventory: {
        cocaine: { qty: 20, avgCost: 1200, purity: 1.0 },
      },
      bank: {
        ...base.bank,
        checking: 120_000,
        offshore: 200_000,
        offshoreUnlocked: true,
      },
      rivals: base.rivals.map((r, i) => (i === 0 ? { ...r, relation: 55, netWorth: 500_000 } : r)),
      syndicateWorld: base.syndicateWorld
        ? {
            ...base.syndicateWorld,
            dons: Object.fromEntries(
              Object.entries(base.syndicateWorld.dons).map(([id, d], i) => [
                id,
                i === 0 ? { ...d, relation: 55, cash: 400_000, netWorth: 500_000 } : d,
              ])
            ),
          }
        : undefined,
    };

    // Credit Score profile (300..850)
    const profile = getCreditScoreProfile(rich.bank.creditScore ?? 650);
    expect(profile.score).toBeGreaterThanOrEqual(300);
    expect(profile.score).toBeLessThanOrEqual(850);

    // Swiss Lombard Offshore Credit (0% Suspicion, locks offshorePledged)
    const afterLombard = takeSwissLombardLoan(rich, 50_000, 30);
    expect(afterLombard.bank.checking).toBe(rich.bank.checking + 50_000);
    expect(afterLombard.bank.offshorePledged).toBeGreaterThan(0);
    expect(afterLombard.suspicion).toBe(rich.suspicion);

    // Formal Bank Credit + Refinance + Street Debt Consolidation
    const afterCredit = takeBankCreditLoan(rich, 25_000, 15);
    const creditLoans = afterCredit.bank.creditLoans || [];
    expect(creditLoans.length).toBe(1);
    const loanId = creditLoans[0].id;
    const afterRefi = refinanceBankCreditLoan(afterCredit, loanId);
    const refiLoans = afterRefi.bank.creditLoans || [];
    expect(refiLoans[0].dueDay).toBeGreaterThan(creditLoans[0].dueDay);
    expect(refiLoans[0].refinancedCount).toBe(1);

    const afterConsol = consolidateStreetDebtWithBankCredit(rich);
    expect(afterConsol.debt).toBe(0);
    expect((afterConsol.bank.creditLoans || []).length).toBe(1);

    // Cargo Pawn Bridge Loan & Repayment
    const afterPawn = takePawnBridgeLoan(rich, 'cocaine', 10, 10);
    expect(afterPawn.bank.pawnLoan).toBeTruthy();
    expect(afterPawn.dirtyCash).toBeGreaterThan(rich.dirtyCash);
    const afterPawnRepay = repayPawnBridgeLoan(afterPawn);
    expect(afterPawnRepay.bank.pawnLoan).toBeNull();

    // Allied Don Syndicate Credit (Dirty Cash loan + Repayment)
    const friendlyDonId = rich.rivals[0].id;
    const afterSynLoan = borrowFromSyndicateDon(rich, friendlyDonId, 20_000, 14, 'player');
    expect(afterSynLoan.bank.syndicateLoans?.length).toBe(1);
    expect(afterSynLoan.dirtyCash).toBe(rich.dirtyCash + 20_000);
    const synId = afterSynLoan.bank.syndicateLoans![0].id;
    const afterSynRepay = repaySyndicateLoan(afterSynLoan, synId, 25_000);
    expect(afterSynRepay.bank.syndicateLoans?.length ?? 0).toBe(0);

    // Lending 2.0 Deal Board + Weekly Vig + Reroute + Recall + Factor + 5-way Default
    const deals = getActiveLendingDeals(rich);
    expect(deals.length).toBeGreaterThan(0);
    const issued = issuePlayerLoan(rich, 'merchant', 20_000, 14, 8, {
      repaymentDest: 'dirty',
      fundingSource: 'local',
      structure: 'weekly_vig',
      collateralType: 'kompromat',
    });
    const cId = (issued.bank.lendingContracts || [])[0].id;
    const rerouted = reroutePlayerLoanPayout(issued, cId, 'clean', getTotalBankCreditOwed(issued));
    expect((rerouted.bank.lendingContracts || [])[0].repaymentDest).toBe('clean');
    const recalled = recallPlayerLoanEarly(rerouted, cId);
    const recalledContract = (recalled.bank.lendingContracts || []).find((c) => c.id === cId);
    expect(!recalledContract || recalledContract.status === 'defaulted').toBe(true);

    const issued2 = issuePlayerLoan(rich, 'merchant', 20_000, 14, 10, {
      repaymentDest: 'dirty',
      fundingSource: 'local',
    });
    const c2 = (issued2.bank.lendingContracts || [])[0];
    const factored = factorPlayerLoan(issued2, c2.id);
    expect((factored.bank.lendingContracts || []).length).toBe(0);

    const defaulted: GameState = {
      ...issued2,
      bank: {
        ...issued2.bank,
        lendingContracts: [{ ...c2, status: 'defaulted' }],
      },
    };
    const writtenOff = resolveDefaultedLoan(defaulted, c2.id, 'write_off', 'player');
    expect((writtenOff.bank.lendingContracts || []).length).toBe(0);

    // BankFrontTab 4-panel SSR render
    const html = renderToStaticMarkup(
      <BankFrontTab
        state={afterLombard}
        lang="en"
        onLaunder={noop}
        onUpgradeFront={noop}
        onDowngradeFront={noop}
        onUpgradeCargo={noop}
        onDowngradeCargo={noop}
        onDepositChecking={noop}
        onWithdrawChecking={noop}
        onSetFrontMode={noop}
        onTakeBankCredit={noop}
        onRepayBankCredit={noop}
        onIssuePlayerLoan={noop}
        onResolveDefaultedLoan={noop}
        onUnlockOffshore={noop}
        onDepositOffshore={noop}
        onWithdrawOffshore={noop}
        onEmergencyLoan={noop}
        onStreetHustle={noop}
      />
    );
    expect(html).toContain('data-bank-subtabs');
  });

  it('2. Law & Counter-Intel 3.0: Direct Threat restriction, 4 Agency Cases, Wiretaps, 5★ Biometric Red Notice, Mole Inside Raid & Courtroom Kompromat', () => {
    const base = createInitialState('90d', 60002, 'medium', 'domination');
    const armed: GameState = {
      ...base,
      day: 15,
      dirtyCash: 350_000,
      cleanCash: 100_000,
      inventory: { cocaine: { qty: 10, avgCost: 1200, purity: 1.0 } },
      gang: {
        ...base.gang,
        enforcers: 6,
        hasFakePassport: true,
        combatUnits: { soldiers: 4, sicarios: 2, militia: 0, specops: 0 },
      },
      wanted: normalizeWantedState({
        ...base.wanted,
        points: 2100, // 5★ Biometric Red Notice
        identified: true,
        agencyCases: { local_pd: 55, customs_dea: 60, fbi: 72, interpol: 80 },
        activeWiretaps: { fbi: { plantedDay: 12, detected: true } },
        leverageFiles: [
          {
            id: 'fbi-t3-court',
            agency: 'fbi',
            tier: 3,
            acquiredDay: 14,
            expiresDay: 54,
            labelAr: 'ملف قاضٍ فيدرالي',
            labelEn: 'Federal Prosecutor Tape',
          },
        ],
        compromisedOfficials: [
          {
            agency: 'fbi',
            untilDay: 30,
            strength: 0.45,
            exposure: 15,
            savesCount: 0,
            codenameAr: 'العميل الشبح',
            codenameEn: 'Agent Ghost',
          },
          {
            agency: 'local_pd',
            untilDay: 30,
            strength: 0.3,
            exposure: 10,
            savesCount: 0,
          },
          {
            agency: 'customs_dea',
            untilDay: 30,
            strength: 0.3,
            exposure: 10,
            savesCount: 0,
          },
        ],
      }),
    };

    // User Decision #2: Direct Threat strictly blocked on FBI & Interpol, allowed on Local PD & Customs/DEA
    expect(getDirectThreatPreview(armed, 'fbi').eligible).toBe(false);
    expect(getDirectThreatPreview(armed, 'interpol').eligible).toBe(false);
    expect(executeDirectThreat(armed, 'fbi')).toBe(armed);
    expect(getDirectThreatPreview(armed, 'local_pd').eligible).toBe(true);
    expect(getDirectThreatPreview(armed, 'customs_dea').eligible).toBe(true);

    // 5★ Biometric Red Notice blocks flights EVEN with Fake Passport until Clean Identity acquired
    expect(isWantedNoFlyActive(armed)).toBe(true);
    const withCleanId = acquireCleanIdentity(armed);
    expect(withCleanId.wanted!.cleanIdentityCharges).toBeGreaterThan(0);
    expect(isWantedNoFlyActive(withCleanId)).toBe(false);

    // Precinct Payroll & Port Greenlane reduce customs/bribe & agency cases
    const beforeCustoms = calculateCustomsRisk(armed, 'medellin', false);
    const beforeBribe = getCustomsBribeCost(armed, 'medellin');
    const withGreenlane = activatePortGreenlane(armed);
    expect(calculateCustomsRisk(withGreenlane, 'medellin', false)).toBeLessThan(beforeCustoms);
    expect(getCustomsBribeCost(withGreenlane, 'medellin')).toBeLessThan(beforeBribe);

    const withPayroll = activatePrecinctPayroll(armed);
    expect(withPayroll.wanted!.precinctPayrollUntilDay).toBeGreaterThan(armed.day);

    // Counter-Surveillance Sweep destroys active Wiretaps
    expect(getDetectedWiretaps(armed)).toContain('fbi');
    const swept = runCounterSurveillanceSweep(armed);
    expect(getDetectedWiretaps(swept).length).toBe(0);

    // Plant RICO Evidence frames rival Don & reduces player FBI case
    const rivalId = armed.rivals[0].id;
    const framed = plantRicoEvidenceOnRival(armed, rivalId, 'player');
    expect(framed.wanted!.agencyCases!.fbi).toBeLessThan(armed.wanted!.agencyCases!.fbi);

    // Active FBI Mole gives inside raid bonus
    const raid = createRaidEncounter(armed, 'fbi', 'FBI', 'FBI', 'player');
    expect(raid.hasMoleInside).toBe(true);
    expect(raid.moleAgency).toBe('fbi');

    // Courtroom Blackmail burns Kompromat file to drop prosecution caseStrength
    const inTrial: GameState = {
      ...armed,
      activeTrial: {
        agency: 'fbi',
        caseStrength: 80,
        bailCost: 10_000,
        pleaFine: 40_000,
        defenseLegalFee: 25_000,
        acquittalChance: 35,
        defenseWinChance: 30,
        seizedCargoValue: 0,
        seizedDirtyCash: 0,
        reasonAr: 'قضية',
        reasonEn: 'Federal Indictment',
      },
    };
    const afterBlackmail = applyKompromatInTrial(inTrial, 'fbi-t3-court');
    expect(afterBlackmail.activeTrial!.caseStrength).toBeLessThan(80);
    expect(afterBlackmail.activeTrial!.kompromatUsed).toBe(true);

    // LawEnforcementTab & TrialModal SSR render
    const lawHtml = renderToStaticMarkup(
      <LawEnforcementTab
        state={armed}
        lang="en"
        onBuyLawPerk={noop}
        onGatherIntel={noop}
        onBlackmail={noop}
        onDirectThreat={noop}
        onCounterSweep={noop}
        onAcquireCleanIdentity={noop}
      />
    );
    expect(lawHtml).toContain('data-law-agency-cases="true"');
    expect(lawHtml).toContain('data-law-wiretap-alert="true"');

    const trialHtml = renderToStaticMarkup(
      <TrialModal state={inTrial} lang="en" onChoice={noop} onUseKompromat={noop} />
    );
    expect(trialHtml).toContain('data-trial-kompromat="true"');
  });

  it('3. Mafia 4.0: 4-Tier Treaties in Tycoon & Domination, Defensive Auto-Join, Red Wedding on Blood Ally, Oathbreaker Penance, Weaponize Law Mole & Capture Intact', () => {
    // 4-Tier Treaty Ladder works in TYCOON mode too!
    const tyc = createInitialState('90d', 60003, 'medium', 'tycoon');
    const donA = tyc.rivals[0].id;
    const donB = tyc.rivals[1].id;
    const friendlyTyc: GameState = {
      ...tyc,
      day: 12,
      dirtyCash: 400_000,
      rivals: tyc.rivals.map((r) => (r.id === donA ? { ...r, relation: 60 } : r)),
      syndicateWorld: tyc.syndicateWorld
        ? {
            ...tyc.syndicateWorld,
            dons: {
              ...tyc.syndicateWorld.dons,
              [donA]: { ...tyc.syndicateWorld.dons[donA], relation: 60 },
            },
          }
        : undefined,
    };
    const withTrade = signDiplomaticTreaty(friendlyTyc, donA, 'trade', 'player');
    expect(getActiveTreatyBetween(withTrade.warfare, 'player', donA, withTrade.day)?.tier).toBe('trade');
    const withBlood = signDiplomaticTreaty(withTrade, donA, 'blood', 'player');
    expect(getActiveTreatyBetween(withBlood.warfare, 'player', donA, withBlood.day)?.tier).toBe('blood');

    // The Red Wedding can target EVEN a Blood Ally!
    const plotInit = initiateSecretPlot(withBlood, { kind: 'red_wedding', targetDonId: donA }, 'player');
    expect(plotInit.warfare!.activePlots?.length).toBe(1);
    const plotId = plotInit.warfare!.activePlots![0].id;
    const readyPlotState: GameState = { ...plotInit, day: plotInit.day + 3 };
    const afterRw = executeSecretPlot(readyPlotState, plotId, 'player');
    expect(afterRw.warfare!.bloodVendettas?.length).toBeGreaterThan(0);
    expect(afterRw.warfare!.oathbreakerUntilDay).toBeGreaterThan(afterRw.day);
    expect(getActiveTreatyBetween(afterRw.warfare, 'player', donA, afterRw.day)).toBeNull();

    // Oathbreaker raises Lobby cost by +35%, cleared by Blood-Price Penance
    const costOath = getEffectiveLobbyCost(50_000, afterRw, 'player');
    const afterPenance = payBloodPricePenance(afterRw, 'player');
    expect(afterPenance.warfare!.oathbreakerUntilDay).toBe(0);
    const costClean = getEffectiveLobbyCost(50_000, afterPenance, 'player');
    expect(costOath).toBeGreaterThan(costClean);

    // Defensive Pact Auto-Join pulls AI ally into war
    const dom = createInitialState('90d', 60004, 'medium', 'domination');
    const withDefPact: GameState = {
      ...dom,
      day: 20,
      dirtyCash: 400_000,
      warfare: {
        ...dom.warfare!,
        treaties: [
          {
            id: 'tr-def-1',
            tier: 'defensive',
            actorA: donA,
            actorB: donB,
            startedDay: 10,
            expiresDay: 40,
          },
        ],
      },
    };
    const afterAutoJoin = triggerDefensivePactAutoJoin(withDefPact, donA, 'player');
    expect(afterAutoJoin.warfare!.activeWars.some((w) => w.actorA === donB && w.actorB === 'player')).toBe(true);

    // Weaponize FBI Law Mole against rival Don with ZERO Mafia Infamy!
    const withLawMole: GameState = {
      ...dom,
      day: 20,
      dirtyCash: 200_000,
      wanted: normalizeWantedState({
        ...dom.wanted,
        compromisedOfficials: [
          { agency: 'fbi', untilDay: 40, strength: 0.45, exposure: 10, savesCount: 0 },
        ],
      }),
    };
    const repBefore = withLawMole.underworldRep?.score ?? 0;
    const afterWeaponize = weaponizeLawMoleAgainstDon(withLawMole, donA, 'fbi', 'player');
    expect(afterWeaponize.underworldRep?.score ?? 0).toBe(repBefore);
    expect(afterWeaponize.syndicateWorld!.dons[donA].heat ?? 0).toBeGreaterThan(
      withLawMole.syndicateWorld!.dons[donA].heat ?? 0
    );

    // Sit-Down Forced Tributary Vassalage at +65 War Score + Pax Mafiosa war-freeze
    const winningWar: GameState = {
      ...dom,
      day: 25,
      dirtyCash: 500_000,
      council: { ...dom.council, godfatherId: 'player', legitimacy: 75 },
      warfare: {
        ...dom.warfare!,
        activeWars: [
          {
            id: 'w-vassal',
            actorA: 'player',
            actorB: donA,
            startedDay: 10,
            expiresDay: 35,
            aggressorId: 'player',
            casualtiesA: 0,
            casualtiesB: 8,
            warScoreA: 78,
            exhaustionA: 10,
            exhaustionB: 65,
          },
        ],
      },
    };
    const prevVassal = getPeaceTreatyPreview(
      winningWar,
      {
        targetRivalId: donA,
        cashTransfer: 0,
        dailyIndemnity: 0,
        demandTurfShare: false,
        demandCouncilVote: false,
        demandForcedVassalage: true,
        nonAggressionDays: 15,
      },
      'player'
    );
    expect(prevVassal.eligible).toBe(true);
    const afterVassalTreaty = executePeaceTreaty(
      winningWar,
      {
        targetRivalId: donA,
        cashTransfer: 0,
        dailyIndemnity: 0,
        demandTurfShare: false,
        demandCouncilVote: false,
        demandForcedVassalage: true,
        nonAggressionDays: 15,
      },
      'player'
    );
    expect(afterVassalTreaty.syndicateWorld!.dons[donA].sponsorId).toBe('player');

    const afterPax = issueExpandedCouncilDecree(winningWar, 'pax_mafiosa', {}, 'player');
    expect(afterPax.warfare!.activeWars[0].frozenUntilDay).toBeGreaterThan(winningWar.day);

    // Break Treaty dissolves cleanly
    const broken = breakDiplomaticTreaty(withTrade, donA, 'player');
    expect(getActiveTreatyBetween(broken.warfare, 'player', donA, broken.day)).toBeNull();

    // Capture Intact facility transfer on Strike Planner victory
    const targetDon = dom.syndicateWorld!.dons[donA];
    const targetSite = targetDon.assets[0];
    if (targetSite) {
      const normGang = normalizeGangState(dom.gang);
      const strongAttacker: GameState = {
        ...dom,
        day: 25,
        cityId: targetSite.cityId,
        dirtyCash: 500_000,
        gang: {
          ...normGang,
          enforcers: 20,
          combatUnits: { soldiers: 4, sicarios: 4, militia: 6, specops: 6 },
          arsenal: {
            ...normGang.arsenal,
            rifle_ak: { qty: 20, ammo: 200, condition: 100 },
          },
        },
        warfare: {
          ...dom.warfare!,
          capoSabotageUntil: { [donA]: 30 },
        },
      };
      let captured = false;
      for (let s = 1; s <= 10; s++) {
        const res = executePlannedStrike(
          { ...strongAttacker, prngState: s * 9973 },
          {
            targetRivalId: donA,
            strikeType: 'capture_intact',
            facilityId: targetSite.id,
            scale: 'all_in',
            approach: 'shock_awe',
            roe: 'no_witnesses',
          },
          'player'
        );
        if (res.assets.length > strongAttacker.assets.length) {
          expect(res.assets[res.assets.length - 1].sealedDaysLeft).toBe(4);
          captured = true;
          break;
        }
      }
      expect(captured).toBe(true);
    }

    // CouncilTab 5-tab UI + WarDecisionModal SSR renders
    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={plotInit}
        lang="en"
        onLobby={noop}
        onDecree={noop}
        onSignTreaty={noop}
        onInitiatePlot={noop}
      />
    );
    expect(councilHtml).toContain('data-mafia-treaties-hub="true"');
    expect(councilHtml).toContain('data-mafia-shadow-panel="true"');

    const modalHtml = renderToStaticMarkup(
      <WarDecisionModal
        open
        mode="treaty"
        targetRivalId={donA}
        state={winningWar}
        lang="en"
        onClose={noop}
        onExecutePeaceTreaty={noop}
      />
    );
    expect(modalHtml).toContain('data-treaty-forced-vassalage="true"');
  });

  it('4. Persistence & Release v6.0.0: Round-trip .blsave hydration preserves all Tri-Pillar fields & LATEST_GAME_UPDATE === v6.0.0', () => {
    const base = createInitialState('90d', 60005, 'medium', 'domination');
    const enriched: GameState = {
      ...base,
      day: 14,
      bank: {
        ...base.bank,
        creditScore: 742,
        offshore: 100_000,
        offshorePledged: 35_000,
        offshoreUnlocked: true,
        creditHistory: { repaidOnTime: 3, defaults: 0 },
      },
      wanted: normalizeWantedState({
        ...base.wanted,
        agencyCases: { local_pd: 22, customs_dea: 33, fbi: 44, interpol: 11 },
        cleanIdentityCharges: 2,
      }),
      warfare: {
        ...base.warfare!,
        treaties: [
          {
            id: 'tr-save-1',
            tier: 'trade',
            actorA: 'player',
            actorB: base.rivals[0].id,
            startedDay: 10,
            expiresDay: 40,
          },
        ],
      },
    };
    const env = buildSaveEnvelope(enriched, 'slot-1', 'Tri-Pillar Save', false);
    const parsed = parseAndValidateSaveFile(JSON.stringify(env));
    expect(parsed.ok).toBe(true);
    expect(parsed.envelope?.state.bank.creditScore).toBe(742);
    expect(parsed.envelope?.state.bank.offshorePledged).toBe(35_000);
    expect(parsed.envelope?.state.wanted?.agencyCases?.fbi).toBe(44);
    expect(parsed.envelope?.state.wanted?.cleanIdentityCharges).toBe(2);
    expect(parsed.envelope?.state.warfare?.treaties?.length).toBe(1);
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});
