export type Lang = 'ar' | 'en';

export type DurationMode = '30d' | '90d' | '180d' | '1y' | '5y' | '10y' | 'endless';

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'legendary';

export type GameMode = 'tycoon' | 'domination';

export type VictoryGoalId =
  | 'open'
  | 'net_worth'
  | 'rank_apex'
  | 'monopoly_king'
  | 'godfather_hegemon'
  | 'custom';

export interface CustomVictoryConfig {
  /** Target Net Worth ($0 = disabled) */
  netWorthTarget: number;
  /** If true, a rival Don reaching netWorthTarget first defeats you */
  rivalsRace: boolean;
  /** Target Syndicate Rank (0 = disabled, 3..10 = active) */
  rankTarget: number;
  /** Target Local Monopolies >= 75% (0 = disabled, 1..12 = active) */
  monopoliesTarget: number;
  /** Target Category Locks (0 = disabled, 1..5 = active) */
  categoryLocksTarget: number;
  /** Target Offshore Vault Balance ($0 = disabled) */
  offshoreTarget: number;
  /** Must hold the Godfather Chair to claim victory */
  requireGodfather: boolean;
  /** Must hold $0 Debt to claim victory */
  requireDebtFree: boolean;
}

export type CommodityCategory =
  | 'cannabis'
  | 'pharma'
  | 'hallucinogens'
  | 'stimulants'
  | 'depressants';

export interface Commodity {
  id: string;
  nameEn: string;
  nameAr: string;
  category: CommodityCategory;
  basePrice: number;
  weight: number;
  heatFactor: number;
  customsFactor: number;
  volatility: number;
  descAr: string;
  descEn: string;
}

export type CityType =
  | 'local'
  | 'source'
  | 'luxury'
  | 'hub'
  | 'haven'
  | 'underworld';

export interface CityTraits {
  badgeAr: string;
  badgeEn: string;
  offshoreFeeDelta?: number;      // e.g. -0.02 in Dubai / Zurich / Cayman (min 2% wire fee)
  offshoreWithdrawDelta?: number; // e.g. -0.02 in Cayman (0% offshore repatriation!)
  launderCapMult?: number;        // e.g. 1.40 in Zurich, 1.25 in Cayman
  launderSuspMult?: number;       // e.g. 1.20 in London (+20% launder suspicion pressure)
  suspicionDecayMult?: number;    // e.g. 2.0 in Zurich (2x daily suspicion cooling)
  auditFineMult?: number;         // e.g. 1.35 in Zurich (harsher audit fine if caught)
  weaponBuyDiscount?: number;     // e.g. 0.15 in Marseille & Juarez (-15% weapons & ammo)
  weaponSellRate?: number;        // e.g. 0.65 in Marseille, 0.60 in Juarez (vs 55%)
  weaponRepairDiscount?: number;  // e.g. 0.25 in Juarez (-25% gun maintenance cost)
  bribeCostMult?: number;         // e.g. 0.80 in Istanbul (-20% customs bribe cost)
  routeHeatGainMult?: number;     // e.g. 1.35 in Istanbul (+35% route heat build)
  heatDecayBonus?: number;        // e.g. 1.5 in Marseille, 1.0 in Juarez
  volatilityMult?: number;        // e.g. 1.35 in Las Vegas (wilder daily swings)
  heavyAirportPenalty?: boolean;  // true for Schiphol & Hong Kong (>120w +16% customs)
}

export type MapEventKind =
  | 'festival_boom'
  | 'customs_strike'
  | 'dea_crackdown'
  | 'port_surplus'
  | 'shadow_amnesty';

export interface GlobalMapEvent {
  id: string;
  cityId: string;
  kind: MapEventKind;
  commodities?: string[];
  titleAr: string;
  titleEn: string;
  effectAr: string;
  effectEn: string;
  expiresDay: number;
}

export interface City {
  id: string;
  nameEn: string;
  nameAr: string;
  regionAr: string;
  regionEn: string;
  type: CityType;
  isInternational: boolean;
  travelCost: number;
  travelDays: number;
  basePriceMult: number;
  policeMult: number;
  customsBaseRisk: number;
  marketCapacity: number;
  specialties: Record<string, number>;
  prosAr: string;
  prosEn: string;
  consAr: string;
  consEn: string;
  unlockMinNetWorth: number;
  traits?: CityTraits;
}

export interface InventoryItem {
  qty: number;
  avgCost: number;
  purity?: number; // 1.00 = street standard, up to 1.38 = Tier 4 Syndicate quality
}

export interface CDAccount {
  id: string;
  principal: number;
  rate: number;
  termDays: number;
  startDay: number;
  maturityDay: number;
}

export interface BondHolding {
  id: string;
  kind: 'gov' | 'corp';
  principal: number;
  monthlyCouponRate: number;
  startDay: number;
  maturityDay: number;
  lastCouponDay: number;
}

export type FrontOperatingMode = 'legit' | 'balanced' | 'skim';

export type BankCreditLoanKind = 'front_credit' | 'swiss_lombard';

export interface BankCreditLoan {
  id: string;
  principal: number;
  remainingBalance: number;
  dailyRate: number;
  termDays: number;
  startDay: number;
  dueDay: number;
  defaulted: boolean;
  /** v6.0.0 Bank 2.0: Formal Legal Front Credit vs Offshore-backed Swiss Lombard Loan */
  kind?: BankCreditLoanKind;
  /** v6.0.0 Swiss Lombard: Locked Offshore collateral (cannot withdraw/spend/re-pledge until repaid) */
  pledgedOffshore?: number;
  /** v6.0.0 Auto-debit fallback: if Checking falls short at maturity, pull remainder from Clean Cash */
  autoCleanFallback?: boolean;
  /** v6.0.0 Refinance tracker (max 1 refinance per loan) */
  refinancedCount?: number;
}

export type BorrowerTierId = 'merchant' | 'broker' | 'crew' | 'cartel';
export type ExtortTier = 'light' | 'harsh' | 'humiliate';
export type FleetOperatingMode = 'stealth' | 'balanced' | 'overload';
export type AssetAutoDispatchMode = 'off' | 'stash' | 'cargo';

export type DefaultLoanAction =
  | 'enforce'
  | 'extend'
  | 'double_down'
  | 'enlist'
  | 'workout'
  | 'seize'
  | 'write_off';
export type LendingAccountId = 'dirty' | 'clean' | 'checking' | 'offshore';
export type LendingFundingSource = 'local' | 'offshore';
export type LendingStructure = 'bullet' | 'weekly_vig';
export type LendingCollateralType =
  | 'unsecured'
  | 'kompromat'
  | 'cargo_precursors'
  | 'enforcer_retainer';
export type LendingEntityKind = 'street' | 'rising_crew' | 'don';

export interface LendingDealOffer {
  id: string;
  borrowerTier: BorrowerTierId;
  entityKind: LendingEntityKind;
  entityId?: string;
  borrowerNameAr: string;
  borrowerNameEn: string;
  traitAr: string;
  traitEn: string;
  minAmount: number;
  maxAmount: number;
  recommendedRate: number;
  recommendedTerm: number;
  baseRiskDelta: number;
  collateralHint: LendingCollateralType;
  expiresDay: number;
}

