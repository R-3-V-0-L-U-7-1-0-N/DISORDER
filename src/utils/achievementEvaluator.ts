import { ACHIEVEMENT_MAP } from '../data/achievementsCatalog';
import { MAX_RANK } from '../data/reputation';
import { getNetWorth } from '../engine/market';
import { getReputationEffects } from '../engine/reputation';
import { GameState } from '../engine/types';
import { getPlayerUnderworldAlignment } from '../engine/underworld';
import { formatMoney } from './format';

export interface AchievementProgressInfo {
  current: number;
  target: number;
  pct: number;
  labelAr: string;
  labelEn: string;
}

export interface CareerSnapshotForAchievements {
  runsWon: number;
  godfatherWins: number;
  careerXp: number;
  totalDaysPlayed?: number;
}

/** Ledger kinds that represent actual physical presence of the player in `entry.cityId` (excludes remote diplomacy/intel/AI events). */
const PHYSICAL_VISIT_LEDGER_KINDS = new Set<string>([
  'buy',
  'sell',
  'travel',
  'hoard',
  'peak_dump',
  'stash_open',
  'stash_upgrade',
  'asset_build',
  'asset_collect',
  'street_hustle',
  'launder',
  'firefight_win',
  'raid_victory',
  'raid_escape',
  'raid_bribe',
  'raid_surrender',
  'fallguy',
  'raid_fall_guy',
  'trial_acquittal',
  'trial_police_acquittal',
  'trial_bail',
  'trial_plea',
  'trial_flip',
]);

/**
 * Converts stored facility purity into a 0..100 percentage:
 * - Real engine stores purity as a multiplier (1.0x=70%, 1.12x=79%, 1.25x=89%, 1.38x=99%).
 * - Legacy/test values > 2.5 are treated directly as percentage (e.g. 98 -> 98%).
 */
function toPurityPercent(rawPurity: number | undefined): number {
  const p = typeof rawPurity === 'number' && Number.isFinite(rawPurity) ? rawPurity : 0;
  if (p <= 0) return 0;
  if (p > 2.5) return Math.min(100, Math.round(p));
  return Math.max(0, Math.min(100, Math.round(70 + (p - 1.0) * 75)));
}

interface SinglePassTelemetry {
  nw: number;
  cleanEquity: number;
  offshore: number;
  rank: number;
  arrests: number;
  identified: boolean;
  calmStreakDays: number;
  wantedPoints: number;
  activeMolesCount: number;
  hasHighAgencyMole: boolean;
  leverageCount: number;
  hasIntelTrinity: boolean;
  dossierBurns: number;
  isGodfather: boolean;
  godfatherLegitimacy: number;
  activeDecreesCount: number;
  hasSupremeDecree: boolean;
  sponsorsRisingCrew: boolean;
  playerEliminatedCount: number;
  activeWarsCount: number;
  hasPeaceSettlement: boolean;
  uwApexHonor: boolean;
  uwApexInfamy: boolean;
  monopolyCount: number;
  playerMaxThirst: number;
  stashCount: number;
  maxStashLevel: number;
  precursors: number;
  bulkCompleted: number;
  assetsCount: number;
  distinctAssetTypes: number;
  maxAssetTier: number;
  maxAssetPurity: number;
  hasShellCover: boolean;
  hasOverdrive: boolean;
  hasShellImport: boolean;
  hasApexRefinery: boolean;
  totalGangMembers: number;
  gangLoyalty: number;
  hasInnerCircle: boolean;
  hasCapoNetwork: boolean;
  hasSpecOps: boolean;
  hasSniper: boolean;
  hasHeavyOrdnance: boolean;
  armoryLevel: number;
  ammoDepotLevel: number;
  cdAndBondCount: number;
  activeLendingCount: number;
  activeLendingPrincipal: number;
  totalBankYield: number;
  totalPassiveIncome: number;
  totalRealizedProfit: number;
  totalTradeRevenue: number;
  totalLaunderFees: number;
  everLaundered: boolean;
  everUsedLoanShark: boolean;
  firefightsWon: number;
  firefightsLost: number;
  bankLienAmount: number;
  timesCollected: number;
  visitedCitiesCount: number;
  ledgerKinds: Set<string>;
  // v6.4.0 v6.0-v6.3.1 telemetry
  creditScore: number;
  hasSwissLombard: boolean;
  maxLoanRatePct: number;
  hasFullSpecialists: boolean;
  hasArmorer: boolean;
  hasMedic: boolean;
  enforcersCount: number;
  fleetMode: string;
  cargoLevel: number;
  hasPharmaAndCannabis: boolean;
  activeTreatiesCount: number;
  hasTradePact: boolean;
  hasBloodPact: boolean;
  hasActivePlot: boolean;
  hasRedWedding: boolean;
  vassalCount: number;
  cleanIdentityUses: number;
  hasCityLawBribe: boolean;
  hasActiveFbiMole: boolean;
  hasNoCoverGear: boolean;
}

