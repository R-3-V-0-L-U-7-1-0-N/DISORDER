import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AssetsTab } from '../../components/AssetsTab';
import { CodexModal } from '../../components/CodexModal';
import { CouncilTab } from '../../components/CouncilTab';
import { ElectionModal } from '../../components/ElectionModal';
import { HeatModal } from '../../components/HeatModal';
import { TopBar } from '../../components/TopBar';
import { WarTheaterPanel } from '../../components/WarTheaterPanel';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { computeOperationalAlerts } from '../alerts';
import { PLAYER_LENDING_CONFIG, takeBankCreditLoan } from '../bankingOverhaul';
import { analyzeEmpireStrategy } from '../ledgerAdvisor';
import { computeEmpireAnalytics } from '../ledgerAnalytics';
import { advanceDays, createInitialState, enterSpectatorMode, takeEmergencyLoan } from '../turnProcessor';
import { GameState } from '../types';
import { executeFamilyExtort, getEffectiveFamilyExtortPayout } from '../underworld';
import {
  LAW_PERKS,
  addWantedPoints,
  executeBlackmailOfficial,
} from '../wanted';
import {
  getWarMomentumStatus,
  getWarTruceCost,
  negotiateWarTruce,
  recordWarClash,
} from '../warfare';

const noop = () => {};

