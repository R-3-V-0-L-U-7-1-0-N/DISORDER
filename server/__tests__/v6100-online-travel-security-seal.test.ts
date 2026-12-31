import { describe, expect, it } from 'vitest';
import { getRouteTravelMetrics } from '../../src/data/cities';
import { normalizeGangState } from '../../src/data/upgrades';
import { createInitialCouncil } from '../../src/engine/council';
import { createInitialState } from '../../src/engine/turnProcessor';
import { normalizeWantedState } from '../../src/engine/wanted';
import { ActionContext, dispatchPlayerAction } from '../actionHandlers';
import { RoomSyncController } from '../roomSync';
import { createRateLimiter, hashAuthToken } from '../security';
import { PlayerSlot, Room } from '../types';

function makeSlot(playerId: string, name: string): PlayerSlot {
  const initial = createInitialState('90d', 610099, 'medium');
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
    state: initial,
  };
}

function makeHarness() {
  const p1 = makeSlot('p1', 'Host Don');
  const room: Room = {
    code: 'BL-W2T1',
    hostPlayerId: 'p1',
    adminPlayerIds: [],
    isLocked: false,
    passwordSalt: null,
    passwordHash: null,
    kickedPlayerIds: [],
    durationMode: '90d',
    difficulty: 'medium',
    sandbox: false,
    sandboxPolicy: 'open',
    seed: 610099,
    prngState: p1.state.prngState,
    day: 10,
    sharedSaturation: p1.state.saturation,
    sharedThirst: p1.state.thirst || {},
    sharedMarketControl: p1.state.marketControl,
    sharedWholesaleListings: p1.state.wholesaleListings || [],
    sharedMapEvents: p1.state.mapEvents || [],
    rivals: p1.state.rivals,
    council: createInitialCouncil(),
    electionVotes: {},
    electionTimer: null,
    chatMessages: [],
    players: { p1 },
  };
  const rooms: Record<string, Room> = { [room.code]: room };
  const sync: RoomSyncController = {
    persistRoom: () => {},
    removeRoom: (c) => {
      delete rooms[c];
    },
    broadcastRoom: () => {},
    armElectionDeadlineTimer: () => {},
    startSharedElection: () => {},
    checkAndFinalizeSharedElection: () => false,
    tryAdvanceRoomTurn: () => false,
    sweepDisconnectedPlayers: () => {},
  };
  const makeCtx = (): ActionContext => ({
    room,
    rooms,
    slot: p1,
    clientIp: '127.0.0.1',
    rateLimiter: createRateLimiter(),
    sync,
    emitError: () => {},
    notifyKickedSocket: () => {},
  });
  return { p1, makeCtx };
}

describe('v6.10.0 — Online MP Security & Geographic Routing Seal', () => {
  it('1. 5★ Biometric Red Notice blocks queue_travel even with Fake Passport unless Customs Bribe is paid', async () => {
    const { p1, makeCtx } = makeHarness();
    p1.state = {
      ...p1.state,
      cityId: 'bronx',
      dirtyCash: 250_000,
      gang: normalizeGangState({ ...p1.state.gang, hasFakePassport: true }),
      wanted: {
        ...normalizeWantedState(p1.state.wanted),
        points: 2100, // 5★ Biometric Red Notice
        identified: true,
      },
    };

    await dispatchPlayerAction(makeCtx(), {
      type: 'queue_travel',
      payload: { cityId: 'medellin', withBribe: false },
      hasActionSeq: true,
      actionSeq: 1,
    });
    expect(p1.pendingTravel).toBeNull();

    await dispatchPlayerAction(makeCtx(), {
      type: 'queue_travel',
      payload: { cityId: 'medellin', withBribe: true },
      hasActionSeq: true,
      actionSeq: 2,
    });
    expect(p1.pendingTravel?.cityId).toBe('medellin');
  });

  it('2. Online queue_travel honors regional route fare discounts (London -> Rotterdam < canonical Rotterdam fare)', async () => {
    const { p1, makeCtx } = makeHarness();
    const regionalFare = getRouteTravelMetrics('london', 'rotterdam').travelCost;
    expect(regionalFare).toBeLessThan(2_200);

    p1.state = {
      ...p1.state,
      cityId: 'london',
      dirtyCash: regionalFare,
      cleanCash: 0,
      bank: { ...p1.state.bank, checking: 0, offshore: 50_000, offshoreUnlocked: true },
    };

    await dispatchPlayerAction(makeCtx(), {
      type: 'queue_travel',
      payload: { cityId: 'rotterdam', withBribe: false },
      hasActionSeq: true,
      actionSeq: 1,
    });
    expect(p1.pendingTravel?.cityId).toBe('rotterdam');
  });
});