function collectTelemetry(state: GameState, actorId: string): SinglePassTelemetry {
  const nw = Math.max(0, Math.round(getNetWorth(state, actorId)));
  const rep = getReputationEffects(state, actorId);
  const cleanEquity = Math.max(
    0,
    Math.round((state.cleanCash || 0) + (state.bank?.checking || 0) + (state.bank?.offshore || 0))
  );
  const offshore = Math.max(0, Math.round(state.bank?.offshore || 0));

  const wanted = state.wanted;
  const arrests = wanted?.timesArrested ?? 0;
  const identified = Boolean(wanted?.identified);
  const calmStreakDays = wanted?.calmStreakDays ?? 0;
  const wantedPoints = wanted?.points ?? 0;
  const activeMoles = (wanted?.compromisedOfficials || []).filter((m) => m.untilDay >= state.day);
  const hasHighAgencyMole = activeMoles.some((m) => m.agency === 'fbi' || m.agency === 'interpol');
  const leverageCount = (wanted?.leverageFiles || []).length;
  const hasIntelTrinity = Boolean(
    wanted?.hasWiretapNetwork && wanted?.hasMediaFixer && wanted?.hasIronNerve
  );
  const dossierBurns = state.heatOps?.dossierBurnCount ?? 0;

  const isGodfather = state.council?.godfatherId === actorId;
  const godfatherLegitimacy = state.council?.legitimacy ?? 0;
  // Strict Attribution: Only count Council decrees actually enacted by THIS player (never AI Godfather decrees!)
  const activeDecrees = (state.council?.activeDecrees || []).filter(
    (d) => d.expiresDay >= state.day && d.issuedBy === actorId
  );

  // Market Control & Monopolies
  let monopolyCount = 0;
  const playerControlCities = new Set<string>();
  for (const [cityId, cityCtrl] of Object.entries(state.marketControl || {})) {
    for (const entry of Object.values(cityCtrl || {})) {
      const share = entry?.shares?.[actorId] ?? 0;
      if (share >= 75) {
        monopolyCount += 1;
      }
      if (share >= 25) {
        playerControlCities.add(cityId);
      }
    }
  }

  // Stash Houses
  let stashCount = 0;
  let maxStashLevel = 0;
  const playerStashCities = new Set<string>();
  for (const [cityId, st] of Object.entries(state.stashHouses || {})) {
    if (!st) continue;
    if (st.ownerId && st.ownerId !== actorId) continue;
    if (st.level > 0) {
      stashCount += 1;
      playerStashCities.add(cityId);
      if (st.level > maxStashLevel) maxStashLevel = st.level;
    }
  }

  // Assets / Industry
  const assets = state.assets || [];
  const assetTypeSet = new Set<string>();
  const playerAssetCities = new Set<string>();
  let maxAssetTier = 0;
  let maxAssetPurity = 0;
  let hasShellCover = false;
  let hasOverdrive = false;
  let hasShellImport = false;
  let hasApexRefinery = false;
  for (const a of assets) {
    assetTypeSet.add(a.typeId);
    if (a.cityId) playerAssetCities.add(a.cityId);
    if (a.tier > maxAssetTier) maxAssetTier = a.tier;
    // Require actual stored output batch (>0 units) for purity achievement & normalize multiplier to 0..100%
    if ((a.storedQty ?? 0) > 0) {
      const pPct = toPurityPercent(a.storedPurity);
      if (pPct > maxAssetPurity) maxAssetPurity = pPct;
    }
    if (a.method === 'shell_cover') hasShellCover = true;
    if (a.method === 'overdrive') hasOverdrive = true;
    if (a.inputContract === 'shell_import') hasShellImport = true;
    if (a.typeId === 'cocaine_refinery' || a.typeId === 'fentanyl_microlab') {
      hasApexRefinery = true;
    }
  }

  // Gang & Arsenal
  const gang = state.gang;
  const totalGangMembers = (gang?.runners || 0) + (gang?.enforcers || 0);
  const gangLoyalty = gang?.loyalty ?? 0;
  const hasInnerCircle = Boolean(
    gang?.hasDriver &&
      gang?.hasLawyer &&
      gang?.hasSafeHouse &&
      gang?.hasFakePassport &&
      gang?.hasEscapeVehicle
  );
  const hasCapoNetwork =
    (gang?.runnerTier ?? 1) >= 4 || (gang?.runnerUnits?.capos ?? 0) > 0;
  const hasSpecOps =
    (gang?.enforcerTier ?? 1) >= 4 || (gang?.combatUnits?.specops ?? 0) > 0;
  const arsenal = gang?.arsenal;
  const hasSniper = Boolean(
    arsenal?.sniper_50 && arsenal.sniper_50.qty > 0 && arsenal.sniper_50.ammo > 0
  );
  const hasHeavyOrdnance = Boolean(
    (arsenal?.hmg_m2 && arsenal.hmg_m2.qty > 0 && arsenal.hmg_m2.ammo > 0) ||
      (arsenal?.rpg_7 && arsenal.rpg_7.qty > 0 && arsenal.rpg_7.ammo > 0)
  );

  // Banking & Lending
  const bank = state.bank;
  const cdAndBondCount = (bank?.cds?.length ?? 0) + (bank?.bonds?.length ?? 0);
  const activeLoans = (bank?.lendingContracts || []).filter((c) => c.status === 'active');
  let activeLendingPrincipal = 0;
  for (const c of activeLoans) activeLendingPrincipal += c.principal || 0;

  // Ledger single pass (kinds + strictly physical visited cities)
  const ledgerKinds = new Set<string>();
  const visitedCities = new Set<string>();
  if (state.cityId) visitedCities.add(state.cityId);
  for (const entry of state.ledger?.entries || []) {
    if (entry.kind) ledgerKinds.add(entry.kind);
    if (entry.cityId && entry.kind && PHYSICAL_VISIT_LEDGER_KINDS.has(entry.kind)) {
      visitedCities.add(entry.cityId);
    }
  }
  for (const snap of state.ledger?.dailySnapshots || []) {
    if (snap.cityId) visitedCities.add(snap.cityId);
  }

  // Thirst — strict player attribution: only count drought in cities where player is present/active
  // (or after player executed hoard/sabotage/embargo/burn), never unrelated AI drama across the globe!
  const playerManipulatedSupply =
    ledgerKinds.has('hoard') ||
    ledgerKinds.has('sabotage') ||
    ledgerKinds.has('decree_embargo') ||
    ledgerKinds.has('war_loot_burn') ||
    ledgerKinds.has('war_planned_facility_burn') ||
    ledgerKinds.has('war_raid_burn');
  let playerMaxThirst = 0;
  for (const [cityId, cityThirst] of Object.entries(state.thirst || {})) {
    const playerInvolvedInCity =
      playerManipulatedSupply ||
      cityId === state.cityId ||
      playerStashCities.has(cityId) ||
      playerAssetCities.has(cityId) ||
      playerControlCities.has(cityId);
    if (!playerInvolvedInCity) continue;
    for (const val of Object.values(cityThirst || {})) {
      if (typeof val === 'number' && val > playerMaxThirst) playerMaxThirst = val;
    }
  }

  // Syndicate World & Warfare — STRICT PLAYER ATTRIBUTION!
  const sponsorsRisingCrew =
    Object.values(state.syndicateWorld?.risingCrews || {}).some((crew) => crew.sponsorId === actorId) ||
    Object.values(state.syndicateWorld?.dons || {}).some((don) => don.sponsorId === actorId) ||
    ledgerKinds.has('syndicate_sponsor');

  const activeWarsCount = (state.warfare?.activeWars || []).filter(
    (w) => (w.actorA === actorId || w.actorB === actorId) && w.expiresDay >= state.day
  ).length;

  // NEVER count AI-vs-AI kills or unrelated bankruptcies toward player elimination achievements!
  const playerFallenCount = (state.syndicateWorld?.fallenSyndicates || []).filter(
    (f) => f.eliminatorId === actorId
  ).length;
  const playerEliminatedCount = Math.max(
    state.warfare?.playerEliminatedCount ?? 0,
    playerFallenCount
  );

  // Peace settlement across Truce, Sit-Down Peace Treaty, accepted AI Peace Offer, or archived War History
  const hasPeaceSettlement =
    ledgerKinds.has('war_truce') ||
    ledgerKinds.has('war_peace_treaty') ||
    ledgerKinds.has('war_peace_offer_accepted') ||
    (state.warfare?.warHistory || []).some(
      (h) =>
        (h.actorA === actorId || h.actorB === actorId) &&
        (h.outcome === 'truce' || h.outcome === 'reparations')
    );

  // Underworld Alignment
  const uwAlign = getPlayerUnderworldAlignment(state);

  // Strict attribution: ONLY decrees enacted by THIS player (never AI Godfather decrees!)
  const hasSupremeDecree =
    activeDecrees.some(
      (d) =>
        d.kind === 'pax_mafiosa' ||
        d.kind === 'council_sanction' ||
        d.kind === 'market_embargo'
    ) ||
    ledgerKinds.has('decree_pax_mafiosa') ||
    ledgerKinds.has('decree_martial_law') ||
    ledgerKinds.has('decree_embargo') ||
    ledgerKinds.has('decree_sanction');

  const stats = state.ledger?.stats;
  const totalLaunderFees = Math.round(stats?.totalLaunderFees ?? 0);
  const everLaundered =
    totalLaunderFees > 0 || ledgerKinds.has('launder') || (state.launderedToday ?? 0) > 0;
  // Formal Bank Credit Lines MUST NOT disqualify "Zero-Debt Purist" (Loan Shark only)!
  // Rely strictly on persistent Loan Shark counters + loan_shark ledger kind so ledger rotation
  // after 400+ entries never falsely triggers on Bank Credit stats.totalLoansBorrowed.
  const everUsedLoanShark =
    (state.loanShark?.loansTaken ?? 0) > 0 ||
    (state.loanShark?.totalLoansTaken ?? 0) > 0 ||
    ledgerKinds.has('loan_shark');

  return {
    nw,
    cleanEquity,
    offshore,
    rank: rep.rank,
    arrests,
    identified,
    calmStreakDays,
    wantedPoints,
    activeMolesCount: activeMoles.length,
    hasHighAgencyMole,
    leverageCount,
    hasIntelTrinity,
    dossierBurns,
    isGodfather,
    godfatherLegitimacy,
    activeDecreesCount: activeDecrees.length,
    hasSupremeDecree,
    sponsorsRisingCrew,
    playerEliminatedCount,
    activeWarsCount,
    hasPeaceSettlement,
    uwApexHonor: uwAlign.isApexHonor,
    uwApexInfamy: uwAlign.isApexInfamy,
    monopolyCount,
    playerMaxThirst,
    stashCount,
    maxStashLevel,
    precursors: state.precursors ?? 0,
    bulkCompleted: state.bulkMarket?.completedCount ?? 0,
    assetsCount: assets.length,
    distinctAssetTypes: assetTypeSet.size,
    maxAssetTier,
    maxAssetPurity,
    hasShellCover,
    hasOverdrive,
    hasShellImport,
    hasApexRefinery,
    totalGangMembers,
    gangLoyalty,
    hasInnerCircle,
    hasCapoNetwork,
    hasSpecOps,
    hasSniper,
    hasHeavyOrdnance,
    armoryLevel: gang?.armoryLevel ?? 0,
    ammoDepotLevel: gang?.ammoDepotLevel ?? 0,
    cdAndBondCount,
    activeLendingCount: activeLoans.length,
    activeLendingPrincipal,
    totalBankYield: Math.round(stats?.totalBankYield ?? 0),
    totalPassiveIncome: Math.round(stats?.totalPassiveIncome ?? 0),
    totalRealizedProfit: Math.round(stats?.totalRealizedProfit ?? 0),
    totalTradeRevenue: Math.round(stats?.totalTradeRevenue ?? 0),
    totalLaunderFees,
    everLaundered,
    everUsedLoanShark,
    firefightsWon: stats?.firefightsWon ?? 0,
    firefightsLost: stats?.firefightsLost ?? 0,
    bankLienAmount: bank?.bankLienAmount ?? 0,
    timesCollected: state.loanShark?.timesCollected ?? 0,
    visitedCitiesCount: visitedCities.size,
    ledgerKinds,
    creditScore: bank?.creditScore ?? 600,
    hasSwissLombard:
      (bank?.creditLoans || []).some((l) => l.kind === 'swiss_lombard' || (l.pledgedOffshore ?? 0) > 0) ||
      (bank?.offshorePledged ?? 0) > 0 ||
      ledgerKinds.has('swiss_lombard_borrow') ||
      ledgerKinds.has('swiss_lombard') ||
      ledgerKinds.has('bank_lombard_draw'),
    maxLoanRatePct: (bank?.lendingContracts || []).reduce(
      (mx, l) => Math.max(mx, Math.round(((l.interestRate || 0) <= 5 ? (l.interestRate || 0) * 100 : (l.interestRate || 0)))),
      0
    ),
    hasFullSpecialists: Boolean(
      gang?.hasDriver && gang?.hasLawyer && gang?.hasArmorer && gang?.hasMedic
    ),
    hasArmorer: Boolean(gang?.hasArmorer),
    hasMedic: Boolean(gang?.hasMedic),
    enforcersCount: gang?.enforcers ?? 0,
    fleetMode: state.fleetMode || 'balanced',
    cargoLevel: state.cargoLevel ?? 0,
    hasPharmaAndCannabis:
      assets.some((a) => a.typeId === 'pharma_diversion' && !a.mothballed && a.sealedDaysLeft <= 0) &&
      assets.some((a) => a.typeId === 'cannabis_estate' && !a.mothballed && a.sealedDaysLeft <= 0),
    activeTreatiesCount: (state.warfare?.treaties || []).filter(
      (tr) => tr.expiresDay >= state.day && (tr.actorA === actorId || tr.actorB === actorId)
    ).length,
    hasTradePact: (state.warfare?.treaties || []).some(
      (tr) =>
        tr.expiresDay >= state.day &&
        (tr.actorA === actorId || tr.actorB === actorId) &&
        (tr.tier === 'trade' || tr.tier === 'defensive' || tr.tier === 'blood')
    ),
    hasBloodPact:
      (state.warfare?.treaties || []).some(
        (tr) => tr.expiresDay >= state.day && (tr.actorA === actorId || tr.actorB === actorId) && tr.tier === 'blood'
      ) ||
      (state.warfare?.bloodAlliances || []).some(
        (ba) => ba.actorA === actorId || ba.actorB === actorId
      ),
    hasActivePlot:
      (state.warfare?.activePlots || []).some((p) => p.initiatorId === actorId) ||
      ledgerKinds.has('war_secret_plot_init') ||
      ledgerKinds.has('war_red_wedding') ||
      ledgerKinds.has('buy_capo') ||
      ledgerKinds.has('plot_initiated') ||
      ledgerKinds.has('plot_executed'),
    hasRedWedding:
      (state.warfare?.activePlots || []).some((p) => p.initiatorId === actorId && p.kind === 'red_wedding') ||
      ledgerKinds.has('war_red_wedding') ||
      ledgerKinds.has('plot_red_wedding'),
    vassalCount: [
      ...Object.values(state.syndicateWorld?.dons || {}),
      ...Object.values(state.syndicateWorld?.risingCrews || {}),
    ].filter((a) => a.sponsorId === actorId).length,
    cleanIdentityUses: (wanted?.cleanIdentityUses ?? 0) + (wanted?.cleanIdentityCharges ?? 0),
    hasCityLawBribe:
      Object.values(wanted?.precinctPayrollByCity || {}).some((u) => u > state.day) ||
      Object.values(wanted?.portGreenlaneByCity || {}).some((u) => u > state.day) ||
      (wanted?.precinctPayrollUntilDay ?? 0) > state.day ||
      (wanted?.portGreenlaneUntilDay ?? 0) > state.day ||
      ledgerKinds.has('law_precinct_payroll') ||
      ledgerKinds.has('law_port_greenlane'),
    hasActiveFbiMole: activeMoles.some((m) => m.agency === 'fbi'),
    hasNoCoverGear: Boolean(!gang?.hasSafeHouse && !gang?.hasFakePassport),
  };
}

