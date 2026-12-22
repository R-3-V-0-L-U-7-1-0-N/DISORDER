import { describe, expect, it } from 'vitest';
import { createInitialCouncil } from '../../src/engine/council';
import { createInitialState } from '../../src/engine/turnProcessor';
import { normalizeWantedState } from '../../src/engine/wanted';
import { ActionContext, dispatchPlayerAction } from '../actionHandlers';
import { RoomSyncController } from '../roomSync';
import { createRateLimiter, hashAuthToken } from '../security';
import { PlayerSlot, Room } from '../types';

function makeSlot(playerId: string, name: string, seedOffset: number = 0): PlayerSlot {
  const initial = createInitialState('90d', 60050 + seedOffset, 'medium', 'domination');
  return {
    playerId,
    authTokenHash: hashAuthToken(`tok-${playerId}`),
    authTokenExpiresAt: Date.now() + 60_000,
    lastActionSeq: 0,
    socketId: `sock-${playerId}`,
    connected: true,
    disconnectedAt: null,
    name,
    ready: false,
    autoVoteMode: 'manual',
    pendingTravel: null,
    bribedRivals: [],
    betrayedRivals: [],
    state: initial,
  };
}

function makeRoomHarness() {
  const p1 = makeSlot('pl-alpha', 'Alpha Don', 0);
  const p2 = makeSlot('pl-beta', 'Beta Don', 7);
  p1.state.day = 15;
  p1.state.dirtyCash = 400_000;
  p1.state.cleanCash = 150_000;
  p1.state.bank.checking = 150_000;
  p1.state.bank.offshore = 200_000;
  p1.state.bank.offshoreUnlocked = true;
  p1.state.inventory = { cocaine: { qty: 15, avgCost: 1200, purity: 1 } };
  p1.state.rivals = p1.state.rivals.map((r, i) => (i === 0 ? { ...r, relation: 55 } : r));
  if (p1.state.syndicateWorld) {
    const firstId = p1.state.rivals[0].id;
    p1.state.syndicateWorld.dons[firstId] = {
      ...p1.state.syndicateWorld.dons[firstId],
      relation: 55,
    };
  }
  p1.state.wanted = normalizeWantedState({
    ...p1.state.wanted,
    points: 800,
    identified: true,
    agencyCases: { local_pd: 50, customs_dea: 50, fbi: 60, interpol: 65 },
    activeWiretaps: { fbi: { plantedDay: 12, detected: true } },
    leverageFiles: [
      {
        id: 'mp-fbi-t2',
        agency: 'fbi',
        tier: 2,
        acquiredDay: 12,
        expiresDay: 52,
        labelAr: 'تسجيل',
        labelEn: 'FBI Tape',
      },
    ],
  });

  const room: Room = {
    code: 'BL-600',
    hostPlayerId: 'pl-alpha',
    adminPlayerIds: [],
    isLocked: false,
    passwordSalt: null,
    passwordHash: null,
    kickedPlayerIds: [],
    durationMode: '90d',
    difficulty: 'medium',
    gameMode: 'domination',
    sandbox: false,
    sandboxPolicy: 'open',
    seed: 60050,
    prngState: p1.state.prngState,
    day: 15,
    sharedSaturation: p1.state.saturation,
    sharedThirst: p1.state.thirst || {},
    sharedMarketControl: p1.state.marketControl,
    sharedWholesaleListings: [],
    sharedGlobalBulkListings: [],
    sharedMapEvents: [],
    rivals: p1.state.rivals,
    syndicateWorld: p1.state.syndicateWorld,
    warfare: p1.state.warfare,
    council: createInitialCouncil(),
    electionVotes: {},
    electionTimer: null,
    chatMessages: [],
    players: { 'pl-alpha': p1, 'pl-beta': p2 },
  };
  const rooms: Record<string, Room> = { [room.code]: room };
  const sync: RoomSyncController = {
    persistRoom: () => {},
    removeRoom: () => {},
    broadcastRoom: () => {},
    armElectionDeadlineTimer: () => {},
    startSharedElection: () => {},
    checkAndFinalizeSharedElection: () => false,
    tryAdvanceRoomTurn: () => false,
    sweepDisconnectedPlayers: () => {},
  };
  const makeCtx = (slot: PlayerSlot): ActionContext => ({
    room,
    rooms,
    slot,
    clientIp: '127.0.0.1',
    rateLimiter: createRateLimiter(),
    sync,
    emitError: () => {},
    notifyKickedSocket: () => {},
  });

  let seq = 0;
  const run = (slot: PlayerSlot, type: string, payload: Record<string, unknown> = {}) =>
    dispatchPlayerAction(makeCtx(slot), { type, payload, hasActionSeq: true, actionSeq: ++seq });

  return { room, p1, run };
}

