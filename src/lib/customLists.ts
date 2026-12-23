import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CustomList,
  CustomListItem,
  CustomListMediaInput,
  MediaType,
} from './types';
import { getSupabaseClient } from './supabase/client';

export const LOCAL_STORAGE_LISTS_KEY = 'bingelog_custom_lists';
export const LISTS_CHANGED_EVENT = 'bingelog_lists_changed';

const LISTS_FETCH_TTL_MS = 10_000;

let warnedMissingTables = false;
let inFlightListsFetch: Promise<CustomList[]> | null = null;
let inFlightListsToken = 0;
let listsFetchSeq = 0;
let inFlightUserId: string | null = null;
let lastFetchUserId: string | null = null;
let lastFetchAt = 0;
let inFlightSyncPromise: Promise<void> | null = null;
let inFlightSyncToken = 0;
let syncSeq = 0;
let inFlightSyncUserId: string | null = null;
const recentlyDeletedListIds = new Set<string>();

async function getCurrentUserId(
  supabase: SupabaseClient,
  explicitUserId?: string
): Promise<string | null> {
  if (explicitUserId) return explicitUserId;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

interface SupabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

interface DbUserListRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  is_ranked: boolean;
  created_at: string;
  updated_at: string;
}

interface DbUserListItemRow {
  id: string;
  list_id: string;
  user_id: string;
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_year: string | null;
  position: number;
  note: string | null;
  added_at: string;
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as SupabaseErrorLike;
  const code = err.code || '';
  const combined = `${err.message || ''} ${err.details || ''} ${err.hint || ''}`.toLowerCase();
  if (code === '42P01' || code === 'PGRST205') return true;
  if (
    combined.includes('user_lists') ||
    combined.includes('user_list_items') ||
    combined.includes('schema cache') ||
    combined.includes('does not exist')
  ) {
    return true;
  }
  return false;
}

function warnMissingTablesOnce(error: unknown): void {
  if (warnedMissingTables) return;
  warnedMissingTables = true;
  console.warn(
    'Custom lists tables (user_lists / user_list_items) are not yet available in Supabase; falling back to localStorage. Run the updated supabase_schema.sql to enable cloud sync.',
    error
  );
}

function invalidateFetchCache(): void {
  lastFetchAt = 0;
  lastFetchUserId = null;
}

export function normalizeListItems(items: CustomListItem[]): CustomListItem[] {
  const sorted = [...items].sort((a, b) => {
    const posDiff = (a.position ?? 0) - (b.position ?? 0);
    if (posDiff !== 0) return posDiff;
    return new Date(a.added_at || 0).getTime() - new Date(b.added_at || 0).getTime();
  });
  return sorted.map((item, idx) =>
    item.position === idx ? item : { ...item, position: idx }
  );
}

function normalizeLists(lists: CustomList[]): CustomList[] {
  return [...lists]
    .filter((l) => l && typeof l.id === 'string' && !recentlyDeletedListIds.has(l.id))
    .map((l) => ({
      ...l,
      title: l.title || 'Namnlös lista',
      description: l.description ?? null,
      is_ranked: Boolean(l.is_ranked),
      items: Array.isArray(l.items) ? normalizeListItems(l.items) : [],
    }))
    .sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
}

export function getCustomListItemKey(tmdbId: number, mediaType: MediaType): string {
  return `${mediaType}-${tmdbId}`;
}

export function getLocalCustomLists(): CustomList[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_LISTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeLists(parsed as CustomList[]);
  } catch {
    return [];
  }
}

function saveLocalCustomLists(lists: CustomList[], emitEvent = true): CustomList[] {
  const normalized = normalizeLists(lists);
  if (typeof window === 'undefined') return normalized;
  try {
    localStorage.setItem(LOCAL_STORAGE_LISTS_KEY, JSON.stringify(normalized));
    if (emitEvent) {
      window.dispatchEvent(new Event(LISTS_CHANGED_EVENT));
    }
  } catch (err) {
    console.error('Failed to save custom lists to localStorage:', err);
  }
  return normalized;
}

export function getLocalCustomListById(listId: string): CustomList | null {
  return getLocalCustomLists().find((l) => l.id === listId) || null;
}

export function getLocalListsForMedia(tmdbId: number, mediaType: MediaType): CustomList[] {
  return getLocalCustomLists().filter((l) =>
    l.items.some((item) => item.tmdb_id === tmdbId && item.media_type === mediaType)
  );
}

