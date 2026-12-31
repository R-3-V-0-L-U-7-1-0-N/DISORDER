import { Dispatch, SetStateAction, useCallback, useMemo } from 'react';
import { TabId } from '../components/navTabs';
import { getRouteTravelMetrics } from '../data/cities';
import {
  assignAssetGarrison,
  buildAsset,
  collectAssetOutput,
  liquidateAsset,
  scrubAssetSiteHeat,
  setAssetAutoDispatch,
  setAssetContract,
  setAssetMethod,
  switchAssetCommodity,
  toggleMothballAsset,
  transferAssetOutputToStash,
  upgradeAsset,
} from '../engine/assets';
import {
  depositChecking,
  depositOffshore,
  unlockOffshore,
  withdrawChecking,
  withdrawOffshore,
} from '../engine/bank';
import {
  PlayerLendingOptions,
  borrowFromSyndicateDon,
  consolidateStreetDebtWithBankCredit,
  factorPlayerLoan,
  getTotalBankCreditOwed,
  issuePlayerLoan,
  recallPlayerLoanEarly,
  refinanceBankCreditLoan,
  refreshLendingDealBoard,
  repayBankCreditLoan,
  repayBankLien,
  repayPawnBridgeLoan,
  repaySyndicateLoan,
  reroutePlayerLoanPayout,
  resolveDefaultedLoan,
  setFrontOperatingMode,
  takeBankCreditLoan,
  takePawnBridgeLoan,
  takeSwissLombardLoan,
} from '../engine/bankingOverhaul';
import {
  cancelGlobalBulkListing,
  executeBulkTender,
  manualRefreshBulkTenders,
  postGlobalBulkListing,
} from '../engine/bulkMarket';
import { applyKompromatInTrial, deployCourtFallGuy, intimidateTrialWitness, resolveRaidChoice, resolveTrialChoice } from '../engine/combat';
import {
  castElectionVote,
  inciteCommissionCoup,
  issueExpandedCouncilDecree,
  issueGodfatherDecree,
  lobbyRival,
  setAutoVoteMode,
} from '../engine/council';
import {
  buyPrecursors,
  buyWholesaleListing,
  cancelWholesaleListing,
  depositCargoToStash,
  downgradeOrCloseStashHouse,
  hoardMarketToStash,
  openOrUpgradeStashHouse,
  peakDumpStash,
  postWholesaleListing,
  sabotageRivalSupply,
  sellPrecursors,
  setCartelPolicy,
  setStashHeatBreaker,
  setStashItemRules,
  toggleStashDrip,
  withdrawStashToCargo,
} from '../engine/economy';
import { GangActionType } from '../engine/gangActions';
import {
  activateGoDark,
  breakCoverEarly,
  burnFederalDossier,
  executePreemptiveScapegoat,
} from '../engine/heatOps';
import { setCityCartelPolicy } from '../engine/monopoly';
import { SandboxAction, applySandboxAction } from '../engine/sandbox';
import {
  poachRivalVassal,
  setVassalTributeRate,
  sponsorRisingCrew,
  voteOnMembershipPetition,
} from '../engine/syndicates';
import {
  advanceDays,
  appendLog,
  buyCommodity,
  checkBankruptcy,
  cutProductBatch,
  doStreetHustle,
  downgradeCargo,
  downgradeFront,
  dumpCargo,
  enterSpectatorMode,
  executeGangBulkAction,
  gangAction,
  observeSpectatorCity,
  launderMoney,
  payDebt,
  sellCommodity,
  surrenderGame,
  takeEmergencyLoan,
  upgradeCargo,
  upgradeFront,
} from '../engine/turnProcessor';
import {
  AssassinationMode,
  AssetAutoDispatchMode,
  AssetTypeId,
  AutoVoteMode,
  BlackmailMode,
  BorrowerTierId,
  CustomUltimatumPayload,
  DefaultLoanAction,
  LendingAccountId,
  FrontOperatingMode,
  CartelPricingPolicy,
  CombatRankId,
  ExpandedCouncilDecreeKind,
  ExpandedDecreePayload,
  FacilityRaidMode,
  GameState,
  GlobalBulkOrderSide,
  GodfatherDecree,
  InputContractType,
  LawAgencyId,
  LawPerkId,
  LeverageTier,
  MafiaAmbushChoice,
  MoleManageAction,
  PeaceTreatyPayload,
  PlannedStrikePayload,
  ProductionMethod,
  SecretPlotKind,
  StashItemRules,
  TreatyTier,
  UltimatumResponseChoice,
  WarStance,
  WholesalePriceTier,
} from '../engine/types';
import {
  executeFamilyExtort,
  executeFamilyGift,
  washUnderworldReputation,
} from '../engine/underworld';
import { continueAfterVictory } from '../engine/victory';
import {
  acquireCleanIdentity,
  activatePortGreenlane,
  activatePrecinctPayroll,
  buyLawPerk,
  callMoleFavor,
  executeBlackmailOfficial,
  executeDirectThreat,
  executeIdentityPurge,
  gatherAgencyIntel,
  manageCompromisedMole,
  plantRicoEvidenceOnRival,
  runCounterSurveillanceSweep,
} from '../engine/wanted';
import {
  breakBloodAlliance,
  breakDiplomaticTreaty,
  callAllyToArms,
  cancelSecretPlot,
  demandSyndicateCapitulation,
  demandWarReparations,
  executeAnonymousPoliceLeak,
  executeCustomUltimatum,
  executeFieldAssassination,
  executePeaceTreaty,
  executePlannedStrike,
  executeSecretPlot,
  executeStrongholdElimination,
  forgeBloodAlliance,
  initiateSecretPlot,
  interceptDonConvoy,
  manageCartelMole,
  negotiateWarTruce,
  payBloodPricePenance,
  resolveVassalMutiny,
  signDiplomaticTreaty,
  weaponizeLawMoleAgainstDon,
  orderVassalProxyStrike,
  plantCartelMole,
  proposeJointWarPact,
  raidRivalFacility,
  respondToCallToArms,
  respondToPeaceOffer,
  resolveMafiaAmbushChoice,
  respondToUltimatum,
  runDonRecon,
  sendWarUltimatumToDon,
  setWarStance,
  springTurfAmbushOnDon,
} from '../engine/warfare';
import { SFX } from '../utils/sound';
import { MpRoomState } from './useMultiplayer';

