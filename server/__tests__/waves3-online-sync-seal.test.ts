import type { Server } from 'socket.io';
import { describe, expect, it } from 'vitest';
import { createInitialCouncil } from '../../src/engine/council';
import { createInitialState } from '../../src/engine/turnProcessor';
import { ActionContext, dispatchPlayerAction } from '../actionHandlers';
import { createLogger } from '../logger';
import {
  ROOM_SYNC_CONSTANTS,
  RoomSyncController,
  createRoomSyncController,
} from '../roomSync';
import { createRateLimiter, hashAuthToken } from '../security';
import { RoomStore } from '../store';
import { PlayerSlot, Room } from '../types';

function makeSlot(playerId: string, name: string, seedOffset: number = 0): PlayerSlot {
  const initial = createInitialState('90d', 88200 + seedOffset, 'medium', 'domination');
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
  const p1 = makeSlot('pl-host', 'Host Don', 0);
  const p2 = makeSlot('pl-guest', 'Guest Don', 19);
  p1.state.day = 15;
  p2.state.day = 15;
  p1.state.dirtyCash = 250_000;
  p2.state.dirtyCash = 250_000;

  const room: Room = {
    code: 'BL-W3S',
    hostPlayerId: p1.playerId,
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
    seed: 88200,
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
    players: { [p1.playerId]: p1, [p2.playerId]: p2 },
  };
  const rooms: Record<string, Room> = { [room.code]: room };

  const fakeIo = {
    to: () => ({ emit: () => {} }),
  } as unknown as Server;

  const fakeStore: RoomStore = {
    mode: 'file',
    init: async () => {},
    loadAll: async () => ({}),
    scheduleSave: () => {},
    deleteRoom: async () => {},
    flushAll: async () => {},
    healthCheck: async () => ({ ok: true, mode: 'file', latencyMs: 1 }),
    getStorePath: () => 'memory',
  };

  const sync: RoomSyncController = createRoomSyncController({
    io: fakeIo,
    rooms,
    roomStore: fakeStore,
    logger: createLogger('test-w3', () => {}),
  });

  const errors: string[] = [];
  const makeCtx = (slot: PlayerSlot): ActionContext => ({
    room,
    rooms,
    slot,
    clientIp: '127.0.0.1',
    rateLimiter: createRateLimiter(),
    sync,
    emitError: (msg) => errors.push(msg),
    notifyKickedSocket: () => {},
  });

  return { room, rooms, p1, p2, sync, errors, makeCtx };
}