export function clearLocalCustomLists(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LOCAL_STORAGE_LISTS_KEY);
    recentlyDeletedListIds.clear();
    invalidateFetchCache();
  } catch (err) {
    console.error('Failed to clear custom lists from localStorage:', err);
  }
}

function toDbListPayload(list: CustomList, userId: string) {
  return {
    id: list.id,
    user_id: userId,
    title: list.title,
    description: list.description ?? null,
    is_ranked: Boolean(list.is_ranked),
    created_at: list.created_at,
    updated_at: list.updated_at,
  };
}

function toDbItemPayload(item: CustomListItem, userId: string) {
  return {
    id: item.id,
    list_id: item.list_id,
    user_id: userId,
    tmdb_id: item.tmdb_id,
    media_type: item.media_type,
    title: item.title,
    poster_path: item.poster_path,
    backdrop_path: item.backdrop_path,
    release_year: item.release_year ?? null,
    position: item.position,
    note: item.note ?? null,
    added_at: item.added_at,
  };
}

function mergeCloudAndLocalLists(cloudLists: CustomList[], localLists: CustomList[]): CustomList[] {
  const cloudMap = new Map<string, CustomList>();
  for (const c of cloudLists) {
    if (!recentlyDeletedListIds.has(c.id)) {
      cloudMap.set(c.id, { ...c, _synced: true });
    }
  }

  const merged: CustomList[] = [];
  const seen = new Set<string>();

  for (const local of localLists) {
    if (recentlyDeletedListIds.has(local.id)) continue;
    seen.add(local.id);
    const cloud = cloudMap.get(local.id);
    if (!cloud) {
      // Keep only unsynced local lists; drop lists that were synced before and deleted remotely
      if (!local._synced) {
        merged.push(local);
      }
      continue;
    }

    const localTime = new Date(local.updated_at || 0).getTime();
    const cloudTime = new Date(cloud.updated_at || 0).getTime();
    if (localTime > cloudTime) {
      merged.push(local);
    } else {
      merged.push(cloud);
    }
  }

  for (const [id, cloud] of cloudMap.entries()) {
    if (!seen.has(id)) {
      merged.push(cloud);
    }
  }

  return normalizeLists(merged);
}

async function fetchCloudCustomLists(
  supabase: SupabaseClient,
  userId: string
): Promise<CustomList[] | null> {
  const [
    { data: listRows, error: listsError },
    { data: itemRows, error: itemsError },
  ] = await Promise.all([
    supabase
      .from('user_lists')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('user_list_items')
      .select('*')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
  ]);

  if (listsError) {
    if (isMissingTableError(listsError)) {
      warnMissingTablesOnce(listsError);
    } else {
      console.error('Supabase fetch user_lists error:', listsError);
    }
    return null;
  }

  if (itemsError) {
    if (isMissingTableError(itemsError)) {
      warnMissingTablesOnce(itemsError);
    } else {
      console.error('Supabase fetch user_list_items error:', itemsError);
    }
    return null;
  }

  const itemsByList = new Map<string, CustomListItem[]>();
  for (const row of (itemRows || []) as DbUserListItemRow[]) {
    const arr = itemsByList.get(row.list_id) || [];
    arr.push({
      id: row.id,
      list_id: row.list_id,
      user_id: row.user_id,
      tmdb_id: row.tmdb_id,
      media_type: row.media_type,
      title: row.title,
      poster_path: row.poster_path,
      backdrop_path: row.backdrop_path,
      release_year: row.release_year,
      position: row.position,
      note: row.note,
      added_at: row.added_at,
    });
    itemsByList.set(row.list_id, arr);
  }

  return ((listRows || []) as DbUserListRow[]).map((row) => ({
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    description: row.description,
    is_ranked: Boolean(row.is_ranked),
    items: normalizeListItems(itemsByList.get(row.id) || []),
    created_at: row.created_at,
    updated_at: row.updated_at,
    _synced: true,
  }));
}

async function ensureListSynced(
  supabase: SupabaseClient,
  userId: string,
  list: CustomList
): Promise<boolean> {
  const { error } = await supabase
    .from('user_lists')
    .upsert(toDbListPayload(list, userId), { onConflict: 'id' });

  if (error) {
    if (isMissingTableError(error)) {
      warnMissingTablesOnce(error);
    } else {
      console.error('Supabase upsert user_lists error:', error);
    }
    return false;
  }

  return true;
}

