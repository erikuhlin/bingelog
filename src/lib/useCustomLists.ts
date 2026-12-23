'use client';

import { useEffect, useCallback, useSyncExternalStore } from 'react';
import { useAuth } from '@/context/AuthContext';
import { CustomList, MediaType } from '@/lib/types';
import {
  LOCAL_STORAGE_LISTS_KEY,
  LISTS_CHANGED_EVENT,
  getLocalCustomLists,
  getUserCustomLists,
} from '@/lib/customLists';

const EMPTY_LISTS: CustomList[] = [];
let cachedRaw: string | null | undefined;
let cachedLists: CustomList[] = EMPTY_LISTS;

function getClientSnapshot(): CustomList[] {
  if (typeof window === 'undefined') return EMPTY_LISTS;
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_LISTS_KEY);
    if (raw === cachedRaw) {
      return cachedLists;
    }
    cachedRaw = raw;
    const parsed = getLocalCustomLists();
    cachedLists = parsed.length > 0 ? parsed : EMPTY_LISTS;
    return cachedLists;
  } catch {
    return EMPTY_LISTS;
  }
}

function getServerSnapshot(): CustomList[] {
  return EMPTY_LISTS;
}

function subscribeListsStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(LISTS_CHANGED_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(LISTS_CHANGED_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

const emptySubscribe = () => () => {};

export function getListsContainingMedia(
  lists: CustomList[],
  tmdbId: number,
  mediaType: MediaType
): { list: CustomList; rank: number | null }[] {
  const matches: { list: CustomList; rank: number | null }[] = [];
  for (const list of lists) {
    const item = list.items.find(
      (entry) => entry.tmdb_id === tmdbId && entry.media_type === mediaType
    );
    if (item) {
      matches.push({
        list,
        rank: list.is_ranked ? item.position + 1 : null,
      });
    }
  }
  return matches;
}

export function useCustomLists() {
  const { user } = useAuth();
  const userId = user?.id;
  const lists = useSyncExternalStore(
    subscribeListsStorage,
    getClientSnapshot,
    getServerSnapshot
  );
  const isLoaded = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!userId) return;
    let isMounted = true;
    const beforeRaw = window.localStorage.getItem(LOCAL_STORAGE_LISTS_KEY);

    getUserCustomLists({ userId })
      .then(() => {
        if (!isMounted) return;
        const afterRaw = window.localStorage.getItem(LOCAL_STORAGE_LISTS_KEY);
        if (afterRaw !== beforeRaw) {
          window.dispatchEvent(new Event(LISTS_CHANGED_EVENT));
        }
      })
      .catch(() => {
        // Keep local snapshot on cloud sync failure
      });

    return () => {
      isMounted = false;
    };
  }, [userId]);

  const refresh = useCallback(async () => {
    const beforeRaw =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(LOCAL_STORAGE_LISTS_KEY)
        : null;
    const updated = await getUserCustomLists({ force: true, userId });
    if (typeof window !== 'undefined') {
      const afterRaw = window.localStorage.getItem(LOCAL_STORAGE_LISTS_KEY);
      if (afterRaw !== beforeRaw) {
        window.dispatchEvent(new Event(LISTS_CHANGED_EVENT));
      }
    }
    return updated;
  }, [userId]);

  return { lists, isLoaded, refresh };
}
