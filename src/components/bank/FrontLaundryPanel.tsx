import React, { useState } from 'react';
import { ArrowDownCircle, Building2, Lock, Zap } from 'lucide-react';
import { FRONT_UPGRADES } from '../../data/upgrades';
import {
  FRONT_MODE_SPECS,
  getFrontModeModifiers,
} from '../../engine/bankingOverhaul';
import { getFrontDowngradeStatus } from '../../engine/turnProcessor';
import { getEffectiveDailyLaunderCap } from '../../engine/worldEvents';
import { FrontOperatingMode, GameState, Lang } from '../../engine/types';

interface FrontLaundryPanelProps {
  state: GameState;
  lang: Lang;
  isCrisis: boolean;
  onLaunder: (amount: number) => void;
  onSetFrontMode?: (mode: FrontOperatingMode) => void;
  onUpgradeFront: () => void;
  onDowngradeFront: () => void;
  onUpgradeCargo?: () => void;
  onDowngradeCargo?: () => void;
}

export const FrontLaundryPanel: React.FC<FrontLaundryPanelProps> = ({
  state,
  lang,
  isCrisis,
  onLaunder,
  onSetFrontMode,
  onUpgradeFront,
  onDowngradeFront,
}) => {
  const isAr = lang === 'ar';
  const [launderInput, setLaunderInput] = useState<string>('5000');
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  const front = FRONT_UPGRADES[state.frontLevel];
  const nextFront = FRONT_UPGRADES[state.frontLevel + 1];
  const frontDown = getFrontDowngradeStatus(state);

  const frontModeSpec = getFrontModeModifiers(state);
  const effectivePassiveIncome = Math.round(front.passiveIncome * frontModeSpec.passiveIncomeMult);
  const effectiveFeeRate = Math.max(0.02, front.feeRate - (frontModeSpec.launderFeeDiscount ?? 0));
  const effectiveFeePct = Math.round(effectiveFeeRate * 100);
  const effectiveDailyCap = getEffectiveDailyLaunderCap(state);
  const safeRemaining = Math.max(0, effectiveDailyCap - state.launderedToday);
  const safeMaxLaunder = Math.min(state.dirtyCash, safeRemaining);
  const launderAmt = Math.max(0, Math.floor(Number(launderInput) || 0));
  const excessLaunder = Math.max(0, state.launderedToday + launderAmt - effectiveDailyCap);
  const totalAllFunds = state.dirtyCash + state.cleanCash + state.bank.checking;

  return (
    <div className="space-y-4">
      {/* ================= LEGAL FRONT & LAUNDERING ================= */}
      <div
        data-tour="bank-front-card"
        data-alert-focus="bank-front-launder"
        className="bg-zinc-950/90 border border-white/[0.08] rounded-2xl p-4 space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-emerald-400/80 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'الواجهة الشرعية وغسيل الأموال' : 'LEGAL FRONT & LAUNDERING'}</span>
            </div>
            <h3 className="font-black text-sm text-zinc-100 mt-0.5">
              {isAr ? front.nameAr : front.nameEn}{' '}
              <span className="font-mono text-[11px] text-emerald-300">
                (Lv.{state.frontLevel + 1}/{FRONT_UPGRADES.length})
              </span>
            </h3>
          </div>
          <div className="text-end font-mono text-[10px] text-zinc-400">
            <div>
              {isAr ? `دخل شرعي: +$${effectivePassiveIncome.toLocaleString('en-US')}/ي` : `Legal Passive: +$${effectivePassiveIncome.toLocaleString('en-US')}/d`}
            </div>
            <div>
              {isAr ? `عمولة الغسيل: ${effectiveFeePct}%` : `Launder Fee: ${effectiveFeePct}%`}
            </div>
          </div>
        </div>

        {/* Operating Modes (Bank 2.0 Fixed Economics!) */}
        <div data-front-mode-bar="true" className="grid grid-cols-3 gap-1.5">
          {(['legit', 'balanced', 'skim'] as FrontOperatingMode[]).map((mId) => {
            const sp = FRONT_MODE_SPECS[mId];
            const active = (state.frontMode || 'balanced') === mId;
            return (
              <button
                key={mId}
                type="button"
                disabled={isCrisis || !onSetFrontMode}
                onClick={() => onSetFrontMode?.(mId)}
                className={`min-h-[44px] px-2 py-1.5 rounded-xl border text-start cursor-pointer transition ${
                  active
                    ? mId === 'skim'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : mId === 'legit'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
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

        {/* Safe Launder Telemetry */}
        <div
          data-bank-safe-launder-status="true"
          className="bg-zinc-900/80 border border-white/[0.06] rounded-xl p-2.5 space-y-1.5 text-[11px]"
        >
          <div className="flex items-center justify-between font-mono">
            <span className="text-zinc-400">{isAr ? 'الحد اليومي الآمن للغسيل' : 'Safe Daily Launder Cap'}</span>
            <span className="text-emerald-300 font-bold">
              ${state.launderedToday.toLocaleString('en-US')} / ${effectiveDailyCap.toLocaleString('en-US')}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                state.launderedToday > effectiveDailyCap ? 'bg-purple-500' : 'bg-emerald-500'
              }`}
              style={{
                width: `${Math.min(100, Math.round((state.launderedToday / Math.max(1, effectiveDailyCap)) * 100))}%`,
              }}
            />
          </div>
        </div>

        {/* Launder Controls */}
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={state.dirtyCash}
              value={launderInput}
              onChange={(e) => setLaunderInput(e.target.value)}
              className="flex-1 min-h-[38px] bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-1.5 font-mono text-base md:text-xs text-zinc-100"
            />
            <button
              type="button"
              disabled={isCrisis || safeMaxLaunder <= 0}
              onClick={() => {
                setLaunderInput(String(safeMaxLaunder));
                onLaunder(safeMaxLaunder);
              }}
              className="min-h-[38px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-zinc-200 font-bold text-[11px] cursor-pointer disabled:opacity-30"
            >
              {isAr ? 'الحد الآمن' : 'Safe Max'}
            </button>
            <button
              type="button"
              disabled={isCrisis || launderAmt <= 0 || launderAmt > state.dirtyCash}
              onClick={() => onLaunder(Math.min(launderAmt, state.dirtyCash))}
              className="min-h-[38px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs cursor-pointer disabled:opacity-35"
            >
              {isAr ? 'غسيل' : 'Launder'}
            </button>
          </div>

          {excessLaunder > 0 && launderAmt > 0 && (
            <div
              data-bank-excess-launder-warn="true"
              className="text-[10.5px] bg-purple-950/40 border border-purple-500/40 text-purple-200 rounded-lg px-2.5 py-1.5"
            >
              {isAr
                ? `تحذير: تجاوز السقف الآمن بـ $${excessLaunder.toLocaleString('en-US')} سيرفع الشك المالي!`
                : `Warning: Exceeding safe cap by $${excessLaunder.toLocaleString('en-US')} raises Audit Suspicion!`}
            </div>
          )}
        </div>

        {/* Upgrade / Downgrade Front */}
        <div className="pt-2 border-t border-white/[0.06] space-y-2">
          {nextFront ? (
            <button
              type="button"
              data-tour="bank-upgrade-front"
              disabled={isCrisis || totalAllFunds < nextFront.cost}
              onClick={onUpgradeFront}
              className="min-h-[42px] w-full flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 font-bold text-xs cursor-pointer disabled:opacity-35"
            >
              <span className="flex items-center gap-1.5">
                <Zap className="w-4 h-4" />
                <span>
                  {isAr ? `ترقية: ${nextFront.nameAr}` : `Upgrade: ${nextFront.nameEn}`}
                </span>
              </span>
              <span className="font-mono">${nextFront.cost.toLocaleString('en-US')}</span>
            </button>
          ) : (
            <div className="text-[11px] font-bold text-emerald-400 bg-emerald-950/30 border border-emerald-500/30 rounded-xl px-3 py-2">
              {isAr ? '✓ الواجهة في أقصى مستوى (Shadow Bank)' : '✓ Max Legal Front Reached (Shadow Bank)'}
            </div>
          )}

          {state.frontLevel > 0 && (
            <div className="space-y-1">
              <button
                type="button"
                disabled={!frontDown.eligible}
                onClick={() => {
                  if (confirmKey === 'down_front') {
                    setConfirmKey(null);
                    onDowngradeFront();
                  } else {
                    setConfirmKey('down_front');
                  }
                }}
                className="min-h-[34px] w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] cursor-pointer disabled:opacity-40"
              >
                <span className="flex items-center gap-1.5">
                  {frontDown.eligible ? (
                    <ArrowDownCircle className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  <span>
                    {confirmKey === 'down_front'
                      ? isAr
                        ? 'اضغط مرة أخرى لتأكيد البيع (-1 مستوى)'
                        : 'Click again to CONFIRM downgrade'
                      : isAr
                      ? `تخفيض/بيع الواجهة (+$${frontDown.refund.toLocaleString('en-US')} Clean)`
                      : `Downgrade Front (+$${frontDown.refund.toLocaleString('en-US')} Clean)`}
                  </span>
                </span>
              </button>
              {!frontDown.eligible && frontDown.reasonEn && (
                <div className="text-[10px] text-rose-300/90 px-1">
                  {isAr ? frontDown.reasonAr : frontDown.reasonEn}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
