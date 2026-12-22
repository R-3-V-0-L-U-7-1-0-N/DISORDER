import { FRONT_UPGRADES } from '../data/upgrades';
import { getPlayerHeatFloor } from './heatOps';
import { computeElasticWealthCost, getLawPressureMultiplier } from './elasticEconomics';
import { recordLedger } from './ledger';
import { computeLocalCombatUnits, computeSyndicateThreatPower } from './localForce';
import {
  clamp,
  formatUsd,
  getDifficultyConfig,
  isActionCrisisLocked,
  roundTo,
  safeFinite,
  safeNonNeg,
  safeNonNegInt,
} from './mathGuards';
import { nextRand } from './prng';
import {
  AgencyCaseStage,
  AgencyCaseStageInfo,
  LAW_OPS3_CONFIG,
  acquireCleanIdentity,
  activatePortGreenlane,
  activatePrecinctPayroll,
  executeIdentityPurge,
  getActiveWiretapsCount,
  getAgencyCaseStage,
  getDetectedWiretaps,
  getLawOpCost,
  getLawOpStingRisk,
  isPortGreenlaneActive,
  isPrecinctPayrollActive,
  plantRicoEvidenceOnRival,
  runCounterSurveillanceSweep,
} from './lawOps3';
import { normalizeReputationState } from './reputation';
import {
  BlackmailMode,
  CompromisedOfficial,
  GameState,
  LawAgencyId,
  LawPerkId,
  LeverageFile,
  LeverageTier,
  MoleManageAction,
  PagerMessage,
  WantedStars,
  WantedState,
} from './types';
import { getPlayerUnderworldAlignment, shiftUnderworldRep } from './underworld';

export {
  LAW_OPS3_CONFIG,
  acquireCleanIdentity,
  activatePortGreenlane,
  activatePrecinctPayroll,
  executeIdentityPurge,
  getActiveWiretapsCount,
  getAgencyCaseStage,
  getDetectedWiretaps,
  getLawOpCost,
  getLawOpStingRisk,
  isPortGreenlaneActive,
  isPrecinctPayrollActive,
  plantRicoEvidenceOnRival,
  runCounterSurveillanceSweep,
};
export type { AgencyCaseStage, AgencyCaseStageInfo };

export const DIRECT_THREAT_ALLOWED_AGENCIES = new Set<LawAgencyId>(['local_pd', 'customs_dea']);

/**
 * Escalating Non-Linear Wanted Points Curve (0..2,500 WP):
 *   0★ -> 1★:   100 WP (+100)
 *   1★ -> 2★:   300 WP (+200)
 *   2★ -> 3★:   650 WP (+350)
 *   3★ -> 4★: 1,200 WP (+550)
 *   4★ -> 5★: 2,000 WP (+800)  |  Max Cap: 2,500 WP
 */
export const WANTED_MAX_POINTS = 2500;
/** Ghost Cap: While unidentified (never actually arrested), unlinked intel cannot exceed 1★ (299 WP). */
export const UNIDENTIFIED_WP_CAP = 299;
export const WANTED_STAR_THRESHOLDS: readonly number[] = [0, 100, 300, 650, 1200, 2000];

export const WANTED_CONFIG = {
  calmHeatThreshold: 20,
  coldCaseStartDays: 7,
  coldCaseBaseDailyDecay: 6,
  coldCaseLawyerMult: 2.0,
  aftermathPoliceFloor: 18,
  aftermathPoliceDays: 2,
  aftermathFbiFloor: 25,
  aftermathFbiDays: 3,
  aftermathMaxFloor: 40,
  aftermathMinDecayFloor: 10,
  aftermathDecayFactor: 0.7,
  godfatherWpShieldPct: 0.2,
  dossierWantedReduction: 220,
  scapegoatWantedReduction: 260,
  intelCooldownDays: 3,
  intelWiretapCooldownDays: 2,
  blackmailCooldownDays: 3,
  threatCooldownDays: 3,
  threatUnprovokedExtraCd: 4,
  compromiseDurationDays: 18,
  maxLeverageFiles: 12,
  maxCompromisedOfficials: 8,
  minAgencySuppression: 0.05,
  maxAgencySuppression: 0.55,
  defaultAgencySuppression: 0.35,
  heatSensitivityPerStar: 0.12,
  customsBonusPerStar: 0.05,
  noFlyMinStars: 3,
  wiretapCostMult: 0.75,
  wiretapTier3Chance: 0.45,
  standardTier2Chance: 0.2,
  blackmail: {
    defaultBaseChance: 50,
    tierChanceBonus: 10,
    fixerChanceBonus: 20,
    godfatherChanceBonus: 15,
    minChancePct: 25,
    maxChancePct: 95,
    tier3WpCut: 420,
    tier2WpCut: 280,
    tier1WpCut: 160,
    tier3CompromisePct: 55,
    tier2CompromisePct: 45,
    tier1CompromisePct: 35,
    compromiseWpCut: 85,
    expungeHeatCut: 16,
    expungeMinHeatCutoff: 5,
    fixerSuspicionGain: 3,
    baseSuspicionGain: 6,
    failFixerSuspicionGain: 4,
    failBaseSuspicionGain: 8,
    failHeatGain: 18,
    failWpGain: 110,
    expungeUnderworldPenalty: -45,
    compromiseUnderworldPenalty: -35,
    localPdJurisdictionMult: 0.4,
    customsDeaJurisdictionMult: 0.65,
  },
  threat: {
    powerBonusDivisor: 35,
    powerBonusCap: 22,
    ironNerveChanceBonus: 15,
    ironNerveBacklashMult: 0.65,
    minChancePct: 10,
    defaultMaxChancePct: 90,
    defaultBaseChancePct: 40,
    defaultWpCut: 90,
    unprovokedHeatGain: 8,
    normalHeatGain: 4,
    baseFailHeatGain: 20,
    baseFailWpGain: 120,
    localPdImmunityDays: 2,
    agencyThreatSuppressionDays: 3,
    customsThreatSuppressionPct: 30,
    fbiThreatSuppressionPct: 35,
    interpolThreatSuppressionPct: 35,
    successUnderworldPenalty: -95,
    failUnderworldPenalty: -45,
  },
  pagerLogCap: 60,
} as const;

export function getMoleDifficultyMult(difficulty?: GameState['difficulty']): number {
  const id = getDifficultyConfig(difficulty).id;
  if (id === 'easy') return 0.85;
  if (id === 'hard') return 1.25;
  if (id === 'legendary') return 1.5;
  return 1.0;
}

export const MOLE_NETWORK_CONFIG = {
  initialExposure: 12,
  dailyPassiveExposureDecay: 2,
  interceptExposureGainRaid: 16,
  interceptExposureGainCustoms: 14,
  interceptExposureGainTrial: 12,
  exposureAlertThreshold: 75,
  burnRiskThreshold: 80,
  burnCheckBaseProb: 0.22,
  burnCheckPerExcessPoint: 0.015,
  burnBackfireHeatGain: 14,
  burnBackfireWpGain: 90,
  burnBackfireSuspicionGain: 6,
  coverTracksBaseCost: 14_000,
  coverTracksAgencyMult: {
    local_pd: 1.0,
    customs_dea: 1.35,
    fbi: 1.85,
    interpol: 2.3,
  } as Record<LawAgencyId, number>,
  coverTracksExposureDrop: 42,
  customsCorridorDurationDays: 3,
  customsCorridorRiskReduction: 0.35,
  favors: {
    local_pd: {
      cooldownDays: 5,
      exposureGain: 26,
      immunityDays: 2,
    },
    customs_dea: {
      cooldownDays: 5,
      exposureGain: 28,
      corridorDays: 3,
    },
    fbi: {
      cooldownDays: 6,
      exposureGain: 32,
      wpCut: 120,
      heatCut: 6,
    },
    interpol: {
      cooldownDays: 6,
      exposureGain: 28,
      suspicionCut: 8,
    },
  },
} as const;

interface MolePersona {
  codenameAr: string;
  codenameEn: string;
  roleAr: string;
  roleEn: string;
}

const MOLE_PERSONAS: Record<LawAgencyId, readonly MolePersona[]> = {
  local_pd: [
    {
      codenameAr: 'الرقيب «الستار»',
      codenameEn: 'Sgt. "Curtain"',
      roleAr: 'غرفة عمليات الدوريات الليلية',
      roleEn: 'Night Patrol Dispatch Desk',
    },
    {
      codenameAr: 'النقيب «أبو غطاء»',
      codenameEn: 'Capt. "Blindspot"',
      roleAr: 'وحدة مكافحة الشوارع',
      roleEn: 'Precinct Narcotics Unit',
    },
    {
      codenameAr: 'المفتش «المفتاح»',
      codenameEn: 'Insp. "Deadbolt"',
      roleAr: 'مكتب مذكرات التفتيش المحلية',
      roleEn: 'Local Warrant Clearance Desk',
    },
  ],
  customs_dea: [
    {
      codenameAr: 'المشرف «البوابة»',
      codenameEn: 'Supv. "Turnstile"',
      roleAr: 'مراقبة حاويات الميناء والجمارك',
      roleEn: 'Port Cargo & Customs Gate',
    },
    {
      codenameAr: 'العميل «الظل الجمركي»',
      codenameEn: 'Agent "Ghost Manifest"',
      roleAr: 'فحص الشحنات الجوية والبحرية',
      roleEn: 'Air & Sea Manifest Inspection',
    },
    {
      codenameAr: 'الضابط «الممر»',
      codenameEn: 'Officer "Greenlane"',
      roleAr: 'فرقة تفتيش الحدود (DEA)',
      roleEn: 'DEA Border Screening Desk',
    },
  ],
  fbi: [
    {
      codenameAr: 'العميل «المسمار»',
      codenameEn: 'Agent "Ironpin"',
      roleAr: 'وحدة التنصت والمذكرات الفيدرالية',
      roleEn: 'Federal Wiretap & Warrants Unit',
    },
    {
      codenameAr: 'المحقق «الشطب»',
      codenameEn: 'Analyst "Redline"',
      roleAr: 'أرشيف الأدلة الفيدرالية',
      roleEn: 'Federal Evidence Vault',
    },
    {
      codenameAr: 'المساعد «الستار الفيدرالي»',
      codenameEn: 'Deputy "Blackout"',
      roleAr: 'مكتب المدّعي العام الفيدرالي',
      roleEn: 'Federal Prosecutor Liaison',
    },
  ],
  interpol: [
    {
      codenameAr: 'ضابط الارتباط «أطلس»',
      codenameEn: 'Liaison "Atlas"',
      roleAr: 'مركز النشرات الحمراء وقوائم الطيران',
      roleEn: 'Red Notice & Watchlist Hub',
    },
    {
      codenameAr: 'المستشار «الشبح الدولي»',
      codenameEn: 'Counsel "Transit"',
      roleAr: 'مكتب تنسيق الحدود الدولية',
      roleEn: 'Cross-Border Intel Desk',
    },
    {
      codenameAr: 'المراقب «الختم»',
      codenameEn: 'Monitor "Clearstamp"',
      roleAr: 'وحدة تتبّع المسارات والجمارك الدولية',
      roleEn: 'Global Corridor Tracking Unit',
    },
  ],
};

function hashMoleKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getMolePersona(agency: LawAgencyId, seedKey: number = 1): MolePersona {
  const pool = MOLE_PERSONAS[agency] || MOLE_PERSONAS.local_pd;
  const idx = hashMoleKey(`${agency}:${seedKey}`) % pool.length;
  return pool[idx];
}

export function getMoleCoverTracksCost(state: GameState, agency: LawAgencyId): number {
  const diff = getDifficultyConfig(state.difficulty);
  const mult = MOLE_NETWORK_CONFIG.coverTracksAgencyMult[agency] ?? 1.0;
  const stars = getPlayerWantedStars(state);
  const pressure = getLawPressureMultiplier(stars, state.heat);
  const nw =
    safeNonNeg(state.dirtyCash) +
    safeNonNeg(state.cleanCash) +
    safeNonNeg(state.bank?.checking) +
    safeNonNeg(state.bank?.offshore);
  return computeElasticWealthCost(nw, {
    floor: Math.round(MOLE_NETWORK_CONFIG.coverTracksBaseCost * mult),
    graceThreshold: 400_000,
    baseRate: 0.015 * mult,
    contextMult: diff.bribeCostMult * pressure,
    roundStep: 500,
  });
}