/**
 * Evaluates all 140 achievements in a single O(N) pass and invokes `grant` for every satisfied achievement.
 */
export function evaluateAllAchievements(
  state: GameState,
  actorId: string,
  career: CareerSnapshotForAchievements,
  opts: { isPureIronman: boolean; careerLevel: number },
  grant: (achId: string, runDay: number) => void
): void {
  // Defense-in-depth: Spectator Mode (AI-vs-AI) NEVER grants player achievements
  if (state.spectatorMode) return;
  const t = collectTelemetry(state, actorId);
  const d = state.day;
  const isWin = Boolean(state.gameOver && state.victory);

  // ---------- 1. ECONOMY & BANKING (14) ----------
  if (d > 1 && state.debt <= 0) grant('debt_free', d);
  if (t.nw >= 1_000_000) grant('first_million', d);
  if (t.nw >= 10_000_000) grant('ten_million_club', d);
  if (t.nw >= 100_000_000) grant('billionaire_don', d);
  if (t.nw >= 1_000_000_000) grant('black_billionaire', d);
  if (t.cleanEquity >= 500_000) grant('clean_launderer', d);
  if (t.cleanEquity >= 5_000_000) grant('clean_empire', d);
  if (state.frontLevel >= 5) grant('shadow_banker', d);
  if (t.activeLendingCount >= 3 || t.offshore >= 250_000 || t.totalBankYield >= 100_000) {
    grant('bond_baron', d);
  }
  if (t.totalPassiveIncome >= 1_000_000) grant('passive_tycoon', d);
  if (t.ledgerKinds.has('bank_credit_paid_off') && t.bankLienAmount === 0) grant('clean_credit', d);
  if (t.activeLendingCount >= 1 || t.ledgerKinds.has('player_loan_issue')) grant('loan_shark_desk', d);
  if (t.activeLendingCount >= 3 || t.activeLendingPrincipal >= 150_000) grant('lending_syndicate', d);
  if (t.ledgerKinds.has('player_loan_enforce') || t.ledgerKinds.has('player_loan_seize')) {
    grant('debt_collector_king', d);
  }

  // ---------- 2. MARKET, MONOPOLY & CARTEL BULK (14) ----------
  if (t.totalRealizedProfit >= 250_000) grant('trade_shark', d);
  if (t.totalRealizedProfit >= 5_000_000) grant('market_whale', d);
  if (t.totalTradeRevenue >= 25_000_000) grant('trade_titan', d);
  if (t.monopolyCount >= 1) grant('city_monopolist', d);
  if (t.monopolyCount >= 3) grant('triple_monopoly', d);
  if (t.monopolyCount >= 6) grant('continental_cartel', d);
  if (t.playerMaxThirst >= 80) grant('drought_architect', d);
  if (t.ledgerKinds.has('peak_dump')) grant('peak_dumper', d);
  if (t.maxStashLevel >= 2) grant('stash_starter', d);
  if (t.stashCount >= 4) grant('stash_network', d);
  if (t.stashCount >= 8) grant('global_warehouse', d);
  if (t.precursors >= 25) grant('precursor_dealer', d);
  if (t.bulkCompleted >= 5) grant('bulk_magnate', d);
  if (state.cargoLevel >= 5 && t.bulkCompleted >= 15) grant('maritime_armada', d);

  // ---------- 3. INDUSTRY & PRODUCTION (10) ----------
  if (t.assetsCount >= 1) grant('first_facility', d);
  if (t.assetsCount >= 2) grant('industrial_baron', d);
  if (t.assetsCount >= 4) grant('factory_network', d);
  if (t.assetsCount >= 6 && t.distinctAssetTypes >= 4) grant('full_portfolio_mfg', d);
  if (t.maxAssetTier >= 4) grant('tier4_apex_lab', d);
  if (t.maxAssetPurity >= 95) grant('pure_chemist', d);
  if (t.hasShellCover) grant('shell_cover_ops', d);
  if (t.hasOverdrive) grant('overdrive_surge', d);
  if (t.hasShellImport) grant('shell_importer', d);
  if (t.hasApexRefinery) grant('apex_refinery', d);

  // ---------- 4. GANG, COMBAT & ARSENAL (12) ----------
  if (t.firefightsWon >= 1) grant('first_blood', d);
  if (t.firefightsWon >= 10) grant('battle_hardened', d);
  if (t.firefightsWon >= 25) grant('war_machine', d);
  if (t.firefightsWon >= 10 && t.firefightsLost === 0) grant('flawless_commander', d);
  if (t.hasInnerCircle) grant('inner_circle', d);
  if (t.gangLoyalty >= 100 && t.totalGangMembers >= 15) grant('iron_loyalty', d);
  if (t.hasCapoNetwork) grant('capo_network', d);
  if (t.hasSpecOps) grant('specops_division', d);
  if (t.hasSniper) grant('sniper_overwatch', d);
  if (t.hasHeavyOrdnance) grant('heavy_ordnance', d);
  if (t.armoryLevel >= 5) grant('armory_master', d);
  if (t.ammoDepotLevel >= 5) grant('ammo_bunker', d);

  // ---------- 5. MAFIA, COUNCIL & CARTEL WAR (14) ----------
  if (t.rank >= 4) grant('rank_smuggler', d);
  if (t.rank >= 7) grant('cartel_boss_rank', d);
  if (t.rank >= 8) grant('rank_kingpin', d);
  if (t.isGodfather) grant('godfather_chair', d);
  if (career.godfatherWins >= 3) grant('godfather_dynasty', d);
  if (t.isGodfather && t.godfatherLegitimacy >= 90 && t.activeDecreesCount >= 2) {
    grant('iron_legitimacy', d);
  }
  if (t.hasSupremeDecree) grant('pax_mafiosa_lord', d);
  if (t.sponsorsRisingCrew) grant('kingmaker', d);
  if (
    t.ledgerKinds.has('sabotage') ||
    t.ledgerKinds.has('war_planned_convoy_intercept') ||
    t.ledgerKinds.has('war_planned_facility_burn') ||
    t.ledgerKinds.has('war_loot_burn') ||
    t.ledgerKinds.has('war_convoy_intercept')
  ) {
    grant('sabotage_specialist', d);
  }
  if (t.playerEliminatedCount >= 1) grant('family_slayer', d);
  if (t.playerEliminatedCount >= 3) grant('empire_breaker', d);
  if (t.activeWarsCount >= 2) grant('two_front_war', d);
  if (isWin && state.gameMode === 'domination') grant('cartel_war_victor', d);
  if (t.uwApexInfamy || t.uwApexHonor) grant('apex_alignment', d);

  // ---------- 6. LAW, STEALTH & ESPIONAGE (12) ----------
  if (t.offshore >= 50_000) grant('offshore_shield', d);
  if (t.offshore >= 1_000_000) grant('zurich_fortress', d);
  if (t.offshore >= 10_000_000) grant('zurich_citadel', d);
  if (t.rank >= 4 && t.arrests === 0) grant('ghost_operator', d);
  if (t.rank >= 8 && t.arrests === 0) grant('above_the_law', d);
  if (t.hasHighAgencyMole) grant('fbi_mole_master', d);
  if (t.activeMolesCount >= 2) grant('double_agent_web', d);
  if (t.leverageCount >= 3) grant('kompromat_vault', d);
  if (t.hasIntelTrinity) grant('intel_trinity', d);
  if (t.dossierBurns >= 3) grant('dossier_arsonist', d);
  if (t.calmStreakDays >= 15) grant('cold_case_ghost', d);
  if (t.wantedPoints >= 2000 && !state.gameOver) grant('public_enemy_no1', d);

  // ---------- 7. MASTERY, MODES & CAREER (14 — academy_graduate handled externally) ----------
  if (isWin) grant('campaign_victor', d);
  if (career.runsWon >= 5) grant('serial_kingpin', d);
  if (isWin && (state.difficulty === 'hard' || state.difficulty === 'legendary')) {
    grant('hard_victor', d);
  }
  if (isWin && state.difficulty === 'legendary') grant('legendary_victor', d);
  if (opts.isPureIronman && (isWin || (!state.gameOver && d >= 90))) grant('pure_ironman_seal', d);
  if (isWin && state.difficulty === 'legendary' && opts.isPureIronman) {
    grant('legendary_ironman', d);
  }
  if (t.rank >= MAX_RANK || (isWin && state.difficulty === 'legendary')) {
    grant('shadow_sovereign_r10', d);
  }
  if (isWin && d <= 60) grant('speedrun_don', d);
  if (d >= 180) grant('centurion_survivor', d);
  if (d >= 365) grant('year_of_the_don', d);
  if (
    isWin &&
    state.victoryGoal &&
    state.victoryGoal !== 'open' &&
    state.victoryGoal !== 'custom'
  ) {
    grant('goal_specialist', d);
  }
  const totalDays = career.totalDaysPlayed ?? 0;
  if (opts.careerLevel >= 10 || totalDays >= 500) grant('career_veteran', d);
  if (opts.careerLevel >= 20 || totalDays >= 1000) grant('immortal_ledger', d);

  // ---------- 8. SECRET CHALLENGES (10) ----------
  if (t.uwApexHonor) grant('secret_untouchable_apex', d);
  if (t.uwApexInfamy) grant('secret_infamous_apex', d);
  if (isWin && (t.arrests >= 1 || t.timesCollected >= 1)) grant('secret_comeback_don', d);
  if (isWin && !t.everUsedLoanShark) {
    grant('secret_no_loan_shark', d);
  }
  if ((state.dirtyCash || 0) >= 250_000 && !t.everLaundered) {
    grant('secret_pure_dirty', d);
  }
  if (t.visitedCitiesCount >= 12) grant('secret_world_traveler', d);
  if (t.ledgerKinds.has('trial_acquittal') || t.ledgerKinds.has('trial_police_acquittal')) {
    grant('secret_courtroom_miracle', d);
  }
  if (t.nw >= 2_000_000 && t.totalGangMembers <= 5) grant('secret_lone_wolf', d);
  if (t.hasPeaceSettlement && (isWin || (!state.gameOver && d >= 90))) grant('secret_peacemaker', d);
  if (isWin && !t.identified && t.arrests === 0) grant('secret_ghost_victory', d);

  // --- v6.4.0 Expansion Evaluation (+40 Achievements) ---
  // Economy (Bank 2.1)
  if (t.hasSwissLombard) grant('swiss_lombard_lord', d);
  if (t.maxLoanRatePct >= 200) grant('predatory_shark_200', d);
  if (t.ledgerKinds.has('player_loan_enlist') || t.ledgerKinds.has('loan_debt_enlist')) grant('debt_enlist_recruiter', d);
  if (t.creditScore >= 800) grant('aaa_credit_king', d);
  if (t.ledgerKinds.has('player_loan_issue') || t.ledgerKinds.has('lending_deal_funded') || t.activeLendingCount >= 1) grant('deal_board_closer', d);

  // Market (Market 4.0)
  if (t.ledgerKinds.has('cut_product')) grant('street_cutter', d);
  if (t.ledgerKinds.has('stash_bust') || (t.stashCount >= 1 && state.heat >= 75 && d >= 10)) grant('stash_bust_survivor', d);
  if (t.hasTradePact) grant('trade_pact_profiteer', d);
  if (t.fleetMode === 'stealth' && t.bulkCompleted >= 1) grant('stealth_convoy_ghost', d);
  if (t.nw >= 5_000_000 && t.stashCount >= 3) grant('cut_and_flood', d);

  // Industry (Assets 4.0)
  if (t.maxAssetPurity >= 98) grant('lab_pure_99', d);
  if (t.ledgerKinds.has('asset_scrub')) grant('site_scrubber', d);
  if (t.ledgerKinds.has('asset_transfer_stash')) grant('direct_stash_pipeline', d);
  if (t.ledgerKinds.has('asset_liquidate')) grant('fire_sale_escape', d);
  if (t.hasPharmaAndCannabis) grant('dual_synergy_mogul', d);

  // Gang (Gang 4.0)
  if (t.hasFullSpecialists) grant('full_specialist_cabinet', d);
  if (t.gangLoyalty >= 90 && t.enforcersCount >= 10) grant('iron_morale_surge', d);
  if (t.cargoLevel >= 3 && (t.fleetMode === 'stealth' || t.fleetMode === 'overload')) grant('fleet_posture_master', d);
  if (t.hasArmorer) grant('armorer_workshop', d);
  if (t.hasMedic) grant('trauma_medic_corps', d);

  // Mafia (Mafia 4.1)
  if (t.hasRedWedding) grant('red_wedding_host', d);
  if (t.vassalCount >= 2 || t.ledgerKinds.has('buy_capo') || t.ledgerKinds.has('plot_subvert_vassal')) grant('vassal_poacher_plot', d);
  if (t.hasActivePlot) grant('shadow_plot_architect', d);
  if (t.hasBloodPact) grant('blood_pact_bloc', d);
  if (t.ledgerKinds.has('war_blood_penance') || t.ledgerKinds.has('warfare_penance_paid')) grant('oathbreaker_penance', d);
  if (t.ledgerKinds.has('mafia_family_extort') || t.ledgerKinds.has('council_extort')) grant('humiliate_extortion', d);

  // Law (Law 4.0)
  if (t.ledgerKinds.has('law_counter_sweep')) grant('wiretap_sweeper', d);
  if (t.ledgerKinds.has('trial_kompromat_blackmail')) grant('courtroom_blackmailer', d);
  if (t.ledgerKinds.has('trial_witness_intimidation')) grant('witness_silencer', d);
  if (t.ledgerKinds.has('trial_fall_guy')) grant('courtroom_fall_guy', d);
  if (t.cleanIdentityUses >= 1 || t.ledgerKinds.has('law_clean_identity')) grant('red_notice_crosser', d);
  if (t.hasCityLawBribe) grant('city_jurisdiction_patron', d);

  // Mastery
  if (t.nw >= 50_000_000 && t.maxAssetTier >= 4 && t.hasFullSpecialists && t.hasActiveFbiMole) {
    grant('grand_symmetry_titan', d);
  }
  if (t.visitedCitiesCount >= 16) grant('atlas_cartographer', d);
  if (opts.careerLevel >= 15) grant('career_dynasty_lv15', d);

  // Secret (+4)
  if (t.nw >= 1_000_000 && t.hasNoCoverGear && d >= 20) grant('secret_ashes_of_cover', d);
  if ((t.ledgerKinds.has('law_ia_sting') || t.ledgerKinds.has('asset_scrub_sting')) && d >= 30 && !state.gameOver) {
    grant('secret_ia_sting_survivor', d);
  }
  if (t.ledgerKinds.has('law_plant_rico')) grant('secret_rico_frame_master', d);
  if (t.activeTreatiesCount >= 3) grant('secret_diplomat_master', d);
}

