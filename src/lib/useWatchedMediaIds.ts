'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getLocalMedia, getUserMediaList } from '@/lib/storage';

const STORAGE_KEY = 'bingelog_user_media';

interface WatchedSnapshot {
  watchedKeys: Set<string>;
  watchedCount: number;
}

const EMPTY_SNAPSHOT: WatchedSnapshot = {
  watchedKeys: new Set<string>(),
  watchedCount: 0,
};

let cachedRaw: string | null | undefined;
let cachedSnapshot: WatchedSnapshot = EMPTY_SNAPSHOT;

function getClientSnapshot(): WatchedSnapshot {
  if (typeof window === 'undefined') return EMPTY_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    const localItems = getLocalMedia();
    const keys = new Set<string>();
    for (const item of localItems) {
      if (item.status === 'completed') {
        keys.add(`${item.media_type}-${item.tmdb_id}`);
      }
    }
    cachedSnapshot = {
      watchedKeys: keys,
      watchedCount: keys.size,
    };
    return cachedSnapshot;
  } catch {
    return EMPTY_SNAPSHOT;
  }
}

function getServerSnapshot(): WatchedSnapshot {
  return EMPTY_SNAPSHOT;
}

function subscribeWatchedStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('bingelog_storage_changed', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('bingelog_storage_changed', callback);
    window.removeEventListener('storage', callback);
  };
}

export function useWatchedMediaIds(): WatchedSnapshot {
  const { user } = useAuth();
  const snapshot = useSyncExternalStore(
    subscribeWatchedStorage,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!user) return;
    let isMounted = true;
    const beforeRaw = window.localStorage.getItem(STORAGE_KEY);

    getUserMediaList()
      .then(() => {
        if (!isMounted) return;
        const afterRaw = window.localStorage.getItem(STORAGE_KEY);
        if (afterRaw !== beforeRaw) {
          window.dispatchEvent(new Event('bingelog_storage_changed'));
        }
      })
      .catch(() => {
        // Ignore cloud sync errors and keep local snapshot
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  return snapshot;
}
