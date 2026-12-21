'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Tv } from 'lucide-react';
import { MediaItem } from '@/lib/types';
import { CuratedCategoryRow } from '@/lib/seasonal';
import { SWEDISH_STREAMING_PROVIDERS, filterUpcomingByProviders } from '@/lib/tmdb';
import { useWatchedMediaIds } from '@/lib/useWatchedMediaIds';
import UnifiedFilterPanel from './UnifiedFilterPanel';
import StreamingNewsRow from './StreamingNewsRow';
import UpcomingShowsSection from './UpcomingShowsSection';
import HorizontalMediaRow from './HorizontalMediaRow';
import ExploreFeed from './ExploreFeed';
import ForYouSection from './ForYouSection';
import { getCachedPageSections, setCachedPageSections } from '@/lib/scrollRestoration';

interface ShowsPageContentProps {
  popularShows: MediaItem[];
  initialNewReleases: MediaItem[];
  upcomingSeasons: MediaItem[];
  upcomingNewShows: MediaItem[];
  curatedRows: CuratedCategoryRow[];
}

export default function ShowsPageContent({
  popularShows,
  initialNewReleases,
  upcomingSeasons,
  upcomingNewShows,
  curatedRows,
}: ShowsPageContentProps) {
  const [selectedProviderIds, setSelectedProviderIds] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = sessionStorage.getItem('bingelog_selected_providers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const { watchedKeys, watchedCount } = useWatchedMediaIds();
  const [genreIds, setGenreIds] = useState<number[]>([]);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [year, setYear] = useState<string | null>(null);
  const [originalLanguage, setOriginalLanguage] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>('popularity.desc');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [hideWatched, setHideWatched] = useState(false);

  const initialProviderKey = selectedProviderIds.length > 0 ? `shows_${selectedProviderIds.slice().sort().join(',')}` : '';
  const initialCached = initialProviderKey ? getCachedPageSections(initialProviderKey) : null;

  const [filteredPopular, setFilteredPopular] = useState<MediaItem[]>(() => initialCached?.popularShows || popularShows);
  const [filteredCuratedRows, setFilteredCuratedRows] = useState<CuratedCategoryRow[]>(() => initialCached?.curatedRows || curatedRows);
  const [loadingSections, setLoadingSections] = useState(false);

  const handleSelectProviders = (ids: number[]) => {
    setSelectedProviderIds(ids);
    try {
      if (ids.length > 0) {
        sessionStorage.setItem('bingelog_selected_providers', JSON.stringify(ids));
      } else {
        sessionStorage.removeItem('bingelog_selected_providers');
      }
    } catch {
      // ignore
    }
  };

  const selectedProviderNames = useMemo(
    () =>
      selectedProviderIds
        .map((id) => SWEDISH_STREAMING_PROVIDERS.find((p) => p.id === id)?.name)
        .filter(Boolean) as string[],
    [selectedProviderIds]
  );

  const providerLabel =
    selectedProviderNames.length === 1
      ? selectedProviderNames[0]
      : selectedProviderNames.length === 2
      ? `${selectedProviderNames[0]} & ${selectedProviderNames[1]}`
      : selectedProviderNames.length > 2
      ? `${selectedProviderNames.slice(0, 2).join(', ')} +${selectedProviderNames.length - 2}`
      : '';

  // When user selects streaming providers at the top, update ALL series sections on the page
  useEffect(() => {
    if (selectedProviderIds.length === 0) {
      setFilteredPopular(popularShows);
      setFilteredCuratedRows(curatedRows);
      setLoadingSections(false);
      return;
    }

    const cacheKey = `shows_${selectedProviderIds.slice().sort().join(',')}`;
    const cached = getCachedPageSections(cacheKey);
    if (cached) {
      setFilteredPopular(cached.popularShows || []);
      setFilteredCuratedRows(cached.curatedRows || []);
      setLoadingSections(false);
      return;
    }

    let isMounted = true;
    const fetchShowSections = async () => {
      setLoadingSections(true);
      try {
        const params = new URLSearchParams();
        params.set('pageType', 'shows');
        params.set('providerIds', selectedProviderIds.join(','));

        const res = await fetch(`/api/page-sections?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setCachedPageSections(cacheKey, data);
          if (isMounted) {
            setFilteredPopular(data.popularShows || []);
            setFilteredCuratedRows(data.curatedRows || []);
          }
        }
      } catch (err) {
        console.error('Failed to fetch filtered show sections:', err);
      } finally {
        if (isMounted) {
          setLoadingSections(false);
        }
      }
    };

    fetchShowSections();
    return () => {
      isMounted = false;
    };
  }, [selectedProviderIds, popularShows, curatedRows]);

  const isFilteredByProvider = selectedProviderIds.length > 0;

  const activeUpcomingSeasons = useMemo(
    () => filterUpcomingByProviders(upcomingSeasons, selectedProviderIds),
    [upcomingSeasons, selectedProviderIds]
  );

  const activeUpcomingNewShows = useMemo(
    () => filterUpcomingByProviders(upcomingNewShows, selectedProviderIds),
    [upcomingNewShows, selectedProviderIds]
  );

  const activeFilterCount =
    genreIds.length +
    (minRating ? 1 : 0) +
    (year ? 1 : 0) +
    (originalLanguage ? 1 : 0) +
    (sortBy !== 'popularity.desc' ? 1 : 0);

  const hasAnyFilterActive =
    activeFilterCount > 0 || selectedProviderIds.length > 0 || hideWatched;

  const filterWatched = (list: MediaItem[]) =>
    hideWatched
      ? list.filter((item) => !watchedKeys.has(`${item.media_type}-${item.id}`))
      : list;

  const handleResetAllFilters = () => {
    setSelectedProviderIds([]);
    setGenreIds([]);
    setMinRating(null);
    setYear(null);
    setOriginalLanguage(null);
    setSortBy('popularity.desc');
    setIsFilterOpen(false);
    setHideWatched(false);
    try {
      sessionStorage.removeItem('bingelog_selected_providers');
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10 w-full max-w-full overflow-hidden">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#ECE9E3] tracking-tight flex items-center gap-3">
          <Tv className="w-7 h-7 sm:w-8 sm:h-8 text-[#6FA98A]" />
          <span>Utforska Serier</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#8D97A8] mt-1.5 max-w-2xl leading-relaxed">
          Välj dina streamingtjänster och filtrera bland samtliga seriesektioner, nya säsonger och genrer på ett och samma ställe.
        </p>
      </div>

      {/* 1. Top Unified Filter Card (Collapsible by default for compact mobile UX) */}
      <UnifiedFilterPanel
        selectedProviderIds={selectedProviderIds}
        onSelectProviders={handleSelectProviders}
        streamingSectionLabel="Streamingtjänster"
        loadingSections={loadingSections}
        mediaType="tv"
        genreIds={genreIds}
        onGenresChange={setGenreIds}
        minRating={minRating}
        onMinRatingChange={setMinRating}
        year={year}
        onYearChange={setYear}
        originalLanguage={originalLanguage}
        onOriginalLanguageChange={setOriginalLanguage}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onResetAdvanced={() => {
          setGenreIds([]);
          setMinRating(null);
          setYear(null);
          setOriginalLanguage(null);
          setSortBy('popularity.desc');
        }}
        activeFilterCount={activeFilterCount}
        isAdvancedOpen={isFilterOpen}
        onToggleAdvanced={() => setIsFilterOpen((prev) => !prev)}
        hasAnyFilterActive={hasAnyFilterActive}
        onResetAll={handleResetAllFilters}
        hideWatched={hideWatched}
        onHideWatchedChange={setHideWatched}
        watchedCount={watchedCount}
      />

      {activeFilterCount === 0 && (
        <>
          {/* 2. Top Horizontal Row: "Nya serier & säsonger på streaming" */}
          <StreamingNewsRow
            initialItems={initialNewReleases}
            selectedProviderIds={selectedProviderIds}
            defaultMediaType="tv"
            hideWatched={hideWatched}
            watchedKeys={watchedKeys}
          />

          {/* 2b. "Serier för dig" */}
          <ForYouSection
            selectedProviderIds={selectedProviderIds}
            mediaType="tv"
            hideWatched={hideWatched}
            watchedKeys={watchedKeys}
          />

          {/* 3. Horizontal Row: "Populära & trendande serier" (reacts to selected streaming services) */}
          {filterWatched(filteredPopular).length > 0 && (
            <HorizontalMediaRow
              rowId="shows_popular"
              title={
                isFilteredByProvider
                  ? `Populärt & trendar på ${providerLabel}`
                  : 'Populära & trendande serier'
              }
              description={
                isFilteredByProvider
                  ? `De mest streamade och omtalade serierna just nu på ${selectedProviderNames.join(', ')}`
                  : 'Serierna som flest tittar på och pratar om just nu'
              }
              iconType="sparkles"
              iconColor="text-[#E9A23B]"
              items={filterWatched(filteredPopular)}
            />
          )}

          {/* 4. Kommande serier & nya säsonger (filtreras efter valda tjänster) */}
          <UpcomingShowsSection
            upcomingSeasons={activeUpcomingSeasons}
            upcomingNewShows={activeUpcomingNewShows}
          />

          {/* 5. Samtliga genre- & kategorisektioner (anpassas dynamiskt till valda streamingtjänster!) */}
          <div className={`space-y-2 transition-opacity duration-200 ${loadingSections ? 'opacity-60' : 'opacity-100'}`}>
            {filteredCuratedRows.map((row) => {
              const rowItems = filterWatched(row.items);
              if (rowItems.length === 0) return null;
              return (
                <HorizontalMediaRow
                  key={`show-row-${row.id}`}
                  rowId={`shows_curated_${row.id}`}
                  title={isFilteredByProvider ? `${row.title} • ${providerLabel}` : row.title}
                  description={row.description}
                  badge={row.badge}
                  iconType={row.iconType}
                  iconColor={row.iconColor}
                  items={rowItems}
                />
              );
            })}
          </div>
        </>
      )}

      {/* 6. Main Series Catalog synced with top streaming selector & filters */}
      <div className={activeFilterCount > 0 ? '' : 'pt-4 border-t border-[#2B3443]'}>
        <ExploreFeed
          initialTrending={popularShows}
          defaultMediaType="tv"
          title={isFilteredByProvider ? `Serier på ${providerLabel}` : 'Utforska serier'}
          externalProviderIds={selectedProviderIds}
          onExternalProviderChange={handleSelectProviders}
          externalGenreIds={genreIds}
          onExternalGenresChange={setGenreIds}
          externalMinRating={minRating}
          onExternalMinRatingChange={setMinRating}
          externalYear={year}
          onExternalYearChange={setYear}
          externalSortBy={sortBy}
          onExternalSortChange={setSortBy}
          externalOriginalLanguage={originalLanguage}
          onExternalOriginalLanguageChange={setOriginalLanguage}
          hideProviderTabs={true}
          hideFilterBar={true}
          hideWatched={hideWatched}
          onHideWatchedChange={setHideWatched}
        />
      </div>
    </div>
  );
}
