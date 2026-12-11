import { SWEDISH_STREAMING_PROVIDERS, NETWORK_TO_SWEDISH_PROVIDER } from './tmdb';
import {
  AvailabilityCategory,
  LibraryProviderInfo,
  UserMediaRecord,
  WatchProvider,
} from './types';

export interface SeriesMetaLike {
  episode_count: number;
  runtime?: number;
  status?: string;
  next_air_date?: string | null;
  next_episode?: {
    air_date: string | null;
    episode_number: number;
    season_number: number;
    name?: string;
  } | null;
  last_episode?: {
    air_date: string | null;
    episode_number: number;
    season_number: number;
    name?: string;
  } | null;
  seasons?: {
    season_number: number;
    episode_count: number;
    name?: string;
    air_date?: string | null;
  }[];
  networks?: { id: number; name: string; logo_path: string | null }[];
}

export const FREE_SWEDISH_PROVIDER_IDS = new Set<number>([493]); // SVT Play

export const PROVIDER_ID_ALIASES: Record<number, number> = {
  1796: 8, // Netflix Standard with Ads -> Netflix
  384: 1899, // HBO Max -> Max
  280: 1899, // HBO Nordic -> Max
  9: 119, // Amazon Prime Video -> Prime Video
  2100: 119, // Amazon Prime Video with Ads -> Prime Video
};

const PROVIDER_NAME_ALIASES: Record<string, number> = {
  netflix: 8,
  'netflix standard with ads': 8,
  'hbo max': 1899,
  'hbo nordic': 1899,
  max: 1899,
  'disney+': 337,
  'disney plus': 337,
  'prime video': 119,
  'amazon prime video': 119,
  'amazon prime video with ads': 119,
  skyshowtime: 1773,
  viaplay: 76,
  'tv4 play': 1944,
  'svt play': 493,
  'apple tv+': 350,
  'apple tv plus': 350,
  'apple tv': 350,
};

const CANONICAL_PROVIDER_MAP = new Map(
  SWEDISH_STREAMING_PROVIDERS.map((p, index) => [p.id, { ...p, order: index }])
);

export function getCanonicalProvider(providerId: number): {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  bg?: string;
} | null {
  const canonicalId = normalizeSwedishProviderId(providerId);
  const found = CANONICAL_PROVIDER_MAP.get(canonicalId);
  if (!found) return null;
  return {
    provider_id: found.id,
    provider_name: found.name,
    logo_path: found.logo_path,
    bg: found.bg,
  };
}

export function normalizeSwedishProviderId(providerId: number, providerName?: string): number {
  if (PROVIDER_ID_ALIASES[providerId] !== undefined) {
    return PROVIDER_ID_ALIASES[providerId];
  }
  if (CANONICAL_PROVIDER_MAP.has(providerId)) {
    return providerId;
  }
  // Never remap Apple TV Store (2) to Apple TV+ (350)
  if (providerId === 2) {
    return providerId;
  }
  if (providerName) {
    const lower = providerName.trim().toLowerCase();
    if (lower !== 'apple tv store' && PROVIDER_NAME_ALIASES[lower] !== undefined) {
      return PROVIDER_NAME_ALIASES[lower];
    }
  }
  return providerId;
}

function isChannelAddon(name: string): string | null {
  const lower = name.toLowerCase();
  const amazonIdx = lower.indexOf(' amazon channel');
  if (amazonIdx > 0) {
    return lower.slice(0, amazonIdx).trim();
  }
  const appleIdx = lower.indexOf(' apple tv channel');
  if (appleIdx > 0) {
    return lower.slice(0, appleIdx).trim();
  }
  return null;
}