function markLocalListSynced(listId: string, userId: string): void {
  const current = getLocalCustomLists();
  const idx = current.findIndex((l) => l.id === listId);
  if (idx >= 0) {
    current[idx] = { ...current[idx], user_id: userId, _synced: true };
    saveLocalCustomLists(current, false);
  }
}

export async function getUserCustomLists(options?: {
  force?: boolean;
  userId?: string;
}): Promise<CustomList[]> {
  const force = Boolean(options?.force);
  const explicitUserId = options?.userId;
  const localLists = getLocalCustomLists();
  const supabase = getSupabaseClient();
  if (!supabase) return localLists;

  // Check in-flight promise and TTL cache synchronously BEFORE any await
  if (
    !force &&
    inFlightListsFetch &&
    (!explicitUserId || !inFlightUserId || inFlightUserId === explicitUserId)
  ) {
    return inFlightListsFetch;
  }

  if (
    !force &&
    lastFetchAt > 0 &&
    Date.now() - lastFetchAt < LISTS_FETCH_TTL_MS &&
    (!explicitUserId || lastFetchUserId === explicitUserId)
  ) {
    return localLists;
  }

  const token = ++listsFetchSeq;
  const fetchPromise = (async () => {
    try {
      const userId = await getCurrentUserId(supabase, explicitUserId);
      if (!userId) return getLocalCustomLists();

      if (
        !force &&
        lastFetchUserId === userId &&
        Date.now() - lastFetchAt < LISTS_FETCH_TTL_MS
      ) {
        return getLocalCustomLists();
      }

      const cloudLists = await fetchCloudCustomLists(supabase, userId);
      if (!cloudLists) {
        return getLocalCustomLists();
      }
      const merged = mergeCloudAndLocalLists(cloudLists, getLocalCustomLists());
      saveLocalCustomLists(merged, false);
      lastFetchUserId = userId;
      lastFetchAt = Date.now();
      return merged;
    } catch (err) {
      console.error('Error fetching custom lists:', err);
      return getLocalCustomLists();
    } finally {
      if (inFlightListsToken === token) {
        inFlightListsFetch = null;
        inFlightUserId = null;
      }
    }
  })();

  inFlightListsToken = token;
  inFlightUserId = explicitUserId ?? null;
  inFlightListsFetch = fetchPromise;
  return fetchPromise;
}

export async function syncLocalCustomListsToSupabase(userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return;

  if (inFlightSyncPromise && inFlightSyncUserId === userId) {
    return inFlightSyncPromise;
  }

  const token = ++syncSeq;
  const syncPromise = (async () => {
    try {
      const localLists = getLocalCustomLists();
      const unsynced = localLists.filter((l) => !l._synced && !recentlyDeletedListIds.has(l.id));

      for (const list of unsynced) {
        const ok = await ensureListSynced(supabase, userId, list);
        if (!ok) {
          // Likely missing tables; stop quietly without wiping local data
          return;
        }

        if (list.items.length > 0) {
          const itemPayloads = normalizeListItems(list.items).map((item) =>
            toDbItemPayload(item, userId)
          );
          const { error: itemsErr } = await supabase
            .from('user_list_items')
            .upsert(itemPayloads, { onConflict: 'list_id,tmdb_id,media_type' });

          if (itemsErr) {
            if (isMissingTableError(itemsErr)) {
              warnMissingTablesOnce(itemsErr);
              return;
            }
            console.error('Supabase sync user_list_items error:', itemsErr);
            continue;
          }
        }

        markLocalListSynced(list.id, userId);
      }

      const cloudLists = await fetchCloudCustomLists(supabase, userId);
      if (cloudLists) {
        const merged = mergeCloudAndLocalLists(cloudLists, getLocalCustomLists());
        saveLocalCustomLists(merged, true);
        lastFetchUserId = userId;
        lastFetchAt = Date.now();
      }
    } catch (err) {
      console.error('Error syncing custom lists to Supabase:', err);
    } finally {
      if (inFlightSyncToken === token) {
        inFlightSyncPromise = null;
        inFlightSyncUserId = null;
      }
    }
  })();

  inFlightSyncToken = token;
  inFlightSyncUserId = userId;
  inFlightSyncPromise = syncPromise;
  return syncPromise;
}

