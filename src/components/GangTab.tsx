import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  Crosshair,
  EyeOff,
  HeartHandshake,
  Lock,
  Package,
  Shield,
  ShieldAlert,
  Swords,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  AMMO_DEPOT_UPGRADES,
  ARMORY_UPGRADES,
  CARGO_UPGRADES,
  COMBAT_RANKS,
  COMBAT_RANK_MAP,
  ENFORCER_TIERS,
  FLEET_MODE_SPECS,
  GANG_PRICES,
  LIQUIDATION_REFUND_RATE,
  RUNNER_RANKS,
  RUNNER_TIERS,
  WEAPON_CATALOG,
  WEAPON_MAP,
  getAmmoSellValue,
  getGangDailyWages,
  getMaxEnforcers,
  getMaxRunners,
  getTotalArsenalAmmo,
  getTotalArsenalWeapons,
  normalizeGangState,
} from '../data/upgrades';
import { DIFFICULTY_CONFIGS } from '../data/difficulty';
import { GameState, Lang } from '../engine/types';
import { GangActionType, getAmmoDepotDowngradeStatus, getArmoryDowngradeStatus, getCargoDowngradeStatus } from '../engine/turnProcessor';
import { computeCombatDeployment, getEscapeChance } from '../engine/combat';
import { getCargoCapacity, getCargoUsed, getNetWorth } from '../engine/market';
import { getAvailableCombatUnitsByRank } from '../engine/assets';
import { isLayingLow } from '../engine/heatOps';
import {
  getEffectiveAmmoRestockCost,
  getEffectiveWeaponBuyCost,
  getEffectiveWeaponMaintainCost,
  getEffectiveWeaponSellValue,
} from '../engine/worldEvents';
import { CITY_MAP } from '../data/cities';
import { getEffectiveGangBonusCost } from '../engine/reputation';
import { getPlayerUnderworldAlignment } from '../engine/underworld';
import { estimateConvoyEscortFp } from '../engine/bulkMarket';

interface Props {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  onAction: (action: GangActionType) => void;
  onBulkAction?: (action: GangActionType, count: number) => void;
  onUpgradeCargo?: () => void;
  onDowngradeCargo?: () => void;
  onOpenBank?: () => void;
  navIntent?: { seq: number; subView?: string; focusEntityId?: string };
}

type GangSubTab = 'crew' | 'arsenal' | 'fleet' | 'specialists';