export interface SyndicateDebtLoan {
  id: string;
  lenderDonId: string;
  lenderNameAr: string;
  lenderNameEn: string;
  principal: number;
  remainingBalance: number;
  dailyRate: number;
  termDays: number;
  startDay: number;
  dueDay: number;
  defaulted: boolean;
}

export interface PawnBridgeLoan {
  id: string;
  cityId: string;
  commodityId: string;
  pledgedQty: number;
  pledgedAvgCost: number;
  pledgedPurity: number;
  principal: number;
  totalDue: number;
  startDay: number;
  dueDay: number;
}

export interface PlayerLoanContract {
  id: string;
  borrowerTier: BorrowerTierId;
  borrowerNameAr: string;
  borrowerNameEn: string;
  principal: number;
  interestRate: number;
  totalDue: number;
  termDays: number;
  startDay: number;
  dueDay: number;
  defaultRiskPct: number;
  status: 'active' | 'defaulted';
  extensionsUsed: number;
  /** Loan Shark Desk 2.0: Player-chosen destination account for loan repayments */
  repaymentDest?: LendingAccountId;
  /** Loan Shark Desk 2.0: Funding pool used to issue principal ('local' = Dirty->Clean->Checking, or 'offshore') */
  fundingSource?: LendingFundingSource;
  /** v6.0.0 Lending 2.0: Bullet maturity vs Weekly Vig payments */
  structure?: LendingStructure;
  /** v6.0.0 Lending 2.0: Enforceable collateral clause */
  collateralType?: LendingCollateralType;
  /** v6.0.0 Optional enforcers assigned to lower default risk */
  retainerFighters?: number;
  /** v6.0.0 World-entity borrower link (Street / Rising Crew / AI Don) */
  entityKind?: LendingEntityKind;
  entityId?: string;
  lastVigPaidDay?: number;
}

export interface BankState {
  checking: number;
  offshore: number;
  offshoreUnlocked: boolean;
  lastOffshoreInterestDay?: number;
  /** Legacy save compatibility only (CDs & Bonds retired in v6.0.0) */
  cds: CDAccount[];
  bonds: BondHolding[];
  /** Custom formal Bank Credit Line & Swiss Lombard loans */
  creditLoans?: BankCreditLoan[];
  /** Unpaid defaulted bank credit balance (blocks new credit & garnishes Checking) */
  bankLienAmount?: number;
  /** Active/defaulted player-issued underworld Loan Shark contracts */
  lendingContracts?: PlayerLoanContract[];
  /** v6.0.0 Dynamic Formal Credit Score (300..850, default 620) */
  creditScore?: number;
  /** v6.0.0 Swiss Lombard locked offshore collateral (cannot be withdrawn/spent/re-pledged) */
  offshorePledged?: number;
  /** v6.0.0 Credit bureau track record */
  creditHistory?: { repaidOnTime: number; defaults: number };
  /** v6.0.0 Inspectable Underworld Lending Deal Board (refreshes every 3d) */
  lendingDeals?: LendingDealOffer[];
  lendingDealsRefreshedDay?: number;
  /** v6.0.0 Active Dirty Cash loans borrowed from Allied/Friendly AI Dons */
  syndicateLoans?: SyndicateDebtLoan[];
  /** v6.0.0 Active Stash/Inventory Pawn Bridge Loan */
  pawnLoan?: PawnBridgeLoan | null;
}

// === Cartel War Economy: Hierarchical Ranks, Armory & Ammo Depot ===
export type CombatRankId = 'soldiers' | 'sicarios' | 'militia' | 'specops';

export type RunnerRankId = 'mules' | 'couriers' | 'lieutenants' | 'capos';

export type WeaponId =
  | 'pistol_9mm'
  | 'shotgun_tac'
  | 'smg_mp5'
  | 'rifle_ak'
  | 'sniper_50'
  | 'hmg_m2'
  | 'rpg_7';

export interface WeaponStock {
  qty: number; // Guns stored in Armory
  ammo: number; // Magazines / shells / rockets stored in Ammo Depot
  condition: number; // 0..100% average maintenance quality
}

export interface GangState {
  // Synced totals kept for full backward compatibility across engine/assets/market
  runners: number;
  enforcers: number;
  runnerTier: number; // 1 to 4 (Distribution Division Doctrine)
  enforcerTier: number; // 1 to 4 (Paramilitary Division Doctrine)
  hasDriver: boolean;
  hasLawyer: boolean;
  /** v6.1.0 Gang 4.0: Dedicated Arsenal Specialist (-30% wear, -25% repair/ammo, anti-jam) */
  hasArmorer?: boolean;
  /** v6.1.0 Gang 4.0: Trauma Surgeon (-35% combat casualties & -35% post-fight loyalty drop) */
  hasMedic?: boolean;
  loyalty: number;
  lightWeapons: number;
  mediumWeapons: number;
  heavyWeapons: number;
  hasSafeHouse: boolean;
  hasFakePassport: boolean;
  hasEscapeVehicle: boolean;

  // Hierarchical Syndicate Units & Infrastructure
  combatUnits?: Record<CombatRankId, number>;
  runnerUnits?: Record<RunnerRankId, number>;
  armoryLevel?: number; // 0 to 5 (Lv.1 to Lv.6)
  ammoDepotLevel?: number; // 0 to 5 (Lv.1 to Lv.6)
  arsenal?: Record<WeaponId, WeaponStock>;
}

export type AssetTypeId =
  | 'cannabis_estate'
  | 'pharma_diversion'
  | 'synthetic_lab'
  | 'poppy_complex'
  | 'cocaine_refinery'
  | 'fentanyl_microlab';

export type ProductionMethod =
  | 'dirty_dumping'
  | 'standard'
  | 'shell_cover'
  | 'overdrive';

export type InputContractType =
  | 'black_market'
  | 'standard'
  | 'shell_import';

export type ProductionPhysicsKind = 'agricultural' | 'chemical' | 'diversion';

export interface ProductionAsset {
  id: string;
  typeId: AssetTypeId;
  cityId: string;
  commodityId: string;
  tier: number; // 1 to 4
  method: ProductionMethod;
  methodCooldownUntil: number;
  inputContract: InputContractType;
  cycleProgress: number;
  retoolDaysLeft: number;
  storedQty: number;
  storedAvgCost: number;
  storedPurity: number;
  assetHeat: number; // 0 to 100
  garrison: number; // Total assigned Combat Units guarding this facility (synced sum of garrisonUnits)
  garrisonUnits?: Record<CombatRankId, number>; // Exact per-rank garrison breakdown
  mothballed: boolean;
  sealedDaysLeft: number; // > 0 if temporarily sealed after a raid
  investedCapEx: number; // Cumulative CapEx for 55% liquidation value
  ownerId?: string; // Actor-agnostic owner ('player', AI rival id, or online playerId)
  /** v6.2.0 Assets 4.0: Cloud Premium automatic output routing ('off' | 'stash' | 'cargo') */
  autoDispatch?: AssetAutoDispatchMode;
  /** v6.2.0 Assets 4.0: Cooldown day for Scrub Site / Inspector Bribe (-25% Asset Heat) */
  scrubCooldownUntil?: number;
}

