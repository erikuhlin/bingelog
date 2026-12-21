import { NextResponse } from 'next/server';
import { tmdbFetch, normalizeMediaItem, discoverMedia, enrichItemsWithProviders } from '@/lib/tmdb';
import { normalizeSwedishProviderId } from '@/lib/streamingServices';
import { MediaItem, MediaType, UserMediaRecord } from '@/lib/types';

type RawTmdbItem = Record<string, unknown>;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const libraryItems: UserMediaRecord[] = Array.isArray(body.libraryItems) ? body.libraryItems : [];
    const providerIds: number[] = Array.isArray(body.providerIds)
      ? body.providerIds.map(Number).filter((n: number) => !isNaN(n) && n > 0)
      : [];
    const rawMediaType = body.mediaType;
    const mediaType: 'all' | MediaType =
      rawMediaType === 'movie' || rawMediaType === 'tv' ? rawMediaType : 'all';

    if (libraryItems.length === 0) {
      return NextResponse.json({ recommendations: [], seedTitles: [] });
    }

    const libraryKeys = new Set<string>(
      libraryItems.map((item) => `${item.media_type}-${item.tmdb_id}`)
    );
    const hasProviders = providerIds.length > 0;
    const normalizedProviderSet = new Set<number>(
      providerIds.map((id) => normalizeSwedishProviderId(id))
    );

    // Exclude low-rated items (<= 5) when higher-rated or unrated titles exist
    const positiveItems = libraryItems.filter(
      (item) => item.user_rating == null || item.user_rating >= 6
    );
    const seedPool = positiveItems.length > 0 ? positiveItems : libraryItems;
    const effectivePool =
      mediaType === 'movie' || mediaType === 'tv'
        ? (() => {
            const sameTypePool = seedPool.filter((item) => item.media_type === mediaType);
            return sameTypePool.length > 0 ? sameTypePool : seedPool;
          })()
        : seedPool;

    // Sort items by priority:
    // 1. High rating (6-10)
    // 2. Watching > Completed > Watchlist > Dropped
    const sortedLibrary = [...effectivePool].sort((a, b) => {
      const statusScore = (status: UserMediaRecord['status']) =>
        status === 'watching' ? 3 : status === 'completed' ? 2 : status === 'watchlist' ? 1 : 0;
      const scoreA = (a.user_rating || 0) * 2 + statusScore(a.status);
      const scoreB = (b.user_rating || 0) * 2 + statusScore(b.status);
      return scoreB - scoreA;
    });

    // Select up to 5 seed items
    const seedItems = sortedLibrary.slice(0, 5);
    const seedTitles = seedItems
      .slice(0, 3)
      .map((s) => s.title)
      .filter((t): t is string => Boolean(t));

    // Fetch TMDB recommendations (with /similar fallback) for each seed item
    const recPromises = seedItems.map(async (seed) => {
      try {
        const data = await tmdbFetch<{ results?: RawTmdbItem[] }>(
          `/${seed.media_type}/${seed.tmdb_id}/recommendations`,
          { page: 1 }
        );
        if (data?.results && data.results.length > 0) {
          return data.results.map((r) =>
            normalizeMediaItem({ ...r, media_type: seed.media_type })
          );
        }

        const similarData = await tmdbFetch<{ results?: RawTmdbItem[] }>(
          `/${seed.media_type}/${seed.tmdb_id}/similar`,
          { page: 1 }
        );
        if (similarData?.results && similarData.results.length > 0) {
          return similarData.results.map((r) =>
            normalizeMediaItem({ ...r, media_type: seed.media_type })
          );
        }
      } catch (err) {
        console.warn(`Could not fetch recommendations for ${seed.tmdb_id}:`, err);
      }
      return [];
    });

    const recResults = await Promise.all(recPromises);

    // Count frequency of recommendations across seeds to boost items recommended multiple times
    const frequencyMap = new Map<string, { item: MediaItem; count: number }>();

    recResults.flat().forEach((item: MediaItem) => {
      if (!item) return;
      const key = `${item.media_type}-${item.id}`;
      if (libraryKeys.has(key)) return;
      if (mediaType !== 'all' && item.media_type !== mediaType) return;

      const existing = frequencyMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        frequencyMap.set(key, { item, count: 1 });
      }
    });

    const candidates = Array.from(frequencyMap.values());
    candidates.sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return (b.item.popularity || 0) - (a.item.popularity || 0);
    });

    // Enrich top 24 candidates with Swedish watch providers
    const enrichedItems = await enrichItemsWithProviders(
      candidates.slice(0, 24).map((c) => c.item),
      false,
      24
    );

    const filtered = hasProviders
      ? enrichedItems.filter((item) =>
          item.watch_providers?.some((p) =>
            normalizedProviderSet.has(normalizeSwedishProviderId(p.provider_id, p.provider_name))
          )
        )
      : [...enrichedItems];

    // Backfill if fewer than 12 recommendations (especially when specific providers are selected)
    if (filtered.length < 12) {
      try {
        const backfill = await discoverMedia({
          mediaType,
          providerIds: hasProviders ? providerIds : undefined,
          minRating: 7.0,
          sortBy: 'popularity.desc',
          page: 1,
        });
        const existingKeys = new Set(filtered.map((i) => `${i.media_type}-${i.id}`));
        for (const item of backfill) {
          const key = `${item.media_type}-${item.id}`;
          if (!libraryKeys.has(key) && !existingKeys.has(key)) {
            filtered.push(item);
            existingKeys.add(key);
          }
        }
      } catch {
        // ignore
      }
    }

    return NextResponse.json({
      recommendations: filtered.slice(0, 20),
      seedTitles,
    });
  } catch (err) {
    console.error('Error generating for-you recommendations:', err);
    return NextResponse.json({ recommendations: [], seedTitles: [] }, { status: 500 });
  }
}