/** v5.2.0 Elastic Law Infrastructure Perk Cost (scales above $500K NW, keeping early floors $35K/$55K/$40K). */
export function getLawPerkCost(state: GameState, perkId: LawPerkId): number {
  const cfg = LAW_PERKS[perkId];
  if (!cfg) return 40_000;
  const nw =
    safeNonNeg(state.dirtyCash) +
    safeNonNeg(state.cleanCash) +
    safeNonNeg(state.bank?.checking) +
    safeNonNeg(state.bank?.offshore);
  const rate = perkId === 'fixer' ? 0.032 : perkId === 'iron_nerve' ? 0.026 : 0.022;
  return computeElasticWealthCost(nw, {
    floor: cfg.cost,
    graceThreshold: 500_000,
    baseRate: rate,
    roundStep: 1_000,
  });
}

export function isMoleCustomsCorridorActive(state: GameState): boolean {
  const w = normalizeWantedState(state.wanted);
  return w.moleCustomsCorridorUntilDay > state.day;
}

export interface LawPerkConfig {
  id: LawPerkId;
  cost: number;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
}

export const LAW_PERKS: Record<LawPerkId, LawPerkConfig> = {
  wiretap: {
    id: 'wiretap',
    cost: 35_000,
    nameAr: 'شبكة تنصّت ومضاد مراقبة',
    nameEn: 'Counter-Surveillance Network',
    descAr: 'يكشف أجهزة التنصت تلقائيًا، يضمن ملفات الفئة 2+ ويفتح عمليات Kompromat T3 المستهدفة، يخفض كلفة الاستخبارات -25%، ويقلّص الانتظار ليومين.',
    descEn: 'Auto-detects agency Wiretaps, Guarantees Tier 2+ Kompromat & unlocks targeted Tier 3 ops, cuts intel cost -25%, and lowers cooldown to 2d.',
  },
  fixer: {
    id: 'fixer',
    cost: 55_000,
    nameAr: 'وسيط قانوني وإعلامي (Fixer)',
    nameEn: 'Legal & Media Fixer',
    descAr: '+20% نجاح الابتزاز ونصف الشك المالي، +10% نجاح رشوة المداهمة، و+8% فرص البراءة والدفاع بالمحكمة.',
    descEn: '+20% Blackmail odds & half Suspicion, +10% Raid Bribe odds, and +8% Trial Acquittal & Legal Defense odds.',
  },
  iron_nerve: {
    id: 'iron_nerve',
    cost: 40_000,
    nameAr: 'سطوة النقابة (Syndicate Clout)',
    nameEn: 'Syndicate Clout (Iron Nerve)',
    descAr: '+15% ترهيب للشرطة والجمارك و-35% ارتداد، -40% خسارة الولاء عند كبش الفداء، و-15% خطر مداهمات الشرطة المحلية.',
    descEn: '+15% Local PD/Port intimidation & -35% backlash, -40% Fall Guy loyalty hit, and -15% Local PD raid risk.',
  },
};

export interface LawAgencyConfig {
  id: LawAgencyId;
  nameAr: string;
  nameEn: string;
  jurisdictionAr: string;
  jurisdictionEn: string;
  gatherCost: number;
  baseBlackmailChance: number;
  baseThreatChance: number;
  threatMaxChance: number;
  threatWpCut: number;
}

export const LAW_AGENCIES: LawAgencyConfig[] = [
  {
    id: 'local_pd',
    nameAr: 'الشرطة المحلية (Local PD)',
    nameEn: 'Local Police Dept.',
    jurisdictionAr: 'المداهمات المحلية ودوريات الشوارع (1★)',
    jurisdictionEn: 'Street patrols & local precinct raids (1★)',
    gatherCost: 8_000,
    baseBlackmailChance: 72,
    baseThreatChance: 62,
    threatMaxChance: 94,
    threatWpCut: 120,
  },
  {
    id: 'customs_dea',
    nameAr: 'الجمارك والـ DEA',
    nameEn: 'Customs & DEA',
    jurisdictionAr: 'المنافذ والحدود الدولية وتفتيش الشحنات (2★)',
    jurisdictionEn: 'Borders, ports & cargo inspections (2★)',
    gatherCost: 15_000,
    baseBlackmailChance: 66,
    baseThreatChance: 54,
    threatMaxChance: 90,
    threatWpCut: 160,
  },
  {
    id: 'fbi',
    nameAr: 'الشرطة الفيدرالية (FBI)',
    nameEn: 'FBI Federal Task Force',
    jurisdictionAr: 'مداهمات الـ FBI وقوائم مراقبة المطارات والمحاكمات الفيدرالية (3★–4★)',
    jurisdictionEn: 'Federal raids, trial case strength & watchlists (3★–4★)',
    gatherCost: 24_000,
    baseBlackmailChance: 56,
    baseThreatChance: 34,
    threatMaxChance: 65,
    threatWpCut: 260,
  },
  {
    id: 'interpol',
    nameAr: 'الإنتربول (Interpol)',
    nameEn: 'Interpol Red Notice',
    jurisdictionAr: 'تجاوز حظر الطيران الدولي، خصم رشاوى الجمارك، وإضعاف المحاكمات الفيدرالية (4★–5★)',
    jurisdictionEn: 'Bypasses No-Fly Watchlist, cuts international customs/bribes & weakens Federal Trials (4★–5★)',
    gatherCost: 34_000,
    baseBlackmailChance: 50,
    baseThreatChance: 28,
    threatMaxChance: 60,
    threatWpCut: 320,
  },
];

export const LAW_AGENCY_MAP: Record<LawAgencyId, LawAgencyConfig> = Object.fromEntries(
  LAW_AGENCIES.map((a) => [a.id, a])
) as Record<LawAgencyId, LawAgencyConfig>;

const VALID_AGENCIES = new Set<string>(['local_pd', 'customs_dea', 'fbi', 'interpol']);

const LEVERAGE_LABELS: Record<LawAgencyId, Record<LeverageTier, { ar: string; en: string }>> = {
  local_pd: {
    1: { ar: 'تسجيل رشوة رقيب شرطة', en: 'Sergeant Kickback Recording' },
    2: { ar: 'ملف فساد نقيب مباحث', en: 'Detective Captain Slush File' },
    3: { ar: 'فضيحة قائد القطاع المحلي', en: 'Precinct Commander Scandal' },
  },
  customs_dea: {
    1: { ar: 'أوراق تلاعب مفتش جمارك', en: 'Customs Inspector Smuggling Logs' },
    2: { ar: 'حسابات سرية لمشرف الميناء', en: 'Port Supervisor Offshore Trail' },
    3: { ar: 'ملف قذر لمدير مكتب DEA', en: 'DEA Field Director Kompromat' },
  },
  fbi: {
    1: { ar: 'تجاوزات عميل فيدرالي', en: 'Federal Agent Misconduct File' },
    2: { ar: 'فضيحة مدّعٍ عام مساعد', en: 'Assistant Prosecutor Scandal' },
    3: { ar: 'ملف سري لرئيس الفرقة الفيدرالية', en: 'Task Force Chief Black Dossier' },
  },
  interpol: {
    1: { ar: 'تسريب ضابط ارتباط دولي', en: 'Liaison Officer Bribe Trail' },
    2: { ar: 'صفقة مشبوهة لقاضي تسليم', en: 'Extradition Judge Compromat' },
    3: { ar: 'وثائق فضيحة قيادي بالإنتربول', en: 'Interpol Executive Vault File' },
  },
};

export type NormalizedWantedState = Omit<
  Required<WantedState>,
  'activeRaidTipoff'
> & {
  activeRaidTipoff: WantedState['activeRaidTipoff'];
};

const EMPTY_AGENCY_CASES: Record<LawAgencyId, number> = {
  local_pd: 0,
  customs_dea: 0,
  fbi: 0,
  interpol: 0,
};

export function createInitialWanted(): NormalizedWantedState {
  return {
    points: 0,
    identified: false,
    timesArrested: 0,
    calmStreakDays: 0,
    aftermathFloor: 0,
    aftermathDaysLeft: 0,
    leverageFiles: [],
    compromisedOfficials: [],
    hasWiretapNetwork: false,
    hasMediaFixer: false,
    hasIronNerve: false,
    intelCooldownUntil: 1,
    blackmailCooldownUntil: 1,
    threatCooldownUntil: 1,
    moleCustomsCorridorUntilDay: 0,
    agencyCases: { ...EMPTY_AGENCY_CASES },
    activeWiretaps: {},
    intimidatedAgencies: {},
    precinctPayrollUntilDay: 0,
    portGreenlaneUntilDay: 0,
    precinctPayrollByCity: {},
    portGreenlaneByCity: {},
    cleanIdentityCharges: 0,
    cleanIdentityUses: 0,
    activeRaidTipoff: null,
    agencyOpCooldownUntil: 1,
    plantEvidenceCooldownUntil: 1,
    identityPurgeCooldownUntil: 1,
  };
}

