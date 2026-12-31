import { describe, expect, it } from 'vitest';
import { LATEST_GAME_UPDATE } from '../../data/updates';
import { normalizeGangState } from '../../data/upgrades';
import { advanceMultiDaysWithHistory } from '../../utils/dayRewind';
import { createDefaultProfile, evaluateLiveProfileProgress } from '../../utils/profileManager';
import { buildSaveEnvelope, parseAndValidateSaveFile } from '../../utils/saveManager';
import { setAssetContract, setAssetMethod } from '../assets';
import {
  repayBankCreditLoan,
  repayBankLien,
  setFrontOperatingMode,
  takeBankCreditLoan,
} from '../bankingOverhaul';
import {
  cancelGlobalBulkListing,
  postGlobalBulkListing,
  settleGlobalBulkSaleForSeller,
} from '../bulkMarket';
import { applyRelocationAndTime } from '../combatCore';
import { issueExpandedCouncilDecree } from '../council';
import { processDailyMonopolyTick, setCityCartelPolicy } from '../monopoly';
import { processDebtCollectorTick } from '../loanShark';
import { createMafiaAmbushEncounter, resolveMafiaAmbushChoice } from '../mafiaAmbush';
import { getCargoUsed } from '../market';
import { reconcileReputationRank } from '../reputation';
import { applySandboxAction } from '../sandbox';
import {
  advanceDays,
  buyCommodity,
  createInitialState,
  launderMoney,
  sellCommodity,
} from '../turnProcessor';
import { GameState, GlobalBulkListing } from '../types';
import { evaluateVictoryGoalStatus } from '../victory';
import {
  eliminateSyndicateDon,
  negotiateWarTruce,
  processDailyWarfareTick,
  respondToCallToArms,
  respondToPeaceOffer,
} from '../warfare';