export type MarketItemStatus = 'normal' | 'shortage' | 'crackdown' | 'surplus';

export interface MarketPriceEntry {
  price: number;
  prevPrice: number;
  saturation: number;
  thirst?: number; // 0 to 100 drought/scarcity meter
  trend: 'up' | 'down' | 'flat';
  stock: number;
  maxStock: number;
  demand: number;
  maxDemand: number;
  status: MarketItemStatus;
}

// === Living Economy (Golden Architecture) ===
export type CartelPricingPolicy = 'undercut' | 'balanced' | 'squeeze';

export interface MarketControlEntry {
  /** Actor-agnostic market share map (actorId -> 0..100, sum <= 100) */
  shares: Record<string, number>;
  /** Dominant controller (>= 50% share), or null if contested */
  controllerId: string | null;
}

export interface PhysicalSupplyProfile {
  /** 0.25 (Artisanal Baseline floor) to 1.45 (industrial boom) */
  supplyIndex: number;
  stockMult: number;
  priceMult: number;
  activeSites: number;
  disruptedSites: number;
}

export type WholesalePriceTier = 'undercut' | 'market' | 'premium';

export interface StashItemRules {
  /** Minimum net unit sell price required before Auto-Drip sells (undefined/0 = sell at any price) */
  dripMinPrice?: number;
  /** Target net unit sell price that triggers automated Peak Dump liquidation (undefined/0 = manual only) */
  autoPeakDumpPrice?: number;
  /** Units protected from regular Auto-Drip (Auto Peak Dump / manual Peak Dump / Withdraw can still use them) */
  reserveQty?: number;
  /** Agricultural safety net: ignore dripMinPrice/reserveQty and auto-sell if purity drops to <= 0.88x */
  spoilageGuard?: boolean;
}

export interface StashItem extends StashItemRules {
  qty: number;
  avgCost: number;
  purity: number;
  dripEnabled: boolean;
}

export interface CityStashHouse {
  cityId: string;
  level: number; // 1 to 3
  capacity: number; // weight units (350 -> 750 -> 1400)
  dailyUpkeep: number;
  items: Record<string, StashItem>;
  /** Heat Circuit Breaker: pause all automated Drip & Auto Peak Dump in this stash when player Heat >= this % */
  maxHeatPause?: number;
  ownerId?: string; // Actor-agnostic owner ('player', AI rival id, or online playerId)
}

export interface WholesaleListing {
  id: string;
  cityId: string;
  commodityId: string;
  sellerId: string; // 'player', online playerId, or rival id
  sellerNameAr: string;
  sellerNameEn: string;
  isHuman: boolean;
  qty: number;
  unitPrice: number;
  origAvgCost?: number;
  priceTier: WholesalePriceTier;
  purity: number;
  createdDay: number;
  expiresDay: number;
}

export interface RaidEncounter {
  agency: 'police' | 'fbi';
  severity: number;
  requiredFirepower: number;
  bribeCost: number;
  bribeChance: number;
  bailCost: number;
  escapeChance: number;
  firefightChance: number;
  reasonAr: string;
  reasonEn: string;
  // Dynamic proportional Fall Guy scaling
  fallGuyCost?: number;
  fallGuyCount?: number;
  fallGuyMinRank?: number; // 1 = any, 2 = mid+, 3 = senior officer (or fallback squad)
  fallGuyAltCount?: number; // Alternative mid-rank squad size for FBI if no senior officers
  fallGuyLoyaltyHit?: number;
  /** v6.0.0 Law 3.0: Active agency mole provides tactical raid advantage */
  hasMoleInside?: boolean;
  moleAgency?: LawAgencyId;
}

export interface LegalCase {
  agency: 'police' | 'fbi';
  caseStrength: number;
  bailCost: number;
  pleaFine: number;
  defenseLegalFee: number;
  acquittalChance: number;
  defenseWinChance: number;
  seizedCargoValue: number;
  seizedDirtyCash: number;
  reasonAr: string;
  reasonEn: string;
  /** v6.0.0 Law 3.0: Prevents double-spending Kompromat inside the same trial */
  kompromatUsed?: boolean;
  /** v6.0.3 Law 4.0: Prevents repeating Witness Intimidation inside the same trial */
  witnessIntimidated?: boolean;
  /** v6.0.3 Law 4.0: Prevents deploying multiple Courtroom Fall Guys in the same trial */
  fallGuyDeployed?: boolean;
}

export interface PagerMessage {
  id: string;
  day: number;
  type: 'info' | 'warn' | 'danger' | 'success' | 'rival';
  textAr: string;
  textEn: string;
}

export interface RivalState {
  name: string;
  cityId: string;
  netWorth: number;
  truceDaysLeft: number;
  lastActionAr: string;
  lastActionEn: string;
}

export type RivalArchetype =
  | 'whale'
  | 'ghost'
  | 'chemist'
  | 'smuggler'
  | 'enforcer'
  | 'snitch'
  | 'shark';

export interface CouncilRival {
  id: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  archetype: RivalArchetype;
  cityId: string;
  netWorth: number;
  influence: number;
  relation: number;
  bribedForElection: boolean;
  lastActionAr: string;
  lastActionEn: string;
  // Physical Market Maker metadata
  homeCityId?: string;
  specialtyCommodities?: string[];
  marketPower?: number; // Scales with difficulty
  disruptedDaysLeft?: number; // Halts supply convoys after FBI raid / sabotage
  /** v4.1.0 Diplomatic memory: true if player flipped on or FBI-tipped this Don */
  betrayedByPlayer?: boolean;
  /** v6.10.0 Grand Symmetry: Real multi-day transit tracking for AI Dons (zero 0-day teleporting) */
  inTransitDaysLeft?: number;
  inTransitDestCityId?: string;
}

export interface ElectionCandidate {
  id: string;
  nameAr: string;
  nameEn: string;
  isHuman: boolean;
  netWorth: number;
  influence: number;
}

export type GodfatherDecree =
  | 'market_tax'
  | 'fbi_tipoff'
  | 'bribe_precinct'
  | 'martial_law';

// === Phase 5 (DISORDER 2.0): Godfather Council 2.0 Expanded Decrees & Legitimacy ===
export type ExpandedCouncilDecreeKind =
  | 'market_embargo'
  | 'price_floor'
  | 'precursor_quota'
  | 'customs_corridor'
  | 'pax_mafiosa'
  | 'council_sanction';

export interface ActiveCouncilDecree {
  id: string;
  kind: ExpandedCouncilDecreeKind;
  issuedBy: string;
  issuedDay: number;
  expiresDay: number;
  cityId?: string;
  commodityId?: string;
  category?: CommodityCategory;
  targetRivalId?: string;
  titleAr: string;
  titleEn: string;
}

export interface ExpandedDecreePayload {
  cityId?: string;
  commodityId?: string;
  category?: CommodityCategory;
  targetRivalId?: string;
}

export type AutoVoteMode = 'manual' | 'self' | 'random';

// === Phase 2 (DISORDER 2.0): Actor-Agnostic Syndicate Entities & Rising Crews ===
export type SyndicateTier = 'don' | 'rising';

