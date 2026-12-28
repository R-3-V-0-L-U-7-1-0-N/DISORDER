import React, { useState } from 'react';
import { Calendar, Trophy } from 'lucide-react';
import { CITY_MAP } from '../../data/cities';
import { DIFFICULTY_CONFIGS } from '../../data/difficulty';
import { Lang } from '../../engine/types';
import { formatMoney } from '../../utils/format';
import {
  PROFILE_AVATARS,
  PROFILE_BADGES,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  PROFILE_NAME_STYLES,
  PROFILE_TITLES,
  isBadgeUnlocked,
  isCosmeticUnlocked,
  isNameStyleUnlocked,
} from '../../data/profileCatalog';
import { PlayerProfileState, computeCareerLevel } from '../../utils/profileManager';
import { getEffectiveCosmeticSkus, normalizeWalletState } from '../../utils/walletManager';
import { isPlayGamesAvailable, openPlayGamesLeaderboards } from '../../utils/playGamesBridge';

interface ProfileCareerTabProps {
  lang: Lang;
  profile: PlayerProfileState;
}

type HofFilter = 'all' | 'tycoon' | 'domination' | 'ironman';

export const ProfileCareerTab: React.FC<ProfileCareerTabProps> = ({ lang, profile }) => {
  const isAr = lang === 'ar';
  const [hofFilter, setHofFilter] = useState<HofFilter>('all');
  const careerLvl = computeCareerLevel(profile.career.careerXp);
  const winRatePct =
    profile.career.runsPlayed > 0
      ? Math.round((profile.career.runsWon / profile.career.runsPlayed) * 100)
      : 0;
  const totalDays = profile.career.totalDaysPlayed ?? 0;
  const wallet = normalizeWalletState(profile.wallet ?? profile.preferences?.wallet);
  const effectiveSkus = getEffectiveCosmeticSkus(profile.entitlements, wallet);
  const collStats = [
    {
      ar: 'الخلفيات',
      en: 'Banners',
      owned: PROFILE_BANNERS.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length,
      total: PROFILE_BANNERS.length,
    },
    {
      ar: 'الصور',
      en: 'Portraits',
      owned: PROFILE_AVATARS.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length,
      total: PROFILE_AVATARS.length,
    },
    {
      ar: 'الإطارات',
      en: 'Frames',
      owned: PROFILE_FRAMES.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length,
      total: PROFILE_FRAMES.length,
    },
    {
      ar: 'الألقاب',
      en: 'Titles',
      owned: PROFILE_TITLES.filter((x) => isCosmeticUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length,
      total: PROFILE_TITLES.length,
    },
    {
      ar: 'خطوط الاسم',
      en: 'Name Styles',
      owned: PROFILE_NAME_STYLES.filter((x) => isNameStyleUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length,
      total: PROFILE_NAME_STYLES.length,
    },
    {
      ar: 'الشارات',
      en: 'Badges',
      owned: PROFILE_BADGES.filter((x) => isBadgeUnlocked(x, profile.unlockedAchievements, profile.entitlements, effectiveSkus)).length,
      total: PROFILE_BADGES.length,
    },
  ];

  const filteredHof = profile.hallOfFame.filter((run) => {
    if (hofFilter === 'all') return true;
    if (hofFilter === 'ironman') return run.pureIronman;
    return run.gameMode === hofFilter;
  });

  const formatDate = (ts: number) => {
    if (!ts || !Number.isFinite(ts)) return '';
    try {
      return new Date(ts).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div data-profile-panel="career" className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-3">
          <div className="text-[10px] text-zinc-400">{isAr ? 'أعلى صافي ثروة' : 'All-Time Peak NW'}</div>
          <div className="font-mono font-black text-base text-sky-300 mt-0.5">
            {formatMoney(profile.career.peakNetWorth)}
          </div>
          <div className="text-[10px] text-zinc-500">
            {isAr
              ? CITY_MAP[profile.career.peakNetWorthCityId]?.nameAr || 'البرونكس'
              : CITY_MAP[profile.career.peakNetWorthCityId]?.nameEn || 'The Bronx'}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-3">
          <div className="text-[10px] text-zinc-400">{isAr ? 'أعلى رتبة ومدة بقاء' : 'Highest Rank & Streak'}</div>
          <div className="font-mono font-black text-base text-amber-300 mt-0.5">
            R{profile.career.highestRank} • {profile.career.longestDaysSurvived}d
          </div>
          <div className="text-[10px] text-zinc-500">
            {isAr ? 'الحد الأقصى R10' : 'Max Rank R10'}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-3">
          <div className="text-[10px] text-zinc-400">{isAr ? 'الجولات / الانتصارات' : 'Runs / Victories'}</div>
          <div className="font-mono font-black text-base text-zinc-100 mt-0.5">
            {profile.career.runsPlayed} / {profile.career.runsWon}
          </div>
          <div className="text-[10px] text-emerald-400 font-mono">
            {isAr ? `نسبة الفوز ${winRatePct}%` : `${winRatePct}% Win Rate`}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-3">
          <div className="text-[10px] text-zinc-400">{isAr ? 'إجمالي أيام اللعب' : 'Total Days Played'}</div>
          <div className="font-mono font-black text-base text-zinc-100 mt-0.5">
            {totalDays.toLocaleString('en-US')}d
          </div>
          <div className="text-[10px] text-zinc-500">
            {isAr ? 'عبر كل الجولات المكتملة' : 'Across finished runs'}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-3">
          <div className="text-[10px] text-zinc-400">{isAr ? 'انتصارات أيرون مان صافي' : 'Pure Ironman Wins'}</div>
          <div className="font-mono font-black text-base text-emerald-400 mt-0.5">
            {profile.career.pureIronmanRuns}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-3">
          <div className="text-[10px] text-zinc-400">{isAr ? 'فوز بعرش العرّاب' : 'Godfather Terms'}</div>
          <div className="font-mono font-black text-base text-amber-200 mt-0.5">
            {profile.career.godfatherWins}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-3 col-span-2">
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span>{isAr ? 'المستوى والخبرة الدائمة' : 'Career Level & Lifetime XP'}</span>
            <span className="font-mono text-purple-300 font-bold">
              Lv.{careerLvl.level} ({profile.career.careerXp.toLocaleString('en-US')} XP)
            </span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-zinc-950 border border-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-500 via-fuchsia-400 to-amber-300"
              style={{ width: `${careerLvl.progressPct}%` }}
            />
          </div>
          <div className="text-[10px] font-mono text-zinc-500 mt-1">
            {careerLvl.currentLevelXp} / {careerLvl.nextLevelXp} XP {isAr ? 'للمستوى التالي' : 'to next level'}
          </div>
        </div>
      </div>

      {/* v6.4.0 Wardrobe Collection Mastery Summary */}
      <div
        data-career-collection-mastery="true"
        className="rounded-2xl border border-amber-500/20 bg-zinc-900/65 p-3.5 space-y-2"
      >
        <div className="flex items-center justify-between text-[11px] font-bold text-amber-200">
          <span>{isAr ? 'خزانة الإكسسوارات والهيبة (Wardrobe Mastery)' : 'Prestige Wardrobe Collection'}</span>
          <span className="font-mono text-zinc-400">
            {collStats.reduce((s, c) => s + c.owned, 0)} / {collStats.reduce((s, c) => s + c.total, 0)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 font-mono text-[10px]">
          {collStats.map((c) => (
            <div key={c.en} className="rounded-lg bg-zinc-950/80 border border-white/[0.06] px-2 py-1.5 text-center">
              <div className="text-zinc-400 font-sans text-[9.5px]">{isAr ? c.ar : c.en}</div>
              <div className="font-bold text-zinc-100 mt-0.5">
                {c.owned}/{c.total}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Hall of Fame with Mode & Ironman Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>{isAr ? 'قاعة المشاهير (أفضل 10 جولات نظيفة)' : 'Hall of Fame (Top 10 Clean Runs)'}</span>
            </h3>
            {isPlayGamesAvailable() && (
              <button
                type="button"
                data-play-games-leaderboards-btn="true"
                onClick={() => void openPlayGamesLeaderboards()}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 font-bold text-[10px] cursor-pointer transition"
              >
                {isAr ? 'متصدرو Google Play' : 'Google Play Leaderboards'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1" data-hof-filters="true">
            {(
              [
                { id: 'all', ar: 'الكل', en: 'All' },
                { id: 'tycoon', ar: 'Tycoon', en: 'Tycoon' },
                { id: 'domination', ar: 'حرب الكارتيلات', en: 'Cartel War' },
                { id: 'ironman', ar: 'Ironman', en: 'Pure Ironman' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setHofFilter(f.id)}
                className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                  hofFilter === f.id
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {isAr ? f.ar : f.en}
              </button>
            ))}
          </div>
        </div>

        {filteredHof.length === 0 ? (
          <div className="rounded-xl border border-white/[0.07] bg-zinc-900/50 p-5 text-center text-zinc-400 text-xs">
            {profile.hallOfFame.length === 0
              ? isAr
                ? 'أنهِ أول جولة نظيفة (بدون Sandbox) ليتم تخليد اسمك وثروتك هنا في قاعة المشاهير!'
                : 'Complete your first non-sandbox run to immortalize your empire in the Hall of Fame!'
              : isAr
              ? 'لا توجد جولات مطابقة لهذا الفلتر بعد.'
              : 'No Hall of Fame runs match this filter yet.'}
          </div>
        ) : (
          <div className="space-y-1.5">
            {filteredHof.map((run, idx) => {
              const cityObj = CITY_MAP[run.cityId];
              const diffCfg = DIFFICULTY_CONFIGS[run.difficulty] || DIFFICULTY_CONFIGS.medium;
              const dateStr = formatDate(run.recordedAt);
              return (
                <div
                  key={run.id}
                  data-hof-entry={run.id}
                  className="rounded-xl border border-white/[0.08] bg-zinc-900/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-black text-amber-300 w-5">#{idx + 1}</span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-bold text-zinc-100 flex items-center gap-1.5 flex-wrap">
                        <span>{run.characterName}</span>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                            run.victory
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {run.victory ? (isAr ? 'نصر' : 'VICTORY') : isAr ? 'انتهت' : 'ENDED'}
                        </span>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
                            run.gameMode === 'domination'
                              ? 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                              : 'bg-sky-950/70 border-sky-500/40 text-sky-200'
                          }`}
                        >
                          {run.gameMode === 'domination'
                            ? isAr
                              ? 'حرب الكارتيلات'
                              : 'CARTEL WAR'
                            : 'TYCOON'}
                        </span>
                        {run.pureIronman && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-500/50 text-emerald-300">
                            PURE IRONMAN
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 flex flex-wrap items-center gap-x-1.5">
                        <span>
                          {isAr
                            ? `يوم ${run.day} • R${run.rank} • ${diffCfg.nameAr.split(' ')[0]} • ${run.durationMode}`
                            : `Day ${run.day} • R${run.rank} • ${diffCfg.nameEn} • ${run.durationMode}`}
                        </span>
                        {cityObj && (
                          <span>• {isAr ? cityObj.nameAr : cityObj.nameEn}</span>
                        )}
                        {dateStr && (
                          <span className="inline-flex items-center gap-0.5 text-zinc-500">
                            • <Calendar className="w-2.5 h-2.5" /> {dateStr}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono font-black text-sm text-sky-300">
                    {formatMoney(run.netWorth)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
