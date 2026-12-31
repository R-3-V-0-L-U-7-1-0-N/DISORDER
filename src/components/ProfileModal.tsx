import React, { useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { PROFILE_ACHIEVEMENTS, hasAdminAccess } from '../data/profileCatalog';
import { GameState, Lang } from '../engine/types';
import type { CloudProfileController } from '../hooks/useCloudProfile';
import { isDeleteConfirmationValid } from '../utils/cloudProfileService';
import {
  PlayerProfileState,
  computeCareerLevel,
  getDisplayHandle,
} from '../utils/profileManager';
import { ProfileAccountTab } from './profile/ProfileAccountTab';
import { ProfileAchievementsTab } from './profile/ProfileAchievementsTab';
import { ProfileCareerTab } from './profile/ProfileCareerTab';
import { ProfileIdentityTab } from './profile/ProfileIdentityTab';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileBadgesRow } from './ProfileBadgesRow';
import { ModalShell, OverlayPortal } from './ui';

export type ProfileModalTab = 'identity' | 'career' | 'achievements' | 'account';

interface ProfileModalProps {
  open: boolean;
  lang: Lang;
  profile: PlayerProfileState;
  initialTab?: ProfileModalTab;
  cloudAuth?: CloudProfileController;
  liveState?: GameState;
  academyCompletedCount?: number;
  onClose: () => void;
  onUpdateProfile: (updater: (prev: PlayerProfileState) => PlayerProfileState) => void;
  onDeleteLocalProfile: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  lang,
  profile,
  initialTab = 'identity',
  cloudAuth,
  liveState,
  academyCompletedCount = 0,
  onClose,
  onUpdateProfile,
  onDeleteLocalProfile,
}) => {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<ProfileModalTab>(initialTab);
  const [charNameInput, setCharNameInput] = useState(profile.characterName);
  const [accountNotice, setAccountNotice] = useState('');
  const [accountNoticeTone, setAccountNoticeTone] = useState<'info' | 'success' | 'error'>('info');

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  if (!open) return null;

  const isCloudConfigured = Boolean(cloudAuth?.configured);
  const isAdmin = hasAdminAccess(profile.entitlements);
  const careerLvl = computeCareerLevel(profile.career.careerXp);
  const unlockedCount = Object.keys(profile.unlockedAchievements).length;
  const deleteConfirmMatched = isDeleteConfirmationValid(deleteConfirmText);

  const setNotice = (msg: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setAccountNotice(msg);
    setAccountNoticeTone(tone);
  };

  const handleConfirmAccountDelete = async () => {
    if (!isDeleteConfirmationValid(deleteConfirmText) || deleteBusy) return;
    setDeleteBusy(true);
    if (cloudAuth && isCloudConfigured) {
      const res = await cloudAuth.deleteAccount();
      setDeleteBusy(false);
      if (!res.ok) {
        setNotice(
          isAr
            ? `تعذر حذف الحساب السحابي: ${res.error || 'خطأ غير معروف'}`
            : `Failed to delete cloud account: ${res.error || 'Unknown error'}`,
          'error'
        );
        return;
      }
    } else {
      onDeleteLocalProfile();
      setDeleteBusy(false);
    }

    setDeleteModalOpen(false);
    setDeleteConfirmText('');
    setCharNameInput('The Boss');
    setNotice(
      isAr
        ? 'تم حذف الحساب وجميع بياناته نهائيًا وإعادة التعيين.'
        : 'Account and all associated data permanently deleted.',
      'success'
    );
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      lang={lang}
      size="xl"
      tone="gold"
      eyebrow={isAr ? 'ملف الزعيم // الهوية والسجل المهني' : 'BOSS PROFILE // IDENTITY & CAREER'}
      title={isAr ? `ملف الزعيم: ${profile.characterName}` : `Boss Profile: ${profile.characterName}`}
      subtitle={
        isAr
          ? `${getDisplayHandle(profile)}${isAdmin ? ' • ADMIN' : ''} • المستوى ${careerLvl.level} • ${unlockedCount}/${PROFILE_ACHIEVEMENTS.length} إنجاز`
          : `${getDisplayHandle(profile)}${isAdmin ? ' • ADMIN' : ''} • Career Lv.${careerLvl.level} • ${unlockedCount}/${PROFILE_ACHIEVEMENTS.length} Achievements`
      }
      icon={
        <ProfileAvatar
          avatarId={profile.avatarId}
          frameId={profile.frameId}
          size="sm"
          className="!w-10 !h-10"
        />
      }
      headerExtra={
        <div className="space-y-1">
          {(profile.badgeIds?.length ?? 0) > 0 && (
            <div className="px-4 pt-2 flex items-center gap-1.5">
              <ProfileBadgesRow badgeIds={profile.badgeIds} lang={lang} size="xs" />
            </div>
          )}
        <div
          data-profile-tabs="true"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 px-4 py-2 text-[11px] font-bold"
        >
          {(
            [
              { id: 'identity', ar: 'الهوية', en: 'Identity' },
              { id: 'career', ar: 'المسيرة والمشاهير', en: 'Career & Hall of Fame' },
              {
                id: 'achievements',
                ar: `الإنجازات (${unlockedCount}/${PROFILE_ACHIEVEMENTS.length})`,
                en: `Achievements (${unlockedCount}/${PROFILE_ACHIEVEMENTS.length})`,
              },
              { id: 'account', ar: 'الحساب و @Username', en: 'Account & @Username' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${
                activeTab === t.id
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {isAr ? t.ar : t.en}
            </button>
          ))}
        </div>
        </div>
      }
      bodyClassName="p-4 sm:p-5 space-y-5 text-xs"
    >
      {activeTab === 'identity' && (
        <ProfileIdentityTab
          lang={lang}
          profile={profile}
          cloudAuth={cloudAuth}
          charNameInput={charNameInput}
          onCharNameInputChange={setCharNameInput}
          onUpdateProfile={onUpdateProfile}
        />
      )}

      {activeTab === 'career' && <ProfileCareerTab lang={lang} profile={profile} />}

      {activeTab === 'achievements' && (
        <ProfileAchievementsTab
          lang={lang}
          profile={profile}
          liveState={liveState}
          academyCompletedCount={academyCompletedCount}
        />
      )}

      {activeTab === 'account' && (
        <ProfileAccountTab
          lang={lang}
          profile={profile}
          cloudAuth={cloudAuth}
          onUpdateProfile={onUpdateProfile}
          onSyncCharNameAfterImport={setCharNameInput}
          onOpenDeleteModal={() => {
            setDeleteConfirmText('');
            setDeleteModalOpen(true);
          }}
          accountNotice={accountNotice}
          accountNoticeTone={accountNoticeTone}
          onSetAccountNotice={setNotice}
        />
      )}

      {/* ==================== MANDATORY "delete" CONFIRMATION MODAL ==================== */}
      {deleteModalOpen && (
        <OverlayPortal>
        <div
          data-delete-confirm-modal="true"
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-black/80 backdrop-blur-sm p-3 sm:p-4"
        >
          <div className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain my-auto rounded-2xl border border-rose-500/55 bg-zinc-950 p-4 sm:p-5 shadow-2xl space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-rose-300">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/50 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                </div>
                <div>
                  <h4 className="font-display font-black text-sm text-rose-200">
                    {isAr ? 'تحذير: حذف الحساب نهائيًا' : 'Warning: Permanent Account Deletion'}
                  </h4>
                  <p className="text-[11px] text-zinc-400">
                    {isAr ? 'لا يمكن التراجع عن هذا الإجراء مطلقًا.' : 'This action cannot be undone.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteModalOpen(false);
                  setDeleteConfirmText('');
                }}
                className="text-zinc-400 hover:text-zinc-200 cursor-pointer p-1"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-rose-950/30 border border-rose-500/30 p-3 text-[11px] text-zinc-300 space-y-1 leading-relaxed">
              <div>• {isAr ? 'مسح البروفايل السحابي والمحلي بالكامل.' : 'Erases both your Cloud and Local Boss Profile.'}</div>
              <div>• {isAr ? 'تحرير معرّفك الفريد (@Username) فورًا.' : 'Immediately releases your unique @Username.'}</div>
              <div>• {isAr ? 'حذف الإنجازات، السجل المهني، وقاعة المشاهير.' : 'Deletes Achievements, Lifetime Career & Hall of Fame.'}</div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bl-delete-confirm-input"
                className="block text-xs font-bold text-zinc-200"
              >
                {isAr ? (
                  <>
                    للتأكيد، اكتب كلمة <span className="font-mono text-rose-400">delete</span> في الخانة التالية:
                  </>
                ) : (
                  <>
                    Type <span className="font-mono text-rose-400">delete</span> below to unlock confirmation:
                  </>
                )}
              </label>
              <input
                id="bl-delete-confirm-input"
                data-delete-confirm-input="true"
                type="text"
                autoComplete="off"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="delete"
                className="w-full min-h-[40px] rounded-xl bg-zinc-900 border border-rose-500/45 px-3 text-sm font-mono text-zinc-100 outline-none focus:border-rose-400"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                data-cancel-delete-profile="true"
                onClick={() => {
                  setDeleteModalOpen(false);
                  setDeleteConfirmText('');
                }}
                className="flex-1 min-h-[40px] rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer transition"
              >
                {isAr ? 'إلغاء (Cancel)' : 'Cancel'}
              </button>
              <button
                type="button"
                data-confirm-delete-profile="true"
                disabled={!deleteConfirmMatched || deleteBusy}
                onClick={() => void handleConfirmAccountDelete()}
                className={`flex-1 min-h-[40px] rounded-xl font-black text-xs inline-flex items-center justify-center gap-1.5 transition ${
                  deleteConfirmMatched && !deleteBusy
                    ? 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer'
                    : 'bg-rose-950/50 border border-rose-900/60 text-rose-400/50 cursor-not-allowed'
                }`}
              >
                {deleteBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isAr ? 'تأكيد الحذف (Confirm)' : 'Confirm Delete'}</span>
              </button>
            </div>
          </div>
        </div>
        </OverlayPortal>
      )}
    </ModalShell>
  );
};