export interface SyndicateActor {
  id: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  archetype: RivalArchetype;
  tier: SyndicateTier;
  isHuman: boolean;
  cityId: string;
  homeCityId: string;
  specialtyCommodities: string[];
  cash: number;
  netWorth: number;
  firepower: number;
  enforcers: number;
  loyalty: number;
  underworldScore: number;
  influence: number;
  relation: number;
  bribedForElection: boolean;
  disruptedDaysLeft: number;
  assets: ProductionAsset[];
  bankruptDays: number;
  foundedDay: number;
  joinedCommissionDay?: number;
  /** 14-day Blood Law protection upon joining the Commission */
  commissionGraceUntilDay?: number;
  /** Patronage / Vassalage tracking ('player', another Don id, or null) */
  sponsorId?: string | null;
  sponsorLoyalty?: number;
  ambition?: number;
  tributeRate?: number;
  /** 15-day cooldown after a rejected Commission membership petition */
  nextPetitionDay?: number;
  /** v4.1.0 Strategic AI memory & expansion tracking */
  betrayedByPlayer?: boolean;
  lastExpandedDay?: number;
  aiStrategyTag?: 'economic' | 'militarist' | 'coalition' | 'shadow';
  /** v4.8.0 Grand Symmetry: Real Police Heat (0..100) & Institutional Wanted Points (0..2500) for AI Dons */
  heat?: number;
  wantedPoints?: number;
  /** v6.0.3 + v6.10.0 Law 4.0 Grand Symmetry: AI Don 4-Agency Case Files, Precinct Payroll & RICO cooldown */
  agencyCases?: { local_pd: number; fbi: number; customs_dea?: number; interpol?: number };
  precinctPayrollUntilDay?: number;
  ricoCooldownUntil?: number;
  lastActionAr: string;
  lastActionEn: string;
}

export interface FallenSyndicate {
  id: string;
  nameAr: string;
  nameEn: string;
  archetype: RivalArchetype;
  homeCityId: string;
  eliminatedDay: number;
  /** Actor who eliminated this syndicate ('player', an AI Don id, or 'bankruptcy') */
  eliminatorId?: string;
  reasonAr: string;
  reasonEn: string;
}

export interface CommissionPetition {
  id: string;
  crewId: string;
  crewNameAr: string;
  crewNameEn: string;
  proposedDay: number;
  expiresDay: number;
  requiredVotes: number;
  totalVoters: number;
  playerVote?: 'approve' | 'reject' | null;
}

// === Phase 4 (DISORDER 2.0): Cartel Warfare, Casus Belli & Rational Blood Feuds ===
export type FacilityRaidMode = 'smash_grab' | 'loot_burn' | 'capture_intact';

export type WarGoalKind =
  | 'turf_conquest'
  | 'forced_vassalage'
  | 'monopoly_break'
  | 'blood_vendetta';

export type TreatyTier = 'nap' | 'trade' | 'defensive' | 'blood';

export interface DiplomaticTreaty {
  id: string;
  tier: TreatyTier;
  actorA: string;
  actorB: string;
  startedDay: number;
  expiresDay: number;
  brokenBy?: string;
}

export type SecretPlotKind =
  | 'red_wedding'
  | 'subvert_vassal'
  | 'buy_capo'
  | 'secret_funding'
  | 'council_coup';

export interface SecretPlot {
  id: string;
  kind: SecretPlotKind;
  initiatorId: string;
  targetId: string;
  secondaryTargetId?: string;
  coConspirators?: string[];
  startedDay: number;
  readyDay: number;
  /** 0..100 probability the plot remains undetected */
  secrecyPct: number;
  fundedAmount?: number;
  exposed?: boolean;
}

export interface BloodVendetta {
  actorA: string;
  actorB: string;
  expiresDay: number;
  reasonAr?: string;
  reasonEn?: string;
}

export interface PendingVassalMutiny {
  vassalId: string;
  vassalNameAr: string;
  vassalNameEn: string;
  defectionTargetId?: string;
  defectionTargetNameAr?: string;
  defectionTargetNameEn?: string;
  issuedDay: number;
  buyoutCost: number;
}

export type RivalWarResponse = 'vendetta' | 'asymmetric' | 'concede';

export type MafiaAmbushKind =
  | 'hit_squad'
  | 'facility_siege'
  | 'stash_raid'
  | 'assassination_hit';

export type MafiaAmbushChoice =
  | 'fight'
  | 'escape'
  | 'pay_tribute'
  | 'bodyguard_cover';

export interface MafiaAmbushEncounter {
  id: string;
  kind: MafiaAmbushKind;
  attackerId: string;
  attackerNameAr: string;
  attackerNameEn: string;
  cityId: string;
  /** Optional targeted player asset ID for facility_siege */
  targetAssetId?: string;
  targetSiteNameAr?: string;
  targetSiteNameEn?: string;
  enemyFirepower: number;
  severity: number; // 1..10
  /** True when losing the shootout / failing escape can assassinate the Boss (Game Over!) */
  isLethal: boolean;
  /** True if triggered because the player entered or operated in the enemy Don's Hostile Turf */
  inHostileTurf: boolean;
  /** v5.0.0 Symmetric AI Tactical Approach chosen by the attacking Don */
  aiApproach?: StrikeApproach;
  /** v5.0.0 True when player's planted Cartel Mole warned ahead of time (-25% enemy FP, +15% escape) */
  moleCountered?: boolean;
  /** v5.3.0 Blood Ally Turf Overwatch: Allied Don operating in ambush city (+12% defense FP, +10% escape) */
  allySupportNameAr?: string;
  allySupportNameEn?: string;
  /** v5.3.0 Active War Stances & War Exhaustion combat modifiers reflected in live ambushes */
  attackerStance?: WarStance;
  defenderStance?: WarStance;
  attackerExhaustionPenaltyPct?: number;
  defenderExhaustionPenaltyPct?: number;
  fightWinChance: number; // 0..96
  escapeChance: number; // 8..88
  tributeCost: number;
  /** True if paying Blood Money also ends this Blood Feud */
  tributeEndsWar: boolean;
  bodyguardCountRequired: number;
  bodyguardLoyaltyHit: number;
  reasonAr: string;
  reasonEn: string;
}

export type WarClashKind =
  | 'raid'
  | 'burn'
  | 'ambush'
  | 'stronghold'
  | 'convoy'
  | 'proxy'
  | 'tribute'
  | 'truce'
  | 'reparations'
  | 'false_flag'
  | 'elimination';

export type WarStance = 'blockade' | 'guerrilla' | 'total_war';
export type AssassinationMode = 'direct' | 'remote';
export type StrikeApproach = 'surgical' | 'shock_awe' | 'inside_job' | 'false_flag';
export type StrikeRoe = 'abort_first_kia' | 'standard' | 'no_witnesses';
export type TaskForceScale = 'light' | 'balanced' | 'all_in';
export type PlannedStrikeType =
  | 'smash_grab'
  | 'loot_burn'
  | 'capture_intact'
  | 'turf_ambush'
  | 'convoy'
  | 'field_assassination';

