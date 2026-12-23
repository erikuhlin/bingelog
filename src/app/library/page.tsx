'use client';

import React, { useState, useEffect, useTransition, Suspense, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bookmark,
  BookmarkCheck,
  Eye,
  CheckCircle2,
  Star,
  Search,
  Film,
  Tv,
  Sparkles,
  LayoutGrid,
  List,
  UserPlus,
  X,
  Check,
  RotateCcw,
  Lock,
  Layers,
  Plus,
  ListPlus,
  ListChecks,
  ChevronRight,
  SlidersHorizontal,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  getUserMediaList,
  getAllWatchedEpisodesCount,
  markNextEpisodeWatched,
  unmarkEpisodeWatched,
  getShowProgress,
  syncAllWatchedEpisodes,
} from '@/lib/storage';
import {
  UserMediaRecord,
  WatchStatus,
  MediaType,
  LibraryProviderInfo,
  WatchProvider,
  CustomList,
  CustomListMediaInput,
} from '@/lib/types';
import { useCustomLists } from '@/lib/useCustomLists';
import { getImageUrl } from '@/lib/tmdb';
import { useAuth } from '@/context/AuthContext';
import { useUserProviders } from '@/context/UserProvidersContext';
import {
  getItemAvailability,
  getCanonicalProvider,
  normalizeSwedishProviderId,
  ItemAvailabilityResult,
} from '@/lib/streamingServices';
import {
  getCachedLibraryProviders,
  mergeCachedLibraryProviders,
} from '@/lib/scrollRestoration';
import BrandLogo from '@/components/BrandLogo';
import LibraryStatsHeader from '@/components/LibraryStatsHeader';
import ContinueWatchingRow, { SeriesMetaInfo } from '@/components/ContinueWatchingRow';
import StreamingOverviewSection from '@/components/StreamingOverviewSection';
import StatusSelector from '@/components/StatusSelector';
import { CustomListsGallery } from '@/components/CustomListsSection';
import CustomListFormModal, {
  CustomListPreset,
} from '@/components/CustomListFormModal';
import AddToListModal from '@/components/AddToListModal';

type FilterStatus = 'all' | WatchStatus;
type FilterType = 'all' | MediaType;
type SortOption = 'updated' | 'rating' | 'title' | 'year';
type ViewMode = 'grid' | 'list';
type AvailabilityFilter = 'all' | 'watchable' | 'other' | 'unavailable';

function LibraryMiniProviderLogo({
  provider,
  isActiveMatch = false,
}: {
  provider: WatchProvider;
  isActiveMatch?: boolean;
}) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !provider.logo_path) {
    return (
      <div
        title={provider.provider_name}
        className={`w-5 h-5 rounded-md bg-[#1E2531] text-[#ECE9E3] font-black text-[9px] flex items-center justify-center flex-shrink-0 shadow-md border ${
          isActiveMatch ? 'border-[#6FA98A] ring-1 ring-[#6FA98A]/50' : 'border-[#2B3443]'
        }`}
      >
        {provider.provider_name.slice(0, 1)}
      </div>
    );
  }

  return (
    <div
      title={provider.provider_name}
      className={`w-5 h-5 rounded-md overflow-hidden bg-[#0F1218] flex-shrink-0 shadow-lg border ${
        isActiveMatch ? 'border-[#6FA98A] ring-1 ring-[#6FA98A]/60' : 'border-[#0F1218]'
      }`}
    >
      <img
        src={getImageUrl(provider.logo_path, 'w300')}
        alt={provider.provider_name}
        className="w-full h-full object-cover"
        onError={() => setHasError(true)}
      />
    </div>
  );
}

function LibraryInlineLogo({ provider }: { provider: WatchProvider }) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !provider.logo_path) {
    return (
      <span className="w-3.5 h-3.5 rounded bg-[#1E2531] border border-[#2B3443] text-[#ECE9E3] text-[8px] font-bold flex items-center justify-center flex-shrink-0">
        {provider.provider_name.slice(0, 1)}
      </span>
    );
  }

  return (
    <img
      src={getImageUrl(provider.logo_path, 'w300')}
      alt={provider.provider_name}
      className="w-3.5 h-3.5 rounded object-cover flex-shrink-0"
      onError={() => setHasError(true)}
    />
  );
}

function getTvShowStatusInfo(
  item: UserMediaRecord,
  meta?: SeriesMetaInfo,
  progress?: { latestSeason: number; latestEpisode: number; watchedCount: number } | null
) {
  const isTv = item.media_type === 'tv';
  if (!isTv) {
    return {
      badgeText: item.status === 'completed' ? 'Sedd' : item.status === 'watchlist' ? 'Vill se' : null,
      badgeColor: (item.status === 'completed' ? 'completed' : 'neutral') as 'completed' | 'neutral' | 'watching' | 'newSeason' | 'partial',
      listDescription: item.status === 'completed' ? 'Sedd' : '—',
      hasNewerSeason: false,
    };
  }

  const nowMs = Date.now();
  const curSeason = progress && progress.latestEpisode > 0 ? progress.latestSeason : (item.current_season || 1);
  const curEp = progress && progress.latestEpisode > 0 ? progress.latestEpisode : (item.current_episode || 0);
  const seasonObj = meta?.seasons?.find((s) => s.season_number === curSeason);
  const totalInSeason = seasonObj?.episode_count || meta?.episode_count || item.total_episodes_in_season || 10;
  
  const regularSeasons = meta?.seasons?.filter((s) => s.season_number > 0) || [];
  const airedRegularSeasons = regularSeasons.filter((s) => {
    if (meta?.last_episode && meta.last_episode.season_number >= s.season_number) return true;
    if (s.air_date) return new Date(s.air_date).getTime() <= nowMs;
    return s.season_number === 1;
  });
  const totalAiredSeasons = airedRegularSeasons.length > 0 ? airedRegularSeasons.length : (regularSeasons.length || 1);
  const upcomingSeason = regularSeasons.find((s) => {
    if (s.season_number <= 0) return false;
    if (meta?.last_episode && meta.last_episode.season_number >= s.season_number) return false;
    if (s.air_date) return new Date(s.air_date).getTime() > nowMs;
    return s.season_number > 1;
  });

  const isSeasonComplete = totalInSeason > 0 && curEp >= totalInSeason;
  const hasNewerSeasonAired = totalAiredSeasons > 0 && totalAiredSeasons > curSeason;

  if (item.status === 'watching') {
    const badgeText = curEp >= totalInSeason ? `Klar med S${curSeason}` : `Nästa: S${curSeason} A${curEp + 1}`;
    const epsLeft = Math.max(0, totalInSeason - curEp);
    const listDescription =
      curEp > 0
        ? curEp >= totalInSeason
          ? `Klar med S${curSeason}`
          : `Nästa: S${curSeason} A${curEp + 1} · ${epsLeft} kvar`
        : 'Ej påbörjad';
    return {
      badgeText,
      badgeColor: 'watching' as const,
      listDescription,
      hasNewerSeason: false,
    };
  }

  if (item.status === 'completed') {
    if (hasNewerSeasonAired) {
      return {
        badgeText: `Ny säsong (S${curSeason + 1})`,
        badgeColor: 'newSeason' as const,
        listDescription: `Ny säsong finns (S${curSeason + 1})`,
        hasNewerSeason: true,
      };
    }

    const upcomingNote = upcomingSeason
      ? upcomingSeason.air_date
        ? ` · S${upcomingSeason.season_number} (${new Date(upcomingSeason.air_date).toLocaleDateString('sv-SE', { year: 'numeric' })})`
        : ` · S${upcomingSeason.season_number} bekräftad`
      : '';

    return {
      badgeText: totalAiredSeasons > 1
        ? 'Alla säsonger sedda'
        : (upcomingSeason ? `Sedd · S${upcomingSeason.season_number} kommer` : 'Sedd'),
      badgeColor: 'completed' as const,
      listDescription: totalAiredSeasons > 1 ? `Alla ${totalAiredSeasons} säsonger sedda${upcomingNote}` : `Helt sedd${upcomingNote}`,
      hasNewerSeason: false,
    };
  }

  if (item.status === 'dropped') {
    // "Sett delvis"
    let text = 'Sett delvis';
    if (curEp > 0) {
      if (isSeasonComplete) {
        if (curSeason === 1) {
          text = totalAiredSeasons > 1 ? 'S1 sedd · fler säsonger finns' : 'S1 sedd';
        } else {
          text = totalAiredSeasons > curSeason ? `S1–S${curSeason} sedda · fler finns` : `S1–S${curSeason} sedda`;
        }
      } else {
        text = totalAiredSeasons > curSeason ? `S${curSeason} A${curEp} · fler säsonger finns` : `S${curSeason} A${curEp} sedd`;
      }
    } else if (curSeason > 1) {
      text = totalAiredSeasons > curSeason - 1 ? `S${curSeason - 1} sedd · fler finns` : `S${curSeason - 1} sedd`;
    } else if (totalAiredSeasons > 1) {
      text = 'Sett delvis · fler säsonger finns';
    }

    return {
      badgeText: text,
      badgeColor: 'partial' as const,
      listDescription: text,
      hasNewerSeason: false,
    };
  }

  return {
    badgeText: null,
    badgeColor: 'neutral' as const,
    listDescription: item.status === 'watchlist' ? 'I vill se-listan' : '—',
    hasNewerSeason: false,
  };
}

function LibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const {
    activeProviderIds,
    isLoaded: providersLoaded,
    openProvidersModal,
  } = useUserProviders();
  const { lists: customLists } = useCustomLists();
  const [, startTransition] = useTransition();

  // Read state from URL search params
  const tabParam = searchParams.get('tab');
  const isListsTab = tabParam === 'lists';
  const statusParam = (searchParams.get('status') as FilterStatus) || 'all';
  const typeParam = (searchParams.get('type') as FilterType) || 'all';
  const sortParam = (searchParams.get('sort') as SortOption) || 'updated';
  const viewParam = (searchParams.get('view') as ViewMode) || 'grid';
  const queryParam = searchParams.get('q') || '';
  const rawAvail = searchParams.get('avail');
  const availParam: AvailabilityFilter =
    rawAvail === 'watchable' || rawAvail === 'other' || rawAvail === 'unavailable'
      ? rawAvail
      : 'all';
  const providerParamStr = searchParams.get('provider') || '';
  const parsedProviderId = providerParamStr ? parseInt(providerParamStr, 10) : NaN;
  const selectedProviderId =
    !isNaN(parsedProviderId) && parsedProviderId > 0
      ? normalizeSwedishProviderId(parsedProviderId)
      : null;

  const [items, setItems] = useState<UserMediaRecord[]>([]);
  const [totalEpisodesCount, setTotalEpisodesCount] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState(queryParam);
  const [isSearchOpen, setIsSearchOpen] = useState(Boolean(queryParam));
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [seriesMeta, setSeriesMeta] = useState<Record<number, SeriesMetaInfo>>({});
  const [providersMap, setProvidersMap] = useState<Record<string, LibraryProviderInfo>>(() =>
    getCachedLibraryProviders()
  );
  const [providersLoading, setProvidersLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Custom list modal states
  const [listFormOpen, setListFormOpen] = useState(false);
  const [listFormMode, setListFormMode] = useState<'create' | 'edit'>('create');
  const [editingList, setEditingList] = useState<CustomList | null>(null);
  const [listPreset, setListPreset] = useState<CustomListPreset | null>(null);
  const [addToListMedia, setAddToListMedia] = useState<CustomListMediaInput | null>(null);

  const openCreateListModal = (preset?: CustomListPreset) => {
    setListFormMode('create');
    setEditingList(null);
    setListPreset(preset || null);
    setListFormOpen(true);
  };

  const openEditListModal = (list: CustomList) => {
    setListFormMode('edit');
    setEditingList(list);
    setListPreset(null);
    setListFormOpen(true);
  };

  const openListsTab = () => {
    updateUrl({
      tab: 'lists',
      status: null,
      type: null,
      avail: null,
      provider: null,
      q: null,
    });
  };

  // Undo Toast state
  const [undoToast, setUndoToast] = useState<{
    showId: number;
    showTitle: string;
    season: number;
    episode: number;
    prevSeason: number;
    prevEpisode: number;
    prevStatus: WatchStatus;
  } | null>(null);
  const undoTimerRef = useRef<NodeJS.Timeout | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Helper to update URL query params
  const updateUrl = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === 'all' || (key === 'sort' && val === 'updated') || (key === 'view' && val === 'grid')) {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });
    startTransition(() => {
      const qs = params.toString();
      router.replace(`/library${qs ? `?${qs}` : ''}`, { scroll: false });
    });
  };

  // Load user collection and total watched episodes
  const loadData = async () => {
    try {
      const [mediaList, epCount] = await Promise.all([
        getUserMediaList(),
        getAllWatchedEpisodesCount(),
        syncAllWatchedEpisodes(),
      ]);
      setItems(mediaList);
      setTotalEpisodesCount(epCount);

      // Fetch batch metadata for TV shows
      const tvIds = mediaList
        .filter((m) => m.media_type === 'tv')
        .map((m) => m.tmdb_id);

      if (tvIds.length > 0) {
        fetchSeriesMeta(tvIds);
      }

      if (mediaList.length > 0) {
        fetchLibraryProviders(mediaList);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fetchLibraryProviders = async (mediaList: UserMediaRecord[]) => {
    const cached = getCachedLibraryProviders();
    const missing = mediaList.filter(
      (m) => !cached[`${m.media_type}-${m.tmdb_id}`]
    );
    if (missing.length === 0) return;

    setProvidersLoading(true);
    try {
      for (let i = 0; i < missing.length; i += 100) {
        const chunk = missing.slice(i, i + 100).map((m) => ({
          tmdb_id: m.tmdb_id,
          media_type: m.media_type,
        }));
        const res = await fetch('/api/library/providers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: chunk }),
        });
        if (res.ok) {
          const json = await res.json();
          const results: Record<string, LibraryProviderInfo> = json.results || {};
          mergeCachedLibraryProviders(results);
          setProvidersMap((prev) => ({ ...prev, ...results }));
        }
      }
    } catch (e) {
      console.warn('Could not fetch library watch providers:', e);
    } finally {
      setProvidersLoading(false);
    }
  };

  const fetchSeriesMeta = async (tvIds: number[]) => {
    try {
      const metaMap: Record<number, SeriesMetaInfo> = {};
      interface SeriesCacheResponseEntry {
        runtime?: number;
        status?: string;
        next_episode_to_air?: SeriesMetaInfo['next_episode'];
        last_episode_to_air?: SeriesMetaInfo['last_episode'];
        seasons?: SeriesMetaInfo['seasons'];
        networks?: SeriesMetaInfo['networks'];
      }
      for (let i = 0; i < tvIds.length; i += 50) {
        const chunk = tvIds.slice(i, i + 50);
        const res = await fetch(`/api/library/series-cache?ids=${chunk.join(',')}`);
        if (res.ok) {
          const json = (await res.json()) as {
            results?: Record<string, SeriesCacheResponseEntry>;
          };
          const results = json.results || {};

          Object.entries(results).forEach(([idStr, data]) => {
            const id = parseInt(idStr, 10);
            const s1 =
              data.seasons?.find((s) => s.season_number === 1) || data.seasons?.[0];
            metaMap[id] = {
              episode_count: s1?.episode_count || 10,
              runtime: data.runtime || 45,
              status: data.status,
              next_air_date: data.next_episode_to_air?.air_date || null,
              next_episode: data.next_episode_to_air || null,
              last_episode: data.last_episode_to_air || null,
              seasons: data.seasons || [],
              networks: data.networks || undefined,
            };
          });
        }
      }

      if (Object.keys(metaMap).length > 0) {
        setSeriesMeta((prev) => ({ ...prev, ...metaMap }));
      }
    } catch (e) {
      console.warn('Could not fetch series cache:', e);
    }
  };

  useEffect(() => {
    loadData();
    const handleStorageChange = () => loadData();
    window.addEventListener('bingelog_storage_changed', handleStorageChange);
    return () => window.removeEventListener('bingelog_storage_changed', handleStorageChange);
  }, [user]);

  useEffect(() => {
    setSearchQuery(queryParam);
  }, [queryParam]);

  const handleMarkNextWatched = async (
    show: UserMediaRecord,
    nextSeason: number,
    nextEpisode: number
  ) => {
    // Optimistic UI update
    setItems((prev) =>
      prev.map((item) => {
        if (item.tmdb_id === show.tmdb_id && item.media_type === 'tv') {
          return {
            ...item,
            current_season: nextSeason,
            current_episode: nextEpisode,
            status: 'watching',
            updated_at: new Date().toISOString(),
          };
        }
        return item;
      })
    );
    setTotalEpisodesCount((prev) => prev + 1);

    const meta = seriesMeta[show.tmdb_id];
    const isEnded = meta?.status === 'Ended';
    try {
      await markNextEpisodeWatched(show.tmdb_id, nextSeason, nextEpisode, isEnded);
    } catch (err) {
      console.error('Error marking episode watched:', err);
      loadData();
    }
  };

  const handleQuickMarkNext = async (
    show: UserMediaRecord,
    nextSeason: number,
    nextEpisode: number
  ) => {
    const prevSeason = show.current_season || 1;
    const prevEpisode = show.current_episode || 0;
    const prevStatus = show.status;

    await handleMarkNextWatched(show, nextSeason, nextEpisode);

    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoToast({
      showId: show.tmdb_id,
      showTitle: show.title,
      season: nextSeason,
      episode: nextEpisode,
      prevSeason,
      prevEpisode,
      prevStatus,
    });

    undoTimerRef.current = setTimeout(() => {
      setUndoToast(null);
    }, 5000);
  };

  const handleUndo = async () => {
    if (!undoToast) return;
    const { showId, season, episode, prevSeason, prevEpisode, prevStatus } = undoToast;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoToast(null);

    setItems((prev) =>
      prev.map((item) => {
        if (item.tmdb_id === showId && item.media_type === 'tv') {
          return {
            ...item,
            current_season: prevSeason,
            current_episode: prevEpisode,
            status: prevStatus,
            updated_at: new Date().toISOString(),
          };
        }
        return item;
      })
    );
    setTotalEpisodesCount((prev) => Math.max(0, prev - 1));

    try {
      await unmarkEpisodeWatched(showId, season, episode, prevSeason, prevEpisode, prevStatus);
    } catch (err) {
      console.error('Error undoing episode watched:', err);
      loadData();
    }
  };

  let totalRuntimeMinutes = 0;
  items.forEach((m) => {
    if (m.media_type === 'movie' && (m.status === 'completed' || m.status === 'watching')) {
      totalRuntimeMinutes += m.runtime || 110;
    }
  });
  totalRuntimeMinutes += totalEpisodesCount * 45;

  // Availability map per item
  const availabilityByKey = React.useMemo(() => {
    const map = new Map<string, ItemAvailabilityResult>();
    for (const item of items) {
      const key = `${item.media_type}-${item.tmdb_id}`;
      const meta = item.media_type === 'tv' ? seriesMeta[item.tmdb_id] : undefined;
      map.set(key, getItemAvailability(providersMap[key], activeProviderIds, meta?.networks));
    }
    return map;
  }, [items, providersMap, activeProviderIds, seriesMeta]);

  // Precompute custom list membership count per media item
  const listCountByKey = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const list of customLists) {
      for (const entry of list.items) {
        const key = `${entry.media_type}-${entry.tmdb_id}`;
        map.set(key, (map.get(key) || 0) + 1);
      }
    }
    return map;
  }, [customLists]);

  // Base filtering (status, type, text search) before streaming availability/provider filter
  const baseFiltered = items.filter((item) => {
    if (statusParam !== 'all' && item.status !== statusParam) return false;
    if (typeParam !== 'all' && item.media_type !== typeParam) return false;
    if (searchQuery.trim() && !item.title.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    return true;
  });

  // Counts for availability filter pills based on baseFiltered
  let watchableCount = 0;
  let otherServiceCount = 0;
  let restAvailabilityCount = 0;
  if (providersLoaded && activeProviderIds.length > 0) {
    for (const item of baseFiltered) {
      const avail = availabilityByKey.get(`${item.media_type}-${item.tmdb_id}`);
      if (avail?.category === 'watchable') watchableCount += 1;
      else if (avail?.category === 'other_service') otherServiceCount += 1;
      else restAvailabilityCount += 1;
    }
  }

  // Final filtering including availability and selected provider
  const filtered = baseFiltered.filter((item) => {
    const avail = availabilityByKey.get(`${item.media_type}-${item.tmdb_id}`);
    if (providersLoaded && activeProviderIds.length > 0 && availParam !== 'all') {
      if (availParam === 'watchable' && avail?.category !== 'watchable') return false;
      if (availParam === 'other' && avail?.category !== 'other_service') return false;
      if (
        availParam === 'unavailable' &&
        avail?.category !== 'rent_buy_only' &&
        avail?.category !== 'unavailable'
      ) {
        return false;
      }
    }
    if (selectedProviderId !== null) {
      const matchesProvider = avail?.allStreamProviders.some(
        (p) => p.provider_id === selectedProviderId
      );
      if (!matchesProvider) return false;
    }
    return true;
  });

  // Resolve active provider chip details if providerParam is set
  const selectedProviderInfo: WatchProvider | null = React.useMemo(() => {
    if (selectedProviderId === null) return null;
    const canonical = getCanonicalProvider(selectedProviderId);
    if (canonical) {
      return {
        provider_id: canonical.provider_id,
        provider_name: canonical.provider_name,
        logo_path: canonical.logo_path,
      };
    }
    for (const avail of availabilityByKey.values()) {
      const found = avail.allStreamProviders.find((p) => p.provider_id === selectedProviderId);
      if (found) return found;
    }
    return {
      provider_id: selectedProviderId,
      provider_name: `Tjänst ${selectedProviderId}`,
      logo_path: '',
    };
  }, [selectedProviderId, availabilityByKey]);

  // Sorting
  const sorted = [...filtered].sort((a, b) => {
    if (sortParam === 'rating') {
      return (b.user_rating || 0) - (a.user_rating || 0);
    }
    if (sortParam === 'title') {
      return a.title.localeCompare(b.title);
    }
    if (sortParam === 'year') {
      return b.tmdb_id - a.tmdb_id;
    }
    return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
  });

  // Counts for tabs
  const counts = {
    all: items.length,
    watching: items.filter((i) => i.status === 'watching').length,
    watchlist: items.filter((i) => i.status === 'watchlist').length,
    completed: items.filter((i) => i.status === 'completed').length,
    dropped: items.filter((i) => i.status === 'dropped').length,
  };

  // Breakdown & rating stats for bottom statistics section
  const moviesCount = items.filter((i) => i.media_type === 'movie').length;
  const showsCount = items.filter((i) => i.media_type === 'tv').length;
  let ratingSum = 0;
  let ratedCount = 0;
  for (const item of items) {
    if (typeof item.user_rating === 'number' && item.user_rating > 0) {
      ratingSum += item.user_rating;
      ratedCount += 1;
    }
  }
  const averageRating = ratedCount > 0 ? ratingSum / ratedCount : null;

  const activeSecondaryFilterCount =
    (typeParam !== 'all' ? 1 : 0) +
    (providersLoaded && activeProviderIds.length > 0 && availParam !== 'all' ? 1 : 0) +
    (selectedProviderId !== null ? 1 : 0);

  const showTypeChip = !isFilterPanelOpen && typeParam !== 'all';
  const showAvailChip =
    !isFilterPanelOpen &&
    providersLoaded &&
    activeProviderIds.length > 0 &&
    availParam !== 'all';
  const showProviderChip = Boolean(selectedProviderInfo);
  const collapsedChipCount =
    (showTypeChip ? 1 : 0) + (showAvailChip ? 1 : 0) + (showProviderChip ? 1 : 0);

  if (authLoading || isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-[#8D97A8]">
        <div className="w-8 h-8 border-2 border-[#E9A23B] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium">Laddar bibliotek...</p>
      </div>
    );
  }

  if (!user && items.length === 0 && customLists.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-8 sm:py-16 px-4 text-center">
        {/* Brand & Badge */}
        <div className="flex flex-col items-center mb-8">
          <BrandLogo size="lg" className="mb-4 shadow-xl shadow-[#E9A23B]/10" />
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#1E2531] border border-[#2B3443] text-xs font-semibold text-[#E9A23B] mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Konto krävs för biblioteket</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#ECE9E3] tracking-tight">
            Ditt personliga film- och seriebibliotek
          </h1>
          <p className="text-sm sm:text-base text-[#8D97A8] max-w-xl mt-3 leading-relaxed">
            Skapa ett gratis konto för att hålla koll på sedda avsnitt, spara dina filmer & serier och se direkt vilka streamingtjänster dina titlar finns på.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12">
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] shadow-lg shadow-[#E9A23B]/20 transition-all transform active:scale-95 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Skapa gratis konto</span>
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-semibold text-[#ECE9E3] hover:bg-[#1E2531] border border-[#2B3443] transition-colors cursor-pointer"
          >
            Redan medlem? Logga in
          </button>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left mb-10">
          <div className="p-5 rounded-2xl bg-[#171C25] border border-[#2B3443] flex flex-col">
            <div className="w-10 h-10 rounded-xl bg-[#1E2531] text-[#E9A23B] flex items-center justify-center mb-3.5">
              <Eye className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#ECE9E3] mb-1">Avsnittsspårare</h3>
            <p className="text-xs text-[#8D97A8] leading-relaxed">
              Markera sedda avsnitt med ett klick. Bingelog vet alltid vilket avsnitt du ska se härnäst.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#171C25] border border-[#2B3443] flex flex-col">
            <div className="w-10 h-10 rounded-xl bg-[#1E2531] text-[#6FA98A] flex items-center justify-center mb-3.5">
              <Tv className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#ECE9E3] mb-1">Streamingkoll</h3>
            <p className="text-xs text-[#8D97A8] leading-relaxed">
              Se direkt vilka svenska tjänster som Netflix, Viaplay, Max och SVT som visar just dina sparade titlar.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#171C25] border border-[#2B3443] flex flex-col">
            <div className="w-10 h-10 rounded-xl bg-[#1E2531] text-[#ECE9E3] flex items-center justify-center mb-3.5">
              <Bookmark className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#ECE9E3] mb-1">Molnsynkat & säkert</h3>
            <p className="text-xs text-[#8D97A8] leading-relaxed">
              Dina listor sparas tryggt i molnet och finns till hands oavsett om du använder mobil, surfplatta eller dator.
            </p>
          </div>
        </div>

        {/* Free explore link */}
        <p className="text-xs text-[#8D97A8]">
          Vill du bara kika runt först?{' '}
          <Link href="/" className="text-[#E9A23B] hover:underline font-medium">
            Utforska filmer & serier fritt utan konto →
          </Link>
        </p>
      </div>
    );
  }

  const displayName = user?.user_metadata?.username || user?.email?.split('@')[0];

  return (
    <div className="space-y-8 pb-16">
      {/* Guest Banner if items exist but user not logged in */}
      {!user && (
        <div className="p-4 rounded-2xl bg-[#171C25] border border-[#2B3443] flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#E9A23B]/15 text-[#E9A23B] flex-shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="text-left">
              <h4 className="text-xs sm:text-sm font-bold text-[#ECE9E3]">Gästläge (sparas lokalt i webbläsaren)</h4>
              <p className="text-xs text-[#8D97A8] mt-0.5">
                Skapa ett gratis konto för att säkerhetskopiera ditt bibliotek till molnet och synka mellan enheter.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold whitespace-nowrap shadow-md shadow-[#E9A23B]/20 transition-all cursor-pointer flex-shrink-0"
          >
            Skapa gratis konto
          </button>
        </div>
      )}

      {/* 1. Header with Primary & Secondary Actions */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-black text-[#ECE9E3] tracking-tight flex items-center gap-2.5">
            <Bookmark className="w-6 h-6 sm:w-7 sm:h-7 text-[#E9A23B]" />
            <span>{user ? `${displayName}s bibliotek` : 'Ditt bibliotek'}</span>
          </h1>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => openCreateListModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold shadow-md shadow-[#E9A23B]/20 transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Ny lista</span>
            </button>

            {providersLoaded && (
              <button
                type="button"
                onClick={openProvidersModal}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#1E2531] hover:bg-[#273040] border border-[#364154] hover:border-[#E9A23B]/50 text-xs font-semibold text-[#ECE9E3] transition-all active:scale-95 cursor-pointer shadow-sm"
              >
                <Tv className="w-3.5 h-3.5 text-[#E9A23B]" />
                <span>{activeProviderIds.length > 0 ? 'Mina tjänster' : 'Välj tjänster'}</span>
                {activeProviderIds.length > 0 && (
                  <span className="flex items-center -space-x-1.5 pl-0.5">
                    {activeProviderIds.slice(0, 4).map((pid) => {
                      const p = getCanonicalProvider(pid);
                      if (!p) return null;
                      return <LibraryMiniProviderLogo key={pid} provider={p} isActiveMatch />;
                    })}
                    {activeProviderIds.length > 4 && (
                      <span className="w-5 h-5 rounded-md bg-[#171C25] border border-[#2B3443] text-[9px] font-bold text-[#ECE9E3] flex items-center justify-center">
                        +{activeProviderIds.length - 4}
                      </span>
                    )}
                  </span>
                )}
                <ChevronRight className="w-3.5 h-3.5 text-[#8D97A8]" />
              </button>
            )}
          </div>
        </div>

        {/* Top-Level Section Switcher: Titlar vs Egna listor */}
        <div
          role="tablist"
          aria-label="Bibliotekssektioner"
          className="mt-4 bg-[#171C25] p-1 rounded-2xl border border-[#2B3443] grid grid-cols-2 sm:inline-grid sm:w-auto gap-1"
        >
          <button
            type="button"
            role="tab"
            id="section-tab-titles"
            aria-selected={!isListsTab}
            aria-controls="panel-titles"
            onClick={() => updateUrl({ tab: null })}
            className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm whitespace-nowrap transition-all focus-visible:ring-2 focus-visible:ring-[#E9A23B] focus-visible:outline-none cursor-pointer ${
              !isListsTab
                ? 'bg-[#1E2531] text-[#ECE9E3] border border-[#E9A23B]/45 shadow-sm font-bold'
                : 'border border-transparent text-[#8D97A8] hover:text-[#ECE9E3] hover:bg-[#1E2531]/50 font-semibold'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${!isListsTab ? 'text-[#E9A23B]' : 'text-[#8D97A8]'}`} />
            <span>Titlar</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                !isListsTab
                  ? 'bg-[#E9A23B]/15 text-[#E9A23B]'
                  : 'bg-[#0F1218]/60 text-[#8D97A8]'
              }`}
            >
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="section-tab-lists"
            aria-selected={isListsTab}
            aria-controls="panel-lists"
            onClick={openListsTab}
            className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm whitespace-nowrap transition-all focus-visible:ring-2 focus-visible:ring-[#E9A23B] focus-visible:outline-none cursor-pointer ${
              isListsTab
                ? 'bg-[#1E2531] text-[#ECE9E3] border border-[#E9A23B]/45 shadow-sm font-bold'
                : 'border border-transparent text-[#8D97A8] hover:text-[#ECE9E3] hover:bg-[#1E2531]/50 font-semibold'
            }`}
          >
            <Layers className={`w-4 h-4 ${isListsTab ? 'text-[#E9A23B]' : 'text-[#8D97A8]'}`} />
            <span>Egna listor</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                isListsTab
                  ? 'bg-[#E9A23B]/15 text-[#E9A23B]'
                  : 'bg-[#0F1218]/60 text-[#8D97A8]'
              }`}
            >
              {customLists.length}
            </span>
          </button>
        </div>
      </div>

      {isListsTab ? (
        <section id="panel-lists" role="tabpanel" aria-label="Egna listor">
          <CustomListsGallery
            lists={customLists}
            libraryItems={items}
            onCreateList={openCreateListModal}
            onEditList={openEditListModal}
          />
        </section>
      ) : (
        <div id="panel-titles" role="tabpanel" className="space-y-8">
          {/* Streaming Overview & Subscription Helper */}
          <StreamingOverviewSection
            items={items}
            providersMap={providersMap}
            providersLoading={providersLoading}
            seriesMeta={seriesMeta}
            selectedProviderFilter={selectedProviderId}
            selectedAvailabilityFilter={availParam}
            onSelectProviderFilter={(providerId, availability) => {
              const shouldResetStatus =
                providerId !== null && (statusParam === 'completed' || statusParam === 'dropped');
              updateUrl({
                provider: providerId ? String(providerId) : null,
                avail: availability ?? (providerId ? availParam : 'all'),
                ...(shouldResetStatus ? { status: null } : {}),
              });
            }}
            onSelectAvailabilityFilter={(avail) => {
              const shouldResetStatus =
                avail !== 'all' && (statusParam === 'completed' || statusParam === 'dropped');
              updateUrl({
                avail: avail === 'all' ? null : avail,
                provider: null,
                ...(shouldResetStatus ? { status: null } : {}),
              });
            }}
          />

          {/* 2. "Fortsätt titta" & "Väntar på ny säsong" */}
          <ContinueWatchingRow
            items={items}
            seriesMeta={seriesMeta}
            onMarkNextWatched={handleMarkNextWatched}
            providersMap={providersMap}
            activeProviderIds={activeProviderIds}
          />

          {/* 3. The Collection — Filterable List & Grid */}
          <section aria-label="Samlingen">
            {/* Sticky Status Tabs with Right Fade on mobile */}
            <div className="sticky top-16 z-30 bg-[#0F1218]/95 backdrop-blur-md pt-2 pb-1 border-b border-[#2B3443]">
              <div className="relative">
                <div
                  role="tablist"
                  aria-label="Statusfilter"
                  className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none"
                >
                  {[
                    { id: 'all', label: 'Alla', count: counts.all, icon: Sparkles },
                    { id: 'watching', label: 'Tittar på', count: counts.watching, icon: Eye },
                    { id: 'watchlist', label: 'Vill se', count: counts.watchlist, icon: Bookmark },
                    { id: 'completed', label: 'Har sett', count: counts.completed, icon: CheckCircle2 },
                    { id: 'dropped', label: 'Sett delvis', count: counts.dropped, icon: BookmarkCheck },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isSelected = statusParam === tab.id;

                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        id={`tab-${tab.id}`}
                        aria-selected={isSelected}
                        aria-controls={`panel-${tab.id}`}
                        onClick={() => updateUrl({ status: tab.id })}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all focus-visible:ring-2 focus-visible:ring-[#E9A23B] focus-visible:outline-none cursor-pointer flex-shrink-0 ${
                          isSelected
                            ? 'bg-[#E9A23B] text-[#0F1218] shadow-md shadow-[#E9A23B]/20 font-bold'
                            : 'text-[#9EA8B6] hover:text-[#ECE9E3] hover:bg-[#171C25]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                            isSelected ? 'bg-[#0F1218]/20 text-[#0F1218] font-black' : 'bg-[#1E2531] text-[#9EA8B6]'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {/* Visual gradient fade indicating scrollable tabs on small screens */}
                <div className="pointer-events-none absolute right-0 top-0 bottom-1.5 w-8 bg-gradient-to-l from-[#0F1218] to-transparent sm:hidden" />
              </div>
            </div>

            {/* Compact Single-Row Toolbar */}
            <div className="mt-4 flex items-center justify-between gap-2 text-xs">
              {/* Left: Filter Panel Toggle & Search Toggle */}
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  aria-expanded={isFilterPanelOpen}
                  aria-controls="library-filter-panel"
                  onClick={() => setIsFilterPanelOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isFilterPanelOpen || activeSecondaryFilterCount > 0
                      ? 'bg-[#1E2531] text-[#ECE9E3] border-[#E9A23B]/50'
                      : 'bg-[#171C25] text-[#9EA8B6] border-[#2B3443] hover:text-[#ECE9E3] hover:border-[#364154]'
                  }`}
                >
                  <SlidersHorizontal
                    className={`w-3.5 h-3.5 ${
                      isFilterPanelOpen || activeSecondaryFilterCount > 0
                        ? 'text-[#E9A23B]'
                        : 'text-[#8D97A8]'
                    }`}
                  />
                  <span>Filter</span>
                  {activeSecondaryFilterCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#E9A23B] text-[#0F1218] text-[10px] font-black inline-flex items-center justify-center leading-none">
                      {activeSecondaryFilterCount}
                    </span>
                  )}
                  {isFilterPanelOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-[#8D97A8]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#8D97A8]" />
                  )}
                </button>

                <button
                  type="button"
                  aria-label="Sök i biblioteket"
                  aria-expanded={isSearchOpen}
                  onClick={() => {
                    if (isSearchOpen) {
                      setIsSearchOpen(false);
                    } else {
                      setIsSearchOpen(true);
                      setTimeout(() => searchInputRef.current?.focus(), 50);
                    }
                  }}
                  title="Sök bland sparade"
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-xl border transition-colors cursor-pointer flex-shrink-0 ${
                    isSearchOpen || searchQuery
                      ? 'bg-[#E9A23B]/15 text-[#E9A23B] border-[#E9A23B]/50'
                      : 'bg-[#171C25] text-[#9EA8B6] border-[#2B3443] hover:text-[#ECE9E3] hover:border-[#364154]'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Right: Explicit Sort Control & View Toggle */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <div className="relative flex items-center bg-[#171C25] hover:bg-[#1E2531] border border-[#2B3443] hover:border-[#E9A23B]/40 rounded-xl transition-colors">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#E9A23B] absolute left-2.5 pointer-events-none" />
                  <select
                    aria-label="Sortera biblioteket"
                    value={sortParam}
                    onChange={(e) => updateUrl({ sort: e.target.value })}
                    className="appearance-none bg-transparent pl-8 pr-7 py-1.5 text-xs font-semibold text-[#ECE9E3] focus:outline-none cursor-pointer"
                  >
                    <option value="updated" className="bg-[#171C25] text-[#ECE9E3]">
                      Sortera: Senast
                    </option>
                    <option value="rating" className="bg-[#171C25] text-[#ECE9E3]">
                      Sortera: Betyg
                    </option>
                    <option value="title" className="bg-[#171C25] text-[#ECE9E3]">
                      Sortera: A–Ö
                    </option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#8D97A8] absolute right-2 pointer-events-none" />
                </div>

                {/* View Mode Toggle (Grid vs List) */}
                <div className="flex items-center gap-0.5 bg-[#171C25] p-0.5 rounded-xl border border-[#2B3443] flex-shrink-0">
                  <button
                    type="button"
                    aria-pressed={viewParam === 'grid'}
                    aria-label="Rutnätsvy"
                    onClick={() => updateUrl({ view: 'grid' })}
                    className={`p-1.5 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-[#E9A23B] cursor-pointer ${
                      viewParam === 'grid' ? 'bg-[#1E2531] text-[#E9A23B]' : 'text-[#9EA8B6] hover:text-[#ECE9E3]'
                    }`}
                    title="Rutnät"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewParam === 'list'}
                    aria-label="Listvy"
                    onClick={() => updateUrl({ view: 'list' })}
                    className={`p-1.5 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-[#E9A23B] cursor-pointer ${
                      viewParam === 'list' ? 'bg-[#1E2531] text-[#E9A23B]' : 'text-[#9EA8B6] hover:text-[#ECE9E3]'
                    }`}
                    title="Lista"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Expandable Full-Width Search Input */}
            {isSearchOpen && (
              <div className="mt-2.5 relative flex items-center animate-in fade-in slide-in-from-top-1 duration-150">
                <Search className="w-4 h-4 text-[#8D97A8] absolute left-3 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    updateUrl({ q: e.target.value || null });
                  }}
                  placeholder="Sök titel i biblioteket..."
                  style={{ fontSize: '16px' }}
                  className="w-full bg-[#171C25] border border-[#E9A23B]/60 rounded-xl pl-9 pr-9 py-2 text-xs text-[#ECE9E3] placeholder-[#8D97A8] focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => {
                    setIsSearchOpen(false);
                    setSearchQuery('');
                    updateUrl({ q: null });
                  }}
                  aria-label="Stäng sök"
                  className="absolute right-2.5 text-[#8D97A8] hover:text-[#ECE9E3] p-1 cursor-pointer"
                  title="Stäng sök"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Collapsible Structured Filter Panel */}
            {isFilterPanelOpen && (
              <div
                id="library-filter-panel"
                className="mt-2.5 p-3.5 sm:p-4 rounded-2xl bg-[#171C25] border border-[#2B3443] space-y-3.5 text-xs animate-in fade-in slide-in-from-top-1 duration-150"
              >
                {/* Format Group */}
                <div className="space-y-2">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#8D97A8]">
                    Format
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateUrl({ type: 'all' })}
                      className={`px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                        typeParam === 'all'
                          ? 'bg-[#1E2531] text-[#ECE9E3] border-[#364154]'
                          : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
                      }`}
                    >
                      Alla
                    </button>
                    <button
                      type="button"
                      onClick={() => updateUrl({ type: 'tv' })}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                        typeParam === 'tv'
                          ? 'bg-[#6FA98A]/15 text-[#6FA98A] border-[#6FA98A]/50'
                          : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
                      }`}
                    >
                      <Tv className={`w-3.5 h-3.5 ${typeParam === 'tv' ? 'text-[#6FA98A]' : 'text-[#8D97A8]'}`} />
                      <span>Serier</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateUrl({ type: 'movie' })}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                        typeParam === 'movie'
                          ? 'bg-[#E9A23B]/15 text-[#E9A23B] border-[#E9A23B]/50'
                          : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
                      }`}
                    >
                      <Film className={`w-3.5 h-3.5 ${typeParam === 'movie' ? 'text-[#E9A23B]' : 'text-[#8D97A8]'}`} />
                      <span>Filmer</span>
                    </button>
                  </div>
                </div>

                {/* Streaming Group */}
                {providersLoaded && activeProviderIds.length > 0 && (
                  <div className="pt-3 border-t border-[#2B3443]/60 space-y-2">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#8D97A8]">
                      Streaming
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateUrl({ avail: null, provider: null })}
                        className={`px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                          availParam === 'all' && selectedProviderId === null
                            ? 'bg-[#1E2531] text-[#ECE9E3] border-[#364154]'
                            : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
                        }`}
                      >
                        Alla ({baseFiltered.length})
                      </button>

                      <button
                        type="button"
                        onClick={() => updateUrl({ avail: 'watchable', provider: null })}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                          availParam === 'watchable' && selectedProviderId === null
                            ? 'bg-[#6FA98A]/15 text-[#6FA98A] border-[#6FA98A]/50'
                            : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#6FA98A]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Kan ses nu ({watchableCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => updateUrl({ avail: 'other', provider: null })}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                          availParam === 'other' && selectedProviderId === null
                            ? 'bg-[#E9A23B]/15 text-[#E9A23B] border-[#E9A23B]/50'
                            : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#E9A23B]'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>Annan tjänst ({otherServiceCount})</span>
                      </button>

                      {restAvailabilityCount > 0 && (
                        <button
                          type="button"
                          onClick={() => updateUrl({ avail: 'unavailable', provider: null })}
                          className={`px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                            availParam === 'unavailable' && selectedProviderId === null
                              ? 'bg-[#1E2531] text-[#ECE9E3] border-[#364154]'
                              : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
                          }`}
                        >
                          Ej på streaming ({restAvailabilityCount})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Panel Footer when secondary filters are active */}
                {activeSecondaryFilterCount > 0 && (
                  <div className="pt-3 border-t border-[#2B3443]/60 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#8D97A8]">
                      Visar <strong className="text-[#ECE9E3]">{sorted.length}</strong>{' '}
                      {sorted.length === 1 ? 'titel' : 'titlar'}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateUrl({ type: null, avail: null, provider: null })}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#E9A23B] hover:bg-[#E9A23B]/10 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Rensa filter</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Active Filter Summary Chips */}
            {collapsedChipCount > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                {showTypeChip && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-semibold ${
                      typeParam === 'tv'
                        ? 'bg-[#6FA98A]/12 text-[#6FA98A] border-[#6FA98A]/35'
                        : 'bg-[#E9A23B]/12 text-[#E9A23B] border-[#E9A23B]/35'
                    }`}
                  >
                    <span>{typeParam === 'tv' ? 'Serier' : 'Filmer'}</span>
                    <button
                      type="button"
                      onClick={() => updateUrl({ type: null })}
                      aria-label="Rensa formatfilter"
                      className="p-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {showAvailChip && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-semibold ${
                      availParam === 'watchable'
                        ? 'bg-[#6FA98A]/12 text-[#6FA98A] border-[#6FA98A]/35'
                        : availParam === 'other'
                        ? 'bg-[#E9A23B]/12 text-[#E9A23B] border-[#E9A23B]/35'
                        : 'bg-[#1E2531] text-[#ECE9E3] border-[#364154]'
                    }`}
                  >
                    <span>
                      {availParam === 'watchable'
                        ? 'Kan ses nu'
                        : availParam === 'other'
                        ? 'Annan tjänst'
                        : 'Ej på streaming'}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateUrl({ avail: null })}
                      aria-label="Rensa streamingfilter"
                      className="p-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedProviderInfo && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#1E2531] border border-[#E9A23B]/50 text-[#ECE9E3] shadow-sm">
                    <LibraryInlineLogo provider={selectedProviderInfo} />
                    <span className="font-bold">{selectedProviderInfo.provider_name}</span>
                    <button
                      type="button"
                      onClick={() => updateUrl({ provider: null, avail: null })}
                      aria-label="Rensa tjänstfilter"
                      className="p-0.5 rounded text-[#8D97A8] hover:text-[#ECE9E3] hover:bg-[#2B3443] transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {collapsedChipCount >= 2 && (
                  <button
                    type="button"
                    onClick={() => updateUrl({ type: null, avail: null, provider: null })}
                    className="px-2 py-1 text-[11px] font-semibold text-[#8D97A8] hover:text-[#E9A23B] transition-colors cursor-pointer"
                  >
                    Rensa
                  </button>
                )}
              </div>
            )}

        {/* Content Display: Grid or List */}
        <div className="mt-6" id={`panel-${statusParam}`} role="tabpanel">
          {sorted.length === 0 ? (
            /* Empty state */
            <div className="py-20 text-center border border-dashed border-[#2B3443] rounded-3xl bg-[#171C25]/40 px-4">
              <Bookmark className="w-10 h-10 text-[#8D97A8] mx-auto mb-2.5" />
              <h3 className="text-base font-bold text-[#ECE9E3]">
                {availParam !== 'all' || selectedProviderId !== null
                  ? 'Inga titlar matchade streamingfiltret'
                  : 'Inget här ännu'}
              </h3>
              <p className="text-xs text-[#8D97A8] max-w-sm mx-auto mt-1">
                {availParam !== 'all' || selectedProviderId !== null
                  ? 'Inga sparade titlar i den här fliken matchade ditt valda streaming- eller tjänstefilter.'
                  : searchQuery
                  ? 'Inga sparade titlar matchade din sökning.'
                  : 'Lägg till titlar från Utforska för att hålla koll på vad du vill se eller titta på.'}
              </p>
              {availParam !== 'all' || selectedProviderId !== null ? (
                <button
                  type="button"
                  onClick={() => updateUrl({ avail: null, provider: null })}
                  className="inline-flex items-center gap-1.5 mt-5 px-4 py-2 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>Visa alla titlar</span>
                </button>
              ) : (
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 mt-5 px-4 py-2 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-[#E9A23B]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Utforska titlar</span>
                </Link>
              )}
            </div>
          ) : viewParam === 'grid' ? (
            /* Grid View */
            <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4 md:gap-5">
              {sorted.map((item) => {
                const isTv = item.media_type === 'tv';
                const progress = isTv ? getShowProgress(item.tmdb_id) : null;
                const curSeason = progress && progress.latestEpisode > 0 ? progress.latestSeason : (item.current_season || 1);
                const curEp = progress && progress.latestEpisode > 0 ? progress.latestEpisode : (item.current_episode || 0);
                const meta = seriesMeta[item.tmdb_id];
                const seasonObj = meta?.seasons?.find((s) => s.season_number === curSeason);
                const totalInSeason = seasonObj?.episode_count || meta?.episode_count || item.total_episodes_in_season || 10;
                const progressPct = isTv && curEp > 0 ? Math.min(100, Math.round((curEp / totalInSeason) * 100)) : 0;
                const statusInfo = getTvShowStatusInfo(item, meta, progress);
                const itemKey = `${item.media_type}-${item.tmdb_id}`;
                const avail = availabilityByKey.get(itemKey);
                const hasProviderData = providersMap[itemKey] !== undefined || !providersLoading;
                const inListsCount = listCountByKey.get(itemKey) || 0;
                const orderedStreamProviders = avail
                  ? [...avail.matchingActiveProviders, ...avail.otherStreamProviders]
                  : [];
                const activeMatchSet = new Set(
                  (avail?.matchingActiveProviders || []).map((p) => p.provider_id)
                );

                return (
                  <div
                    key={itemKey}
                    className="group relative flex flex-col bg-[#171C25] rounded-2xl border border-[#2B3443] overflow-hidden hover:border-[#E9A23B]/60 transition-all shadow-sm"
                  >
                    {/* Poster */}
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#0F1218]">
                      <Link href={`/${item.media_type}/${item.tmdb_id}`} className="block w-full h-full">
                        <img
                          src={getImageUrl(item.poster_path, 'w500')}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </Link>

                      {/* Status indicator badge (top-right) */}
                      <div className="absolute top-2 right-2 pointer-events-none max-w-[85%]">
                        {statusInfo.badgeColor === 'watching' ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-[#E9A23B] text-[#0F1218] text-[10px] font-black tracking-tight shadow-md truncate block">
                            {statusInfo.badgeText}
                          </span>
                        ) : statusInfo.badgeColor === 'newSeason' ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-[#E9A23B] text-[#0F1218] text-[10px] font-black tracking-tight shadow-md flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5 flex-shrink-0" />
                            <span className="truncate">{statusInfo.badgeText}</span>
                          </span>
                        ) : statusInfo.badgeColor === 'completed' ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-[#6FA98A] text-[#0F1218] text-[10px] font-bold shadow-md truncate block">
                            {statusInfo.badgeText}
                          </span>
                        ) : statusInfo.badgeColor === 'partial' ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-[#1E2531]/95 text-[#ECE9E3] border border-[#3B485A] text-[10px] font-bold shadow-md flex items-center gap-1">
                            <BookmarkCheck className="w-2.5 h-2.5 text-[#6FA98A] flex-shrink-0" />
                            <span className="truncate">{statusInfo.badgeText}</span>
                          </span>
                        ) : null}
                      </div>

                      {/* Streaming provider mini-logos (bottom-left) */}
                      {orderedStreamProviders.length > 0 && (
                        <div
                          className={`absolute ${
                            isTv && progressPct > 0 ? 'bottom-2.5' : 'bottom-2'
                          } left-2 flex items-center -space-x-1.5 z-10 pointer-events-none`}
                        >
                          {orderedStreamProviders.slice(0, 3).map((provider) => (
                            <LibraryMiniProviderLogo
                              key={provider.provider_id}
                              provider={provider}
                              isActiveMatch={
                                activeProviderIds.length > 0 &&
                                activeMatchSet.has(provider.provider_id)
                              }
                            />
                          ))}
                          {orderedStreamProviders.length > 3 && (
                            <span className="w-5 h-5 rounded-md bg-[#0F1218]/90 text-[#ECE9E3] border border-[#2B3443] text-[9px] font-bold flex items-center justify-center">
                              +{orderedStreamProviders.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Progress bar at the bottom of the poster */}
                      {isTv && progressPct > 0 && (
                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#0F1218]/90 overflow-hidden">
                          <div
                            className="h-full bg-[#E9A23B] transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Meta info & Rating */}
                    <div className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-1.5">
                      <div>
                        <Link
                          href={`/${item.media_type}/${item.tmdb_id}`}
                          className="font-bold text-xs text-[#ECE9E3] line-clamp-2 hover:text-[#E9A23B] transition-colors leading-snug"
                        >
                          {item.title}
                        </Link>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-[#8D97A8]">
                          <span className="capitalize">{item.media_type === 'movie' ? 'Film' : 'Serie'}</span>
                          {item.user_rating && (
                            <span className="flex items-center gap-0.5 text-[#E9A23B] font-semibold">
                              <Star className="w-3 h-3 fill-[#E9A23B]" />
                              <span>{item.user_rating}/10</span>
                            </span>
                          )}
                        </div>

                        {/* Compact 1-line availability row */}
                        {providersLoaded && activeProviderIds.length > 0 && hasProviderData && avail && (
                          <div className="mt-1.5">
                            {avail.category === 'watchable' && avail.matchingActiveProviders.length > 0 ? (
                              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#6FA98A] truncate">
                                <Check className="w-3 h-3 flex-shrink-0 stroke-[2.5]" />
                                <span className="truncate">
                                  På {avail.matchingActiveProviders[0].provider_name}
                                  {avail.matchingActiveProviders.length > 1
                                    ? ` +${avail.matchingActiveProviders.length - 1}`
                                    : ''}
                                </span>
                              </div>
                            ) : avail.category === 'other_service' && avail.otherStreamProviders.length > 0 ? (
                              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#E9A23B] truncate">
                                <Lock className="w-3 h-3 flex-shrink-0" />
                                <span className="truncate">
                                  Kräver {avail.otherStreamProviders[0].provider_name}
                                </span>
                              </div>
                            ) : avail.category === 'rent_buy_only' ? (
                              <div className="text-[11px] text-[#8D97A8] truncate">
                                Endast hyr/köp
                              </div>
                            ) : avail.fallbackProviders.length > 0 ? (
                              <div className="text-[11px] text-[#8D97A8] truncate">
                                Kommer på {avail.fallbackProviders[0].provider_name}
                              </div>
                            ) : (
                              <div className="text-[11px] text-[#8D97A8] truncate">
                                Ej på streaming
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#2B3443]/50 flex items-center justify-between gap-1.5">
                        <StatusSelector
                          tmdbId={item.tmdb_id}
                          mediaType={item.media_type}
                          title={item.title}
                          posterPath={item.poster_path}
                          backdropPath={item.backdrop_path}
                          variant="compact"
                          className="flex-1 min-w-0"
                        />
                        {item.status === 'watching' && isTv && curEp < totalInSeason && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleQuickMarkNext(item, curSeason, curEp + 1);
                            }}
                            title={`Markera S${curSeason} A${curEp + 1} som sedd`}
                            className="flex-shrink-0 h-7 px-2 rounded-xl bg-[#E9A23B]/15 hover:bg-[#E9A23B] text-[#E9A23B] hover:text-[#0F1218] border border-[#E9A23B]/30 hover:border-[#E9A23B] text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>+1</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setAddToListMedia({
                              tmdb_id: item.tmdb_id,
                              media_type: item.media_type,
                              title: item.title,
                              poster_path: item.poster_path,
                              backdrop_path: item.backdrop_path,
                            });
                          }}
                          title={
                            inListsCount > 0
                              ? `I ${inListsCount} ${inListsCount === 1 ? 'lista' : 'listor'} – hantera`
                              : 'Lägg i egen lista'
                          }
                          aria-label={`Lägg ${item.title} i egen lista`}
                          className={`flex-shrink-0 h-7 w-7 rounded-xl border transition-all flex items-center justify-center cursor-pointer ${
                            inListsCount > 0
                              ? 'bg-[#E9A23B]/15 text-[#E9A23B] border-[#E9A23B]/45 hover:bg-[#E9A23B]/25'
                              : 'bg-[#0F1218]/60 hover:bg-[#E9A23B]/15 text-[#8D97A8] hover:text-[#E9A23B] border-[#2B3443] hover:border-[#E9A23B]/40'
                          }`}
                        >
                          {inListsCount > 0 ? (
                            <ListChecks className="w-3.5 h-3.5" />
                          ) : (
                            <ListPlus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <Link
                          href={`/${item.media_type}/${item.tmdb_id}#liknande`}
                          title={`Hitta titlar som liknar ${item.title}`}
                          aria-label={`Hitta titlar som liknar ${item.title}`}
                          className="flex-shrink-0 h-7 w-7 rounded-xl bg-[#0F1218]/60 hover:bg-[#E9A23B]/15 text-[#8D97A8] hover:text-[#E9A23B] border border-[#2B3443] hover:border-[#E9A23B]/40 transition-all flex items-center justify-center"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* List View */
            <div className="border border-[#2B3443] rounded-2xl overflow-hidden bg-[#171C25] divide-y divide-[#2B3443]/60">
              {sorted.map((item) => {
                const isTv = item.media_type === 'tv';
                const progress = isTv ? getShowProgress(item.tmdb_id) : null;
                const curSeason = progress && progress.latestEpisode > 0 ? progress.latestSeason : (item.current_season || 1);
                const curEp = progress && progress.latestEpisode > 0 ? progress.latestEpisode : (item.current_episode || 0);
                const meta = seriesMeta[item.tmdb_id];
                const seasonObj = meta?.seasons?.find((s) => s.season_number === curSeason);
                const totalInSeason = seasonObj?.episode_count || meta?.episode_count || item.total_episodes_in_season || 10;
                const statusInfo = getTvShowStatusInfo(item, meta, progress);
                const itemKey = `${item.media_type}-${item.tmdb_id}`;
                const avail = availabilityByKey.get(itemKey);
                const hasProviderData = providersMap[itemKey] !== undefined || !providersLoading;
                const inListsCount = listCountByKey.get(itemKey) || 0;

                const listAvailabilityPill =
                  hasProviderData && avail ? (
                    activeProviderIds.length > 0 ? (
                      avail.category === 'watchable' && avail.matchingActiveProviders.length > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#6FA98A]/12 border border-[#6FA98A]/30 text-[10px] font-semibold text-[#6FA98A] max-w-full">
                          <LibraryInlineLogo provider={avail.matchingActiveProviders[0]} />
                          <span className="truncate">På {avail.matchingActiveProviders[0].provider_name}</span>
                        </span>
                      ) : avail.category === 'other_service' && avail.otherStreamProviders.length > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E9A23B]/10 border border-[#E9A23B]/30 text-[10px] font-semibold text-[#E9A23B] max-w-full">
                          <LibraryInlineLogo provider={avail.otherStreamProviders[0]} />
                          <Lock className="w-2.5 h-2.5 flex-shrink-0" />
                          <span className="truncate">Kräver {avail.otherStreamProviders[0].provider_name}</span>
                        </span>
                      ) : avail.category === 'rent_buy_only' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#1E2531] border border-[#2B3443] text-[10px] font-medium text-[#8D97A8]">
                          Hyr/köp
                        </span>
                      ) : avail.fallbackProviders.length > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#1E2531] border border-[#2B3443] text-[10px] font-medium text-[#8D97A8]">
                          Kommer på {avail.fallbackProviders[0].provider_name}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#1E2531] border border-[#2B3443] text-[10px] font-medium text-[#8D97A8]">
                          Ej på streaming
                        </span>
                      )
                    ) : avail.allStreamProviders.length > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#1E2531] border border-[#2B3443] text-[10px] font-medium text-[#9EA8B6] max-w-full">
                        <LibraryInlineLogo provider={avail.allStreamProviders[0]} />
                        <span className="truncate">{avail.allStreamProviders[0].provider_name}</span>
                      </span>
                    ) : null
                  ) : null;

                return (
                  <div
                    key={`list-${itemKey}`}
                    className="p-3 sm:p-4 flex items-center justify-between gap-4 hover:bg-[#1E2531]/60 transition-colors"
                  >
                    {/* Left: Thumbnail & Title */}
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <Link
                        href={`/${item.media_type}/${item.tmdb_id}`}
                        className="w-10 sm:w-12 aspect-[2/3] rounded-lg overflow-hidden bg-[#0F1218] flex-shrink-0 border border-[#2B3443]"
                      >
                        <img
                          src={getImageUrl(item.poster_path, 'w300')}
                          alt={item.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </Link>

                      <div className="min-w-0">
                        <Link
                          href={`/${item.media_type}/${item.tmdb_id}`}
                          className="font-bold text-xs sm:text-sm text-[#ECE9E3] hover:text-[#E9A23B] transition-colors truncate block"
                        >
                          {item.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[#8D97A8]">
                          <span className="capitalize">{item.media_type === 'movie' ? 'Film' : 'Serie'}</span>
                          {item.user_rating && (
                            <span className="flex items-center gap-0.5 text-[#E9A23B] font-semibold">
                              <Star className="w-3 h-3 fill-[#E9A23B]" />
                              <span>{item.user_rating}/10</span>
                            </span>
                          )}
                          {listAvailabilityPill && (
                            <span className="lg:hidden">{listAvailabilityPill}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Availability pill (desktop) */}
                    {providersLoaded && (
                      <div className="hidden lg:flex items-center w-40 flex-shrink-0">
                        {listAvailabilityPill}
                      </div>
                    )}

                    {/* Middle: Position (Hidden on small screens) */}
                    <div className="hidden md:block w-48 text-xs text-[#ECE9E3] text-left">
                      {statusInfo.badgeColor === 'watching' ? (
                        <span>
                          <strong className="text-[#E9A23B]">{statusInfo.listDescription.split('·')[0]}</strong>{' '}
                          {statusInfo.listDescription.includes('·') && (
                            <span className="text-[#9EA8B6]">· {statusInfo.listDescription.split('·')[1]}</span>
                          )}
                        </span>
                      ) : statusInfo.badgeColor === 'newSeason' ? (
                        <span className="text-[#E9A23B] font-semibold flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#E9A23B] flex-shrink-0" />
                          <span>{statusInfo.listDescription}</span>
                        </span>
                      ) : statusInfo.badgeColor === 'completed' ? (
                        <span className="text-[#6FA98A] font-medium flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#6FA98A] flex-shrink-0" />
                          <span>{statusInfo.listDescription}</span>
                        </span>
                      ) : statusInfo.badgeColor === 'partial' ? (
                        <span className="text-[#ECE9E3] font-medium flex items-center gap-1.5">
                          <BookmarkCheck className="w-3.5 h-3.5 text-[#6FA98A] flex-shrink-0" />
                          <span>{statusInfo.listDescription}</span>
                        </span>
                      ) : (
                        <span className="text-[#9EA8B6]">{statusInfo.listDescription}</span>
                      )}
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setAddToListMedia({
                            tmdb_id: item.tmdb_id,
                            media_type: item.media_type,
                            title: item.title,
                            poster_path: item.poster_path,
                            backdrop_path: item.backdrop_path,
                          });
                        }}
                        title={
                          inListsCount > 0
                            ? `I ${inListsCount} ${inListsCount === 1 ? 'lista' : 'listor'} – hantera`
                            : 'Lägg i egen lista'
                        }
                        aria-label={`Lägg ${item.title} i egen lista`}
                        className={`h-8 px-2.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                          inListsCount > 0
                            ? 'bg-[#E9A23B]/15 text-[#E9A23B] border-[#E9A23B]/45 hover:bg-[#E9A23B]/25'
                            : 'bg-[#0F1218]/60 hover:bg-[#E9A23B]/15 text-[#8D97A8] hover:text-[#E9A23B] border-[#2B3443] hover:border-[#E9A23B]/40'
                        }`}
                      >
                        {inListsCount > 0 ? (
                          <ListChecks className="w-3.5 h-3.5" />
                        ) : (
                          <ListPlus className="w-3.5 h-3.5" />
                        )}
                        {inListsCount > 0 && (
                          <span className="text-[11px] font-bold">{inListsCount}</span>
                        )}
                      </button>
                      <Link
                        href={`/${item.media_type}/${item.tmdb_id}#liknande`}
                        title={`Hitta titlar som liknar ${item.title}`}
                        aria-label={`Hitta titlar som liknar ${item.title}`}
                        className="h-8 px-2.5 rounded-xl bg-[#0F1218]/60 hover:bg-[#E9A23B]/15 text-[#8D97A8] hover:text-[#E9A23B] border border-[#2B3443] hover:border-[#E9A23B]/40 text-xs font-semibold transition-all flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Liknande</span>
                      </Link>
                      {item.status === 'watching' && isTv && curEp < totalInSeason && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleQuickMarkNext(item, curSeason, curEp + 1);
                          }}
                          title={`Markera S${curSeason} A${curEp + 1} som sedd`}
                          className="h-8 px-2.5 rounded-xl bg-[#E9A23B]/15 hover:bg-[#E9A23B] text-[#E9A23B] hover:text-[#0F1218] border border-[#E9A23B]/30 hover:border-[#E9A23B] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>+1 avsnitt</span>
                        </button>
                      )}
                      <div className="w-32 sm:w-36 flex-shrink-0">
                        <StatusSelector
                          tmdbId={item.tmdb_id}
                          mediaType={item.media_type}
                          title={item.title}
                          posterPath={item.poster_path}
                          backdropPath={item.backdrop_path}
                          variant="compact"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Undo Toast */}
        {undoToast && (
          <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-4 duration-200">
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#171C25] border border-[#E9A23B]/50 shadow-2xl shadow-black/80 text-xs text-[#ECE9E3]">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-[#E9A23B] animate-pulse" />
                <span>
                  Markerade <strong>S{undoToast.season} A{undoToast.episode}</strong> som sedd
                </span>
              </div>
              <button
                type="button"
                onClick={handleUndo}
                className="px-2.5 py-1 rounded-lg bg-[#E9A23B] text-[#0F1218] font-bold hover:bg-[#F2B04E] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 stroke-[2.5]" />
                <span>Ångra</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
                  setUndoToast(null);
                }}
                className="text-[#9EA8B6] hover:text-[#ECE9E3] p-0.5"
                title="Stäng"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Dedicated Statistics Section (bottom, quiet & non-clickable) */}
      {items.length > 0 && (
        <LibraryStatsHeader
          totalTitles={counts.all}
          completedTitles={counts.completed}
          moviesCount={moviesCount}
          showsCount={showsCount}
          totalWatchedEpisodes={totalEpisodesCount}
          totalRuntimeMinutes={totalRuntimeMinutes}
          averageRating={averageRating}
          ratedCount={ratedCount}
          customListsCount={customLists.length}
        />
      )}
        </div>
      )}

      {/* Custom List Create/Edit Modal */}
      <CustomListFormModal
        isOpen={listFormOpen}
        onClose={() => setListFormOpen(false)}
        mode={listFormMode}
        initialList={editingList}
        initialPreset={listPreset}
        onSaved={(saved) => {
          if (listFormMode === 'create') {
            router.push(`/library/lists/${saved.id}`);
          }
        }}
      />

      {/* Quick Add-to-List Modal for Library Items */}
      <AddToListModal
        isOpen={Boolean(addToListMedia)}
        onClose={() => setAddToListMedia(null)}
        media={addToListMedia}
      />
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-xs text-[#8D97A8]">Laddar bibliotek...</div>}>
      <LibraryContent />
    </Suspense>
  );
}
