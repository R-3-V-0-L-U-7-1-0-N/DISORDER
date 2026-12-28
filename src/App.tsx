import { Dispatch, SetStateAction, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Lock,
  RotateCcw,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import { AlertToastStack } from './components/AlertToastStack';
import { GameOverModal, NewGameConfirmModal } from './components/GameOverModal';
import { GlobalNewsCard } from './components/GlobalNewsCard';
import { HoldInspectOverlay } from './components/HoldInspectOverlay';
import { AchievementToast } from './components/AchievementToast';
import { TacticalMilestoneBanner } from './components/TacticalMilestoneBanner';
import { ACHIEVEMENT_MAP, ProfileAchievementDef } from './data/profileCatalog';
import { LaunchIntro } from './components/LaunchIntro';
import { MainMenu } from './components/MainMenu';
import { MarketTab } from './components/MarketTab';
import { ProfileModalTab } from './components/ProfileModal';
import { LegalTabId } from './data/legal';
import { StoreTabId } from './data/storeCatalog';
import {
  consumeRewindTicket,
  consumeSecondChanceToken,
  hasActiveRunAutoLogistics,
  hasSandboxLabAccess,
  isAdminEntitlement,
  normalizeWalletState,
} from './utils/walletManager';
import { showInterstitialAdPlacement } from './utils/monetizationBridge';
import { syncPlayGamesProgress } from './utils/playGamesBridge';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NAV_TABS, TabId } from './components/navTabs';
import { PagerPanel } from './components/PagerPanel';
import { SyndicateWire } from './components/SyndicateWire';
import { SpectatorBanner } from './components/SpectatorBanner';
import { SpectatorDashboard } from './components/SpectatorDashboard';
import { TopBar } from './components/TopBar';
import { DIFFICULTY_CONFIGS } from './data/difficulty';
import { AlertTargetRoute, getHeatAlertTier, isHeatApex } from './engine/alerts';
import { advanceDays, createInitialState, enterSpectatorMode } from './engine/turnProcessor';
import {
  CustomVictoryConfig,
  DifficultyLevel,
  DurationMode,
  GameMode,
  GameState,
  Lang,
  VictoryGoalId,
} from './engine/types';
import { useAlertNotifications } from './hooks/useAlertNotifications';
import { useAutoAdvanceState, useSoloAutoAdvanceEffect } from './hooks/useAutoAdvance';
import { useGameActions } from './hooks/useGameActions';
import { useMultiplayer } from './hooks/useMultiplayer';
import { useCloudProfile } from './hooks/useCloudProfile';
import { hasPremiumAutomation } from './utils/cloudProfileService';
import { useTutorialRunner } from './hooks/useTutorialRunner';
import { TutorialModalId } from './tutorial/types';
import {
  dispatchNestedBackEvent,
  initNativeChrome,
  isNativeApp,
  registerNativeBackHandler,
} from './utils/nativeBridge';
import {
  advanceMultiDaysWithHistory,
  clearPersistedRewindHistory,
  getPreviousRewindDay,
  popDayRewindSnapshot,
  pushDayRewindSnapshot,
  readPersistedRewindHistory,
  writePersistedRewindHistory,
} from './utils/dayRewind';
import { SaveEnvelope, readAutoSave, writeAutoSave } from './utils/saveManager';
import {
  PlayerProfileState,
  deleteSavedProfile,
  evaluateLiveProfileProgress,
  getMultiplayerDefaultName,
  readSavedProfile,
  sanitizeCharacterName,
  writeSavedProfile,
} from './utils/profileManager';
import { SFX } from './utils/sound';
import {
  UiTheme,
  applyUiTheme,
  readSavedTheme,
  toggleUiTheme,
  writeSavedTheme,
} from './utils/themeManager';
import './styles/neon-synthwave.css';
import './styles/velvet-eclipse.css';

// Code-split secondary tabs & modals for fast web & mobile PWA first paint
const TravelTab = lazy(() =>
  import('./components/TravelTab').then((m) => ({ default: m.TravelTab }))
);
const BankFrontTab = lazy(() =>
  import('./components/BankFrontTab').then((m) => ({ default: m.BankFrontTab }))
);
const GangTab = lazy(() =>
  import('./components/GangTab').then((m) => ({ default: m.GangTab }))
);
const CouncilTab = lazy(() =>
  import('./components/CouncilTab').then((m) => ({ default: m.CouncilTab }))
);
const LawEnforcementTab = lazy(() =>
  import('./components/LawEnforcementTab').then((m) => ({ default: m.LawEnforcementTab }))
);
const AssetsTab = lazy(() =>
  import('./components/AssetsTab').then((m) => ({ default: m.AssetsTab }))
);
const RaidModal = lazy(() =>
  import('./components/RaidModal').then((m) => ({ default: m.RaidModal }))
);
const MafiaAmbushModal = lazy(() =>
  import('./components/MafiaAmbushModal').then((m) => ({ default: m.MafiaAmbushModal }))
);
const TrialModal = lazy(() =>
  import('./components/TrialModal').then((m) => ({ default: m.TrialModal }))
);
const ElectionModal = lazy(() =>
  import('./components/ElectionModal').then((m) => ({ default: m.ElectionModal }))
);
const MultiplayerModal = lazy(() =>
  import('./components/MultiplayerModal').then((m) => ({ default: m.MultiplayerModal }))
);
const ReputationModal = lazy(() =>
  import('./components/ReputationModal').then((m) => ({ default: m.ReputationModal }))
);
const SaveLoadModal = lazy(() =>
  import('./components/SaveLoadModal').then((m) => ({ default: m.SaveLoadModal }))
);
const CargoModal = lazy(() =>
  import('./components/CargoModal').then((m) => ({ default: m.CargoModal }))
);
const LedgerModal = lazy(() =>
  import('./components/LedgerModal').then((m) => ({ default: m.LedgerModal }))
);
const HeatModal = lazy(() =>
  import('./components/HeatModal').then((m) => ({ default: m.HeatModal }))
);
const VictoryGoalModal = lazy(() =>
  import('./components/VictoryGoalModal').then((m) => ({ default: m.VictoryGoalModal }))
);
const CodexModal = lazy(() =>
  import('./components/CodexModal').then((m) => ({ default: m.CodexModal }))
);
const UpdatesModal = lazy(() =>
  import('./components/UpdatesModal').then((m) => ({ default: m.UpdatesModal }))
);
const LegalModal = lazy(() =>
  import('./components/LegalModal').then((m) => ({ default: m.LegalModal }))
);
const StoreModal = lazy(() =>
  import('./components/StoreModal').then((m) => ({ default: m.StoreModal }))
);
const SandboxPanel = lazy(() =>
  import('./components/SandboxPanel').then((m) => ({ default: m.SandboxPanel }))
);
const TutorialHubModal = lazy(() =>
  import('./components/TutorialHubModal').then((m) => ({ default: m.TutorialHubModal }))
);
const TutorialOverlay = lazy(() =>
  import('./components/TutorialOverlay').then((m) => ({ default: m.TutorialOverlay }))
);
const ProfileModal = lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);

export const ONLINE_MULTIPLAYER_ENABLED = false;