describe('v5.4.1 Deep Audit Seal — Engine, Economy, Warfare & Persistence Regressions', () => {
  it('1. CRIT-01: AI-vs-AI warfare with 2 surviving Dons and 0 active facilities never crashes', () => {
    const base = createInitialState('90d', 54101, 'medium', 'domination');
    const [r1, r2] = base.rivals;
    const dons = base.syndicateWorld!.dons;
    const twoDonsState: GameState = {
      ...base,
      day: 25,
      spectatorMode: true,
      rivals: [r1, r2],
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          [r1.id]: { ...dons[r1.id], assets: [], firepower: 300, cash: 100_000 },
          [r2.id]: { ...dons[r2.id], assets: [], firepower: 220, cash: 90_000 },
        },
      },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'ai-war-0-sites',
            actorA: r1.id,
            actorB: r2.id,
            aggressorId: r1.id,
            startedDay: 20,
            expiresDay: 35,
            casualtiesA: 0,
            casualtiesB: 0,
            sitesBurnedA: 0,
            sitesBurnedB: 0,
            cashLootedA: 0,
            cashLootedB: 0,
          },
        ],
      },
    };

    expect(() => processDailyWarfareTick(twoDonsState, 'player', false)).not.toThrow();
    const next = processDailyWarfareTick(twoDonsState, 'player', false);
    expect(next.syndicateWorld).toBeDefined();
  });

  it('2. CRIT-03: Prototype-chain property keys (toString/constructor/__proto__) are safely rejected', () => {
    const base = createInitialState('90d', 54102, 'medium');
    expect(buyCommodity(base, 'toString', 5)).toBe(base);
    expect(buyCommodity(base, 'constructor', 5)).toBe(base);
    expect(sellCommodity(base, '__proto__', 5)).toBe(base);

    const poisonedInv = {
      toString: { qty: 10, avgCost: 100, purity: 1 },
      weed: { qty: 5, avgCost: 50, purity: 1 },
    } as unknown as GameState['inventory'];
    expect(Number.isFinite(getCargoUsed(poisonedInv))).toBe(true);

    const withAsset: GameState = {
      ...base,
      dirtyCash: 100_000,
      assets: [
        {
          id: 'lab-1',
          typeId: 'synthetic_lab',
          cityId: 'bronx',
          commodityId: 'meth',
          tier: 1,
          investedCapEx: 100_000,
          method: 'standard',
          inputContract: 'standard',
          storedQty: 0,
          storedPurity: 1,
          storedAvgCost: 50,
          cycleProgress: 0,
          retoolDaysLeft: 0,
          methodCooldownUntil: 0,
          assetHeat: 5,
          garrison: 0,
          mothballed: false,
          sealedDaysLeft: 0,
        },
      ],
    };
    expect(setAssetMethod(withAsset, 'lab-1', 'toString' as never)).toBe(withAsset);
    expect(setAssetContract(withAsset, 'lab-1', 'constructor' as never)).toBe(withAsset);
  });

  it('3. CRIT-04: Arrival in low-price city does NOT teleport departure prices to destination Stash Auto-Peak-Dump', () => {
    const base = createInitialState('90d', 54103, 'medium');
    const manhattanState: GameState = {
      ...base,
      day: 10,
      cityId: 'manhattan',
      dirtyCash: 200_000,
      prices: {
        ...base.prices,
        cocaine: {
          price: 9_500,
          prevPrice: 9_000,
          trend: 'up',
          saturation: 0,
          stock: 100,
          maxStock: 100,
          demand: 100,
          maxDemand: 100,
          status: 'normal',
        },
      },
      stashHouses: {
        medellin: {
          cityId: 'medellin',
          level: 2,
          capacity: 200,
          dailyUpkeep: 500,
          items: {
            cocaine: {
              qty: 20,
              avgCost: 700,
              purity: 1,
              dripEnabled: false,
              autoPeakDumpPrice: 5_000, // Should NEVER trigger at Medellin (~$1K) using Manhattan's $9.5K price!
            },
          },
        },
      },
    };

    const arrived = advanceDays(manhattanState, 1, 'medellin', false, 'player');
    expect(arrived.cityId).toBe('medellin');
    expect(arrived.stashHouses?.medellin?.items?.cocaine?.qty).toBe(20);
    expect(arrived.prices.cocaine.price).toBeLessThan(4_000);
  });

  it('4. CRIT-05, CRIT-06 & CRIT-11: P2P Bulk never prints money, cancel salvage is origin-capped & board cap protects human escrow', () => {
    const base = createInitialState('90d', 54104, 'medium');
    const listing: GlobalBulkListing = {
      id: 'gbulk-p2p-1',
      side: 'sell',
      originCityId: 'medellin',
      commodityId: 'cocaine',
      sellerId: 'player',
      sellerNameAr: 'أنت',
      sellerNameEn: 'You',
      isHuman: true,
      qty: 10,
      unitPrice: 2_000,
      priceTier: 'premium',
      purity: 1.38,
      origAvgCost: 800,
      useEscort: false,
      escortFeePaid: 0,
      lockedRiskPct: 0,
      createdDay: 1,
      expiresDay: 6,
    };

    // CRIT-05: P2P sale payout MUST NOT exceed grossBase (qty * unitPrice = $20,000)
    const p2pSettle = settleGlobalBulkSaleForSeller(base, listing, 'player', { isP2p: true });
    expect(p2pSettle.finalPayout).toBe(20_000);

    // CRIT-06: Manual cancel salvage anchored to origin cost/specialty, never inflating above origAvgCost
    const awayFromOrigin: GameState = {
      ...base,
      cityId: 'tokyo',
      dirtyCash: 10_000,
      bulkMarket: {
        ...base.bulkMarket!,
        globalListings: [listing],
      },
    };
    const cancelled = cancelGlobalBulkListing(awayFromOrigin, listing.id, 'player', 'manual');
    const salvageGained = cancelled.dirtyCash - awayFromOrigin.dirtyCash;
    expect(salvageGained).toBeGreaterThan(0);
    expect(salvageGained).toBeLessThan(listing.qty * (listing.origAvgCost ?? 800));

    // CRIT-11: Board does not evict existing human listings when >24 listings exist
    const existingHumanListings: GlobalBulkListing[] = Array.from({ length: 26 }, (_, idx) => ({
      ...listing,
      id: `other-human-${idx}`,
      sellerId: `pl-other-${idx}`,
    }));
    const richPlayer: GameState = {
      ...base,
      day: 12,
      cityId: 'medellin',
      cargoLevel: 4,
      frontLevel: 3,
      dirtyCash: 500_000,
      reputation: { ...base.reputation!, rank: 6, rp: 3_000 },
      inventory: { cocaine: { qty: 120, avgCost: 800, purity: 1 } },
      bulkMarket: {
        ...base.bulkMarket!,
        globalListings: existingHumanListings,
      },
    };
    const posted = postGlobalBulkListing(richPlayer, 'cocaine', 40, 'market', false, 'pl-me');
    expect(posted.bulkMarket!.globalListings!.length).toBe(27);
    expect(posted.bulkMarket!.globalListings!.some((l) => l.id === 'other-human-25')).toBe(true);
  });

  it('5. CRIT-07 & HIGH-12: Blocks Squeeze same-day flip & Skim flip, and caps Loan Shark seizure to debt scale', () => {
    const base = createInitialState('90d', 54105, 'medium');
    const controlling: GameState = {
      ...base,
      day: 15,
      cityId: 'bronx',
      dirtyCash: 250_000,
      frontLevel: 3,
      marketControl: {
        bronx: {
          weed: { shares: { player: 85 }, controllerId: 'player' },
        },
      },
    };

    // Buy under Balanced, switch to Squeeze, sell -> Squeeze bonus blocked on streetBoughtToday!
    const bought = buyCommodity(controlling, 'weed', 20, 'player');
    const squeezed = setCityCartelPolicy(bought, 'bronx', 'squeeze');
    const soldSqueezed = sellCommodity(squeezed, 'weed', 20, 'player');
    const soldBalanced = sellCommodity(bought, 'weed', 20, 'player');
    expect(soldSqueezed.dirtyCash).toBeLessThanOrEqual(soldBalanced.dirtyCash);

    // Selling pre-existing inventory under Squeeze stamps squeezeUsedCitiesToday even if flipped back to balanced
    const prevDayStock: GameState = {
      ...controlling,
      inventory: { weed: { qty: 20, avgCost: 40, purity: 1 } },
      streetBoughtToday: {},
    };
    const squeezedPrior = setCityCartelPolicy(prevDayStock, 'bronx', 'squeeze');
    const soldPriorUnderSqueeze = sellCommodity(squeezedPrior, 'weed', 10, 'player');
    expect(soldPriorUnderSqueeze.squeezeUsedCitiesToday?.bronx).toBe(true);
    const flippedBack = setCityCartelPolicy(soldPriorUnderSqueeze, 'bronx', 'balanced');
    const monTick = processDailyMonopolyTick(flippedBack, 'player');
    expect(monTick.scrutinyHeatDelta).toBeGreaterThan(0);

    // Front Skim flip -> frontSkimUsedToday stays set and incurs Skim suspicion/decay penalty vs pure Legit
    const skimBase: GameState = { ...controlling, dirtyCash: 50_000, suspicion: 30 };
    const skimState = setFrontOperatingMode(skimBase, 'skim');
    const washed = launderMoney(skimState, 5_000);
    expect(washed.frontSkimUsedToday).toBe(true);
    const disguised = setFrontOperatingMode(washed, 'legit');
    const pureLegit = setFrontOperatingMode(skimBase, 'legit');
    const afterDisguised = advanceDays(disguised, 1, undefined, false, 'player');
    const afterPureLegit = advanceDays(pureLegit, 1, undefined, false, 'player');
    expect(afterDisguised.suspicion).toBeGreaterThan(afterPureLegit.suspicion);

    // HIGH-12: Loan Shark seizure never wipes $500K for a $10K debt
    const whaleWithTinyDebt: GameState = {
      ...base,
      day: 25,
      dirtyCash: 500_000,
      debt: 10_000,
      loanShark: {
        ...base.loanShark!,
        loansTaken: 1,
        totalLoansTaken: 1,
        collectorDueDay: 24,
      },
    };
    const collected = processDebtCollectorTick(whaleWithTinyDebt);
    expect(collected.triggered).toBe(true);
    const cashSeized = whaleWithTinyDebt.dirtyCash - collected.nextState.dirtyCash;
    expect(cashSeized).toBeLessThanOrEqual(20_000);
    expect(collected.nextState.debt).toBe(0);
  });

  it('6. CRIT-12 & HIGH-16: Domination final-day escape fails with surviving Dons; MP elimination transfers Godfather & cleans decrees', () => {
    const base = createInitialState('90d', 54106, 'medium', 'domination');
    const nearEnd: GameState = { ...base, day: 89, maxDays: 90 };
    const relocated = applyRelocationAndTime(nearEnd, nearEnd.prngState, 'bronx', 3, false, 'player');
    expect(relocated.gameOver).toBe(true);
    expect(relocated.victory).toBe(false);

    // MP human elimination ('pl-alpha') increments playerEliminatedCount, transfers Godfather, purges decrees/NAPs
    const victimId = base.rivals[0].id;
    const mpState: GameState = {
      ...base,
      day: 25,
      council: {
        ...base.council,
        godfatherId: victimId,
        activeDecrees: [
          {
            id: 'dec-v',
            kind: 'pax_mafiosa',
            issuedBy: victimId,
            issuedDay: 22,
            expiresDay: 32,
            titleAr: 'هدنة',
            titleEn: 'Pax',
          },
        ],
      },
      warfare: {
        ...base.warfare!,
        nonAggressionPacts: [{ actorA: 'pl-alpha', actorB: victimId, expiresDay: 40 }],
        indemnities: [
          {
            id: 'ind-v',
            payerId: victimId,
            receiverId: 'pl-alpha',
            dailyAmount: 5_000,
            expiresDay: 35,
          },
        ],
      },
    };
    const afterElim = eliminateSyndicateDon(mpState, victimId, 'سقط', 'Fell', 'pl-alpha');
    expect(afterElim.warfare!.playerEliminatedCount).toBe(1);
    expect(afterElim.council.godfatherId).toBe('pl-alpha');
    expect((afterElim.council.activeDecrees || []).some((d) => d.issuedBy === victimId)).toBe(false);
    expect(
      (afterElim.warfare!.nonAggressionPacts || []).some(
        (p) => p.actorA === victimId || p.actorB === victimId
      )
    ).toBe(false);
    expect(afterElim.warfare!.indemnities?.length ?? 0).toBe(0);
  });

  it('7. HIGH-01 & HIGH-11: Unsealed .blsave downgrades to sandbox; Rank 6 promotes to Rank 7 with 0 enforcers; requireDebtFree checks Bank Credit', () => {
    const base = createInitialState('90d', 54107, 'legendary');
    const sealed = buildSaveEnvelope(base, 'iron-1', 'Test', false);
    expect(sealed.meta.integrity).toBe('ironman');
    const stripped = { ...sealed, integritySeal: undefined };
    const parsedStripped = parseAndValidateSaveFile(JSON.stringify(stripped));
    expect(parsedStripped.ok).toBe(true);
    if (parsedStripped.ok && parsedStripped.envelope) {
      expect(parsedStripped.envelope.meta.integrity).toBe('sandbox');
    }
    const parsedRaw = parseAndValidateSaveFile(JSON.stringify(base));
    expect(parsedRaw.ok).toBe(true);
    if (parsedRaw.ok && parsedRaw.envelope) {
      expect(parsedRaw.envelope.meta.integrity).toBe('sandbox');
    }

    // Rank 6 -> Rank 7 promotion with 0 enforcers (Rank 7 requires 1 facility, 0 enforcers — never blocked by R6's minEnforcers!)
    const rank6Rich: GameState = {
      ...base,
      day: 40,
      dirtyCash: 3_000_000,
      frontLevel: 4,
      reputation: { ...base.reputation!, rank: 6, rp: 5_000 },
      gang: normalizeGangState({ ...base.gang, enforcers: 0, combatUnits: { soldiers: 0, sicarios: 0, militia: 0, specops: 0 } }),
      assets: [
        {
          id: 'lab-r7',
          typeId: 'cannabis_estate',
          cityId: 'bronx',
          commodityId: 'weed',
          tier: 1,
          investedCapEx: 32_000,
          method: 'standard',
          inputContract: 'standard',
          storedQty: 0,
          storedPurity: 1,
          storedAvgCost: 20,
          cycleProgress: 0,
          retoolDaysLeft: 0,
          methodCooldownUntil: 0,
          assetHeat: 2,
          garrison: 0,
          mothballed: false,
          sealedDaysLeft: 0,
        },
      ],
    };
    const promoted = reconcileReputationRank(rank6Rich, 'player');
    expect(promoted.reputation!.rank).toBeGreaterThanOrEqual(7);

    // requireDebtFree includes Bank Credit & Bank Lien
    const indebtedToBank: GameState = {
      ...base,
      day: 40,
      dirtyCash: 2_000_000,
      debt: 0,
      victoryGoal: 'custom',
      customVictory: {
        netWorthTarget: 1_000_000,
        rivalsRace: false,
        rankTarget: 0,
        monopoliesTarget: 0,
        categoryLocksTarget: 0,
        offshoreTarget: 0,
        requireGodfather: false,
        requireDebtFree: true,
      },
      bank: { ...base.bank, bankLienAmount: 25_000 },
    };
    const goalEval = evaluateVictoryGoalStatus(indebtedToBank, 'player');
    expect(goalEval.won).toBe(false);
  });

  it('8. HIGH-08, HIGH-09, HIGH-10 & HIGH-15: Peace offer single-claim, Pax Mafiosa ends wars, Call-to-Arms dissolves Blood Ally, 0-defender siege applies penalties', () => {
    const base = createInitialState('90d', 54108, 'medium', 'domination');
    const enemyId = base.rivals[0].id;
    const allyId = base.rivals[1].id;
    const warState: GameState = {
      ...base,
      day: 30,
      dirtyCash: 100_000,
      council: { ...base.council, godfatherId: 'player', legitimacy: 80 },
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          [enemyId]: { ...base.syndicateWorld!.dons[enemyId], cash: 12_000 },
        },
      },
      warfare: {
        ...base.warfare!,
        activeWars: [
          {
            id: 'w-1',
            actorA: 'player',
            actorB: enemyId,
            aggressorId: 'player',
            startedDay: 25,
            expiresDay: 45,
            casualtiesA: 0,
            casualtiesB: 2,
            sitesBurnedA: 0,
            sitesBurnedB: 0,
            cashLootedA: 0,
            cashLootedB: 0,
          },
        ],
        pendingPeaceOffer: {
          id: 'po-1',
          fromRivalId: enemyId,
          fromNameAr: base.rivals[0].nameAr,
          fromNameEn: base.rivals[0].nameEn,
          offerCash: 50_000,
          nonAggressionDays: 15,
          issuedDay: 30,
          expiresDay: 32,
          reasonAr: 'سلام',
          reasonEn: 'Peace',
        },
      },
    };

    // HIGH-08: Accepting peace offer caps payout to don.cash ($12,000) and double-claim is a no-op
    const accepted = respondToPeaceOffer(warState, 'accept', 'player');
    expect(accepted.dirtyCash - warState.dirtyCash).toBe(12_000);
    expect(accepted.warfare!.pendingPeaceOffer).toBeNull();
    expect(respondToPeaceOffer(accepted, 'accept', 'player')).toBe(accepted);

    // negotiateWarTruce clears pendingPeaceOffer
    const truced = negotiateWarTruce(warState, enemyId, 'player');
    expect(truced.warfare!.pendingPeaceOffer).toBeNull();

    // HIGH-09 + Mafia 4.0: Pax Mafiosa freezes active wars & clears pending peace offers
    const paxState = issueExpandedCouncilDecree(warState, 'pax_mafiosa', {}, 'player');
    expect(paxState.warfare!.activeWars.length).toBe(1);
    expect(paxState.warfare!.activeWars[0].frozenUntilDay).toBeGreaterThan(paxState.day);
    expect(paxState.warfare!.pendingPeaceOffer).toBeNull();

    // HIGH-10: Answering Call-to-Arms against a Blood Ally dissolves the Blood Alliance
    const ctaState: GameState = {
      ...base,
      day: 30,
      warfare: {
        ...base.warfare!,
        bloodAlliances: [
          {
            id: 'ba-1',
            actorA: 'player',
            actorB: enemyId,
            formedDay: 10,
          },
        ],
        pendingCallToArms: {
          id: 'cta-1',
          allyId,
          allyNameAr: base.rivals[1].nameAr,
          allyNameEn: base.rivals[1].nameEn,
          targetEnemyId: enemyId,
          targetNameAr: base.rivals[0].nameAr,
          targetNameEn: base.rivals[0].nameEn,
          issuedDay: 30,
          expiresDay: 32,
        },
      },
    };
    const honoredCta = respondToCallToArms(ctaState, 'accept', 'player');
    expect(
      (honoredCta.warfare!.bloodAlliances || []).some(
        (b) => (b.actorA === 'player' && b.actorB === enemyId) || (b.actorA === enemyId && b.actorB === 'player')
      )
    ).toBe(false);

    // HIGH-15: Facility Siege with 0 defenders still applies facility sealing/loot penalties
    const siegeBase: GameState = {
      ...warState,
      gang: normalizeGangState({
        ...warState.gang,
        enforcers: 0,
        combatUnits: { soldiers: 0, sicarios: 0, militia: 0, specops: 0 },
      }),
      assets: [
        {
          id: 'asset-siege',
          typeId: 'synthetic_lab',
          cityId: 'bronx',
          commodityId: 'meth',
          tier: 1,
          investedCapEx: 100_000,
          method: 'standard',
          inputContract: 'standard',
          storedQty: 25,
          storedPurity: 1,
          storedAvgCost: 50,
          cycleProgress: 0,
          retoolDaysLeft: 0,
          methodCooldownUntil: 0,
          assetHeat: 5,
          garrison: 0,
          mothballed: false,
          sealedDaysLeft: 0,
        },
      ],
    };
    const ambush = createMafiaAmbushEncounter({
      state: siegeBase,
      attacker: warState.syndicateWorld!.dons[enemyId],
      kind: 'facility_siege',
      inHostileTurf: false,
      targetAsset: siegeBase.assets[0],
      reasonAr: 'حصار مصنع',
      reasonEn: 'Facility Siege',
      actorId: 'player',
    });
    const siegeResolved = resolveMafiaAmbushChoice(
      { ...siegeBase, activeMafiaAmbush: ambush },
      'fight',
      'player',
      false
    ).nextState;
    expect(siegeResolved.assets[0].sealedDaysLeft).toBeGreaterThan(0);
    expect(siegeResolved.assets[0].storedQty).toBeLessThan(25);
  });

  it('9. HIGH-17, MED-21 & LOW-04: Sandbox recovers post-gameOver, clean_credit requires full payoff, seed dedup blocks farming & rewind breaks cleanly', () => {
    const base = createInitialState('90d', 54109, 'medium');
    const withCredit = takeBankCreditLoan(
      { ...base, day: 15, frontLevel: 3, cleanCash: 80_000, bank: { ...base.bank, checking: 80_000 } },
      10_000,
      15
    );
    const loanId = withCredit.bank.creditLoans![0].id;

    // Partial repayment MUST NOT unlock clean_credit
    const partial = repayBankCreditLoan(withCredit, loanId, 2_000);
    const profPartial = evaluateLiveProfileProgress(createDefaultProfile(), partial, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(profPartial.unlockedAchievements.clean_credit).toBeUndefined();

    // Repaying a Bank Lien MUST NOT unlock clean_credit
    const lienPaid = repayBankLien(
      { ...base, day: 15, cleanCash: 50_000, bank: { ...base.bank, bankLienAmount: 5_000 } },
      5_000
    );
    const profLien = evaluateLiveProfileProgress(createDefaultProfile(), lienPaid, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(profLien.unlockedAchievements.clean_credit).toBeUndefined();

    // Full Bank Credit payoff DOES unlock clean_credit AND keeps secret_no_loan_shark even after ledger rotation
    const fullPaid = repayBankCreditLoan(partial, loanId, 50_000);
    const rotatedEntries = Array.from({ length: 420 }, (_, i) => ({
      id: `rot-${i}`,
      day: 16,
      category: 'trade' as const,
      kind: 'buy',
      cityId: 'bronx',
      titleAr: 'شراء',
      titleEn: 'Buy',
    }));
    const wonAfterRotation: GameState = {
      ...fullPaid,
      gameOver: true,
      victory: true,
      ledger: {
        ...fullPaid.ledger!,
        entries: rotatedEntries,
      },
    };
    const profFull = evaluateLiveProfileProgress(createDefaultProfile(), fullPaid, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(profFull.unlockedAchievements.clean_credit).toBeDefined();

    const profWon = evaluateLiveProfileProgress(createDefaultProfile(), wonAfterRotation, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(profWon.unlockedAchievements.secret_no_loan_shark).toBeDefined();

    // Seed deduplication blocks Day-89 reload farming with different net worth / day
    const farmedWin: GameState = {
      ...wonAfterRotation,
      day: 91,
      dirtyCash: wonAfterRotation.dirtyCash + 123_456,
    };
    const profAfterFarm = evaluateLiveProfileProgress(profWon, farmedWin, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(profAfterFarm.career.runsWon).toBe(profWon.career.runsWon);
    expect(profAfterFarm.career.careerXp).toBe(profWon.career.careerXp);

    // Sandbox clear_crises & load_snapshot work after gameOver and preserve bank credit/liens
    const deadState: GameState = { ...withCredit, gameOver: true, victory: false };
    const cleared = applySandboxAction(deadState, { kind: 'clear_crises' });
    expect(cleared.gameOver).toBe(false);
    const loaded = applySandboxAction(deadState, {
      kind: 'load_snapshot',
      snapshot: { ...withCredit, bank: { ...withCredit.bank, bankLienAmount: 4_500 } },
    });
    expect(loaded.bank.creditLoans?.length).toBe(1);
    expect(loaded.bank.bankLienAmount).toBe(4_500);

    // LOW-04: advanceMultiDaysWithHistory stops immediately when stepOneDay stalls
    let calls = 0;
    const stallRes = advanceMultiDaysWithHistory(base, 7, (s) => {
      calls += 1;
      return s;
    });
    expect(calls).toBe(1);
    expect(stallRes.capturedDays.length).toBe(0);
    expect(LATEST_GAME_UPDATE.version).toBe('v6.10.1');
  });
});