export const GangTab: React.FC<Props> = React.memo(({
  state,
  lang,
  myActorId = 'player',
  onAction,
  onBulkAction,
  onUpgradeCargo,
  onDowngradeCargo,
  onOpenBank,
  navIntent,
}) => {
  const isAr = lang === 'ar';
  const initialSubTab: GangSubTab =
    navIntent?.subView === 'arsenal' ||
    navIntent?.subView === 'fleet' ||
    navIntent?.subView === 'specialists'
      ? navIntent.subView
      : 'crew';
  const [subTab, setSubTab] = useState<GangSubTab>(initialSubTab);
  const [bulkQty, setBulkQty] = useState<1 | 5 | 'max'>(1);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  const runRepeatable = (act: GangActionType, times: number) => {
    const safeN = Math.max(1, Math.min(50, Math.floor(times)));
    if (safeN === 1) {
      onAction(act);
      return;
    }
    if (onBulkAction) {
      onBulkAction(act, safeN);
      return;
    }
    for (let i = 0; i < safeN; i++) onAction(act);
  };

  useEffect(() => {
    if (!navIntent?.subView) return;
    const valid: GangSubTab[] = ['crew', 'arsenal', 'fleet', 'specialists'];
    if (valid.includes(navIntent.subView as GangSubTab)) {
      const target = navIntent.subView as GangSubTab;
      const t = window.setTimeout(() => setSubTab(target), 0);
      return () => window.clearTimeout(t);
    }
  }, [navIntent]);

  useEffect(() => {
    if (!confirmKey) return;
    const t = setTimeout(() => setConfirmKey(null), 4000);
    return () => clearTimeout(t);
  }, [confirmKey]);

  const triggerConfirm = (key: string, action: GangActionType) => {
    if (confirmKey === key) {
      setConfirmKey(null);
      onAction(action);
    } else {
      setConfirmKey(key);
    }
  };

  const norm = normalizeGangState(state.gang);
  const netWorth = getNetWorth(state, myActorId);
  const totalFunds = state.dirtyCash + state.cleanCash + state.bank.checking;
  const deployment = computeCombatDeployment(state);
  const escapeOdds = getEscapeChance(state, true);
  const cargo = CARGO_UPGRADES[state.cargoLevel] || CARGO_UPGRADES[0];
  const nextCargo = CARGO_UPGRADES[state.cargoLevel + 1];
  const cargoDown = getCargoDowngradeStatus(state);
  const nextCargoRunnersCap = nextCargo ? getMaxRunners(nextCargo.level) : getMaxRunners(cargo.level);
  const unlockedRunnerRanksNext = nextCargo
    ? RUNNER_RANKS.filter((r) => r.minCargoLevel === nextCargo.level)
    : [];
  const heavyTransit = cargo.allowsHeavyWeaponTransit;

  const maxRunners = getMaxRunners(state.cargoLevel);
  const maxEnforcers = getMaxEnforcers(state.frontLevel);

  const currentRunnerTier = RUNNER_TIERS[norm.runnerTier - 1];
  const nextRunnerTier = RUNNER_TIERS[norm.runnerTier];
  const currentEnforcerTier = ENFORCER_TIERS[norm.enforcerTier - 1];
  const nextEnforcerTier = ENFORCER_TIERS[norm.enforcerTier];

  const armory = ARMORY_UPGRADES[norm.armoryLevel];
  const nextArmory = ARMORY_UPGRADES[norm.armoryLevel + 1];
  const ammoDepot = AMMO_DEPOT_UPGRADES[norm.ammoDepotLevel];
  const nextAmmoDepot = AMMO_DEPOT_UPGRADES[norm.ammoDepotLevel + 1];

  const usedWeapons = getTotalArsenalWeapons(norm.arsenal);
  const usedAmmo = getTotalArsenalAmmo(norm.arsenal);
  const freeAmmoSpace = Math.max(0, ammoDepot.ammoCapacity - usedAmmo);

  const diffUpkeepMult = DIFFICULTY_CONFIGS[state.difficulty || 'medium'].upkeepMult;
  const dailyPayroll = Math.round(getGangDailyWages(norm) * diffUpkeepMult);
  const combatWages = Math.round(
    COMBAT_RANKS.reduce(
      (s, r) => s + norm.combatUnits[r.id] * (r.dailyWage + (currentEnforcerTier?.extraWagePerMember ?? 0)),
      0
    ) * diffUpkeepMult
  );
  const runnerWages = Math.round(
    RUNNER_RANKS.reduce(
      (s, r) => s + norm.runnerUnits[r.id] * (r.dailyWage + (currentRunnerTier?.extraWagePerMember ?? 0)),
      0
    ) * diffUpkeepMult
  );
  const infraWages = Math.round((armory.dailyUpkeep + ammoDepot.dailyUpkeep) * diffUpkeepMult);
  const specialistWages = Math.round(
    ((norm.hasDriver ? GANG_PRICES.driverDailyWage : 0) +
      (norm.hasLawyer ? GANG_PRICES.lawyerDailyWage : 0) +
      (norm.hasArmorer ? GANG_PRICES.armorerDailyWage : 0) +
      (norm.hasMedic ? GANG_PRICES.medicDailyWage : 0)) *
      diffUpkeepMult
  );
  const unarmedFighters = Math.max(0, deployment.totalFighters - deployment.armedFighters);
  const bonusCost = getEffectiveGangBonusCost(norm, netWorth, state, myActorId);
  const freeCombatByRank = getAvailableCombatUnitsByRank(state);
  const uwAlign = getPlayerUnderworldAlignment(state);
  const convoyEscortFp = estimateConvoyEscortFp(state);
  const usedCargo = getCargoUsed(state.inventory);
  const armoryDown = getArmoryDowngradeStatus(state);
  const depotDown = getAmmoDepotDowngradeStatus(state);
  const layingLow = isLayingLow(state);
  const isCrisis =
    state.gameOver ||
    Boolean(state.activeRaid) ||
    Boolean(state.activeTrial) ||
    Boolean(state.activeMafiaAmbush) ||
    Boolean(state.spectatorMode) ||
    Boolean(state.council?.electionPending);
  const isMaxLoyalty = norm.loyalty >= 100;

  // Bulk repair & restock cost previews
  const totalMaintainAllCost = WEAPON_CATALOG.reduce((sum, w) => {
    const st = norm.arsenal[w.id];
    return sum + getEffectiveWeaponMaintainCost(w.id, st, norm.armoryLevel, state.cityId, norm.hasArmorer);
  }, 0);

  let estRestockAllCost = 0;
  let estRestockAllRounds = 0;
  {
    let remSpace = freeAmmoSpace;
    const desc = [...WEAPON_CATALOG].sort((a, b) => b.firepower - a.firepower);
    for (const w of desc) {
      const st = norm.arsenal[w.id];
      if (!st || st.qty <= 0 || remSpace <= 0) continue;
      const needed = Math.max(0, st.qty * w.ammoPerFight * 3 - st.ammo);
      const add = Math.min(needed, remSpace);
      if (add <= 0) continue;
      const unitPrice = getEffectiveAmmoRestockCost(w.id, norm.ammoDepotLevel, state.cityId, state.cargoLevel, norm.hasArmorer) / w.ammoPackSize;
      estRestockAllCost += Math.round(add * unitPrice);
      estRestockAllRounds += add;
      remSpace -= add;
    }
  }

  return (
    <div className="space-y-4 text-xs">
      {layingLow && (
        <div className="flex items-center gap-2 bg-sky-950/45 border border-sky-500/50 text-sky-200 px-3 py-2.5 rounded-xl text-xs">
          <EyeOff className="w-4 h-4 text-sky-300 shrink-0" />
          <span>
            {isAr
              ? `أنت مختبئ في المخبأ السري (متبقي ${state.heatOps?.layingLowDaysLeft} يوم): التجنيد وتجارة السلاح والذخيرة مغلقة مؤقتًا حتى تخرج من الاختفاء.`
              : `Laying Low in Safe House (${state.heatOps?.layingLowDaysLeft}d left): Recruiting and arms/ammo trading are paused until you break cover.`}
          </span>
        </div>
      )}

      {/* ================= LUXURY NOIR SYNDICATE WAR-ROOM HERO ================= */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950 shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        <div
          className={`pointer-events-none absolute inset-0 ${
            subTab === 'arsenal'
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(225,29,72,0.16),_transparent_58%)]'
              : subTab === 'specialists'
              ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(14,165,233,0.14),_transparent_58%)]'
              : 'bg-[radial-gradient(ellipse_at_top_right,_rgba(245,158,11,0.12),_transparent_58%)]'
          }`}
        />

        <div className="relative p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0">
                <Swords className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  {isAr ? 'غرفة عمليات العصابة والترسانة' : 'SYNDICATE // WAR-ROOM & ARSENAL'}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <h2 className="font-black text-base text-zinc-100">
                    {isAr
                      ? `القوات الميدانية (${norm.enforcers + norm.runners})`
                      : `Syndicate Forces (${norm.enforcers + norm.runners})`}
                  </h2>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/35 text-sky-300">
                    {isAr ? `قافلة الحاويات: ${convoyEscortFp} FP` : `Convoy Escort: ${convoyEscortFp} FP`}
                  </span>
                  {uwAlign.combatHireDiscount > 0 && (
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/35 text-rose-300">
                      {isAr
                        ? `خصم تجنيد -${Math.round(uwAlign.combatHireDiscount * 100)}%`
                        : `Hire -${Math.round(uwAlign.combatHireDiscount * 100)}%`}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Wealth-Scaled Loyalty Bonus — Disabled cleanly at 100% */}
            <button
              type="button"
              disabled={isCrisis || isMaxLoyalty || totalFunds < bonusCost}
              onClick={() => onAction('pay_bonus')}
              title={
                isMaxLoyalty
                  ? isAr
                    ? 'الولاء عند الحد الأقصى 100% بالفعل'
                    : 'Loyalty is already maxed at 100%'
                  : isAr
                  ? 'تكلفة المكافأة تتناسب مع رواتب العصابة وثروتك'
                  : 'Bonus scales with syndicate payroll and Net Worth'
              }
              className="w-full md:w-auto min-h-[38px] md:min-h-0 flex items-center justify-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-35 text-amber-200 border border-amber-500/40 px-3 py-1.5 rounded-xl font-bold cursor-pointer transition"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              {isMaxLoyalty
                ? isAr
                  ? 'الولاء مكتمل (100%)'
                  : 'Loyalty Maxed (100%)'
                : isAr
                ? `مكافأة ولاء +20% ($${bonusCost.toLocaleString('en-US')})`
                : `Loyalty Bonus +20% ($${bonusCost.toLocaleString('en-US')})`}
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'القوة النارية' : 'Active Firepower'}</div>
              <div className="text-base font-mono font-black text-rose-400 mt-0.5">
                {deployment.totalFirepower.toLocaleString('en-US')}{' '}
                <span className="text-[10px] text-zinc-400">
                  ({currentEnforcerTier.multiplier}x)
                </span>
              </div>
              <div className="text-[10px] text-zinc-500 font-mono">
                {isAr
                  ? `مسلّح: ${deployment.armedFighters}/${deployment.totalFighters}`
                  : `Armed: ${deployment.armedFighters}/${deployment.totalFighters}`}
              </div>
            </div>

            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'السلاح / الذخيرة' : 'Armory / Ammo'}</div>
              <div className="text-sm font-mono font-black text-sky-300 mt-0.5">
                {usedWeapons}/{armory.weaponCapacity}{' '}
                <span className="text-zinc-600">|</span>{' '}
                <span className="text-amber-300">
                  {usedAmmo}/{ammoDepot.ammoCapacity}
                </span>
              </div>
              <div className="text-[10px] text-zinc-500">
                {isAr
                  ? `مخزن L${armory.level + 1} • ذخيرة L${ammoDepot.level + 1}`
                  : `Armory L${armory.level + 1} • Depot L${ammoDepot.level + 1}`}
              </div>
            </div>

            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'ولاء العصابة' : 'Gang Loyalty'}</div>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className={`text-base font-mono font-black ${norm.loyalty < 25 ? 'text-rose-400' : norm.loyalty >= 85 ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {norm.loyalty}%
                </span>
                <span data-gang-morale-mult="true" className="text-[9.5px] font-mono text-zinc-400">
                  {deployment.moraleMult > 1
                    ? '+10% FP'
                    : deployment.moraleMult < 1
                    ? `-${Math.round((1 - deployment.moraleMult) * 100)}% FP`
                    : '1.0x'}
                </span>
              </div>
              <div className="text-[10px] text-zinc-500 font-mono">
                {norm.loyalty < 25
                  ? isAr ? 'خطر انشقاق!' : 'DESERTION RISK!'
                  : isAr ? `$${dailyPayroll.toLocaleString('en-US')}/ي` : `$${dailyPayroll.toLocaleString('en-US')}/d`}
              </div>
            </div>

            <div className="bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'هروب (FBI)' : 'FBI Escape'}</div>
              <div className="text-base font-mono font-black text-emerald-400 mt-0.5">{escapeOdds}%</div>
            </div>

            <div className="col-span-2 md:col-span-1 bg-zinc-900/75 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-400">{isAr ? 'نقل السلاح دوليًا' : 'Heavy Transit'}</div>
              <div
                className={`text-sm font-black mt-1 ${
                  heavyTransit ? 'text-emerald-400' : 'text-zinc-500'
                }`}
              >
                {heavyTransit ? (isAr ? 'مفعّل (دولي)' : 'UNLOCKED') : isAr ? 'محلي (HQ)' : 'HQ ONLY'}
              </div>
            </div>
          </div>

          {/* v4.4.0 Combat Readiness & Daily Payroll Breakdown Strip */}
          <div
            data-gang-readiness-strip="true"
            className="rounded-xl bg-zinc-950/85 border border-white/[0.07] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono"
          >
            <div className="flex flex-wrap items-center gap-2 text-zinc-300">
              <span className="text-zinc-400">{isAr ? 'تفصيل الرواتب:' : 'Payroll:'}</span>
              <span className="text-rose-300">
                {isAr ? `مقاتلون $${combatWages.toLocaleString('en-US')}` : `Combat $${combatWages.toLocaleString('en-US')}`}
              </span>
              <span className="text-sky-300">
                {isAr ? `ديلرز $${runnerWages.toLocaleString('en-US')}` : `Dealers $${runnerWages.toLocaleString('en-US')}`}
              </span>
              {infraWages > 0 && (
                <span className="text-amber-300">
                  {isAr ? `مخازن $${infraWages.toLocaleString('en-US')}` : `Armory $${infraWages.toLocaleString('en-US')}`}
                </span>
              )}
              {specialistWages > 0 && (
                <span className="text-emerald-300">
                  {isAr ? `مختصون $${specialistWages.toLocaleString('en-US')}` : `Staff $${specialistWages.toLocaleString('en-US')}`}
                </span>
              )}
            </div>
            {(unarmedFighters > 0 || deployment.hqLockedWeapons > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 text-amber-300 font-bold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {unarmedFighters > 0
                    ? isAr
                      ? `${unarmedFighters} مقاتل بلا سلاح جاهز`
                      : `${unarmedFighters} unarmed fighter(s)`
                    : ''}
                  {unarmedFighters > 0 && deployment.hqLockedWeapons > 0 ? ' • ' : ''}
                  {deployment.hqLockedWeapons > 0
                    ? isAr
                      ? `${deployment.hqLockedWeapons} سلاح ثقيل بالمقر (يتطلب Cargo Lv.4/6)`
                      : `${deployment.hqLockedWeapons} heavy gun(s) at HQ (Cargo Lv.4/6)`
                    : ''}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Segmented 4-Mode War-Room Switcher */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-white/[0.07] bg-zinc-900/60">
          <button
            type="button"
            onClick={() => setSubTab('crew')}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 px-2 py-2.5 font-bold cursor-pointer transition text-[11px] border-b-2 ${
              subTab === 'crew'
                ? 'bg-zinc-900 text-emerald-300 border-emerald-400'
                : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-900/40'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isAr
                ? `القوات (${norm.enforcers + norm.runners})`
                : `Crew (${norm.enforcers + norm.runners})`}
            </span>
          </button>

          <button
            type="button"
            data-tour="gang-subtab-arsenal"
            onClick={() => setSubTab('arsenal')}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 px-2 py-2.5 font-bold cursor-pointer transition text-[11px] border-b-2 ${
              subTab === 'arsenal'
                ? 'bg-zinc-900 text-rose-300 border-rose-400'
                : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-900/40'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isAr ? `الترسانة (${usedWeapons})` : `Arsenal (${usedWeapons})`}
            </span>
          </button>

          <button
            type="button"
            data-gang-subtab="fleet"
            onClick={() => setSubTab('fleet')}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 px-2 py-2.5 font-bold cursor-pointer transition text-[11px] border-b-2 ${
              subTab === 'fleet'
                ? 'bg-zinc-900 text-amber-300 border-amber-400'
                : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-900/40'
            }`}
          >
            <Truck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isAr ? `الأسطول (Lv.${state.cargoLevel + 1})` : `Fleet (Lv.${state.cargoLevel + 1})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('specialists')}
            className={`min-h-[42px] flex items-center justify-center gap-1.5 px-2 py-2.5 font-bold cursor-pointer transition text-[11px] border-b-2 ${
              subTab === 'specialists'
                ? 'bg-zinc-900 text-sky-300 border-sky-400'
                : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-900/40'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isAr ? 'المتخصصون والهروب' : 'Specialists'}
            </span>
          </button>
        </div>
      </div>

      {/* === SUB-TAB 1: HIERARCHICAL CREW & DIVISION DOCTRINES === */}
      {subTab === 'crew' && (
        <div className="space-y-4">
          {/* v4.4.0 Bulk Hire Qty Selector (x1 | x5 | Max) */}
          <div
            data-gang-bulk-qty="true"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-950/90 border border-white/[0.08] px-3 py-2 text-xs"
          >
            <span className="font-bold text-zinc-300">
              {isAr ? 'كمية التوظيف السريع (مقاتلون وديلرز):' : 'Quick Bulk Hire Qty (Fighters & Dealers):'}
            </span>
            <div className="inline-flex items-center gap-1 bg-zinc-900 border border-zinc-800 p-0.5 rounded-lg font-mono">
              {([1, 5, 'max'] as const).map((q) => (
                <button
                  key={String(q)}
                  type="button"
                  data-gang-qty-btn={String(q)}
                  onClick={() => setBulkQty(q)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-black cursor-pointer transition ${
                    bulkQty === q
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {q === 'max' ? (isAr ? 'الأقصى' : 'Max') : `×${q}`}
                </button>
              ))}
            </div>
          </div>

          {/* Division Doctrine Tiers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-3.5 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-rose-300 flex items-center gap-1">
                  <ArrowUpCircle className="w-4 h-4" />
                  {isAr
                    ? `عقيدة الجناح القتالي (Tier ${norm.enforcerTier}/4): ${currentEnforcerTier.nameAr}`
                    : `Paramilitary Doctrine (Tier ${norm.enforcerTier}/4): ${currentEnforcerTier.nameEn}`}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {nextEnforcerTier
                    ? isAr
                      ? `التالي: ${nextEnforcerTier.nameAr} — ${nextEnforcerTier.descAr}`
                      : `Next: ${nextEnforcerTier.nameEn} — ${nextEnforcerTier.descEn}`
                    : isAr
                    ? 'وصلت لأعلى عقيدة قتالية (2.1x قوة نارية و-45% خسائر)!'
                    : 'Max Paramilitary Doctrine reached (2.1x firepower & -45% losses)!'}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {nextEnforcerTier && (
                  <button
                    type="button"
                    disabled={isCrisis || totalFunds < nextEnforcerTier.cost}
                    onClick={() => onAction('upgrade_enforcer_tier')}
                    className="bg-rose-600 hover:bg-rose-500 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                  >
                    ${nextEnforcerTier.cost.toLocaleString('en-US')}
                  </button>
                )}
                {norm.enforcerTier > 1 && (
                  <button
                    type="button"
                    disabled={isCrisis}
                    onClick={() => triggerConfirm('down_enf_tier', 'downgrade_enforcer_tier')}
                    title={isAr ? 'خفض العقيدة يقلص الأجر الإضافي اليومي (-3 ولاء)' : 'Step down doctrine to cut extra daily wages (-3 Loyalty)'}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                      confirmKey === 'down_enf_tier'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-950 hover:bg-rose-950/50 text-zinc-300 border-zinc-700'
                    }`}
                  >
                    {confirmKey === 'down_enf_tier'
                      ? isAr ? 'تأكيد الخفض؟' : 'Confirm?'
                      : isAr ? `خفض لـ T${norm.enforcerTier - 1}` : `Step Down T${norm.enforcerTier - 1}`}
                  </button>
                )}
              </div>
            </div>

            <div className="bg-sky-950/20 border border-sky-500/30 rounded-xl p-3.5 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sky-300 flex items-center gap-1">
                  <ArrowUpCircle className="w-4 h-4" />
                  {isAr
                    ? `عقيدة شبكة التوزيع (Tier ${norm.runnerTier}/4): ${currentRunnerTier.nameAr}`
                    : `Distribution Doctrine (Tier ${norm.runnerTier}/4): ${currentRunnerTier.nameEn}`}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {nextRunnerTier
                    ? isAr
                      ? `التالي: ${nextRunnerTier.nameAr} — ${nextRunnerTier.descAr}`
                      : `Next: ${nextRunnerTier.nameEn} — ${nextRunnerTier.descEn}`
                    : isAr
                    ? 'وصلت لأعلى عقيدة توزيع (2.15x سعة و-22% حرارة)!'
                    : 'Max Distribution Doctrine reached (2.15x cargo & -22% Heat)!'}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {nextRunnerTier && (
                  <button
                    type="button"
                    disabled={isCrisis || totalFunds < nextRunnerTier.cost}
                    onClick={() => onAction('upgrade_runner_tier')}
                    className="bg-sky-600 hover:bg-sky-500 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                  >
                    ${nextRunnerTier.cost.toLocaleString('en-US')}
                  </button>
                )}
                {norm.runnerTier > 1 && (() => {
                  const candGang = normalizeGangState({ ...norm, runnerTier: norm.runnerTier - 1 });
                  const canStepDown = !isCrisis && usedCargo <= getCargoCapacity({ ...state, gang: candGang });
                  return (
                    <button
                      type="button"
                      disabled={!canStepDown}
                      title={
                        canStepDown
                          ? (isAr ? 'خفض العقيدة يقلص الأجر الإضافي اليومي (-3 ولاء)' : 'Step down doctrine to cut extra daily wages (-3 Loyalty)')
                          : (isAr ? 'خفّف حمولة الشنطة أولاً قبل خفض العقيدة.' : 'Unload pocket cargo before stepping down capacity.')
                      }
                      onClick={() => triggerConfirm('down_run_tier', 'downgrade_runner_tier')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                        confirmKey === 'down_run_tier'
                          ? 'bg-amber-500 text-zinc-950 border-amber-400'
                          : 'bg-zinc-950 hover:bg-rose-950/50 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      {confirmKey === 'down_run_tier'
                        ? isAr ? 'تأكيد الخفض؟' : 'Confirm?'
                        : isAr ? `خفض لـ T${norm.runnerTier - 1}` : `Step Down T${norm.runnerTier - 1}`}
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Two Wings Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Paramilitary Wing (4 Ranks) */}
            <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-rose-300 flex items-center gap-1.5">
                  <Swords className="w-4 h-4" />
                  {isAr ? 'الجناح القتالي الهرمي' : 'Paramilitary Wing (4 Ranks)'}
                </h3>
                <span className="font-mono text-[11px] text-zinc-400">
                  {norm.enforcers} / {maxEnforcers}{' '}
                  <span className="text-zinc-500">
                    ({isAr ? 'الحد مع الواجهة' : 'Front cap'})
                  </span>
                </span>
              </div>

              <div className="text-[11px] text-zinc-400 bg-zinc-950 border border-zinc-800/80 rounded-lg px-2.5 py-1.5">
                {isAr
                  ? 'كل عنصر = مقاتل واحد يحمل قطعة سلاح واحدة (1:1). الواجهة الشرعية توفر غطاء الرواتب الوهمية وتفتح الرتب العليا.'
                  : '1 unit = 1 individual fighter equipped with 1 weapon (1:1). Legal Front provides no-show payroll cover & unlocks elite ranks.'}
                {' • '}
                <strong className="text-sky-300 font-mono">
                  {isAr ? `قوة تأمين قوافل الحاويات: ${convoyEscortFp} FP` : `Bulk Convoy Escort Ready: ${convoyEscortFp} FP`}
                </strong>
                {uwAlign.combatHireDiscount > 0 && (
                  <span className="ms-1.5 text-rose-300 font-mono font-bold">
                    ({isAr ? `خصم سمعة -${Math.round(uwAlign.combatHireDiscount * 100)}%` : `Infamous -${Math.round(uwAlign.combatHireDiscount * 100)}%`})
                  </span>
                )}
              </div>

              {COMBAT_RANKS.map((rank) => {
                const count = norm.combatUnits[rank.id];
                const freeOfRank = freeCombatByRank[rank.id] || 0;
                const unlocked = state.frontLevel >= rank.minFrontLevel;
                const atCap = norm.enforcers >= maxEnforcers;
                const effWage = Math.round(
                  (rank.dailyWage + currentEnforcerTier.extraWagePerMember) * diffUpkeepMult
                );
                const effHireCost = Math.max(
                  500,
                  Math.round(rank.hireCost * (1 - uwAlign.combatHireDiscount))
                );

                return (
                  <div
                    key={rank.id}
                    className={`bg-zinc-950 border rounded-lg p-3 flex items-center justify-between gap-2 ${
                      unlocked ? 'border-zinc-800' : 'border-zinc-800/50 opacity-60'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-bold text-zinc-100 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono bg-rose-500/20 text-rose-300 px-1.5 py-0.5 rounded">
                          R{rank.rankLevel}
                        </span>
                        <span>{isAr ? rank.nameAr : rank.nameEn}</span>
                        <span className="font-mono text-sky-300">×{count}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {isAr ? rank.descAr : rank.descEn}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        {isAr ? 'قوة:' : 'Base FP:'} {rank.baseFirepower} •{' '}
                        {isAr ? 'مضاعف السلاح:' : 'Wpn Synergy:'}{' '}
                        <strong className="text-emerald-400">{rank.weaponSynergy}x</strong> •{' '}
                        ${effWage.toLocaleString('en-US')}/d
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {count > 0 && (
                        <button
                          type="button"
                          disabled={isCrisis || freeOfRank <= 0}
                          title={
                            freeOfRank <= 0
                              ? isAr
                                ? 'جميع أفراد هذه الرتبة مخصّصون لحماية المصانع — اسحب أحدهم أولاً.'
                                : 'All fighters of this rank are assigned to site garrisons — unassign one first.'
                              : isAr
                              ? 'تسريح فرد واحد (إيقاف الراتب، -2 ولاء)'
                              : 'Dismiss 1 fighter (stops wage, -2 Loyalty)'
                          }
                          onClick={() => triggerConfirm(`dis_c_${rank.id}`, `dismiss_combat:${rank.id}`)}
                          className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                            confirmKey === `dis_c_${rank.id}`
                              ? 'bg-amber-500 text-zinc-950 border-amber-400'
                              : 'bg-zinc-900 hover:bg-rose-950/60 text-zinc-300 hover:text-rose-300 border-zinc-700'
                          }`}
                        >
                          {confirmKey === `dis_c_${rank.id}`
                            ? isAr ? 'تأكيد؟' : 'Sure?'
                            : isAr ? 'تسريح' : '-1'}
                        </button>
                      )}
                      {!unlocked ? (
                        onOpenBank ? (
                          <button
                            type="button"
                            onClick={onOpenBank}
                            title={isAr ? 'الانتقال لتطوير الواجهة الشرعية' : 'Jump to Bank & Front upgrades'}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-950/40 hover:bg-amber-900/50 border border-amber-500/40 text-[10px] font-bold text-amber-300 cursor-pointer transition"
                          >
                            <Lock className="w-3 h-3" />
                            Front Lv.{rank.minFrontLevel + 1}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400">
                            <Lock className="w-3 h-3" />
                            Front Lv.{rank.minFrontLevel + 1}
                          </span>
                        )
                      ) : (() => {
                        const slotsLeft = Math.max(0, maxEnforcers - norm.enforcers);
                        const affordable = Math.floor(totalFunds / Math.max(1, effHireCost));
                        const desiredN =
                          bulkQty === 'max'
                            ? Math.max(1, Math.min(slotsLeft, affordable))
                            : Math.max(1, Math.min(bulkQty, slotsLeft || bulkQty, affordable || 1));
                        const batchCost = effHireCost * desiredN;
                        return (
                          <button
                            type="button"
                            data-tour={`gang-hire-${rank.id}`}
                            disabled={isCrisis || layingLow || atCap || totalFunds < effHireCost}
                            onClick={() => runRepeatable(`hire_combat:${rank.id}`, desiredN)}
                            className="min-h-[40px] sm:min-h-[34px] bg-rose-600 hover:bg-rose-500 active:scale-95 disabled:opacity-30 text-white px-3 py-1.5 rounded-xl font-mono font-bold cursor-pointer transition whitespace-nowrap"
                          >
                            {atCap
                              ? isAr
                                ? 'الحد الأقصى'
                                : 'MAX'
                              : desiredN > 1
                              ? `×${desiredN} ($${batchCost.toLocaleString('en-US')})`
                              : `$${effHireCost.toLocaleString('en-US')}`}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Distribution Network (4 Ranks) */}
            <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-sky-300 flex items-center gap-1.5">
                  <Package className="w-4 h-4" />
                  {isAr ? 'شبكة التوزيع الهرمية' : 'Distribution Network (4 Ranks)'}
                </h3>
                <span className="font-mono text-[11px] text-zinc-400">
                  {norm.runners} / {maxRunners}{' '}
                  <span className="text-zinc-500">
                    ({isAr ? 'الحد مع الشحن' : 'Cargo cap'})
                  </span>
                </span>
              </div>

              <div className="text-[11px] text-zinc-400 bg-zinc-950 border border-zinc-800/80 rounded-lg px-2.5 py-1.5">
                {isAr
                  ? 'كل رتبة أعلى تضاعف سعة الشحن وتخفض حرارة الصفقات وخطر الجمارك.'
                  : 'Higher ranks multiply cargo capacity, cool deal Heat, and reduce customs risk.'}
              </div>

              {RUNNER_RANKS.map((rank) => {
                const count = norm.runnerUnits[rank.id];
                const unlocked = state.cargoLevel >= rank.minCargoLevel;
                const atCap = norm.runners >= maxRunners;
                const effCargo = Math.round(rank.cargoBonus * currentRunnerTier.multiplier);
                const effWage = Math.round(
                  (rank.dailyWage + currentRunnerTier.extraWagePerMember) * diffUpkeepMult
                );

                return (
                  <div
                    key={rank.id}
                    className={`bg-zinc-950 border rounded-lg p-3 flex items-center justify-between gap-2 ${
                      unlocked ? 'border-zinc-800' : 'border-zinc-800/50 opacity-60'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-bold text-zinc-100 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono bg-sky-500/20 text-sky-300 px-1.5 py-0.5 rounded">
                          R{rank.rankLevel}
                        </span>
                        <span>{isAr ? rank.nameAr : rank.nameEn}</span>
                        <span className="font-mono text-emerald-300">×{count}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {isAr ? rank.descAr : rank.descEn}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        +{effCargo} Cargo • -{Math.round(rank.dealHeatReduction * 1000) / 10}% Heat •{' '}
                        ${effWage.toLocaleString('en-US')}/d
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {count > 0 && (() => {
                        const candGang = normalizeGangState({
                          ...norm,
                          runnerUnits: { ...norm.runnerUnits, [rank.id]: count - 1 },
                        });
                        const canDismissRunner = !isCrisis && usedCargo <= getCargoCapacity({ ...state, gang: candGang });
                        return (
                          <button
                            type="button"
                            disabled={!canDismissRunner}
                            title={
                              canDismissRunner
                                ? isAr
                                  ? 'تسريح فرد واحد (إيقاف الراتب، -2 ولاء)'
                                  : 'Dismiss 1 distributor (stops wage, -2 Loyalty)'
                                : isAr
                                ? 'خفّف حمولة الشنطة أولاً قبل التسريح.'
                                : 'Unload pocket cargo before dismissing.'
                            }
                            onClick={() => triggerConfirm(`dis_r_${rank.id}`, `dismiss_runner:${rank.id}`)}
                            className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                              confirmKey === `dis_r_${rank.id}`
                                ? 'bg-amber-500 text-zinc-950 border-amber-400'
                                : 'bg-zinc-900 hover:bg-rose-950/60 text-zinc-300 hover:text-rose-300 border-zinc-700'
                            }`}
                          >
                            {confirmKey === `dis_r_${rank.id}`
                              ? isAr ? 'تأكيد؟' : 'Sure?'
                              : isAr ? 'تسريح' : '-1'}
                          </button>
                        );
                      })()}
                      {!unlocked ? (
                        <button
                          type="button"
                          onClick={() => setSubTab('fleet')}
                          title={isAr ? 'الانتقال لترقية أسطول الشحن' : 'Jump to Logistics & Cargo Fleet'}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-950/40 hover:bg-amber-900/50 border border-amber-500/40 text-[10px] font-bold text-amber-300 cursor-pointer transition"
                        >
                          <Lock className="w-3 h-3" />
                          Cargo Lv.{rank.minCargoLevel + 1}
                        </button>
                      ) : (() => {
                        const slotsLeft = Math.max(0, maxRunners - norm.runners);
                        const affordable = Math.floor(totalFunds / Math.max(1, rank.hireCost));
                        const desiredN =
                          bulkQty === 'max'
                            ? Math.max(1, Math.min(slotsLeft, affordable))
                            : Math.max(1, Math.min(bulkQty, slotsLeft || bulkQty, affordable || 1));
                        const batchCost = rank.hireCost * desiredN;
                        return (
                          <button
                            type="button"
                            disabled={isCrisis || layingLow || atCap || totalFunds < rank.hireCost}
                            onClick={() => runRepeatable(`hire_runner_rank:${rank.id}`, desiredN)}
                            className="min-h-[40px] sm:min-h-[34px] bg-sky-400 hover:bg-sky-300 active:scale-95 disabled:opacity-30 text-zinc-950 px-3 py-1.5 rounded-xl font-mono font-black cursor-pointer transition whitespace-nowrap"
                          >
                            {atCap
                              ? isAr
                                ? 'الحد الأقصى'
                                : 'MAX'
                              : desiredN > 1
                              ? `×${desiredN} ($${batchCost.toLocaleString('en-US')})`
                              : `$${rank.hireCost.toLocaleString('en-US')}`}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === SUB-TAB 2: ARMORY, AMMO DEPOT & 7-CLASS ARSENAL === */}
      {subTab === 'arsenal' && (
        <div className="space-y-4">
          {Boolean(CITY_MAP[state.cityId]?.traits?.weaponBuyDiscount) && (() => {
            const c = CITY_MAP[state.cityId];
            const sellPct = Math.round((c?.traits?.weaponSellRate ?? 0.55) * 100);
            const repDisc = Math.round((c?.traits?.weaponRepairDiscount ?? 0) * 100);
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-950/45 border border-emerald-500/45 text-emerald-200 rounded-xl px-3 py-2 text-xs">
                <span className="font-bold">
                  {isAr
                    ? `سوق السلاح السوداء (${c?.nameAr}): خصم -15% أسلحة وذخيرة • بيع ${sellPct}%${repDisc > 0 ? ` • صيانة -${repDisc}%` : ''}`
                    : `Underworld Arms Bazaar (${c?.nameEn}): -15% Arms & Ammo • ${sellPct}% Resale${repDisc > 0 ? ` • -${repDisc}% Repair` : ''}`}
                </span>
                {!heavyTransit && (
                  <span className="text-[11px] text-amber-300 font-semibold">
                    {isAr
                      ? 'خصم السلاح الثقيل يتطلب شحن Cargo Lv.4+'
                      : 'Heavy arms discount requires Cargo Lv.4+'}
                  </span>
                )}
              </div>
            );
          })()}
          {/* Armory vs Ammo Depot Infrastructure Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Armory (Expensive Weapons Storage) */}
            <div className="bg-zinc-950/90 border border-rose-500/35 rounded-2xl p-4 space-y-2 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-rose-300 flex items-center gap-1.5">
                    <Shield className="w-4 h-4" />
                    {isAr
                      ? `مخزن السلاح (Lv.${armory.level + 1}/6): ${armory.nameAr}`
                      : `Armory (Lv.${armory.level + 1}/6): ${armory.nameEn}`}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {isAr ? armory.descAr : armory.descEn}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {nextArmory && (
                    <button
                      type="button"
                      disabled={isCrisis || totalFunds < nextArmory.cost}
                      onClick={() => onAction('upgrade_armory')}
                      className="bg-rose-600 hover:bg-rose-500 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                    >
                      Lv.{nextArmory.level + 1} (${nextArmory.cost.toLocaleString('en-US')})
                    </button>
                  )}
                  {norm.armoryLevel > 0 && (
                    <button
                      type="button"
                      disabled={!armoryDown.eligible}
                      title={isAr ? armoryDown.reasonAr : armoryDown.reasonEn}
                      onClick={() => triggerConfirm('down_armory', 'downgrade_armory')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                        confirmKey === 'down_armory'
                          ? 'bg-amber-500 text-zinc-950 border-amber-400'
                          : 'bg-zinc-950 hover:bg-rose-950/60 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      <ArrowDownCircle className="w-3 h-3 shrink-0" />
                      {confirmKey === 'down_armory'
                        ? isAr ? `تأكيد (+$${armoryDown.refund.toLocaleString('en-US')})؟` : `Confirm (+$${armoryDown.refund.toLocaleString('en-US')})?`
                        : `Lv.${armoryDown.targetLevel + 1} (+$${armoryDown.refund.toLocaleString('en-US')})`}
                    </button>
                  )}
                </div>
              </div>
              {norm.armoryLevel > 0 && !armoryDown.eligible && armoryDown.reasonEn && (
                <div className="text-[10px] text-amber-400/90 leading-snug">
                  {isAr ? armoryDown.reasonAr : armoryDown.reasonEn}
                </div>
              )}

              <div className="space-y-1 font-mono text-[11px]">
                <div className="flex justify-between text-zinc-300">
                  <span>
                    {isAr ? 'سعة الأسلحة:' : 'Weapon Slots:'} {usedWeapons} / {armory.weaponCapacity}
                  </span>
                  <span className="text-zinc-400">
                    ${armory.dailyUpkeep.toLocaleString('en-US')}/d
                    {armory.repairDiscount > 0
                      ? ` • -${Math.round(armory.repairDiscount * 100)}% ${isAr ? 'صيانة' : 'Repair'}`
                      : ''}
                  </span>
                </div>
                <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-500"
                    style={{
                      width: `${Math.min(100, (usedWeapons / armory.weaponCapacity) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Ammo Depot (Cheaper Munitions Storage) */}
            <div className="bg-zinc-900/90 border border-amber-500/35 rounded-xl p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-amber-300 flex items-center gap-1.5">
                    <Boxes className="w-4 h-4" />
                    {isAr
                      ? `مخزن الذخيرة (Lv.${ammoDepot.level + 1}/6): ${ammoDepot.nameAr}`
                      : `Ammo Depot (Lv.${ammoDepot.level + 1}/6): ${ammoDepot.nameEn}`}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {isAr ? ammoDepot.descAr : ammoDepot.descEn}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {nextAmmoDepot && (
                    <button
                      type="button"
                      disabled={isCrisis || totalFunds < nextAmmoDepot.cost}
                      onClick={() => onAction('upgrade_ammo_depot')}
                      className="bg-amber-600 hover:bg-amber-500 disabled:opacity-30 text-zinc-950 px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                    >
                      Lv.{nextAmmoDepot.level + 1} (${nextAmmoDepot.cost.toLocaleString('en-US')})
                    </button>
                  )}
                  {norm.ammoDepotLevel > 0 && (
                    <button
                      type="button"
                      disabled={!depotDown.eligible}
                      title={isAr ? depotDown.reasonAr : depotDown.reasonEn}
                      onClick={() => triggerConfirm('down_depot', 'downgrade_ammo_depot')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                        confirmKey === 'down_depot'
                          ? 'bg-amber-500 text-zinc-950 border-amber-400'
                          : 'bg-zinc-950 hover:bg-rose-950/60 text-zinc-300 border-zinc-700'
                      }`}
                    >
                      <ArrowDownCircle className="w-3 h-3 shrink-0" />
                      {confirmKey === 'down_depot'
                        ? isAr ? `تأكيد (+$${depotDown.refund.toLocaleString('en-US')})؟` : `Confirm (+$${depotDown.refund.toLocaleString('en-US')})?`
                        : `Lv.${depotDown.targetLevel + 1} (+$${depotDown.refund.toLocaleString('en-US')})`}
                    </button>
                  )}
                </div>
              </div>
              {norm.ammoDepotLevel > 0 && !depotDown.eligible && depotDown.reasonEn && (
                <div className="text-[10px] text-amber-400/90 leading-snug">
                  {isAr ? depotDown.reasonAr : depotDown.reasonEn}
                </div>
              )}

              <div className="space-y-1 font-mono text-[11px]">
                <div className="flex justify-between text-zinc-300">
                  <span>
                    {isAr ? 'سعة الذخيرة:' : 'Ammo Capacity:'} {usedAmmo} / {ammoDepot.ammoCapacity}
                  </span>
                  <span className="text-zinc-400">
                    ${ammoDepot.dailyUpkeep.toLocaleString('en-US')}/d
                    {ammoDepot.ammoDiscount > 0
                      ? ` • -${Math.round(ammoDepot.ammoDiscount * 100)}% ${isAr ? 'ذخيرة' : 'Ammo'}`
                      : ''}
                  </span>
                </div>
                <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500"
                    style={{
                      width: `${Math.min(100, (usedAmmo / ammoDepot.ammoCapacity) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Top-Down Live Assignment Preview + Bulk Buttons */}
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-zinc-100">
                {isAr
                  ? 'التوزيع التكتيكي التلقائي (الأقوى لأعلى رتبة أولاً)'
                  : 'Live Top-Down Weapon Assignment (Strongest → Highest Rank)'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 bg-zinc-950 border border-zinc-800 p-0.5 rounded-lg font-mono">
                  {([1, 5, 'max'] as const).map((q) => (
                    <button
                      key={String(q)}
                      type="button"
                      onClick={() => setBulkQty(q)}
                      className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer transition ${
                        bulkQty === q
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {q === 'max' ? (isAr ? 'الأقصى' : 'Max') : `×${q}`}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={isCrisis || layingLow || estRestockAllRounds <= 0 || totalFunds < estRestockAllCost}
                  onClick={() => onAction('restock_all_ammo')}
                  className="bg-amber-600 hover:bg-amber-500 disabled:opacity-30 text-zinc-950 px-3 py-1 rounded-lg font-bold font-mono cursor-pointer"
                >
                  {isAr
                    ? `تعبئة كل الذخيرة ($${estRestockAllCost.toLocaleString('en-US')})`
                    : `Restock All ($${estRestockAllCost.toLocaleString('en-US')})`}
                </button>
                <button
                  type="button"
                  disabled={isCrisis || totalMaintainAllCost <= 0 || totalFunds < totalMaintainAllCost}
                  onClick={() => onAction('maintain_all_weapons')}
                  className="flex items-center gap-1 bg-sky-600 hover:bg-sky-500 disabled:opacity-30 text-white px-3 py-1 rounded-lg font-bold font-mono cursor-pointer"
                >
                  <Wrench className="w-3 h-3" />
                  {isAr
                    ? `صيانة الكل ($${totalMaintainAllCost.toLocaleString('en-US')})`
                    : `Maintain All ($${totalMaintainAllCost.toLocaleString('en-US')})`}
                </button>
              </div>
            </div>

            {(deployment.unloadedWeapons > 0 || deployment.jammedWeapons > 0) && (
              <div className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/35 rounded-lg px-2.5 py-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isAr
                    ? `تنبيه: لديك ${deployment.unloadedWeapons} سلاح بدون ذخيرة كافية و${deployment.jammedWeapons} سلاح متعطل (الحالة <= 10%) — لن يشاركوا في الاشتباك!`
                    : `Warning: ${deployment.unloadedWeapons} weapon(s) lack ammo and ${deployment.jammedWeapons} are jammed (Condition <= 10%) — excluded from combat!`}
                </span>
              </div>
            )}

            {deployment.assignments.length === 0 ? (
              <div className="text-[11px] text-zinc-500">
                {isAr
                  ? 'جنّد مقاتلين واشترِ أسلحة مع ذخيرة لبدء التوزيع التكتيكي التلقائي.'
                  : 'Recruit fighters and stock loaded weapons to activate automatic top-down assignment.'}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                {deployment.assignments.map((a, idx) => {
                  const r = COMBAT_RANK_MAP[a.rankId];
                  const w = WEAPON_MAP[a.weaponId];
                  return (
                    <span
                      key={idx}
                      className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-zinc-200"
                    >
                      <strong className="text-rose-300">
                        R{r.rankLevel} {isAr ? r.nameAr.split(' (')[0] : r.nameEn.split(' (')[0]}
                      </strong>{' '}
                      ×{a.count} →{' '}
                      <strong className="text-amber-300">
                        {isAr ? w.nameAr.split(' ')[0] : w.nameEn.split(' ')[0]}
                      </strong>{' '}
                      <span className="text-emerald-400">(+{a.firepower} FP)</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* 7-Class Weapon Arsenal Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {WEAPON_CATALOG.map((w) => {
              const st = norm.arsenal[w.id];
              const unlocked = w.tier <= armory.maxWeaponTier;
              const armoryFull = usedWeapons >= armory.weaponCapacity;
              const weaponBuyCost = getEffectiveWeaponBuyCost(w.id, state.cityId, state.cargoLevel);
              const restockCost = getEffectiveAmmoRestockCost(w.id, norm.ammoDepotLevel, state.cityId, state.cargoLevel, norm.hasArmorer);
              const maintainCost = getEffectiveWeaponMaintainCost(w.id, st, norm.armoryLevel, state.cityId, norm.hasArmorer);
              const condColor =
                st.condition >= 75
                  ? 'bg-emerald-500'
                  : st.condition >= 40
                  ? 'bg-amber-500'
                  : 'bg-rose-500';
              const fightsSupported =
                st.qty > 0 ? Math.floor(st.ammo / Math.max(1, st.qty * w.ammoPerFight)) : 0;

              return (
                <div
                  key={w.id}
                  className={`border rounded-xl p-3.5 space-y-2.5 ${
                    unlocked
                      ? 'bg-zinc-900/85 border-zinc-800'
                      : 'bg-zinc-950/60 border-zinc-800/50 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-zinc-100 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded">
                          T{w.tier}
                        </span>
                        <span>{isAr ? w.nameAr : w.nameEn}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded ${
                            w.portable
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {w.portable ? (isAr ? 'محمول' : 'Portable') : 'HQ / Cargo 4+'}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {isAr ? w.descAr : w.descEn}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-rose-400 shrink-0">
                      +{w.firepower} FP
                    </span>
                  </div>

                  {/* Stock, Ammo & Condition Telemetry */}
                  <div className="grid grid-cols-3 gap-2 bg-zinc-950 border border-zinc-800 rounded-lg p-2 font-mono text-[11px]">
                    <div>
                      <div className="text-[10px] text-zinc-500">
                        {isAr ? 'القطع' : 'Owned'}
                      </div>
                      <div className="font-bold text-zinc-100">{st.qty}</div>
                    </div>

                    <div>
                      <div className="text-[10px] text-zinc-500">
                        {isAr ? 'الذخيرة' : 'Ammo'} ({w.ammoPerFight}/f)
                      </div>
                      <div
                        className={`font-bold ${
                          st.qty > 0 && st.ammo < w.ammoPerFight
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {st.ammo}{' '}
                        {st.qty > 0 && (
                          <span className="text-[10px] text-zinc-500">
                            ({fightsSupported}f)
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-500">
                        <span>{isAr ? 'الحالة' : 'Cond'}</span>
                        <span>{st.condition}%</span>
                      </div>
                      <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-1">
                        <div
                          className={`h-full ${condColor}`}
                          style={{ width: `${st.condition}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Action Row */}
                  {!unlocked ? (
                    <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-semibold pt-1">
                      <Lock className="w-3.5 h-3.5" />
                      {isAr
                        ? `يتطلب مخزن سلاح Lv.${Math.max(1, w.tier - 1)}`
                        : `Requires Armory Lv.${Math.max(1, w.tier - 1)}`}
                    </div>
                  ) : (
                    <div className="space-y-1.5 font-mono text-[11px]">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {(() => {
                          const weaponSlots = Math.max(0, armory.weaponCapacity - usedWeapons);
                          const affordW = Math.floor(totalFunds / Math.max(1, weaponBuyCost));
                          const buyWCount =
                            bulkQty === 'max'
                              ? Math.max(1, Math.min(weaponSlots, affordW))
                              : Math.max(1, Math.min(bulkQty, weaponSlots || bulkQty, affordW || 1));
                          const batchWCost = weaponBuyCost * buyWCount;
                          return (
                            <button
                              type="button"
                              disabled={isCrisis || layingLow || armoryFull || totalFunds < weaponBuyCost}
                              onClick={() => runRepeatable(`buy_weapon:${w.id}`, buyWCount)}
                              className="col-span-2 sm:col-span-1 min-h-[40px] sm:min-h-0 bg-rose-600 hover:bg-rose-500 disabled:opacity-30 text-white py-1.5 px-2 rounded-lg font-bold cursor-pointer"
                            >
                              {armoryFull
                                ? isAr
                                  ? 'المخزن ممتلئ'
                                  : 'Full'
                                : buyWCount > 1
                                ? `${isAr ? 'شراء' : 'Buy'} ×${buyWCount} ($${batchWCost.toLocaleString('en-US')})`
                                : `${isAr ? 'شراء' : 'Buy'} $${weaponBuyCost.toLocaleString('en-US')}`}
                            </button>
                          );
                        })()}

                        {(() => {
                          const addRounds = Math.min(w.ammoPackSize, freeAmmoSpace);
                          const proratedCost =
                            addRounds > 0
                              ? Math.max(20, Math.round((restockCost * addRounds) / w.ammoPackSize))
                              : restockCost;
                          return (
                            <button
                              type="button"
                              disabled={isCrisis || layingLow || addRounds <= 0 || totalFunds < proratedCost}
                              onClick={() => onAction(`restock_ammo:${w.id}`)}
                              className="min-h-[40px] sm:min-h-0 bg-amber-600/25 hover:bg-amber-600/40 disabled:opacity-30 text-amber-200 border border-amber-500/40 py-1.5 px-2 rounded-lg font-bold cursor-pointer"
                            >
                              +{addRounds || w.ammoPackSize} (${proratedCost.toLocaleString('en-US')})
                            </button>
                          );
                        })()}

                        <button
                          type="button"
                          disabled={
                            isCrisis || st.qty <= 0 || st.condition >= 100 || totalFunds < maintainCost
                          }
                          onClick={() => onAction(`maintain_weapon:${w.id}`)}
                          className="min-h-[40px] sm:min-h-0 flex items-center justify-center gap-1 bg-sky-600/25 hover:bg-sky-600/40 disabled:opacity-30 text-sky-200 border border-sky-500/40 py-1.5 px-2 rounded-lg font-bold cursor-pointer"
                        >
                          <Wrench className="w-3 h-3" />
                          {st.condition >= 100
                            ? '100%'
                            : `$${maintainCost.toLocaleString('en-US')}`}
                        </button>
                      </div>

                      {(st.qty > 0 || st.ammo > 0) && (() => {
                        const gunSell = getEffectiveWeaponSellValue(w.id, st.condition, state.cityId, state.cargoLevel);
                        const ammoSellQty = Math.min(w.ammoPackSize, st.ammo);
                        const ammoSell = getAmmoSellValue(w.id, ammoSellQty);
                        return (
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={isCrisis || layingLow || st.qty <= 0}
                              onClick={() => triggerConfirm(`sell_w_${w.id}`, `sell_weapon:${w.id}`)}
                              className={`min-h-[34px] sm:min-h-0 py-1 px-2 rounded-lg border font-bold cursor-pointer transition disabled:opacity-25 ${
                                confirmKey === `sell_w_${w.id}`
                                  ? 'bg-amber-500 text-zinc-950 border-amber-400'
                                  : 'bg-zinc-950 hover:bg-rose-950/60 text-zinc-300 hover:text-emerald-300 border-zinc-800'
                              }`}
                            >
                              {confirmKey === `sell_w_${w.id}`
                                ? isAr ? `تأكيد (+$${gunSell.toLocaleString('en-US')})؟` : `Confirm (+$${gunSell.toLocaleString('en-US')})?`
                                : isAr ? `بيع 1 (+$${gunSell.toLocaleString('en-US')})` : `Sell 1 (+$${gunSell.toLocaleString('en-US')})`}
                            </button>

                            <button
                              type="button"
                              disabled={isCrisis || layingLow || st.ammo <= 0}
                              onClick={() => triggerConfirm(`sell_a_${w.id}`, `sell_ammo:${w.id}`)}
                              className={`min-h-[34px] sm:min-h-0 py-1 px-2 rounded-lg border font-bold cursor-pointer transition disabled:opacity-25 ${
                                confirmKey === `sell_a_${w.id}`
                                  ? 'bg-amber-500 text-zinc-950 border-amber-400'
                                  : 'bg-zinc-950 hover:bg-amber-950/50 text-zinc-400 hover:text-amber-300 border-zinc-800'
                              }`}
                            >
                              {confirmKey === `sell_a_${w.id}`
                                ? isAr ? `تأكيد (+$${ammoSell.toLocaleString('en-US')})؟` : `Confirm (+$${ammoSell.toLocaleString('en-US')})?`
                                : isAr ? `بيع -${ammoSellQty} ذخيرة (+$${ammoSell.toLocaleString('en-US')})` : `Sell -${ammoSellQty} Ammo (+$${ammoSell.toLocaleString('en-US')})`}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === SUB-TAB 3: CARGO FLEET & LOGISTICS (MOVED FROM BANK FOR SYNDICATE COHESION) === */}
      {subTab === 'fleet' && (
        <div
          data-gang-fleet-panel="true"
          className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-amber-300/80 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                <span>{isAr ? 'أسطول الشحن واللوجستيات' : 'CARGO FLEET & LOGISTICS'}</span>
              </div>
              <h3 className="font-black text-sm text-zinc-100 mt-0.5">
                {isAr ? cargo.nameAr : cargo.nameEn}{' '}
                <span className="font-mono text-[11px] text-amber-300">
                  (Lv.{state.cargoLevel + 1}/{CARGO_UPGRADES.length})
                </span>
              </h3>
            </div>
            <div className="text-end font-mono text-[10px] text-zinc-400">
              <div>{isAr ? `السعة: ${cargo.capacity.toLocaleString('en-US')}w` : `Capacity: ${cargo.capacity.toLocaleString('en-US')}w`}</div>
              <div>{isAr ? `خصم جمارك: -${Math.round(cargo.customsReduction * 100)}%` : `Customs Cut: -${Math.round(cargo.customsReduction * 100)}%`}</div>
            </div>
          </div>

          {/* Gang 4.0: Cargo Fleet Operating Posture (Stealth / Balanced / Overload) */}
          <div data-fleet-mode-bar="true" className="grid grid-cols-3 gap-1.5">
            {(['stealth', 'balanced', 'overload'] as const).map((mId) => {
              const sp = FLEET_MODE_SPECS[mId];
              const active = (state.fleetMode || 'balanced') === mId;
              const projectedCap = Math.max(
                40,
                Math.round(
                  (cargo.capacity +
                    Math.round(
                      RUNNER_RANKS.reduce((s, r) => s + norm.runnerUnits[r.id] * r.cargoBonus, 0) *
                        (currentRunnerTier?.multiplier ?? 1)
                    )) *
                    sp.capMult
                )
              );
              const blockedByWeight = getCargoUsed(state.inventory) > projectedCap;
              return (
                <button
                  key={mId}
                  type="button"
                  data-fleet-mode-btn={mId}
                  disabled={isCrisis || blockedByWeight}
                  onClick={() => onAction(`set_fleet_mode:${mId}`)}
                  className={`min-h-[44px] px-2 py-1.5 rounded-xl border text-start cursor-pointer transition disabled:opacity-35 ${
                    active
                      ? mId === 'stealth'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : mId === 'overload'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:border-zinc-600'
                  }`}
                >
                  <div className="font-bold text-[11px]">{isAr ? sp.nameAr : sp.nameEn}</div>
                  <div className="text-[9.5px] opacity-80 leading-tight mt-0.5">
                    {isAr ? sp.descAr : sp.descEn}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono text-[10.5px]">
            <div className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-zinc-400 font-sans text-[10px]">{isAr ? 'المصاريف اليومية' : 'Daily Upkeep'}</div>
              <div className="font-bold text-amber-300 mt-0.5">${Math.round(cargo.dailyUpkeep * (FLEET_MODE_SPECS[state.fleetMode || 'balanced'] || FLEET_MODE_SPECS.balanced).upkeepMult).toLocaleString('en-US')}/d</div>
            </div>
            <div className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-zinc-400 font-sans text-[10px]">
                {isAr ? 'شبكة التوزيع' : 'Distribution'}
              </div>
              <div className="font-bold text-sky-300 mt-0.5">
                {isAr ? `سقف الموزعين: ${getMaxRunners(cargo.level)}` : `Dealers Cap: ${getMaxRunners(cargo.level)}`}
              </div>
            </div>
            <div className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5">
              <div className="text-zinc-400 font-sans text-[10px]">{isAr ? 'سلاح ثقيل دولي' : 'Heavy Transit'}</div>
              <div className={`font-bold mt-0.5 ${cargo.allowsHeavyWeaponTransit ? 'text-emerald-400' : 'text-zinc-500'}`}>
                {cargo.allowsHeavyWeaponTransit ? '✓ YES' : 'Lv.4+'}
              </div>
            </div>
          </div>

          {nextCargo && (
            <div
              data-cargo-next-synergy="true"
              className="bg-amber-950/25 border border-amber-500/30 rounded-xl p-3 space-y-1 text-[11px]"
            >
              <div className="font-bold text-amber-200">
                {isAr ? `الترقية التالية: ${nextCargo.nameAr}` : `Next Tier: ${nextCargo.nameEn}`}
              </div>
              <div className="text-zinc-300 font-mono text-[10.5px]">
                {isAr
                  ? `السعة ${nextCargo.capacity.toLocaleString('en-US')}w • جمارك -${Math.round(nextCargo.customsReduction * 100)}% • سقف الموزعين: ${nextCargoRunnersCap}`
                  : `Cap ${nextCargo.capacity.toLocaleString('en-US')}w • -${Math.round(nextCargo.customsReduction * 100)}% Customs • Dealers Cap: ${nextCargoRunnersCap}`}
              </div>
              {unlockedRunnerRanksNext.length > 0 && (
                <div className="text-[10px] text-emerald-300">
                  {isAr
                    ? `يفتح رتب موزعين: ${unlockedRunnerRanksNext.map((r) => r.nameAr).join('، ')}`
                    : `Unlocks Distribution Ranks: ${unlockedRunnerRanksNext.map((r) => r.nameEn).join(', ')}`}
                </div>
              )}
              {nextCargo.allowsHeavyWeaponTransit && !cargo.allowsHeavyWeaponTransit && (
                <div className="text-[10px] text-sky-300">
                  {isAr
                    ? '✓ يفتح نقل الأسلحة الثقيلة دوليًا (HMG / RPG)!'
                    : '✓ Unlocks international Heavy Weapon transit (HMG / RPG)!'}
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            {nextCargo ? (
              <button
                type="button"
                disabled={isCrisis || totalFunds < nextCargo.cost || !onUpgradeCargo}
                onClick={() => onUpgradeCargo?.()}
                className="min-h-[42px] w-full flex items-center justify-between px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-xs cursor-pointer disabled:opacity-35"
              >
                <span className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4" />
                  <span>{isAr ? 'ترقية الأسطول' : 'Upgrade Cargo Fleet'}</span>
                </span>
                <span className="font-mono">${nextCargo.cost.toLocaleString('en-US')}</span>
              </button>
            ) : (
              <div className="text-[11px] font-bold text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-xl px-3 py-2">
                {isAr ? '✓ الأسطول في أقصى مستوى (8,000w)' : '✓ Max Cargo Fleet Reached (8,000w)'}
              </div>
            )}

            {state.cargoLevel > 0 && onDowngradeCargo && (
              <div className="space-y-1">
                <button
                  type="button"
                  disabled={!cargoDown.eligible}
                  onClick={() => {
                    if (confirmKey === 'down_cargo') {
                      setConfirmKey(null);
                      onDowngradeCargo();
                    } else {
                      setConfirmKey('down_cargo');
                    }
                  }}
                  className="min-h-[34px] w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] cursor-pointer disabled:opacity-40"
                >
                  <span>
                    {confirmKey === 'down_cargo'
                      ? isAr
                        ? 'اضغط للتأكيد (-1 مستوى أسطول)'
                        : 'Click again to CONFIRM cargo downgrade'
                      : isAr
                      ? `تخفيض الأسطول (+$${cargoDown.refund.toLocaleString('en-US')} Dirty)`
                      : `Downgrade Cargo (+$${cargoDown.refund.toLocaleString('en-US')} Dirty)`}
                  </span>
                </button>
                {!cargoDown.eligible && cargoDown.reasonEn && (
                  <div className="text-[10px] text-rose-300/90 px-1">
                    {isAr ? cargoDown.reasonAr : cargoDown.reasonEn}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* === SUB-TAB 4: SPECIALISTS & ESCAPE GEAR === */}
      {subTab === 'specialists' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
            <h3 className="font-bold text-sm text-zinc-100">
              {isAr ? 'المتخصصون (Specialists)' : 'Key Specialists'}
            </h3>

            <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 p-3 rounded-lg">
              <div>
                <div className="font-bold text-zinc-200">
                  {isAr ? 'سائق هروب محترف' : 'Getaway Driver'}
                </div>
                <div className="text-zinc-500">
                  {isAr
                    ? `+22% هروب تكتيكي • $${GANG_PRICES.driverDailyWage}/يوم`
                    : `+22% Escape • $${GANG_PRICES.driverDailyWage}/d`}
                </div>
              </div>
              {norm.hasDriver ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-emerald-400 font-bold">{isAr ? 'معيّن ✓' : 'Hired ✓'}</span>
                  <button
                    type="button"
                    disabled={isCrisis}
                    onClick={() => triggerConfirm('fire_driver', 'fire_driver')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                      confirmKey === 'fire_driver'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 hover:bg-rose-950/60 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {confirmKey === 'fire_driver'
                      ? isAr ? 'تأكيد (-5 ولاء)؟' : 'Confirm (-5 Lyl)?'
                      : isAr ? 'إنهاء العقد' : 'Fire'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isCrisis || layingLow || totalFunds < GANG_PRICES.driverHire}
                  onClick={() => onAction('hire_driver')}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                >
                  ${GANG_PRICES.driverHire.toLocaleString('en-US')}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 p-3 rounded-lg">
              <div>
                <div className="font-bold text-zinc-200">
                  {isAr ? 'محامي فاسد (Fixer)' : 'Corrupt Lawyer'}
                </div>
                <div className="text-zinc-500">
                  {isAr
                    ? `-35% غرامات وكفالات ودفاع محكمة • $${GANG_PRICES.lawyerDailyWage}/يوم`
                    : `-35% Fines & Strong Trial Defense • $${GANG_PRICES.lawyerDailyWage}/d`}
                </div>
              </div>
              {norm.hasLawyer ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-emerald-400 font-bold">{isAr ? 'معيّن ✓' : 'Hired ✓'}</span>
                  <button
                    type="button"
                    disabled={isCrisis}
                    onClick={() => triggerConfirm('fire_lawyer', 'fire_lawyer')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                      confirmKey === 'fire_lawyer'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 hover:bg-rose-950/60 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {confirmKey === 'fire_lawyer'
                      ? isAr ? 'تأكيد (-5 ولاء)؟' : 'Confirm (-5 Lyl)?'
                      : isAr ? 'إنهاء العقد' : 'Fire'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isCrisis || layingLow || totalFunds < GANG_PRICES.lawyerHire}
                  onClick={() => onAction('hire_lawyer')}
                  className="bg-purple-600 hover:bg-purple-500 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                >
                  ${GANG_PRICES.lawyerHire.toLocaleString('en-US')}
                </button>
              )}
            </div>

            <div data-gang-specialist="armorer" className="flex items-center justify-between bg-zinc-950 border border-zinc-800 p-3 rounded-lg">
              <div>
                <div className="font-bold text-zinc-200">
                  {isAr ? 'خبير ترسانة (Armorer)' : 'Cartel Armorer'}
                </div>
                <div className="text-zinc-500">
                  {isAr
                    ? `-30% تآكل سلاح، -25% صيانة وذخيرة، ومضاد تجمّد • $${GANG_PRICES.armorerDailyWage}/يوم`
                    : `-30% Wear, -25% Repair/Ammo & Anti-Jam • $${GANG_PRICES.armorerDailyWage}/d`}
                </div>
              </div>
              {norm.hasArmorer ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-emerald-400 font-bold">{isAr ? 'معيّن ✓' : 'Hired ✓'}</span>
                  <button
                    type="button"
                    disabled={isCrisis}
                    onClick={() => triggerConfirm('fire_armorer', 'fire_armorer')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                      confirmKey === 'fire_armorer'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 hover:bg-rose-950/60 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {confirmKey === 'fire_armorer'
                      ? isAr ? 'تأكيد (-5 ولاء)؟' : 'Confirm (-5 Lyl)?'
                      : isAr ? 'إنهاء العقد' : 'Fire'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isCrisis || layingLow || totalFunds < GANG_PRICES.armorerHire}
                  onClick={() => onAction('hire_armorer')}
                  className="bg-amber-600 hover:bg-amber-500 disabled:opacity-30 text-zinc-950 px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                >
                  ${GANG_PRICES.armorerHire.toLocaleString('en-US')}
                </button>
              )}
            </div>

            <div data-gang-specialist="medic" className="flex items-center justify-between bg-zinc-950 border border-zinc-800 p-3 rounded-lg">
              <div>
                <div className="font-bold text-zinc-200">
                  {isAr ? 'طبيب شارع (Trauma Surgeon)' : 'Trauma Surgeon (Medic)'}
                </div>
                <div className="text-zinc-500">
                  {isAr
                    ? `-35% قتلى في الاشتباكات و-35% خسارة ولاء • $${GANG_PRICES.medicDailyWage}/يوم`
                    : `-35% Combat KIA & -35% Post-Fight Loyalty Drop • $${GANG_PRICES.medicDailyWage}/d`}
                </div>
              </div>
              {norm.hasMedic ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-emerald-400 font-bold">{isAr ? 'معيّن ✓' : 'Hired ✓'}</span>
                  <button
                    type="button"
                    disabled={isCrisis}
                    onClick={() => triggerConfirm('fire_medic', 'fire_medic')}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition disabled:opacity-30 ${
                      confirmKey === 'fire_medic'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 hover:bg-rose-950/60 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {confirmKey === 'fire_medic'
                      ? isAr ? 'تأكيد (-5 ولاء)؟' : 'Confirm (-5 Lyl)?'
                      : isAr ? 'إنهاء العقد' : 'Fire'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isCrisis || layingLow || totalFunds < GANG_PRICES.medicHire}
                  onClick={() => onAction('hire_medic')}
                  className="bg-rose-600 hover:bg-rose-500 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg font-mono font-bold cursor-pointer"
                >
                  ${GANG_PRICES.medicHire.toLocaleString('en-US')}
                </button>
              )}
            </div>
          </div>

          <div className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
            <h3 className="font-bold text-sm text-zinc-100">
              {isAr ? 'معدات الهروب التكتيكي' : 'Tactical Escape Gear'}
            </h3>
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <div className="p-2.5 sm:p-3 rounded-lg border border-zinc-700 bg-zinc-950 flex flex-col items-center justify-between text-center gap-1.5">
                <div>
                  <ShieldAlert className="w-5 h-5 mx-auto mb-1 text-emerald-400" />
                  <div className="font-bold">{isAr ? 'مخبأ سري' : 'Safe House'}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    {isAr ? '+15% وGo Dark • يحترق لو انكشف!' : '+15% & Go Dark • Burnable if raided!'}
                  </div>
                </div>
                {norm.hasSafeHouse ? (
                  <button
                    type="button"
                    disabled={isCrisis || layingLow}
                    title={layingLow ? (isAr ? 'لا يمكن البيع أثناء الاختفاء بالداخل!' : 'Cannot sell while Laying Low inside!') : undefined}
                    onClick={() => triggerConfirm('sell_sh', 'sell_safehouse')}
                    className={`w-full py-1 px-1.5 rounded-lg text-[10px] font-mono font-bold border cursor-pointer transition disabled:opacity-30 ${
                      confirmKey === 'sell_sh'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 hover:bg-rose-950/60 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {confirmKey === 'sell_sh'
                      ? isAr ? 'تأكيد؟' : 'Sure?'
                      : `${isAr ? 'بيع' : 'Sell'} +$${Math.round((GANG_PRICES.safeHouseCost * LIQUIDATION_REFUND_RATE) / 1000)}K`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isCrisis || layingLow || totalFunds < GANG_PRICES.safeHouseCost}
                    onClick={() => onAction('buy_safehouse')}
                    className="w-full py-1 px-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 text-white font-mono font-bold text-[11px] cursor-pointer"
                  >
                    ${GANG_PRICES.safeHouseCost / 1000}K
                  </button>
                )}
              </div>

              <div className="p-2.5 sm:p-3 rounded-lg border border-zinc-700 bg-zinc-950 flex flex-col items-center justify-between text-center gap-1.5">
                <div>
                  <ShieldAlert className="w-5 h-5 mx-auto mb-1 text-sky-400" />
                  <div className="font-bold">{isAr ? 'جواز مزور' : 'Fake Passport'}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    {isAr ? '+13% وعبور • يحترق عند الجمارك/الـ FBI!' : '+13% & Flights • Burnable if busted!'}
                  </div>
                </div>
                {norm.hasFakePassport ? (
                  <span className="text-[10px] font-bold text-sky-400 py-1">
                    {isAr ? 'شخصي ✓' : 'Owned ✓'}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isCrisis || layingLow || totalFunds < GANG_PRICES.fakePassportCost}
                    onClick={() => onAction('buy_passport')}
                    className="w-full py-1 px-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-30 text-white font-mono font-bold text-[11px] cursor-pointer"
                  >
                    ${GANG_PRICES.fakePassportCost / 1000}K
                  </button>
                )}
              </div>

              <div className="p-2.5 sm:p-3 rounded-lg border border-zinc-700 bg-zinc-950 flex flex-col items-center justify-between text-center gap-1.5">
                <div>
                  <ShieldAlert className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                  <div className="font-bold">{isAr ? 'مركبة هروب' : 'Escape Rig'}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    {isAr ? '+13% هروب تكتيكي' : '+13% Escape'}
                  </div>
                </div>
                {norm.hasEscapeVehicle ? (
                  <button
                    type="button"
                    disabled={isCrisis}
                    onClick={() => triggerConfirm('sell_veh', 'sell_vehicle')}
                    className={`w-full py-1 px-1.5 rounded-lg text-[10px] font-mono font-bold border cursor-pointer transition disabled:opacity-30 ${
                      confirmKey === 'sell_veh'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 hover:bg-rose-950/60 text-rose-300 border-rose-500/35'
                    }`}
                  >
                    {confirmKey === 'sell_veh'
                      ? isAr ? 'تأكيد؟' : 'Sure?'
                      : `${isAr ? 'بيع' : 'Sell'} +$${(Math.round(GANG_PRICES.escapeVehicleCost * LIQUIDATION_REFUND_RATE) / 1000).toFixed(1)}K`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isCrisis || layingLow || totalFunds < GANG_PRICES.escapeVehicleCost}
                    onClick={() => onAction('buy_vehicle')}
                    className="w-full py-1 px-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-30 text-zinc-950 font-mono font-bold text-[11px] cursor-pointer"
                  >
                    ${GANG_PRICES.escapeVehicleCost / 1000}K
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
