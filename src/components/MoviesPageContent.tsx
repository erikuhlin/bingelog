'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Film,
  Tv,
  Ticket,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { MediaItem, MovieMonetizationFilter } from '@/lib/types';
import { CuratedCategoryRow } from '@/lib/seasonal';
import { SWEDISH_STREAMING_PROVIDERS, filterUpcomingByProviders } from '@/lib/tmdb';
import { useWatchedMediaIds } from '@/lib/useWatchedMediaIds';
import UnifiedFilterPanel, { FilterModeTab } from './UnifiedFilterPanel';
import StreamingNewsRow from './StreamingNewsRow';
import HorizontalMediaRow from './HorizontalMediaRow';
import ExploreFeed from './ExploreFeed';
import ForYouSection from './ForYouSection';
import { getCachedPageSections, setCachedPageSections } from '@/lib/scrollRestoration';

interface MoviesPageContentProps {
  popularMovies: MediaItem[];
  initialNewReleases: MediaItem[];
  theatricalMovies: MediaItem[];
  rentBuyMovies: MediaItem[];
  upcomingMovies: MediaItem[];
  curatedRows: CuratedCategoryRow[];
}

export default function MoviesPageContent({
  popularMovies,
  initialNewReleases,
  theatricalMovies,
  rentBuyMovies,
  upcomingMovies,
  curatedRows,
}: MoviesPageContentProps) {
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
  const [catalogMonetization, setCatalogMonetization] = useState<MovieMonetizationFilter>('all');
  const [genreIds, setGenreIds] = useState<number[]>([]);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [year, setYear] = useState<string | null>(null);
  const [originalLanguage, setOriginalLanguage] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>('popularity.desc');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [hideWatched, setHideWatched] = useState(false);

  const initialProviderKey = selectedProviderIds.length > 0 ? `movies_${selectedProviderIds.slice().sort().join(',')}` : '';
  const initialCached = initialProviderKey ? getCachedPageSections(initialProviderKey) : null;

  const [filteredPopular, setFilteredPopular] = useState<MediaItem[]>(() => initialCached?.popularMovies || popularMovies);
  const [filteredRentBuy, setFilteredRentBuy] = useState<MediaItem[]>(() => initialCached?.rentBuyMovies || rentBuyMovies);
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

  // When user selects streaming providers at the top, update ALL movie sections on the page
  useEffect(() => {
    if (selectedProviderIds.length === 0) {
      setFilteredPopular(popularMovies);
      setFilteredRentBuy(rentBuyMovies);
      setFilteredCuratedRows(curatedRows);
      setLoadingSections(false);
      return;
    }

    const cacheKey = `movies_${selectedProviderIds.slice().sort().join(',')}`;
    const cached = getCachedPageSections(cacheKey);
    if (cached) {
      setFilteredPopular(cached.popularMovies || []);
      setFilteredRentBuy(cached.rentBuyMovies || []);
      setFilteredCuratedRows(cached.curatedRows || []);
      setLoadingSections(false);
      return;
    }

    let isMounted = true;
    const fetchMovieSections = async () => {
      setLoadingSections(true);
      try {
        const params = new URLSearchParams();
        params.set('pageType', 'movies');
        params.set('providerIds', selectedProviderIds.join(','));

        const res = await fetch(`/api/page-sections?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setCachedPageSections(cacheKey, data);
          if (isMounted) {
            setFilteredPopular(data.popularMovies || []);
            setFilteredRentBuy(data.rentBuyMovies || []);
            setFilteredCuratedRows(data.curatedRows || []);
          }
        }
      } catch (err) {
        console.error('Failed to fetch filtered movie sections:', err);
      } finally {
        if (isMounted) {
          setLoadingSections(false);
        }
      }
    };

    fetchMovieSections();
    return () => {
      isMounted = false;
    };
  }, [selectedProviderIds, popularMovies, rentBuyMovies, curatedRows]);

  const isFilteredByProvider = selectedProviderIds.length > 0;

  // Upcoming movies filtered by selected providers
  const activeUpcomingMovies = useMemo(
    () => filterUpcomingByProviders(upcomingMovies, selectedProviderIds),
    [upcomingMovies, selectedProviderIds]
  );

  const activeFilterCount =
    genreIds.length +
    (minRating ? 1 : 0) +
    (year ? 1 : 0) +
    (originalLanguage ? 1 : 0) +
    (sortBy !== 'popularity.desc' ? 1 : 0);

  const hasAnyFilterActive =
    activeFilterCount > 0 ||
    selectedProviderIds.length > 0 ||
    catalogMonetization !== 'all' ||
    hideWatched;

  const filterWatched = (list: MediaItem[]) =>
    hideWatched
      ? list.filter((item) => !watchedKeys.has(`${item.media_type}-${item.id}`))
      : list;

  const handleResetAllFilters = () => {
    setSelectedProviderIds([]);
    setCatalogMonetization('all');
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

  const isTheatricalMode = catalogMonetization === 'theatrical';
  const isRentBuyMode = catalogMonetization === 'rent_buy';
  const isStreamingOnly = catalogMonetization === 'flatrate' || isFilteredByProvider;

  const movieModeTabs: FilterModeTab[] = useMemo(() => {
    const tabs: FilterModeTab[] = [
      { value: 'all', label: 'Alla filmer', icon: <Sparkles className="w-3.5 h-3.5" /> },
      { value: 'flatrate', label: 'Streama', icon: <Tv className="w-3.5 h-3.5" /> },
    ];
    if (!isFilteredByProvider) {
      tabs.push({
        value: 'theatrical',
        label: 'Bioaktuella',
        icon: <Ticket className="w-3.5 h-3.5" />,
      });
    }
    tabs.push({
      value: 'rent_buy',
      label: 'Hyr & Köp',
      icon: <ShoppingBag className="w-3.5 h-3.5" />,
    });
    return tabs;
  }, [isFilteredByProvider]);

  return (
    <div className="space-y-8 sm:space-y-10 w-full max-w-full overflow-hidden">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#ECE9E3] tracking-tight flex items-center gap-3">
          <Film className="w-7 h-7 sm:w-8 sm:h-8 text-[#E9A23B]" />
          <span>Utforska Filmer</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#8D97A8] mt-1.5 max-w-2xl leading-relaxed">
          Välj hur du vill titta (bio, hyr/köp eller streaming) och filtrera på dina favorittjänster och genrer på ett och samma ställe.
        </p>
      </div>

      {/* 1. Unified Filter Control Card (Collapsible by default for compact mobile UX) */}
      <UnifiedFilterPanel
        modeTabs={movieModeTabs}
        activeMode={catalogMonetization}
        onModeChange={(mode) => setCatalogMonetization(mode as MovieMonetizationFilter)}
        defaultModeValue="all"
        isTheatricalMode={isTheatricalMode}
        theatricalNotice="Visar filmer som går på svenska biografer just nu."
        theatricalActionLabel="Växla till streaming"
        onTheatricalAction={() => setCatalogMonetization('flatrate')}
        selectedProviderIds={selectedProviderIds}
        onSelectProviders={handleSelectProviders}
        streamingSectionLabel={isRentBuyMode ? 'Tjänster med hyr & köp' : 'Streamingtjänster'}
        loadingSections={loadingSections}
        mediaType="movie"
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

      {/* When in Theatrical mode: Highlight bio films directly */}
      {activeFilterCount === 0 && (
        <>
          {isTheatricalMode && (
            <>
              {filterWatched(theatricalMovies).length > 0 && (
                <HorizontalMediaRow
                  rowId="movies_theatrical"
                  title="Bioaktuella filmer just nu"
                  description="Filmer som visas på biografer i Sverige just nu"
                  badge="På bio"
                  iconType="film"
                  iconColor="text-[#E9A23B]"
                  items={filterWatched(theatricalMovies)}
                />
              )}
            </>
          )}

          {/* When in Rent/Buy mode: Highlight digital rent & buy directly */}
          {isRentBuyMode && (
            <>
              {filterWatched(filteredRentBuy).length > 0 && (
                <HorizontalMediaRow
                  rowId="movies_rent_buy"
                  title={isFilteredByProvider ? `Hyr & köp på ${providerLabel}` : 'Nytt att hyra & köpa digitalt'}
                  description={
                    isFilteredByProvider
                      ? `Nya filmer tillgängliga att hyra eller köpa på ${selectedProviderNames.join(', ')}`
                      : 'Nya filmer tillgängliga att hyra eller köpa på Apple TV, Prime Video, Viaplay m.fl.'
                  }
                  badge="Hyr & Köp"
                  iconType="film"
                  iconColor="text-sky-400"
                  items={filterWatched(filteredRentBuy)}
                />
              )}
            </>
          )}

          {/* When in All or Streaming mode: Show regular streaming rows */}
          {!isTheatricalMode && !isRentBuyMode && (
            <>
              {/* 2. Top Horizontal Row: "Nya filmer på streaming" */}
              <StreamingNewsRow
                initialItems={initialNewReleases}
                selectedProviderIds={selectedProviderIds}
                defaultMediaType="movie"
                hideWatched={hideWatched}
                watchedKeys={watchedKeys}
              />

              {/* 2b. "Filmer för dig" */}
              <ForYouSection
                selectedProviderIds={selectedProviderIds}
                mediaType="movie"
                hideWatched={hideWatched}
                watchedKeys={watchedKeys}
              />

              {/* 3. Horizontal Row: "Populära filmer" */}
              {filterWatched(filteredPopular).length > 0 && (
                <HorizontalMediaRow
                  rowId="movies_popular"
                  title={
                    isFilteredByProvider
                      ? `Populära filmer på ${providerLabel}`
                      : 'Populära filmer just nu'
                  }
                  description={
                    isFilteredByProvider
                      ? `De mest streamade och populära filmerna just nu på ${selectedProviderNames.join(', ')}`
                      : 'Filmerna som flest tittar på just nu i Sverige'
                  }
                  iconType="sparkles"
                  iconColor="text-[#E9A23B]"
                  items={filterWatched(filteredPopular)}
                />
              )}

              {/* 4. Horizontal Row: "Bioaktuella filmer" - Visas endast om ej filtrerat på abonnemangstjänst och läget är Alla */}
              {!isStreamingOnly && filterWatched(theatricalMovies).length > 0 && (
                <HorizontalMediaRow
                  rowId="movies_theatrical"
                  title="Bioaktuella filmer just nu"
                  description="Filmer som visas på biografer i Sverige just nu"
                  badge="På bio"
                  iconType="film"
                  iconColor="text-[#E9A23B]"
                  items={filterWatched(theatricalMovies)}
                />
              )}

              {/* 5. Horizontal Row: "Nytt att hyra & köpa" */}
              {!isStreamingOnly && filterWatched(filteredRentBuy).length > 0 && (
                <HorizontalMediaRow
                  rowId="movies_rent_buy"
                  title={
                    isFilteredByProvider
                      ? `Hyr & köp på ${providerLabel}`
                      : 'Nytt att hyra & köpa digitalt'
                  }
                  description={
                    isFilteredByProvider
                      ? `Nya filmer tillgängliga att hyra eller köpa på ${selectedProviderNames.join(', ')}`
                      : 'Nya biofilmer som nu finns att hyra eller köpa på Apple TV, Prime Video, Viaplay, SF Anytime m.fl.'
                  }
                  badge="Hyr & Köp"
                  iconType="film"
                  iconColor="text-sky-400"
                  items={filterWatched(filteredRentBuy)}
                />
              )}

              {/* 6. Kommande filmer */}
              {filterWatched(activeUpcomingMovies).length > 0 && (
                <HorizontalMediaRow
                  rowId="movies_upcoming"
                  title={
                    isFilteredByProvider
                      ? `Kommande filmer på ${providerLabel}`
                      : 'Kommande filmer'
                  }
                  description={
                    isFilteredByProvider
                      ? `Kommande filmer på ${selectedProviderNames.join(', ')}`
                      : 'Biopremiärer och filmer som släpps snart'
                  }
                  iconType="calendar"
                  iconColor="text-[#E9A23B]"
                  items={filterWatched(activeUpcomingMovies)}
                  moreLink={{
                    href: '/upcoming?tab=movies',
                    label: 'Visa alla kommande',
                  }}
                />
              )}

              {/* 7. Samtliga genre- & kategorisektioner */}
              <div className={`space-y-2 transition-opacity duration-200 ${loadingSections ? 'opacity-60' : 'opacity-100'}`}>
                {filteredCuratedRows.map((row) => {
                  const rowItems = filterWatched(row.items);
                  if (rowItems.length === 0) return null;
                  return (
                    <HorizontalMediaRow
                      key={`movie-row-${row.id}`}
                      rowId={`movies_curated_${row.id}`}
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
        </>
      )}

      {/* 8. Utforska hela filmkatalogen synkad med toppfiltren */}
      <div className={activeFilterCount > 0 ? 'space-y-4' : 'pt-6 border-t border-[#2B3443] space-y-4'}>
        <ExploreFeed
          initialTrending={popularMovies}
          defaultMediaType="movie"
          title={
            isTheatricalMode
              ? 'Bioaktuella filmer'
              : isRentBuyMode
              ? 'Hyr- & köpfilmer'
              : isFilteredByProvider
              ? `Filmer på ${providerLabel}`
              : 'Utforska filmer'
          }
          externalProviderIds={selectedProviderIds}
          onExternalProviderChange={handleSelectProviders}
          externalMonetizationType={catalogMonetization}
          onExternalMonetizationChange={setCatalogMonetization}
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