export async function createCustomList(input: {
  title: string;
  description?: string | null;
  is_ranked: boolean;
  initialItems?: CustomListMediaInput[];
}): Promise<CustomList> {
  const now = new Date().toISOString();
  const listId = generateUuid();
  const trimmedTitle = input.title.trim().slice(0, 80) || 'Ny lista';
  const trimmedDesc = input.description?.trim().slice(0, 240) || null;

  const initialItems: CustomListItem[] = (input.initialItems || []).map((item, idx) => ({
    id: generateUuid(),
    list_id: listId,
    tmdb_id: item.tmdb_id,
    media_type: item.media_type,
    title: item.title,
    poster_path: item.poster_path,
    backdrop_path: item.backdrop_path,
    release_year: item.release_year ?? null,
    position: idx,
    note: item.note ?? null,
    added_at: now,
  }));

  const newList: CustomList = {
    id: listId,
    title: trimmedTitle,
    description: trimmedDesc,
    is_ranked: Boolean(input.is_ranked),
    items: normalizeListItems(initialItems),
    created_at: now,
    updated_at: now,
    _synced: false,
  };

  invalidateFetchCache();
  saveLocalCustomLists([newList, ...getLocalCustomLists()], true);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const userId = await getCurrentUserId(supabase);
      if (userId) {
        const listOk = await ensureListSynced(supabase, userId, newList);
        if (listOk) {
          let itemsOk = true;
          if (newList.items.length > 0) {
            const { error: itemsErr } = await supabase
              .from('user_list_items')
              .upsert(
                newList.items.map((item) => toDbItemPayload(item, userId)),
                { onConflict: 'list_id,tmdb_id,media_type' }
              );
            if (itemsErr) {
              itemsOk = false;
              if (isMissingTableError(itemsErr)) {
                warnMissingTablesOnce(itemsErr);
              } else {
                console.error('Supabase create list items error:', itemsErr);
              }
            }
          }
          if (itemsOk) {
            markLocalListSynced(listId, userId);
            return { ...newList, user_id: userId, _synced: true };
          }
        }
      }
    } catch (err) {
      console.error('Error creating custom list in Supabase:', err);
    }
  }

  return newList;
}

export async function updateCustomList(
  listId: string,
  updates: {
    title?: string;
    description?: string | null;
    is_ranked?: boolean;
  }
): Promise<CustomList | null> {
  const current = getLocalCustomLists();
  const idx = current.findIndex((l) => l.id === listId);
  if (idx < 0) return null;

  const existing = current[idx];
  const now = new Date().toISOString();
  const updated: CustomList = {
    ...existing,
    title:
      updates.title !== undefined
        ? updates.title.trim().slice(0, 80) || existing.title
        : existing.title,
    description:
      updates.description !== undefined
        ? updates.description?.trim().slice(0, 240) || null
        : existing.description,
    is_ranked: updates.is_ranked !== undefined ? Boolean(updates.is_ranked) : existing.is_ranked,
    updated_at: now,
  };

  current[idx] = updated;
  invalidateFetchCache();
  saveLocalCustomLists(current, true);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const userId = await getCurrentUserId(supabase);
      if (userId) {
        const listOk = await ensureListSynced(supabase, userId, updated);
        if (listOk) {
          markLocalListSynced(listId, userId);
          return { ...updated, user_id: userId, _synced: true };
        }
      }
    } catch (err) {
      console.error('Error updating custom list in Supabase:', err);
    }
  }

  return updated;
}

export async function deleteCustomList(listId: string): Promise<void> {
  recentlyDeletedListIds.add(listId);
  invalidateFetchCache();
  const remaining = getLocalCustomLists().filter((l) => l.id !== listId);
  saveLocalCustomLists(remaining, true);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const userId = await getCurrentUserId(supabase);
      if (userId) {
        const { error } = await supabase
          .from('user_lists')
          .delete()
          .match({ id: listId, user_id: userId });
        if (error) {
          if (isMissingTableError(error)) {
            warnMissingTablesOnce(error);
          } else {
            console.error('Supabase delete user_lists error:', error);
          }
        }
      }
    } catch (err) {
      console.error('Error deleting custom list in Supabase:', err);
    }
  }
}