export function normalizeWantedState(w?: Partial<WantedState> | null): NormalizedWantedState {
  if (!w || typeof w !== 'object') return createInitialWanted();
  const points = Math.round(clamp(safeFinite(w.points, 0), 0, WANTED_MAX_POINTS));
  const timesArrested = safeNonNegInt(w.timesArrested);
  const identified = Boolean(w.identified) || timesArrested > 0;
  const calmStreakDays = safeNonNegInt(w.calmStreakDays);
  const aftermathDaysLeft = safeNonNegInt(w.aftermathDaysLeft);
  const aftermathFloor =
    aftermathDaysLeft > 0
      ? Math.round(clamp(safeFinite(w.aftermathFloor, 0), 0, WANTED_CONFIG.aftermathMaxFloor))
      : 0;

  const leverageFiles: LeverageFile[] = [];
  if (Array.isArray(w.leverageFiles)) {
    for (const f of w.leverageFiles) {
      if (leverageFiles.length >= WANTED_CONFIG.maxLeverageFiles) break;
      if (!f || typeof f !== 'object' || typeof f.id !== 'string' || !f.id.trim()) continue;
      if (typeof f.agency !== 'string' || !VALID_AGENCIES.has(f.agency)) continue;
      const tier: LeverageTier = f.tier === 3 ? 3 : f.tier === 2 ? 2 : 1;
      const ag = f.agency as LawAgencyId;
      const fallbackLbl = LEVERAGE_LABELS[ag][tier];
      leverageFiles.push({
        id: f.id.slice(0, 64),
        agency: ag,
        tier,
        acquiredDay: Math.max(1, safeNonNegInt(f.acquiredDay, 1)),
        ...(typeof f.expiresDay === 'number' && Number.isFinite(f.expiresDay)
          ? { expiresDay: Math.max(1, Math.floor(f.expiresDay)) }
          : {}),
        labelAr: typeof f.labelAr === 'string' && f.labelAr.trim() ? f.labelAr.slice(0, 120) : fallbackLbl.ar,
        labelEn: typeof f.labelEn === 'string' && f.labelEn.trim() ? f.labelEn.slice(0, 120) : fallbackLbl.en,
      });
    }
  }

  const compromisedOfficials: CompromisedOfficial[] = [];
  if (Array.isArray(w.compromisedOfficials)) {
    for (const c of w.compromisedOfficials) {
      if (compromisedOfficials.length >= WANTED_CONFIG.maxCompromisedOfficials) break;
      if (!c || typeof c !== 'object' || typeof c.agency !== 'string' || !VALID_AGENCIES.has(c.agency)) continue;
      const rawStrength = Number(c.strength);
      const strength = Number.isFinite(rawStrength)
        ? clamp(
            roundTo(rawStrength, 2),
            WANTED_CONFIG.minAgencySuppression,
            WANTED_CONFIG.maxAgencySuppression
          )
        : WANTED_CONFIG.defaultAgencySuppression;
      const ag = c.agency as LawAgencyId;
      const fallbackPersona = getMolePersona(ag, safeNonNegInt(c.recruitedDay, 1));
      const cleanExposure = clamp(Math.round(safeNonNeg(c.exposure, MOLE_NETWORK_CONFIG.initialExposure)), 0, 100);
      compromisedOfficials.push({
        agency: ag,
        untilDay: Math.max(1, safeNonNegInt(c.untilDay, 1)),
        strength,
        codenameAr:
          typeof c.codenameAr === 'string' && c.codenameAr.trim()
            ? c.codenameAr.slice(0, 64)
            : fallbackPersona.codenameAr,
        codenameEn:
          typeof c.codenameEn === 'string' && c.codenameEn.trim()
            ? c.codenameEn.slice(0, 64)
            : fallbackPersona.codenameEn,
        roleAr:
          typeof c.roleAr === 'string' && c.roleAr.trim()
            ? c.roleAr.slice(0, 80)
            : fallbackPersona.roleAr,
        roleEn:
          typeof c.roleEn === 'string' && c.roleEn.trim()
            ? c.roleEn.slice(0, 80)
            : fallbackPersona.roleEn,
        recruitedDay: Math.max(1, safeNonNegInt(c.recruitedDay, 1)),
        exposure: cleanExposure,
        savesCount: safeNonNegInt(c.savesCount, 0),
        favorCooldownUntil: Math.max(1, safeNonNegInt(c.favorCooldownUntil, 1)),
        lastReportDay: safeNonNegInt(c.lastReportDay, 0),
        ...(typeof c.lastReportAr === 'string' && c.lastReportAr.trim()
          ? { lastReportAr: c.lastReportAr.slice(0, 180) }
          : {}),
        ...(typeof c.lastReportEn === 'string' && c.lastReportEn.trim()
          ? { lastReportEn: c.lastReportEn.slice(0, 180) }
          : {}),
      });
    }
  }

  const agencyCases: Record<LawAgencyId, number> = {
    local_pd: clamp(Math.round(safeNonNeg(w.agencyCases?.local_pd, 0)), 0, 100),
    customs_dea: clamp(Math.round(safeNonNeg(w.agencyCases?.customs_dea, 0)), 0, 100),
    fbi: clamp(Math.round(safeNonNeg(w.agencyCases?.fbi, 0)), 0, 100),
    interpol: clamp(Math.round(safeNonNeg(w.agencyCases?.interpol, 0)), 0, 100),
  };

  const activeWiretaps: NormalizedWantedState['activeWiretaps'] = {};
  if (w.activeWiretaps && typeof w.activeWiretaps === 'object') {
    for (const [ag, tap] of Object.entries(w.activeWiretaps)) {
      if (!VALID_AGENCIES.has(ag) || !tap || typeof tap !== 'object') continue;
      activeWiretaps[ag as LawAgencyId] = {
        plantedDay: Math.max(1, safeNonNegInt(tap.plantedDay, 1)),
        detected: Boolean(tap.detected),
      };
    }
  }

  const intimidatedAgencies: NormalizedWantedState['intimidatedAgencies'] = {};
  if (w.intimidatedAgencies && typeof w.intimidatedAgencies === 'object') {
    for (const [ag, rec] of Object.entries(w.intimidatedAgencies)) {
      if (!VALID_AGENCIES.has(ag) || !rec || typeof rec !== 'object') continue;
      intimidatedAgencies[ag as LawAgencyId] = {
        untilDay: Math.max(1, safeNonNegInt(rec.untilDay, 1)),
        suppression: clamp(
          roundTo(safeNonNeg(rec.suppression, 0.25), 2),
          WANTED_CONFIG.minAgencySuppression,
          WANTED_CONFIG.maxAgencySuppression
        ),
      };
    }
  }

  const activeRaidTipoff =
    w.activeRaidTipoff &&
    typeof w.activeRaidTipoff === 'object' &&
    (w.activeRaidTipoff.agency === 'police' || w.activeRaidTipoff.agency === 'fbi') &&
    typeof w.activeRaidTipoff.cityId === 'string'
      ? {
          agency: w.activeRaidTipoff.agency,
          cityId: w.activeRaidTipoff.cityId.slice(0, 32),
          scheduledDay: Math.max(1, safeNonNegInt(w.activeRaidTipoff.scheduledDay, 1)),
          ...(w.activeRaidTipoff.moleCodenameAr
            ? { moleCodenameAr: String(w.activeRaidTipoff.moleCodenameAr).slice(0, 64) }
            : {}),
          ...(w.activeRaidTipoff.moleCodenameEn
            ? { moleCodenameEn: String(w.activeRaidTipoff.moleCodenameEn).slice(0, 64) }
            : {}),
        }
      : null;

  return {
    points: identified ? points : Math.min(UNIDENTIFIED_WP_CAP, points),
    identified,
    timesArrested,
    calmStreakDays,
    aftermathFloor,
    aftermathDaysLeft,
    leverageFiles,
    compromisedOfficials,
    hasWiretapNetwork: Boolean(w.hasWiretapNetwork),
    hasMediaFixer: Boolean(w.hasMediaFixer),
    hasIronNerve: Boolean(w.hasIronNerve),
    intelCooldownUntil: Math.max(1, safeNonNegInt(w.intelCooldownUntil, 1)),
    blackmailCooldownUntil: Math.max(1, safeNonNegInt(w.blackmailCooldownUntil, 1)),
    threatCooldownUntil: Math.max(1, safeNonNegInt(w.threatCooldownUntil, 1)),
    moleCustomsCorridorUntilDay: safeNonNegInt(w.moleCustomsCorridorUntilDay, 0),
    agencyCases,
    activeWiretaps,
    intimidatedAgencies,
    precinctPayrollUntilDay: safeNonNegInt(w.precinctPayrollUntilDay, 0),
    portGreenlaneUntilDay: safeNonNegInt(w.portGreenlaneUntilDay, 0),
    precinctPayrollByCity:
      w.precinctPayrollByCity && typeof w.precinctPayrollByCity === 'object'
        ? Object.fromEntries(
            Object.entries(w.precinctPayrollByCity)
              .filter(([k]) => Boolean(k) && typeof k === 'string')
              .map(([k, v]) => [k.slice(0, 32), safeNonNegInt(v, 0)])
              .filter(([, v]) => (v as number) > 0)
          )
        : {},
    portGreenlaneByCity:
      w.portGreenlaneByCity && typeof w.portGreenlaneByCity === 'object'
        ? Object.fromEntries(
            Object.entries(w.portGreenlaneByCity)
              .filter(([k]) => Boolean(k) && typeof k === 'string')
              .map(([k, v]) => [k.slice(0, 32), safeNonNegInt(v, 0)])
              .filter(([, v]) => (v as number) > 0)
          )
        : {},
    cleanIdentityCharges: safeNonNegInt(w.cleanIdentityCharges, 0),
    cleanIdentityUses: safeNonNegInt(w.cleanIdentityUses, 0),
    activeRaidTipoff,
    agencyOpCooldownUntil: Math.max(1, safeNonNegInt(w.agencyOpCooldownUntil, 1)),
    plantEvidenceCooldownUntil: Math.max(1, safeNonNegInt(w.plantEvidenceCooldownUntil, 1)),
    identityPurgeCooldownUntil: Math.max(1, safeNonNegInt(w.identityPurgeCooldownUntil, 1)),
  };
}

export function getWantedStars(points: number): WantedStars {
  const p = safeNonNeg(points);
  if (p >= WANTED_STAR_THRESHOLDS[5]) return 5;
  if (p >= WANTED_STAR_THRESHOLDS[4]) return 4;
  if (p >= WANTED_STAR_THRESHOLDS[3]) return 3;
  if (p >= WANTED_STAR_THRESHOLDS[2]) return 2;
  if (p >= WANTED_STAR_THRESHOLDS[1]) return 1;
  return 0;
}

export interface WantedProgressInfo {
  stars: WantedStars;
  points: number;
  currentStarFloor: number;
  nextStarThreshold: number | null;
  wpToNextStar: number;
  starProgressPct: number;
}

export function getWantedProgress(points: number): WantedProgressInfo {
  const p = Math.round(clamp(safeFinite(points, 0), 0, WANTED_MAX_POINTS));
  const stars = getWantedStars(p);
  const currentStarFloor = WANTED_STAR_THRESHOLDS[stars];
  const nextStarThreshold = stars < 5 ? WANTED_STAR_THRESHOLDS[stars + 1] : null;
  const span = nextStarThreshold ? nextStarThreshold - currentStarFloor : WANTED_MAX_POINTS - currentStarFloor;
  const starProgressPct = clamp(Math.round(((p - currentStarFloor) / Math.max(1, span)) * 100), 0, 100);
  return {
    stars,
    points: p,
    currentStarFloor,
    nextStarThreshold,
    wpToNextStar: nextStarThreshold ? Math.max(0, nextStarThreshold - p) : 0,
    starProgressPct,
  };
}

export function getPlayerWantedStars(state: GameState): WantedStars {
  return getWantedStars(normalizeWantedState(state.wanted).points);
}

export function getWantedAgencyLabel(stars: WantedStars): {
  agencyId: LawAgencyId | 'none';
  nameAr: string;
  nameEn: string;
} {
  switch (stars) {
    case 5:
      return { agencyId: 'interpol', nameAr: 'الإنتربول (نشرة حمراء)', nameEn: 'Interpol Red Notice' };
    case 4:
      return { agencyId: 'fbi', nameAr: 'فرقة الـ FBI والنيابة الفيدرالية', nameEn: 'Federal Task Force' };
    case 3:
      return { agencyId: 'fbi', nameAr: 'الشرطة الفيدرالية (FBI)', nameEn: 'FBI Regional' };
    case 2:
      return { agencyId: 'customs_dea', nameAr: 'الجمارك ومكافحة المخدرات (DEA)', nameEn: 'Customs & DEA' };
    case 1:
      return { agencyId: 'local_pd', nameAr: 'الشرطة المحلية', nameEn: 'Local Precinct' };
    default:
      return { agencyId: 'none', nameAr: 'ملف نظيف (شبح)', nameEn: 'Clean File (Ghost)' };
  }
}

/** True ONLY when the player holds a genuine recruited institutional mole inside `agency` (excludes Direct Threat intimidation). */
export function hasActiveMole(state: GameState, agency: LawAgencyId): boolean {
  const w = normalizeWantedState(state.wanted);
  return w.compromisedOfficials.some((c) => c.agency === agency && c.untilDay > state.day);
}

export function getAgencySuppression(state: GameState, agency: LawAgencyId): number {
  const w = normalizeWantedState(state.wanted);
  let best = 0;
  for (const c of w.compromisedOfficials) {
    if (c.agency === agency && c.untilDay > state.day) {
      best = Math.max(best, clamp(safeNonNeg(c.strength), 0, WANTED_CONFIG.maxAgencySuppression));
    }
  }
  const intim = w.intimidatedAgencies[agency];
  if (intim && intim.untilDay > state.day) {
    best = Math.max(best, clamp(safeNonNeg(intim.suppression), 0, WANTED_CONFIG.maxAgencySuppression));
  }
  return best;
}

export function getWantedHeatSensitivity(stars: WantedStars): number {
  return Number((1 + safeNonNegInt(stars) * WANTED_CONFIG.heatSensitivityPerStar).toFixed(2));
}

export function getWantedCustomsBonus(stars: WantedStars): number {
  const s = safeNonNegInt(stars);
  if (s < 2) return 0;
  return Number(((s - 1) * WANTED_CONFIG.customsBonusPerStar).toFixed(2));
}

export function isWantedNoFlyActive(state: GameState): boolean {
  const w = normalizeWantedState(state.wanted);
  const stars = getPlayerWantedStars(state);
  const interpolIndicted = (w.agencyCases?.interpol ?? 0) >= 95;
  if (stars < WANTED_CONFIG.noFlyMinStars && !interpolIndicted) return false;
  // Clean Identity Diplomatic Pouch or genuine Interpol Mole clears Watchlist, Interpol Indictment, & 5★ Biometric Red Notice!
  if (w.cleanIdentityCharges > 0) return false;
  if (hasActiveMole(state, 'interpol')) return false;
  if (stars >= 5 || interpolIndicted) return true;
  if (state.gang.hasFakePassport) return false;
  return true;
}