export interface DonIntelRecord {
  donId: string;
  reconUntilDay: number;
  moleUntilDay: number;
  moleCodenameAr?: string;
  moleCodenameEn?: string;
  /** v6.0.0 Mafia 4.0: Cartel Mole Internal Exposure (0..100) */
  moleExposure?: number;
}

export interface ActiveWarIndemnity {
  id: string;
  payerId: string;
  receiverId: string;
  dailyAmount: number;
  expiresDay: number;
}

export interface NonAggressionPact {
  actorA: string;
  actorB: string;
  expiresDay: number;
}

export interface BloodAlliance {
  id: string;
  actorA: string;
  actorB: string;
  formedDay: number;
}

export interface CallToArmsRequest {
  id: string;
  allyId: string;
  allyNameAr: string;
  allyNameEn: string;
  targetEnemyId: string;
  targetNameAr: string;
  targetNameEn: string;
  issuedDay: number;
  expiresDay: number;
}

export interface RivalPeaceOffer {
  id: string;
  fromRivalId: string;
  fromNameAr: string;
  fromNameEn: string;
  offerCash: number;
  nonAggressionDays: number;
  issuedDay: number;
  expiresDay: number;
  reasonAr: string;
  reasonEn: string;
}

export interface CustomUltimatumPayload {
  targetRivalId: string;
  demandCash: number;
  demandTurfShare?: boolean;
  demandCouncilVote?: boolean;
  demandIndemnity?: boolean;
  demandReleaseVassalId?: string;
}

export interface PlannedStrikePayload {
  targetRivalId: string;
  strikeType: PlannedStrikeType;
  facilityId?: string;
  scale: TaskForceScale;
  approach: StrikeApproach;
  roe: StrikeRoe;
  frameRivalId?: string;
}

export interface PeaceTreatyPayload {
  targetRivalId: string;
  /** Positive = you demand cash from enemy; Negative = you pay cash to enemy */
  cashTransfer: number;
  /** Daily indemnity paid by enemy to you for 10 days (0..15000) */
  dailyIndemnity?: number;
  demandTurfShare?: boolean;
  demandCouncilVote?: boolean;
  demandReleaseVassalId?: string;
  /** v6.0.0 Mafia 4.0: Force defeated Don into Tributary Vassalage (+65 War Score) */
  demandForcedVassalage?: boolean;
  nonAggressionDays?: number;
}

export interface WarClashEvent {
  day: number;
  kind: WarClashKind;
  attackerId: string;
  defenderId: string;
  winnerId: string;
  cityId: string;
  casualtiesAttacker: number;
  casualtiesDefender: number;
  cashLooted: number;
  summaryAr: string;
  summaryEn: string;
}

export type WarArchiveOutcome =
  | 'victory_a'
  | 'victory_b'
  | 'stalemate'
  | 'truce'
  | 'reparations'
  | 'elimination';

export interface WarArchiveEntry {
  id: string;
  actorA: string;
  actorB: string;
  nameAAr: string;
  nameAEn: string;
  nameBAr: string;
  nameBEn: string;
  startedDay: number;
  endedDay: number;
  outcome: WarArchiveOutcome;
  winnerId: string | null;
  casualtiesA: number;
  casualtiesB: number;
  sitesBurnedA: number;
  sitesBurnedB: number;
  cashLootedA: number;
  cashLootedB: number;
  finalScoreA: number;
  summaryAr: string;
  summaryEn: string;
}

export interface CartelWar {
  id: string;
  actorA: string;
  actorB: string;
  startedDay: number;
  expiresDay: number;
  aggressorId: string;
  casualtiesA: number;
  casualtiesB: number;
  lastStrikeDay?: number;
  /** v4.5.0 War Theater 2.0 Live Combat Telemetry */
  battlesWonA?: number;
  battlesWonB?: number;
  sitesBurnedA?: number;
  sitesBurnedB?: number;
  cashLootedA?: number;
  cashLootedB?: number;
  /** Momentum score from actorA's perspective (-100 = actorB dominating .. +100 = actorA dominating) */
  warScoreA?: number;
  recentEvents?: WarClashEvent[];
  /** v4.7.0 War Depth: Active Stance & Exhaustion (0..100) for both sides */
  stanceA?: WarStance;
  stanceB?: WarStance;
  stanceChangedDayA?: number;
  stanceChangedDayB?: number;
  exhaustionA?: number;
  exhaustionB?: number;
  /** v6.0.0 Mafia 4.0: War Goal, Contested Frontline Cities & Pax Ceasefire Freeze */
  warGoal?: WarGoalKind;
  contestedCities?: string[];
  cityControlA?: Record<string, number>;
  lastClashDay?: number;
  frozenUntilDay?: number;
}

export interface CasusBelliRecord {
  id: string;
  victimId: string;
  againstId: string;
  reasonAr: string;
  reasonEn: string;
  createdDay: number;
  expiresDay: number;
  consumed: boolean;
}

export type UltimatumDemandKind =
  | 'cash_tribute'
  | 'market_concession'
  | 'election_pledge'
  | 'vassal_release';

export type UltimatumResponseChoice =
  | 'pay'
  | 'counter_offer'
  | 'call_bluff'
  | 'defy';

export interface RivalUltimatum {
  id: string;
  fromRivalId: string;
  fromNameAr: string;
  fromNameEn: string;
  cityId: string;
  demandCash: number;
  /** v5.4.0 Smart AI Ultimatum 2.0: Diverse demand kind (default 'cash_tribute') */
  demandKind?: UltimatumDemandKind;
  /** Commodity targeted for 'market_concession' */
  demandCommodityId?: string;
  /** Player vassal ID demanded to be freed for 'vassal_release' */
  demandVassalId?: string;
  demandVassalNameAr?: string;
  demandVassalNameEn?: string;
  /** True once player already attempted a 50% Counter-Offer on this ultimatum */
  counterAttempted?: boolean;
  issuedDay: number;
  deadlineDay: number;
  reasonAr: string;
  reasonEn: string;
}

