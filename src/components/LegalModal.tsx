import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Info,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LEGAL_DOCUMENTS, LEGAL_DOC_MAP, LEGAL_META, LegalTabId } from '../data/legal';
import { LATEST_GAME_UPDATE } from '../data/updates';
import { Lang } from '../engine/types';
import { OverlayPortal } from './ui/OverlayPortal';

export interface LegalModalProps {
  open: boolean;
  lang: Lang;
  initialTab?: LegalTabId;
  onClose: () => void;
}

const TAB_ICONS: Record<LegalTabId, React.ComponentType<{ className?: string }>> = {
  about: Info,
  privacy: ShieldCheck,
  terms: FileText,
  disclaimer: AlertTriangle,
};

export const LegalModal: React.FC<LegalModalProps> = ({
  open,
  lang,
  initialTab = 'about',
  onClose,
}) => {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<LegalTabId>(initialTab);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const doc = LEGAL_DOC_MAP[activeTab] || LEGAL_DOC_MAP.about;

  return (
    <OverlayPortal>
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-legal-modal="true"
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? doc.titleAr : doc.titleEn}
        onClick={onClose}
        className="fixed inset-0 z-[105] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-2xl border border-amber-500/35 bg-zinc-950/98 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-zinc-800/90 bg-gradient-to-r from-zinc-950 via-zinc-900/90 to-amber-950/25 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-400 font-bold">
                  {LEGAL_META.studioName} • {LEGAL_META.appName} {LATEST_GAME_UPDATE.version}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 font-mono text-[9.5px] font-bold">
                  {LEGAL_META.ageRating}
                </span>
              </div>
              <h2 className="font-black text-base sm:text-lg text-zinc-100 truncate mt-0.5">
                {isAr ? doc.titleAr : doc.titleEn}
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                {isAr ? doc.subtitleAr : doc.subtitleEn}
              </p>
            </div>
            <button
              type="button"
              data-legal-close="true"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="min-w-[36px] min-h-[36px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer transition shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-3 py-2 border-b border-zinc-800/80 bg-zinc-950/90 flex items-center gap-1.5 overflow-x-auto shrink-0">
            {LEGAL_DOCUMENTS.map((item) => {
              const Icon = TAB_ICONS[item.id];
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-legal-tab={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 shadow-sm'
                      : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? item.tabLabelAr : item.tabLabelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div
            data-legal-panel={doc.id}
            className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-zinc-200"
          >
            {doc.sections.map((sec) => {
              const paragraphs = isAr ? sec.paragraphsAr : sec.paragraphsEn;
              const bullets = isAr ? sec.bulletsAr : sec.bulletsEn;
              return (
                <section
                  key={sec.id}
                  className="rounded-xl border border-zinc-800/90 bg-zinc-900/45 p-3.5 sm:p-4 space-y-2"
                >
                  <h3 className="font-extrabold text-sm text-amber-300">
                    {isAr ? sec.headingAr : sec.headingEn}
                  </h3>
                  {paragraphs.map((p, idx) => (
                    <p key={idx} className="text-xs leading-relaxed text-zinc-300">
                      {p}
                    </p>
                  ))}
                  {bullets && bullets.length > 0 && (
                    <ul className="space-y-1.5 pt-1 text-xs text-zinc-300 list-disc ps-5">
                      {bullets.map((b, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          {/* Footer with direct public page links & official email */}
          <div className="px-4 py-3 border-t border-zinc-800/90 bg-zinc-950 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`mailto:${LEGAL_META.contactEmail}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-amber-300 font-mono font-semibold transition"
              >
                <Mail className="w-3 h-3 shrink-0" />
                <span>{LEGAL_META.contactEmail}</span>
              </a>
              <a
                href={doc.publicPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-zinc-100 font-semibold transition"
              >
                <ExternalLink className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'فتح الصفحة العامة' : 'Open Public Page'}</span>
              </a>
              <a
                href="/delete-account.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/45 border border-rose-500/35 text-rose-200 font-semibold transition"
              >
                <span>{isAr ? 'دليل حذف الحساب' : 'Account Deletion'}</span>
              </a>
            </div>
            <span className="font-mono text-[10px] text-zinc-500">
              © {LEGAL_META.copyrightYear} {LEGAL_META.studioName} • {isAr ? `ساري: ${LEGAL_META.effectiveDate}` : `Effective: ${LEGAL_META.effectiveDate}`}
            </span>
          </div>
        </div>
      </div>
    </OverlayPortal>
  );
};