function pushLawLog(
  state: GameState,
  type: PagerMessage['type'],
  textAr: string,
  textEn: string
): GameState {
  const nextSeq = state.logSeq + 1;
  return {
    ...state,
    logSeq: nextSeq,
    pagerLog: [
      { id: `law-${state.day}-${nextSeq}`, day: state.day, type, textAr, textEn },
      ...state.pagerLog,
    ].slice(0, WANTED_CONFIG.pagerLogCap),
  };
}

/** NaN-safe waterfall cash deduction (Dirty -> Clean -> Bank Checking). */
function spendAnyCash(state: GameState, cost: number): GameState | null {
  if (!Number.isFinite(cost) || cost <= 0) return null;
  let dirtyCash = safeNonNeg(state.dirtyCash);
  let cleanCash = safeNonNeg(state.cleanCash);
  let checking = safeNonNeg(state.bank?.checking);
  if (dirtyCash + cleanCash + checking < cost) return null;

  let rem = cost;
  const takeDirty = Math.min(dirtyCash, rem);
  dirtyCash -= takeDirty;
  rem -= takeDirty;
  const takeClean = Math.min(cleanCash, rem);
  cleanCash -= takeClean;
  rem -= takeClean;
  if (rem > 0) checking = Math.max(0, checking - rem);

  return {
    ...state,
    dirtyCash,
    cleanCash,
    bank: { ...state.bank, checking },
  };
}

export function addWantedPoints(
  state: GameState,
  rawDelta: number,
  opts?: {
    identifyOnAdd?: boolean;
    countArrest?: boolean;
    frontCoverApplies?: boolean;
    godfatherApplies?: boolean;
    actorId?: string;
    agency?: LawAgencyId;
  }
): GameState {
  const w = normalizeWantedState(state.wanted);
  const deltaIn = safeNonNeg(rawDelta);
  if (deltaIn <= 0 && !opts?.identifyOnAdd && !opts?.countArrest) return state;

  const frontLv = clamp(safeNonNegInt(state.frontLevel), 0, FRONT_UPGRADES.length - 1);
  const frontShield =
    opts?.frontCoverApplies === false ? 0 : (FRONT_UPGRADES[frontLv]?.wantedShieldPct ?? 0);
  const isGodfather =
    Boolean(opts?.godfatherApplies) &&
    state.council?.godfatherId === (opts?.actorId ?? 'player');
  const gfMult = isGodfather ? 1 - WANTED_CONFIG.godfatherWpShieldPct : 1;
  const directAgencySupp = opts?.agency ? getAgencySuppression(state, opts.agency) : 0;
  // LAW-01 Fix: Active Interpol mole also dampens incoming Wanted gain at 4★–5★ international manhunt tiers
  const interpolFallbackSupp =
    w.points >= WANTED_STAR_THRESHOLDS[4] ? getAgencySuppression(state, 'interpol') * 0.75 : 0;
  const agencySupp = Math.max(directAgencySupp, interpolFallbackSupp);

  const effectiveDelta = Math.round(deltaIn * (1 - frontShield) * gfMult * (1 - agencySupp));
  const targetAgency: LawAgencyId = opts?.agency || (w.points >= 650 ? 'fbi' : 'local_pd');
  const nextCases: Record<LawAgencyId, number> = { ...w.agencyCases };
  if (effectiveDelta > 0) {
    const caseBump = Math.max(1, Math.round(effectiveDelta * 0.18));
    nextCases[targetAgency] = clamp(nextCases[targetAgency] + caseBump, 0, 100);
    if (w.points + effectiveDelta >= 1200) {
      nextCases.interpol = clamp(nextCases.interpol + Math.max(1, Math.round(caseBump * 0.4)), 0, 100);
    }
  }
  // Law 3.0 Logical Identification Gate: Arrest OR FBI/DEA Case File >= 50% breaks Ghost anonymity!
  const caseIdentified = nextCases.fbi >= 50 || nextCases.customs_dea >= 50;
  const nextIdentified =
    w.identified || Boolean(opts?.identifyOnAdd) || Boolean(opts?.countArrest) || caseIdentified;
  const nextArrests = w.timesArrested + (opts?.countArrest ? 1 : 0);
  const rawNext = Math.min(WANTED_MAX_POINTS, w.points + effectiveDelta);
  const clampedPoints = nextIdentified ? rawNext : Math.min(UNIDENTIFIED_WP_CAP, rawNext);

  return {
    ...state,
    wanted: {
      ...w,
      points: clampedPoints,
      identified: nextIdentified,
      timesArrested: nextArrests,
      calmStreakDays: effectiveDelta > 0 ? 0 : w.calmStreakDays,
      agencyCases: nextCases,
    },
  };
}

export function reduceWantedPoints(state: GameState, amount: number): GameState {
  const w = normalizeWantedState(state.wanted);
  const cut = Math.round(safeNonNeg(amount));
  if (cut <= 0 || w.points <= 0) return state;
  return {
    ...state,
    wanted: { ...w, points: Math.max(0, w.points - cut) },
  };
}

export function applyPostFirefightAftermath(
  state: GameState,
  agency: 'police' | 'fbi'
): GameState {
  const w = normalizeWantedState(state.wanted);
  const floor =
    agency === 'fbi' ? WANTED_CONFIG.aftermathFbiFloor : WANTED_CONFIG.aftermathPoliceFloor;
  const days =
    agency === 'fbi' ? WANTED_CONFIG.aftermathFbiDays : WANTED_CONFIG.aftermathPoliceDays;
  return {
    ...state,
    wanted: {
      ...w,
      aftermathFloor: Math.max(w.aftermathFloor, floor),
      aftermathDaysLeft: Math.max(w.aftermathDaysLeft, days),
      calmStreakDays: 0,
    },
  };
}

