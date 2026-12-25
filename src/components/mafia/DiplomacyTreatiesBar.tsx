import React, { useState } from 'react';
import { Flame, Handshake, Shield, ShieldAlert, Skull, Sparkles } from 'lucide-react';
import { normalizeSyndicateWorldState } from '../../engine/syndicates';
import { GameState, Lang, TreatyTier } from '../../engine/types';
import {
  TREATY_CONFIG,
  getActiveTreatyBetween,
  getBloodPricePenanceCost,
  getDiplomaticTreatyPreview,
  getOathbreakerPenalties,
  normalizeWarfareState,
} from '../../engine/warfare';

interface Props {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  isBlocked?: boolean;
  layingLow?: boolean;
  onSignTreaty?: (targetDonId: string, tier: TreatyTier) => void;
  onBreakTreaty?: (targetDonId: string) => void;
  onPayBloodPenance?: () => void;
}

const TIER_LIST: TreatyTier[] = ['nap', 'trade', 'defensive', 'blood'];

export const DiplomacyTreatiesBar: React.FC<Props> = ({
  state,
  lang,
  myActorId = 'player',
  isBlocked = false,
  layingLow = false,
  onSignTreaty,
  onBreakTreaty,
  onPayBloodPenance,
}) => {
  const isAr = lang === 'ar';
  const [selectedDonId, setSelectedDonId] = useState<string>(state.rivals[0]?.id || '');
  const [selectedTier, setSelectedTier] = useState<TreatyTier>('trade');
  const [confirmBreakId, setConfirmBreakId] = useState<string | null>(null);

  if (state.rivals.length === 0) return null;

  const wf = normalizeWarfareState(state.warfare);
  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const effectiveDonId = world.dons[selectedDonId] ? selectedDonId : state.rivals[0]?.id || '';
  const oath = getOathbreakerPenalties(wf, state.day);
  const penanceCost = getBloodPricePenanceCost(state, myActorId);
  const totalFunds = state.dirtyCash + state.cleanCash + state.bank.checking;

  const preview = effectiveDonId
    ? getDiplomaticTreatyPreview(state, effectiveDonId, selectedTier, myActorId)
    : null;
  const activeWithSelected = effectiveDonId
    ? getActiveTreatyBetween(wf, myActorId, effectiveDonId, state.day)
    : null;

  const myActiveTreaties = Object.values(world.dons)
    .map((don) => ({
      don,
      treaty: getActiveTreatyBetween(wf, myActorId, don.id, state.day),
    }))
    .filter((x): x is { don: typeof x.don; treaty: NonNullable<typeof x.treaty> } => Boolean(x.treaty));

  const activeVendettas = (wf.bloodVendettas || []).filter(
    (v) => v.expiresDay >= state.day && (v.actorA === myActorId || v.actorB === myActorId)
  );

  return (
    <div
      data-mafia-treaties-hub="true"
      className="rounded-2xl border border-emerald-500/25 bg-zinc-950/90 p-3.5 space-y-3 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-emerald-300 flex items-center gap-1.5 text-xs uppercase tracking-wider">
          <Handshake className="w-4 h-4 shrink-0" />
          <span>
            {isAr
              ? 'سلّم المعاهدات الدبلوماسية والكتل (4 مستويات)'
              : '4-Tier Diplomatic Treaty Ladder & Syndicate Blocs'}
          </span>
        </div>
        <span className="text-[10px] font-mono text-zinc-400">
          {isAr
            ? `نشط: ${myActiveTreaties.length} معاهدة`
            : `Active: ${myActiveTreaties.length} treaties`}
        </span>
      </div>

      {/* Oathbreaker Warning + Blood-Price Penance */}
      {oath.isActive && (
        <div
          data-oathbreaker-penance="true"
          className="rounded-xl border border-rose-500/50 bg-rose-950/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2 text-[11px] text-rose-200">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-rose-300">
                {isAr
                  ? `وصمة الغادر نشطة (${oath.daysLeft} يومًا)`
                  : `Oathbreaker Mark Active (${oath.daysLeft}d left)`}
              </div>
              <div className="text-[10px] text-rose-200/85">
                {isAr
                  ? `+35% تكلفة اللوبي والمعاهدات • +25 علاقة مطلوبة • -20 نفوذ سلام • -2 ولاء تابعين/يوم`
                  : `+35% lobby & treaty cost • +25 rel req • -20 peace leverage • -2 vassal loyalty/d`}
              </div>
            </div>
          </div>
          {onPayBloodPenance && (
            <button
              type="button"
              disabled={isBlocked || layingLow || totalFunds < penanceCost}
              onClick={onPayBloodPenance}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-35 border border-amber-400/50 text-amber-200 font-bold text-[10.5px] cursor-pointer transition shrink-0"
            >
              {isAr
                ? `دفع دية الدم ($${penanceCost.toLocaleString('en-US')}) — مسح الوصمة`
                : `Pay Blood-Price Penance ($${penanceCost.toLocaleString('en-US')})`}
            </button>
          )}
        </div>
      )}

      {/* Blood Vendettas Strip */}
      {activeVendettas.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {activeVendettas.map((v, idx) => {
            const otherId = v.actorA === myActorId ? v.actorB : v.actorA;
            const other = world.dons[otherId];
            return (
              <span
                key={`${otherId}-${idx}`}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-950/60 border border-rose-500/45 text-rose-200 font-mono text-[10px] font-bold"
              >
                <Skull className="w-3 h-3 text-rose-400" />
                {isAr
                  ? `ثأر دم مع ${other?.nameAr || otherId} (${v.expiresDay - state.day}ي)`
                  : `Blood Vendetta vs ${other?.nameEn || otherId} (${v.expiresDay - state.day}d)`}
              </span>
            );
          })}
        </div>
      )}

      {/* Active Treaties Badges */}
      {myActiveTreaties.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {myActiveTreaties.map(({ don, treaty }) => {
            const cfg = TREATY_CONFIG[treaty.tier];
            const remDays = treaty.expiresDay > 0 ? treaty.expiresDay - state.day : null;
            return (
              <div
                key={don.id}
                data-active-treaty={`${don.id}:${treaty.tier}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10px] font-mono"
              >
                <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="font-bold">
                  {isAr ? don.nameAr.split(' ')[0] : don.nameEn.split(' ')[0]}: {treaty.tier.toUpperCase()}
                  {remDays !== null ? ` (${remDays}${isAr ? 'ي' : 'd'})` : ''}
                </span>
                {onBreakTreaty && (
                  <button
                    type="button"
                    disabled={isBlocked || layingLow}
                    onClick={() => {
                      if (confirmBreakId === don.id) {
                        setConfirmBreakId(null);
                        onBreakTreaty(don.id);
                      } else {
                        setConfirmBreakId(don.id);
                      }
                    }}
                    title={isAr ? `فسخ ${cfg.nameAr}` : `Dissolve ${cfg.nameEn}`}
                    className="ms-1 px-1.5 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/45 text-rose-200 text-[9px] font-bold cursor-pointer"
                  >
                    {confirmBreakId === don.id
                      ? isAr
                        ? 'تأكيد؟'
                        : 'Sure?'
                      : isAr
                      ? 'فسخ'
                      : 'Break'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Treaty Negotiation Builder */}
      {onSignTreaty && (
        <div className="rounded-xl bg-zinc-900/70 border border-white/[0.06] p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">
                {isAr ? 'اختر العائلة المستهدفة' : 'Select Target Family'}
              </label>
              <select
                value={effectiveDonId}
                onChange={(e) => setSelectedDonId(e.target.value)}
                className="w-full min-h-[38px] bg-zinc-950 border border-white/[0.12] rounded-lg px-2.5 py-1.5 text-base md:text-xs text-zinc-100"
              >
                {state.rivals.map((r) => {
                  const curT = getActiveTreatyBetween(wf, myActorId, r.id, state.day);
                  return (
                    <option key={r.id} value={r.id}>
                      {isAr ? r.nameAr : r.nameEn} ({r.relation >= 0 ? `+${r.relation}` : r.relation}
                      {curT ? ` • ${curT.tier.toUpperCase()}` : ''})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">
                {isAr ? 'مستوى المعاهدة' : 'Treaty Tier'}
              </label>
              <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                {TIER_LIST.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    data-treaty-tier-btn={tier}
                    onClick={() => setSelectedTier(tier)}
                    className={`min-h-[38px] rounded-lg border font-bold cursor-pointer transition ${
                      selectedTier === tier
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : 'bg-zinc-950 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    T{TREATY_CONFIG[tier].level} {tier.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-zinc-950/90 border border-white/[0.05] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="text-zinc-300 leading-snug">
              <span className="font-bold text-emerald-300">
                {isAr ? TREATY_CONFIG[selectedTier].nameAr : TREATY_CONFIG[selectedTier].nameEn}:{' '}
              </span>
              {isAr ? TREATY_CONFIG[selectedTier].descAr : TREATY_CONFIG[selectedTier].descEn}
            </div>
            {preview && (
              <span className="font-mono text-amber-300 font-bold shrink-0">
                ${preview.cost.toLocaleString('en-US')} • Rel {preview.requiredRelation}+
              </span>
            )}
          </div>

          {preview && !preview.eligible && (
            <div className="text-[10.5px] text-amber-300 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? preview.lockReasonAr : preview.lockReasonEn}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-sign-treaty-submit="true"
              disabled={isBlocked || layingLow || !preview?.eligible}
              onClick={() => effectiveDonId && onSignTreaty(effectiveDonId, selectedTier)}
              className="flex-1 min-h-[38px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-zinc-950 font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {preview
                  ? isAr
                    ? `توقيع ${TREATY_CONFIG[selectedTier].nameAr} ($${preview.cost.toLocaleString('en-US')})`
                    : `Sign ${TREATY_CONFIG[selectedTier].nameEn} ($${preview.cost.toLocaleString('en-US')})`
                  : ''}
              </span>
            </button>
            {activeWithSelected && onBreakTreaty && (
              <button
                type="button"
                disabled={isBlocked || layingLow}
                onClick={() => {
                  if (confirmBreakId === effectiveDonId) {
                    setConfirmBreakId(null);
                    onBreakTreaty(effectiveDonId);
                  } else {
                    setConfirmBreakId(effectiveDonId);
                  }
                }}
                className={`px-3 min-h-[38px] rounded-xl border font-bold text-[11px] cursor-pointer transition disabled:opacity-35 ${
                  confirmBreakId === effectiveDonId
                    ? 'bg-rose-600 border-rose-300 text-white'
                    : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/40 text-rose-200'
                }`}
              >
                {confirmBreakId === effectiveDonId
                  ? isAr
                    ? 'تأكيد الفسخ (غادر)؟'
                    : 'Confirm Break (Oathbreaker)?'
                  : isAr
                  ? 'فسخ المعاهدة الحالية'
                  : 'Break Current Treaty'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