export interface CartelWarfareState {
  activeWars: CartelWar[];
  grievances: CasusBelliRecord[];
  pendingUltimatum: RivalUltimatum | null;
  /** Cooldown day for kinetic raid operations (1 op per 2 days) */
  raidCooldownUntil: number;
  /** Automatic 15-day Commission Sanction when breaking Blood Law Grace Period */
  sanctionedUntilDay: number;
  /** Total syndicates eliminated across the atlas during this run (player + AI-vs-AI + bankruptcy) */
  eliminatedCount: number;
  /** Syndicates directly eliminated by the human player (strict attribution for Achievements) */
  playerEliminatedCount?: number;
  /** Archive of concluded wars (truce, reparations, expiry, or elimination) */
  warHistory?: WarArchiveEntry[];
  /** v4.6.0 Symmetric Warfare: Cooldown day for sending player War Ultimatums (10d) */
  ultimatumCooldownUntil?: number;
  /** v4.6.0 Symmetric Patronage: Cooldown day for Vassal Proxy Strikes & Poaching */
  proxyStrikeCooldownUntil?: number;
  /** v4.7.0 Relation-Driven Fog of War: Per-Don Recon & Cartel Mole intel records */
  donIntel?: Record<string, DonIntelRecord>;
  /** v4.7.0 Sit-Down Peace Treaties: Active daily war indemnities */
  indemnities?: ActiveWarIndemnity[];
  /** v4.7.0 Binding Non-Aggression Pacts signed via Sit-Down Peace Treaties */
  nonAggressionPacts?: NonAggressionPact[];
  /** v4.9.0 Exhausted AI Don proactive Sit-Down Peace Offer */
  pendingPeaceOffer?: RivalPeaceOffer | null;
  /** v4.9.0 City Warzone Escalation heat map (cityId -> 0..100) */
  cityWarzone?: Record<string, number>;
  /** v5.1.0 Bilateral Don-to-Don relations matrix (-100..+100) */
  donRelations?: Record<string, Record<string, number>>;
  /** v5.1.0 Formal Blood Alliances (max 2 per family, symmetric for player & AI Dons) */
  bloodAlliances?: BloodAlliance[];
  /** v5.1.0 Interactive Call to Arms from a Blood Ally under attack */
  pendingCallToArms?: CallToArmsRequest | null;
  /** v5.1.0 Oathbreaker penalty expiration day (after abandoning a Blood Ally or breaking alliance) */
  oathbreakerUntilDay?: number;
  /** v5.1.0 Dedicated Remote Assassination Contract cooldown day (5d) */
  assassinationCooldownUntil?: number;
  /** v5.1.0 Counter-Hit windows (donId -> expiresDay) granted when player survives an AI assassination attempt */
  counterHitUntil?: Record<string, number>;
  /** v6.0.0 Mafia 4.0: 4-Tier Diplomatic Treaties (NAP / Trade / Defensive / Blood) */
  treaties?: DiplomaticTreaty[];
  /** v6.0.0 Mafia 4.0: Active Secret Plots & Betrayal Conspiracies */
  activePlots?: SecretPlot[];
  /** v6.0.0 Mafia 4.0: Active Blood Vendettas (30d post-betrayal hatred) */
  bloodVendettas?: BloodVendetta[];
  /** v6.0.0 Mafia 4.0: Interactive Vassal Mutiny crisis prompt */
  pendingVassalMutiny?: PendingVassalMutiny | null;
  /** v6.0.0 Mafia 4.0: Bought Capos granting -40% enemy defense on next strike (donId -> expiresDay) */
  capoSabotageUntil?: Record<string, number>;
  /** v6.0.2 Mafia 4.1: Symmetric actor-to-actor intelligence matrix (observerId -> targetId -> intel) */
  intelMatrix?: Record<string, Record<string, DonIntelRecord>>;
  /** v6.0.2 Mafia 4.1: Symmetric Oathbreaker expiration day per actor (player synced with oathbreakerUntilDay) */
  oathbreakerByActor?: Record<string, number>;
}

export interface SyndicateWorldState {
  /** Normalized O(1) Commission Don actors keyed by actorId (MMO & 10+ player ready) */
  dons: Record<string, SyndicateActor>;
  /** Active street crews competing to satisfy Minimum Don Requirements */
  risingCrews: Record<string, SyndicateActor>;
  /** Compact read-only archive of eliminated/bankrupt syndicates (prevents roster bloat) */
  fallenSyndicates: FallenSyndicate[];
  /** Pending strict-majority (>50%) Commission admission vote */
  pendingPetition: CommissionPetition | null;
  /** IDs consumed from RESERVE_SYNDICATES */
  usedReserveIds: string[];
}

export interface PublicActorSummary {
  id: string;
  nameAr: string;
  nameEn: string;
  isHuman: boolean;
  tier: SyndicateTier;
  cityId: string;
  netWorth: number;
  firepower: number;
  enforcers: number;
  assetCount: number;
  underworldScore: number;
  influence: number;
  inCommissionGrace: boolean;
  sponsorId: string | null;
}

export interface CouncilState {
  godfatherId: string;
  godfatherNameAr: string;
  godfatherNameEn: string;
  nextElectionDay: number;
  electionInterval: number;
  decreeCooldownUntil: number;
  marketTaxActiveUntil: number;
  lastElectionSummaryAr: string;
  lastElectionSummaryEn: string;
  electionPending: boolean;
  candidates?: ElectionCandidate[];
  autoVoteMode?: AutoVoteMode;
  electionDeadlineTs?: number | null;
  /** Phase 5: Godfather Legitimacy (0..100). Falling <= 20 with 4+ hostile Dons triggers an Emergency Coup! */
  legitimacy?: number;
  /** Phase 5: Max 2 concurrent active Council 2.0 Decrees */
  activeDecrees?: ActiveCouncilDecree[];
}

export interface ReputationEvent {
  id: string;
  day: number;
  delta: number;
  reasonAr: string;
  reasonEn: string;
}

export interface ReputationState {
  rp: number;
  rank: number; // 1..10
  peakRank: number;
  tradeRpDay: number;
  tradeRpToday: number;
  milestones: string[];
  snitchUntilDay: number;
  eventSeq?: number;
  history: ReputationEvent[];
}

export interface LoanSharkState {
  loansTaken: number;       // Escalation tier while debt > 0 (resets to 0 when debt === 0)
  /** Permanent run-lifetime count of Loan Shark loans taken (never resets on payoff) */
  totalLoansTaken?: number;
  lastLoanDay: number;      // Day of last Loan Shark borrow (0 = never)
  collectorDueDay: number;  // Day when Debt Collectors strike if Loan Shark debt remains unpaid (0 = inactive)
  timesCollected: number;   // Historical collector visits
}

export type LedgerCategory = 'finance' | 'trade' | 'gang' | 'empire';

export type LedgerFactorUnit = '$' | '%' | 'x' | 'u' | 'd' | 'rp' | 'pts';

export interface LedgerFactor {
  /** Compact i18n key translated in UI to keep Socket.IO & Save payloads lightweight */
  code: string;
  /** Numeric value for this factor */
  val: number;
  /** Display unit */
  unit?: LedgerFactorUnit;
  /** Semantic color hint */
  tone?: 'pos' | 'neg' | 'warn' | 'info';
}

export interface LedgerEntry {
  id: string;
  day: number;
  category: LedgerCategory;
  kind: string;
  cityId?: string;
  titleAr: string;
  titleEn: string;
  detailAr?: string;
  detailEn?: string;
  cashDelta?: number;
  debtDelta?: number;
  profit?: number;
  itemId?: string;
  qty?: number;
  unitPrice?: number;
  severity?: 'neutral' | 'positive' | 'warn' | 'danger';
  /** Ledger v2: structured cause-and-effect factors & non-cash deltas (optional for legacy saves) */
  factors?: LedgerFactor[];
  heatDelta?: number;
  suspicionDelta?: number;
  loyaltyDelta?: number;
  rpDelta?: number;
}

export interface DailyLedgerSnapshot {
  day: number;
  cityId: string;
  layingLow?: boolean;
  inTransit?: boolean;
  dirtyCash: number;
  cleanCash: number;
  bankTotal: number;
  debt: number;
  netWorth: number;
  heat: number;
  suspicion: number;
  loyalty: number;
  rp: number;
  cashStart: number;
  cashEnd: number;
  cashDelta: number;
  netWorthStart: number;
  netWorthDelta: number;
  debtDelta: number;
  heatStart: number;
  heatDelta: number;
  suspicionDelta: number;
  loyaltyDelta: number;
  rpDelta: number;
  cashFactors: LedgerFactor[];
  heatFactors: LedgerFactor[];
  riskFlags?: string[];
}