export function normalizeSwedishProviders(rawProviders: WatchProvider[]): WatchProvider[] {
  if (!Array.isArray(rawProviders) || rawProviders.length === 0) return [];

  const unique = new Map<number, WatchProvider>();

  for (const raw of rawProviders) {
    if (!raw || typeof raw.provider_id !== 'number') continue;
    const normalizedId = normalizeSwedishProviderId(raw.provider_id, raw.provider_name);
    if (unique.has(normalizedId)) continue;

    const canonical = CANONICAL_PROVIDER_MAP.get(normalizedId);
    if (canonical) {
      unique.set(normalizedId, {
        provider_id: canonical.id,
        provider_name: canonical.name,
        logo_path: canonical.logo_path,
      });
    } else {
      unique.set(normalizedId, {
        provider_id: normalizedId,
        provider_name: raw.provider_name,
        logo_path: raw.logo_path || '',
      });
    }
  }

  const deduped = Array.from(unique.values());
  const nonChannelNames = deduped
    .filter((p) => isChannelAddon(p.provider_name) === null)
    .map((p) => p.provider_name.toLowerCase());

  const filtered = deduped.filter((p) => {
    const addonBase = isChannelAddon(p.provider_name);
    if (!addonBase) return true;

    const baseNormalized = addonBase.replace(/\+/g, '').trim();
    const hasBaseService = nonChannelNames.some((baseName) => {
      const cleanBase = baseName.replace(/\+/g, '').trim();
      if (cleanBase === baseNormalized) return true;
      if (baseNormalized === 'paramount' && cleanBase === 'skyshowtime') return true;
      if (baseNormalized === 'hbo max' && cleanBase === 'max') return true;
      return false;
    });

    return !hasBaseService;
  });

  return filtered.sort((a, b) => {
    const orderA = CANONICAL_PROVIDER_MAP.get(a.provider_id)?.order ?? 999;
    const orderB = CANONICAL_PROVIDER_MAP.get(b.provider_id)?.order ?? 999;
    if (orderA !== orderB) return orderA - orderB;
    return a.provider_name.localeCompare(b.provider_name, 'sv');
  });
}

export function getFallbackProvidersFromNetworks(
  networks?: { id: number; name: string; logo_path: string | null }[]
): WatchProvider[] {
  if (!Array.isArray(networks) || networks.length === 0) return [];

  const unique = new Map<number, WatchProvider>();

  for (const net of networks) {
    if (!net?.name) continue;
    const mapped = NETWORK_TO_SWEDISH_PROVIDER[net.name];
    if (mapped) {
      const canonical = CANONICAL_PROVIDER_MAP.get(mapped.id);
      if (!unique.has(mapped.id)) {
        unique.set(mapped.id, {
          provider_id: mapped.id,
          provider_name: canonical?.name || mapped.name,
          logo_path: canonical?.logo_path || mapped.logo_path,
        });
      }
    }
  }

  return Array.from(unique.values());
}

export interface ItemAvailabilityResult {
  category: AvailabilityCategory;
  matchingActiveProviders: WatchProvider[];
  otherStreamProviders: WatchProvider[];
  allStreamProviders: WatchProvider[];
  rentBuyProviders: WatchProvider[];
  fallbackProviders: WatchProvider[];
}

export function getItemAvailability(
  providerInfo: LibraryProviderInfo | undefined,
  activeProviderIds: number[],
  fallbackNetworks?: { id: number; name: string; logo_path: string | null }[]
): ItemAvailabilityResult {
  const activeSet = new Set(activeProviderIds.map((id) => normalizeSwedishProviderId(id)));
  const allStreamProviders = normalizeSwedishProviders(providerInfo?.stream || []);

  const matchingActiveProviders = allStreamProviders.filter((p) => activeSet.has(p.provider_id));
  const otherStreamProviders = allStreamProviders.filter((p) => !activeSet.has(p.provider_id));

  const rentBuyMap = new Map<number, WatchProvider>();
  for (const p of [...(providerInfo?.rent || []), ...(providerInfo?.buy || [])]) {
    if (p?.provider_id && !rentBuyMap.has(p.provider_id)) {
      rentBuyMap.set(p.provider_id, p);
    }
  }
  const rentBuyProviders = Array.from(rentBuyMap.values());
  const fallbackProviders = getFallbackProvidersFromNetworks(fallbackNetworks);

  let category: AvailabilityCategory = 'unavailable';
  if (matchingActiveProviders.length > 0) {
    category = 'watchable';
  } else if (allStreamProviders.length > 0) {
    category = 'other_service';
  } else if (rentBuyProviders.length > 0) {
    category = 'rent_buy_only';
  }

  return {
    category,
    matchingActiveProviders,
    otherStreamProviders,
    allStreamProviders,
    rentBuyProviders,
    fallbackProviders,
  };
}

