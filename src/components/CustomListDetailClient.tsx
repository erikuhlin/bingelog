'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Trophy,
  Layers,
  Plus,
  Pencil,
  GripVertical,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  List as ListIcon,
  Star,
  CheckCircle2,
  Check,
  Trash2,
  RotateCcw,
  X,
  MessageSquare,
  Globe,
  Bookmark,
  Film,
  Tv,
  ArrowUpDown,
} from 'lucide-react';
import {
  CustomListItem,
  LibraryProviderInfo,
  MediaType,
  UserMediaRecord,
} from '@/lib/types';
import { getBackdropUrl, getImageUrl } from '@/lib/tmdb';
import { getUserMediaList } from '@/lib/storage';
import { useUserProviders } from '@/context/UserProvidersContext';
import { getItemAvailability, ItemAvailabilityResult } from '@/lib/streamingServices';
import {
  getCachedLibraryProviders,
  mergeCachedLibraryProviders,
} from '@/lib/scrollRestoration';
import {
  addItemToCustomList,
  getCustomListItemKey,
  removeItemFromCustomList,
  reorderCustomListItems,
  updateCustomList,
  updateCustomListItemNote,
} from '@/lib/customLists';
import { useCustomLists } from '@/lib/useCustomLists';
import { RankBadge } from './CustomListCover';
import CustomListFormModal from './CustomListFormModal';
import AddTitlesToListModal from './AddTitlesToListModal';

type SortOption = 'position' | 'added' | 'rating' | 'title';
type ViewMode = 'grid' | 'list';

interface UndoRemovalState {
  item: CustomListItem;
  originalPosition: number;
}