export interface LedgerLifetimeStats {
  totalTradeRevenue: number;
  totalTradeCost: number;
  totalRealizedProfit: number;
  totalUpkeepPaid: number;
  totalTravelFares?: number;
  totalPassiveIncome: number;
  totalInterestAccrued: number;
  totalBankYield: number;
  totalLaunderFees: number;
  totalFinesAndBribes: number;
  totalLoansBorrowed: number;
  totalDebtPaid: number;
  totalCargoDumpedUnits: number;
  totalGangSpend: number;
  totalFightersLost: number;
  totalWeaponsLost: number;
  totalAmmoSpent: number;
  firefightsWon: number;
  firefightsLost: number;
}

export interface LedgerState {
  seq: number;
  entries: LedgerEntry[];
  stats: LedgerLifetimeStats;
  /** Ledger v2: compact day-by-day Opening->Closing bridge snapshots (max 90 days) */
  dailySnapshots?: DailyLedgerSnapshot[];
}

export interface HeatOpsState {
  layingLowDaysLeft: number;      // > 0 while hiding day-by-day in Safe House
  goDarkImmediateDropped?: number; // Exact instant Heat dropped when Go Dark started (ENG-21)
  goDarkCooldownUntil: number;    // Day when Go Dark is available again
  goDarkUseCount?: number;        // Repeat Go Dark uses within burnout window (anti-spam)
  lastGoDarkDay?: number;         // Last day Go Dark was activated
  dossierCooldownUntil: number;   // Day when Burn Dossier is available again
  dossierBurnCount: number;       // Recent burns within escalation window
  lastDossierBurnDay: number;     // Last day Burn Dossier was used
  scapegoatCooldownUntil: number; // Day when Preemptive Scapegoat is available again
}

// === 3-Pillar Security & Perception Architecture ===

export type WantedStars = 0 | 1 | 2 | 3 | 4 | 5;
export type LeverageTier = 1 | 2 | 3;
export type LawAgencyId = 'local_pd' | 'customs_dea' | 'fbi' | 'interpol';
export type LawPerkId = 'wiretap' | 'fixer' | 'iron_nerve';
export type BlackmailMode = 'expunge' | 'compromise';
export type MoleManageAction = 'cover_tracks' | 'cut_loose';

export interface LeverageFile {
  id: string;
  agency: LawAgencyId;
  tier: LeverageTier;
  acquiredDay: number;
  /** v6.0.0 Law 3.0: Intel shelf life (typically 40d from acquisition) */
  expiresDay?: number;
  labelAr: string;
  labelEn: string;
}

export interface AgencyWiretap {
  plantedDay: number;
  detected: boolean;
}

export interface IntimidatedAgencyRecord {
  untilDay: number;
  suppression: number;
}

export interface ActiveRaidTipoff {
  agency: 'police' | 'fbi';
  cityId: string;
  scheduledDay: number;
  moleCodenameAr?: string;
  moleCodenameEn?: string;
}

export interface CompromisedOfficial {
  agency: LawAgencyId;
  untilDay: number;
  strength: number; // 0.05..0.55 suppression factor
  /** Mole Network 2.0 Living Espionage telemetry (optional for legacy .blsave compatibility) */
  codenameAr?: string;
  codenameEn?: string;
  roleAr?: string;
  roleEn?: string;
  recruitedDay?: number;
  exposure?: number; // 0..100 Internal Affairs suspicion
  savesCount?: number; // Verified mathematical intercepts (raids/customs)
  favorCooldownUntil?: number;
  lastReportDay?: number;
  lastReportAr?: string;
  lastReportEn?: string;
}

export interface WantedState {
  /** Institutional Wanted Points (0..2500 escalating curve) -> derives 0★..5★ */
  points: number;
  /** Identification Gate: only true after arrest, FBI/DEA Case >= 50%, or repeated major violence */
  identified: boolean;
  /** Total times actually arrested */
  timesArrested: number;
  /** Consecutive calm days (Heat <= 20%) driving slow Cold-Case Decay */
  calmStreakDays: number;
  /** Temporary Post-Firefight tactical Heat floor (0 when calm; clears in 2-3 days) */
  aftermathFloor: number;
  /** Remaining days on temporary Post-Firefight Aftermath floor */
  aftermathDaysLeft: number;
  /** Collected Kompromat/Blackmail files for Law Enforcement Hub */
  leverageFiles: LeverageFile[];
  /** Currently compromised officials (true recruited moles) suppressing agency pressure */
  compromisedOfficials: CompromisedOfficial[];
  /** Law Enforcement Perks (Phase 2 / Law 3.0) */
  hasWiretapNetwork?: boolean;
  hasMediaFixer?: boolean;
  hasIronNerve?: boolean;
  /** Countermeasure Cooldowns (Phase 2) */
  intelCooldownUntil?: number;
  blackmailCooldownUntil?: number;
  threatCooldownUntil?: number;
  /** Mole Network 2.0: Active Customs & DEA backdoor corridor expiry day */
  moleCustomsCorridorUntilDay?: number;
  /** v6.0.0 Law 3.0: Independent 0..100 active case file progress per agency */
  agencyCases?: Record<LawAgencyId, number>;
  /** v6.0.0 Law 3.0: Active federal/agency wiretaps planted on player ops */
  activeWiretaps?: Partial<Record<LawAgencyId, AgencyWiretap>>;
  /** v6.0.0 Law 3.0: Temporary Direct-Threat intimidation windows (strictly separated from real Moles!) */
  intimidatedAgencies?: Partial<Record<LawAgencyId, IntimidatedAgencyRecord>>;
  /** v6.0.0 Law 3.0: Local PD Precinct Payroll active expiry day */
  precinctPayrollUntilDay?: number;
  /** v6.0.0 Law 3.0: Customs/DEA Port Authority Greenlane active expiry day */
  portGreenlaneUntilDay?: number;
  /** v6.0.0 Law 3.0: Interpol Clean Identity remaining Red-Notice border crossings */
  cleanIdentityCharges?: number;
  /** v6.0.0 Law 3.0: Historical count of Clean Identity / Witness Purge operations */
  cleanIdentityUses?: number;
  /** v6.0.0 Law 3.0: 1-day advance mole tip-off of an incoming raid */
  activeRaidTipoff?: ActiveRaidTipoff | null;
  /** v6.0.0 Law 3.0: Cooldown for jurisdiction-specific agency operations */
  agencyOpCooldownUntil?: number;
  /** v6.0.0 Law 3.0: Cooldown for planting RICO evidence on a rival Don */
  plantEvidenceCooldownUntil?: number;
  /** v6.0.3 Law 4.0: City-scoped Precinct Payroll expiry map (cityId -> untilDay) */
  precinctPayrollByCity?: Record<string, number>;
  /** v6.0.3 Law 4.0: City-scoped Port Greenlane expiry map (cityId -> untilDay) */
  portGreenlaneByCity?: Record<string, number>;
  /** v6.0.3 Law 4.0: Dedicated 15-day cooldown for Identity & Witness Purge */
  identityPurgeCooldownUntil?: number;
}

