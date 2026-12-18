import { describe, expect, it } from 'vitest';
import { takeBankCreditLoan } from '../../engine/bankingOverhaul';
import { createInitialState, payDebt, takeEmergencyLoan } from '../../engine/turnProcessor';
import { GameState } from '../../engine/types';
import { eliminateSyndicateDon } from '../../engine/warfare';
import { createDefaultProfile, evaluateLiveProfileProgress, getAchievementProgress } from '../profileManager';

describe('Achievements Integrity & Attribution Audit (Zero False Positives / Zero Impossible Unlocks)', () => {
  it('1. AI-vs-AI eliminations & unrelated bankruptcies NEVER grant Rival Eliminator, Empire Breaker, Godfather Chair, or pollute player Ledger', () => {
    const base = createInitialState('90d', 61001, 'medium', 'domination');
    const state: GameState = {
      ...base,
      day: 26,
      council: {
        ...base.council,
        godfatherId: 'marco',
        godfatherNameAr: 'فيتو',
        godfatherNameEn: 'Vito',
      },
    };

    // AI Don Carlo eliminates AI Don Marco (Vito)
    const afterAiKill = eliminateSyndicateDon(
      state,
      'marco',
      'اقتحمت فرقة سالفاتوري مقره (+$19,841)',
      "Stronghold wiped out by Don Salvatore Morelli's hit squad (+$19,841)",
      'carlo'
    );

    // Atlas total increments, but playerEliminatedCount MUST remain 0!
    expect(afterAiKill.warfare!.eliminatedCount).toBe(1);
    expect(afterAiKill.warfare!.playerEliminatedCount).toBe(0);
    // Godfather Chair passes to the AI killer (Carlo), NEVER falsely to 'player'!
    expect(afterAiKill.council.godfatherId).toBe('carlo');
    // Pager log uses 'rival' severity & clean phrasing (no nested quotes or double headlines)
    expect(afterAiKill.pagerLog[0].type).toBe('rival');
    expect(afterAiKill.pagerLog[0].textEn).not.toContain('""');
    // Player Ledger MUST NOT record AI-vs-AI elimination
    expect((afterAiKill.ledger?.entries || []).some((e) => e.kind === 'syndicate_eliminated')).toBe(false);

    // Evaluate achievements -> ZERO false unlocks!
    const prof = evaluateLiveProfileProgress(createDefaultProfile(), afterAiKill, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(prof.unlockedAchievements.family_slayer).toBeUndefined();
    expect(prof.unlockedAchievements.empire_breaker).toBeUndefined();
    expect(prof.unlockedAchievements.godfather_chair).toBeUndefined();
    expect(getAchievementProgress('empire_breaker', afterAiKill, 0)?.current).toBe(0);

    // Now player genuinely eliminates a Don -> Rival Eliminator unlocks cleanly!
    const afterPlayerKill = eliminateSyndicateDon(afterAiKill, 'viktor', 'تصفية مقر', 'Stronghold hit', 'player');
    expect(afterPlayerKill.warfare!.playerEliminatedCount).toBe(1);
    const profAfterPlayer = evaluateLiveProfileProgress(createDefaultProfile(), afterPlayerKill, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(profAfterPlayer.unlockedAchievements.family_slayer).toBeDefined();
  });

  it('2. AI Godfather decrees NEVER unlock pax_mafiosa_lord or iron_legitimacy for the player', () => {
    const base = createInitialState('90d', 61002, 'hard', 'domination');
    const aiDecreeState: GameState = {
      ...base,
      day: 25,
      council: {
        ...base.council,
        godfatherId: 'carlo',
        legitimacy: 95,
        activeDecrees: [
          {
            id: 'dec-ai-1',
            kind: 'market_embargo',
            issuedBy: 'carlo',
            issuedDay: 24,
            expiresDay: 30,
            cityId: 'bronx',
            commodityId: 'cocaine',
            titleAr: 'حظر',
            titleEn: 'Embargo',
          },
          {
            id: 'dec-ai-2',
            kind: 'pax_mafiosa',
            issuedBy: 'carlo',
            issuedDay: 24,
            expiresDay: 34,
            titleAr: 'هدنة',
            titleEn: 'Pax Mafiosa',
          },
        ],
      },
    };
    const prof = evaluateLiveProfileProgress(createDefaultProfile(), aiDecreeState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(prof.unlockedAchievements.pax_mafiosa_lord).toBeUndefined();
    expect(prof.unlockedAchievements.iron_legitimacy).toBeUndefined();
  });

  it('3. pure_chemist unlocks genuinely for Tier 4 facility multiplier (1.38x = 99%) with storedQty > 0, and NOT when empty', () => {
    const base = createInitialState('90d', 61003, 'medium', 'domination');
    const makeT4 = (storedQty: number): GameState => ({
      ...base,
      day: 20,
      assets: [
        {
          id: 'lab-t4',
          typeId: 'synthetic_lab',
          cityId: 'bronx',
          commodityId: 'meth',
          tier: 4,
          investedCapEx: 200_000,
          method: 'standard',
          inputContract: 'standard',
          storedQty,
          storedPurity: 1.38, // Real engine Tier 4 multiplier!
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
    });

    const emptyProf = evaluateLiveProfileProgress(createDefaultProfile(), makeT4(0), {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(emptyProf.unlockedAchievements.pure_chemist).toBeUndefined();

    const loadedProf = evaluateLiveProfileProgress(createDefaultProfile(), makeT4(15), {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(loadedProf.unlockedAchievements.pure_chemist).toBeDefined();
    expect(getAchievementProgress('pure_chemist', makeT4(15), 0)?.pct).toBe(100);
  });

  it('4. Strict attribution for drought_architect, secret_world_traveler, secret_no_loan_shark, secret_peacemaker & kingmaker', () => {
    const base = createInitialState('90d', 61004, 'medium', 'domination');

    // A) Remote AI thirst in Tokyo does NOT unlock drought_architect while player sits in Bronx with no Tokyo presence
    const remoteThirstState: GameState = {
      ...base,
      day: 15,
      cityId: 'bronx',
      thirst: { tokyo: { cocaine: 90 } },
    };
    const pThirst = evaluateLiveProfileProgress(createDefaultProfile(), remoteThirstState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(pThirst.unlockedAchievements.drought_architect).toBeUndefined();

    // B) Remote diplomacy/intel ledger entries do NOT inflate secret_world_traveler visited cities
    const remoteLedgerCities = [
      'tokyo', 'miami', 'medellin', 'prague', 'zurich', 'hong_kong',
      'rotterdam', 'antwerp', 'istanbul', 'dubai', 'marseille', 'mumbai',
    ];
    const remoteLedgerState: GameState = {
      ...base,
      day: 20,
      cityId: 'bronx',
      ledger: {
        ...base.ledger!,
        entries: remoteLedgerCities.map((cid, i) => ({
          id: `rem-${i}`,
          day: 10 + i,
          category: 'gang' as const,
          kind: 'war_recon',
          cityId: cid,
          titleAr: 'استطلاع',
          titleEn: 'Recon',
        })),
      },
    };
    const pTravel = evaluateLiveProfileProgress(createDefaultProfile(), remoteLedgerState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(pTravel.unlockedAchievements.secret_world_traveler).toBeUndefined();

    // C) Formal Bank Credit Line does NOT disqualify secret_no_loan_shark; Loan Shark DOES even after full repayment!
    const bankCreditState = takeBankCreditLoan(
      { ...base, day: 20, frontLevel: 3, cleanCash: 50_000, bank: { ...base.bank, checking: 50_000 } },
      10_000,
      15
    );
    const wonWithBankCredit = evaluateLiveProfileProgress(
      createDefaultProfile(),
      { ...bankCreditState, gameOver: true, victory: true },
      { sandboxUsed: false, rewindUsed: false, academyCompletedCount: 0 }
    );
    expect(wonWithBankCredit.unlockedAchievements.secret_no_loan_shark).toBeDefined();

    const borrowedShark = takeEmergencyLoan({ ...base, day: 5, dirtyCash: 100, cleanCash: 0, debt: 2_000 });
    const paidOffShark = payDebt({ ...borrowedShark, dirtyCash: 25_000 }, borrowedShark.debt);
    expect(paidOffShark.debt).toBe(0);
    expect(paidOffShark.loanShark!.totalLoansTaken).toBe(1);
    const wonAfterShark = evaluateLiveProfileProgress(
      createDefaultProfile(),
      { ...paidOffShark, gameOver: true, victory: true },
      { sandboxUsed: false, rewindUsed: false, academyCompletedCount: 0 }
    );
    expect(wonAfterShark.unlockedAchievements.secret_no_loan_shark).toBeUndefined();

    // D) secret_peacemaker works cleanly from persistent warHistory even after ledger rotation!
    const peaceWinState: GameState = {
      ...base,
      day: 95,
      warfare: {
        ...base.warfare!,
        warHistory: [
          {
            id: 'wh-1',
            actorA: 'player',
            actorB: 'marco',
            nameAAr: 'أنت',
            nameAEn: 'You',
            nameBAr: 'فيتو',
            nameBEn: 'Vito',
            startedDay: 10,
            endedDay: 18,
            outcome: 'truce',
            winnerId: null,
            casualtiesA: 0,
            casualtiesB: 1,
            sitesBurnedA: 0,
            sitesBurnedB: 0,
            cashLootedA: 0,
            cashLootedB: 0,
            finalScoreA: 10,
            summaryAr: 'هدنة',
            summaryEn: 'Truce',
          },
        ],
      },
    };
    const pPeace = evaluateLiveProfileProgress(createDefaultProfile(), peaceWinState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(pPeace.unlockedAchievements.secret_peacemaker).toBeDefined();

    // E) kingmaker stays unlocked when sponsored crew is promoted into world.dons!
    const promotedVassalState: GameState = {
      ...base,
      syndicateWorld: {
        ...base.syndicateWorld!,
        dons: {
          ...base.syndicateWorld!.dons,
          marco: { ...base.syndicateWorld!.dons.marco, sponsorId: 'player' },
        },
      },
    };
    const pKing = evaluateLiveProfileProgress(createDefaultProfile(), promotedVassalState, {
      sandboxUsed: false,
      rewindUsed: false,
      academyCompletedCount: 0,
    });
    expect(pKing.unlockedAchievements.kingmaker).toBeDefined();
  });
});