describe('v6.0.0 Multiplayer Server Handlers — Bank 2.0, Law 3.0 & Mafia 4.0', () => {
  it('1. Handles Bank 2.0 actions (Swiss Lombard, Pawn Bridge, Refresh Deal Board)', async () => {
    const { p1, run } = makeRoomHarness();
    const prevCheck = p1.state.bank.checking;
    await run(p1, 'bank_take_lombard', { amount: 40_000, termDays: 30 });
    expect(p1.state.bank.checking).toBe(prevCheck + 40_000);
    expect(p1.state.bank.offshorePledged).toBeGreaterThan(0);

    await run(p1, 'bank_take_pawn_loan', { commodityId: 'cocaine', qty: 10, termDays: 10 });
    expect(p1.state.bank.pawnLoan).toBeTruthy();

    await run(p1, 'bank_repay_pawn_loan');
    expect(p1.state.bank.pawnLoan).toBeNull();

    await run(p1, 'bank_refresh_deals');
    expect(p1.state.bank.lendingDeals?.length ?? 0).toBeGreaterThan(0);
  });

  it('2. Handles Law 3.0 actions (Counter-Sweep, Clean Identity, Trial Kompromat)', async () => {
    const { p1, run } = makeRoomHarness();
    await run(p1, 'law_counter_sweep');
    expect(Object.keys(p1.state.wanted?.activeWiretaps || {}).length).toBe(0);

    p1.state.wanted = { ...p1.state.wanted!, agencyOpCooldownUntil: 1 };
    await run(p1, 'law_clean_identity');
    expect(p1.state.wanted?.cleanIdentityCharges).toBeGreaterThan(0);

    p1.state.activeTrial = {
      agency: 'fbi',
      caseStrength: 80,
      bailCost: 10_000,
      pleaFine: 40_000,
      defenseLegalFee: 20_000,
      acquittalChance: 35,
      defenseWinChance: 35,
      seizedCargoValue: 0,
      seizedDirtyCash: 0,
      reasonAr: 'قضية',
      reasonEn: 'Trial',
    };
    await run(p1, 'trial_use_kompromat', { fileId: 'mp-fbi-t2' });
    expect(p1.state.activeTrial.caseStrength).toBeLessThan(80);
    expect(p1.state.activeTrial.kompromatUsed).toBe(true);
  });

  it('3. Handles Mafia 4.0 actions (Sign/Break Treaty, Pay Penance, Initiate/Cancel Plot) and syncs to Room', async () => {
    const { room, p1, run } = makeRoomHarness();
    const targetDonId = p1.state.rivals[0].id;

    await run(p1, 'warfare_sign_treaty', { targetDonId, tier: 'trade' });
    expect(p1.state.warfare?.treaties?.length).toBe(1);
    expect(room.warfare?.treaties?.length).toBe(1);

    await run(p1, 'warfare_break_treaty', { targetDonId });
    expect(p1.state.warfare?.treaties?.length ?? 0).toBe(0);
    expect(p1.state.warfare?.oathbreakerUntilDay).toBeGreaterThan(p1.state.day);

    await run(p1, 'warfare_pay_penance');
    expect(p1.state.warfare?.oathbreakerUntilDay).toBe(0);

    await run(p1, 'warfare_initiate_plot', { kind: 'buy_capo', targetDonId });
    expect(p1.state.warfare?.activePlots?.length).toBe(1);
    const plotId = p1.state.warfare!.activePlots![0].id;

    await run(p1, 'warfare_cancel_plot', { plotId });
    expect(p1.state.warfare?.activePlots?.length ?? 0).toBe(0);
  });
});