export function processDailyWantedTick(
  state: GameState,
  opts: { layingLow: boolean; pacingMult: number }
): GameState {
  const w = normalizeWantedState(state.wanted);

  let nextAftermathDays = w.aftermathDaysLeft;
  let nextAftermathFloor = w.aftermathFloor;
  if (nextAftermathDays > 0) {
    nextAftermathDays = Math.max(0, nextAftermathDays - (opts.layingLow ? 2 : 1));
    nextAftermathFloor =
      nextAftermathDays <= 0
        ? 0
        : Math.max(
            WANTED_CONFIG.aftermathMinDecayFloor,
            Math.round(nextAftermathFloor * WANTED_CONFIG.aftermathDecayFactor)
          );
  }

  const isCalmToday = safeNonNeg(state.heat) <= WANTED_CONFIG.calmHeatThreshold;
  const nextCalmStreak = isCalmToday ? w.calmStreakDays + 1 : 0;
  let nextPoints = w.points;
  if (nextCalmStreak >= WANTED_CONFIG.coldCaseStartDays && nextPoints > 0) {
    const lawyerMult = state.gang.hasLawyer ? WANTED_CONFIG.coldCaseLawyerMult : 1.0;
    // BL-14: Guarantee exact documented Cold-Case decay (-6 WP/day, -12 WP/day with Corrupt Lawyer) across all modes
    const dailyDecay = Math.max(
      1,
      Math.round(WANTED_CONFIG.coldCaseBaseDailyDecay * lawyerMult)
    );
    nextPoints = Math.max(0, nextPoints - dailyDecay);
  }

  const diff = getDifficultyConfig(state.difficulty);
  const survivingMoles: CompromisedOfficial[] = [];
  const burnedAgencies: CompromisedOfficial[] = [];
  const warningLogs: { ar: string; en: string }[] = [];

  for (const rawMole of w.compromisedOfficials) {
    if (rawMole.untilDay <= state.day) continue;
    let exposure = clamp(Math.round(safeNonNeg(rawMole.exposure, MOLE_NETWORK_CONFIG.initialExposure)), 0, 100);
    let lastReportDay = safeNonNegInt(rawMole.lastReportDay, 0);
    let lastReportAr = rawMole.lastReportAr;
    let lastReportEn = rawMole.lastReportEn;

    const moleDiffMult = getMoleDifficultyMult(state.difficulty);
    // Gentle passive exposure cool-down on quiet days (slower Internal Affairs amnesia on Hard/Legendary)
    if (exposure > 0 && lastReportDay < state.day) {
      const decayAmt =
        diff.id === 'hard' || diff.id === 'legendary'
          ? Math.max(1, MOLE_NETWORK_CONFIG.dailyPassiveExposureDecay - 1)
          : MOLE_NETWORK_CONFIG.dailyPassiveExposureDecay;
      exposure = Math.max(0, exposure - decayAmt);
    }

    // Internal Affairs Burn Check ONLY when exposure >= 80% (pure deterministic hash -> zero PRNG drift)
    if (exposure >= MOLE_NETWORK_CONFIG.burnRiskThreshold) {
      const excess = exposure - MOLE_NETWORK_CONFIG.burnRiskThreshold;
      const burnProb = clamp(
        (MOLE_NETWORK_CONFIG.burnCheckBaseProb + excess * MOLE_NETWORK_CONFIG.burnCheckPerExcessPoint) *
          moleDiffMult,
        0.1,
        0.85
      );
      const rollFloat =
        (hashMoleKey(`burn:${state.seed}:${state.day}:${rawMole.agency}`) % 10_000) / 10_000;
      if (rollFloat < burnProb) {
        burnedAgencies.push({ ...rawMole, exposure });
        continue;
      }
    }

    // Honest Early Warning Intel from Police / FBI Moles when player Heat enters raid territory
    const curHeat = safeNonNeg(state.heat);
    if (
      !opts.layingLow &&
      curHeat >= diff.raidHeatThreshold &&
      lastReportDay <= state.day - 3 &&
      ((rawMole.agency === 'fbi' && (curHeat >= 75 || getWantedStars(nextPoints) >= 3)) ||
        (rawMole.agency === 'local_pd' && curHeat < 75))
    ) {
      const codeAr = rawMole.codenameAr || LAW_AGENCY_MAP[rawMole.agency]?.nameAr || rawMole.agency;
      const codeEn = rawMole.codenameEn || LAW_AGENCY_MAP[rawMole.agency]?.nameEn || rawMole.agency;
      lastReportDay = state.day;
      lastReportAr = `إنذار مبكر: حرارة الميدان (${Math.round(curHeat)}%) تضعك على قائمة المداهمات — اختفِ أو هدّئ النشاط الآن.`;
      lastReportEn = `Early Warning: Field Heat (${Math.round(curHeat)}%) puts you on tonight's raid shortlist — lay low or cool off.`;
      warningLogs.push({
        ar: `برقية عاجلة من ${codeAr}: ${lastReportAr}`,
        en: `Urgent wire from ${codeEn}: ${lastReportEn}`,
      });
    }

    survivingMoles.push({
      ...rawMole,
      exposure,
      lastReportDay,
      ...(lastReportAr ? { lastReportAr } : {}),
      ...(lastReportEn ? { lastReportEn } : {}),
    });
  }

  // Law 3.0: Prune expired Kompromat files (40d shelf life), tick active Wiretaps, & compute 1d Mole Raid Tip-Off!
  const freshLeverageFiles = w.leverageFiles.filter(
    (f) => f.expiresDay === undefined || f.expiresDay > state.day
  );
  const expiredKompromatCount = w.leverageFiles.length - freshLeverageFiles.length;
  if (expiredKompromatCount > 0) {
    warningLogs.push({
      ar: `انتهت صلاحية ${expiredKompromatCount} ملف Kompromat قديم وأصبح غير صالح للابتزاز.`,
      en: `${expiredKompromatCount} stale Kompromat file(s) expired and were removed from your vault.`,
    });
  }

  const nextCases: Record<LawAgencyId, number> = { ...w.agencyCases };
  const nextWiretaps = { ...w.activeWiretaps };
  for (const ag of ['local_pd', 'customs_dea', 'fbi', 'interpol'] as LawAgencyId[]) {
    if (nextWiretaps[ag]) {
      // Active wiretaps accelerate case file build (+2%/d) and reveal automatically if player owns Counter-Surveillance Network
      if (w.hasWiretapNetwork && !nextWiretaps[ag]!.detected) {
        nextWiretaps[ag] = { ...nextWiretaps[ag]!, detected: true };
        warningLogs.push({
          ar: `شبكة مكافحة التنصّت رصدت جهاز تنصّت سري تابع لـ ${LAW_AGENCY_MAP[ag].nameAr}! نفّذ تمشيطًا لإزالته فورًا.`,
          en: `Counter-Surveillance detected an active ${LAW_AGENCY_MAP[ag].nameEn} wiretap! Run a Sweep to purge it.`,
        });
      }
      nextCases[ag] = clamp(nextCases[ag] + 2, 0, 100);
    } else if (isCalmToday && nextCases[ag] > 0) {
      nextCases[ag] = Math.max(0, nextCases[ag] - 1);
    }
  }
  // Deterministically plant FBI/DEA wiretap when Case File >= 50% (zero PRNG drift!)
  if (!nextWiretaps.fbi && nextCases.fbi >= 50) {
    const tapRoll = (hashMoleKey(`wiretap:fbi:${state.seed}:${state.day}`) % 100) / 100;
    if (tapRoll < 0.14) {
      nextWiretaps.fbi = { plantedDay: state.day, detected: w.hasWiretapNetwork };
      if (w.hasWiretapNetwork) {
        warningLogs.push({
          ar: 'إنذار تنصّت: شبكة مكافحة المراقبة كشفت زرع تنصّت فيدرالي (FBI) على اتصالاتك!',
          en: 'WIRETAP ALERT: Counter-Surveillance detected a newly planted FBI wiretap on your comms!',
        });
      }
    }
  }
  if (!nextWiretaps.customs_dea && nextCases.customs_dea >= 55) {
    const tapRoll = (hashMoleKey(`wiretap:dea:${state.seed}:${state.day}`) % 100) / 100;
    if (tapRoll < 0.12) {
      nextWiretaps.customs_dea = { plantedDay: state.day, detected: w.hasWiretapNetwork };
      if (w.hasWiretapNetwork) {
        warningLogs.push({
          ar: 'إنذار تنصّت: تم رصد جهاز تتبع DEA على خطوط الشحن الخاصة بك!',
          en: 'WIRETAP ALERT: Counter-Surveillance caught a DEA wiretap on your shipping channels!',
        });
      }
    }
  }

  // Law 4.0: Real Scheduled Warrant & 1-Day Advance Mole Tip-Off (driven by Heat OR Agency Case >= 70%!)
  let nextRaidTipoff =
    w.activeRaidTipoff && w.activeRaidTipoff.scheduledDay >= state.day ? w.activeRaidTipoff : null;
  const curHeatNow = safeNonNeg(state.heat);
  const fbiWarrantReady = nextCases.fbi >= 70;
  const pdWarrantReady = nextCases.local_pd >= 70;
  if (
    !nextRaidTipoff &&
    !opts.layingLow &&
    (curHeatNow >= diff.raidHeatThreshold || fbiWarrantReady || pdWarrantReady)
  ) {
    const threatAgency: LawAgencyId =
      fbiWarrantReady || curHeatNow >= 75 || getWantedStars(nextPoints) >= 3 ? 'fbi' : 'local_pd';
    const insideMole = survivingMoles.find((m) => m.agency === threatAgency && m.untilDay > state.day);
    if (insideMole) {
      nextRaidTipoff = {
        agency: threatAgency === 'fbi' ? 'fbi' : 'police',
        cityId: state.cityId,
        scheduledDay: state.day + 1,
        moleCodenameAr: insideMole.codenameAr,
        moleCodenameEn: insideMole.codenameEn,
      };
    }
  }

  // Clean expired intimidatedAgencies & city-scoped Precinct/Port bribes
  const nextIntimidated: NormalizedWantedState['intimidatedAgencies'] = {};
  for (const [ag, rec] of Object.entries(w.intimidatedAgencies)) {
    if (rec && rec.untilDay > state.day) {
      nextIntimidated[ag as LawAgencyId] = rec;
    }
  }
  const nextPayrollByCity = Object.fromEntries(
    Object.entries(w.precinctPayrollByCity || {}).filter(([, until]) => until > state.day)
  );
  const nextGreenlaneByCity = Object.fromEntries(
    Object.entries(w.portGreenlaneByCity || {}).filter(([, until]) => until > state.day)
  );

  let out: GameState = {
    ...state,
    wanted: {
      ...w,
      points: nextPoints,
      calmStreakDays: nextCalmStreak,
      aftermathFloor: nextAftermathFloor,
      aftermathDaysLeft: nextAftermathDays,
      leverageFiles: freshLeverageFiles,
      compromisedOfficials: survivingMoles,
      agencyCases: nextCases,
      activeWiretaps: nextWiretaps,
      intimidatedAgencies: nextIntimidated,
      precinctPayrollByCity: nextPayrollByCity,
      portGreenlaneByCity: nextGreenlaneByCity,
      activeRaidTipoff: nextRaidTipoff,
    },
  };

  for (const wl of warningLogs) {
    out = pushLawLog(out, 'warn', wl.ar, wl.en);
  }

  for (const burned of burnedAgencies) {
    const cfg = LAW_AGENCY_MAP[burned.agency];
    const prevHeat = safeNonNeg(out.heat);
    const nextHeat = clamp(
      roundTo(prevHeat + MOLE_NETWORK_CONFIG.burnBackfireHeatGain, 1),
      0,
      100
    );
    const nextSusp = clamp(
      roundTo(safeNonNeg(out.suspicion) + MOLE_NETWORK_CONFIG.burnBackfireSuspicionGain, 1),
      0,
      100
    );
    out = { ...out, heat: nextHeat, suspicion: nextSusp };
    out = addWantedPoints(out, MOLE_NETWORK_CONFIG.burnBackfireWpGain, {
      identifyOnAdd: burned.agency === 'fbi' || burned.agency === 'interpol',
      frontCoverApplies: false,
      agency: burned.agency,
    });
    const nameAr = burned.codenameAr || cfg?.nameAr || burned.agency;
    const nameEn = burned.codenameEn || cfg?.nameEn || burned.agency;
    out = pushLawLog(
      out,
      'danger',
      `انكشف جاسوسك! الشؤون الداخلية أسقطت ${nameAr} داخل ${cfg?.nameAr || burned.agency} (+${MOLE_NETWORK_CONFIG.burnBackfireHeatGain}% Heat و+${MOLE_NETWORK_CONFIG.burnBackfireWpGain} WP)!`,
      `MOLE BURNED! Internal Affairs caught ${nameEn} inside ${cfg?.nameEn || burned.agency} (+${MOLE_NETWORK_CONFIG.burnBackfireHeatGain}% Heat & +${MOLE_NETWORK_CONFIG.burnBackfireWpGain} WP)!`
    );
    out = recordLedger(out, {
      category: 'empire',
      kind: 'law_mole_burned',
      cityId: out.cityId,
      heatDelta: roundTo(nextHeat - prevHeat, 1),
      suspicionDelta: MOLE_NETWORK_CONFIG.burnBackfireSuspicionGain,
      titleAr: `انكشاف جاسوس داخل ${cfg?.nameAr || burned.agency}`,
      titleEn: `Mole Burned Inside ${cfg?.nameEn || burned.agency}`,
      detailAr: `الشؤون الداخلية أوقفت ${nameAr} (انكشاف ${burned.exposure ?? 80}%) • +${MOLE_NETWORK_CONFIG.burnBackfireHeatGain}% Heat • +${MOLE_NETWORK_CONFIG.burnBackfireWpGain} WP`,
      detailEn: `Internal Affairs compromised ${nameEn} (${burned.exposure ?? 80}% exposure) • +${MOLE_NETWORK_CONFIG.burnBackfireHeatGain}% Heat • +${MOLE_NETWORK_CONFIG.burnBackfireWpGain} WP`,
      severity: 'danger',
    });
  }

  return out;
}

/**
 * Mole Network 2.0: Records a mathematically verified intercept (raid killed or customs gate cleared)
 * directly on the active mole, incrementing savesCount & exposure and emitting Pager + Ledger proof.
 */
export function recordMoleIntercept(
  state: GameState,
  agency: LawAgencyId,
  kind: 'raid' | 'customs' | 'trial',
  reportAr: string,
  reportEn: string
): GameState {
  const w = normalizeWantedState(state.wanted);
  const idx = w.compromisedOfficials.findIndex((c) => c.agency === agency && c.untilDay > state.day);
  if (idx < 0) return state;

  const target = w.compromisedOfficials[idx];
  const cfg = LAW_AGENCY_MAP[agency];
  const baseExpGain =
    kind === 'raid'
      ? MOLE_NETWORK_CONFIG.interceptExposureGainRaid
      : kind === 'customs'
      ? MOLE_NETWORK_CONFIG.interceptExposureGainCustoms
      : MOLE_NETWORK_CONFIG.interceptExposureGainTrial;
  const expGain = Math.max(4, Math.round(baseExpGain * getMoleDifficultyMult(state.difficulty)));
  const nextExposure = clamp(
    Math.round(safeNonNeg(target.exposure, MOLE_NETWORK_CONFIG.initialExposure) + expGain),
    0,
    100
  );
  const nextSaves = safeNonNegInt(target.savesCount, 0) + 1;
  const updated: CompromisedOfficial = {
    ...target,
    exposure: nextExposure,
    savesCount: nextSaves,
    lastReportDay: state.day,
    lastReportAr: reportAr,
    lastReportEn: reportEn,
  };
  const nextList = [...w.compromisedOfficials];
  nextList[idx] = updated;

  const codeAr = updated.codenameAr || cfg?.nameAr || agency;
  const codeEn = updated.codenameEn || cfg?.nameEn || agency;
  let next: GameState = {
    ...state,
    wanted: {
      ...w,
      compromisedOfficials: nextList,
    },
  };
  next = pushLawLog(
    next,
    'success',
    `إنقاذ ميداني (${codeAr}): ${reportAr} (انكشاف ${nextExposure}%).`,
    `MOLE INTERCEPT (${codeEn}): ${reportEn} (Exposure ${nextExposure}%).`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'law_mole_intercept',
    cityId: state.cityId,
    titleAr: `إنقاذ بواسطة جاسوس (${cfg?.nameAr || agency})`,
    titleEn: `Mole Intercept Save (${cfg?.nameEn || agency})`,
    detailAr: `${codeAr}: ${reportAr} • إنقاذ #${nextSaves} • انكشاف ${nextExposure}%`,
    detailEn: `${codeEn}: ${reportEn} • Save #${nextSaves} • Exposure ${nextExposure}%`,
    severity: 'positive',
  });
}

/**
 * Mole Network 2.0: Active agency-specific favor ("Call in a Favor").
 * Costs cooldown + Exposure (Internal Affairs suspicion), delivering immediate tactical control.
 */