export default function CustomListDetailClient({ listId }: { listId: string }) {
  const router = useRouter();
  const { lists, isLoaded } = useCustomLists();
  const { activeProviderIds, isLoaded: providersLoaded } = useUserProviders();

  const list = useMemo(
    () => lists.find((entry) => entry.id === listId) || null,
    [lists, listId]
  );

  const [libraryItems, setLibraryItems] = useState<UserMediaRecord[]>([]);
  const [providersMap, setProvidersMap] = useState<Record<string, LibraryProviderInfo>>(() =>
    getCachedLibraryProviders()
  );

  const [typeFilter, setTypeFilter] = useState<'all' | MediaType>('all');
  const [watchableOnly, setWatchableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('position');
  const [viewModeOverride, setViewModeOverride] = useState<ViewMode | null>(null);
  const [reorderMode, setReorderMode] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalTab, setAddModalTab] = useState<'library' | 'search'>('library');
  const [togglingRank, setTogglingRank] = useState(false);

  // Drag & drop state
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);

  // Inline note editing state
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Undo removal toast
  const [undoToast, setUndoToast] = useState<UndoRemovalState | null>(null);
  const undoTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load library records for cross-referenced rating/status stats
  useEffect(() => {
    let active = true;
    const loadLibrary = async () => {
      const data = await getUserMediaList();
      if (active) {
        setLibraryItems(data);
      }
    };
    loadLibrary();
    const handleStorage = () => loadLibrary();
    window.addEventListener('bingelog_storage_changed', handleStorage);
    return () => {
      active = false;
      window.removeEventListener('bingelog_storage_changed', handleStorage);
    };
  }, []);

  // Fetch watch providers for items in this list
  const listItemFingerprint = useMemo(
    () =>
      list
        ? list.items.map((i) => getCustomListItemKey(i.tmdb_id, i.media_type)).join(',')
        : '',
    [list]
  );

  useEffect(() => {
    if (!list || list.items.length === 0) return;
    const cached = getCachedLibraryProviders();
    const missing = list.items.filter(
      (item) => !cached[getCustomListItemKey(item.tmdb_id, item.media_type)]
    );
    if (missing.length === 0) return;

    let cancelled = false;
    (async () => {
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
          if (res.ok && !cancelled) {
            const json = (await res.json()) as {
              results?: Record<string, LibraryProviderInfo>;
            };
            const results = json.results || {};
            mergeCachedLibraryProviders(results);
            setProvidersMap((prev) => ({ ...prev, ...results }));
          }
        }
      } catch (err) {
        console.warn('Could not fetch watch providers for custom list:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listItemFingerprint]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const userMediaMap = useMemo(() => {
    const map = new Map<string, UserMediaRecord>();
    for (const item of libraryItems) {
      map.set(getCustomListItemKey(item.tmdb_id, item.media_type), item);
    }
    return map;
  }, [libraryItems]);

  const availabilityByKey = useMemo(() => {
    const map = new Map<string, ItemAvailabilityResult>();
    if (!list) return map;
    for (const item of list.items) {
      const key = getCustomListItemKey(item.tmdb_id, item.media_type);
      map.set(key, getItemAvailability(providersMap[key], activeProviderIds));
    }
    return map;
  }, [list, providersMap, activeProviderIds]);

  const stats = useMemo(() => {
    if (!list) {
      return { total: 0, movies: 0, tv: 0, watched: 0, avgRating: null as number | null, watchable: 0 };
    }
    let movies = 0;
    let tv = 0;
    let watched = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    let watchable = 0;

    for (const item of list.items) {
      if (item.media_type === 'movie') movies += 1;
      else tv += 1;
      const key = getCustomListItemKey(item.tmdb_id, item.media_type);
      const record = userMediaMap.get(key);
      if (record?.status === 'completed') watched += 1;
      if (typeof record?.user_rating === 'number' && record.user_rating > 0) {
        ratingSum += record.user_rating;
        ratingCount += 1;
      }
      if (
        providersLoaded &&
        activeProviderIds.length > 0 &&
        availabilityByKey.get(key)?.category === 'watchable'
      ) {
        watchable += 1;
      }
    }

    return {
      total: list.items.length,
      movies,
      tv,
      watched,
      avgRating: ratingCount > 0 ? ratingSum / ratingCount : null,
      watchable,
    };
  }, [list, userMediaMap, providersLoaded, activeProviderIds, availabilityByKey]);

  const displayedItems = useMemo(() => {
    if (!list) return [];
    const filtered = list.items.filter((item) => {
      if (typeFilter !== 'all' && item.media_type !== typeFilter) return false;
      if (watchableOnly && providersLoaded && activeProviderIds.length > 0) {
        const key = getCustomListItemKey(item.tmdb_id, item.media_type);
        if (availabilityByKey.get(key)?.category !== 'watchable') return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === 'position') {
      sorted.sort((a, b) => a.position - b.position);
    } else if (sortBy === 'added') {
      sorted.sort(
        (a, b) =>
          new Date(b.added_at || 0).getTime() - new Date(a.added_at || 0).getTime()
      );
    } else if (sortBy === 'rating') {
      sorted.sort((a, b) => {
        const ra = userMediaMap.get(getCustomListItemKey(a.tmdb_id, a.media_type))?.user_rating || 0;
        const rb = userMediaMap.get(getCustomListItemKey(b.tmdb_id, b.media_type))?.user_rating || 0;
        if (rb !== ra) return rb - ra;
        return a.position - b.position;
      });
    } else if (sortBy === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title, 'sv'));
    }
    return sorted;
  }, [list, typeFilter, watchableOnly, providersLoaded, activeProviderIds, availabilityByKey, sortBy, userMediaMap]);

  if (!isLoaded) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-[#8D97A8]">
        <div className="w-8 h-8 border-2 border-[#E9A23B] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium">Laddar lista...</p>
      </div>
    );
  }

  if (!list) {
    return (
      <div className="max-w-lg mx-auto py-16 px-4 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#171C25] border border-[#2B3443] text-[#8D97A8] mx-auto flex items-center justify-center">
          <Layers className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-black text-[#ECE9E3]">Listan hittades inte</h1>
        <p className="text-xs sm:text-sm text-[#8D97A8]">
          Den kan ha tagits bort eller tillhöra ett annat konto.
        </p>
        <Link
          href="/library?tab=lists"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Tillbaka till mina listor</span>
        </Link>
      </div>
    );
  }

  const effectiveViewMode: ViewMode =
    reorderMode ? 'list' : viewModeOverride ?? (list.is_ranked ? 'list' : 'grid');

  const canReorder =
    typeFilter === 'all' && !watchableOnly && sortBy === 'position';

  const heroItem =
    list.items.find((i) => i.backdrop_path) || list.items.find((i) => i.poster_path) || null;

  const handleToggleRanking = async () => {
    setTogglingRank(true);
    try {
      await updateCustomList(list.id, { is_ranked: !list.is_ranked });
      if (list.is_ranked && sortBy === 'position') {
        setSortBy('position');
      }
    } finally {
      setTogglingRank(false);
    }
  };

  const handleMoveItem = async (fromIndex: number, toIndex: number) => {
    if (!canReorder) return;
    if (toIndex < 0 || toIndex >= list.items.length || fromIndex === toIndex) return;
    const keys = list.items.map((item) => getCustomListItemKey(item.tmdb_id, item.media_type));
    const [moved] = keys.splice(fromIndex, 1);
    keys.splice(toIndex, 0, moved);
    await reorderCustomListItems(list.id, keys);
  };

  const handleDropOnKey = async (targetKey: string) => {
    if (!canReorder || !draggedKey || draggedKey === targetKey) {
      setDraggedKey(null);
      setDropTargetKey(null);
      return;
    }
    const keys = list.items.map((item) => getCustomListItemKey(item.tmdb_id, item.media_type));
    const fromIdx = keys.indexOf(draggedKey);
    const toIdx = keys.indexOf(targetKey);
    setDraggedKey(null);
    setDropTargetKey(null);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const [moved] = keys.splice(fromIdx, 1);
    keys.splice(toIdx, 0, moved);
    await reorderCustomListItems(list.id, keys);
  };

  const handleRemoveItem = async (item: CustomListItem) => {
    const { removedItem } = await removeItemFromCustomList(
      list.id,
      item.tmdb_id,
      item.media_type
    );
    if (removedItem) {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      setUndoToast({
        item: removedItem,
        originalPosition: removedItem.position,
      });
      undoTimerRef.current = setTimeout(() => {
        setUndoToast(null);
      }, 5000);
    }
  };

  const handleUndoRemove = async () => {
    if (!undoToast) return;
    const { item, originalPosition } = undoToast;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoToast(null);
    await addItemToCustomList(
      list.id,
      {
        tmdb_id: item.tmdb_id,
        media_type: item.media_type,
        title: item.title,
        poster_path: item.poster_path,
        backdrop_path: item.backdrop_path,
        release_year: item.release_year,
        note: item.note,
      },
      originalPosition
    );
  };

  const handleSaveNote = async (item: CustomListItem) => {
    const key = getCustomListItemKey(item.tmdb_id, item.media_type);
    await updateCustomListItemNote(
      list.id,
      item.tmdb_id,
      item.media_type,
      noteDraft.trim() || null
    );
    if (editingNoteKey === key) {
      setEditingNoteKey(null);
      setNoteDraft('');
    }
  };

  const openAddModal = (tab: 'library' | 'search') => {
    setAddModalTab(tab);
    setAddModalOpen(true);
  };

  const breakdownText = [
    stats.movies > 0 ? `${stats.movies} ${stats.movies === 1 ? 'film' : 'filmer'}` : null,
    stats.tv > 0 ? `${stats.tv} ${stats.tv === 1 ? 'serie' : 'serier'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-6 pb-20">
      {/* Hero Header */}
      <div className="relative rounded-3xl overflow-hidden border border-[#2B3443] bg-[#171C25] shadow-2xl">
        {heroItem && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <img
              src={
                heroItem.backdrop_path
                  ? getBackdropUrl(heroItem.backdrop_path, 'w1280')
                  : getImageUrl(heroItem.poster_path, 'w500')
              }
              alt=""
              className="w-full h-full object-cover opacity-25 blur-sm scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#171C25] via-[#171C25]/80 to-[#0F1218]/65" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#171C25]/95 via-[#171C25]/70 to-[#171C25]/40" />
          </div>
        )}

        <div className="relative z-10 p-5 sm:p-7 space-y-5">
          {/* Top row: Back link + Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <Link
              href="/library?tab=lists"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F1218]/75 hover:bg-[#0F1218] backdrop-blur-md text-xs font-semibold text-[#ECE9E3]/90 hover:text-[#ECE9E3] border border-[#2B3443] hover:border-[#E9A23B]/50 transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Tillbaka till mina listor</span>
            </Link>

            <button
              type="button"
              disabled={togglingRank}
              onClick={handleToggleRanking}
              title="Klicka för att växla mellan rangordnad topplista och fri samling"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border backdrop-blur-md transition-all cursor-pointer ${
                list.is_ranked
                  ? 'bg-[#E9A23B]/20 text-[#E9A23B] border-[#E9A23B]/50 hover:bg-[#E9A23B]/30'
                  : 'bg-[#6FA98A]/15 text-[#6FA98A] border-[#6FA98A]/45 hover:bg-[#6FA98A]/25'
              }`}
            >
              {list.is_ranked ? (
                <Trophy className="w-3.5 h-3.5" />
              ) : (
                <Layers className="w-3.5 h-3.5" />
              )}
              <span>
                {list.is_ranked ? 'Topplista (Rangordnad)' : 'Samling'}
              </span>
              <ArrowUpDown className="w-3 h-3 opacity-75 ml-0.5" />
            </button>
          </div>

          {/* Title + Actions */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl min-w-0">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#ECE9E3] tracking-tight leading-tight">
                {list.title}
              </h1>
              {list.description && (
                <p className="text-xs sm:text-sm text-[#C7CDD6] leading-relaxed">
                  {list.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => openAddModal('library')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold shadow-lg shadow-[#E9A23B]/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Lägg till titlar</span>
              </button>
              <button
                type="button"
                onClick={() => setEditModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0F1218]/80 hover:bg-[#1E2531] text-[#ECE9E3] border border-[#2B3443] text-xs font-semibold transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Redigera</span>
              </button>
            </div>
          </div>

          {/* Stats pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0F1218]/75 border border-[#2B3443] text-[#ECE9E3] font-bold">
              {stats.total} {stats.total === 1 ? 'titel' : 'titlar'}
            </span>
            {breakdownText && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0F1218]/75 border border-[#2B3443] text-[#9EA8B6]">
                {breakdownText}
              </span>
            )}
            {stats.total > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0F1218]/75 border border-[#2B3443] text-[#6FA98A] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {stats.watched}/{stats.total} sedda
                </span>
              </span>
            )}
            {stats.avgRating !== null && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#0F1218]/75 border border-[#2B3443] text-[#E9A23B] font-bold">
                <Star className="w-3.5 h-3.5 fill-[#E9A23B]" />
                <span>{stats.avgRating.toFixed(1)} snittbetyg</span>
              </span>
            )}
            {providersLoaded && activeProviderIds.length > 0 && stats.watchable > 0 && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#6FA98A]/15 border border-[#6FA98A]/35 text-[#6FA98A] font-semibold">
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{stats.watchable} kan ses nu</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Empty List State */}
      {list.items.length === 0 ? (
        <div className="py-16 px-5 rounded-3xl border border-dashed border-[#2B3443] bg-[#171C25]/40 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1E2531] border border-[#2B3443] text-[#E9A23B] mx-auto flex items-center justify-center">
            {list.is_ranked ? (
              <Trophy className="w-7 h-7" />
            ) : (
              <Layers className="w-7 h-7" />
            )}
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-lg font-black text-[#ECE9E3]">
              Listan är tom ännu
            </h2>
            <p className="text-xs sm:text-sm text-[#8D97A8]">
              Lägg till filmer och serier från ditt bibliotek eller sök direkt på TMDb.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openAddModal('library')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] text-[#0F1218] text-xs font-bold shadow-md shadow-[#E9A23B]/20 cursor-pointer"
            >
              <Bookmark className="w-4 h-4" />
              <span>Lägg till från mitt bibliotek</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('search')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2531] hover:bg-[#2B3443] text-[#ECE9E3] border border-[#2B3443] text-xs font-bold cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#E9A23B]" />
              <span>Sök på TMDb</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            {/* Left: Format & availability filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[#171C25] p-1 rounded-xl border border-[#2B3443]">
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
                    className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                      typeFilter === opt.id
                        ? 'bg-[#E9A23B] text-[#0F1218] font-bold shadow-sm'
                        : 'text-[#9EA8B6] hover:text-[#ECE9E3]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {providersLoaded && activeProviderIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setWatchableOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition-all cursor-pointer ${
                    watchableOnly
                      ? 'bg-[#6FA98A] text-[#0F1218] border-[#6FA98A] font-bold'
                      : 'bg-[#171C25] text-[#6FA98A] border-[#2B3443] hover:border-[#6FA98A]/50'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Kan ses nu</span>
                </button>
              )}
            </div>

            {/* Right: Sort, Reorder toggle, View toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  const val = e.target.value as SortOption;
                  setSortBy(val);
                  if (val !== 'position') setReorderMode(false);
                }}
                className="bg-[#171C25] border border-[#2B3443] rounded-xl px-2.5 py-1.5 text-xs text-[#ECE9E3] focus:outline-none focus:border-[#E9A23B] cursor-pointer"
              >
                <option value="position">
                  {list.is_ranked ? 'Rangordning' : 'Min ordning'}
                </option>
                {!list.is_ranked && <option value="added">Senast tillagd</option>}
                <option value="rating">Mitt betyg (högst)</option>
                <option value="title">Titel (A–Ö)</option>
              </select>

              <button
                type="button"
                disabled={!canReorder}
                onClick={() => setReorderMode((prev) => !prev)}
                title={
                  canReorder
                    ? 'Visa kontroller för att ändra ordning'
                    : 'Återställ filter och sortering för att ändra ordning'
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition-all ${
                  !canReorder
                    ? 'bg-[#171C25]/50 text-[#8D97A8]/50 border-[#2B3443]/60 cursor-not-allowed'
                    : reorderMode
                    ? 'bg-[#E9A23B] text-[#0F1218] border-[#E9A23B] font-bold shadow-sm cursor-pointer'
                    : 'bg-[#171C25] text-[#ECE9E3] border-[#2B3443] hover:border-[#E9A23B]/50 cursor-pointer'
                }`}
              >
                <GripVertical className="w-3.5 h-3.5" />
                <span>{reorderMode ? 'Klar med ordning' : 'Ändra ordning'}</span>
              </button>

              <div className="flex items-center gap-1 bg-[#171C25] p-0.5 rounded-xl border border-[#2B3443]">
                <button
                  type="button"
                  aria-pressed={effectiveViewMode === 'list'}
                  aria-label="Listvy"
                  onClick={() => {
                    setReorderMode(false);
                    setViewModeOverride('list');
                  }}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    effectiveViewMode === 'list'
                      ? 'bg-[#1E2531] text-[#E9A23B]'
                      : 'text-[#9EA8B6] hover:text-[#ECE9E3]'
                  }`}
                >
                  <ListIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-pressed={effectiveViewMode === 'grid'}
                  aria-label="Rutnätsvy"
                  onClick={() => {
                    setReorderMode(false);
                    setViewModeOverride('grid');
                  }}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    effectiveViewMode === 'grid'
                      ? 'bg-[#1E2531] text-[#E9A23B]'
                      : 'text-[#9EA8B6] hover:text-[#ECE9E3]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {!canReorder && list.items.length > 1 && (
            <p className="text-[11px] text-[#8D97A8]">
              Tips: Visa <strong className="text-[#ECE9E3]">Alla</strong> med sortering{' '}
              <strong className="text-[#ECE9E3]">
                {list.is_ranked ? 'Rangordning' : 'Min ordning'}
              </strong>{' '}
              för att ändra ordning. Placeringarna visar alltid riktig plats i listan.
            </p>
          )}

          {reorderMode && canReorder && (
            <div className="px-3.5 py-2 rounded-xl bg-[#E9A23B]/10 border border-[#E9A23B]/35 text-xs text-[#ECE9E3] flex items-center justify-between gap-2">
              <span>
                Dra och släpp rader, använd pilarna{' '}
                {list.is_ranked ? 'eller välj exakt plats (#1–#' + list.items.length + ')' : ''} för att ordna listan.
              </span>
              <button
                type="button"
                onClick={() => setReorderMode(false)}
                className="text-[#E9A23B] font-bold hover:underline flex-shrink-0 cursor-pointer"
              >
                Klar
              </button>
            </div>
          )}

          {displayedItems.length === 0 ? (
            <div className="py-14 text-center border border-dashed border-[#2B3443] rounded-3xl bg-[#171C25]/40 space-y-3">
              <p className="text-sm font-bold text-[#ECE9E3]">
                Inga titlar matchade filtret
              </p>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setWatchableOnly(false);
                }}
                className="px-4 py-1.5 rounded-xl bg-[#E9A23B] text-[#0F1218] text-xs font-bold cursor-pointer"
              >
                Visa alla titlar i listan
              </button>
            </div>
          ) : effectiveViewMode === 'list' ? (
            /* List View */
            <div className="space-y-2.5">
              {displayedItems.map((item) => {
                const key = getCustomListItemKey(item.tmdb_id, item.media_type);
                const trueRank = item.position + 1;
                const record = userMediaMap.get(key);
                const avail = availabilityByKey.get(key);
                const isEditingNote = editingNoteKey === key;
                const isDragging = draggedKey === key;
                const isDropTarget = dropTargetKey === key && draggedKey !== key;

                return (
                  <div
                    key={key}
                    draggable={canReorder}
                    onDragStart={(e) => {
                      if (!canReorder) return;
                      setDraggedKey(key);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', key);
                    }}
                    onDragOver={(e) => {
                      if (!canReorder || !draggedKey) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dropTargetKey !== key) setDropTargetKey(key);
                    }}
                    onDragLeave={() => {
                      if (dropTargetKey === key) setDropTargetKey(null);
                    }}
                    onDrop={(e) => {
                      if (!canReorder) return;
                      e.preventDefault();
                      handleDropOnKey(key);
                    }}
                    onDragEnd={() => {
                      setDraggedKey(null);
                      setDropTargetKey(null);
                    }}
                    className={`rounded-2xl bg-[#171C25] border p-3 sm:p-3.5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isDragging
                        ? 'opacity-50 border-[#E9A23B] scale-[0.99]'
                        : isDropTarget
                        ? 'border-[#E9A23B] ring-2 ring-[#E9A23B]/40 bg-[#1E2531]'
                        : 'border-[#2B3443] hover:border-[#E9A23B]/40'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      {/* Drag handle & rank badge */}
                      <div className="flex items-center gap-2 flex-shrink-0 pt-1 sm:pt-0">
                        {canReorder && (
                          <span
                            title="Dra för att flytta"
                            className={`text-[#8D97A8] hover:text-[#E9A23B] cursor-grab active:cursor-grabbing ${
                              reorderMode ? 'inline-flex' : 'hidden sm:inline-flex'
                            }`}
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>
                        )}
                        {list.is_ranked && (
                          <RankBadge rank={trueRank} size="md" />
                        )}
                      </div>

                      {/* Poster */}
                      <Link
                        href={`/${item.media_type}/${item.tmdb_id}`}
                        className="w-11 sm:w-12 aspect-[2/3] rounded-xl overflow-hidden bg-[#0F1218] border border-[#2B3443] flex-shrink-0"
                      >
                        <img
                          src={getImageUrl(item.poster_path, 'w300')}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </Link>

                      {/* Title, Meta & Note */}
                      <div className="min-w-0 flex-1 space-y-1">
                        <Link
                          href={`/${item.media_type}/${item.tmdb_id}`}
                          className="text-sm font-bold text-[#ECE9E3] hover:text-[#E9A23B] transition-colors line-clamp-1 block"
                        >
                          {item.title}
                        </Link>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8D97A8]">
                          <span className="inline-flex items-center gap-1">
                            {item.media_type === 'movie' ? (
                              <Film className="w-3 h-3 text-[#E9A23B]" />
                            ) : (
                              <Tv className="w-3 h-3 text-[#6FA98A]" />
                            )}
                            {item.media_type === 'movie' ? 'Film' : 'Serie'}
                          </span>
                          {item.release_year && <span>{item.release_year}</span>}
                          {record?.status === 'completed' && (
                            <span className="inline-flex items-center gap-1 text-[#6FA98A] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Sedd
                            </span>
                          )}
                          {record?.user_rating && (
                            <span className="inline-flex items-center gap-0.5 text-[#E9A23B] font-semibold">
                              <Star className="w-3 h-3 fill-[#E9A23B]" />
                              {record.user_rating}/10
                            </span>
                          )}
                          {providersLoaded &&
                            activeProviderIds.length > 0 &&
                            avail?.category === 'watchable' &&
                            avail.matchingActiveProviders[0] && (
                              <span className="inline-flex items-center gap-1 text-[#6FA98A] font-semibold">
                                <Check className="w-3 h-3 stroke-[2.5]" />
                                {avail.matchingActiveProviders[0].provider_name}
                              </span>
                            )}
                        </div>

                        {/* Inline Note display or editor */}
                        {isEditingNote ? (
                          <div className="flex items-center gap-1.5 pt-1">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveNote(item);
                                } else if (e.key === 'Escape') {
                                  setEditingNoteKey(null);
                                  setNoteDraft('');
                                }
                              }}
                              maxLength={280}
                              placeholder="Skriv en kort motivering eller kommentar..."
                              autoFocus
                              style={{ fontSize: '16px' }}
                              className="flex-1 min-w-0 rounded-lg bg-[#0F1218] border border-[#E9A23B]/60 px-2.5 py-1 text-xs text-[#ECE9E3] placeholder-[#8D97A8]/70 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveNote(item)}
                              className="px-2.5 py-1 rounded-lg bg-[#E9A23B] text-[#0F1218] text-[11px] font-bold cursor-pointer flex-shrink-0"
                            >
                              Spara
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteKey(null);
                                setNoteDraft('');
                              }}
                              className="p-1 text-[#8D97A8] hover:text-[#ECE9E3] cursor-pointer flex-shrink-0"
                              aria-label="Avbryt"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : item.note ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteKey(key);
                              setNoteDraft(item.note || '');
                            }}
                            className="inline-flex items-start gap-1.5 text-left text-xs text-[#C7CDD6] italic hover:text-[#E9A23B] transition-colors cursor-pointer pt-0.5 max-w-full"
                          >
                            <MessageSquare className="w-3 h-3 mt-0.5 text-[#8D97A8] flex-shrink-0" />
                            <span className="break-words">&ldquo;{item.note}&rdquo;</span>
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Right actions: reorder controls + note + remove */}
                    <div className="flex items-center justify-end gap-1.5 flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#2B3443]/50">
                      {canReorder && (
                        <>
                          {list.is_ranked && list.items.length > 1 && (
                            <select
                              aria-label={`Välj placering för ${item.title}`}
                              value={item.position}
                              onChange={(e) =>
                                handleMoveItem(item.position, Number(e.target.value))
                              }
                              className={`bg-[#0F1218] border border-[#2B3443] rounded-lg px-2 py-1 text-[11px] font-bold text-[#ECE9E3] focus:outline-none focus:border-[#E9A23B] cursor-pointer ${
                                reorderMode ? 'inline-block' : 'hidden md:inline-block'
                              }`}
                            >
                              {list.items.map((_, posIdx) => (
                                <option key={posIdx} value={posIdx}>
                                  #{posIdx + 1}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            disabled={item.position === 0}
                            onClick={() => handleMoveItem(item.position, item.position - 1)}
                            title="Flytta upp"
                            aria-label={`Flytta ${item.title} upp`}
                            className="p-1.5 rounded-lg bg-[#0F1218] border border-[#2B3443] text-[#8D97A8] hover:text-[#E9A23B] hover:border-[#E9A23B]/50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={item.position === list.items.length - 1}
                            onClick={() => handleMoveItem(item.position, item.position + 1)}
                            title="Flytta ner"
                            aria-label={`Flytta ${item.title} ner`}
                            className="p-1.5 rounded-lg bg-[#0F1218] border border-[#2B3443] text-[#8D97A8] hover:text-[#E9A23B] hover:border-[#E9A23B]/50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteKey(key);
                          setNoteDraft(item.note || '');
                        }}
                        title={item.note ? 'Redigera notering' : 'Lägg till notering'}
                        aria-label={item.note ? `Redigera notering för ${item.title}` : `Lägg till notering för ${item.title}`}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          item.note
                            ? 'bg-[#E9A23B]/15 border-[#E9A23B]/40 text-[#E9A23B]'
                            : 'bg-[#0F1218] border-[#2B3443] text-[#8D97A8] hover:text-[#ECE9E3]'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item)}
                        title="Ta bort ur listan"
                        aria-label={`Ta bort ${item.title} ur listan`}
                        className="p-1.5 rounded-lg bg-[#0F1218] border border-[#2B3443] text-[#8D97A8] hover:text-rose-400 hover:border-rose-900/60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Grid View */
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4 md:gap-5">
              {displayedItems.map((item) => {
                const key = getCustomListItemKey(item.tmdb_id, item.media_type);
                const trueRank = item.position + 1;
                const record = userMediaMap.get(key);
                const avail = availabilityByKey.get(key);
                const isEditingNote = editingNoteKey === key;

                return (
                  <div
                    key={key}
                    className="group relative flex flex-col bg-[#171C25] rounded-2xl border border-[#2B3443] hover:border-[#E9A23B]/60 overflow-hidden transition-all shadow-sm"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#0F1218]">
                      <Link
                        href={`/${item.media_type}/${item.tmdb_id}`}
                        className="block w-full h-full"
                      >
                        <img
                          src={getImageUrl(item.poster_path, 'w500')}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </Link>

                      {list.is_ranked && (
                        <RankBadge
                          rank={trueRank}
                          size="sm"
                          className="absolute top-2 left-2 z-10"
                        />
                      )}

                      {record?.status === 'completed' && (
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-[#6FA98A] text-[#0F1218] text-[10px] font-bold shadow-md">
                          Sedd
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-2">
                      <div className="space-y-1">
                        <Link
                          href={`/${item.media_type}/${item.tmdb_id}`}
                          className="text-xs font-bold text-[#ECE9E3] hover:text-[#E9A23B] transition-colors line-clamp-2 leading-snug"
                        >
                          {item.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8D97A8]">
                          <span>{item.media_type === 'movie' ? 'Film' : 'Serie'}</span>
                          {item.release_year && <span>· {item.release_year}</span>}
                          {record?.user_rating && (
                            <span className="inline-flex items-center gap-0.5 text-[#E9A23B] font-semibold">
                              <Star className="w-3 h-3 fill-[#E9A23B]" />
                              {record.user_rating}
                            </span>
                          )}
                        </div>
                        {providersLoaded &&
                          activeProviderIds.length > 0 &&
                          avail?.category === 'watchable' &&
                          avail.matchingActiveProviders[0] && (
                            <p className="text-[10px] font-semibold text-[#6FA98A] truncate">
                              På {avail.matchingActiveProviders[0].provider_name}
                            </p>
                          )}

                        {isEditingNote ? (
                          <div className="pt-1 space-y-1.5">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveNote(item);
                                } else if (e.key === 'Escape') {
                                  setEditingNoteKey(null);
                                  setNoteDraft('');
                                }
                              }}
                              maxLength={280}
                              placeholder="Kort notering..."
                              autoFocus
                              style={{ fontSize: '16px' }}
                              className="w-full rounded-lg bg-[#0F1218] border border-[#E9A23B]/60 px-2 py-1 text-xs text-[#ECE9E3] focus:outline-none"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleSaveNote(item)}
                                className="flex-1 py-1 rounded-lg bg-[#E9A23B] text-[#0F1218] text-[10px] font-bold cursor-pointer"
                              >
                                Spara
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteKey(null);
                                  setNoteDraft('');
                                }}
                                className="px-2 py-1 rounded-lg bg-[#1E2531] text-[#8D97A8] text-[10px] cursor-pointer"
                              >
                                Avbryt
                              </button>
                            </div>
                          </div>
                        ) : (
                          item.note && (
                            <p className="text-[11px] text-[#C7CDD6] italic line-clamp-2 pt-0.5">
                              &ldquo;{item.note}&rdquo;
                            </p>
                          )
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#2B3443]/50 flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          {canReorder && (
                            <>
                              <button
                                type="button"
                                disabled={item.position === 0}
                                onClick={() => handleMoveItem(item.position, item.position - 1)}
                                title="Flytta bakåt / upp"
                                aria-label={`Flytta ${item.title} upp`}
                                className="p-1 rounded-lg bg-[#0F1218] border border-[#2B3443] text-[#8D97A8] hover:text-[#E9A23B] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={item.position === list.items.length - 1}
                                onClick={() => handleMoveItem(item.position, item.position + 1)}
                                title="Flytta framåt / ner"
                                aria-label={`Flytta ${item.title} ner`}
                                className="p-1 rounded-lg bg-[#0F1218] border border-[#2B3443] text-[#8D97A8] hover:text-[#E9A23B] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteKey(key);
                              setNoteDraft(item.note || '');
                            }}
                            title={item.note ? 'Redigera notering' : 'Lägg till notering'}
                            className={`p-1 rounded-lg border transition-colors cursor-pointer ${
                              item.note
                                ? 'bg-[#E9A23B]/15 border-[#E9A23B]/40 text-[#E9A23B]'
                                : 'bg-[#0F1218] border-[#2B3443] text-[#8D97A8] hover:text-[#ECE9E3]'
                            }`}
                          >
                            <MessageSquare className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item)}
                            title="Ta bort ur listan"
                            className="p-1 rounded-lg bg-[#0F1218] border border-[#2B3443] text-[#8D97A8] hover:text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Undo Removal Toast */}
      {undoToast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#171C25] border border-[#E9A23B]/50 shadow-2xl shadow-black/80 text-xs text-[#ECE9E3]">
            <span className="truncate max-w-[200px] sm:max-w-xs">
              Tog bort <strong>{undoToast.item.title}</strong>
            </span>
            <button
              type="button"
              onClick={handleUndoRemove}
              className="px-2.5 py-1 rounded-lg bg-[#E9A23B] text-[#0F1218] font-bold hover:bg-[#F2B04E] transition-colors flex items-center gap-1 cursor-pointer flex-shrink-0"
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
              className="text-[#8D97A8] hover:text-[#ECE9E3] p-0.5 cursor-pointer"
              aria-label="Stäng"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Edit List Modal */}
      <CustomListFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        mode="edit"
        initialList={list}
        onDeleted={() => router.push('/library?tab=lists')}
      />

      {/* Add Titles Modal */}
      <AddTitlesToListModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        list={list}
        libraryItems={libraryItems}
        initialTab={addModalTab}
      />
    </div>
  );
}