/**
 * Computes live progress bars for numeric/milestone achievements.
 * Never reveals spoilers for locked secret achievements!
 */
export function computeAchievementProgress(
  achId: string,
  state?: GameState,
  academyCompletedCount: number = 0,
  actorId: string = 'player',
  career?: CareerSnapshotForAchievements
): AchievementProgressInfo | null {
  const def = ACHIEVEMENT_MAP[achId];
  if (def?.secret) return null;

  if (achId === 'academy_graduate') {
    const cur = Math.min(5, Math.max(0, academyCompletedCount));
    return {
      current: cur,
      target: 5,
      pct: Math.round((cur / 5) * 100),
      labelAr: `${cur}/5 فصول`,
      labelEn: `${cur}/5 chapters`,
    };
  }

  // Career-scoped progress bars work even from Main Menu!
  if (career) {
    if (achId === 'serial_kingpin') {
      const cur = Math.min(career.runsWon, 5);
      return {
        current: cur,
        target: 5,
        pct: Math.round((cur / 5) * 100),
        labelAr: `${cur}/5 انتصارات`,
        labelEn: `${cur}/5 victories`,
      };
    }
    if (achId === 'godfather_dynasty') {
      const cur = Math.min(career.godfatherWins, 3);
      return {
        current: cur,
        target: 3,
        pct: Math.round((cur / 3) * 100),
        labelAr: `${cur}/3 ولايات عرّاب`,
        labelEn: `${cur}/3 Godfather terms`,
      };
    }
    if (achId === 'career_veteran') {
      const days = Math.min(career.totalDaysPlayed ?? 0, 500);
      return {
        current: days,
        target: 500,
        pct: Math.round((days / 500) * 100),
        labelAr: `${days.toLocaleString('en-US')}/500 يوم`,
        labelEn: `${days.toLocaleString('en-US')}/500 days`,
      };
    }
    if (achId === 'immortal_ledger') {
      const days = Math.min(career.totalDaysPlayed ?? 0, 1000);
      return {
        current: days,
        target: 1000,
        pct: Math.round((days / 1000) * 100),
        labelAr: `${days.toLocaleString('en-US')}/1,000 يوم`,
        labelEn: `${days.toLocaleString('en-US')}/1,000 days`,
      };
    }
  }

  if (!state) return null;
  const t = collectTelemetry(state, actorId);

  const moneyBar = (cur: number, target: number, targetLabel: string): AchievementProgressInfo => ({
    current: Math.min(cur, target),
    target,
    pct: Math.min(100, Math.round((cur / target) * 100)),
    labelAr: `${formatMoney(cur)} / ${targetLabel}`,
    labelEn: `${formatMoney(cur)} / ${targetLabel}`,
  });

  const countBar = (
    cur: number,
    target: number,
    unitAr: string,
    unitEn: string
  ): AchievementProgressInfo => ({
    current: Math.min(cur, target),
    target,
    pct: Math.min(100, Math.round((cur / target) * 100)),
    labelAr: `${cur}/${target} ${unitAr}`,
    labelEn: `${cur}/${target} ${unitEn}`,
  });

  switch (achId) {
    case 'first_million':
      return moneyBar(t.nw, 1_000_000, '$1.00M');
    case 'ten_million_club':
      return moneyBar(t.nw, 10_000_000, '$10M');
    case 'billionaire_don':
      return moneyBar(t.nw, 100_000_000, '$100M');
    case 'black_billionaire':
      return moneyBar(t.nw, 1_000_000_000, '$1.00B');
    case 'clean_launderer':
      return moneyBar(t.cleanEquity, 500_000, '$500K');
    case 'clean_empire':
      return moneyBar(t.cleanEquity, 5_000_000, '$5.00M');
    case 'shadow_banker':
      return countBar(state.frontLevel + 1, 6, 'مستوى واجهة', 'Front Lv.');
    case 'bond_baron':
      return moneyBar(Math.max(t.totalBankYield, Math.round(t.offshore * 0.4)), 100_000, '$100K');
    case 'passive_tycoon':
      return moneyBar(t.totalPassiveIncome, 1_000_000, '$1.00M');
    case 'lending_syndicate':
      return countBar(t.activeLendingCount, 3, 'عقود إقراض', 'active loans');
    case 'trade_shark':
      return moneyBar(t.totalRealizedProfit, 250_000, '$250K');
    case 'market_whale':
      return moneyBar(t.totalRealizedProfit, 5_000_000, '$5.00M');
    case 'trade_titan':
      return moneyBar(t.totalTradeRevenue, 25_000_000, '$25M');
    case 'triple_monopoly':
      return countBar(t.monopolyCount, 3, 'أسواق محتكرة', 'monopolies');
    case 'continental_cartel':
      return countBar(t.monopolyCount, 6, 'أسواق محتكرة', 'monopolies');
    case 'drought_architect':
      return countBar(Math.round(t.playerMaxThirst), 80, '% عطش', '% thirst');
    case 'stash_network':
      return countBar(t.stashCount, 4, 'مدن', 'cities');
    case 'global_warehouse':
      return countBar(t.stashCount, 8, 'مدن', 'cities');
    case 'precursor_dealer':
      return countBar(t.precursors, 25, 'برميل', 'drums');
    case 'bulk_magnate':
      return countBar(t.bulkCompleted, 5, 'عقود', 'contracts');
    case 'maritime_armada':
      return countBar(t.bulkCompleted, 15, 'عقد Bulk', 'Bulk contracts');
    case 'industrial_baron':
      return countBar(t.assetsCount, 2, 'منشآت', 'facilities');
    case 'factory_network':
      return countBar(t.assetsCount, 4, 'منشآت', 'facilities');
    case 'full_portfolio_mfg':
      return countBar(t.assetsCount, 6, 'منشآت', 'facilities');
    case 'tier4_apex_lab':
      return countBar(t.maxAssetTier, 4, 'فئة مصنع', 'Tier');
    case 'pure_chemist':
      return countBar(Math.round(t.maxAssetPurity), 95, '% نقاء', '% purity');
    case 'battle_hardened':
      return countBar(t.firefightsWon, 10, 'اشتباك', 'wins');
    case 'war_machine':
      return countBar(t.firefightsWon, 25, 'اشتباك', 'wins');
    case 'flawless_commander':
      return countBar(t.firefightsLost === 0 ? t.firefightsWon : 0, 10, 'فوز بلا هزيمة', 'flawless wins');
    case 'armory_master':
      return countBar(t.armoryLevel + 1, 6, 'مستوى السلاح', 'Armory Lv.');
    case 'ammo_bunker':
      return countBar(t.ammoDepotLevel + 1, 6, 'مستوى الذخيرة', 'Depot Lv.');
    case 'rank_smuggler':
      return countBar(t.rank, 4, 'رتبة', 'Rank');
    case 'cartel_boss_rank':
      return countBar(t.rank, 7, 'رتبة', 'Rank');
    case 'rank_kingpin':
      return countBar(t.rank, 8, 'رتبة', 'Rank');
    case 'shadow_sovereign_r10':
      return countBar(t.rank, 10, 'رتبة', 'Rank');
    case 'empire_breaker':
      return countBar(t.playerEliminatedCount, 3, 'عائلات صفّيتها', 'eliminations');
    case 'offshore_shield':
      return moneyBar(t.offshore, 50_000, '$50K');
    case 'zurich_fortress':
      return moneyBar(t.offshore, 1_000_000, '$1.00M');
    case 'zurich_citadel':
      return moneyBar(t.offshore, 10_000_000, '$10M');
    case 'ghost_operator':
      return countBar(t.arrests === 0 ? t.rank : 0, 4, 'رتبة (0 اعتقال)', 'Rank (0 arrests)');
    case 'above_the_law':
      return countBar(t.arrests === 0 ? t.rank : 0, 8, 'رتبة (0 اعتقال)', 'Rank (0 arrests)');
    case 'double_agent_web':
      return countBar(t.activeMolesCount, 2, 'عملاء مخترَقين', 'active moles');
    case 'kompromat_vault':
      return countBar(t.leverageCount, 3, 'ملفات ابتزاز', 'leverage files');
    case 'dossier_arsonist':
      return countBar(t.dossierBurns, 3, 'طمس ملفات', 'dossier burns');
    case 'cold_case_ghost':
      return countBar(t.calmStreakDays, 15, 'يوم هدوء', 'calm days');
    case 'public_enemy_no1':
      return countBar(t.wantedPoints, 2000, 'نقطة مطلوبية', 'WP');
    case 'pure_ironman_seal':
      return countBar(state.day, 90, 'يوم', 'days');
    case 'centurion_survivor':
      return countBar(state.day, 180, 'يوم', 'days');
    case 'year_of_the_don':
      return countBar(state.day, 365, 'يوم', 'days');
    case 'aaa_credit_king':
      return countBar(t.creditScore, 800, 'نقطة ائتمان', 'Credit Score');
    case 'atlas_cartographer':
      return countBar(t.visitedCitiesCount, 16, 'مدينة', 'cities');
    case 'iron_morale_surge':
      return countBar(t.gangLoyalty >= 90 ? t.enforcersCount : 0, 10, 'مقاتل (ولاء 90%+)', 'fighters (90%+ Loy)');
    case 'lab_pure_99':
      return countBar(Math.round(t.maxAssetPurity), 99, '% نقاء', '% pure');
    case 'vassal_poacher_plot':
      return countBar(t.vassalCount, 2, 'تابعين', 'vassals');
    default:
      return null;
  }
}
