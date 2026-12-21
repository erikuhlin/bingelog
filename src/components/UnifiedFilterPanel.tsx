'use client';

import React, { useState, useMemo } from 'react';
import {
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Loader2,
  Tv,
  Ticket,
  Check,
  EyeOff,
} from 'lucide-react';
import { MediaType } from '@/lib/types';
import { SWEDISH_STREAMING_PROVIDERS } from '@/lib/tmdb';
import { MOCK_GENRES } from '@/lib/mock-data';
import { getYearFilterLabel, getLanguageFilterLabel } from '@/lib/filterUtils';
import { normalizeSwedishProviderId } from '@/lib/streamingServices';
import { useUserProviders } from '@/context/UserProvidersContext';
import ProviderFilterTabs, { ProviderLogo } from './ProviderFilterTabs';
import AdvancedFilterBar from './AdvancedFilterBar';

export interface FilterModeTab {
  value: string;
  label: string;
  icon: React.ReactNode;
}

interface UnifiedFilterPanelProps {
  modeTabs?: FilterModeTab[];
  activeMode?: string;
  onModeChange?: (mode: string) => void;
  defaultModeValue?: string;
  isTheatricalMode?: boolean;
  theatricalNotice?: string;
  theatricalSecondaryNotice?: string;
  theatricalActionLabel?: string;
  onTheatricalAction?: () => void;
  selectedProviderIds: number[];
  onSelectProviders: (ids: number[]) => void;
  streamingSectionLabel?: string;
  loadingSections?: boolean;
  mediaType: 'all' | MediaType;
  onMediaTypeChange?: (type: 'all' | MediaType) => void;
  genreIds: number[];
  onGenresChange: (ids: number[]) => void;
  minRating: number | null;
  onMinRatingChange: (rating: number | null) => void;
  year: string | null;
  onYearChange: (year: string | null) => void;
  originalLanguage: string | null;
  onOriginalLanguageChange: (lang: string | null) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  onResetAdvanced: () => void;
  activeFilterCount: number;
  isAdvancedOpen: boolean;
  onToggleAdvanced: () => void;
  hasAnyFilterActive: boolean;
  onResetAll: () => void;
  hideWatched?: boolean;
  onHideWatchedChange?: (hide: boolean) => void;
  watchedCount?: number;
  className?: string;
}

const SORT_LABELS: Record<string, string> = {
  'vote_average.desc': 'Högst betyg',
  'primary_release_date.desc': 'Nyast',
  'primary_release_date.asc': 'Äldst',
};

