'use client';

import React, { useState, useEffect, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Search,
  Plus,
  Check,
  Bookmark,
  Star,
  Loader2,
  Film,
  Tv,
  Globe,
} from 'lucide-react';
import {
  CustomList,
  CustomListMediaInput,
  MediaItem,
  MediaType,
  UserMediaRecord,
  WatchStatus,
} from '@/lib/types';
import { getImageUrl, searchMultiLive } from '@/lib/tmdb';
import {
  getCustomListItemKey,
  toggleItemInCustomList,
} from '@/lib/customLists';

interface AddTitlesToListModalProps {
  isOpen: boolean;
  onClose: () => void;
  list: CustomList;
  libraryItems: UserMediaRecord[];
  initialTab?: 'library' | 'search';
}

type LibraryStatusFilter = 'all' | 'completed' | 'watching' | 'watchlist';
type LibrarySortOption = 'updated' | 'rating' | 'title';

const emptySubscribe = () => () => {};

function getStatusLabel(status: WatchStatus): string {
  if (status === 'completed') return 'Har sett';
  if (status === 'watching') return 'Tittar på';
  if (status === 'watchlist') return 'Vill se';
  return 'Sett delvis';
}

function AddTitlesToListModalInner({
  list,
  libraryItems,
  initialTab = 'library',
  onClose,
}: {
  list: CustomList;
  libraryItems: UserMediaRecord[];
  initialTab: 'library' | 'search';
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'library' | 'search'>(initialTab);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MediaType>('all');
  const [statusFilter, setStatusFilter] = useState<LibraryStatusFilter>('all');
  const [sortBy, setSortBy] = useState<LibrarySortOption>('updated');

  const [tmdbQuery, setTmdbQuery] = useState('');
  const [tmdbResults, setTmdbResults] = useState<MediaItem[]>([]);
  const [isSearchingTmdb, setIsSearchingTmdb] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const itemPositionMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of list.items) {
      map.set(getCustomListItemKey(entry.tmdb_id, entry.media_type), entry.position);
    }
    return map;
  }, [list.items]);

  // Debounced TMDb search
  useEffect(() => {
    if (activeTab !== 'search') return;
    const trimmed = tmdbQuery.trim();
    if (!trimmed) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingTmdb(true);
      try {
        const res = await searchMultiLive(trimmed);
        if (!cancelled) {
          setTmdbResults(res.titles);
        }
      } catch (err) {
        console.error('TMDb search error in AddTitlesToListModal:', err);
        if (!cancelled) {
          setTmdbResults([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearchingTmdb(false);
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTab, tmdbQuery]);

  const filteredLibraryItems = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    const filtered = libraryItems.filter((item) => {
      if (typeFilter !== 'all' && item.media_type !== typeFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'rating') {
        return (b.user_rating || 0) - (a.user_rating || 0);
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title, 'sv');
      }
      return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
    });
  }, [libraryItems, libraryQuery, typeFilter, statusFilter, sortBy]);

  const handleToggle = async (input: CustomListMediaInput) => {
    const key = getCustomListItemKey(input.tmdb_id, input.media_type);
    setTogglingKey(key);
    try {
      await toggleItemInCustomList(list.id, input);
    } finally {
      setTogglingKey(null);
    }
  };

  const visibleTmdbResults = tmdbQuery.trim() ? tmdbResults : [];

  return (
    <div
      className="fixed inset-0 z-[10000] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-titles-modal-title"
    >
      <div
        className="w-full h-[92dvh] sm:h-[85vh] sm:max-w-2xl bg-[#171C25] border border-[#2B3443] rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-200 flex flex-col text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#2B3443]">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-[#E9A23B] uppercase tracking-wider block">
              Lägg till titlar
            </span>
            <h2
              id="add-titles-modal-title"
              className="text-base sm:text-lg font-black text-[#ECE9E3] truncate mt-0.5"
            >
              {list.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Stäng"
            className="w-8 h-8 rounded-full bg-[#1E2531] text-[#8D97A8] hover:text-[#ECE9E3] border border-[#2B3443] flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1.5 bg-[#0F1218] p-1 rounded-xl border border-[#2B3443] mt-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'library'
                ? 'bg-[#E9A23B] text-[#0F1218] shadow-sm'
                : 'text-[#8D97A8] hover:text-[#ECE9E3]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Mitt bibliotek ({libraryItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'search'
                ? 'bg-[#E9A23B] text-[#0F1218] shadow-sm'
                : 'text-[#8D97A8] hover:text-[#ECE9E3]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Sök på TMDb</span>
          </button>
        </div>

        {/* Controls per Tab */}
        {activeTab === 'library' ? (
          <div className="mt-3 space-y-2">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#8D97A8] absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Sök bland dina sparade titlar..."
                style={{ fontSize: '16px' }}
                className="w-full bg-[#0F1218] border border-[#2B3443] focus:border-[#E9A23B] rounded-xl pl-9 pr-8 py-2 text-xs text-[#ECE9E3] placeholder-[#8D97A8]/70 focus:outline-none"
              />
              {libraryQuery && (
                <button
                  type="button"
                  onClick={() => setLibraryQuery('')}
                  className="absolute right-2.5 text-[#8D97A8] hover:text-[#ECE9E3] cursor-pointer"
                  aria-label="Rensa sök"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'all', label: 'Alla' },
                    { id: 'movie', label: 'Filmer' },
                    { id: 'tv', label: 'Serier' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors cursor-pointer ${
                      typeFilter === opt.id
                        ? 'bg-[#E9A23B]/20 text-[#E9A23B] border-[#E9A23B]/50'
                        : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}

                <span className="w-px h-4 bg-[#2B3443] mx-0.5 hidden sm:inline-block" />

                {(
                  [
                    { id: 'all', label: 'Alla statusar' },
                    { id: 'completed', label: 'Har sett' },
                    { id: 'watching', label: 'Tittar på' },
                    { id: 'watchlist', label: 'Vill se' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors cursor-pointer ${
                      statusFilter === opt.id
                        ? 'bg-[#6FA98A]/20 text-[#6FA98A] border-[#6FA98A]/50'
                        : 'bg-[#0F1218]/60 text-[#8D97A8] border-[#2B3443] hover:text-[#ECE9E3]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LibrarySortOption)}
                className="bg-[#0F1218] border border-[#2B3443] rounded-lg px-2 py-1 text-[11px] text-[#ECE9E3] focus:outline-none focus:border-[#E9A23B] cursor-pointer"
              >
                <option value="updated">Senast ändrad</option>
                <option value="rating">Högst betyg</option>
                <option value="title">Titel (A–Ö)</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="mt-3 relative flex items-center">
            <Search className="w-4 h-4 text-[#E9A23B] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={tmdbQuery}
              onChange={(e) => setTmdbQuery(e.target.value)}
              placeholder="Sök valfri film eller serie på TMDb..."
              autoFocus
              style={{ fontSize: '16px' }}
              className="w-full bg-[#0F1218] border border-[#2B3443] focus:border-[#E9A23B] rounded-xl pl-9 pr-8 py-2.5 text-xs text-[#ECE9E3] placeholder-[#8D97A8]/70 focus:outline-none"
            />
            {tmdbQuery && (
              <button
                type="button"
                onClick={() => {
                  setTmdbQuery('');
                  setTmdbResults([]);
                }}
                className="absolute right-2.5 text-[#8D97A8] hover:text-[#ECE9E3] cursor-pointer"
                aria-label="Rensa sök"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Results list */}
        <div className="flex-1 overflow-y-auto mt-3 space-y-1.5 pr-1">
          {activeTab === 'library' ? (
            filteredLibraryItems.length === 0 ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-[#2B3443] rounded-2xl bg-[#0F1218]/40 px-4">
                <Bookmark className="w-8 h-8 text-[#8D97A8] mx-auto" />
                <p className="text-xs font-bold text-[#ECE9E3]">
                  {libraryItems.length === 0
                    ? 'Ditt bibliotek är tomt ännu'
                    : 'Inga titlar matchade filtret'}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('search')}
                  className="inline-flex items-center gap-1.5 mt-2 px-3.5 py-1.5 rounded-xl bg-[#E9A23B] text-[#0F1218] text-xs font-bold cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Sök på TMDb istället</span>
                </button>
              </div>
            ) : (
              filteredLibraryItems.map((item) => {
                const key = getCustomListItemKey(item.tmdb_id, item.media_type);
                const position = itemPositionMap.get(key);
                const isAdded = position !== undefined;
                const payload: CustomListMediaInput = {
                  tmdb_id: item.tmdb_id,
                  media_type: item.media_type,
                  title: item.title,
                  poster_path: item.poster_path,
                  backdrop_path: item.backdrop_path,
                };

                return (
                  <div
                    key={`lib-add-${key}`}
                    className={`p-2 sm:p-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                      isAdded
                        ? 'bg-[#E9A23B]/8 border-[#E9A23B]/45'
                        : 'bg-[#0F1218]/50 border-[#2B3443]/80 hover:bg-[#1E2531]/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={getImageUrl(item.poster_path, 'w300')}
                        alt={item.title}
                        loading="lazy"
                        className="w-9 sm:w-10 aspect-[2/3] rounded-lg object-cover bg-[#0F1218] border border-[#2B3443] flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#ECE9E3] truncate">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#8D97A8]">
                          <span className="inline-flex items-center gap-1">
                            {item.media_type === 'movie' ? (
                              <Film className="w-3 h-3 text-[#E9A23B]" />
                            ) : (
                              <Tv className="w-3 h-3 text-[#6FA98A]" />
                            )}
                            {item.media_type === 'movie' ? 'Film' : 'Serie'}
                          </span>
                          <span>· {getStatusLabel(item.status)}</span>
                          {item.user_rating && (
                            <span className="inline-flex items-center gap-0.5 text-[#E9A23B] font-semibold">
                              <Star className="w-3 h-3 fill-[#E9A23B]" />
                              {item.user_rating}/10
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={togglingKey === key}
                      onClick={() => handleToggle(payload)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold flex-shrink-0 border transition-all cursor-pointer ${
                        isAdded
                          ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] hover:bg-[#F2B04E]'
                          : 'bg-[#1E2531] text-[#ECE9E3] border-[#2B3443] hover:border-[#E9A23B]/60 hover:text-[#E9A23B]'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                          <span>{list.is_ranked ? `#${position + 1}` : 'Tillagd'}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Lägg till</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )
          ) : !tmdbQuery.trim() ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-[#2B3443] rounded-2xl bg-[#0F1218]/40 px-4">
              <Search className="w-8 h-8 text-[#8D97A8] mx-auto" />
              <p className="text-xs font-bold text-[#ECE9E3]">
                Sök efter filmer eller TV-serier
              </p>
              <p className="text-[11px] text-[#8D97A8] max-w-xs mx-auto">
                Du kan lägga till vilken titel som helst även om den inte finns i ditt bibliotek än.
              </p>
            </div>
          ) : isSearchingTmdb ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#8D97A8]">
              <Loader2 className="w-4 h-4 animate-spin text-[#E9A23B]" />
              <span>Söker på TMDb...</span>
            </div>
          ) : visibleTmdbResults.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8D97A8]">
              Inga resultat för &quot;{tmdbQuery}&quot;.
            </div>
          ) : (
            visibleTmdbResults.map((item) => {
              const key = getCustomListItemKey(item.id, item.media_type);
              const position = itemPositionMap.get(key);
              const isAdded = position !== undefined;
              const releaseYear =
                item.release_date?.slice(0, 4) ||
                item.first_air_date?.slice(0, 4) ||
                null;
              const showOriginal =
                Boolean(item.original_title) &&
                item.original_title!.toLowerCase() !== item.title.toLowerCase();

              const payload: CustomListMediaInput = {
                tmdb_id: item.id,
                media_type: item.media_type,
                title: item.title,
                poster_path: item.poster_path,
                backdrop_path: item.backdrop_path,
                release_year: releaseYear,
              };

              return (
                <div
                  key={`tmdb-add-${key}`}
                  className={`p-2 sm:p-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                    isAdded
                      ? 'bg-[#E9A23B]/8 border-[#E9A23B]/45'
                      : 'bg-[#0F1218]/50 border-[#2B3443]/80 hover:bg-[#1E2531]/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={getImageUrl(item.poster_path, 'w300')}
                      alt={item.title}
                      loading="lazy"
                      className="w-9 sm:w-10 aspect-[2/3] rounded-lg object-cover bg-[#0F1218] border border-[#2B3443] flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#ECE9E3] truncate">
                        {item.title}
                      </p>
                      {showOriginal && (
                        <p className="text-[11px] text-[#8D97A8] italic truncate">
                          {item.original_title}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#8D97A8]">
                        <span className="inline-flex items-center gap-1">
                          {item.media_type === 'movie' ? (
                            <Film className="w-3 h-3 text-[#E9A23B]" />
                          ) : (
                            <Tv className="w-3 h-3 text-[#6FA98A]" />
                          )}
                          {item.media_type === 'movie' ? 'Film' : 'Serie'}
                        </span>
                        {releaseYear && <span>· {releaseYear}</span>}
                        {item.vote_average > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#E9A23B] font-semibold">
                            <Star className="w-3 h-3 fill-[#E9A23B]" />
                            {item.vote_average.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={togglingKey === key}
                    onClick={() => handleToggle(payload)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold flex-shrink-0 border transition-all cursor-pointer ${
                      isAdded
                        ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] hover:bg-[#F2B04E]'
                        : 'bg-[#1E2531] text-[#ECE9E3] border-[#2B3443] hover:border-[#E9A23B]/60 hover:text-[#E9A23B]'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>{list.is_ranked ? `#${position + 1}` : 'Tillagd'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Lägg till</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-3.5 mt-2 border-t border-[#2B3443] flex items-center justify-between gap-3">
          <span className="text-xs text-[#8D97A8]">
            <strong className="text-[#ECE9E3]">{list.items.length}</strong>{' '}
            {list.items.length === 1 ? 'titel' : 'titlar'} i listan
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] shadow-md shadow-[#E9A23B]/20 transition-all cursor-pointer"
          >
            Klar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AddTitlesToListModal({
  isOpen,
  onClose,
  list,
  libraryItems,
  initialTab = 'library',
}: AddTitlesToListModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AddTitlesToListModalInner
      key={`${list.id}-${initialTab}`}
      list={list}
      libraryItems={libraryItems}
      initialTab={initialTab}
      onClose={onClose}
    />,
    document.body
  );
}