export function callMoleFavor(
  state: GameState,
  agency: LawAgencyId,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = normalizeWantedState(state.wanted);
  const idx = w.compromisedOfficials.findIndex((c) => c.agency === agency && c.untilDay > state.day);
  if (idx < 0) return state;

  const mole = w.compromisedOfficials[idx];
  if (state.day < safeNonNegInt(mole.favorCooldownUntil, 1)) return state;

  const cfg = LAW_AGENCY_MAP[agency];
  const fav = MOLE_NETWORK_CONFIG.favors[agency];
  const nextExposure = clamp(
    Math.round(safeNonNeg(mole.exposure, MOLE_NETWORK_CONFIG.initialExposure) + fav.exposureGain),
    0,
    100
  );
  const nextCd = state.day + fav.cooldownDays;
  const codeAr = mole.codenameAr || cfg.nameAr;
  const codeEn = mole.codenameEn || cfg.nameEn;

  let reportAr = '';
  let reportEn = '';
  let next: GameState = state;
  let heatDeltaLedger = 0;
  let suspDeltaLedger = 0;
  let nextCorridorUntil = w.moleCustomsCorridorUntilDay;

  if (agency === 'local_pd') {
    const immDays = MOLE_NETWORK_CONFIG.favors.local_pd.immunityDays;
    next = {
      ...next,
      policeRaidImmunityUntilDay: Math.max(
        safeNonNeg(next.policeRaidImmunityUntilDay),
        state.day + immDays
      ),
    };
    reportAr = `جمّد دوريات الشرطة المحلية لمدة ${immDays} يومًا (لا يمنع الـ FBI).`;
    reportEn = `Froze Local PD street raids for ${immDays}d (does not block Federal FBI).`;
  } else if (agency === 'customs_dea') {
    const corrDays = MOLE_NETWORK_CONFIG.favors.customs_dea.corridorDays;
    nextCorridorUntil = Math.max(nextCorridorUntil, state.day + corrDays);
    reportAr = `فتح بوابة خلفية بالجمارك (-35% خطر تفتيش دولي لمدة ${corrDays} أيام).`;
    reportEn = `Opened Customs backdoor gate (-35% international customs risk for ${corrDays}d).`;
  } else if (agency === 'fbi') {
    const fbiCfg = MOLE_NETWORK_CONFIG.favors.fbi;
    const heatFloor = getPlayerHeatFloor(state, actorId);
    const prevHeat = safeNonNeg(state.heat);
    const nextHeat = Math.max(heatFloor, roundTo(prevHeat - fbiCfg.heatCut, 1));
    heatDeltaLedger = roundTo(nextHeat - prevHeat, 1);
    next = { ...next, heat: nextHeat };
    next = reduceWantedPoints(next, fbiCfg.wpCut);
    reportAr = `أتلف ملف أدلة فيدرالي (-${fbiCfg.wpCut} WP${heatDeltaLedger < 0 ? ` و${heatDeltaLedger}% Heat` : ''}).`;
    reportEn = `Shredded federal evidence (-${fbiCfg.wpCut} WP${heatDeltaLedger < 0 ? ` & ${heatDeltaLedger}% Heat` : ''}).`;
  } else {
    const intCfg = MOLE_NETWORK_CONFIG.favors.interpol;
    const prevSusp = safeNonNeg(state.suspicion);
    const nextSusp = Math.max(0, roundTo(prevSusp - Math.min(4, intCfg.suspicionCut), 1));
    suspDeltaLedger = roundTo(nextSusp - prevSusp, 1);
    const normCurW = normalizeWantedState(next.wanted);
    next = {
      ...next,
      routeHeat: {},
      suspicion: nextSusp,
      wanted: {
        ...normCurW,
        cleanIdentityCharges: normCurW.cleanIdentityCharges + 2,
        agencyCases: {
          ...normCurW.agencyCases,
          interpol: Math.max(0, normCurW.agencyCases.interpol - 18),
        },
      },
    };
    next = reduceWantedPoints(next, 90);
    reportAr = `مسح سجل المسارات الدولية، فتح +2 عبور يتجاوز النشرة الحمراء 5★، وخفض ملف الإنتربول -18% (-90 WP).`;
    reportEn = `Wiped all Route Heat, granted +2 5★ Red-Notice crossings & cut Interpol Case -18% (-90 WP).`;
  }

  const normAfter = normalizeWantedState(next.wanted);
  const nextList = [...normAfter.compromisedOfficials];
  const refreshedIdx = nextList.findIndex((c) => c.agency === agency && c.untilDay > state.day);
  if (refreshedIdx >= 0) {
    nextList[refreshedIdx] = {
      ...nextList[refreshedIdx],
      exposure: nextExposure,
      favorCooldownUntil: nextCd,
      lastReportDay: state.day,
      lastReportAr: reportAr,
      lastReportEn: reportEn,
    };
  }

  next = {
    ...next,
    wanted: {
      ...normAfter,
      compromisedOfficials: nextList,
      moleCustomsCorridorUntilDay: nextCorridorUntil,
    },
  };

  next = pushLawLog(
    next,
    'success',
    `أمر ميداني (${codeAr}): ${reportAr} (انكشاف الجاسوس الآن ${nextExposure}%).`,
    `MOLE FAVOR (${codeEn}): ${reportEn} (Exposure now ${nextExposure}%).`
  );

  return recordLedger(next, {
    category: 'empire',
    kind: 'law_mole_favor',
    cityId: state.cityId,
    ...(heatDeltaLedger !== 0 ? { heatDelta: heatDeltaLedger } : {}),
    ...(suspDeltaLedger !== 0 ? { suspicionDelta: suspDeltaLedger } : {}),
    titleAr: `خدمة جاسوس نشطة (${cfg.nameAr})`,
    titleEn: `Active Mole Favor (${cfg.nameEn})`,
    detailAr: `${codeAr}: ${reportAr} • انكشاف ${nextExposure}%`,
    detailEn: `${codeEn}: ${reportEn} • Exposure ${nextExposure}%`,
    severity: 'positive',
  });
}

/**
 * Mole Network 2.0: Manage an exposed mole — pay to Cover Tracks (-42% Exposure) or Cut Loose safely.
 */
export function manageCompromisedMole(
  state: GameState,
  agency: LawAgencyId,
  action: MoleManageAction
): GameState {
  if (isActionCrisisLocked(state)) return state;
  if (action !== 'cover_tracks' && action !== 'cut_loose') return state;

  const w = normalizeWantedState(state.wanted);
  const idx = w.compromisedOfficials.findIndex((c) => c.agency === agency && c.untilDay > state.day);
  if (idx < 0) return state;

  const mole = w.compromisedOfficials[idx];
  const cfg = LAW_AGENCY_MAP[agency];
  const codeAr = mole.codenameAr || cfg.nameAr;
  const codeEn = mole.codenameEn || cfg.nameEn;

  if (action === 'cut_loose') {
    const remaining = w.compromisedOfficials.filter((_, i) => i !== idx);
    let next: GameState = {
      ...state,
      wanted: {
        ...w,
        compromisedOfficials: remaining,
      },
    };
    next = pushLawLog(
      next,
      'warn',
      `تم حرق القناة بأمان: أنهيت علاقتك مع ${codeAr} داخل ${cfg.nameAr} قبل تدخل الشؤون الداخلية.`,
      `Burned channel safely: Cut ${codeEn} loose inside ${cfg.nameEn} before Internal Affairs closed in.`
    );
    return recordLedger(next, {
      category: 'empire',
      kind: 'law_mole_cut_loose',
      cityId: state.cityId,
      titleAr: `إنهاء عميل بأمان (${cfg.nameAr})`,
      titleEn: `Cut Mole Loose (${cfg.nameEn})`,
      detailAr: `تم فصل ${codeAr} بدون ارتداد أمني`,
      detailEn: `Severed ${codeEn} cleanly with zero backlash`,
      severity: 'neutral',
    });
  }

  // cover_tracks: pay hush money to cool exposure by -42%
  const curExp = safeNonNeg(mole.exposure, MOLE_NETWORK_CONFIG.initialExposure);
  if (curExp <= 0) return state;

  const cost = getMoleCoverTracksCost(state, agency);
  const paid = spendAnyCash(state, cost);
  if (!paid) return state;

  const nextExposure = Math.max(0, Math.round(curExp - MOLE_NETWORK_CONFIG.coverTracksExposureDrop));
  const nextList = [...w.compromisedOfficials];
  nextList[idx] = {
    ...mole,
    exposure: nextExposure,
    lastReportDay: state.day,
    lastReportAr: `تم طمس أثر التدقيق المالي وتخفيض الانكشاف إلى ${nextExposure}%.`,
    lastReportEn: `Audit trail scrubbed — Internal Affairs exposure cooled to ${nextExposure}%.`,
  };

  let next: GameState = {
    ...paid,
    wanted: {
      ...w,
      compromisedOfficials: nextList,
    },
  };
  next = pushLawLog(
    next,
    'success',
    `تغطية أثر ناجحة (${codeAr}): دفعت $${formatUsd(cost)} وانخفض انكشاف الجاسوس إلى ${nextExposure}%.`,
    `Covered tracks (${codeEn}): Paid $${formatUsd(cost)} — Exposure cooled to ${nextExposure}%.`
  );
  return recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_mole_cover',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: `تغطية أثر جاسوس (${cfg.nameAr})`,
      titleEn: `Covered Mole Tracks (${cfg.nameEn})`,
      detailAr: `${codeAr} • الانكشاف ${Math.round(curExp)}% → ${nextExposure}% • التكلفة -$${formatUsd(cost)}`,
      detailEn: `${codeEn} • Exposure ${Math.round(curExp)}% → ${nextExposure}% • Cost -$${formatUsd(cost)}`,
      severity: 'positive',
    },
    { totalFinesAndBribes: cost }
  );
}

// ============================================================================
// LAW ENFORCEMENT HUB — PERKS, KOMPROMAT INTEL, BLACKMAIL & DIRECT THREATS
// ============================================================================

export function buyLawPerk(state: GameState, perkId: LawPerkId): GameState {
  if (isActionCrisisLocked(state)) return state;
  const cfg = LAW_PERKS[perkId];
  if (!cfg) return state;
  const w = normalizeWantedState(state.wanted);
  if (
    (perkId === 'wiretap' && w.hasWiretapNetwork) ||
    (perkId === 'fixer' && w.hasMediaFixer) ||
    (perkId === 'iron_nerve' && w.hasIronNerve)
  ) {
    return state;
  }
  const perkCost = getLawPerkCost(state, perkId);
  const paid = spendAnyCash(state, perkCost);
  if (!paid) return state;

  const nextWanted: WantedState = {
    ...w,
    ...(perkId === 'wiretap' ? { hasWiretapNetwork: true } : {}),
    ...(perkId === 'fixer' ? { hasMediaFixer: true } : {}),
    ...(perkId === 'iron_nerve' ? { hasIronNerve: true } : {}),
  };

  let next = pushLawLog(
    { ...paid, wanted: nextWanted },
    'success',
    `تم تفعيل أداة النفوذ القانوني: ${cfg.nameAr} (-$${formatUsd(perkCost)}).`,
    `Unlocked Law Enforcement Perk: ${cfg.nameEn} (-$${formatUsd(perkCost)}).`
  );
  next = recordLedger(
    next,
    {
      category: 'empire',
      kind: `law_perk_${perkId}`,
      cityId: state.cityId,
      cashDelta: -perkCost,
      titleAr: `تفعيل أداة قانونية: ${cfg.nameAr}`,
      titleEn: `Unlocked Law Perk: ${cfg.nameEn}`,
      detailAr: cfg.descAr,
      detailEn: cfg.descEn,
      severity: 'positive',
    },
    { totalFinesAndBribes: perkCost }
  );
  return next;
}

export function getGatherIntelCost(
  state: GameState,
  agency: LawAgencyId,
  requestedTier?: LeverageTier
): number {
  const cfg = LAW_AGENCY_MAP[agency];
  if (!cfg) return 10_000;
  const w = normalizeWantedState(state.wanted);
  const stars = getPlayerWantedStars(state);
  const pressure = getLawPressureMultiplier(stars, state.heat);
  const wiretapMult = w.hasWiretapNetwork ? WANTED_CONFIG.wiretapCostMult : 1.0;
  const tierMult =
    requestedTier === 1 ? 0.65 : requestedTier === 2 ? 1.15 : requestedTier === 3 ? 1.9 : 1.0;
  const nw =
    safeNonNeg(state.dirtyCash) +
    safeNonNeg(state.cleanCash) +
    safeNonNeg(state.bank?.checking) +
    safeNonNeg(state.bank?.offshore);
  const rateMap: Record<LawAgencyId, number> = {
    local_pd: 0.008,
    customs_dea: 0.014,
    fbi: 0.022,
    interpol: 0.028,
  };
  return computeElasticWealthCost(nw, {
    floor: Math.round(cfg.gatherCost * tierMult),
    graceThreshold: 300_000,
    baseRate: (rateMap[agency] ?? 0.014) * tierMult,
    contextMult: pressure * wiretapMult,
    roundStep: 500,
  });
}

