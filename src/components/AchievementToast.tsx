import React from 'react';
import { Award, Sparkles, X } from 'lucide-react';
import { ACHIEVEMENT_RARITY_META, ProfileAchievementDef } from '../data/profileCatalog';
import { Lang } from '../engine/types';
import { OverlayPortal } from './ui/OverlayPortal';

interface AchievementToastProps {
  achievement: ProfileAchievementDef | null;
  queueRemaining?: number;
  lang: Lang;
  onOpenAchievements: () => void;
  onDismiss: () => void;
}

export const AchievementToast: React.FC<AchievementToastProps> = React.memo(
  ({ achievement, queueRemaining = 0, lang, onOpenAchievements, onDismiss }) => {
    if (!achievement) return null;
    const isAr = lang === 'ar';
    const rarityMeta = ACHIEVEMENT_RARITY_META[achievement.rarity] || ACHIEVEMENT_RARITY_META.gold;

    return (
      <OverlayPortal>
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          role="status"
          aria-live="polite"
          data-achievement-toast={achievement.id}
          data-achievement-rarity={achievement.rarity}
          className="fixed bottom-20 lg:bottom-6 inset-x-3 sm:inset-x-auto sm:end-5 z-[76] flex justify-center sm:justify-end pointer-events-none"
        >
          <div
            className={`bl-slide-up pointer-events-auto max-w-sm w-full sm:w-auto rounded-2xl border backdrop-blur-xl shadow-[0_14px_40px_rgba(0,0,0,0.78)] px-3.5 py-2.5 flex items-center gap-3 text-amber-100 ${
              achievement.rarity === 'mythic'
                ? 'border-fuchsia-400/70 bg-gradient-to-r from-zinc-950/95 via-fuchsia-950/90 to-zinc-950/95'
                : 'border-amber-400/60 bg-gradient-to-r from-zinc-950/95 via-amber-950/90 to-zinc-950/95'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onOpenAchievements();
                onDismiss();
              }}
              className="flex items-center gap-2.5 text-start min-w-0 flex-1 cursor-pointer"
            >
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(245,158,11,0.3)] ${rarityMeta.iconUnlockedClass}`}
              >
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-black uppercase tracking-wider text-amber-300">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>{isAr ? 'إنجاز جديد مفتوح!' : 'Achievement Unlocked!'}</span>
                  <span className={`px-1.5 py-0.2 rounded border text-[9px] ${rarityMeta.badgeClass}`}>
                    {isAr ? rarityMeta.labelAr : rarityMeta.labelEn}
                  </span>
                  <span className="text-emerald-300">+{achievement.xpReward} XP</span>
                </div>
                <div className="font-display font-black text-xs text-zinc-50 truncate">
                  {isAr ? achievement.titleAr : achievement.titleEn}
                </div>
                <div className="text-[10px] text-zinc-300/85 truncate">
                  {queueRemaining > 0
                    ? isAr
                      ? `اضغط للعرض • +${queueRemaining} إنجاز آخر في الانتظار`
                      : `Tap to view • +${queueRemaining} more unlocked`
                    : isAr
                    ? 'اضغط لعرضه في ملف الزعيم'
                    : 'Tap to view in Boss Profile'}
                </div>
              </div>
            </button>
            <button
              type="button"
              aria-label={isAr ? 'إغلاق إشعار الإنجاز' : 'Dismiss achievement'}
              onClick={onDismiss}
              className="w-7 h-7 rounded-lg bg-black/30 hover:bg-black/50 text-amber-200/80 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </OverlayPortal>
    );
  }
);