describe('Wave 3 Online Server Regression Seal — Warfare Isolation, Offline Skip & v6.0+ Actions', () => {
  it('1. tryAdvanceRoomTurn preserves per-player private warfare fields & betrayedByPlayer without cross-leaking', () => {
    const { room, p1, p2, sync } = makeRoomHarness();
    const rivalId = room.rivals[0].id;

    p1.betrayedRivals = [rivalId];
    p1.state.warfare = {
      ...p1.state.warfare!,
      raidCooldownUntil: 20,
      sanctionedUntilDay: 24,
      oathbreakerUntilDay: 25,
      donIntel: {
        [rivalId]: { donId: rivalId, reconUntilDay: 22, moleUntilDay: 0 },
      },
    };
    p2.betrayedRivals = [];
    p2.state.warfare = {
      ...p2.state.warfare!,
      raidCooldownUntil: 1,
      sanctionedUntilDay: 0,
      oathbreakerUntilDay: 0,
      donIntel: {},
    };

    p1.ready = true;
    p2.ready = true;

    const advanced = sync.tryAdvanceRoomTurn(room);
    expect(advanced).toBe(true);
    expect(room.day).toBe(16);

    // P1 retains its private warfare intel, cooldowns, sanctions, and betrayal state
    expect(p1.state.warfare!.donIntel?.[rivalId]?.reconUntilDay).toBe(22);
    expect(p1.state.warfare!.raidCooldownUntil).toBe(20);
    expect(p1.state.warfare!.sanctionedUntilDay).toBe(24);
    expect(p1.state.rivals.find((r) => r.id === rivalId)?.betrayedByPlayer).toBe(true);

    // P2 stays cleanly isolated with zero leaked private warfare state from P1
    expect(p2.state.warfare!.donIntel?.[rivalId]).toBeUndefined();
    expect(p2.state.warfare!.raidCooldownUntil).toBe(1);
    expect(p2.state.warfare!.sanctionedUntilDay).toBe(0);
    expect(p2.state.rivals.find((r) => r.id === rivalId)?.betrayedByPlayer).toBe(false);
  });

  it('2. tryAdvanceRoomTurn skips players offline > 60s & reconciles non-idx0 vassal tribute in ledger', () => {
    const { room, p1, p2, sync } = makeRoomHarness();

    // Assign a sponsored rising crew to non-idx0 player p2
    const crewKey = Object.keys(room.syndicateWorld!.risingCrews)[0];
    if (crewKey) {
      room.syndicateWorld!.risingCrews[crewKey] = {
        ...room.syndicateWorld!.risingCrews[crewKey],
        sponsorId: p2.playerId,
        cash: 50_000,
        netWorth: 200_000,
        tributeRate: 0.2,
        disruptedDaysLeft: 0,
      };
    }
    const crewCashBefore = crewKey ? room.syndicateWorld!.risingCrews[crewKey].cash : 0;

    // P1 is ready; P2 disconnected > 60s ago and never pressed Ready
    p1.ready = true;
    p2.ready = false;
    p2.connected = false;
    p2.disconnectedAt = Date.now() - (ROOM_SYNC_CONSTANTS.disconnectTurnSkipGraceMs + 5_000);

    const advanced = sync.tryAdvanceRoomTurn(room);
    expect(advanced).toBe(true);
    expect(room.day).toBe(16);

    if (crewKey) {
      const tribEntry = (p2.state.ledger?.entries || []).find((e) => e.kind === 'vassal_tribute');
      expect(tribEntry).toBeDefined();
      expect(tribEntry?.cashDelta ?? 0).toBeGreaterThan(0);
      expect(crewCashBefore).toBeGreaterThan(0);
    }
  });

  it('3. actionHandlers supports cut_product, asset_transfer_stash, asset_scrub, trial tactics & blocks prototype-key commodities', async () => {
    const { p1, errors, makeCtx } = makeRoomHarness();
    let seq = 0;
    const run = (type: string, payload: Record<string, unknown> = {}) =>
      dispatchPlayerAction(makeCtx(p1), {
        type,
        payload,
        hasActionSeq: true,
        actionSeq: ++seq,
      });

    // Prototype-key commodity payloads are silently ignored (never crash or mutate)
    expect(await run('bulk_post_global', { commodityId: '__proto__', qty: 25, tier: 'market' })).toBe(true);
    expect(await run('wholesale_post', { id: 'constructor', qty: 10, tier: 'market' })).toBe(true);
    expect(await run('asset_switch_commodity', { assetId: 'none', commodityId: '__proto__' })).toBe(true);

    // cut_product executes on high-purity pocket stock
    p1.state.inventory = {
      cocaine: { qty: 10, avgCost: 1200, purity: 1.25 },
    };
    expect(await run('cut_product', { id: 'cocaine' })).toBe(true);
    expect(p1.state.inventory.cocaine.qty).toBeGreaterThan(10);

    // asset_transfer_stash & asset_scrub are recognized actions (zero Unknown action type errors)
    p1.state.stashHouses = {
      bronx: {
        cityId: 'bronx',
        level: 2,
        capacity: 750,
        dailyUpkeep: 380,
        items: {},
        ownerId: p1.playerId,
      },
    };
    p1.state.assets = [
      {
        id: 'asset-w3-1',
        typeId: 'synthetic_lab',
        cityId: 'bronx',
        commodityId: 'meth',
        tier: 2,
        method: 'standard',
        methodCooldownUntil: 1,
        inputContract: 'standard',
        cycleProgress: 0,
        retoolDaysLeft: 0,
        storedQty: 10,
        storedAvgCost: 200,
        storedPurity: 1.12,
        assetHeat: 55,
        garrison: 0,
        mothballed: false,
        sealedDaysLeft: 0,
        investedCapEx: 175_000,
        ownerId: p1.playerId,
      },
    ];
    expect(await run('asset_transfer_stash', { assetId: 'asset-w3-1' })).toBe(true);
    expect(p1.state.assets[0].storedQty).toBe(0);
    expect(p1.state.stashHouses.bronx.items.meth?.qty).toBe(10);

    expect(await run('asset_scrub', { assetId: 'asset-w3-1' })).toBe(true);
    // scrubAssetSiteHeat ran cleanly (either cooled -25% or triggered an IA Sting +14%) and applied 4d cooldown
    expect(p1.state.assets[0].scrubCooldownUntil).toBeGreaterThan(p1.state.day);
    expect(p1.state.assets[0].assetHeat).not.toBe(55);

    // Trial tactics: intimidate witness & courtroom fall guy
    p1.state.gang = {
      ...p1.state.gang,
      enforcers: 5,
      combatUnits: { soldiers: 5, sicarios: 0, militia: 0, specops: 0 },
    };
    p1.state.activeTrial = {
      agency: 'fbi',
      caseStrength: 75,
      bailCost: 15_000,
      pleaFine: 45_000,
      defenseLegalFee: 20_000,
      acquittalChance: 30,
      defenseWinChance: 30,
      seizedCargoValue: 0,
      seizedDirtyCash: 0,
      reasonAr: 'محاكمة',
      reasonEn: 'Trial',
    };
    expect(await run('trial_intimidate_witness')).toBe(true);
    expect(p1.state.activeTrial.witnessIntimidated).toBe(true);

    expect(await run('trial_fall_guy')).toBe(true);
    expect(p1.state.activeTrial.fallGuyDeployed).toBe(true);

    // Zero unknown action errors across all tests
    expect(errors).toEqual([]);
  });
});
