/**
 * Cartel Warfare Engine Facade (Phase 1D Part 2 — L3/L4 Modularized).
 * Preserves 100% backward compatibility for all 15 importing modules while delegating
 * core rules/elimination to `warfareCore.ts`, kinetic operations to `warfareOperations.ts`,
 * and daily warfare simulation to `warfareTick.ts`.
 */

export {
  WARFARE_CONFIG,
  WARFARE_CONSTANTS,
  applyKineticAmmoWear,
  applyWarfareUnderworldStanding,
  archiveResolvedWar,
  canRaidFacilityLocally,
  createInitialWarfareState,
  eliminateSyndicateDon,
  evaluateRivalWarResponse,
  getActivePlayerWars,
  getHostileWarDonsInCity,
  getWarMomentumStatus,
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
  executeStrongholdElimination,
  getStrongholdStrikePreview,
  negotiateWarTruce,
  raidRivalFacility,
  respondToUltimatum,
} from './warfareOperations';
export type { StrongholdStrikePreview } from './warfareOperations';

export {
  MAFIA_AMBUSH_CONSTANTS,
  createMafiaAmbushEncounter,
  maybeTriggerHostileTurfTravelAmbush,
  resolveMafiaAmbushChoice,
} from './mafiaAmbush';
export type { MafiaAmbushResolutionResult } from './mafiaAmbush';

export { processDailyWarfareTick } from './warfareTick';
