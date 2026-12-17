import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  Factory,
  Flame,
  MapPin,
  Shield,
  Skull,
  Swords,
  TrendingUp,
  Users,
} from 'lucide-react';
import { ASSET_BLUEPRINT_MAP } from '../data/assets';
import { CITY_MAP } from '../data/cities';
import { normalizeSyndicateWorldState } from '../engine/syndicates';
import { GameState, Lang } from '../engine/types';
import { normalizeWarfareState } from '../engine/warfare';
import { formatMoney } from '../utils/format';

interface SpectatorDashboardProps {
  state: GameState;
  lang: Lang;
  onInspectCity?: (cityId: string) => void;
}

export const SpectatorDashboard: React.FC<SpectatorDashboardProps> = ({
  state,
  lang,
  onInspectCity,
}) => {
  const isAr = lang === 'ar';
  const [selectedDonId, setSelectedDonId] = useState<string | null>(null);

  const world = normalizeSyndicateWorldState(state.syndicateWorld, state.rivals, state.difficulty);
  const warfare = normalizeWarfareState(state.warfare);

  const livingDons = Object.values(world.dons).sort((a, b) => b.netWorth - a.netWorth);
  const risingCrews = Object.values(world.risingCrews).sort((a, b) => b.netWorth - a.netWorth);
  const fallen = world.fallenSyndicates || [];

  const activeAiWars = warfare.activeWars.filter(
    (w) => w.expiresDay >= state.day && w.actorA !== 'player' && w.actorB !== 'player'
  );
  const supremeDon = livingDons.length === 1 ? livingDons[0] : null;

  const getDonWars = (donId: string) =>
    activeAiWars.filter((w) => w.actorA === donId || w.actorB === donId);

  const postureLabel = (tag?: string) => {
    if (tag === 'militarist') return isAr ? 'حربي' : 'Militarist';
    if (tag === 'shadow') return isAr ? 'حرب ظل' : 'Shadow';
    if (tag === 'coalition') return isAr ? 'تكتل' : 'Coalition';
    return isAr ? 'توسعي' : 'Economic';
  };

  return (
    <div data-spectator-dashboard="true" className="space-y-4">
      {/* Supreme Don Last-Man-Standing Banner */}
      {supremeDon && (
        <div
          data-spectator-supreme-don={supremeDon.id}
          className="rounded-2xl border border-amber-400/75 bg-gradient-to-r from-amber-950/85 via-zinc-950 to-amber-950/75 p-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_0_28px_rgba(245,158,11,0.22)]"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-300 shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 font-black">
                {isAr ? 'الناجي الأخير // SUPREME DON CROWNED' : 'LAST DON STANDING // SUPREME CHAMPION'}
              </div>
              <div className="text-base font-black text-white">
                {isAr ? supremeDon.nameAr : supremeDon.nameEn}
              </div>
              <div className="text-xs text-amber-200/85">
                {isAr
                  ? `سيطر على العالم السفلي بثروة ${formatMoney(supremeDon.netWorth)} وقوة ${supremeDon.firepower.toLocaleString('en-US')} FP.`
                  : `Conquered the underworld with ${formatMoney(supremeDon.netWorth)} NW & ${supremeDon.firepower.toLocaleString('en-US')} FP.`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* World Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl bg-zinc-950/90 border border-amber-500/30 p-3">
          <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
            <Crown className="w-3 h-3 text-amber-400" />
            {isAr ? 'العرّاب الحالي' : 'Current Godfather'}
          </div>
          <div className="font-bold text-xs sm:text-sm text-amber-200 truncate mt-1">
            {isAr ? state.council.godfatherNameAr : state.council.godfatherNameEn}
          </div>
          <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
            {isAr
              ? `الانتخابات القادمة: ي${state.council.nextElectionDay}`
              : `Next Vote: D${state.council.nextElectionDay}`}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-950/90 border border-emerald-500/25 p-3">
          <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
            <Users className="w-3 h-3 text-emerald-400" />
            {isAr ? 'عائلات المجلس الحية' : 'Living Dons'}
          </div>
          <div className="font-mono font-black text-lg text-emerald-300 mt-0.5">
            {livingDons.length}
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            {isAr ? `+ ${risingCrews.length} عصابة صاعدة` : `+ ${risingCrews.length} Rising Crews`}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-950/90 border border-rose-500/35 p-3">
          <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
            <Swords className="w-3 h-3 text-rose-400" />
            {isAr ? 'حروب كارتيلات مشتعلة' : 'Live AI Wars'}
          </div>
          <div className="font-mono font-black text-lg text-rose-300 mt-0.5">
            {activeAiWars.length}
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            {isAr ? 'صراع مباشر بين العائلات' : 'AI-vs-AI Blood Feuds'}
          </div>
        </div>

        <div className="rounded-xl bg-zinc-950/90 border border-zinc-700/70 p-3">
          <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
            <Skull className="w-3 h-3 text-zinc-400" />
            {isAr ? 'عائلات سقطت' : 'Fallen Syndicates'}
          </div>
          <div className="font-mono font-black text-lg text-zinc-200 mt-0.5">
            {fallen.length}
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            {isAr ? `إجمالي التصفيات: ${warfare.eliminatedCount}` : `Eliminations: ${warfare.eliminatedCount}`}
          </div>
        </div>
      </div>

      {/* Live AI-vs-AI War Board */}
      <div
        data-spectator-war-board="true"
        className="rounded-2xl bg-zinc-950/90 border border-rose-500/30 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="font-black text-sm text-rose-200 flex items-center gap-2">
            <Swords className="w-4 h-4 text-rose-400" />
            <span>
              {isAr
                ? `جبهات الحرب الحية بين العائلات (${activeAiWars.length})`
                : `Live AI-vs-AI Cartel War Board (${activeAiWars.length})`}
            </span>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">
            {isAr ? 'مراقبة مباشرة' : 'LIVE FEED'}
          </span>
        </div>

        {activeAiWars.length === 0 ? (
          <div className="rounded-xl bg-zinc-900/60 border border-white/[0.05] p-3 text-xs text-zinc-400">
            {isAr
              ? 'الهدوء يسود الشوارع حاليًا — مرّر الأيام لترى اشتعال حروب العائلات وتصفيات المقرات.'
              : 'Cold truce across the atlas right now — advance days to watch rival Dons declare Blood Feuds and torch facilities.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {activeAiWars.map((w) => {
              const donA = world.dons[w.actorA];
              const donB = world.dons[w.actorB];
              if (!donA || !donB) return null;
              const fpA = Math.max(1, donA.firepower);
              const fpB = Math.max(1, donB.firepower);
              const pctA = Math.round((fpA / (fpA + fpB)) * 100);
              const daysLeft = Math.max(1, w.expiresDay - state.day);
              return (
                <div
                  key={w.id}
                  data-spectator-war-card={w.id}
                  className="rounded-xl bg-rose-950/25 border border-rose-500/35 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span className="text-rose-100 truncate">
                      {isAr ? donA.nameAr : donA.nameEn}
                    </span>
                    <span className="text-[10px] font-mono text-rose-400 shrink-0 px-1.5 py-0.5 rounded bg-black/40">
                      VS • {daysLeft}d
                    </span>
                    <span className="text-amber-100 truncate text-end">
                      {isAr ? donB.nameAr : donB.nameEn}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-900 overflow-hidden flex border border-white/10">
                    <div
                      className="bg-rose-500 h-full transition-all"
                      style={{ width: `${pctA}%` }}
                    />
                    <div
                      className="bg-amber-400 h-full transition-all"
                      style={{ width: `${100 - pctA}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-300">
                    <span>
                      {donA.firepower} FP • {donA.assets.filter((a) => a.sealedDaysLeft <= 0).length}/
                      {donA.assets.length} {isAr ? 'منشآت' : 'sites'}
                    </span>
                    <span>
                      {donB.firepower} FP • {donB.assets.filter((a) => a.sealedDaysLeft <= 0).length}/
                      {donB.assets.length} {isAr ? 'منشآت' : 'sites'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Living Commission Dons Leaderboard + Expandable Dossier Inspector */}
      <div
        data-spectator-dons-board="true"
        className="rounded-2xl bg-zinc-950/90 border border-white/[0.08] p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="font-black text-sm text-zinc-100 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>
              {isAr
                ? `ترتيب عائلات المافيا ومفتّش الدون (${livingDons.length})`
                : `Commission Standings & Don Inspector (${livingDons.length})`}
            </span>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">
            {isAr ? 'اضغط على أي دون لكشف ملفه الكامل' : 'Click any Don to inspect dossier'}
          </span>
        </div>

        <div className="space-y-2">
          {livingDons.map((don, idx) => {
            const isGf = state.council.godfatherId === don.id;
            const expanded = selectedDonId === don.id;
            const wars = getDonWars(don.id);
            const activeSites = don.assets.filter((a) => a.sealedDaysLeft <= 0 && !a.mothballed).length;
            const burnedSites = don.assets.filter((a) => a.sealedDaysLeft > 0).length;
            const homeCity = CITY_MAP[don.homeCityId];
            const curCity = CITY_MAP[don.cityId];
            const vassals = risingCrews.filter((rc) => rc.sponsorId === don.id);

            return (
              <div
                key={don.id}
                data-spectator-don-card={don.id}
                className={`rounded-xl border transition ${
                  isGf
                    ? 'bg-amber-950/20 border-amber-400/50'
                    : wars.length > 0
                    ? 'bg-rose-950/15 border-rose-500/35'
                    : 'bg-zinc-900/75 border-white/[0.07]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDonId((prev) => (prev === don.id ? null : don.id))}
                  className="w-full p-3 text-start flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-bold text-xs sm:text-sm text-zinc-100">
                      <span className="font-mono text-[11px] text-zinc-500">#{idx + 1}</span>
                      {isGf && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      <span>{isAr ? don.nameAr : don.nameEn}</span>
                      <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 border border-white/10 text-zinc-300 uppercase">
                        {postureLabel(don.aiStrategyTag)}
                      </span>
                      {wars.length > 0 && (
                        <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-rose-600/35 border border-rose-400/60 text-rose-100 font-bold">
                          {isAr ? `في حرب (${wars.length})` : `AT WAR (${wars.length})`}
                        </span>
                      )}
                      {don.disruptedDaysLeft > 0 && (
                        <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-amber-900/60 text-amber-200">
                          {isAr ? `معطّل ${don.disruptedDaysLeft}ي` : `Disrupted ${don.disruptedDaysLeft}d`}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {isAr ? don.lastActionAr : don.lastActionEn}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 font-mono text-xs shrink-0">
                    <div className="text-end">
                      <div className="text-emerald-400 font-black">{formatMoney(don.netWorth)}</div>
                      <div className="text-[10px] text-zinc-400 flex items-center justify-end gap-2">
                        <span className="text-rose-300">{don.firepower} FP</span>
                        <span className="text-amber-300">
                          {activeSites}/{don.assets.length} {isAr ? 'مصنع' : 'sites'}
                        </span>
                      </div>
                    </div>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-white/[0.07] space-y-2.5 text-[11px]">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                      <div className="bg-zinc-950/80 rounded-lg p-2 border border-white/[0.05]">
                        <div className="text-[9.5px] text-zinc-500">{isAr ? 'الكاش السائل' : 'Treasury Cash'}</div>
                        <div className="text-emerald-300 font-bold">{formatMoney(don.cash)}</div>
                      </div>
                      <div className="bg-zinc-950/80 rounded-lg p-2 border border-white/[0.05]">
                        <div className="text-[9.5px] text-zinc-500">{isAr ? 'المقاتلون / القوة' : 'Enforcers / FP'}</div>
                        <div className="text-rose-300 font-bold">
                          {don.enforcers} • {don.firepower} FP
                        </div>
                      </div>
                      <div className="bg-zinc-950/80 rounded-lg p-2 border border-white/[0.05]">
                        <div className="text-[9.5px] text-zinc-500">{isAr ? 'المعقل / الموقع' : 'Home / Current'}</div>
                        <div className="text-sky-300 font-bold truncate">
                          {homeCity ? (isAr ? homeCity.nameAr : homeCity.nameEn) : don.homeCityId} →{' '}
                          {curCity ? (isAr ? curCity.nameAr : curCity.nameEn) : don.cityId}
                        </div>
                      </div>
                      <div className="bg-zinc-950/80 rounded-lg p-2 border border-white/[0.05]">
                        <div className="text-[9.5px] text-zinc-500">{isAr ? 'النفوذ / المحروقة' : 'Influence / Burned'}</div>
                        <div className="text-amber-300 font-bold">
                          {don.influence} Inf • {burnedSites} {isAr ? 'محروق' : 'burned'}
                        </div>
                      </div>
                    </div>

                    {/* Facilities List */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
                        <Factory className="w-3 h-3 text-amber-400" />
                        {isAr ? `منشآت الإنتاج (${don.assets.length})` : `Production Facilities (${don.assets.length})`}
                      </div>
                      {don.assets.length === 0 ? (
                        <div className="text-[10.5px] text-rose-300 font-mono">
                          {isAr
                            ? '0 منشآت نشطة — عرضة للإفلاس أو تصفية المقر!'
                            : '0 active sites — vulnerable to bankruptcy or Stronghold Elimination!'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {don.assets.map((a) => {
                            const bp = ASSET_BLUEPRINT_MAP[a.typeId];
                            const sc = CITY_MAP[a.cityId];
                            return (
                              <div
                                key={a.id}
                                className="flex items-center justify-between gap-2 bg-zinc-950/80 border border-white/[0.06] rounded-lg px-2.5 py-1.5 font-mono text-[10px]"
                              >
                                <div className="min-w-0">
                                  <div className="text-zinc-200 font-bold truncate">
                                    {bp ? (isAr ? bp.nameAr : bp.nameEn) : a.typeId} (T{a.tier})
                                  </div>
                                  <div className="text-zinc-500 flex items-center gap-1.5">
                                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                                    <span>{sc ? (isAr ? sc.nameAr : sc.nameEn) : a.cityId}</span>
                                    <span>•</span>
                                    <Shield className="w-2.5 h-2.5 shrink-0 text-sky-400" />
                                    <span>{a.garrison}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {a.sealedDaysLeft > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-500/40">
                                      <Flame className="w-2.5 h-2.5" />
                                      {a.sealedDaysLeft}d
                                    </span>
                                  ) : (
                                    <span className="text-emerald-400 font-bold">
                                      {isAr ? 'نشط' : 'ACTIVE'}
                                    </span>
                                  )}
                                  {onInspectCity && (
                                    <button
                                      type="button"
                                      onClick={() => onInspectCity(a.cityId)}
                                      title={isAr ? 'معاينة سوق هذه المدينة' : 'Inspect this city market'}
                                      className="p-1 rounded bg-violet-600/25 hover:bg-violet-500/40 text-violet-200 border border-violet-400/40 cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {vassals.length > 0 && (
                      <div className="text-[10.5px] font-mono text-violet-200 bg-violet-950/35 border border-violet-500/30 rounded-lg px-2.5 py-1.5">
                        {isAr ? 'العصابات التابعة له:' : 'Sponsored Vassal Crews:'}{' '}
                        {vassals.map((v) => (isAr ? v.nameAr : v.nameEn)).join(' • ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rising Crews & Fallen Syndicates Side-by-Side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          data-spectator-rising-board="true"
          className="rounded-2xl bg-zinc-950/90 border border-sky-500/25 p-4 space-y-2.5"
        >
          <div className="font-black text-xs text-sky-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `العصابات الصاعدة (${risingCrews.length})`
                : `Rising Street Crews (${risingCrews.length})`}
            </span>
          </div>
          {risingCrews.length === 0 ? (
            <div className="text-xs text-zinc-500">
              {isAr ? 'لا توجد عصابات صاعدة حاليًا.' : 'No active Rising Crews right now.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {risingCrews.map((crew) => {
                const patron = crew.sponsorId ? world.dons[crew.sponsorId] : null;
                return (
                  <div
                    key={crew.id}
                    className="rounded-xl bg-zinc-900/75 border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-zinc-100 truncate">
                        {isAr ? crew.nameAr : crew.nameEn}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 truncate">
                        {patron
                          ? isAr
                            ? `برعاية ${patron.nameAr}`
                            : `Patron: ${patron.nameEn}`
                          : isAr
                          ? 'مستقل'
                          : 'Independent'}
                      </div>
                    </div>
                    <div className="text-end font-mono text-[11px] shrink-0">
                      <div className="text-emerald-300 font-bold">{formatMoney(crew.netWorth)}</div>
                      <div className="text-[10px] text-rose-300">{crew.firepower} FP</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          data-spectator-graveyard="true"
          className="rounded-2xl bg-zinc-950/90 border border-zinc-800 p-4 space-y-2.5"
        >
          <div className="font-black text-xs text-zinc-300 flex items-center gap-1.5">
            <Skull className="w-3.5 h-3.5 text-rose-400" />
            <span>
              {isAr
                ? `مقبرة العائلات الساقطة (${fallen.length})`
                : `Fallen Syndicates Graveyard (${fallen.length})`}
            </span>
          </div>
          {fallen.length === 0 ? (
            <div className="text-xs text-zinc-500">
              {isAr
                ? 'لم تسقط أي عائلة بعد.'
                : 'No syndicate has fallen yet.'}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto pe-1">
              {fallen.map((f) => (
                <div
                  key={`${f.id}-${f.eliminatedDay}`}
                  className="rounded-xl bg-zinc-900/60 border border-rose-500/20 px-3 py-2 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-rose-200 line-through">
                      {isAr ? f.nameAr : f.nameEn}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {isAr ? `يوم ${f.eliminatedDay}` : `Day ${f.eliminatedDay}`}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-zinc-400 leading-snug">
                    {isAr ? f.reasonAr : f.reasonEn}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