export type LibraryWatchNeed =
  | 'watching_now'
  | 'watchlist_ready'
  | 'new_season'
  | 'waiting'
  | 'partial'
  | 'completed';

export interface ItemWatchState {
  need: LibraryWatchNeed;
  isActionableNow: boolean;
  nextAirDate?: string | null;
  nextLabel?: string;
}

function parseLocalDateMs(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const datePart = dateStr.split('T')[0];
  const parts = datePart.split('-').map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    return new Date(parts[0], parts[1] - 1, parts[2]).getTime();
  }
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
}

function getTodayStartMs(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export function classifyLibraryItemWatchState(
  item: UserMediaRecord,
  meta?: SeriesMetaLike,
  progress?: { watchedCount: number; latestSeason: number; latestEpisode: number } | null
): ItemWatchState {
  if (item.media_type === 'movie') {
    if (item.status === 'watching') {
      return { need: 'watching_now', isActionableNow: true };
    }
    if (item.status === 'watchlist') {
      return { need: 'watchlist_ready', isActionableNow: true };
    }
    if (item.status === 'dropped') {
      return { need: 'partial', isActionableNow: false };
    }
    return { need: 'completed', isActionableNow: false };
  }

  // TV show classification
  const todayStartMs = getTodayStartMs();
  const curSeason =
    progress && progress.latestEpisode > 0 ? progress.latestSeason : item.current_season || 1;
  const curEp =
    progress && progress.latestEpisode > 0 ? progress.latestEpisode : item.current_episode || 0;

  const regularSeasons = (meta?.seasons || []).filter((s) => s.season_number > 0);
  const airedRegularSeasons = regularSeasons.filter((s) => {
    if (meta?.last_episode && meta.last_episode.season_number >= s.season_number) return true;
    if (s.air_date) {
      const ms = parseLocalDateMs(s.air_date);
      return ms !== null ? ms <= todayStartMs : false;
    }
    return s.season_number === 1;
  });

  const upcomingSeason = regularSeasons.find((s) => {
    if (s.season_number <= 0) return false;
    if (meta?.last_episode && meta.last_episode.season_number >= s.season_number) return false;
    if (s.air_date) {
      const ms = parseLocalDateMs(s.air_date);
      return ms !== null ? ms > todayStartMs : false;
    }
    return s.season_number > 1;
  });

  const seasonObj = regularSeasons.find((s) => s.season_number === curSeason);
  const totalInSeason =
    seasonObj?.episode_count || meta?.episode_count || item.total_episodes_in_season || 10;
  const isSeasonComplete = totalInSeason > 0 && curEp >= totalInSeason;

  if (item.status === 'watching') {
    if (isSeasonComplete) {
      const nextSeasonNum = curSeason + 1;
      const nextSeasonObj = regularSeasons.find((s) => s.season_number === nextSeasonNum);
      const nextSeasonAirMs = parseLocalDateMs(nextSeasonObj?.air_date);
      const nextSeasonHasAiredDate = nextSeasonAirMs !== null && nextSeasonAirMs <= todayStartMs;
      const hasAiredInNextSeason =
        (meta?.last_episode && meta.last_episode.season_number >= nextSeasonNum) ||
        (meta?.next_episode &&
          meta.next_episode.season_number === nextSeasonNum &&
          meta.next_episode.episode_number > 1);

      if (nextSeasonObj && (nextSeasonHasAiredDate || hasAiredInNextSeason)) {
        return { need: 'watching_now', isActionableNow: true };
      }

      if (meta?.status === 'Ended' || meta?.status === 'Canceled') {
        return { need: 'completed', isActionableNow: false };
      }

      const premiereDate =
        nextSeasonObj?.air_date ||
        (meta?.next_episode?.season_number === nextSeasonNum ? meta.next_episode.air_date : null);

      return {
        need: 'waiting',
        isActionableNow: false,
        nextAirDate: premiereDate || null,
        nextLabel: `Säsong ${nextSeasonObj ? nextSeasonObj.season_number : nextSeasonNum}`,
      };
    }

    const nextEpisodeNumber = curEp + 1;
    const isNextEpisodePending = Boolean(
      meta?.next_episode &&
        meta.next_episode.season_number === curSeason &&
        meta.next_episode.episode_number === nextEpisodeNumber
    );
    const nextEpAirMs = isNextEpisodePending ? parseLocalDateMs(meta?.next_episode?.air_date) : null;

    if (isNextEpisodePending && nextEpAirMs !== null && nextEpAirMs > todayStartMs) {
      return {
        need: 'waiting',
        isActionableNow: false,
        nextAirDate: meta?.next_episode?.air_date || null,
        nextLabel: `S${curSeason} A${nextEpisodeNumber}`,
      };
    }

    return { need: 'watching_now', isActionableNow: true };
  }

  if (item.status === 'watchlist') {
    if (meta && airedRegularSeasons.length === 0 && upcomingSeason) {
      return {
        need: 'waiting',
        isActionableNow: false,
        nextAirDate: upcomingSeason.air_date || null,
        nextLabel: `Säsong ${upcomingSeason.season_number}`,
      };
    }
    return { need: 'watchlist_ready', isActionableNow: true };
  }

  if (item.status === 'completed') {
    const hasTrackedProgress =
      (progress?.watchedCount || 0) > 0 ||
      (item.current_episode || 0) > 0 ||
      (item.current_season || 1) > 1;

    const updatedMs = item.updated_at ? new Date(item.updated_at).getTime() : NaN;
    const newlyAiredSeasonAfterUpdate = !isNaN(updatedMs)
      ? airedRegularSeasons.find((s) => {
          if (s.season_number <= 1 || !s.air_date) return false;
          const airMs = parseLocalDateMs(s.air_date);
          return airMs !== null && airMs > updatedMs;
        })
      : undefined;

    if (hasTrackedProgress && airedRegularSeasons.length > curSeason) {
      return {
        need: 'new_season',
        isActionableNow: true,
        nextLabel: `Säsong ${curSeason + 1}`,
      };
    }

    if (newlyAiredSeasonAfterUpdate) {
      return {
        need: 'new_season',
        isActionableNow: true,
        nextLabel: `Säsong ${newlyAiredSeasonAfterUpdate.season_number}`,
      };
    }

    if (upcomingSeason) {
      return {
        need: 'waiting',
        isActionableNow: false,
        nextAirDate: upcomingSeason.air_date || null,
        nextLabel: `Säsong ${upcomingSeason.season_number}`,
      };
    }

    return { need: 'completed', isActionableNow: false };
  }

  return { need: 'partial', isActionableNow: false };
}

export type ServiceRecommendation =
  | 'keep_active'
  | 'has_watchlist'
  | 'can_pause'
  | 'worth_considering'
  | 'few_titles'
  | 'free_service';

export interface ServiceSummaryItem {
  item: UserMediaRecord;
  watchState: ItemWatchState;
}

export interface ServiceSummary {
  provider: WatchProvider;
  isFree: boolean;
  isActive: boolean;
  watchingNowItems: ServiceSummaryItem[];
  watchlistItems: ServiceSummaryItem[];
  waitingItems: ServiceSummaryItem[];
  completedItems: ServiceSummaryItem[];
  partialItems: ServiceSummaryItem[];
  actionableCount: number;
  totalCount: number;
  earliestNextDate: string | null;
  earliestNextTitle: string | null;
  earliestNextLabel: string | null;
  recommendation: ServiceRecommendation;
}

export interface ServiceOverviewResult {
  activeSummaries: ServiceSummary[];
  otherSummaries: ServiceSummary[];
  totals: {
    watchableActionable: number;
    otherServiceActionable: number;
    pauseCandidatesCount: number;
  };
}

function createEmptySummary(provider: WatchProvider, isActive: boolean): ServiceSummary {
  return {
    provider,
    isFree: FREE_SWEDISH_PROVIDER_IDS.has(provider.provider_id),
    isActive,
    watchingNowItems: [],
    watchlistItems: [],
    waitingItems: [],
    completedItems: [],
    partialItems: [],
    actionableCount: 0,
    totalCount: 0,
    earliestNextDate: null,
    earliestNextTitle: null,
    earliestNextLabel: null,
    recommendation: isActive ? 'can_pause' : 'few_titles',
  };
}

function addToSummary(summary: ServiceSummary, item: UserMediaRecord, watchState: ItemWatchState) {
  const entry: ServiceSummaryItem = { item, watchState };
  summary.totalCount += 1;

  if (watchState.need === 'watching_now' || watchState.need === 'new_season') {
    summary.watchingNowItems.push(entry);
    summary.actionableCount += 1;
  } else if (watchState.need === 'watchlist_ready') {
    summary.watchlistItems.push(entry);
    summary.actionableCount += 1;
  } else if (watchState.need === 'waiting') {
    summary.waitingItems.push(entry);
  } else if (watchState.need === 'completed') {
    summary.completedItems.push(entry);
  } else {
    summary.partialItems.push(entry);
  }
}

function finalizeEarliestNext(summary: ServiceSummary, todayStartMs: number) {
  let bestMs = Infinity;
  let bestDate: string | null = null;
  let bestTitle: string | null = null;
  let bestLabel: string | null = null;

  for (const w of summary.waitingItems) {
    if (!w.watchState.nextAirDate) continue;
    const ms = parseLocalDateMs(w.watchState.nextAirDate);
    if (ms !== null && ms >= todayStartMs && ms < bestMs) {
      bestMs = ms;
      bestDate = w.watchState.nextAirDate;
      bestTitle = w.item.title;
      bestLabel = w.watchState.nextLabel || null;
    }
  }

  summary.earliestNextDate = bestDate;
  summary.earliestNextTitle = bestTitle;
  summary.earliestNextLabel = bestLabel;
}

export function computeServiceOverview(params: {
  items: UserMediaRecord[];
  activeProviderIds: number[];
  providersMap: Record<string, LibraryProviderInfo>;
  seriesMeta: Record<number, SeriesMetaLike>;
  getProgress: (tmdbId: number) => {
    watchedCount: number;
    latestSeason: number;
    latestEpisode: number;
  };
}): ServiceOverviewResult {
  const { items, activeProviderIds, providersMap, seriesMeta, getProgress } = params;
  const todayStartMs = getTodayStartMs();

  // Deduplicate & normalize active provider IDs preserving order
  const normalizedActiveIds: number[] = [];
  const activeSeen = new Set<number>();
  for (const rawId of activeProviderIds) {
    const id = normalizeSwedishProviderId(rawId);
    if (!activeSeen.has(id)) {
      activeSeen.add(id);
      normalizedActiveIds.push(id);
    }
  }

  const activeMap = new Map<number, ServiceSummary>();
  for (const id of normalizedActiveIds) {
    const canonical = getCanonicalProvider(id);
    const provider: WatchProvider = canonical
      ? {
          provider_id: canonical.provider_id,
          provider_name: canonical.provider_name,
          logo_path: canonical.logo_path,
        }
      : {
          provider_id: id,
          provider_name: `Tjänst ${id}`,
          logo_path: '',
        };
    activeMap.set(id, createEmptySummary(provider, true));
  }

  const otherMap = new Map<number, ServiceSummary>();
  let watchableActionable = 0;
  let otherServiceActionable = 0;

  for (const item of items) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    const meta = item.media_type === 'tv' ? seriesMeta[item.tmdb_id] : undefined;
    const progress = item.media_type === 'tv' ? getProgress(item.tmdb_id) : null;
    const availability = getItemAvailability(providersMap[key], normalizedActiveIds, meta?.networks);
    const watchState = classifyLibraryItemWatchState(item, meta, progress);

    if (availability.category === 'watchable' && watchState.isActionableNow) {
      watchableActionable += 1;
    } else if (availability.category === 'other_service' && watchState.isActionableNow) {
      otherServiceActionable += 1;
    }

    // Populate active summaries for all matching active services
    for (const provider of availability.matchingActiveProviders) {
      const summary = activeMap.get(provider.provider_id);
      if (summary) {
        addToSummary(summary, item, watchState);
      }
    }

    // Populate other summaries ONLY for items NOT already watchable on an active service
    if (availability.category === 'other_service') {
      for (const provider of availability.otherStreamProviders) {
        let summary = otherMap.get(provider.provider_id);
        if (!summary) {
          summary = createEmptySummary(provider, false);
          otherMap.set(provider.provider_id, summary);
        }
        addToSummary(summary, item, watchState);
      }
    }
  }

  const activeOrder: Record<ServiceRecommendation, number> = {
    keep_active: 0,
    has_watchlist: 1,
    can_pause: 2,
    free_service: 3,
    worth_considering: 4,
    few_titles: 5,
  };

  const activeSummaries = Array.from(activeMap.values()).map((summary) => {
    finalizeEarliestNext(summary, todayStartMs);
    if (summary.isFree) {
      summary.recommendation = 'free_service';
    } else if (summary.watchingNowItems.length > 0) {
      summary.recommendation = 'keep_active';
    } else if (summary.watchlistItems.length > 0) {
      summary.recommendation = 'has_watchlist';
    } else {
      summary.recommendation = 'can_pause';
    }
    return summary;
  });

  activeSummaries.sort((a, b) => {
    const rankDiff = activeOrder[a.recommendation] - activeOrder[b.recommendation];
    if (rankDiff !== 0) return rankDiff;
    if (b.actionableCount !== a.actionableCount) return b.actionableCount - a.actionableCount;
    return b.totalCount - a.totalCount;
  });

  const otherSummaries = Array.from(otherMap.values())
    .filter((summary) => summary.actionableCount >= 1 || summary.waitingItems.length >= 1)
    .map((summary) => {
      finalizeEarliestNext(summary, todayStartMs);
      if (summary.isFree) {
        summary.recommendation = 'free_service';
      } else if (summary.actionableCount >= 3 || summary.watchingNowItems.length > 0) {
        summary.recommendation = 'worth_considering';
      } else {
        summary.recommendation = 'few_titles';
      }
      return summary;
    });

  otherSummaries.sort((a, b) => {
    if (b.actionableCount !== a.actionableCount) return b.actionableCount - a.actionableCount;
    if (b.waitingItems.length !== a.waitingItems.length) {
      return b.waitingItems.length - a.waitingItems.length;
    }
    return b.watchingNowItems.length - a.watchingNowItems.length;
  });

  const pauseCandidatesCount = activeSummaries.filter(
    (s) => s.recommendation === 'can_pause'
  ).length;

  return {
    activeSummaries,
    otherSummaries,
    totals: {
      watchableActionable,
      otherServiceActionable,
      pauseCandidatesCount,
    },
  };
}
