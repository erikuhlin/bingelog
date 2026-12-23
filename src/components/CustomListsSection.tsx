'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Trophy,
  Layers,
  ChevronRight,
  Search,
  Star,
  Pencil,
  CheckCircle2,
  X,
  Sparkles,
} from 'lucide-react';
import { CustomList, UserMediaRecord } from '@/lib/types';
import CustomListCover from './CustomListCover';
import { CustomListPreset, STARTER_LIST_PRESETS } from './CustomListFormModal';

function getListMetrics(
  list: CustomList,
  userMediaMap: Map<string, UserMediaRecord>
) {
  let movies = 0;
  let tv = 0;
  let watched = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  for (const item of list.items) {
    if (item.media_type === 'movie') movies += 1;
    else tv += 1;

    const record = userMediaMap.get(`${item.media_type}-${item.tmdb_id}`);
    if (record) {
      if (record.status === 'completed') watched += 1;
      if (typeof record.user_rating === 'number' && record.user_rating > 0) {
        ratingSum += record.user_rating;
        ratingCount += 1;
      }
    }
  }

  return {
    total: list.items.length,
    movies,
    tv,
    watched,
    avgRating: ratingCount > 0 ? ratingSum / ratingCount : null,
  };
}

function formatBreakdown(movies: number, tv: number): string {
  const parts: string[] = [];
  if (movies > 0) parts.push(`${movies} ${movies === 1 ? 'film' : 'filmer'}`);
  if (tv > 0) parts.push(`${tv} ${tv === 1 ? 'serie' : 'serier'}`);
  return parts.length > 0 ? parts.join(' · ') : 'Tom lista';
}

interface CustomListsQuickStripProps {
  lists: CustomList[];
  onCreateList: () => void;
  onViewAll: () => void;
}