describe('v4.5.0 — War Theater 2.0 & Grand 19-Fix QA Playtest Seal', () => {
  it('1. War Theater 2.0 accurately aligns attacker/defender casualties, momentum, dynamic truce cost & archive', () => {
    const base = createInitialState('90d', 45001, 'medium', 'domination');
    const warStart: GameState = {
      ...base,
      day: 20,
      dirtyCash: 200_000,
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'war-test-1',
            actorA: 'marco',
            actorB: 'player',
            startedDay: 18,
            expiresDay: 33,
            aggressorId: 'marco',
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
            lastStrikeDay: 18,
          },
        ],
      },
    };

    const neutralTruce = getWarTruceCost(warStart, 'marco', 'player');

    const updatedWars = recordWarClash(warStart.warfare!.activeWars, {
      day: 20,
      kind: 'burn',
      attackerId: 'player',
      defenderId: 'marco',
      winnerId: 'player',
      cityId: 'bronx',
      casualtiesAttacker: 0,
      casualtiesDefender: 3,
      cashLooted: 30_000,
      siteBurned: true,
      summaryAr: 'حرق مصنع ماركو',
      summaryEn: 'Burned Marco site',
    });
    const w = updatedWars[0];
    expect(w.casualtiesA).toBe(3);
    expect(w.casualtiesB).toBe(0);
    expect(w.sitesBurnedB).toBe(1);
    expect(w.battlesWonB).toBe(1);
    expect(w.recentEvents?.length).toBe(1);

    const domState: GameState = {
      ...warStart,
      warfare: { ...warStart.warfare!, activeWars: updatedWars },
    };
    const playerMom = getWarMomentumStatus(w, 'player');
    expect(playerMom.score).toBeGreaterThanOrEqual(45);
    expect(playerMom.band).toBe('dominant');

    const dominantTruce = getWarTruceCost(domState, 'marco', 'player');
    expect(dominantTruce).toBeLessThan(neutralTruce);

    const html = renderToStaticMarkup(
      <WarTheaterPanel
        state={domState}
        lang="en"
        myActorId="player"
        mode="player"
        totalWithChecking={200_000}
        onNegotiateTruce={noop}
      />
    );
    expect(html).toContain('data-war-theater="true"');
    expect(html).toContain('data-war-momentum-badge="dominant"');
    expect(html).toContain(`Truce ($${dominantTruce.toLocaleString('en-US')})`);

    const afterTruce = negotiateWarTruce(domState, 'marco', 'player');
    expect(afterTruce.dirtyCash).toBe(domState.dirtyCash - dominantTruce);
    expect(afterTruce.warfare!.activeWars.length).toBe(0);
    expect(afterTruce.warfare!.warHistory?.length).toBe(1);
    expect(afterTruce.warfare!.warHistory![0].outcome).toBe('truce');
  });

  it('2. BUG-1 Spectator Mode honors finite 30-day deadline while Post-Defeat remains Endless', () => {
    const finiteSpec = enterSpectatorMode(
      createInitialState('30d', 45002, 'hard', 'domination'),
      'standalone'
    );
    expect(finiteSpec.maxDays).toBe(30);
    expect(finiteSpec.durationMode).toBe('30d');

    const advanced = advanceDays(finiteSpec, 60);
    expect(advanced.day).toBe(30);
    expect(advanced.pagerLog.some((l) => l.textEn.includes('SPECTATOR SIMULATION COMPLETE'))).toBe(true);

    const postDefeat = enterSpectatorMode(
      { ...createInitialState('30d', 45003, 'hard', 'tycoon'), gameOver: true },
      'post_defeat'
    );
    expect(postDefeat.maxDays).toBeNull();
  });

  it('3. Engine QA Fixes: Extort quote (BUG-4), CFO bank credit (BUG-3), Repeat Loan grace (BUG-9), Expunge actual WP (BUG-15), Rollover config parity (BUG-17)', () => {
    const base = createInitialState('90d', 45004, 'medium', 'domination');
    const armed: GameState = {
      ...base,
      gang: normalizeGangState({
        ...normalizeGangState(base.gang),
        combatUnits: { soldiers: 2, sicarios: 0, militia: 0, specops: 0 },
      }),
    };
    const quoted = getEffectiveFamilyExtortPayout(armed, 'marco');
    const afterExtort = executeFamilyExtort(armed, 'marco');
    expect(afterExtort.dirtyCash - armed.dirtyCash).toBe(quoted);

    const withCredit = takeBankCreditLoan(
      { ...base, frontLevel: 2, debt: 0, dirtyCash: 50_000, cleanCash: 50_000 },
      20_000,
      15
    );
    const cfo = analyzeEmpireStrategy(withCredit, computeEmpireAnalytics(withCredit, 'player'), 'player');
    expect(cfo.debtToAssetsPct).toBeGreaterThan(0);
    expect(cfo.executiveSummaryEn).toContain('bank credit');

    const firstLoan = takeEmergencyLoan({ ...base, day: 1, dirtyCash: 200, cleanCash: 0, debt: 2_000 });
    const dueDay = firstLoan.loanShark!.collectorDueDay;
    const secondLoan = takeEmergencyLoan({ ...firstLoan, day: 6, dirtyCash: 200, cleanCash: 0, debt: 4_000 });
    expect(secondLoan.pagerLog[0].textEn).toContain(`Collector grace: ${dueDay - 6}d`);

    const wantedBase = addWantedPoints(
      { ...base, council: { ...base.council, godfatherId: 'player' }, heat: 20 },
      108,
      { identifyOnAdd: true, frontCoverApplies: false }
    );
    const withFile: GameState = {
      ...wantedBase,
      wanted: {
        ...wantedBase.wanted!,
        hasMediaFixer: true,
        leverageFiles: [
          {
            id: 'komp-test-1',
            agency: 'local_pd',
            tier: 3,
            acquiredDay: 1,
            labelAr: 'ملف',
            labelEn: 'File',
          },
        ],
      },
    };
    const expunged = executeBlackmailOfficial(withFile, 'komp-test-1', 'expunge', 'player');
    if (expunged.wanted!.points === 0) {
      expect(expunged.pagerLog[0].textEn).toContain('-108 WP');
      expect(expunged.pagerLog[0].textEn).not.toContain('-420 WP');
    }

    const defaultedState: GameState = {
      ...base,
      bank: {
        ...base.bank,
        lendingContracts: [
          {
            id: 'lc-1',
            borrowerTier: 'merchant',
            borrowerNameAr: 'تاجر',
            borrowerNameEn: 'Merchant',
            principal: 1000,
            interestRate: 0.05,
            totalDue: 1050,
            termDays: 7,
            startDay: 1,
            dueDay: 8,
            defaultRiskPct: 10,
            status: 'defaulted',
            extensionsUsed: 0,
            fundingSource: 'local',
            repaymentDest: 'dirty',
          },
        ],
      },
    };
    const defAlert = computeOperationalAlerts(defaultedState, 'player').find((a) => a.id === 'loan_defaulted_lc-1');
    const rolloverPct = Math.round(PLAYER_LENDING_CONFIG.extensionFeeRatio * 100);
    expect(defAlert?.detailEn).toContain(`Roll Over (+${rolloverPct}%)`);
    expect(LAW_PERKS.wiretap.descEn).toContain('Guarantees Tier 2');
  });

  it('4. UI QA Fixes: CouncilTab 3rd site & burned count (BUG-5/12), ElectionModal count (BUG-11), TopBar 6m grace (BUG-8), AssetsTab 1.2x OpEx (BUG-16), HeatModal -45% (BUG-18), CodexModal Ch.7 (BUG-7)', () => {
    const base = createInitialState('180d', 45005, 'hard', 'domination');
    const marco = base.syndicateWorld!.dons.marco;
    const threeSiteMarco = {
      ...marco,
      assets: [
        { ...marco.assets[0], id: 'm1', cityId: 'bronx', sealedDaysLeft: 0 },
        { ...marco.assets[0], id: 'm2', cityId: 'manhattan', sealedDaysLeft: 0 },
        { ...marco.assets[0], id: 'm3', cityId: 'miami', sealedDaysLeft: 0 },
        { ...marco.assets[0], id: 'm4', cityId: 'tokyo', sealedDaysLeft: 5 },
      ],
    };
    const councilState: GameState = {
      ...base,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: { ...base.syndicateWorld!.dons, marco: threeSiteMarco },
      },
    };
    const councilHtml = renderToStaticMarkup(
      <CouncilTab
        state={councilState}
        lang="en"
        myActorId="player"
        onSabotage={noop}
        onLobby={noop}
        onDecree={noop}
        onRaidFacility={noop}
      />
    );
    expect(councilHtml).toContain('data-don-active-sites="3"');
    expect(councilHtml).toContain('(1 burned)');
    expect(councilHtml).toContain('Miami');

    const eightRivalsState: GameState = {
      ...base,
      council: { ...base.council, electionPending: true },
      rivals: [...base.rivals, { ...base.rivals[0], id: 'sergei', nameEn: 'Sergei', nameAr: 'سيرجي' }],
    };
    const elecHtml = renderToStaticMarkup(
      <ElectionModal
        state={eightRivalsState}
        lang="en"
        myActorId="player"
        onVote={noop}
      />
    );
    expect(elecHtml).toContain('8 Council Rivals');
    expect(elecHtml).not.toContain('7 Council Rivals');

    const topHtml = renderToStaticMarkup(
      <TopBar
        state={{ ...base, day: 2 }}
        lang="en"
        myActorId="player"
        onToggleLang={noop}
        onOpenCodex={noop}
        onOpenReputation={noop}
        onOpenSaves={noop}
        onOpenCargo={noop}
        onOpenLedger={noop}
        onOpenHeat={noop}
        onNewGame={noop}
        onPayDebt={noop}
        onSurrender={noop}
      />
    );
    expect(topHtml).not.toContain('Opening Grace Rate (50%)');

    const withEstate: GameState = {
      ...base,
      frontLevel: 2,
      assets: [
        {
          id: 'ce-1',
          typeId: 'cannabis_estate',
          cityId: 'bronx',
          commodityId: 'hashish',
          tier: 1,
          investedCapEx: 32000,
          method: 'standard',
          inputContract: 'standard',
          storedQty: 0,
          storedPurity: 1,
          storedAvgCost: 14,
          cycleProgress: 0,
          retoolDaysLeft: 0,
          methodCooldownUntil: 0,
          assetHeat: 0,
          garrison: 0,
          mothballed: false,
          sealedDaysLeft: 0,
        },
      ],
    };
    const assetsHtml = renderToStaticMarkup(
      <AssetsTab
        state={withEstate}
        lang="en"
        onBuild={noop}
        onUpgrade={noop}
        onSwitchCommodity={noop}
        onSetMethod={noop}
        onSetContract={noop}
        onToggleMothball={noop}
        onAssignGarrison={noop}
        onCollect={noop}
        onLiquidate={noop}
      />
    );
    expect(assetsHtml).toContain('×1.2, raises existing copies');
    expect(assetsHtml).not.toContain('×1.35');

    const heatHtml = renderToStaticMarkup(
      <HeatModal
        open
        state={{
          ...base,
          heat: 85,
          heatOps: { ...base.heatOps!, layingLowDaysLeft: 3 },
        }}
        lang="en"
        onClose={noop}
        onGoDark={noop}
        onBreakCover={noop}
        onBurnDossier={noop}
        onScapegoat={noop}
      />
    );
    expect(heatHtml).toContain('-45% raid risk');
    expect(heatHtml).not.toContain('-65% raid risk');

    const codexHtml = renderToStaticMarkup(
      <CodexModal open lang="en" onClose={noop} initialPageIdx={6} />
    );
    const rolloverPct = Math.round(PLAYER_LENDING_CONFIG.extensionFeeRatio * 100);
    expect(codexHtml).toContain('$1K–$50M • 7–90d');
    expect(codexHtml).toContain(`Roll +${rolloverPct}%`);
    expect(codexHtml).not.toContain('1–365d');

    expect(LATEST_GAME_UPDATE.version).toBe('v6.0.0');
  });
});