export default function UnifiedFilterPanel({
  modeTabs,
  activeMode,
  onModeChange,
  defaultModeValue = 'all',
  isTheatricalMode = false,
  theatricalNotice,
  theatricalSecondaryNotice,
  theatricalActionLabel,
  onTheatricalAction,
  selectedProviderIds,
  onSelectProviders,
  streamingSectionLabel = 'Streamingtjänster',
  loadingSections = false,
  mediaType,
  onMediaTypeChange,
  genreIds,
  onGenresChange,
  minRating,
  onMinRatingChange,
  year,
  onYearChange,
  originalLanguage,
  onOriginalLanguageChange,
  sortBy,
  onSortChange,
  onResetAdvanced,
  activeFilterCount,
  isAdvancedOpen,
  onToggleAdvanced,
  hasAnyFilterActive,
  onResetAll,
  hideWatched = false,
  onHideWatchedChange,
  watchedCount = 0,
  className = '',
}: UnifiedFilterPanelProps) {
  const { activeProviderIds, isLoaded } = useUserProviders();
  const [isExpanded, setIsExpanded] = useState(false);

  const selectedProviders = useMemo(
    () =>
      selectedProviderIds
        .map((id) => SWEDISH_STREAMING_PROVIDERS.find((p) => p.id === id))
        .filter((p): p is (typeof SWEDISH_STREAMING_PROVIDERS)[number] => Boolean(p)),
    [selectedProviderIds]
  );

  const isMyServicesSelected = useMemo(() => {
    if (!isLoaded || activeProviderIds.length === 0) return false;
    const activeSet = new Set(activeProviderIds.map((id) => normalizeSwedishProviderId(id)));
    const selectedSet = new Set(selectedProviderIds.map((id) => normalizeSwedishProviderId(id)));
    return (
      selectedSet.size === activeSet.size &&
      Array.from(activeSet).every((id) => selectedSet.has(id))
    );
  }, [isLoaded, activeProviderIds, selectedProviderIds]);

  const activeModeTab = useMemo(() => {
    if (!modeTabs || !activeMode || activeMode === defaultModeValue) return null;
    return modeTabs.find((tab) => tab.value === activeMode) || null;
  }, [modeTabs, activeMode, defaultModeValue]);

  const advancedSummaryTags = useMemo(() => {
    const tags: string[] = [];
    for (const gid of genreIds) {
      const genreName = MOCK_GENRES.find((g) => g.id === gid)?.name;
      if (genreName) tags.push(genreName);
    }
    const yearLabel = getYearFilterLabel(year);
    if (yearLabel) tags.push(yearLabel);
    const langLabel = getLanguageFilterLabel(originalLanguage);
    if (langLabel) tags.push(langLabel);
    if (minRating) tags.push(`★ ${minRating}+`);
    if (sortBy !== 'popularity.desc' && SORT_LABELS[sortBy]) {
      tags.push(SORT_LABELS[sortBy]);
    }
    return tags;
  }, [genreIds, year, originalLanguage, minRating, sortBy]);

  if (!isExpanded) {
    const showQuickMyServices = !isTheatricalMode && isLoaded && activeProviderIds.length > 0;

    return (
      <div
        className={`rounded-2xl bg-[#171C25]/90 border border-[#2B3443] hover:border-[#E9A23B]/40 shadow-md backdrop-blur-sm transition-colors flex items-center gap-1 ${
          showQuickMyServices || hasAnyFilterActive ? 'pr-1.5 sm:pr-2' : ''
        } ${className}`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          aria-expanded={false}
          className="flex-1 min-w-0 px-3 py-2.5 sm:px-4 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
            <span className="text-xs font-bold text-[#ECE9E3] whitespace-nowrap flex-shrink-0">
              Filter
            </span>
            <span className="w-px h-3.5 bg-[#2B3443] flex-shrink-0" />

            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              {loadingSections && (
                <Loader2 className="w-3 h-3 animate-spin text-[#E9A23B] flex-shrink-0" />
              )}

              {activeModeTab && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/30 whitespace-nowrap flex-shrink-0">
                  {activeModeTab.label}
                </span>
              )}

              {selectedProviders.length > 0 && !(showQuickMyServices && isMyServicesSelected) &&
                (isMyServicesSelected ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#6FA98A]/15 text-[#6FA98A] border border-[#6FA98A]/35 whitespace-nowrap flex-shrink-0">
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    <span>Mina tjänster ({activeProviderIds.length})</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/30 min-w-0">
                    <span className="flex items-center flex-shrink-0">
                      {selectedProviders.slice(0, 3).map((provider) => (
                        <span
                          key={provider.id}
                          className="-ml-1 first:ml-0 ring-1 ring-[#171C25] rounded-sm flex-shrink-0"
                        >
                          <ProviderLogo
                            logoPath={provider.logo_path}
                            name={provider.name}
                            bg={provider.bg}
                            size="xs"
                          />
                        </span>
                      ))}
                    </span>
                    <span className="sm:hidden whitespace-nowrap">
                      {selectedProviders.length === 1
                        ? selectedProviders[0].name
                        : `${selectedProviders.length} tjänster`}
                    </span>
                    <span className="hidden sm:inline truncate">
                      {selectedProviders.length <= 2
                        ? selectedProviders.map((p) => p.name).join(', ')
                        : `${selectedProviders
                            .slice(0, 2)
                            .map((p) => p.name)
                            .join(', ')} +${selectedProviders.length - 2}`}
                    </span>
                  </span>
                ))}

              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#E9A23B] text-[#0F1218] whitespace-nowrap flex-shrink-0">
                  +{activeFilterCount}
                </span>
              )}

              {hideWatched && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#1E2531] text-[#ECE9E3] border border-[#2B3443] whitespace-nowrap flex-shrink-0">
                  <EyeOff className="w-3 h-3 text-[#E9A23B]" />
                  <span className="hidden sm:inline">Döljer sedda</span>
                  <span className="sm:hidden">Ej sedda</span>
                </span>
              )}

              {!hasAnyFilterActive && (
                <span className="text-[11px] text-[#8D97A8] truncate">
                  {modeTabs && modeTabs.length > 0
                    ? 'Alla · Alla tjänster'
                    : 'Alla tjänster'}
                </span>
              )}
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8D97A8] whitespace-nowrap flex-shrink-0">
            <span>{hasAnyFilterActive ? 'Ändra' : 'Visa'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </span>
        </button>

        {showQuickMyServices && (
          <>
            <span className="w-px h-4 bg-[#2B3443]/80 flex-shrink-0" />
            <button
              type="button"
              onClick={() =>
                onSelectProviders(isMyServicesSelected ? [] : activeProviderIds)
              }
              aria-pressed={isMyServicesSelected}
              title={
                isMyServicesSelected
                  ? 'Visa alla streamingtjänster'
                  : 'Filtrera på dina valda streamingtjänster'
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all flex-shrink-0 cursor-pointer active:scale-95 whitespace-nowrap ${
                isMyServicesSelected
                  ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] shadow-sm shadow-[#6FA98A]/20'
                  : 'bg-[#6FA98A]/10 text-[#6FA98A] border-[#6FA98A]/35 hover:bg-[#6FA98A]/20'
              }`}
            >
              <Check className="w-3 h-3 stroke-[2.5]" />
              <span className="hidden xs:inline">Mina tjänster</span>
              <span className="xs:hidden">Mina</span>
              <span>({activeProviderIds.length})</span>
            </button>
          </>
        )}

        {hasAnyFilterActive && (
          <>
            <span className="w-px h-4 bg-[#2B3443]/80 flex-shrink-0" />
            <button
              type="button"
              onClick={onResetAll}
              title="Återställ alla filter"
              aria-label="Återställ alla filter"
              className="p-1.5 rounded-xl text-[#8D97A8] hover:text-[#E9A23B] hover:bg-[#1E2531] transition-colors flex-shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl sm:rounded-3xl bg-[#171C25]/90 border border-[#2B3443] shadow-xl backdrop-blur-sm overflow-hidden ${className}`}
    >
      {/* Header */}
      <div className="px-3.5 sm:px-5 py-3 border-b border-[#2B3443]/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#E9A23B]/15 border border-[#E9A23B]/30 text-[#E9A23B] flex items-center justify-center flex-shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-[#ECE9E3] tracking-tight">
            Filter
          </span>
          {loadingSections && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E9A23B] flex-shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {hasAnyFilterActive && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0F1218] hover:bg-[#1E2531] border border-[#2B3443] text-[11px] font-semibold text-[#8D97A8] hover:text-[#E9A23B] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Återställ</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            aria-expanded={true}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#1E2531] hover:bg-[#2B3443] border border-[#2B3443] text-[11px] font-semibold text-[#ECE9E3] transition-colors cursor-pointer"
          >
            <span>Minimera</span>
            <ChevronUp className="w-3.5 h-3.5 text-[#8D97A8]" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-3.5 sm:p-5 space-y-4">
        {/* Mode Tabs */}
        {modeTabs && modeTabs.length > 0 && onModeChange && (
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8D97A8] mb-2">
              Visa
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {modeTabs.map((tab) => {
                const isActive = activeMode === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => onModeChange(tab.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer active:scale-95 ${
                      isActive
                        ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] shadow-sm shadow-[#E9A23B]/20'
                        : 'bg-[#0F1218] text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3] hover:bg-[#1E2531]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Streaming Services or Theatrical Notice */}
        {isTheatricalMode ? (
          <div className="bg-[#0F1218]/80 border border-[#2B3443] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start sm:items-center gap-2 text-xs text-[#ECE9E3]">
              <Ticket className="w-4 h-4 text-[#E9A23B] flex-shrink-0 mt-0.5 sm:mt-0" />
              <span>
                {theatricalNotice}
                {theatricalSecondaryNotice && (
                  <>
                    {' '}
                    <span className="text-[#8D97A8]">{theatricalSecondaryNotice}</span>
                  </>
                )}
              </span>
            </div>
            {theatricalActionLabel && onTheatricalAction && (
              <button
                type="button"
                onClick={onTheatricalAction}
                className="text-xs font-bold text-[#E9A23B] hover:underline self-start sm:self-auto flex-shrink-0 cursor-pointer"
              >
                {theatricalActionLabel}
              </button>
            )}
          </div>
        ) : (
          <div className={modeTabs && modeTabs.length > 0 ? 'pt-3 border-t border-[#2B3443]/60' : ''}>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Tv className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8D97A8] truncate">
                  {streamingSectionLabel}
                </span>
                {selectedProviderIds.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E9A23B]/15 text-[#E9A23B] border border-[#E9A23B]/30 whitespace-nowrap flex-shrink-0">
                    {selectedProviderIds.length === 1
                      ? '1 vald'
                      : `${selectedProviderIds.length} valda`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                {isLoaded && activeProviderIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectProviders(isMyServicesSelected ? [] : activeProviderIds)
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer active:scale-95 ${
                      isMyServicesSelected
                        ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] shadow-sm shadow-[#6FA98A]/20'
                        : 'bg-[#6FA98A]/10 text-[#6FA98A] border-[#6FA98A]/35 hover:bg-[#6FA98A]/20'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    <span>Mina tjänster ({activeProviderIds.length})</span>
                  </button>
                )}

                {selectedProviderIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectProviders([])}
                    className="px-2 py-1 rounded-full text-[11px] font-semibold text-[#8D97A8] hover:text-[#ECE9E3] bg-[#0F1218] hover:bg-[#1E2531] border border-[#2B3443] transition-colors cursor-pointer"
                  >
                    Alla
                  </button>
                )}
              </div>
            </div>

            <ProviderFilterTabs
              selectedProviderIds={selectedProviderIds}
              onSelectProvider={onSelectProviders}
              layout="wrap"
              hidePresetPills={true}
            />
          </div>
        )}

        {/* Advanced Filters Accordion + Hide Watched Toggle */}
        <div className="pt-3 border-t border-[#2B3443]/60">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleAdvanced}
              aria-expanded={isAdvancedOpen}
              className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer group"
            >
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
                <span className="text-xs font-bold text-[#ECE9E3] group-hover:text-[#E9A23B] transition-colors whitespace-nowrap">
                  Fler filter &amp; sortering
                </span>
                {activeFilterCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-[#E9A23B] text-[#0F1218] text-[10px] font-black flex items-center justify-center flex-shrink-0">
                    {activeFilterCount}
                  </span>
                )}
                {!isAdvancedOpen && advancedSummaryTags.length > 0 && (
                  <span className="text-[11px] text-[#8D97A8] truncate">
                    {advancedSummaryTags.join(' · ')}
                  </span>
                )}
              </div>

              {isAdvancedOpen ? (
                <ChevronUp className="w-4 h-4 text-[#8D97A8] group-hover:text-[#ECE9E3] flex-shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#8D97A8] group-hover:text-[#ECE9E3] flex-shrink-0" />
              )}
            </button>

            {onHideWatchedChange && (watchedCount > 0 || hideWatched) && (
              <>
                <span className="w-px h-4 bg-[#2B3443]/80 flex-shrink-0" />
                <button
                  type="button"
                  onClick={() => onHideWatchedChange(!hideWatched)}
                  aria-pressed={hideWatched}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition-all flex-shrink-0 cursor-pointer active:scale-95 ${
                    hideWatched
                      ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] shadow-sm shadow-[#E9A23B]/20'
                      : 'bg-[#0F1218] text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3] hover:border-[#E9A23B]/50'
                  }`}
                >
                  <EyeOff className="w-3 h-3" />
                  <span>Dölj sedda</span>
                </button>
              </>
            )}
          </div>

          {isAdvancedOpen && (
            <AdvancedFilterBar
              mediaType={mediaType}
              onMediaTypeChange={onMediaTypeChange || (() => {})}
              genreIds={genreIds}
              onGenresChange={onGenresChange}
              minRating={minRating}
              onMinRatingChange={onMinRatingChange}
              year={year}
              onYearChange={onYearChange}
              originalLanguage={originalLanguage}
              onOriginalLanguageChange={onOriginalLanguageChange}
              sortBy={sortBy}
              onSortChange={onSortChange}
              onReset={onResetAdvanced}
              activeFilterCount={activeFilterCount}
              hideMediaType={true}
              embedded={true}
            />
          )}
        </div>
      </div>
    </div>
  );
}
