import React, { useState } from 'react';
import { Award, EyeOff, Lock, Search, Sparkles, Trophy } from 'lucide-react';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_RARITY_META,
  AchievementCategory,
  AchievementRarity,
  PROFILE_ACHIEVEMENTS,
  getAchievementCosmeticRewards,
} from '../../data/profileCatalog';
import { GameState, Lang } from '../../engine/types';
import { PlayerProfileState, getAchievementProgress } from '../../utils/profileManager';
import { isPlayGamesAvailable, openPlayGamesAchievements } from '../../utils/playGamesBridge';

interface ProfileAchievementsTabProps {
  lang: Lang;
  profile: PlayerProfileState;
  liveState?: GameState;
  academyCompletedCount?: number;
}

type StatusFilter = 'all' | 'closest' | 'unlocked' | 'locked';

export const ProfileAchievementsTab: React.FC<ProfileAchievementsTabProps> = ({
  lang,
  profile,
  liveState,
  academyCompletedCount = 0,
}) => {
  const isAr = lang === 'ar';
  const [catFilter, setCatFilter] = useState<'all' | AchievementCategory>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | AchievementRarity>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [rewardOnly, setRewardOnly] = useState(false);

  const unlockedMap = profile.unlockedAchievements;
  const totalCount = PROFILE_ACHIEVEMENTS.length;
  let unlockedTotal = 0;
  let earnedXpTotal = 0;
  let maxXpTotal = 0;
  const rarityCounts: Record<AchievementRarity, { unlocked: number; total: number }> = {
    bronze: { unlocked: 0, total: 0 },
    silver: { unlocked: 0, total: 0 },
    gold: { unlocked: 0, total: 0 },
    mythic: { unlocked: 0, total: 0 },
  };

  const enriched: Array<{
    ach: (typeof PROFILE_ACHIEVEMENTS)[number];
    unlockRec: (typeof unlockedMap)[string] | undefined;
    isUnlocked: boolean;
    progress: ReturnType<typeof getAchievementProgress>;
  }> = [];

  for (const ach of PROFILE_ACHIEVEMENTS) {
    const unlockRec = unlockedMap[ach.id];
    const isUnlocked = Boolean(unlockRec);
    maxXpTotal += ach.xpReward;
    rarityCounts[ach.rarity].total += 1;
    if (isUnlocked) {
      unlockedTotal += 1;
      earnedXpTotal += ach.xpReward;
      rarityCounts[ach.rarity].unlocked += 1;
    }
    const progress = !isUnlocked
      ? getAchievementProgress(ach.id, liveState, academyCompletedCount, 'player', profile.career)
      : null;
    enriched.push({ ach, unlockRec, isUnlocked, progress });
  }

  const pctTotal = Math.round((unlockedTotal / Math.max(1, totalCount)) * 100);
  const q = searchQuery.trim().toLowerCase();

  let filtered = enriched.filter(({ ach, isUnlocked }) => {
    if (catFilter !== 'all' && ach.category !== catFilter) return false;
    if (rarityFilter !== 'all' && ach.rarity !== rarityFilter) return false;
    if (statusFilter === 'unlocked' && !isUnlocked) return false;
    if ((statusFilter === 'locked' || statusFilter === 'closest') && isUnlocked) return false;
    if (rewardOnly && getAchievementCosmeticRewards(ach.id).length === 0) return false;
    if (q) {
      // Never leak locked secret achievement text via search!
      if (ach.secret && !isUnlocked) {
        return 'secret ??? سري سرّي'.includes(q);
      }
      const hay = `${ach.titleAr} ${ach.titleEn} ${ach.descAr} ${ach.descEn}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (statusFilter === 'closest') {
    filtered = [...filtered].sort((a, b) => (b.progress?.pct ?? -1) - (a.progress?.pct ?? -1));
  }

  return (
    <div data-profile-panel="achievements" className="space-y-3.5">
      {/* 100-Achievement Mastery Overview & Rarity Summary */}
      <div
        data-achievements-overview="true"
        className="rounded-2xl border border-amber-500/25 bg-zinc-900/75 p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold text-xs text-zinc-100">
              {isAr
                ? `سجل الإنجازات الشامل: ${unlockedTotal} / ${totalCount} (${pctTotal}%)`
                : `Empire Achievements: ${unlockedTotal} / ${totalCount} (${pctTotal}%)`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
            <span className="text-amber-300 font-bold">
              {earnedXpTotal.toLocaleString('en-US')} / {maxXpTotal.toLocaleString('en-US')} XP
            </span>
            <span className="text-zinc-500">•</span>
            {isPlayGamesAvailable() ? (
              <button
                type="button"
                data-play-games-achievements-btn="true"
                onClick={() => void openPlayGamesAchievements()}
                className="px-2 py-0.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 font-bold cursor-pointer transition"
              >
                {isAr ? 'إنجازات Google Play' : 'Google Play Achievements'}
              </button>
            ) : (
              <span className="text-zinc-400">
                {isAr ? 'جاهز لـ Steam وPlay Games' : 'Steam & Play Games Ready'}
              </span>
            )}
          </div>
        </div>

        <div className="h-2 rounded-full bg-zinc-950 border border-white/[0.08] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-emerald-400 to-fuchsia-400 transition-all duration-300"
            style={{ width: `${pctTotal}%` }}
          />
        </div>

        {/* Rarity Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5" data-rarity-filters="true">
          <button
            type="button"
            onClick={() => setRarityFilter('all')}
            className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold cursor-pointer transition ${
              rarityFilter === 'all'
                ? 'bg-zinc-100/15 border-zinc-300/60 text-zinc-100'
                : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isAr ? 'كل الندرات' : 'All Rarities'}
          </button>
          {(['bronze', 'silver', 'gold', 'mythic'] as const).map((rar) => {
            const meta = ACHIEVEMENT_RARITY_META[rar];
            const stat = rarityCounts[rar];
            const active = rarityFilter === rar;
            return (
              <button
                key={rar}
                type="button"
                data-rarity-filter={rar}
                onClick={() => setRarityFilter((prev) => (prev === rar ? 'all' : rar))}
                className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold cursor-pointer transition ${
                  active ? meta.badgeClass : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {isAr ? meta.labelAr : meta.labelEn} {stat.unlocked}/{stat.total}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Pills (8 Axes + All) */}
      <div className="flex flex-wrap gap-1.5" data-achievement-categories="true">
        {ACHIEVEMENT_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            data-ach-cat={cat.id}
            onClick={() => setCatFilter(cat.id)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
              catFilter === cat.id
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {isAr ? cat.ar : cat.en}
          </button>
        ))}
      </div>

      {/* Status Filter + Instant Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" data-achievement-status-filters="true">
          {(
            [
              { id: 'all', ar: 'الكل', en: 'All' },
              { id: 'closest', ar: 'الأقرب للفتح', en: 'Closest' },
              { id: 'unlocked', ar: 'المفتوحة', en: 'Unlocked' },
              { id: 'locked', ar: 'المقفلة', en: 'Locked' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${
                statusFilter === st.id
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {isAr ? st.ar : st.en}
            </button>
          ))}
          <button
            type="button"
            data-ach-reward-only="true"
            onClick={() => setRewardOnly((p) => !p)}
            className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition inline-flex items-center gap-1 ${
              rewardOnly
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-2.5 h-2.5" />
            <span>{isAr ? 'بمكافأة إكسسوار' : 'With Rewards'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl bg-zinc-950 border border-zinc-800 px-2.5 sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <input
            type="text"
            data-achievement-search="true"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isAr ? `ابحث في ${totalCount} إنجاز...` : `Search ${totalCount} achievements...`}
            className="w-full min-h-[34px] bg-transparent text-xs text-zinc-100 outline-none placeholder:text-zinc-500"
          />
        </div>
      </div>

      {/* Scrollable Achievement Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/[0.07] bg-zinc-900/50 p-6 text-center text-zinc-400 text-xs">
          {isAr ? 'لا توجد إنجازات مطابقة لمعايير التصفية الحالية.' : 'No achievements match the current filters.'}
        </div>
      ) : (
        <div className="max-h-[440px] overflow-y-auto overscroll-contain pe-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filtered.map(({ ach, unlockRec, isUnlocked, progress }) => {
            const rarityMeta = ACHIEVEMENT_RARITY_META[ach.rarity];
            const isHiddenSecret = Boolean(ach.secret && !isUnlocked);
            const rewards = getAchievementCosmeticRewards(ach.id);
            return (
              <div
                key={ach.id}
                data-achievement-id={ach.id}
                data-achievement-rarity={ach.rarity}
                data-achievement-secret={isHiddenSecret ? 'hidden' : 'visible'}
                className={`rounded-xl border p-3 flex items-start gap-3 ${
                  isUnlocked
                    ? rarityMeta.cardUnlockedClass
                    : isHiddenSecret
                    ? 'bg-zinc-950/80 border-amber-500/20 opacity-90'
                    : 'bg-zinc-900/60 border-white/[0.06] opacity-85'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                    isUnlocked
                      ? rarityMeta.iconUnlockedClass
                      : isHiddenSecret
                      ? 'bg-amber-950/40 border-amber-500/35 text-amber-400'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                  }`}
                >
                  {isUnlocked ? (
                    <Award className="w-4 h-4" />
                  ) : isHiddenSecret ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-zinc-100 text-xs leading-snug">
                      {isHiddenSecret
                        ? isAr
                          ? 'إنجاز سرّي ???'
                          : 'Secret Achievement ???'
                        : isAr
                        ? ach.titleAr
                        : ach.titleEn}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${rarityMeta.badgeClass}`}
                      >
                        {isAr ? rarityMeta.labelAr : rarityMeta.labelEn}
                      </span>
                      <span className="font-mono text-[10px] text-amber-300">
                        +{ach.xpReward} XP
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    {isHiddenSecret
                      ? isAr
                        ? 'تحدٍ مخفي — اكتشف شرط فتحه أثناء اللعب النظيف في العالم السفلي.'
                        : 'Hidden challenge — discover its unlock condition during a clean run.'
                      : isAr
                      ? ach.descAr
                      : ach.descEn}
                  </p>

                  {isUnlocked && unlockRec && (
                    <div className="text-[10px] font-mono text-emerald-300/90">
                      {isAr
                        ? `مفتوح في اليوم ${unlockRec.runDay}`
                        : `Unlocked on Day ${unlockRec.runDay}`}
                    </div>
                  )}

                  {progress && !isHiddenSecret && (
                    <div className="space-y-1 pt-0.5" data-achievement-progress={ach.id}>
                      <div className="flex items-center justify-between text-[9px] font-mono text-zinc-400">
                        <span>{isAr ? progress.labelAr : progress.labelEn}</span>
                        <span>{progress.pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-950 border border-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400/80"
                          style={{ width: `${progress.pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {rewards.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {rewards.map((rw, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200"
                        >
                          <Sparkles className="w-2.5 h-2.5 shrink-0" />
                          <span>{isAr ? rw.labelAr : rw.labelEn}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