export default function App() {
  const [profile, setProfile] = useState<PlayerProfileState>(() => readSavedProfile());
  const [introDone, setIntroDone] = useState<boolean>(() => !isNativeApp());
  const [inMainMenu, setInMainMenu] = useState<boolean>(() => !readSavedProfile().preferences.autoResumeLastRun);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<ProfileModalTab>('identity');
  const [rewindUsedInRun, setRewindUsedInRun] = useState<boolean>(() => Boolean(readAutoSave()?.state?.rewindEverUsed));
  const [secondChanceUsedInRun, setSecondChanceUsedInRun] = useState<boolean>(false);
  const [uiTheme, setUiTheme] = useState<UiTheme>(() => readSavedTheme());
  const [holdInspectEnabled, setHoldInspectEnabled] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('disorder_hold_inspect') === 'off'
        ? false
        : true;
    } catch {
      return true;
    }
  });
  const handleToggleHoldInspect = useCallback(() => {
    SFX.pager();
    setHoldInspectEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('disorder_hold_inspect', next ? 'on' : 'off');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('disorder_lang_v1') : null;
      return saved === 'ar' || saved === 'en' ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const [tab, setTab] = useState<TabId>('market');
  const [navIntent, setNavIntent] = useState<{
    seq: number;
    tab: TabId;
    subView?: string;
    focusEntityId?: string;
  } | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);
  const [updatesModalOpen, setUpdatesModalOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTabId>('about');
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [storeModalTab, setStoreModalTab] = useState<StoreTabId>('daily');
  const [repModalOpen, setRepModalOpen] = useState(false);
  const [savesModalOpen, setSavesModalOpen] = useState(false);
  const [cargoModalOpen, setCargoModalOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [heatModalOpen, setHeatModalOpen] = useState(false);
  const [victoryModalOpen, setVictoryModalOpen] = useState(false);
  const [pendingNewGame, setPendingNewGame] = useState<{
    mode: DurationMode;
    diff?: DifficultyLevel;
    gameMode?: GameMode;
    victoryGoal?: VictoryGoalId;
  } | null>(null);
  const [localSandbox, setLocalSandbox] = useState(false);
  const [sandboxEverUsed, setSandboxEverUsed] = useState<boolean>(() => {
    const auto = readAutoSave();
    return auto?.meta?.integrity === 'sandbox';
  });
  const [sandboxPanelOpen, setSandboxPanelOpen] = useState(false);

  // Double-press Back exit confirmation toast state
  const [exitPromptVisible, setExitPromptVisible] = useState(false);
  const exitPromptVisibleRef = useRef(false);
  const exitPromptTimerRef = useRef<number | null>(null);
  const nativeBackHandlerRef = useRef<() => boolean>(() => true);

  // Desktop Floating Smart Dock (appears smoothly on scroll past top tab bar)
  const [showFloatingDock, setShowFloatingDock] = useState(false);
  const desktopTabsRef = useRef<HTMLDivElement | null>(null);

  // Phone Pager / Comms Bottom Sheet
  const [mobilePagerOpen, setMobilePagerOpen] = useState(false);
  const [seenLogId, setSeenLogId] = useState<string | null>(null);
  const [seenChatId, setSeenChatId] = useState<string | null>(null);

  const [localRun, setLocalRun] = useState<{ current: GameState; rewindHistory: GameState[] }>(
    () => {
      const auto = readAutoSave();
      const initial = auto?.state ?? createInitialState('90d', undefined, 'medium');
      return {
        current: initial,
        rewindHistory: readPersistedRewindHistory(initial),
      };
    }
  );
  const localState = localRun.current;
  const rewindHistory = localRun.rewindHistory;
  const [rewindToastDay, setRewindToastDay] = useState<number | null>(null);
  const rewindToastTimerRef = useRef<number | null>(null);
  // BL-08: Guard ref ensuring Academy practice day advances NEVER mutate or overwrite real campaign Rewind history
  const tutorialActiveRef = useRef(false);

  // Tracked state setter: automatically snapshots end-of-day state whenever time advances in a real campaign
  const setLocalState = useCallback<Dispatch<SetStateAction<GameState>>>((action) => {
    setLocalRun((prev) => {
      const next = typeof action === 'function' ? action(prev.current) : action;
      if (next === prev.current) return prev;
      // v4.3.2: Entering or advancing in Spectator Mode clears & suspends Rewind history (no post-defeat Ctrl+Z undo!)
      if (next.spectatorMode) {
        if (!prev.current.spectatorMode) {
          clearPersistedRewindHistory();
        }
        return {
          current: next,
          rewindHistory: prev.rewindHistory.length > 0 ? [] : prev.rewindHistory,
        };
      }
      if (!tutorialActiveRef.current && next.day > prev.current.day) {
        return {
          current: next,
          rewindHistory: pushDayRewindSnapshot(prev.rewindHistory, prev.current),
        };
      }
      return { ...prev, current: next };
    });
  }, []);

  // Raw setter for Tutorial Mode so entering/exiting Academy chapters never alters real Rewind history
  const setLocalStateForTutorial = useCallback<Dispatch<SetStateAction<GameState>>>((action) => {
    setLocalRun((prev) => {
      const next = typeof action === 'function' ? action(prev.current) : action;
      return next === prev.current ? prev : { ...prev, current: next };
    });
  }, []);

  // Atomic +7 Days advancer: records every single intermediate day (outside Academy practice)
  const handleAdvanceWeekAtomic = useCallback(() => {
    setLocalRun((prev) => {
      const { nextState, capturedDays } = advanceMultiDaysWithHistory(prev.current, 7, (s) =>
        advanceDays(s, 1)
      );
      if (nextState === prev.current) return prev;
      if (tutorialActiveRef.current || prev.current.spectatorMode || nextState.spectatorMode) {
        return { ...prev, current: nextState };
      }
      let nextHistory = prev.rewindHistory;
      for (const snap of capturedDays) {
        nextHistory = pushDayRewindSnapshot(nextHistory, snap);
      }
      return { current: nextState, rewindHistory: nextHistory };
    });
  }, []);

  const {
    autoEndDay,
    autoEndDaysTarget,
    autoDaysRemaining,
    autoSpeedMult,
    setAutoSpeedMult,
    autoEndDayRef,
    autoDaysRemainingRef,
    stopAutoEndDay,
    updateAutoDaysRemaining,
    handleToggleAutoEndDay,
    handleChangeAutoEndDaysTarget,
  } = useAutoAdvanceState();

  const onLeaveCleanup = useCallback(() => {
    setSandboxPanelOpen(false);
    setMobilePagerOpen(false);
    stopAutoEndDay();
  }, [stopAutoEndDay]);

  const {
    mpRoom,
    mpError,
    mpModalOpen,
    setMpModalOpen,
    sandboxMismatchWarn,
    setSandboxMismatchWarn,
    emitMp,
    handleCreateRoom,
    handleJoinRoom,
    handleSendChat,
    handleLeaveRoom,
  } = useMultiplayer({
    enabled: ONLINE_MULTIPLAYER_ENABLED,
    autoEndDay,
    autoEndDayRef,
    autoDaysRemainingRef,
    onStopAutoEndDay: stopAutoEndDay,
    onUpdateAutoDaysRemaining: updateAutoDaysRemaining,
    onLeaveCleanup,
  });

  const isOnline = Boolean(mpRoom);

  useSoloAutoAdvanceEffect({
    autoEndDay,
    isOnline,
    localState,
    setLocalState,
    autoDaysRemainingRef,
    autoSpeedMult,
    stopAutoEndDay,
    updateAutoDaysRemaining,
  });

  // Keep root <html> dir, lang & data-theme synced so portaled modals/sheets always inherit RTL/LTR & Neon Synthwave
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
      document.title = lang === 'ar' ? 'DISORDER — محاكي المافيا' : 'DISORDER';
    }
  }, [lang]);

  useEffect(() => {
    applyUiTheme(uiTheme);
  }, [uiTheme]);

  const handleToggleTheme = useCallback(() => {
    SFX.pager();
    setUiTheme((prev) => {
      const next = toggleUiTheme(prev);
      writeSavedTheme(next);
      return next;
    });
  }, []);

  useEffect(() => {
    void initNativeChrome({ deferSplashHide: isNativeApp() });
    const unregister = registerNativeBackHandler(() => nativeBackHandlerRef.current());
    return () => {
      unregister();
      if (exitPromptTimerRef.current !== null) {
        window.clearTimeout(exitPromptTimerRef.current);
      }
    };
  }, []);

  const state = mpRoom ? mpRoom.state : localState;
  const isAr = lang === 'ar';
  const myActorId = mpRoom ? mpRoom.myPlayerId : 'player';
  const sandboxEnabled = mpRoom ? mpRoom.sandbox : localSandbox;
  const isHost = Boolean(mpRoom && mpRoom.hostPlayerId === mpRoom.myPlayerId);
  const isAdmin = Boolean(
    mpRoom && !isHost && (mpRoom.adminPlayerIds || []).includes(mpRoom.myPlayerId)
  );
  const isRoomManager = isHost || isAdmin;
  const canControlSandbox = mpRoom
    ? mpRoom.sandbox && (mpRoom.sandboxPolicy === 'open' || isRoomManager)
    : localSandbox;

  const isSpectator = Boolean(state.spectatorMode);
  const visibleNavTabs = useMemo(
    () =>
      isSpectator
        ? NAV_TABS.filter((t) => t.id === 'council' || t.id === 'market' || t.id === 'travel')
        : NAV_TABS,
    [isSpectator]
  );
  const isTurnBlocked = isSpectator
    ? false
    : state.gameOver ||
      Boolean(state.activeRaid) ||
      Boolean(state.activeTrial) ||
      Boolean(state.activeMafiaAmbush) ||
      Boolean(state.warfare?.pendingUltimatum) ||
      Boolean(state.council?.electionPending);

  // Stable modal close callbacks
  const closeCodexModal = useCallback(() => setCodexOpen(false), []);
  const closeUpdatesModal = useCallback(() => setUpdatesModalOpen(false), []);
  const closeLegalModal = useCallback(() => setLegalModalOpen(false), []);
  const handleOpenLegal = useCallback((tab: LegalTabId = 'about') => {
    setLegalModalTab(tab);
    setLegalModalOpen(true);
  }, []);
  const closeStoreModal = useCallback(() => setStoreModalOpen(false), []);
  const handleOpenStore = useCallback((tab: StoreTabId = 'daily') => {
    setStoreModalTab(tab);
    setStoreModalOpen(true);
  }, []);
  const closeRepModal = useCallback(() => setRepModalOpen(false), []);
  const closeSavesModal = useCallback(() => setSavesModalOpen(false), []);
  const closeCargoModal = useCallback(() => setCargoModalOpen(false), []);
  const closeLedgerModal = useCallback(() => setLedgerModalOpen(false), []);
  const openHeatModal = useCallback(() => setHeatModalOpen(true), []);
  const closeHeatModal = useCallback(() => setHeatModalOpen(false), []);
  const openSandboxPanel = useCallback(() => setSandboxPanelOpen(true), []);
  const closeMpModal = useCallback(() => setMpModalOpen(false), [setMpModalOpen]);

  const closeAllModalsForTutorial = useCallback(() => {
    setSandboxPanelOpen(false);
    setLedgerModalOpen(false);
    setHeatModalOpen(false);
    setCargoModalOpen(false);
    setCodexOpen(false);
    setUpdatesModalOpen(false);
    setSavesModalOpen(false);
    setRepModalOpen(false);
  }, []);

  const hasActiveCrisisModal =
    Boolean(state.activeRaid) ||
    Boolean(state.activeTrial) ||
    Boolean(state.activeMafiaAmbush) ||
    Boolean(state.warfare?.pendingUltimatum);
  const showHeatModal = heatModalOpen && !hasActiveCrisisModal;
  const showCargoModal = cargoModalOpen && !hasActiveCrisisModal;
  const showRepModal = repModalOpen && !hasActiveCrisisModal;

  const activeOpenModal: TutorialModalId = state.activeRaid
    ? 'raid'
    : state.activeTrial
    ? 'trial'
    : state.council?.electionPending
    ? 'election'
    : ledgerModalOpen
    ? 'ledger'
    : heatModalOpen
    ? 'heat'
    : cargoModalOpen
    ? 'cargo'
    : null;

  const {
    tutorialHubOpen,
    setTutorialHubOpen,
    tutorialChapterId,
    tutorialStepIdx,
    tutorialPhase,
    setTutorialPhase,
    tutorialProgress,
    activeTutorialChapter,
    tutorialUiSnapshot,
    nextTutorialChapterId,
    startTutorialChapter,
    exitTutorialMode,
    handleTutorialNextStep,
    handleTutorialPrevStep,
    handleTutorialSkipStep,
    handleResetTutorialProgress,
  } = useTutorialRunner({
    localState,
    setLocalState: setLocalStateForTutorial,
    isOnline,
    tab,
    setTab,
    activeOpenModal,
    sandboxEverUsed,
    setSandboxEverUsed,
    localSandbox,
    setLocalSandbox,
    stopAutoEndDay,
    closeAllModalsForTutorial,
    closeHeatModal,
  });

  const showMainMenu = inMainMenu && !isOnline && tutorialChapterId === null;
  const showSavesModal = savesModalOpen && (showMainMenu || !hasActiveCrisisModal);

  // Keep Academy isolation guard synced in effect (React Compiler compliant — zero render-phase ref writes)
  useEffect(() => {
    tutorialActiveRef.current = tutorialChapterId !== null;
  }, [tutorialChapterId]);

  const closeTutorialHub = useCallback(() => setTutorialHubOpen(false), [setTutorialHubOpen]);

  // Derived, 100% pure live Boss Profile evaluation (Sandbox isolated; zero setState-in-effect!)
  const effectiveProfile = useMemo(
    () =>
      evaluateLiveProfileProgress(profile, localState, {
        myActorId: 'player',
        sandboxUsed: sandboxEverUsed,
        rewindUsed: rewindUsedInRun || Boolean(localState.rewindEverUsed),
        academyCompletedCount: tutorialProgress.completedChapterIds.length,
        isOnline,
        tutorialActive: tutorialChapterId !== null,
      }),
    [
      isOnline,
      localState,
      profile,
      rewindUsedInRun,
      sandboxEverUsed,
      tutorialChapterId,
      tutorialProgress.completedChapterIds.length,
    ]
  );

  const effectiveProfileRef = useRef<PlayerProfileState>(effectiveProfile);
  const liveProfileCtxRef = useRef({
    localState,
    sandboxEverUsed,
    rewindUsedInRun,
    academyCompletedCount: tutorialProgress.completedChapterIds.length,
    isOnline,
    tutorialActive: tutorialChapterId !== null,
  });

  useEffect(() => {
    effectiveProfileRef.current = effectiveProfile;
    liveProfileCtxRef.current = {
      localState,
      sandboxEverUsed,
      rewindUsedInRun,
      academyCompletedCount: tutorialProgress.completedChapterIds.length,
      isOnline,
      tutorialActive: tutorialChapterId !== null,
    };
  }, [
    effectiveProfile,
    isOnline,
    localState,
    rewindUsedInRun,
    sandboxEverUsed,
    tutorialChapterId,
    tutorialProgress.completedChapterIds.length,
  ]);

  const commitEffectiveProfile = useCallback(() => {
    const latest = effectiveProfileRef.current;
    writeSavedProfile(latest);
    setProfile((prev) => (latest.syncVersion > prev.syncVersion ? latest : prev));
  }, []);

  const [achievementQueue, setAchievementQueue] = useState<ProfileAchievementDef[]>([]);
  const seenAchievementsRef = useRef<Set<string> | null>(null);

  const lastSavedProfileSigRef = useRef<string>('');
  useEffect(() => {
    const sig = `${effectiveProfile.profileId}:${effectiveProfile.syncVersion}:${effectiveProfile.updatedAt}`;
    if (sig !== lastSavedProfileSigRef.current) {
      lastSavedProfileSigRef.current = sig;
      writeSavedProfile(effectiveProfile);
    }
    if (effectiveProfile.syncVersion > profile.syncVersion && typeof window !== 'undefined') {
      const commitTimer = window.setTimeout(() => {
        setProfile((prev) =>
          effectiveProfile.syncVersion > prev.syncVersion ? effectiveProfile : prev
        );
      }, 0);
      return () => window.clearTimeout(commitTimer);
    }
  }, [effectiveProfile, profile.syncVersion]);

  useEffect(() => {
    const keys = Object.keys(effectiveProfile.unlockedAchievements);
    if (seenAchievementsRef.current === null) {
      seenAchievementsRef.current = new Set(keys);
      return;
    }
    const newlyUnlocked = keys.filter((id) => !seenAchievementsRef.current!.has(id));
    seenAchievementsRef.current = new Set(keys);
    if (newlyUnlocked.length === 0 || typeof window === 'undefined') return;
    const defs = newlyUnlocked
      .map((id) => ACHIEVEMENT_MAP[id])
      .filter((d): d is ProfileAchievementDef => Boolean(d));
    if (defs.length === 0) return;
    const enqueueTimer = window.setTimeout(() => {
      SFX.cash();
      setAchievementQueue((prev) => [...prev, ...defs]);
    }, 0);
    return () => window.clearTimeout(enqueueTimer);
  }, [effectiveProfile.unlockedAchievements]);

  // Background one-way sync of unlocked achievements & career leaderboards to Google Play Games Services v2
  useEffect(() => {
    void syncPlayGamesProgress(effectiveProfile, tutorialProgress.completedChapterIds.length);
  }, [
    effectiveProfile,
    effectiveProfile.unlockedAchievements,
    effectiveProfile.career.peakNetWorth,
    effectiveProfile.career.careerXp,
    effectiveProfile.career.longestDaysSurvived,
    effectiveProfile.career.pureIronmanRuns,
    effectiveProfile.career.godfatherWins,
    effectiveProfile.career.runsWon,
    tutorialProgress.completedChapterIds.length,
  ]);

  const activeAchievementToast = achievementQueue[0] ?? null;

  useEffect(() => {
    if (!activeAchievementToast || typeof window === 'undefined') return;
    const timer = window.setTimeout(() => {
      setAchievementQueue((prev) => prev.slice(1));
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [activeAchievementToast]);

  const handleUpdateProfile = useCallback(
    (updater: (prev: PlayerProfileState) => PlayerProfileState) => {
      const ctx = liveProfileCtxRef.current;
      setProfile((prev) => {
        const synced = evaluateLiveProfileProgress(prev, ctx.localState, {
          myActorId: 'player',
          sandboxUsed: ctx.sandboxEverUsed,
          rewindUsed: ctx.rewindUsedInRun || Boolean(ctx.localState.rewindEverUsed),
          academyCompletedCount: ctx.academyCompletedCount,
          isOnline: ctx.isOnline,
          tutorialActive: ctx.tutorialActive,
        });
        const next = updater(synced);
        writeSavedProfile(next);
        return next;
      });
    },
    []
  );

  const handleDeleteLocalProfile = useCallback(() => {
    const fresh = deleteSavedProfile();
    setProfile(fresh);
  }, []);

  const cloudAuth = useCloudProfile({
    profile: effectiveProfile,
    onUpdateProfile: handleUpdateProfile,
    onDeleteLocalProfile: handleDeleteLocalProfile,
  });

  // Sync end-of-run Coins & 2x Run Multiplier consumption atomically to Supabase cloud vault
  const creditedCloudRunSigsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (
      !cloudAuth.isLinked ||
      !cloudAuth.walletCreditRunReward ||
      !localState.gameOver ||
      sandboxEverUsed ||
      isOnline ||
      tutorialChapterId !== null ||
      localState.spectatorMode
    ) {
      return;
    }
    const sig = `run_${localState.seed}_${localState.victory ? 'W' : 'L'}`;
    if (creditedCloudRunSigsRef.current.has(sig)) return;
    creditedCloudRunSigsRef.current.add(sig);

    const isPureIronman = !sandboxEverUsed && !(rewindUsedInRun || Boolean(localState.rewindEverUsed));
    const preRunWallet = normalizeWalletState(profile.wallet ?? profile.preferences?.wallet);
    void cloudAuth.walletCreditRunReward({
      runSig: sig,
      day: localState.day,
      victory: Boolean(localState.victory),
      difficulty: localState.difficulty || 'medium',
      pureIronman: isPureIronman,
      useDoubleRun: preRunWallet.doubleRunTokens > 0,
    });
  }, [
    cloudAuth,
    isOnline,
    localState.day,
    localState.difficulty,
    localState.gameOver,
    localState.rewindEverUsed,
    localState.seed,
    localState.spectatorMode,
    localState.victory,
    profile.preferences?.wallet,
    profile.wallet,
    rewindUsedInRun,
    sandboxEverUsed,
    tutorialChapterId,
  ]);

  const handleOpenProfile = useCallback(
    (initialTab: ProfileModalTab = 'identity') => {
      if (effectiveProfile !== profile && effectiveProfile.syncVersion > profile.syncVersion) {
        setProfile(effectiveProfile);
      }
      setProfileModalTab(initialTab);
      setProfileModalOpen(true);
    },
    [effectiveProfile, profile]
  );

  const handleToggleAutoResume = useCallback(() => {
    handleUpdateProfile((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        autoResumeLastRun: !prev.preferences.autoResumeLastRun,
      },
      updatedAt: Date.now(),
    }));
  }, [handleUpdateProfile]);

  const handleStartTutorialChapter = useCallback(
    (chapterId: Parameters<typeof startTutorialChapter>[0]) => {
      commitEffectiveProfile();
      setInMainMenu(false);
      startTutorialChapter(chapterId);
    },
    [commitEffectiveProfile, startTutorialChapter]
  );

  // Persist Auto-Save (debounced 350ms to eliminate mobile UI jank, with instant flush on hide/close)
  const latestAutoSaveRef = useRef({ localState, sandboxEverUsed, tutorialChapterId });
  useEffect(() => {
    latestAutoSaveRef.current = { localState, sandboxEverUsed, tutorialChapterId };
  }, [localState, sandboxEverUsed, tutorialChapterId]);

  useEffect(() => {
    if (tutorialChapterId !== null) return;
    if (typeof window === 'undefined') {
      writeAutoSave(localState, sandboxEverUsed);
      return;
    }
    const timer = window.setTimeout(() => {
      writeAutoSave(localState, sandboxEverUsed);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [localState, sandboxEverUsed, tutorialChapterId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const flushNow = () => {
      const cur = latestAutoSaveRef.current;
      if (cur.tutorialChapterId === null) {
        writeAutoSave(cur.localState, cur.sandboxEverUsed);
      }
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisChange);
      flushNow();
    };
  }, []);

  // Persist Day Rewind History ONLY when rewindHistory or day/seed changes (never on intra-day clicks!)
  useEffect(() => {
    if (isOnline || tutorialChapterId !== null) return;
    writePersistedRewindHistory(rewindHistory, latestAutoSaveRef.current.localState);
  }, [isOnline, localState.day, localState.seed, rewindHistory, tutorialChapterId]);

  useEffect(() => {
    return () => {
      if (rewindToastTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(rewindToastTimerRef.current);
      }
    };
  }, []);

  const rewindTargetDay =
    !showMainMenu && !isOnline && tutorialChapterId === null && !localState.spectatorMode
      ? getPreviousRewindDay(rewindHistory, localState.day)
      : null;

  const tokenActionInFlightRef = useRef(false);

  const handleRewindDay = useCallback(async () => {
    if (tokenActionInFlightRef.current) return;
    if (showMainMenu || isOnline || tutorialChapterId !== null || localState.spectatorMode) return;
    const targetDay = getPreviousRewindDay(rewindHistory, localState.day);
    if (targetDay === null) return;
    const isAdminUser = isAdminEntitlement(effectiveProfile.entitlements);
    const curWallet = normalizeWalletState(effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet);
    if (!isAdminUser && curWallet.rewindTickets <= 0) {
      handleOpenStore('consumables');
      return;
    }
    if (!isAdminUser) {
      if (cloudAuth.configured && cloudAuth.isLinked) {
        tokenActionInFlightRef.current = true;
        try {
          const spent = await cloudAuth.walletConsumeToken('rewind');
          if (!spent.ok) {
            handleOpenStore('consumables');
            return;
          }
        } finally {
          tokenActionInFlightRef.current = false;
        }
      } else {
        handleUpdateProfile((prev) => {
          const spent = consumeRewindTicket(normalizeWalletState(prev.wallet ?? prev.preferences?.wallet), false);
          if (!spent.ok) return prev;
          return {
            ...prev,
            wallet: spent.wallet,
            preferences: { ...prev.preferences, wallet: spent.wallet },
            updatedAt: Date.now(),
            syncVersion: prev.syncVersion + 1,
          };
        });
      }
    }
    stopAutoEndDay();
    SFX.pager();
    setLocalRun((prev) => {
      const { targetState, nextHistory } = popDayRewindSnapshot(
        prev.rewindHistory,
        prev.current.day
      );
      if (!targetState) return prev;
      return { current: { ...targetState, rewindEverUsed: true }, rewindHistory: nextHistory };
    });
    setRewindUsedInRun(true);
    setRewindToastDay(targetDay);
    if (typeof window !== 'undefined') {
      if (rewindToastTimerRef.current !== null) {
        window.clearTimeout(rewindToastTimerRef.current);
      }
      rewindToastTimerRef.current = window.setTimeout(() => {
        setRewindToastDay(null);
      }, 2600);
    }
  }, [cloudAuth, effectiveProfile.entitlements, effectiveProfile.preferences?.wallet, effectiveProfile.wallet, handleOpenStore, handleUpdateProfile, isOnline, localState.day, localState.spectatorMode, rewindHistory, showMainMenu, stopAutoEndDay, tutorialChapterId]);

  const handleUseSecondChance = useCallback(async () => {
    if (tokenActionInFlightRef.current) return;
    if (isOnline || tutorialChapterId !== null || secondChanceUsedInRun || !localState.gameOver || localState.victory) {
      return;
    }
    const curWallet = normalizeWalletState(effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet);
    if (curWallet.secondChanceTokens <= 0) return;

    if (cloudAuth.configured && cloudAuth.isLinked) {
      tokenActionInFlightRef.current = true;
      try {
        const spent = await cloudAuth.walletConsumeToken('second_chance');
        if (!spent.ok) return;
      } finally {
        tokenActionInFlightRef.current = false;
      }
    } else {
      handleUpdateProfile((prev) => {
        const spent = consumeSecondChanceToken(
          normalizeWalletState(prev.wallet ?? prev.preferences?.wallet)
        );
        if (!spent.ok) return prev;
        return {
          ...prev,
          wallet: spent.wallet,
          preferences: { ...prev.preferences, wallet: spent.wallet },
          updatedAt: Date.now(),
          syncVersion: prev.syncVersion + 1,
        };
      });
    }

    stopAutoEndDay();
    SFX.cash();
    setSecondChanceUsedInRun(true);
    setRewindUsedInRun(true);
    setLocalRun((prev) => {
      const s = prev.current;
      const rescued: GameState = {
        ...s,
        gameOver: false,
        victory: false,
        endReasonAr: '',
        endReasonEn: '',
        activeRaid: null,
        activeTrial: null,
        activeMafiaAmbush: null,
        rewindEverUsed: true,
        dirtyCash: Math.max(s.dirtyCash, 15_000),
        heat: Math.min(s.heat, 45),
        suspicion: Math.min(s.suspicion, 40),
        raidImmunityUntilDay: Math.max(s.raidImmunityUntilDay ?? 0, s.day + 3),
        pagerLog: [
          {
            id: `second-chance-${s.day}-${Date.now()}`,
            day: s.day,
            type: 'success' as const,
            textAr: 'تم تفعيل تذكرة «الفرصة الثانية» — تم إنقاذك بـ $15,000 طوارئ وتأمين 3 أيام حصانة من المداهمات!',
            textEn: 'Second Chance Token activated — rescued with $15,000 emergency funds & 3 days of raid immunity!',
          },
          ...s.pagerLog,
        ].slice(0, 80),
      };
      return { current: rescued, rewindHistory: prev.rewindHistory };
    });
  }, [cloudAuth, effectiveProfile.preferences?.wallet, effectiveProfile.wallet, handleUpdateProfile, isOnline, localState.gameOver, localState.victory, secondChanceUsedInRun, stopAutoEndDay, tutorialChapterId]);

  const handleSelectTab = useCallback((nextTab: TabId, scrollTop: boolean = false) => {
    setTab(nextTab);
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const openLawTab = useCallback(() => handleSelectTab('law', true), [handleSelectTab]);
  const openMafiaTab = useCallback(() => handleSelectTab('council', true), [handleSelectTab]);

  const {
    liveOperationalAlerts,
    alertsMuted,
    toggleAlertsMuted,
    activeDismissedAlertIds,
    dismissAlert,
    restoreDismissedAlerts,
    alertToasts,
    dismissAlertToast,
    tacticalToast,
    dismissTacticalToast,
  } = useAlertNotifications(state, myActorId);

  const visibleWireAlerts = useMemo(
    () =>
      activeDismissedAlertIds.length === 0
        ? liveOperationalAlerts
        : liveOperationalAlerts.filter((a) => !activeDismissedAlertIds.includes(a.id)),
    [liveOperationalAlerts, activeDismissedAlertIds]
  );

  const handleNavigateAlert = useCallback(
    (route: AlertTargetRoute, subView?: string, focusEntityId?: string) => {
      if (route === 'heat_modal') {
        setHeatModalOpen(true);
        return;
      }
      if (route === 'ledger') {
        setLedgerModalOpen(true);
        return;
      }
      if (route === 'cargo') {
        setCargoModalOpen(true);
        return;
      }
      if (route === 'victory_modal') {
        if (!mpRoom) setVictoryModalOpen(true);
        else setLedgerModalOpen(true);
        return;
      }
      handleSelectTab(route, !focusEntityId);
      setNavIntent((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        tab: route,
        subView,
        focusEntityId,
      }));
    },
    [handleSelectTab, mpRoom]
  );

  // Universal Precision Deep-Link Scroll & Highlight Engine (works across lazy Suspense tabs & subView switches!)
  useEffect(() => {
    const focusId = navIntent?.focusEntityId;
    if (!focusId || typeof document === 'undefined' || typeof window === 'undefined') return;
    let rafId = 0;
    let highlightTimer = 0;
    let highlightedEl: HTMLElement | null = null;
    let prevShadow = '';
    let prevTransition = '';
    const startedAt = Date.now();

    const tryFocus = () => {
      const target =
        document.querySelector<HTMLElement>(`[data-alert-focus="${focusId}"]`) ||
        document.querySelector<HTMLElement>(`[data-entity-id="${focusId}"]`);
      if (target) {
        if (typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        highlightedEl = target;
        prevShadow = target.style.boxShadow;
        prevTransition = target.style.transition;
        target.style.transition = 'box-shadow 0.25s ease';
        target.style.boxShadow =
          '0 0 0 3px rgba(251, 191, 36, 0.92), 0 0 30px rgba(251, 191, 36, 0.42)';
        highlightTimer = window.setTimeout(() => {
          if (highlightedEl) {
            highlightedEl.style.boxShadow = prevShadow;
            highlightedEl.style.transition = prevTransition;
          }
        }, 2800);
        return;
      }
      if (Date.now() - startedAt < 950) {
        rafId = window.requestAnimationFrame(tryFocus);
      }
    };

    rafId = window.requestAnimationFrame(tryFocus);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (highlightTimer) window.clearTimeout(highlightTimer);
      if (highlightedEl) {
        highlightedEl.style.boxShadow = prevShadow;
        highlightedEl.style.transition = prevTransition;
      }
    };
  }, [navIntent]);

  const {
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
  } = useGameActions({
    mpRoom,
    canControlSandbox,
    emitMp,
    setLocalState,
    setTab,
    stopAutoEndDay,
    handleSendChat,
    handleLeaveRoom,
    onAdvanceWeekAtomic: handleAdvanceWeekAtomic,
  });

  // Desktop Floating Smart Dock visibility listener
  useEffect(() => {
    const checkDock = () => {
      const el = desktopTabsRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setShowFloatingDock(rect.height > 0 && rect.bottom < 104);
    };
    window.addEventListener('scroll', checkDock, { passive: true });
    window.addEventListener('resize', checkDock, { passive: true });
    checkDock();
    return () => {
      window.removeEventListener('scroll', checkDock);
      window.removeEventListener('resize', checkDock);
    };
  }, []);

  // Desktop Keyboard Shortcuts: Ctrl/Cmd+Z for 1-Day Time Rewind, and 1–7 for instant tab switching
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (rewindTargetDay !== null) {
          e.preventDefault();
          handleRewindDay();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        codexOpen ||
        updatesModalOpen ||
        profileModalOpen ||
        storeModalOpen ||
        legalModalOpen ||
        tutorialHubOpen ||
        repModalOpen ||
        savesModalOpen ||
        cargoModalOpen ||
        ledgerModalOpen ||
        heatModalOpen ||
        victoryModalOpen ||
        Boolean(pendingNewGame) ||
        mpModalOpen ||
        sandboxPanelOpen ||
        mobilePagerOpen ||
        state.gameOver ||
        Boolean(state.activeRaid) ||
        Boolean(state.activeTrial) ||
        Boolean(state.activeMafiaAmbush) ||
        Boolean(state.warfare?.pendingUltimatum) ||
        Boolean(state.council?.electionPending)
      ) {
        return;
      }
      // Typing guard already verified above
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < visibleNavTabs.length) {
        e.preventDefault();
        handleSelectTab(visibleNavTabs[idx].id, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    codexOpen,
    updatesModalOpen,
    profileModalOpen,
    storeModalOpen,
    legalModalOpen,
    tutorialHubOpen,
    repModalOpen,
    savesModalOpen,
    cargoModalOpen,
    ledgerModalOpen,
    heatModalOpen,
    victoryModalOpen,
    pendingNewGame,
    mpModalOpen,
    sandboxPanelOpen,
    mobilePagerOpen,
    state.gameOver,
    state.activeRaid,
    state.activeTrial,
    state.activeMafiaAmbush,
    state.warfare?.pendingUltimatum,
    state.council?.electionPending,
    visibleNavTabs,
    handleSelectTab,
    handleRewindDay,
    rewindTargetDay,
  ]);

  // Track unread Pager / Chat notifications for phone dock badge
  const latestLogId = state.pagerLog[0]?.id ?? '';
  const latestChatId =
    mpRoom && mpRoom.chatMessages.length > 0
      ? mpRoom.chatMessages[mpRoom.chatMessages.length - 1].id
      : '';

  const [initialLogId] = useState<string>(() => latestLogId);
  const effectiveSeenLogId = seenLogId ?? initialLogId;
  const unreadPagerDot =
    !mobilePagerOpen &&
    ((Boolean(latestLogId) && latestLogId !== effectiveSeenLogId) ||
      (Boolean(latestChatId) && latestChatId !== (seenChatId ?? '')));

  const openMobilePager = useCallback(() => {
    setSeenLogId(latestLogId);
    setSeenChatId(latestChatId);
    setMobilePagerOpen(true);
  }, [latestLogId, latestChatId]);

  const closeMobilePager = useCallback(() => {
    setSeenLogId(latestLogId);
    setSeenChatId(latestChatId);
    setMobilePagerOpen(false);
  }, [latestLogId, latestChatId]);

  useEffect(() => {
    if (!mobilePagerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMobilePager();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobilePagerOpen, closeMobilePager]);

  // Run lifecycle handlers (New Game / Difficulty / Game Mode / Save Load)
  const startFreshRun = useCallback(
    (
      mode: DurationMode,
      diff?: DifficultyLevel,
      gameMode?: GameMode,
      victoryGoal?: VictoryGoalId
    ) => {
      if (mpRoom) handleLeaveRoom();
      commitEffectiveProfile();
      const targetDiff = diff || localState.difficulty || 'medium';
      const targetGameMode = gameMode || localState.gameMode || 'tycoon';
      const targetGoal = victoryGoal || localState.victoryGoal || 'open';
      clearPersistedRewindHistory();
      setLocalRun({
        current: createInitialState(mode, undefined, targetDiff, targetGameMode, targetGoal),
        rewindHistory: [],
      });
      setRewindToastDay(null);
      setRewindUsedInRun(false);
      setSecondChanceUsedInRun(false);
      setSandboxEverUsed(localSandbox);
      setPendingNewGame(null);
      setInMainMenu(false);
      stopAutoEndDay();
      setTab('market');
    },
    [
      commitEffectiveProfile,
      handleLeaveRoom,
      localSandbox,
      localState.difficulty,
      localState.gameMode,
      localState.victoryGoal,
      mpRoom,
      stopAutoEndDay,
    ]
  );

  const handleStartSpectatorMode = useCallback(
    (diff?: DifficultyLevel, gm: GameMode = 'domination', dur: DurationMode = 'endless') => {
      if (mpRoom) handleLeaveRoom();
      commitEffectiveProfile();
      const targetDiff = diff || localState.difficulty || 'medium';
      clearPersistedRewindHistory();
      const freshWorld = enterSpectatorMode(
        createInitialState(dur, undefined, targetDiff, gm, 'open'),
        'standalone'
      );
      setLocalRun({
        current: freshWorld,
        rewindHistory: [],
      });
      setRewindToastDay(null);
      setRewindUsedInRun(false);
      setSecondChanceUsedInRun(false);
      setPendingNewGame(null);
      setInMainMenu(false);
      stopAutoEndDay();
      setAutoSpeedMult(4);
      setTab('council');
    },
    [commitEffectiveProfile, handleLeaveRoom, localState.difficulty, mpRoom, setAutoSpeedMult, stopAutoEndDay]
  );

  const handleNewGame = useCallback(
    (
      mode: DurationMode,
      diff?: DifficultyLevel,
      gameMode?: GameMode,
      victoryGoal?: VictoryGoalId
    ) => {
      if (!mpRoom && localState.day > 1 && !localState.gameOver) {
        setPendingNewGame({ mode, diff, gameMode, victoryGoal });
        return;
      }
      startFreshRun(mode, diff, gameMode, victoryGoal);
    },
    [localState.day, localState.gameOver, mpRoom, startFreshRun]
  );

  const handleChangeGameMode = useCallback(
    (newGameMode: GameMode) => {
      if (mpRoom) return;
      if (newGameMode === (localState.gameMode || 'tycoon')) return;
      const nextGoal = newGameMode === 'domination' ? 'open' : localState.victoryGoal;
      if (localState.day > 1 && !localState.gameOver) {
        setPendingNewGame({
          mode: localState.durationMode,
          diff: localState.difficulty,
          gameMode: newGameMode,
          victoryGoal: nextGoal,
        });
        return;
      }
      startFreshRun(localState.durationMode, localState.difficulty, newGameMode, nextGoal);
    },
    [
      localState.day,
      localState.difficulty,
      localState.durationMode,
      localState.gameMode,
      localState.gameOver,
      localState.victoryGoal,
      mpRoom,
      startFreshRun,
    ]
  );

  const handleChangeDifficulty = useCallback(
    (newDiff: DifficultyLevel) => {
      if (mpRoom) return;
      if (newDiff === (localState.difficulty || 'medium')) return;
      if (localState.spectatorMode) {
        handleStartSpectatorMode(newDiff, 'domination', localState.durationMode || 'endless');
        return;
      }
      if (localState.day > 1 && !localState.gameOver) {
        setPendingNewGame({ mode: localState.durationMode, diff: newDiff });
        return;
      }
      startFreshRun(localState.durationMode, newDiff);
    },
    [
      handleStartSpectatorMode,
      localState.day,
      localState.difficulty,
      localState.durationMode,
      localState.gameOver,
      localState.spectatorMode,
      mpRoom,
      startFreshRun,
    ]
  );

  const handleApplyVictoryGoal = useCallback(
    (newGoal: VictoryGoalId, custom?: CustomVictoryConfig) => {
      if (mpRoom) return;
      SFX.pager();
      setLocalState((s) => ({
        ...s,
        victoryGoal: newGoal,
        customVictory: newGoal === 'open' ? undefined : custom,
      }));
    },
    [mpRoom, setLocalState]
  );

  const handleLoadSave = useCallback(
    (envelope: SaveEnvelope) => {
      commitEffectiveProfile();
      SFX.pager();
      stopAutoEndDay();
      clearPersistedRewindHistory();
      setLocalRun({ current: envelope.state, rewindHistory: [] });
      setRewindToastDay(null);
      setRewindUsedInRun(Boolean(envelope.state.rewindEverUsed));
      setSecondChanceUsedInRun(false);
      setSandboxEverUsed(envelope.meta.integrity === 'sandbox');
      if (envelope.meta.integrity !== 'sandbox') {
        setLocalSandbox(false);
        setSandboxPanelOpen(false);
      }
      setInMainMenu(false);
      setTab('market');
    },
    [commitEffectiveProfile, stopAutoEndDay]
  );

  // Scoped dependency array (fixes redundant per-render handler re-registration)
  useEffect(() => {
    nativeBackHandlerRef.current = () => {
      if (!introDone) return true;
      if (dispatchNestedBackEvent()) return true;

      if (storeModalOpen) {
        setStoreModalOpen(false);
        return true;
      }
      if (legalModalOpen) {
        setLegalModalOpen(false);
        return true;
      }
      if (profileModalOpen) {
        setProfileModalOpen(false);
        return true;
      }
      if (victoryModalOpen) {
        setVictoryModalOpen(false);
        return true;
      }
      if (tutorialHubOpen) {
        setTutorialHubOpen(false);
        return true;
      }
      if (pendingNewGame) {
        setPendingNewGame(null);
        return true;
      }
      if (codexOpen) {
        setCodexOpen(false);
        return true;
      }
      if (updatesModalOpen) {
        setUpdatesModalOpen(false);
        return true;
      }
      if (sandboxPanelOpen) {
        setSandboxPanelOpen(false);
        return true;
      }
      if (ledgerModalOpen) {
        setLedgerModalOpen(false);
        return true;
      }
      if (heatModalOpen) {
        setHeatModalOpen(false);
        return true;
      }
      if (cargoModalOpen) {
        setCargoModalOpen(false);
        return true;
      }
      if (savesModalOpen) {
        setSavesModalOpen(false);
        return true;
      }
      if (repModalOpen) {
        setRepModalOpen(false);
        return true;
      }
      if (mpModalOpen) {
        setMpModalOpen(false);
        return true;
      }
      if (mobilePagerOpen) {
        closeMobilePager();
        return true;
      }

      if (
        state.activeRaid ||
        state.activeTrial ||
        state.activeMafiaAmbush ||
        state.warfare?.pendingUltimatum ||
        state.council?.electionPending
      ) {
        return true;
      }

      if (!inMainMenu && !isOnline && tutorialChapterId === null) {
        if (tab !== 'market') {
          setTab('market');
          return true;
        }
        setInMainMenu(true);
        return true;
      }

      if (tab !== 'market') {
        setTab('market');
        return true;
      }

      if (exitPromptVisibleRef.current) {
        exitPromptVisibleRef.current = false;
        setExitPromptVisible(false);
        return false;
      }

      exitPromptVisibleRef.current = true;
      setExitPromptVisible(true);
      if (exitPromptTimerRef.current !== null) {
        window.clearTimeout(exitPromptTimerRef.current);
      }
      exitPromptTimerRef.current = window.setTimeout(() => {
        exitPromptVisibleRef.current = false;
        setExitPromptVisible(false);
        exitPromptTimerRef.current = null;
      }, 2200);
      return true;
    };
  }, [
    introDone,
    storeModalOpen,
    legalModalOpen,
    profileModalOpen,
    inMainMenu,
    isOnline,
    tutorialChapterId,
    victoryModalOpen,
    tutorialHubOpen,
    setTutorialHubOpen,
    pendingNewGame,
    codexOpen,
    updatesModalOpen,
    sandboxPanelOpen,
    ledgerModalOpen,
    heatModalOpen,
    cargoModalOpen,
    savesModalOpen,
    repModalOpen,
    mpModalOpen,
    setMpModalOpen,
    mobilePagerOpen,
    closeMobilePager,
    state.activeRaid,
    state.activeTrial,
    state.activeMafiaAmbush,
    state.warfare?.pendingUltimatum,
    state.council?.electionPending,
    tab,
  ]);

  const readyCount = mpRoom
    ? mpRoom.leaderboard.filter((p) => !p.gameOver && p.ready).length
    : 0;
  const activeCount = mpRoom
    ? mpRoom.leaderboard.filter((p) => !p.gameOver).length
    : 0;

  const ambientHeatTier = getHeatAlertTier(state.heat, state.difficulty || 'medium');
  const ambientGlowClass =
    ambientHeatTier === 'critical' && isHeatApex(state.heat)
      ? 'from-red-600/24 via-rose-950/12 to-transparent'
      : ambientHeatTier === 'critical'
      ? 'from-rose-600/16 via-rose-950/8 to-transparent'
      : ambientHeatTier === 'danger'
      ? 'from-orange-500/14 via-orange-950/6 to-transparent'
      : ambientHeatTier === 'caution'
      ? 'from-yellow-500/10 via-transparent to-transparent'
      : 'from-amber-500/[0.03] via-transparent to-transparent';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="relative min-h-screen bg-[var(--bl-surface-0)] text-zinc-100 selection:bg-amber-500/30 bl-noir-grain"
    >
      {!introDone && (
        <LaunchIntro
          isAppReady={true}
          nativeOnly={true}
          onComplete={() => setIntroDone(true)}
        />
      )}
      {/* Dynamic Noir Atmospheric Threat Vignette */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 h-56 z-0 bg-gradient-to-b ${ambientGlowClass} transition-opacity duration-500`}
      />
      {showMainMenu ? (
        <MainMenu
          localState={localState}
          lang={lang}
          uiTheme={uiTheme}
          profile={effectiveProfile}
          tutorialCompletedCount={tutorialProgress.completedChapterIds.length}
          hasActiveCampaign={
            !localState.gameOver &&
            (localState.day > 1 || Object.keys(localState.inventory).length > 0)
          }
          onContinueRun={() => {
            if (localState.gameOver && !localState.victory) {
              startFreshRun(
                localState.durationMode,
                localState.difficulty,
                localState.gameMode,
                localState.victoryGoal
              );
              return;
            }
            setInMainMenu(false);
            if (localState.spectatorMode) setTab('council');
          }}
          onStartNewEmpire={(mode, diff, gm, charName) => {
            if (charName && charName.trim()) {
              const clean = sanitizeCharacterName(charName);
              handleUpdateProfile((prev) => ({
                ...prev,
                characterName: clean,
                updatedAt: Date.now(),
                syncVersion: prev.syncVersion + 1,
              }));
            }
            handleNewGame(mode, diff, gm);
          }}
          onStartSpectatorMode={handleStartSpectatorMode}
          onOpenSaves={() => setSavesModalOpen(true)}
          onOpenMultiplayer={() => { if (ONLINE_MULTIPLAYER_ENABLED) setMpModalOpen(true); }}
          onOpenAcademy={() => setTutorialHubOpen(true)}
          onOpenProfile={handleOpenProfile}
          onOpenCodex={() => setCodexOpen(true)}
          onOpenUpdates={() => setUpdatesModalOpen(true)}
          onOpenLegal={handleOpenLegal}
          onOpenStore={handleOpenStore}
          onToggleTheme={handleToggleTheme}
          onToggleLang={() =>
            setLang((l) => {
              const next: Lang = l === 'ar' ? 'en' : 'ar';
              try {
                if (typeof localStorage !== 'undefined') localStorage.setItem('disorder_lang_v1', next);
              } catch {
                // ignore storage restriction
              }
              return next;
            })
          }
          onToggleAutoResume={handleToggleAutoResume}
        />
      ) : (
        <>
      <TopBar
        state={state}
        lang={lang}
        myActorId={myActorId}
        characterName={effectiveProfile.characterName}
        profileAvatarId={effectiveProfile.avatarId}
        profileFrameId={effectiveProfile.frameId}
        profileNameStyleId={effectiveProfile.nameStyleId}
        profileBannerId={effectiveProfile.bannerId}
        onOpenProfile={() => handleOpenProfile('identity')}
        onOpenMainMenu={() => setInMainMenu(true)}
        sandboxEnabled={sandboxEnabled}
        sandboxPolicy={mpRoom?.sandboxPolicy ?? 'open'}
        isOnline={isOnline}
        roomCode={mpRoom?.code}
        onToggleSandbox={() => {
          const next = !localSandbox;
          if (next && !hasSandboxLabAccess(effectiveProfile.entitlements)) {
            handleOpenStore('vip');
            return;
          }
          setLocalSandbox(next);
          if (!next) setSandboxPanelOpen(false);
          else setSandboxEverUsed(true);
        }}
        onOpenSandbox={openSandboxPanel}
        onOpenMultiplayer={() => { if (ONLINE_MULTIPLAYER_ENABLED) setMpModalOpen(true); }}
        onChangeDifficulty={handleChangeDifficulty}
        onChangeGameMode={handleChangeGameMode}
        onOpenVictoryModal={() => setVictoryModalOpen(true)}
        uiTheme={uiTheme}
        onToggleTheme={handleToggleTheme}
        holdInspectEnabled={holdInspectEnabled}
        onToggleHoldInspect={handleToggleHoldInspect}
        onToggleLang={() =>
          setLang((l) => {
            const next: Lang = l === 'ar' ? 'en' : 'ar';
            try {
              if (typeof localStorage !== 'undefined') localStorage.setItem('disorder_lang_v1', next);
            } catch {
              // ignore storage restriction
            }
            return next;
          })
        }
        tutorialActive={tutorialChapterId !== null}
        tutorialCompletedCount={tutorialProgress.completedChapterIds.length}
        onOpenTutorial={() => setTutorialHubOpen(true)}
        onOpenCodex={() => setCodexOpen(true)}
        onOpenUpdates={() => setUpdatesModalOpen(true)}
        onOpenLegal={handleOpenLegal}
        onOpenStore={handleOpenStore}
        walletCoins={normalizeWalletState(effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet).coins}
        walletDiamonds={normalizeWalletState(effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet).diamonds}
        rewindTickets={normalizeWalletState(effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet).rewindTickets}
        hasSandboxAccess={hasSandboxLabAccess(effectiveProfile.entitlements)}
        onOpenReputation={() => setRepModalOpen(true)}
        onOpenSaves={() => setSavesModalOpen(true)}
        onOpenCargo={() => setCargoModalOpen(true)}
        onOpenLedger={() => setLedgerModalOpen(true)}
        onOpenHeat={openHeatModal}
        onOpenLaw={openLawTab}
        onOpenMafia={openMafiaTab}
        onNavigateAlert={handleNavigateAlert}
        alertsMuted={alertsMuted}
        onToggleAlertsMuted={toggleAlertsMuted}
        dismissedAlertIds={activeDismissedAlertIds}
        onDismissAlert={dismissAlert}
        onRestoreDismissedAlerts={restoreDismissedAlerts}
        rewindTargetDay={rewindTargetDay}
        rewindDepth={rewindHistory.length}
        onRewindDay={handleRewindDay}
        onNewGame={(mode) => handleNewGame(mode)}
        onPayDebt={handlePayDebt}
        onSurrender={handleSurrender}
      />

      {!isOnline && state.spectatorMode && (
        <SpectatorBanner
          state={state}
          lang={lang}
          autoPlaying={autoEndDay}
          speedMult={autoSpeedMult}
          onStepDay={onAdvanceDay}
          onStepWeek={onAdvanceWeek}
          onStepMonth={onAdvanceMonth}
          onToggleAutoPlay={handleToggleAutoEndDay}
          onChangeSpeed={setAutoSpeedMult}
          onStartNewRun={() => startFreshRun('90d', state.difficulty, state.gameMode || 'domination', 'open')}
          onContinueEndless={() =>
            setLocalState((s) => ({ ...s, durationMode: 'endless', maxDays: null }))
          }
        />
      )}

      {sandboxMismatchWarn && mpRoom && (
        <div className="max-w-7xl mx-auto px-3 lg:px-4 pt-3">
          <div className="flex items-center justify-between gap-2 bg-amber-950/60 border border-amber-500/50 text-amber-200 rounded-xl px-3.5 py-2.5 text-xs">
            <span>
              {isAr
                ? 'تنبيه: السيرفر المتصل به يعمل بنسخة قديمة لا تدعم Online Sandbox بعد. تأكد من رفع الكود وإعادة نشر Render (أو إعادة تشغيل السيرفر المحلي).'
                : 'Warning: Connected backend server is running an older build without Online Sandbox support. Push & redeploy Render (or restart your local server).'}
            </span>
            <button
              type="button"
              aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss warning'}
              onClick={() => setSandboxMismatchWarn(false)}
              className="text-amber-300 hover:text-white font-bold px-2 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <main className="relative max-w-7xl mx-auto px-2.5 sm:px-4 pt-3 lg:pt-4 pb-mobile-dock lg:pb-20 grid grid-cols-1 lg:grid-cols-4 gap-4 items-start">
        <section className="lg:col-span-3 space-y-3 lg:space-y-3.5 min-w-0">
          {!state.gameOver && (
            <SyndicateWire
              alerts={visibleWireAlerts}
              cityId={state.cityId}
              day={state.day}
              lang={lang}
              onNavigate={handleNavigateAlert}
            />
          )}

          {/* Independent Global World News Card (Separate Entity Across All Tabs) */}
          {!state.gameOver && (
            <GlobalNewsCard
              mapEvents={state.mapEvents}
              day={state.day}
              currentCityId={state.cityId}
              lang={lang}
            />
          )}

          {/* Desktop Top Tab Bar */}
          <div
            ref={desktopTabsRef}
            className="hidden lg:flex flex-wrap items-center justify-between gap-2 bl-card-elev border border-white/[0.08] p-1.5 rounded-2xl"
          >
            <div className="flex flex-wrap gap-1.5">
              {visibleNavTabs.map((t, idx) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-tour={`nav-${t.id}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleSelectTab(t.id, false)}
                    title={`${isAr ? t.ar : t.en} (${idx + 1})`}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition active:scale-[0.98] border ${
                      active
                        ? 'bg-gradient-to-b from-amber-500/20 to-amber-500/10 text-amber-200 border-amber-400/45 shadow-[0_0_20px_rgba(245,158,11,0.12)]'
                        : 'border-transparent text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-amber-300' : ''}`} />
                    <span>
                      {isSpectator && t.id === 'council'
                        ? isAr
                          ? 'غرفة المشاهد'
                          : 'Observer'
                        : isAr
                        ? t.ar
                        : t.en}
                    </span>
                    <kbd
                      className={`text-[9px] font-mono px-1.5 py-0.5 rounded leading-none ${
                        active
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                          : 'bg-black/40 text-zinc-500 border border-white/[0.07]'
                      }`}
                    >
                      {idx + 1}
                    </kbd>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {!mpRoom && (
                <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  <select
                    aria-label={isAr ? 'مستوى الصعوبة' : 'Difficulty'}
                    value={state.difficulty || 'medium'}
                    onChange={(e) =>
                      handleChangeDifficulty(e.target.value as DifficultyLevel)
                    }
                    className="bg-transparent text-xs font-bold text-zinc-200 rounded cursor-pointer"
                  >
                    {(Object.keys(DIFFICULTY_CONFIGS) as DifficultyLevel[]).map((d) => (
                      <option key={d} value={d} className="bg-zinc-900 text-zinc-100">
                        {isAr ? DIFFICULTY_CONFIGS[d].nameAr : DIFFICULTY_CONFIGS[d].nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!mpRoom && (
                <button
                  type="button"
                  disabled={!ONLINE_MULTIPLAYER_ENABLED}
                  aria-disabled={!ONLINE_MULTIPLAYER_ENABLED}
                  data-campaign-online={ONLINE_MULTIPLAYER_ENABLED ? 'enabled' : 'disabled'}
                  title={isAr ? 'طور الأونلاين قادم قريبًا' : 'Online Multiplayer — Coming Soon'}
                  onClick={() => {
                    if (ONLINE_MULTIPLAYER_ENABLED) setMpModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-zinc-900/80 text-zinc-400 border border-zinc-800 opacity-60 cursor-not-allowed"
                >
                  <Wifi className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span>{isAr ? 'أونلاين' : 'Online'}</span>
                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-400/35 text-purple-300">
                    {isAr ? 'قريبًا' : 'Soon'}
                  </span>
                  <Lock className="w-3 h-3 text-zinc-500 shrink-0" />
                </button>
              )}
            </div>
          </div>

          {tab === 'market' && (
            <MarketTab
              state={state}
              lang={lang}
              myActorId={myActorId}
              onBuy={marketActions.onBuy}
              onSell={marketActions.onSell}
              onCutProduct={!mpRoom ? marketActions.onCutProduct : undefined}
              onOpenOrUpgradeStash={marketActions.onOpenOrUpgradeStash}
              onDowngradeOrCloseStash={marketActions.onDowngradeOrCloseStash}
              onHoardStash={marketActions.onHoardStash}
              onDepositStash={marketActions.onDepositStash}
              onWithdrawStash={marketActions.onWithdrawStash}
              onToggleDrip={marketActions.onToggleDrip}
              onSetStashItemRules={marketActions.onSetStashItemRules}
              onSetStashHeatBreaker={marketActions.onSetStashHeatBreaker}
              onPeakDump={marketActions.onPeakDump}
              onSetCartelPolicy={marketActions.onSetCartelPolicy}
              onSetCityCartelPolicy={marketActions.onSetCityCartelPolicy}
              onBuyPrecursors={marketActions.onBuyPrecursors}
              onSellPrecursors={marketActions.onSellPrecursors}
              onExecuteBulkTender={marketActions.onExecuteBulkTender}
              onRefreshBulkTenders={marketActions.onRefreshBulkTenders}
              onPostGlobalBulk={marketActions.onPostGlobalBulk}
              onCancelGlobalBulk={marketActions.onCancelGlobalBulk}
              onBuyGlobalBulk={isOnline ? marketActions.onBuyGlobalBulk : undefined}
              onFillGlobalBulkBuy={isOnline ? marketActions.onFillGlobalBulkBuy : undefined}
              navIntent={navIntent?.tab === 'market' ? navIntent : undefined}
              onOpenHeat={openHeatModal}
            />
          )}

          <Suspense
            fallback={
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-8 text-center text-xs font-mono text-zinc-400">
                {isAr ? 'جاري التحميل...' : 'Loading view...'}
              </div>
            }
          >
            {tab === 'travel' && (
              <TravelTab
                state={state}
                lang={lang}
                myActorId={myActorId}
                onTravel={handleTravel}
                onOpenHeat={openHeatModal}
              />
            )}

            {!isSpectator && tab === 'assets' && (
              <AssetsTab
                state={state}
                lang={lang}
                myActorId={myActorId}
                hasPremiumAutomation={hasPremiumAutomation(effectiveProfile.entitlements) || hasActiveRunAutoLogistics(effectiveProfile.entitlements, effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet, state.seed, state.day)}
                {...assetActions}
                onOpenHeat={openHeatModal}
              />
            )}

            {!isSpectator && tab === 'bank' && (
              <BankFrontTab
                state={state}
                lang={lang}
                myActorId={myActorId}
                navIntent={navIntent?.tab === 'bank' ? navIntent : undefined}
                {...bankActions}
              />
            )}

            {!isSpectator && tab === 'gang' && (
              <GangTab
                state={state}
                lang={lang}
                myActorId={myActorId}
                navIntent={navIntent?.tab === 'gang' ? navIntent : undefined}
                onAction={onGangAction}
                onBulkAction={onGangBulkAction}
                onUpgradeCargo={bankActions.onUpgradeCargo}
                onDowngradeCargo={bankActions.onDowngradeCargo}
                onOpenBank={() => handleSelectTab('bank', true)}
              />
            )}

            {(tab === 'council' || (isSpectator && tab !== 'market' && tab !== 'travel')) &&
              (isSpectator ? (
                <SpectatorDashboard
                  state={state}
                  lang={lang}
                  onInspectCity={(cid) => handleTravel(cid, false)}
                  onContinueEndless={() =>
                    setLocalState((s) => ({ ...s, durationMode: 'endless', maxDays: null }))
                  }
                />
              ) : (
                <CouncilTab
                  state={state}
                  lang={lang}
                  myActorId={myActorId}
                  isOnline={isOnline}
                  navIntent={navIntent?.tab === 'council' ? navIntent : undefined}
                  {...councilActions}
                />
              ))}

            {!isSpectator && tab === 'law' && (
              <LawEnforcementTab
                state={state}
                lang={lang}
                myActorId={myActorId}
                navIntent={navIntent?.tab === 'law' ? navIntent : undefined}
                onOpenHeat={openHeatModal}
                {...lawActions}
              />
            )}
          </Suspense>
        </section>

        {/* Desktop Sidebar PagerPanel */}
        <PagerPanel
          mode="sidebar"
          state={state}
          lang={lang}
          autoEndDay={autoEndDay}
          autoEndDaysTarget={autoEndDaysTarget}
          autoDaysRemaining={autoDaysRemaining}
          onToggleAutoEndDay={handleToggleAutoEndDay}
          onChangeAutoEndDaysTarget={handleChangeAutoEndDaysTarget}
          onAdvanceDay={onAdvanceDay}
          onAdvanceWeek={onAdvanceWeek}
          mp={pagerMpProps}
        />
      </main>

      {/* ================= DESKTOP FLOATING SMART DOCK (>= 1024px) ================= */}
      <div
        aria-hidden={!showFloatingDock}
        className={`hidden lg:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-30 items-center gap-1 bg-zinc-950/92 backdrop-blur-xl border border-zinc-700/80 rounded-2xl p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.75)] transition-all duration-200 ${
          showFloatingDock && !isTurnBlocked
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        {visibleNavTabs.map((t, idx) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              tabIndex={showFloatingDock && !isTurnBlocked ? 0 : -1}
              onClick={() => handleSelectTab(t.id, true)}
              title={`${isAr ? t.ar : t.en} [${idx + 1}]`}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                active
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-zinc-300 hover:bg-zinc-800/90 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{isAr ? t.shortAr : t.shortEn}</span>
              <kbd
                className={`text-[9px] font-mono px-1 py-0.5 rounded leading-none ${
                  active
                    ? 'bg-black/25 text-emerald-100'
                    : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
                }`}
              >
                {idx + 1}
              </kbd>
            </button>
          );
        })}

        <span className="h-5 w-px bg-zinc-800 mx-0.5" />

        <button
          type="button"
          tabIndex={showFloatingDock && !isTurnBlocked ? 0 : -1}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title={isAr ? 'العودة لأعلى الصفحة' : 'Back to Top'}
          aria-label={isAr ? 'العودة لأعلى الصفحة' : 'Back to Top'}
          className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-emerald-400 border border-zinc-800 cursor-pointer transition"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
      </div>

      <MobileBottomNav
        state={state}
        lang={lang}
        tab={tab}
        mpRoom={mpRoom}
        pagerMpProps={pagerMpProps}
        sandboxEnabled={sandboxEnabled}
        isTurnBlocked={isTurnBlocked}
        autoEndDay={autoEndDay}
        autoEndDaysTarget={autoEndDaysTarget}
        autoDaysRemaining={autoDaysRemaining}
        readyCount={readyCount}
        activeCount={activeCount}
        unreadPagerDot={unreadPagerDot}
        mobilePagerOpen={mobilePagerOpen}
        onSelectTab={handleSelectTab}
        onOpenSandbox={openSandboxPanel}
        onOpenMobilePager={openMobilePager}
        onCloseMobilePager={closeMobilePager}
        onAdvanceDay={onAdvanceDay}
        onAdvanceWeek={onAdvanceWeek}
        onToggleReady={onToggleReady}
        onToggleAutoEndDay={handleToggleAutoEndDay}
        onChangeAutoEndDaysTarget={handleChangeAutoEndDaysTarget}
      />

      <Suspense
        fallback={
          sandboxPanelOpen ? (
            <div className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center text-xs font-mono text-fuchsia-300">
              {isAr ? 'جاري تحميل المختبر...' : 'Loading Sandbox Lab...'}
            </div>
          ) : null
        }
      >
        {sandboxEnabled && (
          <SandboxPanel
            state={state}
            lang={lang}
            enabled={sandboxEnabled}
            canControl={canControlSandbox}
            isOnline={isOnline}
            isHost={isRoomManager}
            sandboxPolicy={mpRoom?.sandboxPolicy ?? 'open'}
            myActorId={myActorId}
            myActorName={mpRoom ? mpRoom.myName : isAr ? 'أنت (الزعيم)' : 'You (Boss)'}
            open={sandboxPanelOpen}
            onOpenChange={setSandboxPanelOpen}
            onAction={handleSandboxAction}
            onForceNextTurn={onSandboxForceTurn}
          />
        )}
      </Suspense>

      {Boolean(state.activeRaid) && (
        <Suspense fallback={null}>
          <RaidModal state={state} lang={lang} myActorId={myActorId} onChoice={handleRaidChoice} />
        </Suspense>
      )}
      {Boolean(state.activeTrial) && (
        <Suspense fallback={null}>
          <TrialModal
            state={state}
            lang={lang}
            isOnline={Boolean(mpRoom)}
            onChoice={handleTrialChoice}
            onUseKompromat={handleUseKompromatInTrial}
            onIntimidateWitness={!mpRoom ? handleIntimidateWitness : undefined}
            onCourtFallGuy={!mpRoom ? handleCourtFallGuy : undefined}
          />
        </Suspense>
      )}
      {(Boolean(state.activeMafiaAmbush) || Boolean(state.warfare?.pendingUltimatum)) && (
        <Suspense fallback={null}>
          <MafiaAmbushModal
            state={state}
            lang={lang}
            myActorId={myActorId}
            onChoice={handleMafiaAmbushChoice}
            onRespondUltimatum={councilActions.onRespondUltimatum}
          />
        </Suspense>
      )}
      {Boolean(state.council?.electionPending) && (
        <Suspense fallback={null}>
          <ElectionModal
            state={state}
            lang={lang}
            myActorId={myActorId}
            myVoteSubmitted={mpRoom?.myVoteSubmitted ?? false}
            electionStatus={mpRoom?.electionStatus ?? null}
            onVote={onCastElectionVote}
            onSetAutoVoteMode={handleSetAutoVoteMode}
            onForceTally={onForceTallyElection}
          />
        </Suspense>
      )}

      {showRepModal && (
        <Suspense fallback={null}>
          <ReputationModal
            open={showRepModal}
            state={state}
            lang={lang}
            myActorId={myActorId}
            onClose={closeRepModal}
          />
        </Suspense>
      )}

      {showCargoModal && (
        <Suspense fallback={null}>
          <CargoModal
            open={showCargoModal}
            state={state}
            lang={lang}
            myActorId={myActorId}
            onClose={closeCargoModal}
            onSell={marketActions.onSell}
            onDepositStash={marketActions.onDepositStash}
            onWithdrawStash={marketActions.onWithdrawStash}
            onDumpCargo={marketActions.onDumpCargo}
          />
        </Suspense>
      )}

      {ledgerModalOpen && (
        <Suspense fallback={null}>
          <LedgerModal
            open={ledgerModalOpen}
            state={state}
            lang={lang}
            myActorId={myActorId}
            onClose={closeLedgerModal}
          />
        </Suspense>
      )}

      {victoryModalOpen && !mpRoom && (
        <Suspense fallback={null}>
          <VictoryGoalModal
            open={victoryModalOpen}
            state={state}
            lang={lang}
            myActorId={myActorId}
            onClose={() => setVictoryModalOpen(false)}
            onApply={handleApplyVictoryGoal}
          />
        </Suspense>
      )}

      {showHeatModal && (
        <Suspense fallback={null}>
          <HeatModal
            open={showHeatModal}
            state={state}
            lang={lang}
            myActorId={myActorId}
            onClose={closeHeatModal}
            {...heatActions}
            onOpenLawSection={openLawTab}
          />
        </Suspense>
      )}

        </>
      )}

      <Suspense
        fallback={
          codexOpen ? (
            <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center text-xs font-mono text-emerald-300">
              {isAr ? 'جاري تحميل الموسوعة...' : 'Loading Codex...'}
            </div>
          ) : null
        }
      >
        {codexOpen && <CodexModal open={codexOpen} lang={lang} onClose={closeCodexModal} />}
      </Suspense>

      {updatesModalOpen && (
        <Suspense fallback={null}>
          <UpdatesModal open={updatesModalOpen} lang={lang} onClose={closeUpdatesModal} />
        </Suspense>
      )}

      {legalModalOpen && (
        <Suspense fallback={null}>
          <LegalModal
            key={`${legalModalTab}-${legalModalOpen}`}
            open={legalModalOpen}
            lang={lang}
            initialTab={legalModalTab}
            onClose={closeLegalModal}
          />
        </Suspense>
      )}

      {storeModalOpen && (
        <Suspense fallback={null}>
          <StoreModal
            key={`${storeModalTab}-${storeModalOpen}`}
            open={storeModalOpen}
            lang={lang}
            profile={effectiveProfile}
            cloudAuth={cloudAuth}
            initialTab={storeModalTab}
            activeRunSeed={localState.seed}
            activeRunDay={localState.day}
            isRealCampaign={!sandboxEverUsed && !localState.spectatorMode && tutorialChapterId === null}
            onClose={closeStoreModal}
            onUpdateProfile={handleUpdateProfile}
          />
        </Suspense>
      )}

      {showSavesModal && (
        <Suspense fallback={null}>
          <SaveLoadModal
            open={showSavesModal}
            state={state}
            lang={lang}
            isOnline={isOnline}
            sandboxUsed={sandboxEverUsed}
            extraSaveSlots={normalizeWalletState(effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet).extraSaveSlots}
            onClose={closeSavesModal}
            onLoadSave={handleLoadSave}
          />
        </Suspense>
      )}

      {profileModalOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            key={`${profileModalTab}-${profileModalOpen}`}
            open={profileModalOpen}
            lang={lang}
            profile={effectiveProfile}
            initialTab={profileModalTab}
            cloudAuth={cloudAuth}
            liveState={tutorialChapterId !== null ? undefined : localState}
            academyCompletedCount={tutorialProgress.completedChapterIds.length}
            onClose={() => setProfileModalOpen(false)}
            onUpdateProfile={handleUpdateProfile}
            onDeleteLocalProfile={handleDeleteLocalProfile}
          />
        </Suspense>
      )}

      <NewGameConfirmModal
        open={Boolean(pendingNewGame)}
        localState={localState}
        lang={lang}
        onOpenSaveManager={() => {
          setPendingNewGame(null);
          setSavesModalOpen(true);
        }}
        onCancel={() => setPendingNewGame(null)}
        onConfirmDiscard={() => {
          if (!pendingNewGame) return;
          startFreshRun(
            pendingNewGame.mode,
            pendingNewGame.diff,
            pendingNewGame.gameMode,
            pendingNewGame.victoryGoal
          );
        }}
      />

      {tutorialHubOpen && (
        <Suspense fallback={null}>
          <TutorialHubModal
            open={tutorialHubOpen}
            lang={lang}
            isOnline={isOnline}
            activeChapterId={tutorialChapterId}
            progress={tutorialProgress}
            onClose={closeTutorialHub}
            onStartChapter={handleStartTutorialChapter}
            onExitTutorial={exitTutorialMode}
            onResetProgress={handleResetTutorialProgress}
          />
        </Suspense>
      )}

      {activeTutorialChapter && !mpRoom && (
        <Suspense fallback={null}>
          <TutorialOverlay
            chapter={activeTutorialChapter}
            stepIndex={tutorialStepIdx}
            phase={tutorialPhase}
            lang={lang}
            ui={tutorialUiSnapshot}
            nextChapterId={nextTutorialChapterId}
            onStartSteps={() => setTutorialPhase('active')}
            onNextStep={handleTutorialNextStep}
            onPrevStep={handleTutorialPrevStep}
            onSkipStep={handleTutorialSkipStep}
            onResetChapter={() => handleStartTutorialChapter(activeTutorialChapter.id)}
            onStartNextChapter={handleStartTutorialChapter}
            onOpenHub={() => setTutorialHubOpen(true)}
            onExitTutorial={exitTutorialMode}
          />
        </Suspense>
      )}

      {ONLINE_MULTIPLAYER_ENABLED && mpModalOpen && (
        <Suspense fallback={null}>
          <MultiplayerModal
            open={mpModalOpen}
            lang={lang}
            error={mpError}
            defaultPlayerName={getMultiplayerDefaultName(effectiveProfile)}
            onClose={closeMpModal}
            onCreateRoom={(...args) => {
              setInMainMenu(false);
              handleCreateRoom(...args);
            }}
            onJoinRoom={(...args) => {
              setInMainMenu(false);
              handleJoinRoom(...args);
            }}
          />
        </Suspense>
      )}

      {!showMainMenu && !state.gameOver && (
        <AlertToastStack
          toasts={alertToasts}
          lang={lang}
          offsetForMilestone={Boolean(tacticalToast)}
          onNavigate={handleNavigateAlert}
          onDismiss={dismissAlertToast}
          onMuteAll={toggleAlertsMuted}
        />
      )}

      <AchievementToast
        achievement={activeAchievementToast}
        queueRemaining={Math.max(0, achievementQueue.length - 1)}
        lang={lang}
        onOpenAchievements={() => handleOpenProfile('achievements')}
        onDismiss={() => setAchievementQueue((prev) => prev.slice(1))}
      />

      {!showMainMenu && !state.gameOver && (
        <TacticalMilestoneBanner
          toast={tacticalToast}
          lang={lang}
          onNavigateTab={(targetTab) => handleSelectTab(targetTab, true)}
          onDismiss={dismissTacticalToast}
        />
      )}

      {/* Solo Crisis / Game-Over Time Rewind Rescue Pill (stays accessible above Raid/Trial/GameOver modals, hidden on Main Menu!) */}
      {!showMainMenu &&
        !isOnline &&
        tutorialChapterId === null &&
        rewindTargetDay !== null &&
        (state.gameOver ||
          Boolean(state.activeRaid) ||
          Boolean(state.activeTrial) ||
          Boolean(state.activeMafiaAmbush)) && (
          <div className="fixed top-3 inset-x-0 z-[75] flex justify-center px-4 pointer-events-none">
            <button
              type="button"
              data-crisis-rewind="true"
              onClick={handleRewindDay}
              className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-zinc-950 font-black text-xs shadow-[0_8px_28px_rgba(245,158,11,0.45)] border border-amber-200/80 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isAr
                  ? `العودة بالزمن ليوم ${rewindTargetDay} (إلغاء يوم ${state.day})`
                  : `Rewind Time to Day ${rewindTargetDay} (Undo Day ${state.day})`}
              </span>
            </button>
          </div>
        )}

      {rewindToastDay !== null && (
        <div
          role="status"
          aria-live="polite"
          data-rewind-toast="true"
          className="fixed bottom-28 lg:bottom-8 inset-x-0 z-[80] flex justify-center px-4 pointer-events-none"
        >
          <div className="inline-flex items-center gap-2 bg-amber-950/95 border border-amber-400/70 text-amber-100 text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl backdrop-blur-md">
            <RotateCcw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>
              {isAr
                ? `عُدت بالزمن إلى اليوم ${rewindToastDay} بكامل حالته السابقة`
                : `Rewound time to Day ${rewindToastDay} — exact prior state restored`}
            </span>
          </div>
        </div>
      )}

      {exitPromptVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-28 lg:bottom-8 inset-x-0 z-[80] flex justify-center px-4 pointer-events-none"
        >
          <div className="bg-zinc-900/95 border border-zinc-700 text-zinc-100 text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl backdrop-blur-md">
            {isAr
              ? 'اضغط رجوع مرة أخرى للخروج من DISORDER'
              : 'Press Back again to exit DISORDER'}
          </div>
        </div>
      )}

      <HoldInspectOverlay enabled={holdInspectEnabled} lang={lang} />

      {!showMainMenu && (
        <GameOverModal
          state={state}
          lang={lang}
          myActorId={myActorId}
          isOnline={isOnline}
          profile={effectiveProfile}
          pureIronman={!sandboxEverUsed && !rewindUsedInRun && !localState.rewindEverUsed}
          secondChanceTokens={normalizeWalletState(effectiveProfile.wallet ?? effectiveProfile.preferences?.wallet).secondChanceTokens}
          secondChanceAvailable={!secondChanceUsedInRun && tutorialChapterId === null}
          onUseSecondChance={handleUseSecondChance}
          onContinueEndless={() => {
            commitEffectiveProfile();
            onContinueEndless();
          }}
          onEnterSpectatorMode={() => {
            commitEffectiveProfile();
            onEnterSpectatorMode();
          }}
          onRestartOrLeave={() => {
            const shouldOfferInterstitial = tutorialChapterId === null && state.day >= 3;
            commitEffectiveProfile();
            if (mpRoom) handleLeaveRoom();
            else handleNewGame(state.durationMode);
            if (shouldOfferInterstitial) {
              void showInterstitialAdPlacement('game_over_restart', effectiveProfile.entitlements);
            }
          }}
          onReturnToMainMenu={() => {
            const shouldOfferInterstitial = tutorialChapterId === null && state.day >= 3;
            commitEffectiveProfile();
            setInMainMenu(true);
            if (shouldOfferInterstitial) {
              void showInterstitialAdPlacement('game_over_menu', effectiveProfile.entitlements);
            }
          }}
        />
      )}
    </div>
  );
}
