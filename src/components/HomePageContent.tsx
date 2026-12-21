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
import HeroCarousel from './HeroCarousel';
import UnifiedFilterPanel, { FilterModeTab } from './UnifiedFilterPanel';
import StreamingNewsRow from './StreamingNewsRow';
import ContinueWatchingSection from './ContinueWatchingSection';
import ForYouSection from './ForYouSection';
import HorizontalMediaRow from './HorizontalMediaRow';
import ExploreFeed from './ExploreFeed';
import { getCachedPageSections, setCachedPageSections } from '@/lib/scrollRestoration';

interface HomePageContentProps {
  carouselItems: MediaItem[];
  trendingList: MediaItem[];
  initialNewReleases: MediaItem[];
  theatricalMovies: MediaItem[];
  initialRentBuyMovies: MediaItem[];
  initialUpcoming: MediaItem[];
  initialCuratedRows: CuratedCategoryRow[];
  popularCombined: MediaItem[];
}

export default function HomePageContent({
  carouselItems,
  trendingList,
  initialNewReleases,
  theatricalMovies,
  initialRentBuyMovies,
  initialUpcoming,
  initialCuratedRows,
  popularCombined,
}: HomePageContentProps) {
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
  const [homeMode, setHomeMode] = useState<'all' | 'movie' | 'tv' | 'theatrical' | 'rent_buy'>('all');
  const [genreId, setGenreId] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [year, setYear] = useState<string | null>(null);
  const [originalLanguage, setOriginalLanguage] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>('popularity.desc');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [hideWatched, setHideWatched] = useState(false);

  const initialProviderKey = selectedProviderIds.length > 0 ? `home_${selectedProviderIds.slice().sort().join(',')}` : '';
  const initialCached = initialProviderKey ? getCachedPageSections(initialProviderKey) : null;

  const [filteredTrending, setFilteredTrending] = useState<MediaItem[]>(() => initialCached?.trending || []);
  const [filteredRentBuy, setFilteredRentBuy] = useState<MediaItem[]>(() => initialCached?.rentBuyMovies || initialRentBuyMovies);
  const [filteredCuratedRows, setFilteredCuratedRows] = useState<CuratedCategoryRow[]>(() => initialCached?.curatedRows || initialCuratedRows);
  const [loadingSections, setLoadingSections] = useState(false);

  const handleSelectProviders = (ids: number[]) => {
    setSelectedProviderIds(ids);
    // If user picks a streaming provider while in theatrical mode, switch mode to 'all'
    if (ids.length > 0 && homeMode === 'theatrical') {
      setHomeMode('all');
    }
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

  // Fetch all page sections filtered by selectedProviderIds when providers change
  useEffect(() => {
    if (selectedProviderIds.length === 0) {
      setFilteredTrending([]);
      setFilteredRentBuy(initialRentBuyMovies);
      setFilteredCuratedRows(initialCuratedRows);
      setLoadingSections(false);
      return;
    }

    const cacheKey = `home_${selectedProviderIds.slice().sort().join(',')}`;
    const cached = getCachedPageSections(cacheKey);
    if (cached) {
      setFilteredTrending(cached.trending || []);
      setFilteredRentBuy(cached.rentBuyMovies || []);
      setFilteredCuratedRows(cached.curatedRows || []);
      setLoadingSections(false);
      return;
    }

    let isMounted = true;
    const fetchSections = async () => {
      setLoadingSections(true);
      try {
        const params = new URLSearchParams();
        params.set('pageType', 'home');
        params.set('providerIds', selectedProviderIds.join(','));

        const res = await fetch(`/api/page-sections?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setCachedPageSections(cacheKey, data);
          if (isMounted) {
            setFilteredTrending(data.trending || []);
            setFilteredRentBuy(data.rentBuyMovies || []);
            setFilteredCuratedRows(data.curatedRows || []);
          }
        }
      } catch (err) {
        console.error('Failed to load filtered home sections:', err);
      } finally {
        if (isMounted) {
          setLoadingSections(false);
        }
      }
    };

    fetchSections();
    return () => {
      isMounted = false;
    };
  }, [selectedProviderIds, initialRentBuyMovies, initialCuratedRows]);

  const isFilteredByProvider = selectedProviderIds.length > 0;

  // Trending row items
  const activeTrendingList = useMemo(() => {
    if (!isFilteredByProvider) return trendingList;
    return filteredTrending;
  }, [isFilteredByProvider, filteredTrending, trendingList]);

  // Upcoming items filtered by selected providers
  const activeUpcoming = useMemo(
    () => filterUpcomingByProviders(initialUpcoming, selectedProviderIds),
    [initialUpcoming, selectedProviderIds]
  );

  const effectiveMediaType: 'all' | 'movie' | 'tv' =
    homeMode === 'tv'
      ? 'tv'
      : homeMode === 'movie' || homeMode === 'theatrical' || homeMode === 'rent_buy'
      ? 'movie'
      : 'all';

  const effectiveMonetization: MovieMonetizationFilter =
    homeMode === 'theatrical' ? 'theatrical' : homeMode === 'rent_buy' ? 'rent_buy' : 'all';

  const isTheatricalMode = homeMode === 'theatrical';
  const isRentBuyMode = homeMode === 'rent_buy';

  const activeFilterCount =
    (genreId ? 1 : 0) +
    (minRating ? 1 : 0) +
    (year ? 1 : 0) +
    (originalLanguage ? 1 : 0) +
    (sortBy !== 'popularity.desc' ? 1 : 0);

  const hasAnyFilterActive =
    activeFilterCount > 0 || selectedProviderIds.length > 0 || homeMode !== 'all' || hideWatched;

  const filterWatched = (list: MediaItem[]) =>
    hideWatched
      ? list.filter((item) => !watchedKeys.has(`${item.media_type}-${item.id}`))
      : list;

  const handleResetAllFilters = () => {
    setSelectedProviderIds([]);
    setHomeMode('all');
    setGenreId(null);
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

  const homeModeTabs: FilterModeTab[] = useMemo(() => {
    const tabs: FilterModeTab[] = [
      { value: 'all', label: 'Alla', icon: <Sparkles className="w-3.5 h-3.5" /> },
      { value: 'movie', label: 'Filmer', icon: <Film className="w-3.5 h-3.5" /> },
      { value: 'tv', label: 'Serier', icon: <Tv className="w-3.5 h-3.5" /> },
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
    <div className="w-full max-w-full overflow-hidden">
      {/* 1. Hero Carousel (#1–#5) */}
      {carouselItems.length > 0 && <HeroCarousel items={carouselItems} />}

      {/* 2. Top Unified Filter Card (Collapsible by default for compact mobile UX) */}
      <UnifiedFilterPanel
        className="mb-6 sm:mb-8"
        modeTabs={homeModeTabs}
        activeMode={homeMode}
        onModeChange={(mode) =>
          setHomeMode(mode as 'all' | 'movie' | 'tv' | 'theatrical' | 'rent_buy')
        }
        defaultModeValue="all"
        isTheatricalMode={isTheatricalMode}
        theatricalNotice="Visar filmer som går på svenska biografer just nu."
        theatricalSecondaryNotice="(Biograffilmer är inte kopplade till streamingtjänster.)"
        theatricalActionLabel="Visa alla / streaming"
        onTheatricalAction={() => setHomeMode('all')}
        selectedProviderIds={selectedProviderIds}
        onSelectProviders={handleSelectProviders}
        streamingSectionLabel="Streamingtjänster"
        loadingSections={loadingSections}
        mediaType={effectiveMediaType}
        onMediaTypeChange={(type) => {
          if (type === 'all') setHomeMode('all');
          else if (type === 'movie') setHomeMode('movie');
          else if (type === 'tv') setHomeMode('tv');
        }}
        genreId={genreId}
        onGenreChange={setGenreId}
        minRating={minRating}
        onMinRatingChange={setMinRating}
        year={year}
        onYearChange={setYear}
        originalLanguage={originalLanguage}
        onOriginalLanguageChange={setOriginalLanguage}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onResetAdvanced={() => {
          setGenreId(null);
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

      {/* Mode-specific or Full Feed Sections */}
      {activeFilterCount === 0 && (isTheatricalMode ? (
        /* Theatrical mode only */
        <div className="space-y-8 sm:space-y-10">
          {filterWatched(theatricalMovies).length > 0 && (
            <HorizontalMediaRow
              rowId="home_theatrical"
              title="Bioaktuella filmer just nu"
              description="Filmer som visas på biografer i Sverige just nu"
              badge="På bio"
              iconType="film"
              iconColor="text-[#E9A23B]"
              items={filterWatched(theatricalMovies)}
            />
          )}
        </div>
      ) : isRentBuyMode ? (
        /* Rent & Buy mode only */
        <div className="space-y-8 sm:space-y-10">
          {filterWatched(filteredRentBuy).length > 0 && (
            <HorizontalMediaRow
              rowId="home_rent_buy"
              title={
                isFilteredByProvider
                  ? `Hyr & köp på ${providerLabel}`
                  : 'Nytt att hyra & köpa digitalt'
              }
              description={
                isFilteredByProvider
                  ? `Nya filmer att hyra eller köpa på ${selectedProviderNames.join(', ')}`
                  : 'Nya biofilmer som nu finns att hyra eller köpa på Apple TV, Prime Video, Viaplay, SF Anytime m.fl.'
              }
              badge="Hyr & Köp"
              iconType="film"
              iconColor="text-sky-400"
              items={filterWatched(filteredRentBuy)}
            />
          )}
        </div>
      ) : (
        /* Standard overview (All, Movies or Series) */
        <div className="space-y-8 sm:space-y-10">
          {/* 3. "Nyheter på streaming" - Horizontal side-scroll */}
          <StreamingNewsRow
            key={`news-row-${effectiveMediaType}-${selectedProviderIds.join(',')}`}
            initialItems={initialNewReleases}
            selectedProviderIds={selectedProviderIds}
            defaultMediaType={effectiveMediaType}
            hideWatched={hideWatched}
            watchedKeys={watchedKeys}
          />

          {/* 4. "Tittar på" - Active Series with progress bar for user */}
          {homeMode !== 'movie' && <ContinueWatchingSection />}

          {/* 5. "För dig" - Personalized Recommendations (Adapts to selected providers!) */}
          <ForYouSection
            selectedProviderIds={selectedProviderIds}
            mediaType={effectiveMediaType}
            hideWatched={hideWatched}
            watchedKeys={watchedKeys}
          />

          {/* 6. "Trendar i veckan" / "Populärt på valda tjänster" */}
          {filterWatched(activeTrendingList).length > 0 && (
            <HorizontalMediaRow
              rowId="home_trending"
              title={
                isFilteredByProvider
                  ? `Trendar & populärt på ${providerLabel}`
                  : 'Trendar i veckan'
              }
              description={
                isFilteredByProvider
                  ? `Mest populära titlar just nu på ${selectedProviderNames.join(', ')}`
                  : 'De mest omtalade och populära titlarna den här veckan'
              }
              iconType="sparkles"
              iconColor="text-[#E9A23B]"
              items={filterWatched(activeTrendingList)}
            />
          )}

          {/* 7. "Bioaktuella filmer" - Visas som default, försvinner när man filtrerar på streamingtjänster eller väljer endast serier */}
          {!isFilteredByProvider && homeMode !== 'tv' && filterWatched(theatricalMovies).length > 0 && (
            <HorizontalMediaRow
              rowId="home_theatrical"
              title="Bioaktuella filmer just nu"
              description="Filmer som går på svenska biografer just nu"
              badge="På bio"
              iconType="film"
              iconColor="text-[#E9A23B]"
              items={filterWatched(theatricalMovies)}
            />
          )}

          {/* 8. "Nytt att hyra & köpa" - Visas om inte endast serier är valt */}
          {homeMode !== 'tv' && filterWatched(filteredRentBuy).length > 0 && (
            <HorizontalMediaRow
              rowId="home_rent_buy"
              title={
                isFilteredByProvider
                  ? `Hyr & köp på ${providerLabel}`
                  : 'Nytt att hyra & köpa digitalt'
              }
              description={
                isFilteredByProvider
                  ? `Nya filmer att hyra eller köpa på ${selectedProviderNames.join(', ')}`
                  : 'Nya biofilmer som nu finns att hyra eller köpa på Apple TV, Prime Video, Viaplay, SF Anytime m.fl.'
              }
              badge="Hyr & Köp"
              iconType="film"
              iconColor="text-sky-400"
              items={filterWatched(filteredRentBuy)}
            />
          )}

          {/* 9. "Kommande premiärer" - Filtreras efter valda streamingtjänster */}
          {filterWatched(activeUpcoming).length > 0 && (
            <HorizontalMediaRow
              rowId="home_upcoming"
              title={
                isFilteredByProvider
                  ? `Kommande på ${providerLabel}`
                  : 'Kommande premiärer'
              }
              description={
                isFilteredByProvider
                  ? `Kommande filmer, serier och säsonger på ${selectedProviderNames.join(', ')}`
                  : 'Efterlängtade filmer, nya serier och säsonger som släpps snart'
              }
              iconType="calendar"
              iconColor="text-[#E9A23B]"
              items={filterWatched(activeUpcoming)}
              moreLink={{
                href: '/upcoming',
                label: 'Visa alla kommande',
              }}
            />
          )}

          {/* 10. Samtliga genre- & kategorisektioner (anpassas dynamiskt efter valda streamingtjänster) */}
          <div className={`space-y-2 transition-opacity duration-200 ${loadingSections ? 'opacity-60' : 'opacity-100'}`}>
            {filteredCuratedRows.map((row) => {
              const rowItems = filterWatched(row.items);
              if (rowItems.length === 0) return null;
              return (
                <HorizontalMediaRow
                  key={`home-row-${row.id}`}
                  rowId={`home_curated_${row.id}`}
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
        </div>
      ))}

      {/* 11. Utforska hela katalogen längst ner */}
      <div className={activeFilterCount > 0 ? '' : 'pt-8 sm:pt-10 mt-8 sm:mt-10 border-t border-[#2B3443]'}>
        <ExploreFeed
          initialTrending={popularCombined}
          defaultMediaType="all"
          title="Utforska hela katalogen"
          externalProviderIds={selectedProviderIds}
          onExternalProviderChange={handleSelectProviders}
          externalMediaType={effectiveMediaType}
          onExternalMediaTypeChange={(type) => {
            if (type === 'all' && homeMode !== 'theatrical' && homeMode !== 'rent_buy') setHomeMode('all');
            else if (type === 'movie') setHomeMode('movie');
            else if (type === 'tv') setHomeMode('tv');
          }}
          externalMonetizationType={effectiveMonetization}
          onExternalMonetizationChange={(m) => {
            if (m === 'theatrical') setHomeMode('theatrical');
            else if (m === 'rent_buy') setHomeMode('rent_buy');
            else if (m === 'all' || m === 'flatrate') setHomeMode('all');
          }}
          externalGenreId={genreId}
          onExternalGenreChange={setGenreId}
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
