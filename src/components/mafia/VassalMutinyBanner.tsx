import React from 'react';
import { AlertTriangle, Handshake, ShieldAlert, Swords } from 'lucide-react';
import { GameState, Lang } from '../../engine/types';
import { normalizeWarfareState } from '../../engine/warfare';

interface Props {
  state: GameState;
  lang: Lang;
  isBlocked?: boolean;
  onResolveMutiny?: (choice: 'appease' | 'crush' | 'release') => void;
}

export const VassalMutinyBanner: React.FC<Props> = ({ state, lang, isBlocked = false, onResolveMutiny }) => {
  const isAr = lang === 'ar';
  const wf = normalizeWarfareState(state.warfare);
  const mutiny = wf.pendingVassalMutiny;
  if (!mutiny) return null;

  const totalFunds = state.dirtyCash + state.cleanCash + state.bank.checking;
  const canAppease = totalFunds >= mutiny.buyoutCost;

  return (
    <div
      data-vassal-mutiny-banner="true"
      className="rounded-2xl border border-rose-500/60 bg-rose-950/45 p-4 space-y-3 text-xs shadow-[0_0_24px_rgba(244,63,94,0.18)]"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5 animate-pulse" />
        <div className="space-y-1">
          <div className="font-black text-rose-200 text-sm">
            {isAr
              ? `أزمة تمرد تابع! «${mutiny.vassalNameAr}» يهدّد بالانشقاق!`
              : `VASSAL MUTINY CRISIS! "${mutiny.vassalNameEn}" threatens defection!`}
          </div>
          <p className="text-[11px] text-rose-100/85">
            {isAr
              ? `اختر ردك قبل اليوم ${mutiny.issuedDay + 2} وإلا سينشق التابع تلقائيًا.`
              : `Respond by Day ${mutiny.issuedDay + 2} or your vassal breaks free automatically.`}
          </p>
        </div>
      </div>

      {onResolveMutiny && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isBlocked || !canAppease}
            onClick={() => onResolveMutiny('appease')}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-35 border border-amber-400/50 text-amber-100 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <Handshake className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? `تهدئة (-$${mutiny.buyoutCost.toLocaleString('en-US')})`
                : `Appease (-$${mutiny.buyoutCost.toLocaleString('en-US')})`}
            </span>
          </button>
          <button
            type="button"
            disabled={isBlocked}
            onClick={() => onResolveMutiny('crush')}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-rose-600/35 hover:bg-rose-600/55 disabled:opacity-35 border border-rose-400/60 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <Swords className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'سحق التمرد بالقوة' : 'Crush by Force'}</span>
          </button>
          <button
            type="button"
            disabled={isBlocked}
            onClick={() => onResolveMutiny('release')}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-35 border border-emerald-400/45 text-emerald-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'تحرير بشرف (+25 شرف)' : 'Release (+25 Honor)'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
