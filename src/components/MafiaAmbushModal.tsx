import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  DollarSign,
  Eye,
  Factory,
  Footprints,
  ShieldAlert,
  Skull,
  Swords,
  UserMinus,
} from 'lucide-react';
import { CITY_MAP } from '../data/cities';
import { DIFFICULTY_CONFIGS } from '../data/difficulty';
import { computeCombatDeployment } from '../engine/combat';
import { computeLocalCombatUnits } from '../engine/localForce';
import { GameState, Lang, MafiaAmbushChoice, UltimatumResponseChoice } from '../engine/types';
import { WARFARE_CONSTANTS, getUltimatumResponsePreview } from '../engine/warfare';
import { ModalShell } from './ui';

interface Props {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  onChoice: (choice: MafiaAmbushChoice) => void;
  onRespondUltimatum?: (choice: UltimatumResponseChoice) => void;
}

export const MafiaAmbushModal: React.FC<Props> = ({
  state,
  lang,
  myActorId = 'player',
  onChoice,
  onRespondUltimatum,
}) => {
  const ambush = state.activeMafiaAmbush;
  const ultimatum = state.warfare?.pendingUltimatum ?? null;
  const [confirmAction, setConfirmAction] = useState<'fight' | 'bodyguard_cover' | null>(null);
  const [dismissedUltId, setDismissedUltId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmAction) return;
    const t = setTimeout(() => setConfirmAction(null), 4000);
    return () => clearTimeout(t);
  }, [confirmAction]);

  if (state.gameOver) return null;

  const isAr = lang === 'ar';
  const totalFunds = state.dirtyCash + state.cleanCash + state.bank.checking;

  // ==================== MODE A: LIVE KINETIC MAFIA AMBUSH / SIEGE / ASSASSINATION ====================
  if (ambush) {
    const deployment = computeCombatDeployment(state);
    const localCombat = computeLocalCombatUnits(state);
    const diff = DIFFICULTY_CONFIGS[state.difficulty || 'medium'];
    const targetAsset = ambush.targetAssetId
      ? state.assets.find((a) => a.id === ambush.targetAssetId)
      : undefined;
    const garrisonCount =
      ambush.kind === 'facility_siege' && targetAsset ? Math.max(0, targetAsset.garrison || 0) : 0;
    const garrisonInsideMult = ambush.aiApproach === 'inside_job' && !ambush.moleCountered ? 0.75 : 1.0;
    const garrisonSupportFp = Math.round(
      garrisonCount * WARFARE_CONSTANTS.retaliationGarrisonPowerPerGuard * garrisonInsideMult
    );
    const defenderExhMult = Math.max(0.7, 1 - (ambush.defenderExhaustionPenaltyPct ?? 0) / 100);
    const allyDefMult = ambush.allySupportNameEn ? 1.12 : 1.0;
    const playerDefenseFp = Math.round(
      (deployment.totalFirepower + garrisonSupportFp) * defenderExhMult * allyDefMult
    );
    const totalDefenders = deployment.totalFighters + garrisonCount;
    const canFight = totalDefenders > 0 && ambush.fightWinChance > 0;
    const canAffordTribute = totalFunds >= ambush.tributeCost;
    const canBodyguardCover = localCombat.localFighters >= ambush.bodyguardCountRequired;
    const cityObj = CITY_MAP[ambush.cityId];
    const cityLabel = cityObj ? (isAr ? cityObj.nameAr : cityObj.nameEn) : ambush.cityId;

    const eyebrow =
      ambush.kind === 'assassination_hit'
        ? isAr
          ? 'عقد تصفية دموي // LETHAL ASSASSINATION HIT'
          : 'LETHAL CONTRACT // ASSASSINATION HIT'
        : ambush.kind === 'facility_siege'
        ? isAr
          ? 'حصار منشأة كارتيل // FACILITY SIEGE'
          : 'CARTEL WARFARE // FACILITY SIEGE'
        : ambush.kind === 'stash_raid'
        ? isAr
          ? 'اقتحام مخزن سري // STASH HOUSE BREACH'
          : 'CARTEL WARFARE // STASH HOUSE RAID'
        : isAr
        ? 'كمين فرقة اغتيال // MAFIA HIT SQUAD'
        : 'BLOOD FEUD // MAFIA HIT SQUAD';

    const title =
      ambush.kind === 'assassination_hit'
        ? isAr
          ? `محاولة اغتيالك بواسطة ${ambush.attackerNameAr}!`
          : `ASSASSINATION HIT BY ${ambush.attackerNameEn}!`
        : ambush.kind === 'facility_siege'
        ? isAr
          ? `هجوم مسلح على منشأتك (${ambush.targetSiteNameAr || cityLabel})!`
          : `FACILITY UNDER SIEGE (${ambush.targetSiteNameEn || cityLabel})!`
        : ambush.kind === 'stash_raid'
        ? isAr
          ? `اقتحام مخزنك السري في ${cityLabel}!`
          : `STASH HOUSE RAIDED IN ${cityLabel}!`
        : isAr
        ? `كمين مافيا دموي من ${ambush.attackerNameAr}!`
        : `MAFIA AMBUSH BY ${ambush.attackerNameEn}!`;

    const needsFightConfirm = ambush.isLethal && ambush.fightWinChance < 75;

    return (
      <ModalShell
        open={true}
        dismissible={false}
        variant="dialog"
        size="md"
        tone="crimson"
        eyebrow={eyebrow}
        title={title}
        subtitle={isAr ? ambush.reasonAr : ambush.reasonEn}
        icon={
          ambush.isLethal ? (
            <Skull className="w-6 h-6 animate-pulse text-rose-300" />
          ) : (
            <Swords className="w-6 h-6 animate-pulse text-rose-300" />
          )
        }
      >
        <div
          data-mafia-ambush-modal={ambush.kind}
          data-ambush-lethal={ambush.isLethal ? 'true' : 'false'}
          className="space-y-3"
        >
          {(ambush.isLethal || ambush.inHostileTurf || ambush.targetSiteNameEn || ambush.moleCountered || ambush.aiApproach || ambush.allySupportNameEn || ambush.attackerStance || ambush.defenderExhaustionPenaltyPct || ambush.attackerExhaustionPenaltyPct) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
              {ambush.isLethal && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600/35 border border-rose-400/70 text-rose-100 font-black">
                  <Skull className="w-3 h-3 shrink-0" />
                  {isAr ? 'خطر قتل مباشر (GAME OVER)' : 'LETHAL EXECUTION RISK (GAME OVER)'}
                </span>
              )}
              {ambush.inHostileTurf && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-500/60 text-amber-200 font-bold">
                  <ShieldAlert className="w-3 h-3 shrink-0" />
                  {isAr ? `أرض معادية (${cityLabel})` : `HOSTILE TURF (${cityLabel})`}
                </span>
              )}
              {ambush.targetSiteNameEn && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-200 font-bold">
                  <Factory className="w-3 h-3 shrink-0 text-amber-300" />
                  {isAr ? ambush.targetSiteNameAr : ambush.targetSiteNameEn}
                </span>
              )}
              {ambush.aiApproach && (
                <span
                  data-ambush-ai-approach={ambush.aiApproach}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-fuchsia-950/75 border border-fuchsia-500/50 text-fuchsia-200 font-bold"
                >
                  <Crosshair className="w-3 h-3 shrink-0" />
                  {ambush.aiApproach === 'shock_awe'
                    ? isAr
                      ? 'تكتيك العدو: صدمة وترويع (+12% FP)'
                      : 'AI Tactic: Shock & Awe (+12% FP)'
                    : ambush.aiApproach === 'inside_job'
                    ? isAr
                      ? 'تكتيك العدو: اختراق بالرشوة (-25% حامية)'
                      : 'AI Tactic: Inside Job (-25% Garrison)'
                    : isAr
                    ? 'تكتيك العدو: ضربة جراحية (-5% هروب)'
                    : 'AI Tactic: Surgical (-5% Escape)'}
                </span>
              )}
              {ambush.moleCountered && (
                <span
                  data-ambush-mole-countered="true"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/85 border border-emerald-400/70 text-emerald-200 font-black"
                >
                  <Eye className="w-3 h-3 shrink-0 text-emerald-300" />
                  {isAr
                    ? 'مخبرك حذّرك مسبقًا! (-25% قوة العدو • +15% هروب)'
                    : 'CARTEL MOLE WARNING! (-25% Enemy FP • +15% Escape)'}
                </span>
              )}
              {ambush.allySupportNameEn && (
                <span
                  data-ambush-ally-support="true"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-950/85 border border-sky-400/65 text-sky-200 font-black"
                >
                  <Swords className="w-3 h-3 shrink-0 text-sky-300" />
                  {isAr
                    ? `دعم حليف الدم (${ambush.allySupportNameAr}): +12% دفاع • +10% هروب`
                    : `BLOOD ALLY OVERWATCH (${ambush.allySupportNameEn}): +12% Def • +10% Escape`}
                </span>
              )}
              {ambush.defenderStance === 'guerrilla' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/45 text-emerald-200 font-bold">
                  {isAr ? 'عقيدتك: عصابات (-10% قوة الكمين • +12% هروب)' : 'Guerrilla Stance (-10% Enemy FP • +12% Escape)'}
                </span>
              )}
              {(ambush.attackerExhaustionPenaltyPct ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/45 text-emerald-200 font-bold">
                  {isAr ? `العدو منهك (-${ambush.attackerExhaustionPenaltyPct}% FP)` : `Enemy Exhausted (-${ambush.attackerExhaustionPenaltyPct}% FP)`}
                </span>
              )}
              {(ambush.defenderExhaustionPenaltyPct ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-950/70 border border-rose-500/45 text-rose-200 font-bold">
                  {isAr ? `إرهاقك الحربي (-${ambush.defenderExhaustionPenaltyPct}% دفاع)` : `War Exhaustion (-${ambush.defenderExhaustionPenaltyPct}% Def)`}
                </span>
              )}
            </div>
          )}

          <div className="bg-zinc-900/85 border border-zinc-800 rounded-lg px-3 py-2 space-y-1 text-[11px] font-mono text-zinc-300">
            <div className="flex flex-wrap justify-between gap-2">
              <span>
                {isAr ? 'قوتك الدفاعية:' : 'Your Defense FP:'}{' '}
                <strong
                  className={
                    playerDefenseFp >= ambush.enemyFirepower
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }
                >
                  {playerDefenseFp.toLocaleString('en-US')}
                </strong>{' '}
                / {ambush.enemyFirepower.toLocaleString('en-US')}
              </span>
              <span>
                {isAr ? 'الرصيد المتاح:' : 'Available Funds:'}{' '}
                <strong className="text-emerald-400">
                  ${totalFunds.toLocaleString('en-US')}
                </strong>
              </span>
            </div>
            <div className="text-[10px] text-zinc-400 flex flex-wrap justify-between gap-x-3 gap-y-0.5 border-t border-zinc-800/80 pt-1">
              <span>
                {isAr
                  ? `مقاتلون جاهزون: ${deployment.armedFighters}/${deployment.totalFighters}${
                      garrisonCount > 0 ? ` + ${garrisonCount} حامية مصنع` : ''
                    }`
                  : `Ready Fighters: ${deployment.armedFighters}/${deployment.totalFighters}${
                      garrisonCount > 0 ? ` + ${garrisonCount} site garrison` : ''
                    }`}
              </span>
              <span>
                {isAr
                  ? `شدة الكمين ${ambush.severity}/10 (${diff.nameAr} ${diff.warAggressionMult}×)`
                  : `Threat Lv.${ambush.severity}/10 (${diff.nameEn} ${diff.warAggressionMult}×)`}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              data-ambush-choice="fight"
              disabled={!canFight}
              onClick={() => {
                if (needsFightConfirm && confirmAction !== 'fight') {
                  setConfirmAction('fight');
                  return;
                }
                setConfirmAction(null);
                onChoice('fight');
              }}
              className={`w-full text-start px-3.5 py-2.5 rounded-xl border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                confirmAction === 'fight'
                  ? 'bg-rose-700/90 border-rose-300 text-white shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                  : 'bg-rose-950/55 hover:bg-rose-900/65 border-rose-500/50 text-rose-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-bold text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <Crosshair className="w-4 h-4 text-rose-300 shrink-0" />
                  {confirmAction === 'fight'
                    ? isAr
                      ? 'تأكيد الاشتباك الدموي (اضغط مجددًا)'
                      : 'CONFIRM DEADLY SHOOTOUT (CLICK AGAIN)'
                    : isAr
                    ? '1. اشتباك مسلح مباشر وسحق الفرقة'
                    : '1. Armed Shootout — Crush Hit Squad'}
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-black/40 border border-rose-400/40">
                  {canFight ? `${ambush.fightWinChance}%` : isAr ? 'بلا مقاتلين' : '0 Fighters'}
                </span>
              </div>
              <p className="text-[10.5px] text-rose-200/80 mt-1 leading-snug">
                {isAr
                  ? `فوز: غنائم كاش + إضعاف قوة العدو النارية وسمعة شرف • خسارة: ${
                      ambush.isLethal
                        ? 'خطر اغتيالك (Game Over) أو نهب فادح!'
                        : 'خسائر رجال ونهب كاش وبضاعة/منشأة.'
                    }`
                  : `Win: Loot cash + cripple enemy Don's FP & gain Honor • Loss: ${
                      ambush.isLethal
                        ? 'Risk of Assassination (Game Over) or heavy losses!'
                        : 'Fighter KIA + cash, cargo & site damage.'
                    }`}
              </p>
            </button>

            <button
              type="button"
              data-ambush-choice="escape"
              onClick={() => {
                setConfirmAction(null);
                onChoice('escape');
              }}
              className="w-full text-start px-3.5 py-2.5 rounded-xl bg-sky-950/45 hover:bg-sky-900/55 border border-sky-500/45 text-sky-100 transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 font-bold text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <Footprints className="w-4 h-4 text-sky-300 shrink-0" />
                  {isAr ? '2. هروب تكتيكي فوري' : '2. Tactical Escape'}
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-black/40 border border-sky-400/40">
                  {ambush.escapeChance}%
                </span>
              </div>
              <p className="text-[10.5px] text-sky-200/80 mt-1 leading-snug">
                {isAr
                  ? `نجاح: تنجو بحياتك مقابل ترك 22% من الكاش القذر و25% من البضاعة • فشل: ${
                      ambush.isLethal
                        ? state.difficulty === 'legendary'
                          ? 'تصفية فورية (المخبأ السري معطّل في الصعوبة الأسطورية)!'
                          : 'تصفية فورية (إلا بمخبأ سري خارج أرض العدو)!'
                        : 'نهب 35% كاش و45% بضاعة وخسائر رجال.'
                    }`
                  : `Success: Escape alive dropping 22% dirty cash & 25% cargo • Fail: ${
                      ambush.isLethal
                        ? state.difficulty === 'legendary'
                          ? 'Lethal execution (Safe House rescue disabled on Legendary)!'
                          : 'Lethal execution (unless Safe House outside hostile turf)!'
                        : '35% cash & 45% cargo looted + casualties.'
                    }`}
              </p>
            </button>

            <button
              type="button"
              data-ambush-choice="pay_tribute"
              disabled={!canAffordTribute}
              onClick={() => {
                setConfirmAction(null);
                onChoice('pay_tribute');
              }}
              className="w-full text-start px-3.5 py-2.5 rounded-xl bg-amber-950/45 hover:bg-amber-900/55 border border-amber-500/45 text-amber-100 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <div className="flex items-center justify-between gap-2 font-bold text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-amber-300 shrink-0" />
                  {isAr
                    ? `3. دفع دية الدم ($${ambush.tributeCost.toLocaleString('en-US')})`
                    : `3. Pay Blood Money ($${ambush.tributeCost.toLocaleString('en-US')})`}
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-black/40 border border-amber-400/40">
                  {isAr ? 'نجاة 100%' : '100% Safe'}
                </span>
              </div>
              <p className="text-[10.5px] text-amber-200/80 mt-1 leading-snug">
                {ambush.tributeEndsWar
                  ? isAr
                    ? 'تدفع المبلغ لخزينة العدو فتنجو فورًا وتُغلق جبهة الحرب بينكما نهائيًا.'
                    : 'Enemy Don pockets the tribute — you survive immediately and end this Blood Feud.'
                  : isAr
                  ? 'تدفع المبلغ لفك الحصار فورًا وحماية منشآتك وبضاعتك بدون إراقة دماء.'
                  : 'Pay off the attackers to lift the siege immediately and keep your assets & cargo intact.'}
              </p>
            </button>

            <button
              type="button"
              data-ambush-choice="bodyguard_cover"
              disabled={!canBodyguardCover}
              onClick={() => {
                if (confirmAction !== 'bodyguard_cover') {
                  setConfirmAction('bodyguard_cover');
                  return;
                }
                setConfirmAction(null);
                onChoice('bodyguard_cover');
              }}
              className={`w-full text-start px-3.5 py-2.5 rounded-xl border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                confirmAction === 'bodyguard_cover'
                  ? 'bg-purple-700/85 border-purple-300 text-white'
                  : 'bg-zinc-900/80 hover:bg-zinc-800/90 border-zinc-700 text-zinc-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-bold text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <UserMinus className="w-4 h-4 text-purple-300 shrink-0" />
                  {confirmAction === 'bodyguard_cover'
                    ? isAr
                      ? `تأكيد التضحية بـ ${ambush.bodyguardCountRequired} مقاتلين (اضغط مجددًا)`
                      : `CONFIRM SACRIFICING ${ambush.bodyguardCountRequired} FIGHTER(S)`
                    : isAr
                    ? `4. تغطية حراس (التضحية بـ ${ambush.bodyguardCountRequired} مقاتلين)`
                    : `4. Bodyguard Cover (Sacrifice ${ambush.bodyguardCountRequired} Fighter${
                        ambush.bodyguardCountRequired > 1 ? 's' : ''
                      })`}
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-black/40 border border-zinc-600">
                  -{ambush.bodyguardLoyaltyHit} {isAr ? 'ولاء' : 'Loy'}
                </span>
              </div>
              <p className="text-[10.5px] text-zinc-400 mt-1 leading-snug">
                {isAr
                  ? 'يشتبك حراسك لتأمين هروبك الكامل بحياتك ومالك وبضاعتك بنسبة 100%.'
                  : 'Your rearguard holds off the hit squad — guaranteed survival with 100% cash & cargo safe.'}
              </p>
            </button>
          </div>
        </div>
      </ModalShell>
    );
  }

  // ==================== MODE B: LIVE WAR ULTIMATUM RESPONSE MODAL ====================
  const noOtherCrisis =
    !state.activeRaid && !state.activeTrial && !state.council?.electionPending;
  if (
    ultimatum &&
    noOtherCrisis &&
    onRespondUltimatum &&
    dismissedUltId !== ultimatum.id
  ) {
    const ultPrev = getUltimatumResponsePreview(state, myActorId);
    const canAffordUlt = ultPrev ? ultPrev.canAffordAccept : totalFunds >= ultimatum.demandCash;
    const daysLeft = Math.max(0, ultimatum.deadlineDay - state.day);
    const dKind = ultPrev?.demandKind || ultimatum.demandKind || 'cash_tribute';
    const demandBadgeAr =
      dKind === 'vassal_release'
        ? `مطلب: فك رعاية (${ultimatum.demandVassalNameAr || 'تابع'})`
        : dKind === 'market_concession'
        ? `مطلب: تنازل سوقي + $${ultimatum.demandCash.toLocaleString('en-US')}`
        : dKind === 'election_pledge'
        ? 'مطلب: تعهد سياسي في المجلس ($0)'
        : `إتاوة نقدية: $${ultimatum.demandCash.toLocaleString('en-US')}`;
    const demandBadgeEn =
      dKind === 'vassal_release'
        ? `Demand: Release Vassal (${ultimatum.demandVassalNameEn || 'Vassal'})`
        : dKind === 'market_concession'
        ? `Demand: Turf Concession + $${ultimatum.demandCash.toLocaleString('en-US')}`
        : dKind === 'election_pledge'
        ? 'Demand: Commission Political Pledge ($0)'
        : `Cash Tribute: $${ultimatum.demandCash.toLocaleString('en-US')}`;

    return (
      <ModalShell
        open={true}
        dismissible={true}
        onClose={() => setDismissedUltId(ultimatum.id)}
        variant="dialog"
        size="md"
        tone="gold"
        eyebrow={isAr ? 'إنذار حرب عاجل // SMART CARTEL ULTIMATUM' : 'WAR ALERT // SMART CARTEL ULTIMATUM'}
        title={
          isAr
            ? `إنذار من الدون ${ultimatum.fromNameAr}!`
            : `WAR ULTIMATUM FROM ${ultimatum.fromNameEn}!`
        }
        subtitle={isAr ? ultimatum.reasonAr : ultimatum.reasonEn}
        icon={<ShieldAlert className="w-6 h-6 animate-pulse text-amber-300" />}
      >
        <div data-mafia-ultimatum-modal="true" data-ultimatum-kind={dKind} className="space-y-3">
          <div className="bg-zinc-900/85 border border-amber-500/35 rounded-lg px-3 py-2 space-y-1 text-[11px] font-mono text-zinc-200">
            <div className="flex flex-wrap justify-between gap-2">
              <strong className="text-amber-300">{isAr ? demandBadgeAr : demandBadgeEn}</strong>
              <span className="text-zinc-400">
                {isAr ? `المهلة: ${daysLeft} يوم` : `Deadline: ${daysLeft}d left`}
              </span>
            </div>
            {ultPrev && (
              <div className="flex flex-wrap justify-between gap-2 text-[10px] text-zinc-400 border-t border-zinc-800 pt-1">
                <span>
                  {isAr
                    ? `ميزان القوة: ${ultPrev.playerFp} FP مقابل ${ultPrev.donFp} FP`
                    : `Power Balance: ${ultPrev.playerFp} FP vs ${ultPrev.donFp} FP`}
                </span>
                {ultPrev.allyCount > 0 && (
                  <span className="text-sky-300 font-bold">
                    {isAr ? `حلفاء دم: ${ultPrev.allyCount}` : `Blood Allies: ${ultPrev.allyCount}`}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-ultimatum-choice="pay"
              disabled={!canAffordUlt}
              onClick={() => onRespondUltimatum('pay')}
              className="px-3 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-zinc-950 font-black text-xs cursor-pointer transition text-start"
            >
              <div>
                {dKind === 'cash_tribute'
                  ? isAr
                    ? `قبول ودفع ($${ultimatum.demandCash.toLocaleString('en-US')})`
                    : `Accept & Pay ($${ultimatum.demandCash.toLocaleString('en-US')})`
                  : isAr
                  ? 'قبول المطلب وتسوية'
                  : 'Accept Demand & Settle'}
              </div>
              <div className="text-[10px] opacity-80 font-mono font-bold">
                {isAr ? 'ضمان عدم اعتداء 12 يومًا (+12 علاقة)' : 'Guaranteed 12d NAP (+12 relation)'}
              </div>
            </button>

            {ultPrev && (
              <button
                type="button"
                data-ultimatum-choice="counter_offer"
                disabled={!ultPrev.canAffordCounter}
                onClick={() => onRespondUltimatum('counter_offer')}
                className="px-3 py-2.5 rounded-xl bg-sky-600/25 hover:bg-sky-600/40 disabled:opacity-35 text-sky-100 border border-sky-400/50 font-bold text-xs cursor-pointer transition text-start"
              >
                <div>
                  {ultPrev.counterAttempted
                    ? isAr
                      ? 'تم رفض العرض المضاد'
                      : 'Counter-Offer Rejected'
                    : isAr
                    ? `عرض مضاد ($${ultPrev.counterOfferCash.toLocaleString('en-US')})`
                    : `Counter-Offer ($${ultPrev.counterOfferCash.toLocaleString('en-US')})`}
                </div>
                <div className="text-[10px] text-sky-300 font-mono">
                  {isAr
                    ? `فرصة قبول الـ AI: ${ultPrev.counterAcceptChancePct}% • 10ي سلام`
                    : `AI Accept Odds: ${ultPrev.counterAcceptChancePct}% • 10d NAP`}
                </div>
              </button>
            )}

            {ultPrev && (
              <button
                type="button"
                data-ultimatum-choice="call_bluff"
                onClick={() => onRespondUltimatum('call_bluff')}
                className="px-3 py-2.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-100 border border-emerald-400/55 font-bold text-xs cursor-pointer transition text-start"
              >
                <div>
                  {isAr ? 'كشف الخدعة / ترهيب' : 'Call Bluff / Intimidate'}
                </div>
                <div className="text-[10px] text-emerald-300 font-mono">
                  {isAr
                    ? `احتمال تراجع العدو: ${ultPrev.bluffBackdownChancePct}% (+35 RP بلا حرب)`
                    : `AI Backdown Odds: ${ultPrev.bluffBackdownChancePct}% (+35 RP, No War)`}
                </div>
              </button>
            )}

            <button
              type="button"
              data-ultimatum-choice="defy"
              onClick={() => onRespondUltimatum('defy')}
              className="px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer transition text-start"
            >
              <div>{isAr ? 'تحدّي وإعلان الحرب' : 'Defy & Declare Open War'}</div>
              <div className="text-[10px] text-rose-100/85 font-mono font-normal">
                {isAr ? 'حرب مفتوحة فورية + حق ثأر شريف' : 'Instant open war + Casus Belli'}
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDismissedUltId(ultimatum.id)}
            className="w-full py-1.5 text-[11px] font-mono text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            {isAr
              ? 'مراجعة أموالي وجيشي أولاً (يمكنك الرد لاحقًا من قسم المافيا)'
              : 'Inspect finances & army first (respond anytime in Mafia Hub)'}
          </button>
        </div>
      </ModalShell>
    );
  }

  return null;
};