export function CustomListsQuickStrip({
  lists,
  onCreateList,
  onViewAll,
}: CustomListsQuickStripProps) {
  if (lists.length === 0) return null;

  return (
    <section aria-label="Mina listor" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-[#E9A23B] flex-shrink-0" />
          <h2 className="text-sm sm:text-base font-bold text-[#ECE9E3] tracking-tight truncate">
            Mina listor
          </h2>
          <span className="px-1.5 py-0.5 rounded-md bg-[#1E2531] border border-[#2B3443] text-[10px] font-bold text-[#8D97A8]">
            {lists.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={onCreateList}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#171C25] hover:bg-[#1E2531] border border-[#2B3443] hover:border-[#E9A23B]/50 text-[11px] font-semibold text-[#ECE9E3] transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3 text-[#E9A23B]" />
            <span>Ny lista</span>
          </button>
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#E9A23B] hover:text-[#F2B04E] transition-colors cursor-pointer"
          >
            <span>Visa alla</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5 scrollbar-none">
        {lists.map((list) => (
          <Link
            key={list.id}
            href={`/library/lists/${list.id}`}
            className="group w-56 sm:w-60 flex-shrink-0 rounded-2xl bg-[#171C25] border border-[#2B3443] hover:border-[#E9A23B]/60 p-2.5 flex items-center gap-3 transition-all shadow-sm"
          >
            <CustomListCover list={list} variant="mini" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#ECE9E3] group-hover:text-[#E9A23B] truncate transition-colors">
                {list.title}
              </p>
              <div className="flex items-center gap-1.5 mt-1 text-[10px]">
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-semibold border ${
                    list.is_ranked
                      ? 'bg-[#E9A23B]/12 text-[#E9A23B] border-[#E9A23B]/30'
                      : 'bg-[#6FA98A]/12 text-[#6FA98A] border-[#6FA98A]/30'
                  }`}
                >
                  {list.is_ranked ? (
                    <Trophy className="w-2.5 h-2.5" />
                  ) : (
                    <Layers className="w-2.5 h-2.5" />
                  )}
                  <span>{list.is_ranked ? 'Topp' : 'Samling'}</span>
                </span>
                <span className="text-[#8D97A8] truncate">
                  {list.items.length} {list.items.length === 1 ? 'titel' : 'titlar'}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

interface CustomListsGalleryProps {
  lists: CustomList[];
  libraryItems: UserMediaRecord[];
  onCreateList: (preset?: CustomListPreset) => void;
  onEditList: (list: CustomList) => void;
}

type GalleryFilter = 'all' | 'ranked' | 'collection';

export function CustomListsGallery({
  lists,
  libraryItems,
  onCreateList,
  onEditList,
}: CustomListsGalleryProps) {
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [query, setQuery] = useState('');

  const userMediaMap = useMemo(() => {
    const map = new Map<string, UserMediaRecord>();
    for (const item of libraryItems) {
      map.set(`${item.media_type}-${item.tmdb_id}`, item);
    }
    return map;
  }, [libraryItems]);

  const counts = useMemo(
    () => ({
      all: lists.length,
      ranked: lists.filter((l) => l.is_ranked).length,
      collection: lists.filter((l) => !l.is_ranked).length,
    }),
    [lists]
  );

  const filteredLists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lists.filter((list) => {
      if (filter === 'ranked' && !list.is_ranked) return false;
      if (filter === 'collection' && list.is_ranked) return false;
      if (
        q &&
        !list.title.toLowerCase().includes(q) &&
        !(list.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [lists, filter, query]);

  if (lists.length === 0) {
    return (
      <div className="space-y-6">
        <div className="py-10 sm:py-14 px-5 rounded-3xl border border-dashed border-[#2B3443] bg-[#171C25]/50 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E9A23B]/15 border border-[#E9A23B]/30 text-[#E9A23B] mx-auto flex items-center justify-center shadow-inner">
            <Layers className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-lg sm:text-xl font-black text-[#ECE9E3] tracking-tight">
              Skapa dina egna listor & topplistor
            </h3>
            <p className="text-xs sm:text-sm text-[#8D97A8] leading-relaxed">
              Samla favoriter efter tema, eller slå på rangordning för att bygga en egen topplista. Enkelt att ändra när som helst.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onCreateList()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs sm:text-sm font-bold shadow-lg shadow-[#E9A23B]/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Skapa egen lista</span>
          </button>
        </div>

        {/* Starter templates */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8D97A8] uppercase tracking-wider px-1">
            <Sparkles className="w-3.5 h-3.5 text-[#E9A23B]" />
            <span>Kom igång på ett klick</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {STARTER_LIST_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => onCreateList(preset)}
                className="group p-4 rounded-2xl bg-[#171C25] border border-[#2B3443] hover:border-[#E9A23B]/60 hover:bg-[#1E2531]/80 text-left transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        preset.is_ranked
                          ? 'bg-[#E9A23B]/15 text-[#E9A23B] border-[#E9A23B]/35'
                          : 'bg-[#6FA98A]/15 text-[#6FA98A] border-[#6FA98A]/35'
                      }`}
                    >
                      {preset.is_ranked ? (
                        <Trophy className="w-3 h-3" />
                      ) : (
                        <Layers className="w-3 h-3" />
                      )}
                      <span>{preset.is_ranked ? 'Topplista' : 'Samling'}</span>
                    </span>
                    <Plus className="w-4 h-4 text-[#8D97A8] group-hover:text-[#E9A23B] transition-colors" />
                  </div>
                  <p className="text-sm font-bold text-[#ECE9E3] group-hover:text-[#E9A23B] transition-colors">
                    {preset.title}
                  </p>
                  {preset.description && (
                    <p className="text-xs text-[#8D97A8] leading-snug">
                      {preset.description}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Alla', count: counts.all },
              { id: 'ranked', label: 'Topplistor', count: counts.ranked },
              { id: 'collection', label: 'Samlingar', count: counts.collection },
            ] as const
          ).map((item) => {
            const isSelected = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] font-bold shadow-sm'
                    : 'bg-[#171C25] text-[#9EA8B6] border-[#2B3443] hover:text-[#ECE9E3]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                    isSelected
                      ? 'bg-[#0F1218]/20 text-[#0F1218] font-black'
                      : 'bg-[#1E2531] text-[#8D97A8]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {lists.length > 3 && (
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-[#8D97A8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Sök lista..."
                style={{ fontSize: '16px' }}
                className="w-full sm:w-48 bg-[#171C25] border border-[#2B3443] focus:border-[#E9A23B] rounded-xl pl-8 pr-7 py-1.5 text-xs text-[#ECE9E3] placeholder-[#8D97A8]/70 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8D97A8] hover:text-[#ECE9E3] cursor-pointer"
                  aria-label="Rensa sök"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onCreateList()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold shadow-md shadow-[#E9A23B]/20 transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Skapa ny lista</span>
          </button>
        </div>
      </div>

      {/* Grid of list cards */}
      {filteredLists.length === 0 ? (
        <div className="py-14 text-center border border-dashed border-[#2B3443] rounded-3xl bg-[#171C25]/40 px-4">
          <p className="text-sm font-bold text-[#ECE9E3]">
            Inga listor matchade filtret
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setQuery('');
            }}
            className="mt-3 px-4 py-1.5 rounded-xl bg-[#1E2531] hover:bg-[#2B3443] border border-[#2B3443] text-xs font-semibold text-[#ECE9E3] cursor-pointer"
          >
            Visa alla listor
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredLists.map((list) => {
            const metrics = getListMetrics(list, userMediaMap);
            return (
              <div
                key={list.id}
                className="group relative flex flex-col bg-[#171C25] rounded-2xl border border-[#2B3443] hover:border-[#E9A23B]/60 overflow-hidden transition-all shadow-sm hover:shadow-xl hover:shadow-black/40"
              >
                <Link
                  href={`/library/lists/${list.id}`}
                  className="relative block overflow-hidden"
                >
                  <CustomListCover list={list} variant="card" />

                  {/* Top-left mode pill */}
                  <span
                    className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-md border shadow-md ${
                      list.is_ranked
                        ? 'bg-[#0F1218]/85 text-[#E9A23B] border-[#E9A23B]/50'
                        : 'bg-[#0F1218]/85 text-[#6FA98A] border-[#6FA98A]/50'
                    }`}
                  >
                    {list.is_ranked ? (
                      <Trophy className="w-3 h-3" />
                    ) : (
                      <Layers className="w-3 h-3" />
                    )}
                    <span>{list.is_ranked ? 'Topplista' : 'Samling'}</span>
                  </span>

                  {/* Top-right item count pill */}
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#0F1218]/85 backdrop-blur-md border border-[#2B3443] text-[10px] font-bold text-[#ECE9E3] shadow-md">
                    {metrics.total} {metrics.total === 1 ? 'titel' : 'titlar'}
                  </span>
                </Link>

                <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/library/lists/${list.id}`}
                        className="text-sm sm:text-base font-black text-[#ECE9E3] group-hover:text-[#E9A23B] transition-colors line-clamp-1 leading-snug"
                      >
                        {list.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => onEditList(list)}
                        title="Redigera lista"
                        aria-label={`Redigera ${list.title}`}
                        className="p-1.5 -mt-1 -mr-1 rounded-lg text-[#8D97A8] hover:text-[#ECE9E3] hover:bg-[#1E2531] transition-colors flex-shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {list.description && (
                      <p className="text-xs text-[#8D97A8] line-clamp-2 leading-relaxed">
                        {list.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[#2B3443]/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8D97A8]">
                    <span>{formatBreakdown(metrics.movies, metrics.tv)}</span>
                    <div className="flex items-center gap-2.5">
                      {metrics.total > 0 && metrics.watched > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#6FA98A] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {metrics.watched}/{metrics.total} sedda
                          </span>
                        </span>
                      )}
                      {metrics.avgRating !== null && (
                        <span className="inline-flex items-center gap-0.5 text-[#E9A23B] font-semibold">
                          <Star className="w-3 h-3 fill-[#E9A23B]" />
                          <span>{metrics.avgRating.toFixed(1)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Trailing create card */}
          <button
            type="button"
            onClick={() => onCreateList()}
            className="min-h-[210px] rounded-2xl border border-dashed border-[#2B3443] hover:border-[#E9A23B]/60 bg-[#171C25]/40 hover:bg-[#1E2531]/60 flex flex-col items-center justify-center gap-2.5 p-6 text-center transition-all cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#1E2531] group-hover:bg-[#E9A23B]/15 border border-[#2B3443] group-hover:border-[#E9A23B]/40 text-[#8D97A8] group-hover:text-[#E9A23B] flex items-center justify-center transition-all">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#ECE9E3] group-hover:text-[#E9A23B] transition-colors">
                Skapa ny lista
              </p>
              <p className="text-[11px] text-[#8D97A8] mt-0.5">
                Topplista eller samling
              </p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