export async function addItemToCustomList(
  listId: string,
  item: CustomListMediaInput,
  insertAtPosition?: number
): Promise<CustomList | null> {
  const current = getLocalCustomLists();
  const idx = current.findIndex((l) => l.id === listId);
  if (idx < 0) return null;

  const existingList = current[idx];
  const alreadyExists = existingList.items.some(
    (entry) => entry.tmdb_id === item.tmdb_id && entry.media_type === item.media_type
  );
  if (alreadyExists) return existingList;

  const now = new Date().toISOString();
  const newItem: CustomListItem = {
    id: generateUuid(),
    list_id: listId,
    tmdb_id: item.tmdb_id,
    media_type: item.media_type,
    title: item.title,
    poster_path: item.poster_path,
    backdrop_path: item.backdrop_path,
    release_year: item.release_year ?? null,
    position: existingList.items.length,
    note: item.note ?? null,
    added_at: now,
  };

  const nextItems = [...existingList.items];
  if (
    typeof insertAtPosition === 'number' &&
    Number.isFinite(insertAtPosition)
  ) {
    const clampedIndex = Math.max(0, Math.min(nextItems.length, Math.floor(insertAtPosition)));
    nextItems.splice(clampedIndex, 0, newItem);
  } else {
    nextItems.push(newItem);
  }

  const normalizedItems = nextItems.map((entry, pos) => ({ ...entry, position: pos }));
  const updatedList: CustomList = {
    ...existingList,
    items: normalizedItems,
    updated_at: now,
  };

  current[idx] = updatedList;
  invalidateFetchCache();
  saveLocalCustomLists(current, true);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const userId = await getCurrentUserId(supabase);
      if (userId) {
        const listOk = await ensureListSynced(supabase, userId, updatedList);
        if (listOk) {
          const itemsToSync =
            typeof insertAtPosition === 'number'
              ? normalizedItems
              : [normalizedItems[normalizedItems.length - 1]];
          const { error: itemsErr } = await supabase
            .from('user_list_items')
            .upsert(
              itemsToSync.map((entry) => toDbItemPayload(entry, userId)),
              { onConflict: 'list_id,tmdb_id,media_type' }
            );
          if (itemsErr) {
            if (isMissingTableError(itemsErr)) {
              warnMissingTablesOnce(itemsErr);
            } else {
              console.error('Supabase add user_list_items error:', itemsErr);
            }
          } else {
            markLocalListSynced(listId, userId);
          }
        }
      }
    } catch (err) {
      console.error('Error adding item to custom list in Supabase:', err);
    }
  }

  return updatedList;
}

export async function removeItemFromCustomList(
  listId: string,
  tmdbId: number,
  mediaType: MediaType
): Promise<{ list: CustomList | null; removedItem: CustomListItem | null }> {
  const current = getLocalCustomLists();
  const idx = current.findIndex((l) => l.id === listId);
  if (idx < 0) return { list: null, removedItem: null };

  const existingList = current[idx];
  const removedItem =
    existingList.items.find(
      (entry) => entry.tmdb_id === tmdbId && entry.media_type === mediaType
    ) || null;
  if (!removedItem) {
    return { list: existingList, removedItem: null };
  }

  const now = new Date().toISOString();
  const remainingItems = existingList.items
    .filter((entry) => !(entry.tmdb_id === tmdbId && entry.media_type === mediaType))
    .map((entry, pos) => ({ ...entry, position: pos }));

  const updatedList: CustomList = {
    ...existingList,
    items: remainingItems,
    updated_at: now,
  };

  current[idx] = updatedList;
  invalidateFetchCache();
  saveLocalCustomLists(current, true);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const userId = await getCurrentUserId(supabase);
      if (userId) {
        const { error: delErr } = await supabase
          .from('user_list_items')
          .delete()
          .match({
            list_id: listId,
            user_id: userId,
            tmdb_id: tmdbId,
            media_type: mediaType,
          });

        if (delErr) {
          if (isMissingTableError(delErr)) {
            warnMissingTablesOnce(delErr);
            return { list: updatedList, removedItem };
          }
          console.error('Supabase delete user_list_items error:', delErr);
        }

        if (remainingItems.length > 0) {
          const { error: posErr } = await supabase
            .from('user_list_items')
            .upsert(
              remainingItems.map((entry) => toDbItemPayload(entry, userId)),
              { onConflict: 'list_id,tmdb_id,media_type' }
            );
          if (posErr && !isMissingTableError(posErr)) {
            console.error('Supabase reindex user_list_items error:', posErr);
          }
        }

        await ensureListSynced(supabase, userId, updatedList);
        markLocalListSynced(listId, userId);
      }
    } catch (err) {
      console.error('Error removing item from custom list in Supabase:', err);
    }
  }

  return { list: updatedList, removedItem };
}

