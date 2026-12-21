'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Sparkles, BookmarkPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getUserMediaList } from '@/lib/storage';
import { MediaItem } from '@/lib/types';
import { SWEDISH_STREAMING_PROVIDERS } from '@/lib/tmdb';
import HorizontalMediaRow from './HorizontalMediaRow';
import { getCachedForYou, setCachedForYou } from '@/lib/scrollRestoration';

interface ForYouSectionProps {
  selectedProviderIds?: number[];
  mediaType?: 'all' | 'movie' | 'tv';
  hideWatched?: boolean;
  watchedKeys?: Set<string>;
}

interface ForYouState {
  key: string;
  items: MediaItem[];
  seedTitles: string[];
}

export default function ForYouSection({
  selectedProviderIds = [],
  mediaType = 'all',
  hideWatched = false,
  watchedKeys,
}: ForYouSectionProps) {
  const { user } = useAuth();
  const providersParam = useMemo(
    () =>
      selectedProviderIds
        .slice()
        .sort((a, b) => a - b)
        .join(','),
    [selectedProviderIds]
  );
  const cacheKey = `${mediaType}_${providersParam}`;
  const cached = getCachedForYou(cacheKey);

  const [result, setResult] = useState<ForYouState | null>(() =>
    cached ? { key: cacheKey, items: cached.items, seedTitles: cached.seedTitles } : null
  );
  const [, setLoading] = useState(false);
  const [libraryCount, setLibraryCount] = useState<number | null>(() => cached?.libraryCount ?? null);

  const selectedProviderNames = useMemo(
    () =>
      selectedProviderIds
        .map((id) => SWEDISH_STREAMING_PROVIDERS.find((p) => p.id === id)?.name)
        .filter(Boolean) as string[],
    [selectedProviderIds]
  );

  useEffect(() => {
    let isMounted = true;
    const providerIdsList = providersParam
      ? providersParam
          .split(',')
          .map(Number)
          .filter((n) => !isNaN(n) && n > 0)
      : [];

    const fetchRecommendations = async () => {
      try {
        const library = await getUserMediaList();
        if (!isMounted) return;
        setLibraryCount(library.length);

        if (!library || library.length === 0) {
          setResult({ key: cacheKey, items: [], seedTitles: [] });
          setCachedForYou(cacheKey, { items: [], seedTitles: [], libraryCount: 0 });
          return;
        }

        setLoading(true);
        const res = await fetch('/api/recommendations/for-you', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            libraryItems: library,
            providerIds: providerIdsList,
            mediaType,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            const items: MediaItem[] = Array.isArray(data.recommendations)
              ? data.recommendations
              : [];
            const seedTitles: string[] = Array.isArray(data.seedTitles)
              ? data.seedTitles.filter((t: unknown): t is string => typeof t === 'string')
              : [];
            setResult({ key: cacheKey, items, seedTitles });
            setCachedForYou(cacheKey, { items, seedTitles, libraryCount: library.length });
          }
        }
      } catch (err) {
        console.warn('Could not load for-you recommendations:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchRecommendations();

    const handler = () => fetchRecommendations();
    window.addEventListener('bingelog_storage_changed', handler);
    return () => {
      isMounted = false;
      window.removeEventListener('bingelog_storage_changed', handler);
    };
  }, [user, mediaType, providersParam, cacheKey]);

  const activeData =
    result?.key === cacheKey
      ? result
      : cached
      ? { items: cached.items, seedTitles: cached.seedTitles }
      : { items: [] as MediaItem[], seedTitles: [] as string[] };

  const displayedRecommendations = useMemo(() => {
    if (!hideWatched || !watchedKeys) return activeData.items;
    return activeData.items.filter((item) => !watchedKeys.has(`${item.media_type}-${item.id}`));
  }, [activeData.items, hideWatched, watchedKeys]);

  // If user has no items in library yet, show onboarding card only when signed in on main overview
  if (libraryCount === 0) {
    if (!user || mediaType !== 'all') return null;
    return (
      <section className="mb-8 sm:mb-12 relative w-full overflow-hidden">
        <div className="bg-gradient-to-r from-[#171C25] to-[#1E2531] border border-[#2B3443] rounded-3xl p-5 sm:p-7 relative overflow-hidden shadow-xl">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E9A23B]/15 border border-[#E9A23B]/30 text-[#E9A23B] flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                För dig
              </span>
            </div>
            <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#ECE9E3] tracking-tight">
              Skapa din personliga rekommendationsprofil
            </h2>
            <p className="text-xs sm:text-sm text-[#8D97A8] mt-1.5 leading-relaxed">
              Lägg till titlar du sett eller vill se i ditt bibliotek. Då analyserar Bingelog dina favoriter och fyller denna sektion med skräddarsydda tips för just dig!
            </p>
            <div className="mt-4 flex items-center gap-3">
              <Link
                href="/movies"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E9A23B] text-[#0F1218] text-xs font-bold hover:bg-[#F2B04E] transition-all shadow-md shadow-[#E9A23B]/20"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Börja utforska filmer</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (displayedRecommendations.length === 0) return null;

  const baseTitle =
    mediaType === 'movie'
      ? 'Filmer för dig'
      : mediaType === 'tv'
      ? 'Serier för dig'
      : 'För dig';

  const rowTitle =
    selectedProviderNames.length === 1
      ? `${baseTitle} på ${selectedProviderNames[0]}`
      : selectedProviderNames.length > 1
      ? `${baseTitle} på ${selectedProviderNames.join(' & ')}`
      : baseTitle;

  const seedSummary = activeData.seedTitles.join(', ');
  const rowDesc = seedSummary
    ? selectedProviderNames.length > 0
      ? `Baserat på bl.a. ${seedSummary} · på ${selectedProviderNames.join(', ')}`
      : `Baserat på bl.a. ${seedSummary} i ditt bibliotek`
    : selectedProviderNames.length > 0
    ? `Personliga rekommendationer på ${selectedProviderNames.join(', ')} baserat på ditt bibliotek`
    : 'Personliga rekommendationer baserat på filmer och serier i ditt bibliotek';

  return (
    <HorizontalMediaRow
      rowId={`for_you_${mediaType}`}
      title={rowTitle}
      description={rowDesc}
      badge="Skräddarsytt"
      iconType="sparkles"
      iconColor="text-[#E9A23B]"
      items={displayedRecommendations}
    />
  );
}
