import { CouncilRival, GameState, SyndicateWorldState } from './types';

/**
 * Pure Cycle-Free Mafia Sync & Treasury Helpers (v6.9.0 Grand Symmetry Economy Seal):
 * - Eliminates Split-Brain Desync between `state.rivals` and `state.syndicateWorld.dons`.
 * - Preserves real Don liquid `cash` by propagating net-worth deltas instead of resetting to 65%.
 * - Provides atomic Don treasury credit/debit (`adjustSyndicateDonTreasury`) usable across
 *   Banking, Bulk Market, Council, Underworld, Wholesale & Warfare with zero circular imports.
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
 * Reads a Don's live liquid cash accounting for any pending `state.rivals` net-worth mutation.
 */
export function getDonLiquidCash(
  rivals: CouncilRival[] | undefined,
  syndicateWorld: SyndicateWorldState | undefined,
  donId: string
): number {
  const rival = (rivals || []).find((r) => r.id === donId);
  const existing = syndicateWorld?.dons?.[donId];
  if (existing && rival) {
    const nwDelta = Math.round(
      (Number.isFinite(rival.netWorth) ? rival.netWorth : 0) -
        (Number.isFinite(existing.netWorth) ? existing.netWorth : 0)
    );
    const baseCash = Number.isFinite(existing.cash) ? existing.cash : Math.round(existing.netWorth * 0.65);
    return Math.max(0, Math.min(Math.max(0, Math.round(rival.netWorth)), Math.round(baseCash + nwDelta)));
  }
  if (existing) {
    return Math.max(0, Math.round(Number.isFinite(existing.cash) ? existing.cash : 0));
  }
  if (rival) {
    return Math.max(0, Math.round((Number.isFinite(rival.netWorth) ? rival.netWorth : 0) * 0.65));
  }
  return 0;
}

/**
 * Atomically credits or debits a Commission Don's real treasury across BOTH `state.rivals`
 * and `state.syndicateWorld.dons`.
 * - `affectNetWorth = true` (default): expenses/income (gifts, lobbying, bulk trades, plots,
 *   recon, treaties, interest, taxes) update BOTH `cash` and `netWorth`.
 * - `affectNetWorth = false`: pure balance-sheet cash movements (loan principal origination/payoff)
 *   update liquid `cash` without artificially inflating or deflating `netWorth`.
 */
export function adjustSyndicateDonTreasury(
  rivals: CouncilRival[],
  syndicateWorld: SyndicateWorldState | undefined,
  donId: string,
  cashDelta: number,
  opts?: { minFloor?: number; affectNetWorth?: boolean }
): {
  rivals: CouncilRival[];
  syndicateWorld: SyndicateWorldState | undefined;
  actualDelta: number;
} {
  if (!donId || !Number.isFinite(cashDelta) || cashDelta === 0) {
    return { rivals, syndicateWorld, actualDelta: 0 };
  }
  const minFloor = Math.max(0, Math.floor(opts?.minFloor ?? 0));
  const affectNetWorth = opts?.affectNetWorth !== false;
  const rival = (rivals || []).find((r) => r.id === donId);
  const existingDon = syndicateWorld?.dons?.[donId];
  if (!rival && !existingDon) {
    return { rivals, syndicateWorld, actualDelta: 0 };
  }

  const curCash = getDonLiquidCash(rivals, syndicateWorld, donId);
  const curNw = Math.max(
    0,
    Math.round(
      Number.isFinite(rival?.netWorth)
        ? rival!.netWorth
        : Number.isFinite(existingDon?.netWorth)
        ? existingDon!.netWorth
        : curCash
    )
  );

  let applied: number;
  if (cashDelta < 0) {
    const maxDeduct = Math.max(0, curCash - minFloor);
    applied = -Math.min(Math.round(Math.abs(cashDelta)), maxDeduct);
  } else {
    applied = Math.round(cashDelta);
  }

  if (applied === 0) {
    return { rivals, syndicateWorld, actualDelta: 0 };
  }

  const nextCash = Math.max(minFloor, curCash + applied);
  const nextNw = affectNetWorth ? Math.max(minFloor, curNw + applied) : curNw;

  const nextRivals =
    affectNetWorth && rival
      ? rivals.map((r) => (r.id === donId ? { ...r, netWorth: nextNw } : r))
      : rivals;

  const nextWorld =
    syndicateWorld && existingDon
      ? {
          ...syndicateWorld,
          dons: {
            ...syndicateWorld.dons,
            [donId]: {
              ...existingDon,
              cash: nextCash,
              netWorth: nextNw,
            },
          },
        }
      : syndicateWorld;

  return { rivals: nextRivals, syndicateWorld: nextWorld, actualDelta: applied };
}

/**
 * Propagates mutated `state.rivals` fields (`relation`, `bribedForElection`, `netWorth`,
 * `disruptedDaysLeft`, `lastActionAr/En`, `betrayedByPlayer`) directly into `syndicateWorld.dons`
 * AND carries any `netWorth` delta cleanly into `don.cash` so Diplomacy, Fog of War,
 * Blood Alliances, and Treasury Accounting NEVER drift out of sync.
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
      const nwDelta = Math.round(
        (Number.isFinite(r.netWorth) ? r.netWorth : 0) -
          (Number.isFinite(existing.netWorth) ? existing.netWorth : 0)
      );
      const baseCash = Number.isFinite(existing.cash)
        ? existing.cash
        : Math.round((Number.isFinite(existing.netWorth) ? existing.netWorth : 0) * 0.65);
      const nextCash =
        nwDelta !== 0
          ? Math.max(0, Math.min(Math.max(0, Math.round(r.netWorth)), Math.round(baseCash + nwDelta)))
          : baseCash;

      nextDons[r.id] = {
        ...existing,
        relation: r.relation,
        bribedForElection: r.bribedForElection,
        netWorth: r.netWorth,
        cash: nextCash,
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
