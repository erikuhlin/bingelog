import { NextResponse } from 'next/server';
import { LibraryProviderInfo, MediaType, WatchProvider } from '@/lib/types';
import { normalizeSwedishProviders } from '@/lib/streamingServices';
import { MOCK_DETAILS } from '@/lib/mock-data';

const memoryCache = new Map<string, { data: LibraryProviderInfo; timestamp: number }>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const MAX_ITEMS_PER_REQUEST = 100;
const BATCH_SIZE = 12;

interface RequestItem {
  tmdb_id: number;
  media_type: MediaType;
}

interface RawTmdbProvider {
  provider_id?: number;
  provider_name?: string;
  logo_path?: string | null;
}

function deduplicateRawProviders(rawList: RawTmdbProvider[] = []): WatchProvider[] {
  const unique = new Map<number, WatchProvider>();
  for (const p of rawList) {
    if (typeof p?.provider_id === 'number' && !unique.has(p.provider_id)) {
      unique.set(p.provider_id, {
        provider_id: p.provider_id,
        provider_name: p.provider_name || '',
        logo_path: p.logo_path || '',
      });
    }
  }
  return Array.from(unique.values());
}

function mapSwedishSection(se?: {
  link?: string;
  flatrate?: RawTmdbProvider[];
  free?: RawTmdbProvider[];
  ads?: RawTmdbProvider[];
  rent?: RawTmdbProvider[];
  buy?: RawTmdbProvider[];
}): LibraryProviderInfo {
  if (!se) {
    return { stream: [], rent: [], buy: [] };
  }

  const rawStream = deduplicateRawProviders([
    ...(se.flatrate || []),
    ...(se.free || []),
    ...(se.ads || []),
  ]);

  return {
    stream: normalizeSwedishProviders(rawStream),
    rent: deduplicateRawProviders(se.rent),
    buy: deduplicateRawProviders(se.buy),
    link: se.link,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawItems: unknown[] = Array.isArray(body?.items) ? body.items : [];

    if (rawItems.length === 0) {
      return NextResponse.json({ results: {} });
    }

    const dedupMap = new Map<string, RequestItem>();
    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') continue;
      const candidate = entry as { tmdb_id?: unknown; media_type?: unknown };
      const tmdbId = Number(candidate.tmdb_id);
      const mediaType = candidate.media_type === 'movie' || candidate.media_type === 'tv'
        ? candidate.media_type
        : null;
      if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !mediaType) continue;

      const key = `${mediaType}-${tmdbId}`;
      if (!dedupMap.has(key)) {
        dedupMap.set(key, { tmdb_id: tmdbId, media_type: mediaType });
      }
      if (dedupMap.size >= MAX_ITEMS_PER_REQUEST) break;
    }

    const items = Array.from(dedupMap.values());
    const results: Record<string, LibraryProviderInfo> = {};
    const toFetch: RequestItem[] = [];
    const now = Date.now();

    for (const item of items) {
      const key = `${item.media_type}-${item.tmdb_id}`;
      const cached = memoryCache.get(key);
      if (cached && now - cached.timestamp < CACHE_TTL_MS) {
        results[key] = cached.data;
      } else {
        toFetch.push(item);
      }
    }

    if (toFetch.length > 0) {
      const apiKey = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;

      if (!apiKey) {
        for (const item of toFetch) {
          const key = `${item.media_type}-${item.tmdb_id}`;
          const mockInfo = MOCK_DETAILS[item.tmdb_id]?.streaming_info;
          const info: LibraryProviderInfo = mockInfo
            ? {
                stream: normalizeSwedishProviders(mockInfo.flatrate || []),
                rent: mockInfo.rent || [],
                buy: mockInfo.buy || [],
                link: mockInfo.link,
              }
            : { stream: [], rent: [], buy: [] };
          memoryCache.set(key, { data: info, timestamp: now });
          results[key] = info;
        }
      } else {
        for (let i = 0; i < toFetch.length; i += BATCH_SIZE) {
          const batch = toFetch.slice(i, i + BATCH_SIZE);
          await Promise.all(
            batch.map(async (item) => {
              const key = `${item.media_type}-${item.tmdb_id}`;
              try {
                const res = await fetch(
                  `https://api.themoviedb.org/3/${item.media_type}/${item.tmdb_id}/watch/providers?api_key=${apiKey}`,
                  { next: { revalidate: 3600 } }
                );
                if (res.ok) {
                  const json = await res.json();
                  const info = mapSwedishSection(json?.results?.SE);
                  memoryCache.set(key, { data: info, timestamp: now });
                  results[key] = info;
                } else {
                  results[key] = { stream: [], rent: [], buy: [] };
                }
              } catch (err) {
                console.warn(`Failed to fetch watch providers for ${key}:`, err);
                results[key] = { stream: [], rent: [], buy: [] };
              }
            })
          );
        }
      }
    }

    return NextResponse.json({ results });
  } catch (err) {
    console.error('Error in /api/library/providers:', err);
    return NextResponse.json({ results: {} }, { status: 500 });
  }
}
