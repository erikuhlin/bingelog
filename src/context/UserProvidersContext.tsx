'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
  useSyncExternalStore,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  getLocalActiveProviders,
  getUserActiveProviders,
  saveUserActiveProviders,
} from '@/lib/storage';
import { normalizeSwedishProviderId } from '@/lib/streamingServices';

interface UserProvidersContextType {
  activeProviderIds: number[];
  isLoaded: boolean;
  modalOpen: boolean;
  toggleProvider: (id: number) => Promise<void>;
  setActiveProviders: (ids: number[]) => Promise<void>;
  isProviderActive: (id: number) => boolean;
  openProvidersModal: () => void;
  closeProvidersModal: () => void;
}

const UserProvidersContext = createContext<UserProvidersContextType | undefined>(undefined);

function normalizeUniqueProviderIds(ids: number[]): number[] {
  const seen = new Set<number>();
  const clean: number[] = [];
  for (const rawId of ids) {
    const id = normalizeSwedishProviderId(rawId);
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }
  return clean;
}

const EMPTY_PROVIDERS: number[] = [];
let cachedLocalRaw: string | null | undefined;
let cachedLocalIds: number[] = EMPTY_PROVIDERS;

function getLocalSnapshot(): number[] {
  if (typeof window === 'undefined') return EMPTY_PROVIDERS;
  try {
    const raw = window.localStorage.getItem('bingelog_active_providers');
    if (raw === cachedLocalRaw) {
      return cachedLocalIds;
    }
    cachedLocalRaw = raw;
    const normalized = normalizeUniqueProviderIds(getLocalActiveProviders());
    cachedLocalIds = normalized.length > 0 ? normalized : EMPTY_PROVIDERS;
    return cachedLocalIds;
  } catch {
    return EMPTY_PROVIDERS;
  }
}

function getServerSnapshot(): number[] {
  return EMPTY_PROVIDERS;
}

function subscribeLocalProviders(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('bingelog_providers_changed', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('bingelog_providers_changed', callback);
    window.removeEventListener('storage', callback);
  };
}

const emptySubscribe = () => () => {};

export function UserProvidersProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const activeProviderIds = useSyncExternalStore(
    subscribeLocalProviders,
    getLocalSnapshot,
    getServerSnapshot
  );
  const isLoaded = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let isMounted = true;
    const beforeSnapshot = JSON.stringify(getLocalSnapshot());

    getUserActiveProviders().then((cloud) => {
      if (!isMounted) return;
      const normalized = normalizeUniqueProviderIds(cloud);
      if (JSON.stringify(normalized) !== beforeSnapshot) {
        window.dispatchEvent(new Event('bingelog_providers_changed'));
      }
    });

    return () => {
      isMounted = false;
    };
  }, [user]);

  const activeSet = useMemo(
    () => new Set(activeProviderIds.map((id) => normalizeSwedishProviderId(id))),
    [activeProviderIds]
  );

  const setActiveProviders = useCallback(async (ids: number[]) => {
    const clean = normalizeUniqueProviderIds(ids);
    await saveUserActiveProviders(clean);
  }, []);

  const toggleProvider = useCallback(
    async (rawId: number) => {
      const id = normalizeSwedishProviderId(rawId);
      const current = getLocalSnapshot();
      const exists = current.includes(id);
      const next = exists ? current.filter((p) => p !== id) : [...current, id];
      await setActiveProviders(next);
    },
    [setActiveProviders]
  );

  const isProviderActive = useCallback(
    (id: number) => activeSet.has(normalizeSwedishProviderId(id)),
    [activeSet]
  );

  const openProvidersModal = useCallback(() => setModalOpen(true), []);
  const closeProvidersModal = useCallback(() => setModalOpen(false), []);

  return (
    <UserProvidersContext.Provider
      value={{
        activeProviderIds,
        isLoaded,
        modalOpen,
        toggleProvider,
        setActiveProviders,
        isProviderActive,
        openProvidersModal,
        closeProvidersModal,
      }}
    >
      {children}
    </UserProvidersContext.Provider>
  );
}

export function useUserProviders() {
  const context = useContext(UserProvidersContext);
  if (!context) {
    throw new Error('useUserProviders must be used within a UserProvidersProvider');
  }
  return context;
}