export function gatherAgencyIntel(
  state: GameState,
  agency: LawAgencyId,
  requestedTier?: LeverageTier
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const cfg = LAW_AGENCY_MAP[agency];
  if (!cfg) return state;
  const w = normalizeWantedState(state.wanted);
  if (state.day < w.intelCooldownUntil || w.leverageFiles.length >= WANTED_CONFIG.maxLeverageFiles) {
    return state;
  }
  const rank = normalizeReputationState(state.reputation).rank;
  if (requestedTier === 3 && !w.hasWiretapNetwork && rank < 6) {
    return state;
  }

  const cost = getGatherIntelCost(state, agency, requestedTier);
  const paid = spendAnyCash(state, cost);
  if (!paid) return state;

  const r = nextRand(paid.prngState);
  const tier: LeverageTier =
    requestedTier === 1 || requestedTier === 2 || requestedTier === 3
      ? requestedTier
      : w.hasWiretapNetwork
      ? r.value < WANTED_CONFIG.wiretapTier3Chance
        ? 3
        : 2
      : r.value < WANTED_CONFIG.standardTier2Chance
      ? 2
      : 1;
  const lbl = LEVERAGE_LABELS[agency][tier];
  // Unsigned modulo guarantees deterministic non-negative IDs even when Mulberry32 state is signed negative
  const idSuffix = (r.nextState >>> 0) % 10_000;
  const file: LeverageFile = {
    id: `komp_${agency}_${state.day}_${idSuffix}`,
    agency,
    tier,
    acquiredDay: state.day,
    expiresDay: state.day + 40,
    labelAr: lbl.ar,
    labelEn: lbl.en,
  };
  const baseCd =
    requestedTier === 3 ? 4 : requestedTier === 1 ? 2 : WANTED_CONFIG.intelCooldownDays;
  const cd = w.hasWiretapNetwork ? Math.max(2, baseCd - 1) : baseCd;

  let next: GameState = {
    ...paid,
    prngState: r.nextState,
    wanted: {
      ...w,
      leverageFiles: [file, ...w.leverageFiles].slice(0, WANTED_CONFIG.maxLeverageFiles),
      intelCooldownUntil: state.day + cd,
    },
  };
  next = pushLawLog(
    next,
    'success',
    `استخبارات المافيا: حصلت على ملف ابتزاز Tier ${tier} ضد ${cfg.nameAr} (${lbl.ar}) مقابل $${formatUsd(cost)}.`,
    `Syndicate Intel: Acquired Tier ${tier} Kompromat on ${cfg.nameEn} (${lbl.en}) for $${formatUsd(cost)}.`
  );
  next = recordLedger(
    next,
    {
      category: 'empire',
      kind: 'law_gather_intel',
      cityId: state.cityId,
      cashDelta: -cost,
      titleAr: `جمع ملف ابتزاز T${tier}: ${cfg.nameAr}`,
      titleEn: `Gathered T${tier} Kompromat: ${cfg.nameEn}`,
      detailAr: lbl.ar,
      detailEn: lbl.en,
      severity: 'neutral',
    },
    { totalFinesAndBribes: cost }
  );
  return next;
}

export interface BlackmailPreview {
  successChancePct: number;
  wpReductionExpunge: number;
  wpReductionCompromise: number;
  heatReductionExpunge: number;
  compromiseStrengthPct: number;
  suspicionGain: number;
  failHeatGain: number;
  failWpGain: number;
  jurisdictionScalePct: number;
}

export function getBlackmailJurisdictionMult(agency: LawAgencyId, stars: WantedStars): number {
  if (agency === 'local_pd' && stars >= 3) return WANTED_CONFIG.blackmail.localPdJurisdictionMult;
  if (agency === 'customs_dea' && stars >= 4) return WANTED_CONFIG.blackmail.customsDeaJurisdictionMult;
  return 1.0;
}

export function getBlackmailPreview(
  state: GameState,
  file: LeverageFile,
  actorId: string = 'player'
): BlackmailPreview {
  const bm = WANTED_CONFIG.blackmail;
  const cfg = LAW_AGENCY_MAP[file.agency];
  const w = normalizeWantedState(state.wanted);
  const stars = getWantedStars(w.points);
  const isGodfather = state.council?.godfatherId === actorId;
  const rawOdds =
    (cfg?.baseBlackmailChance ?? bm.defaultBaseChance) +
    (file.tier - 1) * bm.tierChanceBonus +
    (w.hasMediaFixer ? bm.fixerChanceBonus : 0) +
    (isGodfather ? bm.godfatherChanceBonus : 0);
  const successChancePct = clamp(Math.round(rawOdds), bm.minChancePct, bm.maxChancePct);
  const baseWpCut = file.tier === 3 ? bm.tier3WpCut : file.tier === 2 ? bm.tier2WpCut : bm.tier1WpCut;
  const jurisMult = getBlackmailJurisdictionMult(file.agency, stars);

  return {
    successChancePct,
    wpReductionExpunge: Math.round(baseWpCut * jurisMult),
    wpReductionCompromise: bm.compromiseWpCut,
    heatReductionExpunge: bm.expungeHeatCut,
    compromiseStrengthPct:
      file.tier === 3
        ? bm.tier3CompromisePct
        : file.tier === 2
        ? bm.tier2CompromisePct
        : bm.tier1CompromisePct,
    suspicionGain: w.hasMediaFixer ? bm.fixerSuspicionGain : bm.baseSuspicionGain,
    failHeatGain: bm.failHeatGain,
    failWpGain: bm.failWpGain,
    jurisdictionScalePct: Math.round(jurisMult * 100),
  };
}

/** Pure outcome helper: applies successful Blackmail (Expunge or Institutional Mole). */
function applyBlackmailSuccess(
  nextIn: GameState,
  origState: GameState,
  file: LeverageFile,
  cfg: LawAgencyConfig,
  preview: BlackmailPreview,
  mode: BlackmailMode,
  heatFloor: number
): GameState {
  const bm = WANTED_CONFIG.blackmail;
  const nextSusp = clamp(roundTo(safeNonNeg(nextIn.suspicion) + preview.suspicionGain, 1), 0, 100);

  if (mode === 'expunge') {
    const curHeat = safeNonNeg(nextIn.heat);
    const nextHeat = Math.max(heatFloor, roundTo(curHeat - preview.heatReductionExpunge, 1));
    const actualHeatDrop = Math.max(0, roundTo(safeNonNeg(origState.heat) - nextHeat, 1));
    const prevWp = normalizeWantedState(origState.wanted).points;
    const normExpW = normalizeWantedState(nextIn.wanted);
    let next: GameState = {
      ...nextIn,
      heat: nextHeat,
      suspicion: nextSusp,
      wanted: {
        ...normExpW,
        agencyCases: {
          ...normExpW.agencyCases,
          [file.agency]: Math.max(0, normExpW.agencyCases[file.agency] - (file.tier === 3 ? 32 : file.tier === 2 ? 22 : 14)),
        },
      },
    };
    next = reduceWantedPoints(next, preview.wpReductionExpunge);
    const actualWpDrop = Math.max(0, prevWp - normalizeWantedState(next.wanted).points);
    next = shiftUnderworldRep(
      next,
      bm.expungeUnderworldPenalty,
      `ابتزاز مسؤول في ${cfg.nameAr} لشطب ملفاتك`,
      `Blackmailed ${cfg.nameEn} official to expunge files`
    );
    next = pushLawLog(
      next,
      'success',
      `ابتزاز ناجح ضد ${cfg.nameAr}! تم شطب -${actualWpDrop} WP${actualHeatDrop > 0 ? ` وخفض -${actualHeatDrop}% Heat` : ''}.`,
      `Blackmail succeeded against ${cfg.nameEn}! Expunged -${actualWpDrop} WP${actualHeatDrop > 0 ? ` & -${actualHeatDrop}% Heat` : ''}.`
    );
    return recordLedger(next, {
      category: 'empire',
      kind: 'law_blackmail_expunge',
      cityId: origState.cityId,
      ...(actualHeatDrop > 0 ? { heatDelta: -actualHeatDrop } : {}),
      suspicionDelta: preview.suspicionGain,
      titleAr: `ابتزاز ناجح: شطب ملف (${cfg.nameAr})`,
      titleEn: `Blackmail Success: File Expunged (${cfg.nameEn})`,
      detailAr: `-${actualWpDrop} مطلوبية${actualHeatDrop > 0 ? ` • -${actualHeatDrop}% حرارة` : ''} • +${preview.suspicionGain}% شك`,
      detailEn: `-${actualWpDrop} WP${actualHeatDrop > 0 ? ` • -${actualHeatDrop}% Heat` : ''} • +${preview.suspicionGain}% Suspicion`,
      severity: 'positive',
    });
  }

  const strength = preview.compromiseStrengthPct / 100;
  const untilDay = origState.day + WANTED_CONFIG.compromiseDurationDays;
  const normW = normalizeWantedState(nextIn.wanted);
  const existingMole = normW.compromisedOfficials.find(
    (c) => c.agency === file.agency && c.untilDay > origState.day
  );
  const filteredComp = normW.compromisedOfficials.filter((c) => c.agency !== file.agency);
  const persona = getMolePersona(file.agency, origState.seed ^ (origState.day * 37));
  const recruitedMole: CompromisedOfficial = {
    agency: file.agency,
    untilDay: existingMole ? Math.max(existingMole.untilDay, untilDay) : untilDay,
    strength: existingMole ? Math.max(existingMole.strength, strength) : strength,
    codenameAr: existingMole?.codenameAr || persona.codenameAr,
    codenameEn: existingMole?.codenameEn || persona.codenameEn,
    roleAr: existingMole?.roleAr || persona.roleAr,
    roleEn: existingMole?.roleEn || persona.roleEn,
    recruitedDay: existingMole?.recruitedDay ?? origState.day,
    exposure: existingMole
      ? Math.min(existingMole.exposure ?? MOLE_NETWORK_CONFIG.initialExposure, MOLE_NETWORK_CONFIG.initialExposure)
      : MOLE_NETWORK_CONFIG.initialExposure,
    savesCount: existingMole?.savesCount ?? 0,
    favorCooldownUntil: existingMole
      ? Math.min(existingMole.favorCooldownUntil ?? origState.day, origState.day)
      : origState.day,
    lastReportDay: origState.day,
    lastReportAr: 'تم التجنيد بنجاح — القناة المشفرة مفتوحة وجاهزة للأوامر الميدانية.',
    lastReportEn: 'Asset flipped — encrypted channel live and ready for field favors.',
  };
  let next: GameState = {
    ...nextIn,
    suspicion: nextSusp,
    wanted: {
      ...normW,
      compromisedOfficials: [recruitedMole, ...filteredComp].slice(
        0,
        WANTED_CONFIG.maxCompromisedOfficials
      ),
    },
  };
  next = reduceWantedPoints(next, preview.wpReductionCompromise);
  next = shiftUnderworldRep(
    next,
    bm.compromiseUnderworldPenalty,
    `تجنيد مسؤول مُبتَز داخل ${cfg.nameAr}`,
    `Compromised official inside ${cfg.nameEn}`
  );
  next = pushLawLog(
    next,
    'success',
    `اختراق مؤسسي! أصبح لديك مسؤول مُبتَز داخل ${cfg.nameAr} لمدة ${WANTED_CONFIG.compromiseDurationDays} يومًا (-${preview.compromiseStrengthPct}% ضغط وجمارك/مداهمات).`,
    `Institutional Mole! Compromised a ${cfg.nameEn} official for ${WANTED_CONFIG.compromiseDurationDays}d (-${preview.compromiseStrengthPct}% agency pressure).`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'law_blackmail_compromise',
    cityId: origState.cityId,
    suspicionDelta: preview.suspicionGain,
    titleAr: `مسؤول مُخترَق داخل ${cfg.nameAr}`,
    titleEn: `Compromised Official (${cfg.nameEn})`,
    detailAr: `كبت ضغط الجهة -${preview.compromiseStrengthPct}% لمدة ${WANTED_CONFIG.compromiseDurationDays} يومًا`,
    detailEn: `-${preview.compromiseStrengthPct}% agency pressure for ${WANTED_CONFIG.compromiseDurationDays}d`,
    severity: 'positive',
  });
}

