import React, { useState } from 'react';
import { Award, Lock, Sparkles } from 'lucide-react';
import {
  AchievementCategory,
  PROFILE_ACHIEVEMENTS,
  getAchievementCosmeticRewards,
} from '../../data/profileCatalog';
import { GameState, Lang } from '../../engine/types';
import { PlayerProfileState, getAchievementProgress } from '../../utils/profileManager';

interface ProfileAchievementsTabProps {
  lang: Lang;
  profile: PlayerProfileState;
  liveState?: GameState;
  academyCompletedCount?: number;
}

export const ProfileAchievementsTab: React.FC<ProfileAchievementsTabProps> = ({
  lang,
  profile,
  liveState,
  academyCompletedCount = 0,
}) => {
  const isAr = lang === 'ar';
  const [achFilter, setAchFilter] = useState<'all' | AchievementCategory>('all');

  const filteredAchievements =
    achFilter === 'all'
      ? PROFILE_ACHIEVEMENTS
      : PROFILE_ACHIEVEMENTS.filter((a) => a.category === achFilter);

  const unlockedTotal = Object.keys(profile.unlockedAchievements).length;
  const pctTotal = Math.round((unlockedTotal / Math.max(1, PROFILE_ACHIEVEMENTS.length)) * 100);

  return (
    <div data-profile-panel="achievements" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', ar: 'الكل', en: 'All' },
              { id: 'economy', ar: 'الاقتصاد', en: 'Economy' },
              { id: 'law', ar: 'القانون والشبح', en: 'Law & Ghost' },
              { id: 'mafia', ar: 'المافيا', en: 'Mafia' },
              { id: 'ironman', ar: 'أيرون مان', en: 'Ironman' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setAchFilter(cat.id)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                achFilter === cat.id
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {isAr ? cat.ar : cat.en}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-mono text-zinc-400">
          {unlockedTotal}/{PROFILE_ACHIEVEMENTS.length} ({pctTotal}%) •{' '}
          {isAr ? 'جاهز لـ Steam وPlay Games' : 'Steam & Play Games Ready'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {filteredAchievements.map((ach) => {
          const unlockRec = profile.unlockedAchievements[ach.id];
          const isUnlocked = Boolean(unlockRec);
          const rewards = getAchievementCosmeticRewards(ach.id);
          const progress = !isUnlocked
            ? getAchievementProgress(ach.id, liveState, academyCompletedCount)
            : null;
          return (
            <div
              key={ach.id}
              data-achievement-id={ach.id}
              className={`rounded-xl border p-3 flex items-start gap-3 ${
                isUnlocked
                  ? 'bg-emerald-950/30 border-emerald-500/45'
                  : 'bg-zinc-900/60 border-white/[0.06] opacity-85'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                  isUnlocked
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                }`}
              >
                {isUnlocked ? <Award className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-zinc-100 text-xs">
                    {isAr ? ach.titleAr : ach.titleEn}
                  </span>
                  <span className="font-mono text-[10px] text-amber-300 shrink-0">
                    +{ach.xpReward} XP
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug">
                  {isAr ? ach.descAr : ach.descEn}
                </p>

                {isUnlocked && unlockRec && (
                  <div className="text-[10px] font-mono text-emerald-300/90">
                    {isAr ? `مفتوح في اليوم ${unlockRec.runDay}` : `Unlocked on Day ${unlockRec.runDay}`}
                  </div>
                )}

                {progress && (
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
    </div>
  );
};