export type UnderworldAlignmentTier =
  | 'infamy_5'
  | 'infamy_4'
  | 'infamy_3'
  | 'infamy_2'
  | 'infamy_1'
  | 'neutral'
  | 'honor_1'
  | 'honor_2'
  | 'honor_3'
  | 'honor_4'
  | 'honor_5';

export interface UnderworldRepEvent {
  id: string;
  day: number;
  delta: number;
  reasonAr: string;
  reasonEn: string;
}

export interface UnderworldRepState {
  /** Bipolar underworld standing: -1500 (The Infamous) to 0 (Unmarked) to +1500 (The Untouchable) */
  score: number;
  eventSeq?: number;
  history: UnderworldRepEvent[];
  /** Cooldown day for Underworld Tribute / Blood Statement washing */
  washCooldownUntil?: number;
  /** Cooldown day for direct Mafia Family diplomacy (Gift / Extort) */
  familyActionCooldownUntil?: number;
}

// === Phase 3: Cartel Bulk Market (Container Tenders & Armed Convoys) ===

export type BulkTenderKind = 'buy_container' | 'sell_contract';

export interface BulkTender {
  id: string;
  kind: BulkTenderKind;
  commodityId: string;
  cityId: string;
  qty: number;
  unitPrice: number;
  vipOnly: boolean;
  minRank: number;
  recommendedEscortFp: number;
  baseRiskPct: number;
  expiresDay: number;
  sponsorNameAr: string;
  sponsorNameEn: string;
}

export type GlobalBulkOrderSide = 'sell' | 'buy';

export interface GlobalBulkListing {
  id: string;
  originCityId: string;
  commodityId: string;
  sellerId: string;
  sellerNameAr: string;
  sellerNameEn: string;
  isHuman: boolean;
  /** Cartel Bulk 2.0: 'sell' (default for legacy saves) or 'buy' (Escrow-backed Buy Order) */
  side?: GlobalBulkOrderSide;
  qty: number;
  unitPrice: number;
  origAvgCost?: number;
  /** Locked escrow cash for Buy Orders (refunded 100% upon Cancel or Expiry) */
  escrowCash?: number;
  /** True when posted with explicit custom dollar pricing */
  customPrice?: boolean;
  priceTier: WholesalePriceTier;
  purity: number;
  useEscort: boolean;
  escortFeePaid: number;
  lockedRiskPct: number;
  createdDay: number;
  expiresDay: number;
}

export interface BulkMarketState {
  tenders: BulkTender[];
  /** Supply-and-demand Global Cartel Bulk listings (5d board, zero instant money-printer) */
  globalListings?: GlobalBulkListing[];
  lastRefreshDay: number;
  completedCount: number;
  /** Anti-exploit cooldown for manual broker refresh (2d) */
  manualRefreshCooldownUntil?: number;
  /** Anti-exploit daily bulk contract quota tracking (max 2/day) */
  dailyExecutedDay?: number;
  dailyExecutedCount?: number;
}

export interface GameState {
  seed: number;
  prngState: number;
  day: number;
  maxDays: number | null;
  durationMode: DurationMode;
  difficulty: DifficultyLevel;
  gameMode?: GameMode;
  victoryGoal?: VictoryGoalId;
  customVictory?: CustomVictoryConfig;
  cityId: string;

  dirtyCash: number;
  cleanCash: number;
  debt: number;
  debtInterestRate: number;

  heat: number;
  suspicion: number;
  launderedToday: number;
  bankDepositedToday?: number;
  bankWithdrawnToday?: number;
  offshoreWithdrawnToday?: number;
  /** Units bought from street/hoarded today (prevents same-day street-to-Bulk export flip & Squeeze flip) */
  streetBoughtToday?: Record<string, number>;
  /** Cities where the player executed a Squeeze sale today (prevents toggling back to balanced before day-end to dodge scrutiny) */
  squeezeUsedCitiesToday?: Record<string, true>;
  /** Set true when laundering occurred under Skim mode today (prevents toggling to Legit before day-end to dodge Skim suspicion) */
  frontSkimUsedToday?: boolean;
  hustledToday: boolean;
  raidImmunityUntilDay?: number;
  policeRaidImmunityUntilDay?: number;

  frontLevel: number;
  /** Legal Front operating posture: legit (safe/cool), balanced, or skim (+35% cap, +60% income, +2.5% susp/d) */
  frontMode?: FrontOperatingMode;
  cargoLevel: number;
  /** v6.1.0 Gang 4.0: Cargo Fleet tactical posture ('stealth' | 'balanced' | 'overload') */
  fleetMode?: FleetOperatingMode;

  inventory: Record<string, InventoryItem>;
  saturation: Record<string, Record<string, number>>;
  /** v6.10.0 Persistent City Shelf Depletion Memory (cityId -> commodityId -> 0..0.92; refills ~20%/day) */
  supplyDepletion?: Record<string, Record<string, number>>;
  thirst?: Record<string, Record<string, number>>; // cityId -> commodityId -> 0..100
  routeHeat: Record<string, number>;
  prices: Record<string, MarketPriceEntry>;

  // Living Economy State
  stashHouses?: Record<string, CityStashHouse>;
  wholesaleListings?: WholesaleListing[];
  cartelPolicy?: CartelPricingPolicy;
  /** Per-city policy override so you can Undercut in one hub while Squeezing a Monopoly in another */
  cityCartelPolicies?: Record<string, CartelPricingPolicy>;
  /** Actor-agnostic City x Commodity Market Share & Monopoly control (cityId -> commodityId -> entry) */
  marketControl?: Record<string, Record<string, MarketControlEntry>>;
  precursors?: number; // Chemical precursor drums for synthetic/refinery labs

  bank: BankState;
  gang: GangState;
  assets: ProductionAsset[];
  rival: RivalState;
  rivals: CouncilRival[];
  syndicateWorld?: SyndicateWorldState;
  warfare?: CartelWarfareState;
  council: CouncilState;
  reputation?: ReputationState;
  loanShark?: LoanSharkState;
  ledger?: LedgerState;
  heatOps?: HeatOpsState;
  wanted?: WantedState;
  underworldRep?: UnderworldRepState;
  bulkMarket?: BulkMarketState;
  mapEvents?: GlobalMapEvent[];

  activeRaid: RaidEncounter | null;
  activeTrial: LegalCase | null;
  /** v4.2.0 Live Cartel War Hit-Squad / Facility Siege / Stash Raid / Assassination Crisis Modal */
  activeMafiaAmbush?: MafiaAmbushEncounter | null;
  /** Persistent Pure Ironman guard (BL-20): survives autosave, manual save & reload. */
  rewindEverUsed?: boolean;
  /** v4.3.0 Offline Spectator Mode (AI-vs-AI World Simulator & Post-Defeat Observer) */
  spectatorMode?: boolean;
  spectatorReason?: 'standalone' | 'post_defeat';
  spectatorStartedDay?: number;
  gameOver: boolean;
  victory: boolean;
  endReasonAr: string;
  endReasonEn: string;

  logSeq: number;
  pagerLog: PagerMessage[];
}