/** Pure outcome helper: applies Blackmail counter-investigation backfire. */
function applyBlackmailBackfire(
  nextIn: GameState,
  origState: GameState,
  file: LeverageFile,
  cfg: LawAgencyConfig,
  preview: BlackmailPreview,
  hasMediaFixer: boolean,
  actorId: string
): GameState {
  const bm = WANTED_CONFIG.blackmail;
  const failSusp = hasMediaFixer ? bm.failFixerSuspicionGain : bm.failBaseSuspicionGain;
  const prevHeat = safeNonNeg(origState.heat);
  const nextHeat = clamp(roundTo(safeNonNeg(nextIn.heat) + preview.failHeatGain, 1), 0, 100);
  let next: GameState = {
    ...nextIn,
    heat: nextHeat,
    suspicion: clamp(roundTo(safeNonNeg(nextIn.suspicion) + failSusp, 1), 0, 100),
  };
  next = addWantedPoints(next, preview.failWpGain, {
    identifyOnAdd: file.agency === 'fbi' || file.agency === 'interpol',
    frontCoverApplies: false,
    actorId,
    agency: file.agency,
  });
  next = pushLawLog(
    next,
    'danger',
    `فشل الابتزاز وانكشف الملف! ${cfg.nameAr} فتحت تحقيقًا مضادًا (+${preview.failHeatGain}% Heat و+${preview.failWpGain} WP).`,
    `Blackmail backfired! ${cfg.nameEn} opened a counter-investigation (+${preview.failHeatGain}% Heat & +${preview.failWpGain} WP).`
  );
  return recordLedger(next, {
    category: 'empire',
    kind: 'law_blackmail_fail',
    cityId: origState.cityId,
    heatDelta: roundTo(nextHeat - prevHeat, 1),
    suspicionDelta: failSusp,
    titleAr: `فشل ابتزاز مسؤول (${cfg.nameAr})`,
    titleEn: `Blackmail Backfire (${cfg.nameEn})`,
    detailAr: `+${preview.failHeatGain}% حرارة • +${preview.failWpGain} مطلوبية`,
    detailEn: `+${preview.failHeatGain}% Heat • +${preview.failWpGain} WP`,
    severity: 'danger',
  });
}

export function executeBlackmailOfficial(
  state: GameState,
  fileId: string,
  mode: BlackmailMode,
  actorId: string = 'player'
): GameState {
  if (isActionCrisisLocked(state)) return state;
  const w = normalizeWantedState(state.wanted);
  if (state.day < w.blackmailCooldownUntil) return state;
  const file = w.leverageFiles.find((f) => f.id === fileId);
  if (!file) return state;
  const cfg = LAW_AGENCY_MAP[file.agency];
  if (!cfg) return state;

  const heatFloor = getPlayerHeatFloor(state, actorId);
  if (
    mode === 'expunge' &&
    w.points <= 0 &&
    safeNonNeg(state.heat) <= Math.max(WANTED_CONFIG.blackmail.expungeMinHeatCutoff, heatFloor)
  ) {
    return state;
  }

  const preview = getBlackmailPreview(state, file, actorId);
  const remainingFiles = w.leverageFiles.filter((f) => f.id !== fileId);
  const r = nextRand(state.prngState);
  const succeeded = r.value * 100 <= preview.successChancePct;

  const baseNext: GameState = {
    ...state,
    prngState: r.nextState,
    wanted: {
      ...w,
      leverageFiles: remainingFiles,
      blackmailCooldownUntil: state.day + WANTED_CONFIG.blackmailCooldownDays,
    },
  };

  return succeeded
    ? applyBlackmailSuccess(baseNext, state, file, cfg, preview, mode, heatFloor)
    : applyBlackmailBackfire(baseNext, state, file, cfg, preview, w.hasMediaFixer, actorId);
}

export interface DirectThreatPreview {
  eligible: boolean;
  agencyRestricted: boolean;
  lockReasonAr: string;
  lockReasonEn: string;
  successChancePct: number;
  wpReduction: number;
  heatGainOnSuccess: number;
  failHeatGain: number;
  failWpGain: number;
  enforcersCount: number;
  threatPower: number;
}

export function getDirectThreatPreview(
  state: GameState,
  agency: LawAgencyId
): DirectThreatPreview {
  const th = WANTED_CONFIG.threat;
  const cfg = LAW_AGENCY_MAP[agency];
  const w = normalizeWantedState(state.wanted);
  const { localFighters } = computeLocalCombatUnits(state);
  const uw = getPlayerUnderworldAlignment(state);
  const threatPower = computeSyndicateThreatPower(state);
  const powerBonus = Math.min(th.powerBonusCap, Math.round(threatPower / th.powerBonusDivisor));
  const uwBonus = Math.round(uw.threatBonus * 100);
  const perkBonus = w.hasIronNerve ? th.ironNerveChanceBonus : 0;

  const agencyRestricted = !DIRECT_THREAT_ALLOWED_AGENCIES.has(agency);
  const rawOdds = (cfg?.baseThreatChance ?? th.defaultBaseChancePct) + uwBonus + powerBonus + perkBonus;
  const successChancePct = agencyRestricted
    ? 0
    : clamp(Math.round(rawOdds), th.minChancePct, cfg?.threatMaxChance ?? th.defaultMaxChancePct);
  const backlashMult = w.hasIronNerve ? th.ironNerveBacklashMult : 1.0;
  const layingLow = safeNonNegInt(state.heatOps?.layingLowDaysLeft) > 0;

  let lockReasonAr = '';
  let lockReasonEn = '';
  if (agencyRestricted) {
    lockReasonAr =
      'الترهيب المباشر محصور بالشرطة المحلية ومفتشي الميناء فقط — استخدم تمشيط التنصت أو تلفيق RICO أو الوسيط الدبلوماسي للـ FBI والإنتربول.';
    lockReasonEn =
      'Direct Threat applies only to Local PD & Port Inspectors — use Counter-Sweep, Plant RICO, or Diplomatic Liaison for FBI/Interpol.';
  } else if (localFighters < 1) {
    lockReasonAr = 'تحتاج مقاتلاً حرًا واحدًا على الأقل في مدينتك.';
    lockReasonEn = 'Requires at least 1 local free fighter.';
  } else if (state.day < w.threatCooldownUntil) {
    lockReasonAr = `مهلة انتظار: متاح بعد ${w.threatCooldownUntil - state.day} يوم.`;
    lockReasonEn = `Cooldown active: ready in ${w.threatCooldownUntil - state.day}d.`;
  } else if (layingLow || isActionCrisisLocked(state)) {
    lockReasonAr = 'متوقف أثناء الأزمات أو الاختفاء.';
    lockReasonEn = 'Blocked during crises or Go Dark.';
  }

  return {
    eligible: Boolean(cfg) && !agencyRestricted && lockReasonEn === '',
    agencyRestricted,
    lockReasonAr,
    lockReasonEn,
    successChancePct,
    wpReduction: cfg?.threatWpCut ?? th.defaultWpCut,
    heatGainOnSuccess: w.points <= 0 ? th.unprovokedHeatGain : th.normalHeatGain,
    failHeatGain: Math.round(th.baseFailHeatGain * backlashMult),
    failWpGain: Math.round(th.baseFailWpGain * backlashMult),
    enforcersCount: localFighters,
    threatPower,
  };
}

export function executeDirectThreat(
  state: GameState,
  agency: LawAgencyId,
  actorId: string = 'player'
): GameState {
  const cfg = LAW_AGENCY_MAP[agency];
  if (!cfg) return state;
  const preview = getDirectThreatPreview(state, agency);
  if (!preview.eligible) return state;

  const th = WANTED_CONFIG.threat;
  const w = normalizeWantedState(state.wanted);
  const r = nextRand(state.prngState);
  const succeeded = r.value * 100 <= preview.successChancePct;
  const prevHeat = safeNonNeg(state.heat);

  let next: GameState = {
    ...state,
    prngState: r.nextState,
    wanted: {
      ...w,
      threatCooldownUntil:
        state.day +
        (w.points <= 0
          ? WANTED_CONFIG.threatCooldownDays + WANTED_CONFIG.threatUnprovokedExtraCd
          : WANTED_CONFIG.threatCooldownDays),
    },
  };

  if (succeeded) {
    const nextHeat = clamp(roundTo(prevHeat + preview.heatGainOnSuccess, 1), 0, 100);
    // L-02 Fix: Direct Threat writes ONLY to `intimidatedAgencies`, NEVER fabricating a phantom mole in `compromisedOfficials`!
    const normNextW = normalizeWantedState(next.wanted);
    let nextIntimidated = { ...normNextW.intimidatedAgencies };
    if (agency !== 'local_pd') {
      const threatSuppStrength =
        (agency === 'customs_dea'
          ? th.customsThreatSuppressionPct
          : agency === 'fbi'
          ? th.fbiThreatSuppressionPct
          : th.interpolThreatSuppressionPct) / 100;
      const threatUntil = state.day + th.agencyThreatSuppressionDays;
      const existing = nextIntimidated[agency];
      nextIntimidated = {
        ...nextIntimidated,
        [agency]: {
          untilDay: existing ? Math.max(existing.untilDay, threatUntil) : threatUntil,
          suppression: existing ? Math.max(existing.suppression, threatSuppStrength) : threatSuppStrength,
        },
      };
    }
    next = {
      ...next,
      heat: nextHeat,
      wanted: {
        ...normNextW,
        intimidatedAgencies: nextIntimidated,
      },
      ...(agency === 'local_pd'
        ? {
            policeRaidImmunityUntilDay: Math.max(
              safeNonNeg(next.policeRaidImmunityUntilDay),
              state.day + th.localPdImmunityDays
            ),
          }
        : {}),
    };
    next = reduceWantedPoints(next, preview.wpReduction);
    next = shiftUnderworldRep(
      next,
      th.successUnderworldPenalty,
      `ترهيب وتهديد مباشر لمسؤول في ${cfg.nameAr}`,
      `Intimidated ${cfg.nameEn} official via direct threat`
    );
    next = pushLawLog(
      next,
      'success',
      `رضخ المسؤول للتهديد! ${cfg.nameAr} تراجعت وأسقطت -${preview.wpReduction} WP (سمعتك تميل نحو The Infamous).`,
      `Threat worked! ${cfg.nameEn} backed down (-${preview.wpReduction} WP; standing shifted toward The Infamous).`
    );
    return recordLedger(next, {
      category: 'gang',
      kind: 'law_threat_success',
      cityId: state.cityId,
      heatDelta: roundTo(nextHeat - prevHeat, 1),
      titleAr: `تهديد ناجح ضد ${cfg.nameAr}`,
      titleEn: `Direct Threat Succeeded (${cfg.nameEn})`,
      detailAr: `-${preview.wpReduction} مطلوبية • +${preview.heatGainOnSuccess}% حرارة • ${th.successUnderworldPenalty} سمعة الرهبة`,
      detailEn: `-${preview.wpReduction} WP • +${preview.heatGainOnSuccess}% Heat • ${th.successUnderworldPenalty} Infamy UP`,
      severity: 'warn',
    });
  }

  const nextHeat = clamp(roundTo(prevHeat + preview.failHeatGain, 1), 0, 100);
  next = { ...next, heat: nextHeat };
  // QA-03 Fix: Match Codex Ch. 11 — Ghost identity stays capped at 1★ (299 WP) until first actual arrest!
  next = addWantedPoints(next, preview.failWpGain, {
    identifyOnAdd: false,
    frontCoverApplies: false,
    actorId,
    agency,
  });
  next = shiftUnderworldRep(
    next,
    th.failUnderworldPenalty,
    `تهديد فاشل ضد ${cfg.nameAr}`,
    `Failed threat against ${cfg.nameEn}`
  );
  next = pushLawLog(
    next,
    'danger',
    `ارتداد عنيف! رفضت ${cfg.nameAr} التهديد وصعّدت المطاردة (+${preview.failHeatGain}% Heat و+${preview.failWpGain} WP)!`,
    `Severe Backlash! ${cfg.nameEn} defied your threat and escalated (+${preview.failHeatGain}% Heat & +${preview.failWpGain} WP)!`
  );
  return recordLedger(next, {
    category: 'gang',
    kind: 'law_threat_fail',
    cityId: state.cityId,
    heatDelta: roundTo(nextHeat - prevHeat, 1),
    titleAr: `فشل تهديد ${cfg.nameAr} (ارتداد أمني)`,
    titleEn: `Threat Backlash (${cfg.nameEn})`,
    detailAr: `+${preview.failHeatGain}% حرارة • +${preview.failWpGain} مطلوبية`,
    detailEn: `+${preview.failHeatGain}% Heat • +${preview.failWpGain} WP`,
    severity: 'danger',
  });
}
