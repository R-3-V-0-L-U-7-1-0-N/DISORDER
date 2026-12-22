/**
 * Cartel Warfare Engine Facade (Phase 1D Part 2 — L3/L4 Modularized).
 * Preserves 100% backward compatibility for all 15 importing modules while delegating
 * core rules/elimination to `warfareCore.ts`, kinetic operations to `warfareOperations.ts`,
 * and daily warfare simulation to `warfareTick.ts`.
 */

export {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  addCityWarzoneHeat,
  applyKineticAmmoWear,
  applyWarfareUnderworldStanding,
  archiveResolvedWar,
  canRaidFacilityLocally,
  createInitialWarfareState,
  eliminateSyndicateDon,
  evaluateRivalWarResponse,
  getActivePlayerWars,
  getActiveWarBetween,
  getHostileWarDonsInCity,
  getWarExhaustionCombatMult,
  getWarMomentumStatus,
  getWarReparationsAmount,
  getWarTruceCost,
  hasValidCasusBelli,
  isAtWar,
  isCommissionSanctioned,
  normalizeWarfareState,
  recordWarClash,
  resolveWarActorName,
  spendWarFunds,
} from './warfareCore';
export type { WarMomentumBand, WarMomentumInfo } from './warfareCore';

export {
  demandSyndicateCapitulation,
  demandWarReparations,
  executeFieldAssassination,
  executeStrongholdElimination,
  getConvoyInterceptPreview,
  getFieldAssassinationPreview,
  getProxyStrikeCost,
  getSendUltimatumPreview,
  getStrongholdStrikePreview,
  getTurfAmbushPreview,
  getUltimatumResponsePreview,
  interceptDonConvoy,
  negotiateWarTruce,
  orderVassalProxyStrike,
  raidRivalFacility,
  respondToUltimatum,
  sendWarUltimatumToDon,
  springTurfAmbushOnDon,
} from './warfareOperations';
export type {
  SendUltimatumPreview,
  StrongholdStrikePreview,
  TacticalStrikePreview,
  UltimatumResponsePreview,
} from './warfareOperations';

export {
  MAFIA_AMBUSH_CONSTANTS,
  createMafiaAmbushEncounter,
  maybeTriggerHostileTurfTravelAmbush,
  resolveMafiaAmbushChoice,
} from './mafiaAmbush';
export type { MafiaAmbushResolutionResult } from './mafiaAmbush';

export { processDailyWarfareTick } from './warfareTick';

export {
  SYMMETRIC_POLITICS_CONFIG,
  WARFARE_DEPTH_CONFIG,
  executeAnonymousPoliceLeak,
  executeCustomUltimatum,
  executePeaceTreaty,
  executePlannedStrike,
  getCustomUltimatumPreview,
  getDonIntelProfile,
  getPeaceTreatyPreview,
  getPerceivedActorProfile,
  getPlannedStrikePreview,
  hasActiveNonAggressionPact,
  plantCartelMole,
  processWarDepthDailyTick,
  proposeJointWarPact,
  respondToPeaceOffer,
  runDonRecon,
  setWarStance,
} from './warfareDepth';
export type {
  CustomUltimatumPreview,
  DonIntelProfile,
  IntelVisibilityLevel,
  PeaceTreatyPreview,
  PerceivedActorProfile,
  PlannedStrikePreview,
} from './warfareDepth';

export {
  DIPLOMACY_CONFIG,
  applyDiplomaticRippleOnHostility,
  areBloodAllies,
  breakBloodAlliance,
  buildFullDonRelationsMatrix,
  callAllyToArms,
  forgeBloodAlliance,
  getActorAllies,
  getAiAssassinationContractCost,
  getAssassinationCost,
  getBloodAllianceCost,
  getBloodAlliancePreview,
  getCartelMoleCost,
  getCommonEnemies,
  getDonEnemies,
  getDonPairRelation,
  getDonReconCost,
  getJointWarPactCost,
  getPoliceLeakCost,
  getStrikeApproachPrepCost,
  getTreatyDefaultDailyIndemnity,
  getUltimatumDailyIndemnity,
  processDiplomacyDailyTick,
  respondToCallToArms,
  shiftDonPairRelation,
} from './warfareDiplomacy';
export type { BloodAlliancePreview } from './warfareDiplomacy';

export {
  TREATY_CONFIG,
  TREATY_TIER_ORDER,
  breakDiplomaticTreaty,
  getActiveTreatyBetween,
  getBloodPricePenanceCost,
  getDefensiveOverwatchBonus,
  getDiplomaticTreatyPreview,
  getOathbreakerPenalties,
  getTradePactModifiers,
  hasActiveBloodVendetta,
  hasTreatyTierOrHigher,
  payBloodPricePenance,
  processTreatiesDailyTick,
  signDiplomaticTreaty,
  triggerDefensivePactAutoJoin,
} from './warfareTreaties4';
export type { DiplomaticTreatyPreview, OathbreakerPenalties } from './warfareTreaties4';

export {
  PLOTS4_CONFIG,
  cancelSecretPlot,
  executeSecretPlot,
  getSecretPlotCost,
  initiateSecretPlot,
  manageCartelMole,
  processPlotsDailyTick,
  resolveVassalMutiny,
  weaponizeLawMoleAgainstDon,
} from './warfarePlots4';
