'use client';

import React, { useMemo, useState } from 'react';
import {
  Tv,
  ChevronDown,
  ChevronUp,
  Clock,
  Plus,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  Loader2,
  Bookmark,
} from 'lucide-react';
import { LibraryProviderInfo, UserMediaRecord } from '@/lib/types';
import { getImageUrl } from '@/lib/tmdb';
import { getShowProgress } from '@/lib/storage';
import {
  SeriesMetaLike,
  ServiceSummary,
  computeServiceOverview,
  getCanonicalProvider,
} from '@/lib/streamingServices';
import { useUserProviders } from '@/context/UserProvidersContext';

interface StreamingOverviewSectionProps {
  items: UserMediaRecord[];
  providersMap: Record<string, LibraryProviderInfo>;
  providersLoading: boolean;
  seriesMeta: Record<number, SeriesMetaLike>;
  selectedProviderFilter: number | null;
  selectedAvailabilityFilter: 'all' | 'watchable' | 'other' | 'unavailable';
  onSelectProviderFilter: (
    providerId: number | null,
    availability?: 'all' | 'watchable' | 'other'
  ) => void;
  onSelectAvailabilityFilter: (
    avail: 'all' | 'watchable' | 'other' | 'unavailable'
  ) => void;
}

function OverviewProviderLogo({
  providerId,
  logoPath,
  name,
}: {
  providerId: number;
  logoPath: string;
  name: string;
}) {
  const [imgErr, setImgErr] = useState(false);
  const canonical = getCanonicalProvider(providerId);
  const bg = canonical?.bg || 'bg-[#1E2531]';

  if (imgErr || !logoPath) {
    return (
      <div
        className={`w-8 h-8 rounded-xl ${bg} text-white font-bold text-xs flex items-center justify-center flex-shrink-0 shadow-inner`}
      >
        {name.slice(0, 1)}
      </div>
    );
  }

  return (
    <div className="w-8 h-8 rounded-xl overflow-hidden bg-[#0F1218] border border-[#2B3443] flex-shrink-0 shadow-sm">
      <img
        src={getImageUrl(logoPath, 'w300')}
        alt={name}
        className="w-full h-full object-cover"
        onError={() => setImgErr(true)}
      />
    </div>
  );
}

function formatSwedishShortDate(dateStr: string | null): string {
  if (!dateStr) return '';
  try {
    const datePart = dateStr.split('T')[0];
    const parts = datePart.split('-').map(Number);
    const d =
      parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])
        ? new Date(parts[0], parts[1] - 1, parts[2])
        : new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const currentYear = new Date().getFullYear();
    return d.toLocaleDateString('sv-SE', {
      day: 'numeric',
      month: 'short',
      year: d.getFullYear() !== currentYear ? 'numeric' : undefined,
    });
  } catch {
    return dateStr;
  }
}

function formatActiveSummaryLine(summary: ServiceSummary): string {
  const { watchingNowItems, watchlistItems, waitingItems, completedItems, partialItems } = summary;
  const parts: string[] = [];

  if (watchingNowItems.length > 0) {
    parts.push(`${watchingNowItems.length} pågående`);
  }
  if (watchlistItems.length > 0) {
    parts.push(`${watchlistItems.length} i Vill se`);
  }

  if (parts.length > 0) {
    if (waitingItems.length > 0) {
      parts.push(`${waitingItems.length} väntar`);
    }
    return parts.join(' · ');
  }

  if (waitingItems.length > 0) {
    if (waitingItems.length === 1 && waitingItems[0].watchState.nextLabel) {
      return `Allt sänt är sett · 1 väntar (${waitingItems[0].watchState.nextLabel})`;
    }
    return `Allt sänt är sett · ${waitingItems.length} väntar`;
  }

  const seenCount = completedItems.length + partialItems.length;
  if (seenCount > 0) {
    return seenCount === 1 ? '1 titel, redan sedd' : `Alla ${seenCount} titlar är sedda`;
  }

  return 'Inga sparade titlar här just nu';
}

function formatOtherBreakdown(summary: ServiceSummary): string {
  const parts: string[] = [];
  if (summary.watchingNowItems.length > 0) {
    parts.push(`${summary.watchingNowItems.length} pågående`);
  }
  if (summary.watchlistItems.length > 0) {
    parts.push(`${summary.watchlistItems.length} i Vill se`);
  }
  if (parts.length > 0) {
    return parts.join(' · ');
  }
  if (summary.waitingItems.length > 0) {
    return `${summary.waitingItems.length} kommande`;
  }
  return '';
}

