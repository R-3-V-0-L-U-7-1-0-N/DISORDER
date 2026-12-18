import { CouncilRival, GameState, SyndicateWorldState } from './types';

/**
 * Pure Cycle-Free Mafia Sync & Alliance Helpers (v5.3.2 Emergency Integrity Seal):
 * Eliminates Split-Brain Desync between `state.rivals` and `state.syndicateWorld.dons`,
 * and provides a Single Source of Truth for Blood Alliance checks & Guaranteed Election Votes.
 */

/** Pure Blood Alliance lookup usable across economy, council, warfare & UI with zero cycles. */
export function hasBloodAllianceBetween(
  warfare: GameState['warfare'] | undefined,
  actorA: string,
  actorB: string
): boolean {
  if (!warfare?.bloodAlliances?.length) return false;
  return warfare.bloodAlliances.some(
    (a) =>
      (a.actorA === actorA && a.actorB === actorB) ||
      (a.actorB === actorA && a.actorA === actorB)
  );
}

/**
 * Propagates mutated `state.rivals` fields (`relation`, `bribedForElection`, `netWorth`,
 * `disruptedDaysLeft`, `lastActionAr/En`, `betrayedByPlayer`) directly into `syndicateWorld.dons`
 * so Diplomacy, Fog of War, Blood Alliances, and Vassal Loyalty NEVER see stale data.
 */
export function syncRivalsToSyndicateWorld(
  syndicateWorld: SyndicateWorldState | undefined,
  nextRivals: CouncilRival[]
): SyndicateWorldState | undefined {
  if (!syndicateWorld || !syndicateWorld.dons) return syndicateWorld;
  let changed = false;
  const nextDons = { ...syndicateWorld.dons };
  for (const r of nextRivals) {
    const existing = nextDons[r.id];
    if (!existing) continue;
    const nextDisrupt = r.disruptedDaysLeft ?? existing.disruptedDaysLeft;
    const nextBetrayed = r.betrayedByPlayer ?? existing.betrayedByPlayer;
    if (
      existing.relation !== r.relation ||
      existing.bribedForElection !== r.bribedForElection ||
      existing.netWorth !== r.netWorth ||
      existing.disruptedDaysLeft !== nextDisrupt ||
      existing.lastActionAr !== r.lastActionAr ||
      existing.lastActionEn !== r.lastActionEn ||
      existing.betrayedByPlayer !== nextBetrayed
    ) {
      nextDons[r.id] = {
        ...existing,
        relation: r.relation,
        bribedForElection: r.bribedForElection,
        netWorth: r.netWorth,
        disruptedDaysLeft: nextDisrupt,
        lastActionAr: r.lastActionAr,
        lastActionEn: r.lastActionEn,
        ...(nextBetrayed !== undefined ? { betrayedByPlayer: nextBetrayed } : {}),
      };
      changed = true;
    }
  }
  return changed ? { ...syndicateWorld, dons: nextDons } : syndicateWorld;
}

/**
 * Single Source of Truth for Guaranteed Election Votes across `castElectionVote`,
 * `CouncilTab`, and `ElectionModal`:
 * - Bribed rivals ALWAYS vote for you.
 * - In offline/single-player, non-betrayed rivals auto-support you if:
 *   relation >= 45 OR active Blood Ally OR your sponsored Vassal Don!
 */
export function isRivalAutoSupportingPlayer(
  state: Pick<GameState, 'warfare' | 'syndicateWorld'>,
  rival: Pick<CouncilRival, 'id' | 'bribedForElection' | 'relation' | 'betrayedByPlayer'>,
  opts?: { isOnline?: boolean; actorId?: string; friendlyThreshold?: number }
): boolean {
  if (rival.bribedForElection) return true;
  if (opts?.isOnline) return false;
  if (rival.betrayedByPlayer) return false;
  const actorId = opts?.actorId ?? 'player';
  const thresh = opts?.friendlyThreshold ?? 45;
  if (rival.relation >= thresh) return true;
  if (hasBloodAllianceBetween(state.warfare, actorId, rival.id)) return true;
  if (state.syndicateWorld?.dons?.[rival.id]?.sponsorId === actorId) return true;
  return false;
}
