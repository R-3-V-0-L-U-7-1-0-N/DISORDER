import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createInitialCouncil } from '../../src/engine/council';
import { createInitialState } from '../../src/engine/turnProcessor';
import { ActionContext, dispatchPlayerAction } from '../actionHandlers';
import { buildPlayerRoomUpdatePayload, RoomSyncController, syncRoomCouncilToPlayers } from '../roomSync';
import { createRateLimiter, hashAuthToken } from '../security';
import { createRoomStore } from '../store';
import { PlayerSlot, Room } from '../types';
import {
  cleanPlayerId,
  parseAssetTypeId,
  parseCityId,
  parseCommodityId,
  parseInputContract,
  parseProductionMethod,
} from '../validation';

function makeSlot(playerId: string, name: string, seedOffset: number = 0): PlayerSlot {
  const initial = createInitialState('90d', 54150 + seedOffset, 'medium', 'domination');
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

function makeRoomHarness(sandbox: boolean = true) {
  const p1 = makeSlot('pl-alpha', 'Alpha Don', 0);
  const p2 = makeSlot('pl-beta', 'Beta Don', 13);
  p1.state.dirtyCash = 250_000;
  p2.state.dirtyCash = 250_000;

  const room: Room = {
    code: 'BL-541',
    hostPlayerId: 'pl-alpha',
    adminPlayerIds: [],
    isLocked: false,
    passwordSalt: null,
    passwordHash: null,
    kickedPlayerIds: [],
    durationMode: '90d',
    difficulty: 'medium',
    gameMode: 'domination',
    sandbox,
    sandboxPolicy: 'open',
    seed: 54150,
    prngState: p1.state.prngState,
    day: 10,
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
  const stats = { persisted: 0, broadcasts: 0, errors: [] as string[], kicked: [] as string[] };
  const sync: RoomSyncController = {
    persistRoom: () => {
      stats.persisted += 1;
    },
    removeRoom: (c) => {
      delete rooms[c];
    },
    broadcastRoom: () => {
      stats.broadcasts += 1;
    },
    armElectionDeadlineTimer: () => {},
    startSharedElection: () => {
      room.council.electionPending = true;
    },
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
    emitError: (msg) => stats.errors.push(msg),
    notifyKickedSocket: (sid) => stats.kicked.push(sid),
  });

  return { room, rooms, p1, p2, stats, makeCtx };
}

describe('v5.4.1 Deep Audit Seal — Multiplayer Security, Sync Isolation & Persistence', () => {
  it('1. CRIT-03 & MED-13: Server validators strictly block prototype-chain keys', () => {
    for (const bad of ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf']) {
      expect(parseCommodityId(bad)).toBeNull();
      expect(parseCityId(bad)).toBeNull();
      expect(parseAssetTypeId(bad)).toBeNull();
      expect(parseProductionMethod(bad)).toBeNull();
      expect(parseInputContract(bad)).toBeNull();
      expect(cleanPlayerId(bad)).toBe('');
    }
    expect(parseCommodityId('cocaine')).toBe('cocaine');
    expect(parseCityId('bronx')).toBe('bronx');
    expect(cleanPlayerId('pl-alpha_1')).toBe('pl-alpha_1');
  });

  it('2. HIGH-03, HIGH-04 & MED-14: Room payload isolates private warfare/relations & redacts un-reconned AI Don Fog-of-War', () => {
    const { room, p1, p2 } = makeRoomHarness(false);
    const rivalId = room.rivals[0].id;
    p1.state.day = 10;
    p2.state.day = 10;

    // P1 has private warfare state, betrayed rival & active recon intel on rivalId
    p1.betrayedRivals = [rivalId];
    p1.rivalRelations = { [rivalId]: -75 };
    p1.state.warfare = {
      ...p1.state.warfare!,
      sanctionedUntilDay: 22,
      raidCooldownUntil: 15,
      donIntel: {
        [rivalId]: {
          donId: rivalId,
          reconUntilDay: 20,
          moleUntilDay: 0,
        },
      },
    };

    // P2 has NO recon intel, NO betrayal, positive relation, and distinct cooldowns
    p2.betrayedRivals = [];
    p2.rivalRelations = { [rivalId]: 40 };
    p2.state.warfare = {
      ...p2.state.warfare!,
      sanctionedUntilDay: 0,
      raidCooldownUntil: 1,
      donIntel: {},
    };

    syncRoomCouncilToPlayers(room);
    const emptyElection = {
      pending: false,
      votedPlayerIds: [],
      totalHumans: 2,
      pendingNames: [],
      disconnectedPendingNames: [],
      deadlineTs: null,
    };
    const payloadP1 = buildPlayerRoomUpdatePayload(room, p1, [], emptyElection);
    const payloadP2 = buildPlayerRoomUpdatePayload(room, p2, [], emptyElection);

    // Private warfare fields remain isolated per player
    expect(payloadP1.myState.warfare!.sanctionedUntilDay).toBe(22);
    expect(payloadP2.myState.warfare!.sanctionedUntilDay).toBe(0);
    expect(payloadP1.myState.warfare!.raidCooldownUntil).toBe(15);
    expect(payloadP2.myState.warfare!.raidCooldownUntil).toBe(1);

    // Rival relations & betrayed flags projected independently
    const rP1 = payloadP1.myState.rivals.find((r) => r.id === rivalId)!;
    const rP2 = payloadP2.myState.rivals.find((r) => r.id === rivalId)!;
    expect(rP1.relation).toBe(-75);
    expect(rP1.betrayedByPlayer).toBe(true);
    expect(rP2.relation).toBe(40);
    expect(rP2.betrayedByPlayer).toBe(false);

    // Fog of War: P1 (has active donIntel) sees real Don cash/firepower; P2 (no intel) receives redacted 0s
    const donP1 = payloadP1.myState.syndicateWorld!.dons[rivalId];
    const donP2 = payloadP2.myState.syndicateWorld!.dons[rivalId];
    expect(donP1.cash).toBeGreaterThan(0);
    expect(donP1.firepower).toBeGreaterThan(0);
    expect(donP2.cash).toBe(0);
    expect(donP2.firepower).toBe(0);
    for (const site of donP2.assets) {
      expect(site.garrison).toBe(0);
      expect(site.storedQty).toBe(0);
    }
  });

  it('3. MED-12 & CRIT-05: gang_bulk hires batch in 1 action, sandbox_force_turn respects gameOver & P2P global_bulk_buy prints $0', async () => {
    const { room, p1, p2, makeCtx } = makeRoomHarness(true);
    p1.state.frontLevel = 3;
    p1.state.dirtyCash = 200_000;

    // gang_bulk hires 3 soldiers in a single server dispatch
    const beforeSoldiers = p1.state.gang.combatUnits?.soldiers ?? 0;
    await dispatchPlayerAction(makeCtx(p1), {
      type: 'gang_bulk',
      payload: { action: 'hire_combat:soldiers', count: 3 },
      hasActionSeq: true,
      actionSeq: 1,
    });
    expect((p1.state.gang.combatUnits?.soldiers ?? 0) - beforeSoldiers).toBe(3);

    // P2P global_bulk_buy with 1.38x purity listing never pays seller more than buyer paid
    p1.state.cityId = 'medellin';
    p2.state.cityId = 'medellin';
    p2.state.cargoLevel = 4;
    p2.state.dirtyCash = 500_000;
    room.sharedGlobalBulkListings = [
      {
        id: 'gbulk-mp-p2p',
        side: 'sell',
        originCityId: 'medellin',
        commodityId: 'cocaine',
        sellerId: p1.playerId,
        sellerNameAr: p1.name,
        sellerNameEn: p1.name,
        isHuman: true,
        qty: 10,
        unitPrice: 2_000,
        priceTier: 'premium',
        purity: 1.38,
        origAvgCost: 800,
        useEscort: false,
        escortFeePaid: 0,
        lockedRiskPct: 0,
        createdDay: 10,
        expiresDay: 15,
      },
    ];
    const p1CashBefore = p1.state.dirtyCash;
    const p2CashBefore = p2.state.dirtyCash;
    await dispatchPlayerAction(makeCtx(p2), {
      type: 'bulk_buy_global',
      payload: { listingId: 'gbulk-mp-p2p' },
      hasActionSeq: true,
      actionSeq: 1,
    });
    const buyerPaid = p2CashBefore - p2.state.dirtyCash;
    const sellerReceived = p1.state.dirtyCash - p1CashBefore;
    expect(buyerPaid).toBe(20_000);
    expect(sellerReceived).toBeLessThanOrEqual(buyerPaid);

    // sandbox_force_turn is blocked once caller's state.gameOver is true
    p1.state.gameOver = true;
    const prevDay = room.day;
    await dispatchPlayerAction(makeCtx(p1), {
      type: 'sandbox_force_turn',
      payload: {},
      hasActionSeq: true,
      actionSeq: 2,
    });
    expect(room.day).toBe(prevDay);
  });

  it('4. LOW-03: Local file RoomStore evicts rooms older than 24h TTL on loadAll()', async () => {
    const tmpFile = path.join(os.tmpdir(), `bl-store-ttl-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
    const prevPath = process.env.ROOM_STORE_PATH;
    const prevDb = process.env.DATABASE_URL;
    try {
      delete process.env.DATABASE_URL;
      process.env.ROOM_STORE_PATH = tmpFile;

      const freshTime = Date.now();
      const staleTime = freshTime - 30 * 60 * 60 * 1000;
      fs.writeFileSync(
        tmpFile,
        JSON.stringify({
          FRESH1: { __storeEnvelope: true, updatedAt: freshTime, payload: { code: 'FRESH1', day: 5 } },
          STALE1: { __storeEnvelope: true, updatedAt: staleTime, payload: { code: 'STALE1', day: 2 } },
        }),
        'utf8'
      );

      const store = createRoomStore();
      await store.init();
      const loaded = await store.loadAll();
      expect(loaded.FRESH1).toBeDefined();
      expect(loaded.STALE1).toBeUndefined();
    } finally {
      if (prevPath === undefined) delete process.env.ROOM_STORE_PATH;
      else process.env.ROOM_STORE_PATH = prevPath;
      if (prevDb !== undefined) process.env.DATABASE_URL = prevDb;
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});