function formatTitlePreview(summary: ServiceSummary): string {
  const prioritized = [
    ...summary.watchingNowItems,
    ...summary.watchlistItems,
    ...summary.waitingItems,
  ];
  const uniqueTitles: string[] = [];
  const seen = new Set<string>();
  for (const entry of prioritized) {
    if (!seen.has(entry.item.title)) {
      seen.add(entry.item.title);
      uniqueTitles.push(entry.item.title);
    }
  }
  if (uniqueTitles.length === 0) return '';
  if (uniqueTitles.length <= 2) return uniqueTitles.join(', ');
  const rest = uniqueTitles.length - 2;
  return `${uniqueTitles[0]}, ${uniqueTitles[1]} +${rest} till`;
}

export default function StreamingOverviewSection({
  items,
  providersMap,
  providersLoading,
  seriesMeta,
  selectedProviderFilter,
  selectedAvailabilityFilter,
  onSelectProviderFilter,
  onSelectAvailabilityFilter,
}: StreamingOverviewSectionProps) {
  const { activeProviderIds, isLoaded, openProvidersModal, toggleProvider } = useUserProviders();
  const [isExpanded, setIsExpanded] = useState(false);

  const overview = useMemo(
    () =>
      computeServiceOverview({
        items,
        activeProviderIds,
        providersMap,
        seriesMeta,
        getProgress: getShowProgress,
      }),
    [items, activeProviderIds, providersMap, seriesMeta]
  );

  if (!isLoaded) {
    return null;
  }

  if (activeProviderIds.length === 0) {
    return (
      <section aria-label="Streamingöverblick">
        <div className="px-3.5 py-2.5 rounded-xl bg-[#171C25]/85 border border-[#2B3443] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#E9A23B]/15 border border-[#E9A23B]/30 text-[#E9A23B] flex items-center justify-center flex-shrink-0">
              <Tv className="w-3.5 h-3.5" />
            </div>
            <p className="text-xs text-[#ECE9E3] font-medium leading-snug">
              Välj dina aktiva streamingtjänster för att se vad du kan titta på nu
            </p>
          </div>

          <button
            type="button"
            onClick={openProvidersModal}
            className="w-full sm:w-auto px-3 py-1.5 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold whitespace-nowrap shadow-sm shadow-[#E9A23B]/20 transition-all cursor-pointer flex-shrink-0"
          >
            Välj tjänster
          </button>
        </div>
      </section>
    );
  }

  const { activeSummaries, otherSummaries, totals } = overview;

  if (!isExpanded) {
    return (
      <section aria-label="Streamingöverblick">
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          aria-expanded={false}
          className="w-full px-3 py-2 sm:px-3.5 rounded-xl bg-[#171C25]/85 hover:bg-[#1E2531]/90 border border-[#2B3443] hover:border-[#E9A23B]/40 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Tv className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
            <span className="text-xs font-bold text-[#ECE9E3] whitespace-nowrap">
              Streamingöverblick
            </span>
            <span className="flex items-center gap-1.5 text-[11px] truncate min-w-0">
              {providersLoading ? (
                <Loader2 className="w-3 h-3 animate-spin text-[#E9A23B] flex-shrink-0" />
              ) : (
                <>
                  <span className="text-[#6FA98A] font-semibold whitespace-nowrap">
                    {totals.watchableActionable} att se
                  </span>
                  {totals.otherServiceActionable > 0 && (
                    <>
                      <span className="text-[#2B3443]">·</span>
                      <span className="text-[#E9A23B] font-semibold whitespace-nowrap">
                        {totals.otherServiceActionable} annan tjänst
                      </span>
                    </>
                  )}
                  {totals.pauseCandidatesCount > 0 && (
                    <span className="hidden sm:inline text-[#8D97A8] whitespace-nowrap">
                      · {totals.pauseCandidatesCount} kan ev. pausas
                    </span>
                  )}
                </>
              )}
            </span>
          </div>

          <span className="flex items-center gap-1 text-[11px] font-semibold text-[#8D97A8] flex-shrink-0">
            <span>Visa</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </span>
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Streamingöverblick"
      className="bg-[#171C25] border border-[#2B3443] rounded-2xl shadow-lg overflow-hidden"
    >
      {/* Top Bar (always visible) */}
      <div className="px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2 mr-1">
            <div className="p-1.5 rounded-xl bg-[#E9A23B]/15 text-[#E9A23B]">
              <Tv className="w-4 h-4" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-[#ECE9E3] tracking-tight">
              Streamingöverblick
            </h2>
          </div>

          {/* Clickable summary pills */}
          <button
            type="button"
            onClick={() =>
              onSelectAvailabilityFilter(
                selectedAvailabilityFilter === 'watchable' && !selectedProviderFilter
                  ? 'all'
                  : 'watchable'
              )
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              selectedAvailabilityFilter === 'watchable' && !selectedProviderFilter
                ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] shadow-sm'
                : 'bg-[#6FA98A]/15 text-[#6FA98A] border-[#6FA98A]/30 hover:bg-[#6FA98A]/25'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{totals.watchableActionable} att se nu</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onSelectAvailabilityFilter(
                selectedAvailabilityFilter === 'other' && !selectedProviderFilter
                  ? 'all'
                  : 'other'
              )
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              selectedAvailabilityFilter === 'other' && !selectedProviderFilter
                ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] shadow-sm'
                : totals.otherServiceActionable > 0
                ? 'bg-[#E9A23B]/15 text-[#E9A23B] border-[#E9A23B]/30 hover:bg-[#E9A23B]/25'
                : 'bg-[#1E2531] text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{totals.otherServiceActionable} på annan tjänst</span>
          </button>

          {!providersLoading && totals.pauseCandidatesCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#1E2531] text-[#E9A23B] border border-dashed border-[#E9A23B]/40">
              <PauseCircle className="w-3.5 h-3.5" />
              <span>{totals.pauseCandidatesCount} kan ev. pausas</span>
            </span>
          )}

          {providersLoading && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8D97A8]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E9A23B]" />
              <span>Hämtar streaming...</span>
            </span>
          )}
        </div>

        {/* Right controls */}
        <div className="flex items-center justify-end gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={openProvidersModal}
            className="px-3 py-1.5 rounded-xl bg-[#1E2531] hover:bg-[#2B3443] border border-[#2B3443] text-xs font-semibold text-[#ECE9E3] transition-colors cursor-pointer"
          >
            Ändra tjänster
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Fäll ihop streamingöverblick' : 'Visa streamingöverblick'}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0F1218]/60 hover:bg-[#1E2531] border border-[#2B3443] text-xs font-semibold text-[#8D97A8] hover:text-[#ECE9E3] transition-colors cursor-pointer"
          >
            <span>{isExpanded ? 'Dölj' : 'Visa'}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expanded View */}
      {isExpanded && (
        <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-[#2B3443]/70 space-y-5">
          {/* Part A: Active Services */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8D97A8]">
                Dina aktiva tjänster ({activeSummaries.length})
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {activeSummaries.map((summary) => {
                const isSelected = selectedProviderFilter === summary.provider.provider_id;
                const isAnalyzingPause =
                  providersLoading &&
                  items.length > 0 &&
                  summary.recommendation === 'can_pause';
                const factLine = isAnalyzingPause
                  ? 'Kontrollerar tillgänglighet...'
                  : formatActiveSummaryLine(summary);

                return (
                  <button
                    key={summary.provider.provider_id}
                    type="button"
                    onClick={() =>
                      onSelectProviderFilter(
                        isSelected ? null : summary.provider.provider_id,
                        isSelected ? 'all' : 'watchable'
                      )
                    }
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[#1E2531] border-[#E9A23B] ring-1 ring-[#E9A23B]/40 shadow-md'
                        : 'bg-[#0F1218]/60 border-[#2B3443] hover:border-[#E9A23B]/50 hover:bg-[#1E2531]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <OverviewProviderLogo
                          providerId={summary.provider.provider_id}
                          logoPath={summary.provider.logo_path}
                          name={summary.provider.provider_name}
                        />
                        <div className="min-w-0">
                          <span className="block text-xs font-bold text-[#ECE9E3] truncate">
                            {summary.provider.provider_name}
                          </span>
                          <span className="block text-[11px] text-[#8D97A8] truncate mt-0.5">
                            {factLine}
                          </span>
                        </div>
                      </div>

                      {/* Status badge */}
                      {isAnalyzingPause ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#1E2531] text-[#8D97A8] border border-[#2B3443] text-[10px] font-semibold whitespace-nowrap flex-shrink-0">
                          Analyserar...
                        </span>
                      ) : summary.recommendation === 'keep_active' ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#6FA98A]/15 text-[#6FA98A] border border-[#6FA98A]/30 text-[10px] font-bold whitespace-nowrap flex-shrink-0">
                          Används nu
                        </span>
                      ) : summary.recommendation === 'has_watchlist' ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/30 text-[10px] font-bold whitespace-nowrap flex-shrink-0">
                          I Vill se
                        </span>
                      ) : summary.recommendation === 'free_service' ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold whitespace-nowrap flex-shrink-0">
                          Gratis
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-[#E9A23B]/10 text-[#E9A23B] border border-dashed border-[#E9A23B]/40 text-[10px] font-bold whitespace-nowrap flex-shrink-0">
                          Kan pausas?
                        </span>
                      )}
                    </div>

                    {summary.waitingItems.length > 0 && summary.earliestNextDate && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[#9EA8B6] pt-1.5 border-t border-[#2B3443]/50">
                        <Clock className="w-3 h-3 text-[#E9A23B] flex-shrink-0" />
                        <span className="truncate">
                          Nästa premiär: {formatSwedishShortDate(summary.earliestNextDate)}
                          {summary.earliestNextTitle ? ` (${summary.earliestNextTitle})` : ''}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Part B: Other Services with Saved Titles */}
          {otherSummaries.length > 0 && (
            <div className="pt-4 border-t border-[#2B3443]/60">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8D97A8]">
                  Andra tjänster med sparade titlar
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {otherSummaries.map((summary) => {
                  const isSelected = selectedProviderFilter === summary.provider.provider_id;
                  const breakdown = formatOtherBreakdown(summary);
                  const preview = formatTitlePreview(summary);

                  return (
                    <div
                      key={summary.provider.provider_id}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        onSelectProviderFilter(
                          isSelected ? null : summary.provider.provider_id,
                          isSelected ? 'all' : 'other'
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectProviderFilter(
                            isSelected ? null : summary.provider.provider_id,
                            isSelected ? 'all' : 'other'
                          );
                        }
                      }}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-[#1E2531] border-[#E9A23B] ring-1 ring-[#E9A23B]/40 shadow-md'
                          : 'bg-[#0F1218]/60 border-[#2B3443] hover:border-[#E9A23B]/50 hover:bg-[#1E2531]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <OverviewProviderLogo
                            providerId={summary.provider.provider_id}
                            logoPath={summary.provider.logo_path}
                            name={summary.provider.provider_name}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-[#ECE9E3] truncate">
                                {summary.provider.provider_name}
                              </span>
                              <span className="px-1.5 py-0.2 rounded bg-[#1E2531] border border-[#2B3443] text-[10px] font-bold text-[#ECE9E3] flex-shrink-0">
                                {summary.actionableCount > 0
                                  ? `${summary.actionableCount} att se`
                                  : `${summary.waitingItems.length} kommande`}
                              </span>
                            </div>
                            {breakdown && (
                              <span className="block text-[11px] text-[#8D97A8] truncate mt-0.5">
                                {breakdown}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          {summary.recommendation === 'free_service' ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold whitespace-nowrap">
                              Gratis på SVT Play
                            </span>
                          ) : summary.recommendation === 'worth_considering' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/30 text-[10px] font-bold whitespace-nowrap">
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>Värt att överväga?</span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#2B3443]/50">
                        <span className="text-[11px] text-[#9EA8B6] truncate min-w-0">
                          {preview || 'Sparad i ditt bibliotek'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleProvider(summary.provider.provider_id);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1E2531] hover:bg-[#6FA98A] text-[#ECE9E3] hover:text-[#0F1218] border border-[#2B3443] hover:border-[#6FA98A] text-[10px] font-bold transition-colors flex-shrink-0 cursor-pointer"
                          title={`Lägg till ${summary.provider.provider_name} i dina aktiva tjänster`}
                        >
                          <Plus className="w-2.5 h-2.5 stroke-[2.5]" />
                          <span>Aktivera</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