export async function toggleItemInCustomList(
  listId: string,
  item: CustomListMediaInput
): Promise<{ added: boolean; list: CustomList | null }> {
  const existingList = getLocalCustomListById(listId);
  if (!existingList) return { added: false, list: null };

  const exists = existingList.items.some(
    (entry) => entry.tmdb_id === item.tmdb_id && entry.media_type === item.media_type
  );

  if (exists) {
    const { list } = await removeItemFromCustomList(listId, item.tmdb_id, item.media_type);
    return { added: false, list };
  }

  const list = await addItemToCustomList(listId, item);
  return { added: true, list };
}

export async function reorderCustomListItems(
  listId: string,
  orderedKeys: string[]
): Promise<CustomList | null> {
  const current = getLocalCustomLists();
  const idx = current.findIndex((l) => l.id === listId);
  if (idx < 0) return null;

  const existingList = current[idx];
  const itemMap = new Map<string, CustomListItem>();
  for (const item of existingList.items) {
    itemMap.set(getCustomListItemKey(item.tmdb_id, item.media_type), item);
  }

  const reordered: CustomListItem[] = [];
  const used = new Set<string>();
  for (const key of orderedKeys) {
    const found = itemMap.get(key);
    if (found && !used.has(key)) {
      used.add(key);
      reordered.push(found);
    }
  }
  for (const item of existingList.items) {
    const key = getCustomListItemKey(item.tmdb_id, item.media_type);
    if (!used.has(key)) {
      reordered.push(item);
    }
  }

  const now = new Date().toISOString();
  const normalizedItems = reordered.map((entry, pos) => ({ ...entry, position: pos }));
  const updatedList: CustomList = {
    ...existingList,
    items: normalizedItems,
    updated_at: now,
  };

  current[idx] = updatedList;
  invalidateFetchCache();
  saveLocalCustomLists(current, true);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const userId = await getCurrentUserId(supabase);
      if (userId) {
        const listOk = await ensureListSynced(supabase, userId, updatedList);
        if (listOk && normalizedItems.length > 0) {
          const { error: itemsErr } = await supabase
            .from('user_list_items')
            .upsert(
              normalizedItems.map((entry) => toDbItemPayload(entry, userId)),
              { onConflict: 'list_id,tmdb_id,media_type' }
            );
          if (itemsErr) {
            if (isMissingTableError(itemsErr)) {
              warnMissingTablesOnce(itemsErr);
            } else {
              console.error('Supabase reorder user_list_items error:', itemsErr);
            }
          } else {
            markLocalListSynced(listId, userId);
          }
        }
      }
    } catch (err) {
      console.error('Error reordering custom list items in Supabase:', err);
    }
  }

  return updatedList;
}

export async function updateCustomListItemNote(
  listId: string,
  tmdbId: number,
  mediaType: MediaType,
  note: string | null
): Promise<CustomList | null> {
  const current = getLocalCustomLists();
  const idx = current.findIndex((l) => l.id === listId);
  if (idx < 0) return null;

  const existingList = current[idx];
  const itemIdx = existingList.items.findIndex(
    (entry) => entry.tmdb_id === tmdbId && entry.media_type === mediaType
  );
  if (itemIdx < 0) return existingList;

  const cleanNote = note?.trim().slice(0, 280) || null;
  const now = new Date().toISOString();
  const updatedItem: CustomListItem = {
    ...existingList.items[itemIdx],
    note: cleanNote,
  };
  const nextItems = [...existingList.items];
  nextItems[itemIdx] = updatedItem;

  const updatedList: CustomList = {
    ...existingList,
    items: nextItems,
    updated_at: now,
  };

  current[idx] = updatedList;
  invalidateFetchCache();
  saveLocalCustomLists(current, true);

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const userId = await getCurrentUserId(supabase);
      if (userId) {
        const listOk = await ensureListSynced(supabase, userId, updatedList);
        if (listOk) {
          const { error: itemErr } = await supabase
            .from('user_list_items')
            .upsert(toDbItemPayload(updatedItem, userId), {
              onConflict: 'list_id,tmdb_id,media_type',
            });
          if (itemErr) {
            if (isMissingTableError(itemErr)) {
              warnMissingTablesOnce(itemErr);
            } else {
              console.error('Supabase update user_list_items note error:', itemErr);
            }
          } else {
            markLocalListSynced(listId, userId);
          }
        }
      }
    } catch (err) {
      console.error('Error updating list item note in Supabase:', err);
    }
  }

  return updatedList;
}