interface UseGameActionsOptions {
  mpRoom: MpRoomState | null;
  canControlSandbox: boolean;
  emitMp: (type: string, payload?: unknown) => void;
  setLocalState: Dispatch<SetStateAction<GameState>>;
  setTab: Dispatch<SetStateAction<TabId>>;
  stopAutoEndDay: () => void;
  handleSendChat: (text: string) => void;
  handleLeaveRoom: () => void;
  onAdvanceWeekAtomic?: () => void;
}

export function useGameActions({
  mpRoom,
  canControlSandbox,
  emitMp,
  setLocalState,
  setTab,
  stopAutoEndDay,
  handleSendChat,
  handleLeaveRoom,
  onAdvanceWeekAtomic,
}: UseGameActionsOptions) {
  const isOnline = Boolean(mpRoom);

  const applyLocalWithBankruptcy = useCallback(
    (updater: (s: GameState) => GameState) => {
      setLocalState((s) => checkBankruptcy(updater(s), 'player'));
    },
    [setLocalState]
  );

  // === Core Turn & Run Actions ===
  const onAdvanceDay = useCallback(() => {
    SFX.pager();
    setLocalState((s) => advanceDays(s, 1));
  }, [setLocalState]);

  const onAdvanceWeek = useCallback(() => {
    SFX.pager();
    if (onAdvanceWeekAtomic) {
      onAdvanceWeekAtomic();
      return;
    }
    setLocalState((s) => advanceDays(s, 7));
  }, [onAdvanceWeekAtomic, setLocalState]);

  const onToggleReady = useCallback(() => {
    SFX.pager();
    emitMp('toggle_ready');
  }, [emitMp]);

  const onContinueEndless = useCallback(() => {
    if (isOnline) return;
    SFX.pager();
    setLocalState((s) => continueAfterVictory(s));
  }, [isOnline, setLocalState]);

  const onEnterSpectatorMode = useCallback(() => {
    if (isOnline) return;
    SFX.pager();
    stopAutoEndDay();
    setLocalState((s) => enterSpectatorMode(s, 'post_defeat'));
    setTab('council');
  }, [isOnline, setLocalState, setTab, stopAutoEndDay]);

  const onAdvanceMonth = useCallback(() => {
    SFX.pager();
    setLocalState((s) => advanceDays(s, 30));
  }, [setLocalState]);

  const handleSurrender = useCallback(() => {
    SFX.danger();
    stopAutoEndDay();
    if (isOnline) {
      emitMp('surrender');
      return;
    }
    setLocalState((s) => surrenderGame(s));
  }, [emitMp, isOnline, setLocalState, stopAutoEndDay]);

  const handlePayDebt = useCallback(
    (amt: number) => {
      SFX.cash();
      if (isOnline) emitMp('pay_debt', { amount: amt });
      else applyLocalWithBankruptcy((s) => payDebt(s, amt));
    },
    [applyLocalWithBankruptcy, emitMp, isOnline]
  );

  const handleTravel = useCallback(
    (cityId: string, withBribe: boolean) => {
      SFX.travel();
      if (isOnline) {
        emitMp('queue_travel', { cityId, withBribe });
        setTab('market');
        return;
      }
      setLocalState((s) => {
        if (s.spectatorMode) return observeSpectatorCity(s, cityId);
        const days = Math.max(1, getRouteTravelMetrics(s.cityId, cityId).travelDays);
        return advanceDays(s, days, cityId, withBribe);
      });
      setTab('market');
    },
    [emitMp, isOnline, setLocalState, setTab]
  );

  const handleRaidChoice = useCallback(
    (choice: 'escape' | 'firefight' | 'fallguy' | 'bribe') => {
      if (isOnline) {
        SFX.pager();
        emitMp('raid_choice', { choice });
        return;
      }
      setLocalState((s) => {
        const res = resolveRaidChoice(s, choice);
        if (res.logType === 'danger') SFX.danger();
        else SFX.pager();
        return checkBankruptcy(
          appendLog(res.nextState, res.logType, res.ar, res.en),
          'player'
        );
      });
    },
    [emitMp, isOnline, setLocalState]
  );

  const handleTrialChoice = useCallback(
    (
      choice: 'bail' | 'acquittal' | 'detention' | 'defense' | 'plea' | 'flip',
      targetRivalId?: string
    ) => {
      if (isOnline) {
        SFX.pager();
        emitMp('trial_choice', { choice, targetRivalId });
        return;
      }
      setLocalState((s) => {
        const res = resolveTrialChoice(s, choice, targetRivalId);
        if (res.logType === 'danger') SFX.danger();
        else SFX.pager();
        return checkBankruptcy(
          appendLog(res.nextState, res.logType, res.ar, res.en),
          'player'
        );
      });
    },
    [emitMp, isOnline, setLocalState]
  );

  const handleUseKompromatInTrial = useCallback(
    (fileId: string) => {
      if (isOnline) {
        SFX.pager();
        emitMp('trial_use_kompromat', { fileId });
        return;
      }
      setLocalState((s) => {
        SFX.pager();
        return checkBankruptcy(applyKompromatInTrial(s, fileId), 'player');
      });
    },
    [emitMp, isOnline, setLocalState]
  );

  const handleIntimidateWitness = useCallback(() => {
    if (isOnline) return;
    setLocalState((s) => {
      SFX.danger();
      return checkBankruptcy(intimidateTrialWitness(s, 'player'), 'player');
    });
  }, [isOnline, setLocalState]);

  const handleCourtFallGuy = useCallback(() => {
    if (isOnline) return;
    setLocalState((s) => {
      SFX.danger();
      return checkBankruptcy(deployCourtFallGuy(s), 'player');
    });
  }, [isOnline, setLocalState]);

  const handleMafiaAmbushChoice = useCallback(
    (choice: MafiaAmbushChoice) => {
      if (isOnline) {
        SFX.pager();
        emitMp('mafia_ambush_choice', { choice });
        return;
      }
      setLocalState((s) => {
        const res = resolveMafiaAmbushChoice(s, choice, 'player');
        if (res.logType === 'danger') SFX.danger();
        else SFX.pager();
        return checkBankruptcy(
          res.ar || res.en ? appendLog(res.nextState, res.logType, res.ar, res.en) : res.nextState,
          'player'
        );
      });
    },
    [emitMp, isOnline, setLocalState]
  );

  const handleSetAutoVoteMode = useCallback(
    (mode: AutoVoteMode) => {
      if (isOnline) {
        emitMp('council_set_autovote', { mode });
        return;
      }
      setLocalState((s) => setAutoVoteMode(s, mode));
    },
    [emitMp, isOnline, setLocalState]
  );

  const handleSandboxAction = useCallback(
    (action: SandboxAction) => {
      if (!canControlSandbox) return;
      SFX.pager();
      if (isOnline) {
        emitMp('sandbox_action', { action });
        return;
      }
      setLocalState((s) => applySandboxAction(s, action));
    },
    [canControlSandbox, emitMp, isOnline, setLocalState]
  );

  // === Domain Action Groups (Memoized for Child Stability) ===
  const marketActions = useMemo(
    () => ({
      onBuy: (id: string, qty: number) => {
        SFX.cash();
        if (isOnline) emitMp('buy', { id, qty });
        else setLocalState((s) => buyCommodity(s, id, qty));
      },
      onSell: (id: string, qty: number) => {
        SFX.cash();
        if (isOnline) emitMp('sell', { id, qty });
        else setLocalState((s) => sellCommodity(s, id, qty));
      },
      onDumpCargo: (id: string, qty: number) => {
        SFX.danger();
        if (isOnline) emitMp('dump_cargo', { id, qty });
        else setLocalState((s) => dumpCargo(s, id, qty, 'player'));
      },
      onCutProduct: (id: string) => {
        SFX.pager();
        if (!isOnline) setLocalState((s) => cutProductBatch(s, id));
      },
      onOpenOrUpgradeStash: () => {
        SFX.cash();
        if (isOnline) emitMp('stash_open_upgrade');
        else applyLocalWithBankruptcy((s) => openOrUpgradeStashHouse(s));
      },
      onDowngradeOrCloseStash: () => {
        SFX.cash();
        if (isOnline) emitMp('stash_downgrade_close');
        else setLocalState((s) => downgradeOrCloseStashHouse(s));
      },
      onHoardStash: (id: string, qty: number) => {
        SFX.cash();
        if (isOnline) emitMp('stash_hoard', { id, qty });
        else setLocalState((s) => hoardMarketToStash(s, id, qty));
      },
      onDepositStash: (id: string, qty: number) => {
        SFX.pager();
        if (isOnline) emitMp('stash_deposit', { id, qty });
        else setLocalState((s) => depositCargoToStash(s, id, qty));
      },
      onWithdrawStash: (id: string, qty: number) => {
        SFX.pager();
        if (isOnline) emitMp('stash_withdraw', { id, qty });
        else setLocalState((s) => withdrawStashToCargo(s, id, qty));
      },
      onToggleDrip: (id: string, cityId?: string) => {
        SFX.pager();
        if (isOnline) emitMp('stash_toggle_drip', { id, ...(cityId ? { cityId } : {}) });
        else setLocalState((s) => toggleStashDrip(s, id, cityId));
      },
      onSetStashItemRules: (id: string, rules: StashItemRules, cityId?: string) => {
        SFX.pager();
        if (isOnline) {
          emitMp('stash_set_item_rules', { id, rules, ...(cityId ? { cityId } : {}) });
        } else {
          setLocalState((s) => setStashItemRules(s, id, rules, cityId));
        }
      },
      onSetStashHeatBreaker: (maxHeatPause: number | undefined, cityId?: string) => {
        SFX.pager();
        if (isOnline) {
          emitMp('stash_set_heat_breaker', {
            maxHeatPause: maxHeatPause ?? 0,
            ...(cityId ? { cityId } : {}),
          });
        } else {
          setLocalState((s) => setStashHeatBreaker(s, maxHeatPause, cityId));
        }
      },
      onPeakDump: (id: string) => {
        SFX.cash();
        if (isOnline) emitMp('stash_peak_dump', { id });
        else setLocalState((s) => peakDumpStash(s, id));
      },
      onSetCartelPolicy: (policy: CartelPricingPolicy) => {
        SFX.pager();
        if (isOnline) emitMp('cartel_set_policy', { policy });
        else setLocalState((s) => setCartelPolicy(s, policy));
      },
      onSetCityCartelPolicy: (cityId: string, policy: CartelPricingPolicy) => {
        SFX.pager();
        if (isOnline) emitMp('city_cartel_policy', { cityId, policy });
        else setLocalState((s) => setCityCartelPolicy(s, cityId, policy));
      },
      onBuyPrecursors: (drums: number) => {
        SFX.cash();
        if (isOnline) emitMp('buy_precursors', { drums });
        else applyLocalWithBankruptcy((s) => buyPrecursors(s, drums));
      },
      onSellPrecursors: (drums: number) => {
        SFX.cash();
        if (isOnline) emitMp('sell_precursors', { drums });
        else setLocalState((s) => sellPrecursors(s, drums));
      },
      onPostWholesale: (
        id: string,
        qty: number,
        tier: WholesalePriceTier,
        fromStash: boolean
      ) => {
        SFX.pager();
        if (isOnline) emitMp('wholesale_post', { id, qty, tier, fromStash });
        else setLocalState((s) => postWholesaleListing(s, id, qty, tier, fromStash));
      },
      onBuyWholesale: (listingId: string) => {
        SFX.cash();
        if (isOnline) emitMp('wholesale_buy', { listingId });
        else setLocalState((s) => buyWholesaleListing(s, listingId));
      },
      onCancelWholesale: (listingId: string) => {
        SFX.pager();
        if (isOnline) emitMp('wholesale_cancel', { listingId });
        else setLocalState((s) => cancelWholesaleListing(s, listingId));
      },
      onExecuteBulkTender: (tenderId: string, useEscort: boolean) => {
        SFX.cash();
        if (isOnline) emitMp('bulk_execute', { tenderId, useEscort });
        else applyLocalWithBankruptcy((s) => executeBulkTender(s, tenderId, useEscort, 'player'));
      },
      onRefreshBulkTenders: () => {
        SFX.pager();
        if (isOnline) emitMp('bulk_refresh');
        else applyLocalWithBankruptcy((s) => manualRefreshBulkTenders(s));
      },
      onPostGlobalBulk: (
        commodityId: string,
        qty: number,
        tier: WholesalePriceTier,
        useEscort: boolean,
        opts?: { side?: GlobalBulkOrderSide; customUnitPrice?: number }
      ) => {
        SFX.cash();
        const side = opts?.side ?? 'sell';
        const customUnitPrice = opts?.customUnitPrice;
        if (isOnline) {
          emitMp('bulk_post_global', { commodityId, qty, tier, useEscort, side, customUnitPrice });
        } else {
          applyLocalWithBankruptcy((s) =>
            postGlobalBulkListing(
              s,
              commodityId,
              qty,
              tier,
              useEscort,
              'player',
              'أنت (كارتيل)',
              'You (Cartel)',
              { side, customUnitPrice }
            )
          );
        }
      },
      onCancelGlobalBulk: (listingId: string) => {
        SFX.pager();
        if (isOnline) emitMp('bulk_cancel_global', { listingId });
        else applyLocalWithBankruptcy((s) => cancelGlobalBulkListing(s, listingId, 'player'));
      },
      onBuyGlobalBulk: (listingId: string) => {
        SFX.cash();
        if (isOnline) emitMp('bulk_buy_global', { listingId });
      },
      onFillGlobalBulkBuy: (listingId: string) => {
        SFX.cash();
        if (isOnline) emitMp('bulk_fill_buy_order', { listingId });
      },
    }),
    [applyLocalWithBankruptcy, emitMp, isOnline, setLocalState]
  );

  const assetActions = useMemo(
    () => ({
      onBuild: (typeId: AssetTypeId, cityId: string) => {
        SFX.cash();
        if (isOnline) emitMp('asset_build', { typeId, cityId });
        else applyLocalWithBankruptcy((s) => buildAsset(s, typeId, cityId));
      },
      onUpgrade: (assetId: string) => {
        SFX.cash();
        if (isOnline) emitMp('asset_upgrade', { assetId });
        else setLocalState((s) => upgradeAsset(s, assetId));
      },
      onSwitchCommodity: (assetId: string, commodityId: string) => {
        SFX.pager();
        if (isOnline) emitMp('asset_switch_commodity', { assetId, commodityId });
        else setLocalState((s) => switchAssetCommodity(s, assetId, commodityId));
      },
      onSetMethod: (assetId: string, method: ProductionMethod) => {
        SFX.pager();
        if (isOnline) emitMp('asset_set_method', { assetId, method });
        else setLocalState((s) => setAssetMethod(s, assetId, method));
      },
      onSetContract: (assetId: string, contract: InputContractType) => {
        SFX.pager();
        if (isOnline) emitMp('asset_set_contract', { assetId, contract });
        else setLocalState((s) => setAssetContract(s, assetId, contract));
      },
      onToggleMothball: (assetId: string) => {
        SFX.pager();
        if (isOnline) emitMp('asset_toggle_mothball', { assetId });
        else setLocalState((s) => toggleMothballAsset(s, assetId));
      },
      onAssignGarrison: (assetId: string, delta: number, rankId?: CombatRankId) => {
        SFX.pager();
        if (isOnline) emitMp('asset_assign_garrison', { assetId, delta, ...(rankId ? { rankId } : {}) });
        else setLocalState((s) => assignAssetGarrison(s, assetId, delta, rankId));
      },
      onCollect: (assetId: string) => {
        SFX.cash();
        if (isOnline) emitMp('asset_collect', { assetId });
        else setLocalState((s) => collectAssetOutput(s, assetId));
      },
      onLiquidate: (assetId: string) => {
        SFX.cash();
        if (isOnline) emitMp('asset_liquidate', { assetId });
        else setLocalState((s) => liquidateAsset(s, assetId));
      },
      onTransferToStash: isOnline
        ? undefined
        : (assetId: string) => {
            SFX.cash();
            setLocalState((s) => transferAssetOutputToStash(s, assetId));
          },
      onSetAutoDispatch: isOnline
        ? undefined
        : (assetId: string, mode: AssetAutoDispatchMode, hasPremium: boolean) => {
            SFX.pager();
            setLocalState((s) => setAssetAutoDispatch(s, assetId, mode, hasPremium));
          },
      onScrubSite: isOnline
        ? undefined
        : (assetId: string) => {
            SFX.pager();
            applyLocalWithBankruptcy((s) => scrubAssetSiteHeat(s, assetId, 'player'));
          },
    }),
    [applyLocalWithBankruptcy, emitMp, isOnline, setLocalState]
  );

  const bankActions = useMemo(
    () => ({
      onLaunder: (amt: number) => {
        SFX.cash();
        if (isOnline) emitMp('launder', { amount: amt });
        else applyLocalWithBankruptcy((s) => launderMoney(s, amt));
      },
      onUpgradeFront: () => {
        SFX.cash();
        if (isOnline) emitMp('upgrade_front');
        else applyLocalWithBankruptcy((s) => upgradeFront(s));
      },
      onDowngradeFront: () => {
        SFX.cash();
        if (isOnline) emitMp('downgrade_front');
        else setLocalState((s) => downgradeFront(s));
      },
      onUpgradeCargo: () => {
        SFX.cash();
        if (isOnline) emitMp('upgrade_cargo');
        else applyLocalWithBankruptcy((s) => upgradeCargo(s));
      },
      onDowngradeCargo: () => {
        SFX.cash();
        if (isOnline) emitMp('downgrade_cargo');
        else setLocalState((s) => downgradeCargo(s));
      },
      onDepositChecking: (amt: number) => {
        if (isOnline) emitMp('bank_deposit', { amount: amt });
        else setLocalState((s) => depositChecking(s, amt));
      },
      onWithdrawChecking: (amt: number) => {
        if (isOnline) emitMp('bank_withdraw', { amount: amt });
        else setLocalState((s) => withdrawChecking(s, amt));
      },
      onSetFrontMode: (mode: FrontOperatingMode) => {
        if (isOnline) emitMp('bank_set_front_mode', { mode });
        else setLocalState((s) => setFrontOperatingMode(s, mode));
      },
      onTakeBankCredit: (
        amount: number,
        termDays: number,
        opts?: { autoCleanFallback?: boolean }
      ) => {
        SFX.cash();
        if (isOnline) {
          emitMp('bank_take_credit', {
            amount,
            termDays,
            autoCleanFallback: Boolean(opts?.autoCleanFallback),
          });
        } else {
          setLocalState((s) => takeBankCreditLoan(s, amount, termDays, opts));
        }
      },
      onRepayBankCredit: (id: string, amount: number) => {
        SFX.cash();
        if (isOnline) emitMp('bank_repay_credit', { id, amount });
        else applyLocalWithBankruptcy((s) => repayBankCreditLoan(s, id, amount));
      },
      onRepayBankLien: (amount: number) => {
        SFX.cash();
        if (isOnline) emitMp('bank_repay_lien', { amount });
        else setLocalState((s) => repayBankLien(s, amount));
      },
      onRefinanceBankCredit: (id: string) => {
        SFX.cash();
        if (isOnline) emitMp('bank_refinance_credit', { id });
        else setLocalState((s) => refinanceBankCreditLoan(s, id));
      },
      onConsolidateDebt: (termDays: number = 30) => {
        SFX.cash();
        if (isOnline) emitMp('bank_consolidate_debt', { termDays });
        else setLocalState((s) => consolidateStreetDebtWithBankCredit(s, termDays));
      },
      onTakeSwissLombard: (amount: number, termDays: number) => {
        SFX.cash();
        if (isOnline) emitMp('bank_take_lombard', { amount, termDays });
        else setLocalState((s) => takeSwissLombardLoan(s, amount, termDays));
      },
      onPayDebt: (amount: number) => {
        SFX.cash();
        if (isOnline) emitMp('pay_debt', { amount });
        else applyLocalWithBankruptcy((s) => payDebt(s, amount, 'player', true));
      },
      onTakePawnLoan: (commodityId: string, qty: number, termDays: number = 10) => {
        SFX.cash();
        if (isOnline) emitMp('bank_take_pawn', { commodityId, qty, termDays });
        else setLocalState((s) => takePawnBridgeLoan(s, commodityId, qty, termDays));
      },
      onRepayPawnLoan: () => {
        SFX.cash();
        if (isOnline) emitMp('bank_repay_pawn');
        else setLocalState((s) => repayPawnBridgeLoan(s));
      },
      onBorrowSyndicateDon: (donId: string, amount: number, termDays: number) => {
        SFX.cash();
        if (isOnline) emitMp('bank_borrow_syndicate', { donId, amount, termDays });
        else setLocalState((s) => borrowFromSyndicateDon(s, donId, amount, termDays, 'player'));
      },
      onRepaySyndicateLoan: (loanId: string, amount?: number) => {
        SFX.cash();
        if (isOnline) emitMp('bank_repay_syndicate', { id: loanId, amount });
        else applyLocalWithBankruptcy((s) => repaySyndicateLoan(s, loanId, amount));
      },
      onIssuePlayerLoan: (
        tier: BorrowerTierId,
        amount: number,
        termDays: number,
        interestPct: number,
        opts?: PlayerLendingOptions
      ) => {
        SFX.cash();
        if (isOnline) {
          emitMp('bank_issue_loan', {
            tier,
            amount,
            termDays,
            interestPct,
            repaymentDest: opts?.repaymentDest ?? 'dirty',
            fundingSource: opts?.fundingSource ?? 'local',
            structure: opts?.structure ?? 'bullet',
            collateralType: opts?.collateralType ?? 'unsecured',
            retainerFighters: opts?.retainerFighters ?? 0,
            entityKind: opts?.entityKind ?? 'street',
            entityId: opts?.entityId,
            borrowerNameAr: opts?.borrowerNameAr,
            borrowerNameEn: opts?.borrowerNameEn,
            riskDelta: opts?.riskDelta ?? 0,
          });
        } else {
          applyLocalWithBankruptcy((s) =>
            issuePlayerLoan(s, tier, amount, termDays, interestPct, opts)
          );
        }
      },
      onResolveDefaultedLoan: (id: string, action: DefaultLoanAction) => {
        if (action === 'enforce') SFX.danger();
        else SFX.cash();
        if (isOnline) emitMp('bank_resolve_loan', { id, action });
        else setLocalState((s) => resolveDefaultedLoan(s, id, action, 'player'));
      },
      onRefreshLendingDeals: () => {
        if (isOnline) emitMp('bank_refresh_deals');
        else setLocalState((s) => refreshLendingDealBoard(s));
      },
      onRecallPlayerLoan: (id: string) => {
        SFX.cash();
        if (isOnline) emitMp('bank_recall_loan', { id });
        else setLocalState((s) => recallPlayerLoanEarly(s, id));
      },
      onFactorPlayerLoan: (id: string) => {
        SFX.cash();
        if (isOnline) emitMp('bank_factor_loan', { id });
        else setLocalState((s) => factorPlayerLoan(s, id));
      },
      onReroutePlayerLoan: (id: string, newDest: LendingAccountId) => {
        if (isOnline) emitMp('bank_reroute_loan', { id, newDest });
        else setLocalState((s) => reroutePlayerLoanPayout(s, id, newDest, getTotalBankCreditOwed(s)));
      },
      onUnlockOffshore: () => {
        if (isOnline) emitMp('bank_unlock_offshore');
        else applyLocalWithBankruptcy((s) => unlockOffshore(s));
      },
      onDepositOffshore: (amt: number) => {
        if (isOnline) emitMp('bank_deposit_offshore', { amount: amt });
        else setLocalState((s) => depositOffshore(s, amt));
      },
      onWithdrawOffshore: (amt: number) => {
        if (isOnline) emitMp('bank_withdraw_offshore', { amount: amt });
        else setLocalState((s) => withdrawOffshore(s, amt));
      },
      onEmergencyLoan: (amount?: number) => {
        SFX.cash();
        if (isOnline) emitMp('emergency_loan', amount ? { amount } : undefined);
        else setLocalState((s) => takeEmergencyLoan(s, amount));
      },
      onStreetHustle: () => {
        SFX.cash();
        if (isOnline) emitMp('street_hustle');
        else setLocalState((s) => doStreetHustle(s));
      },
    }),
    [applyLocalWithBankruptcy, emitMp, isOnline, setLocalState]
  );

  const onGangAction = useCallback(
    (act: GangActionType) => {
      SFX.cash();
      if (isOnline) emitMp('gang', { action: act });
      else applyLocalWithBankruptcy((s) => gangAction(s, act));
    },
    [applyLocalWithBankruptcy, emitMp, isOnline]
  );

  const onGangBulkAction = useCallback(
    (act: GangActionType, count: number) => {
      const safeN = Math.max(1, Math.min(50, Math.floor(count)));
      SFX.cash();
      if (isOnline) {
        emitMp('gang_bulk', { action: act, count: safeN });
      } else {
        applyLocalWithBankruptcy((s) => executeGangBulkAction(s, act, safeN));
      }
    },
    [applyLocalWithBankruptcy, emitMp, isOnline]
  );

  const councilActions = useMemo(
    () => ({
      onLobby: (rivalId: string) => {
        SFX.cash();
        if (isOnline) emitMp('council_lobby', { rivalId });
        else applyLocalWithBankruptcy((s) => lobbyRival(s, rivalId));
      },
      onDecree: (decree: GodfatherDecree, targetRivalId?: string) => {
        SFX.pager();
        if (isOnline) emitMp('council_decree', { decree, targetRivalId });
        else applyLocalWithBankruptcy((s) => issueGodfatherDecree(s, decree, targetRivalId));
      },
      onExpandedDecree: isOnline
        ? undefined
        : (kind: ExpandedCouncilDecreeKind, payload: ExpandedDecreePayload) => {
            SFX.pager();
            applyLocalWithBankruptcy((s) =>
              issueExpandedCouncilDecree(s, kind, payload, 'player')
            );
          },
      onSabotage: (rivalId: string) => {
        SFX.danger();
        if (isOnline) emitMp('council_sabotage', { rivalId });
        else applyLocalWithBankruptcy((s) => sabotageRivalSupply(s, rivalId));
      },
      onSetAutoVoteMode: handleSetAutoVoteMode,
      onWashRep: (direction: 'honor' | 'infamous') => {
        SFX.cash();
        if (isOnline) emitMp('mafia_wash_rep', { direction });
        else applyLocalWithBankruptcy((s) => washUnderworldReputation(s, direction));
      },
      onFamilyGift: (rivalId: string) => {
        SFX.cash();
        if (isOnline) emitMp('mafia_family_gift', { rivalId });
        else applyLocalWithBankruptcy((s) => executeFamilyGift(s, rivalId));
      },
      onFamilyExtort: (rivalId: string, tier?: 'light' | 'harsh' | 'humiliate') => {
        SFX.danger();
        if (isOnline) emitMp('mafia_family_extort', { rivalId, tier });
        else applyLocalWithBankruptcy((s) => executeFamilyExtort(s, rivalId, 'player', tier || 'harsh'));
      },
      onSponsorCrew: (crewId: string) => {
        SFX.cash();
        if (isOnline) emitMp('syndicate_sponsor_crew', { crewId });
        else applyLocalWithBankruptcy((s) => sponsorRisingCrew(s, crewId, 'player'));
      },
      onSetVassalTribute: (targetId: string, rate: number) => {
        if (isOnline) emitMp('syndicate_set_tribute', { targetId, rate });
        else applyLocalWithBankruptcy((s) => setVassalTributeRate(s, targetId, rate, 'player'));
      },
      onVotePetition: (vote: 'approve' | 'reject') => {
        SFX.pager();
        if (isOnline) emitMp('syndicate_vote_petition', { vote });
        else applyLocalWithBankruptcy((s) => voteOnMembershipPetition(s, vote, 'player'));
      },
      onRaidFacility: (targetRivalId: string, facilityId: string, mode: FacilityRaidMode) => {
        SFX.danger();
        if (isOnline) emitMp('warfare_raid_facility', { targetRivalId, facilityId, mode });
        else applyLocalWithBankruptcy((s) =>
          raidRivalFacility(s, targetRivalId, facilityId, mode, 'player')
        );
      },
      onDemandCapitulation: (targetRivalId: string) => {
        SFX.cash();
        if (isOnline) emitMp('warfare_demand_capitulation', { targetRivalId });
        else applyLocalWithBankruptcy((s) =>
          demandSyndicateCapitulation(s, targetRivalId, 'player')
        );
      },
      onStrongholdEliminate: (targetRivalId: string) => {
        SFX.danger();
        if (isOnline) emitMp('warfare_stronghold_eliminate', { targetRivalId });
        else applyLocalWithBankruptcy((s) =>
          executeStrongholdElimination(s, targetRivalId, 'player')
        );
      },
      onNegotiateTruce: (rivalId: string) => {
        SFX.cash();
        if (isOnline) emitMp('warfare_negotiate_truce', { rivalId });
        else applyLocalWithBankruptcy((s) => negotiateWarTruce(s, rivalId, 'player'));
      },
      onRespondUltimatum: (choice: UltimatumResponseChoice) => {
        SFX.pager();
        if (isOnline) emitMp('warfare_respond_ultimatum', { choice });
        else applyLocalWithBankruptcy((s) => respondToUltimatum(s, choice, 'player'));
      },
      onSendUltimatum: isOnline
        ? undefined
        : (targetRivalId: string) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => sendWarUltimatumToDon(s, targetRivalId, 'player'));
          },
      onSpringTurfAmbush: isOnline
        ? undefined
        : (targetRivalId: string) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => springTurfAmbushOnDon(s, targetRivalId, 'player'));
          },
      onFieldAssassination: isOnline
        ? undefined
        : (targetRivalId: string, mode?: AssassinationMode) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => executeFieldAssassination(s, targetRivalId, 'player', mode ?? 'auto'));
          },
      onInterceptConvoy: isOnline
        ? undefined
        : (targetRivalId: string) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => interceptDonConvoy(s, targetRivalId, 'player'));
          },
      onDemandReparations: isOnline
        ? undefined
        : (rivalId: string) => {
            SFX.cash();
            applyLocalWithBankruptcy((s) => demandWarReparations(s, rivalId, 'player'));
          },
      onPoachVassal: isOnline
        ? undefined
        : (crewId: string) => {
            SFX.cash();
            applyLocalWithBankruptcy((s) => poachRivalVassal(s, crewId, 'player'));
          },
      onOrderProxyStrike: isOnline
        ? undefined
        : (vassalId: string, targetDonId: string) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => orderVassalProxyStrike(s, vassalId, targetDonId, 'player'));
          },
      onRunDonRecon: isOnline
        ? undefined
        : (targetRivalId: string) => {
            SFX.pager();
            applyLocalWithBankruptcy((s) => runDonRecon(s, targetRivalId));
          },
      onPlantCartelMole: isOnline
        ? undefined
        : (targetRivalId: string) => {
            SFX.pager();
            applyLocalWithBankruptcy((s) => plantCartelMole(s, targetRivalId, 'player'));
          },
      onSendCustomUltimatum: isOnline
        ? undefined
        : (payload: CustomUltimatumPayload) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => executeCustomUltimatum(s, payload, 'player'));
          },
      onExecutePlannedStrike: isOnline
        ? undefined
        : (payload: PlannedStrikePayload) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => executePlannedStrike(s, payload, 'player'));
          },
      onSetWarStance: isOnline
        ? undefined
        : (warId: string, stance: WarStance) => {
            SFX.pager();
            applyLocalWithBankruptcy((s) => setWarStance(s, warId, stance, 'player'));
          },
      onExecutePeaceTreaty: isOnline
        ? undefined
        : (payload: PeaceTreatyPayload) => {
            SFX.cash();
            applyLocalWithBankruptcy((s) => executePeaceTreaty(s, payload, 'player'));
          },
      onInciteCoup: isOnline
        ? undefined
        : () => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => inciteCommissionCoup(s, 'player'));
          },
      onAnonymousPoliceLeak: isOnline
        ? undefined
        : (targetRivalId: string) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => executeAnonymousPoliceLeak(s, targetRivalId, 'player'));
          },
      onProposeJointWarPact: isOnline
        ? undefined
        : (allyDonId: string, targetDonId: string) => {
            SFX.cash();
            applyLocalWithBankruptcy((s) => proposeJointWarPact(s, allyDonId, targetDonId, 'player'));
          },
      onRespondPeaceOffer: (choice: 'accept' | 'reject') => {
        SFX.cash();
        if (isOnline) emitMp('warfare_respond_peace_offer', { choice });
        else applyLocalWithBankruptcy((s) => respondToPeaceOffer(s, choice, 'player'));
      },
      onForgeBloodAlliance: isOnline
        ? undefined
        : (targetDonId: string) => {
            SFX.cash();
            applyLocalWithBankruptcy((s) => forgeBloodAlliance(s, targetDonId, 'player'));
          },
      onBreakBloodAlliance: isOnline
        ? undefined
        : (allyDonId: string) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => breakBloodAlliance(s, allyDonId, 'player'));
          },
      onCallAllyToArms: isOnline
        ? undefined
        : (allyDonId: string, targetEnemyId: string) => {
            SFX.danger();
            applyLocalWithBankruptcy((s) => callAllyToArms(s, allyDonId, targetEnemyId, 'player'));
          },
      onRespondCallToArms: (choice: 'accept' | 'decline') => {
        SFX.pager();
        if (isOnline) emitMp('warfare_respond_call_to_arms', { choice });
        else applyLocalWithBankruptcy((s) => respondToCallToArms(s, choice, 'player'));
      },
      onSignTreaty: (targetDonId: string, tier: TreatyTier) => {
        SFX.cash();
        if (isOnline) emitMp('warfare_sign_treaty', { targetDonId, tier });
        else applyLocalWithBankruptcy((s) => signDiplomaticTreaty(s, targetDonId, tier, 'player'));
      },
      onBreakTreaty: (targetDonId: string) => {
        SFX.danger();
        if (isOnline) emitMp('warfare_break_treaty', { targetDonId });
        else applyLocalWithBankruptcy((s) => breakDiplomaticTreaty(s, targetDonId, 'player'));
      },
      onPayBloodPenance: () => {
        SFX.cash();
        if (isOnline) emitMp('warfare_pay_penance');
        else applyLocalWithBankruptcy((s) => payBloodPricePenance(s, 'player'));
      },
      onInitiatePlot: (payload: {
        kind: SecretPlotKind;
        targetDonId: string;
        coConspiratorIds?: string[];
      }) => {
        SFX.danger();
        if (isOnline) emitMp('warfare_initiate_plot', payload);
        else applyLocalWithBankruptcy((s) => initiateSecretPlot(s, payload, 'player'));
      },
      onExecutePlot: (plotId: string) => {
        SFX.danger();
        if (isOnline) emitMp('warfare_execute_plot', { plotId });
        else applyLocalWithBankruptcy((s) => executeSecretPlot(s, plotId, 'player'));
      },
      onCancelPlot: (plotId: string) => {
        SFX.pager();
        if (isOnline) emitMp('warfare_cancel_plot', { plotId });
        else applyLocalWithBankruptcy((s) => cancelSecretPlot(s, plotId));
      },
      onManageCartelMole: (targetDonId: string, action: 'cover_tracks' | 'extract') => {
        SFX.cash();
        if (isOnline) emitMp('warfare_manage_cartel_mole', { targetDonId, action });
        else applyLocalWithBankruptcy((s) => manageCartelMole(s, targetDonId, action));
      },
      onWeaponizeLawMole: (targetDonId: string, agency: 'fbi' | 'customs_dea') => {
        SFX.danger();
        if (isOnline) emitMp('warfare_weaponize_law_mole', { targetDonId, agency });
        else applyLocalWithBankruptcy((s) => weaponizeLawMoleAgainstDon(s, targetDonId, agency, 'player'));
      },
      onResolveVassalMutiny: (choice: 'appease' | 'crush' | 'release') => {
        SFX.pager();
        if (isOnline) emitMp('warfare_resolve_mutiny', { choice });
        else applyLocalWithBankruptcy((s) => resolveVassalMutiny(s, choice, 'player'));
      },
    }),
    [applyLocalWithBankruptcy, emitMp, handleSetAutoVoteMode, isOnline]
  );

  const lawActions = useMemo(
    () => ({
      onBuyLawPerk: (perkId: LawPerkId) => {
        SFX.cash();
        if (isOnline) emitMp('law_buy_perk', { perkId });
        else applyLocalWithBankruptcy((s) => buyLawPerk(s, perkId));
      },
      onGatherIntel: (agency: LawAgencyId, requestedTier?: LeverageTier) => {
        SFX.pager();
        if (isOnline) emitMp('law_gather_intel', { agency, requestedTier });
        else applyLocalWithBankruptcy((s) => gatherAgencyIntel(s, agency, requestedTier));
      },
      onBlackmail: (fileId: string, mode: BlackmailMode) => {
        SFX.pager();
        if (isOnline) emitMp('law_blackmail', { fileId, mode });
        else applyLocalWithBankruptcy((s) => executeBlackmailOfficial(s, fileId, mode, 'player'));
      },
      onDirectThreat: (agency: LawAgencyId) => {
        SFX.danger();
        if (isOnline) emitMp('law_threat', { agency });
        else applyLocalWithBankruptcy((s) => executeDirectThreat(s, agency, 'player'));
      },
      onCallMoleFavor: (agency: LawAgencyId) => {
        SFX.pager();
        if (isOnline) emitMp('law_mole_favor', { agency });
        else applyLocalWithBankruptcy((s) => callMoleFavor(s, agency, 'player'));
      },
      onManageMole: (agency: LawAgencyId, action: MoleManageAction) => {
        SFX.cash();
        if (isOnline) emitMp('law_mole_manage', { agency, action });
        else applyLocalWithBankruptcy((s) => manageCompromisedMole(s, agency, action));
      },
      onActivatePrecinctPayroll: () => {
        SFX.cash();
        if (isOnline) emitMp('law_precinct_payroll');
        else applyLocalWithBankruptcy((s) => activatePrecinctPayroll(s));
      },
      onActivatePortGreenlane: () => {
        SFX.cash();
        if (isOnline) emitMp('law_port_greenlane');
        else applyLocalWithBankruptcy((s) => activatePortGreenlane(s));
      },
      onCounterSweep: () => {
        SFX.pager();
        if (isOnline) emitMp('law_counter_sweep');
        else applyLocalWithBankruptcy((s) => runCounterSurveillanceSweep(s));
      },
      onPlantRicoEvidence: (targetRivalId: string) => {
        SFX.danger();
        if (isOnline) emitMp('law_plant_rico', { targetRivalId });
        else applyLocalWithBankruptcy((s) => plantRicoEvidenceOnRival(s, targetRivalId, 'player'));
      },
      onAcquireCleanIdentity: () => {
        SFX.cash();
        if (isOnline) emitMp('law_clean_identity');
        else applyLocalWithBankruptcy((s) => acquireCleanIdentity(s));
      },
      onIdentityPurge: () => {
        SFX.cash();
        if (isOnline) emitMp('law_identity_purge');
        else applyLocalWithBankruptcy((s) => executeIdentityPurge(s));
      },
      onBurnDossier: () => {
        SFX.cash();
        if (isOnline) emitMp('heat_burn_dossier');
        else applyLocalWithBankruptcy((s) => burnFederalDossier(s, 'player'));
      },
      onScapegoat: () => {
        SFX.danger();
        if (isOnline) emitMp('heat_scapegoat');
        else applyLocalWithBankruptcy((s) => executePreemptiveScapegoat(s, 'player'));
      },
    }),
    [applyLocalWithBankruptcy, emitMp, isOnline]
  );

  const heatActions = useMemo(
    () => ({
      onGoDark: () => {
        SFX.pager();
        if (isOnline) emitMp('heat_go_dark');
        else setLocalState((s) => activateGoDark(s, 'player'));
      },
      onBreakCover: () => {
        SFX.pager();
        if (isOnline) emitMp('heat_break_cover');
        else setLocalState((s) => breakCoverEarly(s));
      },
      onBurnDossier: () => {
        SFX.cash();
        if (isOnline) emitMp('heat_burn_dossier');
        else applyLocalWithBankruptcy((s) => burnFederalDossier(s, 'player'));
      },
      onScapegoat: () => {
        SFX.danger();
        if (isOnline) emitMp('heat_scapegoat');
        else applyLocalWithBankruptcy((s) => executePreemptiveScapegoat(s, 'player'));
      },
    }),
    [applyLocalWithBankruptcy, emitMp, isOnline, setLocalState]
  );

  const onCastElectionVote = useCallback(
    (candidateId: string) => {
      SFX.pager();
      if (isOnline) emitMp('council_vote', { candidateId });
      else setLocalState((s) => castElectionVote(s, candidateId));
    },
    [emitMp, isOnline, setLocalState]
  );

  const onForceTallyElection = useMemo(
    () =>
      isOnline
        ? () => {
            SFX.pager();
            emitMp('force_tally_election');
          }
        : undefined,
    [emitMp, isOnline]
  );

  const onSandboxForceTurn = useMemo(
    () =>
      isOnline && canControlSandbox
        ? () => {
            SFX.pager();
            emitMp('sandbox_force_turn');
          }
        : undefined,
    [canControlSandbox, emitMp, isOnline]
  );

  const pagerMpProps = useMemo(
    () =>
      mpRoom
        ? {
            code: mpRoom.code,
            difficulty: mpRoom.difficulty,
            mySocketId: mpRoom.myPlayerId,
            hostPlayerId: mpRoom.hostPlayerId,
            adminPlayerIds: mpRoom.adminPlayerIds || [],
            isLocked: Boolean(mpRoom.isLocked),
            hasPassword: Boolean(mpRoom.hasPassword),
            myReady: mpRoom.myReady,
            myLockedTurn: mpRoom.myInTransitOrCustody,
            myPendingCity: mpRoom.myPendingCity,
            leaderboard: mpRoom.leaderboard,
            chatMessages: mpRoom.chatMessages,
            onToggleReady,
            onSendChat: handleSendChat,
            onLeaveRoom: handleLeaveRoom,
            onToggleRoomLock: () => {
              SFX.pager();
              emitMp('toggle_room_lock');
            },
            onSetRoomPassword: (password: string) => {
              SFX.pager();
              emitMp('set_room_password', { password });
            },
            onKickPlayer: (targetPlayerId: string) => {
              SFX.pager();
              emitMp('kick_player', { targetPlayerId });
            },
            onPromoteAdmin: (targetPlayerId: string) => {
              SFX.pager();
              emitMp('promote_admin', { targetPlayerId });
            },
            onDemoteAdmin: (targetPlayerId: string) => {
              SFX.pager();
              emitMp('demote_admin', { targetPlayerId });
            },
            onTransferHost: (targetPlayerId: string) => {
              SFX.pager();
              emitMp('transfer_host', { targetPlayerId });
            },
          }
        : null,
    [emitMp, handleLeaveRoom, handleSendChat, mpRoom, onToggleReady]
  );

  return {
    onAdvanceDay,
    onAdvanceWeek,
    onAdvanceMonth,
    onToggleReady,
    onContinueEndless,
    onEnterSpectatorMode,
    handleSurrender,
    handlePayDebt,
    handleTravel,
    handleRaidChoice,
    handleTrialChoice,
    handleUseKompromatInTrial,
    handleIntimidateWitness,
    handleCourtFallGuy,
    handleMafiaAmbushChoice,
    handleSetAutoVoteMode,
    handleSandboxAction,
    marketActions,
    assetActions,
    bankActions,
    onGangAction,
    onGangBulkAction,
    councilActions,
    lawActions,
    heatActions,
    onCastElectionVote,
    onForceTallyElection,
    onSandboxForceTurn,
    pagerMpProps,
  };
}
