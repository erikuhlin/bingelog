'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Check,
  Plus,
  Trophy,
  Layers,
  ListPlus,
  Bookmark,
} from 'lucide-react';
import { CustomListMediaInput } from '@/lib/types';
import { getImageUrl } from '@/lib/tmdb';
import { createCustomList, toggleItemInCustomList } from '@/lib/customLists';
import { useCustomLists } from '@/lib/useCustomLists';
import CustomListCover, { RankBadge } from './CustomListCover';

interface AddToListModalProps {
  isOpen: boolean;
  onClose: () => void;
  media: CustomListMediaInput | null;
}

const emptySubscribe = () => () => {};

function AddToListModalInner({
  media,
  onClose,
}: {
  media: CustomListMediaInput;
  onClose: () => void;
}) {
  const { lists } = useCustomLists();
  const [showCreateForm, setShowCreateForm] = useState(lists.length === 0);
  const [newTitle, setNewTitle] = useState('');
  const [newIsRanked, setNewIsRanked] = useState(false);
  const [creating, setCreating] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleToggle = async (listId: string) => {
    setTogglingId(listId);
    try {
      await toggleItemInCustomList(listId, media);
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      await createCustomList({
        title: trimmed,
        is_ranked: newIsRanked,
        initialItems: [media],
      });
      setNewTitle('');
      setNewIsRanked(false);
      setShowCreateForm(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10000] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-to-list-modal-title"
    >
      <div
        className="w-full sm:max-w-md bg-[#171C25] border border-[#2B3443] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animate-in slide-in-from-bottom-8 sm:zoom-in-95 duration-200 text-left max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with media thumbnail */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#2B3443]">
          <div className="flex items-center gap-3 min-w-0">
            {media.poster_path ? (
              <img
                src={getImageUrl(media.poster_path, 'w300')}
                alt={media.title}
                className="w-11 h-16 rounded-xl object-cover bg-[#0F1218] border border-[#2B3443] flex-shrink-0 shadow-md"
              />
            ) : (
              <div className="w-11 h-16 rounded-xl bg-[#0F1218] border border-[#2B3443] flex items-center justify-center text-[#E9A23B] flex-shrink-0">
                <Bookmark className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-[#8D97A8] uppercase tracking-wider flex items-center gap-1">
                <ListPlus className="w-3.5 h-3.5 text-[#E9A23B]" />
                <span>Lägg till i lista</span>
              </span>
              <h2
                id="add-to-list-modal-title"
                className="text-sm sm:text-base font-bold text-[#ECE9E3] truncate mt-0.5"
                title={media.title}
              >
                {media.title}
              </h2>
              <p className="text-[11px] text-[#8D97A8]">
                {media.media_type === 'movie' ? 'Film' : 'Serie'}
                {media.release_year ? ` · ${media.release_year}` : ''}
              </p>
            </div>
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

        {/* Scrollable body */}
        <div className="py-4 overflow-y-auto space-y-2.5 flex-1">
          {lists.length > 0 && (
            <div className="space-y-2">
              {lists.map((list) => {
                const foundItem = list.items.find(
                  (entry) =>
                    entry.tmdb_id === media.tmdb_id &&
                    entry.media_type === media.media_type
                );
                const isIncluded = Boolean(foundItem);
                const rank =
                  isIncluded && list.is_ranked && foundItem
                    ? foundItem.position + 1
                    : null;

                return (
                  <button
                    key={list.id}
                    type="button"
                    disabled={togglingId === list.id}
                    onClick={() => handleToggle(list.id)}
                    className={`w-full p-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-all cursor-pointer text-left ${
                      isIncluded
                        ? 'bg-[#E9A23B]/10 border-[#E9A23B]/60 ring-1 ring-[#E9A23B]/30 shadow-sm'
                        : 'bg-[#0F1218]/60 border-[#2B3443] hover:bg-[#1E2531] hover:border-[#E9A23B]/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <CustomListCover list={list} variant="mini" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-[#ECE9E3] truncate">
                          {list.title}
                        </p>
                        <div className="flex items-center flex-wrap gap-1.5 mt-0.5 text-[10px]">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-semibold border ${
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
                            <span>{list.is_ranked ? 'Topplista' : 'Samling'}</span>
                          </span>
                          <span className="text-[#8D97A8]">
                            {list.items.length}{' '}
                            {list.items.length === 1 ? 'titel' : 'titlar'}
                          </span>
                          {rank !== null && <RankBadge rank={rank} size="xs" />}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 border transition-all ${
                        isIncluded
                          ? 'bg-[#E9A23B] border-[#E9A23B] text-[#0F1218]'
                          : 'bg-[#171C25] border-[#2B3443] text-[#8D97A8]'
                      }`}
                    >
                      {isIncluded ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Inline Create New List quick form */}
          {showCreateForm ? (
            <form
              onSubmit={handleCreateAndAdd}
              className="p-3.5 rounded-2xl bg-[#0F1218]/80 border border-[#E9A23B]/40 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#ECE9E3]">
                  Skapa ny lista
                </span>
                {lists.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="text-[11px] text-[#8D97A8] hover:text-[#ECE9E3] cursor-pointer"
                  >
                    Stäng
                  </button>
                )}
              </div>

              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                maxLength={80}
                placeholder="T.ex. Topp 10 sci-fi"
                autoFocus
                style={{ fontSize: '16px' }}
                className="w-full rounded-xl bg-[#171C25] border border-[#2B3443] focus:border-[#E9A23B] px-3 py-2 text-xs text-[#ECE9E3] placeholder-[#8D97A8]/70 focus:outline-none"
              />

              <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#171C25] border border-[#2B3443] cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-semibold text-[#ECE9E3]">
                  <Trophy
                    className={`w-3.5 h-3.5 ${
                      newIsRanked ? 'text-[#E9A23B]' : 'text-[#8D97A8]'
                    }`}
                  />
                  <span>Rangordnad topplista</span>
                </span>
                <input
                  type="checkbox"
                  checked={newIsRanked}
                  onChange={(e) => setNewIsRanked(e.target.checked)}
                  className="accent-[#E9A23B] w-4 h-4 cursor-pointer"
                />
              </label>

              <button
                type="submit"
                disabled={creating || !newTitle.trim()}
                className="w-full py-2 px-4 rounded-xl bg-[#E9A23B] hover:bg-[#F2B04E] disabled:opacity-50 text-[#0F1218] text-xs font-bold transition-all shadow-sm cursor-pointer"
              >
                {creating ? 'Skapar...' : 'Skapa & lägg till'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="w-full py-2.5 px-3 rounded-2xl border border-dashed border-[#2B3443] hover:border-[#E9A23B]/60 hover:bg-[#1E2531]/60 text-xs font-bold text-[#E9A23B] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Skapa ny lista</span>
            </button>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#2B3443] flex items-center justify-end">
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

export default function AddToListModal({
  isOpen,
  onClose,
  media,
}: AddToListModalProps) {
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

  if (!isOpen || !media || !mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AddToListModalInner
      key={`${media.media_type}-${media.tmdb_id}`}
      media={media}
      onClose={onClose}
    />,
    document.body
  );
}
