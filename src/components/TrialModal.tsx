import React, { useEffect, useState } from 'react';
import { FolderLock, Gavel, Handshake, Scale, ShieldAlert, ShieldCheck, UserX } from 'lucide-react';
import { getUnpledgedOffshore } from '../engine/bankFinance2';
import { COMBAT_CONSTANTS } from '../engine/combatCore';
import { GameState, Lang } from '../engine/types';
import { normalizeWantedState } from '../engine/wanted';
import { ModalShell } from './ui';

interface Props {
  state: GameState;
  lang: Lang;
  isOnline?: boolean;
  onChoice: (
    choice: 'bail' | 'acquittal' | 'detention' | 'defense' | 'plea' | 'flip',
    targetRivalId?: string
  ) => void;
  onUseKompromat?: (fileId: string) => void;
  onIntimidateWitness?: () => void;
  onCourtFallGuy?: () => void;
}

export const TrialModal: React.FC<Props> = ({
  state,
  lang,
  isOnline = false,
  onChoice,
  onUseKompromat,
  onIntimidateWitness,
  onCourtFallGuy,
}) => {
  const trial = state.activeTrial;
  const [flipTarget, setFlipTarget] = useState(state.rivals[0]?.id || '');
  const [confirmChoice, setConfirmChoice] = useState<'defense' | 'flip' | null>(null);

  useEffect(() => {
    if (!confirmChoice) return;
    const t = setTimeout(() => setConfirmChoice(null), 4000);
    return () => clearTimeout(t);
  }, [confirmChoice]);
  const effectiveFlipTarget = state.rivals.some((r) => r.id === flipTarget) ? flipTarget : (state.rivals[0]?.id || '');

  if (!trial || state.gameOver) return null;

  const isAr = lang === 'ar';
  const isFBI = trial.agency === 'fbi';
  const totalFunds = state.dirtyCash + state.cleanCash + state.bank.checking;
  const unpledgedOffshore = getUnpledgedOffshore(state);
  const hasOffshoreSafety = unpledgedOffshore >= COMBAT_CONSTANTS.trial.offshoreSafetyNetMin;
  const canAffordPlea = totalFunds >= trial.pleaFine;
  const defenseShortfall = Math.max(0, trial.defenseLegalFee - totalFunds);
  const flipIntel = effectiveFlipTarget
    ? state.warfare?.donIntel?.[effectiveFlipTarget]
    : undefined;
  const hasFlipIntelBonus = Boolean(
    flipIntel &&
      ((flipIntel.reconUntilDay ?? 0) >= state.day || (flipIntel.moleUntilDay ?? 0) >= state.day)
  );
  const flipFine = Math.round(trial.pleaFine * (hasFlipIntelBonus ? 0.125 : 0.25));
  const flipShortfall = Math.max(0, flipFine - totalFunds);
  const wantedNorm = normalizeWantedState(state.wanted);
  const eligibleTrialFiles = wantedNorm.leverageFiles.filter((f) =>
    isFBI
      ? f.agency === 'fbi' || f.agency === 'interpol'
      : f.agency === 'local_pd'
  );
  const pleaDays =
    COMBAT_CONSTANTS.trial.pleaPrisonDays +
    (!isOnline
      ? state.difficulty === 'legendary'
        ? 2
        : state.difficulty === 'hard'
        ? 1
        : 0
      : 0);
  const convictionDays =
    COMBAT_CONSTANTS.trial.convictionPrisonDays +
    (!isOnline
      ? state.difficulty === 'legendary'
        ? 4
        : state.difficulty === 'hard'
        ? 2
        : 0
      : 0);

  return (
    <ModalShell
      open={true}
      dismissible={false}
      variant="dialog"
      size="md"
      tone={isFBI ? 'crimson' : 'gold'}
      eyebrow={
        isFBI
          ? isAr
            ? 'لائحة اتهام فيدرالية // FEDERAL INDICTMENT'
            : 'FEDERAL COURTROOM // INDICTMENT'
          : isAr
          ? 'احتجاز أمني // PRECINCT BOOKING'
          : 'PRECINCT CUSTODY // LEGAL MOVE'
      }
      title={
        isFBI
          ? isAr
            ? 'المحكمة الفيدرالية (FBI Federal Trial)'
            : 'FBI FEDERAL TRIAL'
          : isAr
          ? 'احتجاز قسم الشرطة (Police Custody)'
          : 'POLICE PRECINCT CUSTODY'
      }
      subtitle={isAr ? trial.reasonAr : trial.reasonEn}
      icon={isFBI ? <Gavel className="w-6 h-6" /> : <Scale className="w-6 h-6" />}
    >

        {/* Evidence & Asset Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-zinc-900/80 border border-zinc-800 rounded-xl p-3">
          <div>
            <div className="text-[10px] text-zinc-400">
              {isAr ? 'قوة أدلة الاتهام' : 'Prosecution Case'}
            </div>
            <div
              className={`font-mono font-bold text-sm ${
                trial.caseStrength >= 70
                  ? 'text-rose-400'
                  : trial.caseStrength >= 45
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            >
              {trial.caseStrength}%
            </div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-400">
              {isAr ? 'المضبوطات' : 'Seized Assets'}
            </div>
            <div className="font-mono font-bold text-rose-300">
              ${(trial.seizedCargoValue + trial.seizedDirtyCash).toLocaleString('en-US')}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-400">
              {isAr ? 'المحامي الفاسد' : 'Corrupt Lawyer'}
            </div>
            <div
              className={`font-bold ${
                state.gang.hasLawyer ? 'text-emerald-400' : 'text-zinc-500'
              }`}
            >
              {state.gang.hasLawyer
                ? isAr
                  ? '✓ يدافع عنك'
                  : '✓ Active Defense'
                : isAr
                ? 'غير متاح'
                : 'None'}
            </div>
          </div>
        </div>

        {/* Law 3.0: Courtroom Blackmail — Burn Kompromat to weaken Prosecution Case */}
        {onUseKompromat && !trial.kompromatUsed && eligibleTrialFiles.length > 0 && (
          <div
            data-trial-kompromat="true"
            className="rounded-xl border border-amber-500/45 bg-amber-950/30 p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <FolderLock className="w-4 h-4 shrink-0" />
                {isAr
                  ? 'ابتزاز المدّعي العام / القاضي (حرق ملف Kompromat)'
                  : 'Courtroom Blackmail (Burn Kompromat File)'}
              </span>
              <span className="font-mono text-[10px] text-amber-200/90">
                {isAr ? 'مرة واحدة بالمحاكمة' : '1× per trial'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {eligibleTrialFiles.slice(0, 4).map((file) => {
                const cutPct = file.tier === 3 ? 32 : file.tier === 2 ? 25 : 18;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => onUseKompromat(file.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-[11px] font-bold cursor-pointer transition"
                  >
                    T{file.tier} {isAr ? file.labelAr : file.labelEn} (-{cutPct}% {isAr ? 'أدلة' : 'Case'})
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {trial.kompromatUsed && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 px-3 py-1.5 text-[11px] text-emerald-300 font-semibold">
            {isAr
              ? 'تم استخدام ملف Kompromat لإضعاف لائحة الاتهام داخل المحكمة.'
              : 'Kompromat leverage deployed — Prosecution Case weakened.'}
          </div>
        )}

        {/* Law 4.0: Pre-Verdict Courtroom Tactics (Witness Intimidation & Courtroom Fall Guy) */}
        {(onIntimidateWitness || onCourtFallGuy) && (!trial.witnessIntimidated || !trial.fallGuyDeployed) && (
          <div
            data-trial-tactics="true"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]"
          >
            {onIntimidateWitness && !trial.witnessIntimidated && (
              <button
                type="button"
                data-trial-witness-btn="true"
                disabled={(state.gang?.enforcers ?? 0) < 2}
                onClick={onIntimidateWitness}
                className="p-2.5 rounded-xl bg-rose-950/35 hover:bg-rose-900/45 disabled:opacity-35 border border-rose-500/40 text-start cursor-pointer transition space-y-0.5"
              >
                <div className="font-bold text-rose-200">
                  {isAr ? 'ترهيب الشهود (-24% أدلة)' : 'Intimidate Witnesses (-24% Case)'}
                </div>
                <div className="text-[10px] text-zinc-400">
                  {isAr
                    ? 'يتطلب 2+ مقاتلين • خطر إعاقة عدالة (+14% أدلة و+110 WP) عند الفشل'
                    : 'Needs 2+ Fighters • Backfire adds Obstruction (+14% Case & +110 WP)'}
                </div>
              </button>
            )}
            {onCourtFallGuy && !trial.fallGuyDeployed && (
              <button
                type="button"
                data-trial-fallguy-btn="true"
                disabled={(state.gang?.runners ?? 0) + (state.gang?.enforcers ?? 0) < 1}
                onClick={onCourtFallGuy}
                className="p-2.5 rounded-xl bg-purple-950/35 hover:bg-purple-900/45 disabled:opacity-35 border border-purple-500/40 text-start cursor-pointer transition space-y-0.5"
              >
                <div className="font-bold text-purple-200">
                  {isAr ? 'كبش فداء بالمحكمة (-16% أدلة • -35% غرامة)' : 'Courtroom Fall Guy (-16% Case • -35% Fine)'}
                </div>
                <div className="text-[10px] text-zinc-400">
                  {isAr
                    ? 'التضحية بـ 1 عضو من العصابة لتحمّل التهمة (-18 ولاء العصابة)'
                    : 'Sacrifice 1 crew member to take the fall (-18 Gang Loyalty)'}
                </div>
              </button>
            )}
          </div>
        )}

        {/* Offshore Safety Notice for FBI */}
        {isFBI && (
          <div
            className={`flex items-center gap-2 p-2.5 rounded-xl border text-[11px] ${
              hasOffshoreSafety
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
            }`}
          >
            {hasOffshoreSafety ? (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            <span>
              {hasOffshoreSafety
                ? isAr
                  ? `شبكة أمان الأوفشور مفعّلة ($${unpledgedOffshore.toLocaleString('en-US')} غير مرهون): حتى لو خسرت الدفاع القانوني ستنجو بعد ${convictionDays} أيام سجن.`
                  : `Offshore Backup Active ($${unpledgedOffshore.toLocaleString('en-US')} unpledged): Even if Legal Defense fails, you survive after ${convictionDays} days.`
                : canAffordPlea
                ? isAr
                  ? 'تحذير: لا تملك $10,000+ في الأوفشور! خسارة الدفاع القانوني = Game Over. صفقة الإقرار بالذنب أو الوشاية تضمن نجاتك.'
                  : 'WARNING: No $10,000+ Offshore backup! Losing Legal Defense = Game Over. Plea Deal or Flipping guarantees survival.'
                : isAr
                ? 'تحذير حرج: لا تملك $10,000+ في الأوفشور ولا رصيدًا يكفي لصفقة الإقرار بالذنب! خسارة المرافعة = Game Over — الوشاية بمنافس هي مخرج النجاة المضمون الوحيد الآن.'
                : 'CRITICAL: No $10,000+ Offshore backup & insufficient funds for Plea Deal! Losing Defense = Game Over — Flipping on a rival is your only guaranteed survival path.'}
            </span>
          </div>
        )}

        {/* POLICE CUSTODY CHOICES */}
        {!isFBI && (
          <div className="space-y-2.5 text-xs">
            <button
              disabled={totalFunds < trial.bailCost}
              onClick={() => onChoice('bail')}
              className="w-full min-h-[54px] flex items-center justify-between p-3 rounded-xl bg-sky-950/40 hover:bg-sky-900/50 disabled:opacity-35 border border-sky-600/50 text-start cursor-pointer"
            >
              <div>
                <div className="font-bold text-sky-300">
                  {isAr ? '1. دفع كفالة فورية (Bail)' : '1. Post Immediate Bail'}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {isAr
                    ? 'تخرج فورًا بدون سجن (يُخصم من الكاش أو الحساب الجاري بالبنك).'
                    : 'Walk out immediately with no jail time (uses Cash or Checking).'}
                </div>
              </div>
              <span className="font-mono font-bold text-sky-300 shrink-0 ms-2">
                ${trial.bailCost.toLocaleString('en-US')}
              </span>
            </button>

            <button
              onClick={() => onChoice('acquittal')}
              className="w-full min-h-[54px] flex items-center justify-between p-3 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-600/50 text-start cursor-pointer"
            >
              <div>
                <div className="font-bold text-emerald-300">
                  {isAr
                    ? '2. طعن وبراءة لعدم ثبوت التهمة'
                    : '2. Motion for Acquittal (Insufficient Evidence)'}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {isAr
                    ? 'لو نجحت: تخرج براءة بدون غرامة أو حبس. لو فشلت: 3 أيام حبس وغرامة بسيطة.'
                    : 'Success: walk free with zero fine. Failure: 3 days custody + minor fine.'}
                </div>
              </div>
              <span className="font-mono font-bold text-emerald-400 text-sm shrink-0 ms-2">
                {trial.acquittalChance}%
              </span>
            </button>

            <button
              onClick={() => onChoice('detention')}
              className="w-full min-h-[54px] flex items-center justify-between p-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-start cursor-pointer"
            >
              <div>
                <div className="font-bold text-zinc-200">
                  {isAr ? '3. قضاء 3 أيام احتجاز بدون كفالة' : '3. Serve 3-Day Short Detention'}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {isAr
                    ? 'تخسر 3 أيام وتحتفظ بكامل أموالك في البنك والأوفشور (لا يوجد Game Over).'
                    : 'Lose 3 days while keeping Bank & Offshore completely safe.'}
                </div>
              </div>
              <span className="font-mono font-bold text-zinc-400 shrink-0 ms-2">3d</span>
            </button>
          </div>
        )}

        {/* FBI FEDERAL TRIAL CHOICES */}
        {isFBI && (
          <div className="space-y-2.5 text-xs">
            <button
              onClick={() => {
                if (confirmChoice === 'defense') {
                  setConfirmChoice(null);
                  onChoice('defense');
                } else {
                  setConfirmChoice('defense');
                }
              }}
              className={`w-full min-h-[54px] flex items-center justify-between p-3 rounded-xl border text-start cursor-pointer transition ${
                confirmChoice === 'defense'
                  ? 'bg-emerald-700/80 hover:bg-emerald-700 border-emerald-300 ring-2 ring-emerald-400/60'
                  : 'bg-emerald-950/40 hover:bg-emerald-900/50 border-emerald-600/50'
              }`}
            >
              <div>
                <div className="font-bold text-emerald-300">
                  {confirmChoice === 'defense'
                    ? isAr
                      ? 'اضغط مرة أخرى لتأكيد المخاطرة بالمرافعة الفيدرالية!'
                      : 'Tap again to CONFIRM Federal Defense gamble!'
                    : isAr
                    ? '1. مرافعة ودفاع قانوني كامل'
                    : '1. Fight Charges (Full Legal Defense)'}
                </div>
                <div className="text-[11px] text-zinc-400">
                  {isAr
                    ? `الفوز = براءة كاملة مقابل أتعاب $${trial.defenseLegalFee.toLocaleString('en-US')}${defenseShortfall > 0 ? ` (يُرحّل $${defenseShortfall.toLocaleString('en-US')} كدين)` : ''}. الخسارة = تجميد الكاش والحساب الجاري المحلي (${convictionDays} يوم سجن، أو Game Over بلا أوفشور $10K+).`
                    : `Win = Federal Acquittal ($${trial.defenseLegalFee.toLocaleString('en-US')} fee${defenseShortfall > 0 ? `, $${defenseShortfall.toLocaleString('en-US')} added to Debt` : ''}). Loss = Domestic Cash & Checking frozen (${convictionDays}d prison, or Game Over without $10K+ Offshore).`}
                </div>
              </div>
              <span className="font-mono font-bold text-emerald-400 text-sm shrink-0 ms-2">
                {trial.defenseWinChance}%
              </span>
            </button>

            <button
              type="button"
              disabled={!canAffordPlea}
              onClick={() => onChoice('plea')}
              className="w-full min-h-[54px] flex items-center justify-between p-3 rounded-xl bg-amber-950/40 hover:bg-amber-900/50 disabled:opacity-35 disabled:cursor-not-allowed border border-amber-600/50 text-start cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Handshake className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <div className="font-bold text-amber-300">
                    {isAr
                      ? '2. صفقة إقرار بالذنب (Plea Deal — نجاة مضمونة)'
                      : '2. Federal Plea Deal (Guaranteed Survival)'}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {canAffordPlea
                      ? isAr
                        ? `${pleaDays} أيام سجن + تسوية نقدية كاملة من الكاش/الجاري، مع حماية الأوفشور.`
                        : `${pleaDays} days prison + full settlement fine from Cash/Checking, keeping Offshore safe.`
                      : isAr
                      ? `مغلق — يتطلب $${trial.pleaFine.toLocaleString('en-US')} في الكاش/الجاري (المتاح: $${totalFunds.toLocaleString('en-US')}).`
                      : `Locked — requires $${trial.pleaFine.toLocaleString('en-US')} in Cash/Checking (Available: $${totalFunds.toLocaleString('en-US')}).`}
                  </div>
                </div>
              </div>
              <span className={`font-mono font-bold shrink-0 ms-2 ${canAffordPlea ? 'text-amber-300' : 'text-rose-400'}`}>
                ${trial.pleaFine.toLocaleString('en-US')}
              </span>
            </button>

            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-600/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserX className="w-5 h-5 text-rose-400 shrink-0" />
                  <div>
                    <div className="font-bold text-rose-300">
                      {isAr
                        ? '3. الوشاية بمنافس (Flip / Informant)'
                        : '3. Flip on a Council Rival (Informant Deal)'}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {isAr
                        ? `يومان سجن فقط وغرامة مخففة ($${flipFine.toLocaleString('en-US')}${flipShortfall > 0 ? ` — يُرحّل $${flipShortfall.toLocaleString('en-US')} كدين` : ''})، لكن ينهار ولاء العصابة (-35) ويكرهك المجلس وتُوسم كوشّاي 15 يومًا.`
                        : `Only 2 days + reduced fine ($${flipFine.toLocaleString('en-US')}${flipShortfall > 0 ? ` — $${flipShortfall.toLocaleString('en-US')} added to Debt` : ''}), but Gang Loyalty drops -35, Council turns hostile & Snitch mark (15d).`}
                    </div>
                    {hasFlipIntelBonus && (
                      <div className="text-[10px] font-mono font-bold text-emerald-300 mt-0.5">
                        {isAr
                          ? '✓ ملف استخباراتي نشط على هذا المنافس: خصم 50% إضافي للغرامة + حذف 120 WP إضافية!'
                          : '✓ Active Rival Intel Dossier: Extra -50% Fine & +120 bonus WP cut!'}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {state.rivals.length === 0 ? (
                <div className="text-[11px] text-zinc-400 bg-zinc-900/80 border border-zinc-800 rounded-lg px-2.5 py-2">
                  {isAr
                    ? 'لا يوجد منافسون أحياء في المجلس للوشاية بهم.'
                    : 'No active Council rivals remaining to flip on.'}
                </div>
              ) : (
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <select
                  value={effectiveFlipTarget}
                  onChange={(e) => setFlipTarget(e.target.value)}
                  className="w-full sm:flex-1 min-w-0 min-h-[44px] sm:min-h-[38px] bg-zinc-950 border border-white/[0.14] rounded-xl px-3 py-2 text-base sm:text-sm text-zinc-100"
                >
                  {state.rivals.map((r) => (
                    <option key={r.id} value={r.id}>
                      {isAr ? r.nameAr : r.nameEn}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!effectiveFlipTarget}
                  onClick={() => {
                    if (confirmChoice === 'flip') {
                      setConfirmChoice(null);
                      onChoice('flip', effectiveFlipTarget);
                    } else {
                      setConfirmChoice('flip');
                    }
                  }}
                  className={`min-h-[42px] sm:min-h-0 text-white px-3.5 py-2 sm:py-1.5 rounded-lg font-bold cursor-pointer transition ${
                    confirmChoice === 'flip'
                      ? 'bg-rose-500 ring-2 ring-rose-300'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {confirmChoice === 'flip'
                    ? isAr
                      ? 'تأكيد الوشاية (وشّاي 15 يوم)'
                      : 'Confirm Flip (15d Snitch)'
                    : isAr
                    ? 'تسليم الملف'
                    : 'Flip Rival'}
                </button>
              </div>
              )}
            </div>
          </div>
        )}
    </ModalShell>
  );
};