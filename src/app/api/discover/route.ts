import { NextResponse } from 'next/server';
import { discoverMedia } from '@/lib/tmdb';
import { DiscoverFilters, MovieMonetizationFilter } from '@/lib/types';
import { parseYearFilter } from '@/lib/filterUtils';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const rawMediaType = searchParams.get('mediaType');
  const mediaType: 'all' | 'movie' | 'tv' =
    rawMediaType === 'movie' || rawMediaType === 'tv' ? rawMediaType : 'all';
  // Support comma-separated provider IDs: ?providerIds=8,76
  const rawProviderIds = searchParams.get('providerIds');
  const providerIds = rawProviderIds
    ? rawProviderIds.split(',').map(Number).filter((n) => !isNaN(n) && n > 0)
    : undefined;
  const rawGenreIds = searchParams.get('genreIds') || searchParams.get('genreId');
  const parsedGenreIds = rawGenreIds
    ? Array.from(
        new Set(
          rawGenreIds
            .split(',')
            .map((val) => parseInt(val.trim(), 10))
            .filter((n) => !Number.isNaN(n) && n > 0)
        )
      )
    : [];
  const genreIds = parsedGenreIds.length > 0 ? parsedGenreIds : undefined;
  const minRating = searchParams.get('minRating') ? parseFloat(searchParams.get('minRating')!) : undefined;
  const parsedYear = parseYearFilter(searchParams.get('year'));
  const rawYearFrom = searchParams.get('yearFrom');
  const rawYearTo = searchParams.get('yearTo');
  const explicitYearFrom = rawYearFrom ? parseInt(rawYearFrom, 10) : undefined;
  const explicitYearTo = rawYearTo ? parseInt(rawYearTo, 10) : undefined;
  const sortBy = searchParams.get('sortBy') || 'popularity.desc';
  const page = searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : 1;

  const originalLanguage = searchParams.get('originalLanguage') || undefined;
  const rawMonetization = searchParams.get('monetizationType');
  const monetizationType: MovieMonetizationFilter =
    rawMonetization === 'flatrate' ||
    rawMonetization === 'theatrical' ||
    rawMonetization === 'rent_buy'
      ? rawMonetization
      : 'all';
  const newReleasesOnly = searchParams.get('newReleasesOnly') === 'true';

  const filters: DiscoverFilters = {
    mediaType,
    providerIds: providerIds && providerIds.length > 0 ? providerIds : undefined,
    genreIds,
    minRating,
    year: parsedYear?.exactYear,
    yearFrom: parsedYear?.yearFrom ?? (explicitYearFrom && !Number.isNaN(explicitYearFrom) ? explicitYearFrom : undefined),
    yearTo: parsedYear?.yearTo ?? (explicitYearTo && !Number.isNaN(explicitYearTo) ? explicitYearTo : undefined),
    sortBy,
    page,
    originalLanguage,
    monetizationType,
    newReleasesOnly,
  };

  try {
    const results = await discoverMedia(filters);
    const hasMore = results.length >= 10;
    return NextResponse.json({ results, page, hasMore });
  } catch (err: unknown) {
    console.error('Discover API route error:', err);
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ results: [], page: 1, hasMore: false, error: message }, { status: 500 });
  }
}
