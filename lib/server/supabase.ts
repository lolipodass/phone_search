/**
 * Server-side Supabase REST access. Keeping this in route handlers leaves a
 * clear home for future cloud logic while avoiding a heavy SDK dependency.
 */
import type { Bookmark, Engine, HistoryItem } from '@/lib/types';
import { supabaseConfig } from './config';

const RECENT = 'order=created_at.desc,id.desc&limit=100';
const TABLES = {
  bookmarks: 'bookmarks',
  secret_bookmarks: 'secret_bookmarks',
} as const;

export type BookmarkKind = keyof typeof TABLES;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { url, key } = supabaseConfig();
  const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    let detail = '';
    try {
      const body = (await response.json()) as {
        message?: string;
        error_description?: string;
        error?: string;
      };
      detail = body.message || body.error_description || body.error || '';
    } catch {
      // Error bodies are not always JSON.
    }
    throw new Error(detail || `Request failed (${response.status})`);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** RPCs returning a composite row may come back as an object or a one-item array. */
function first<T>(value: T | T[]): T {
  return Array.isArray(value) ? value[0] : value;
}

export function getHistory(): Promise<HistoryItem[]> {
  return request<HistoryItem[]>(`/search_history?select=id,query,engine,created_at&${RECENT}`);
}

export function getBookmarks(kind: BookmarkKind): Promise<Bookmark[]> {
  return request<Bookmark[]>(`/${TABLES[kind]}?select=id,label,url,created_at&${RECENT}`);
}

export async function addSearch(query: string, engine: Engine): Promise<HistoryItem> {
  const data = await request<HistoryItem | HistoryItem[]>('/rpc/add_search', {
    method: 'POST',
    body: JSON.stringify({ p_query: query, p_engine: engine }),
  });
  return first(data);
}

export async function addBookmarkRecord(
  kind: BookmarkKind,
  label: string,
  url: string,
): Promise<Bookmark> {
  const rpc = kind === 'bookmarks' ? 'add_bookmark' : 'add_secret_bookmark';
  const data = await request<Bookmark | Bookmark[]>(`/rpc/${rpc}`, {
    method: 'POST',
    body: JSON.stringify({ p_label: label, p_url: url }),
  });
  return first(data);
}

export async function deleteHistory(id: number): Promise<void> {
  await request<void>(`/search_history?id=eq.${id}`, { method: 'DELETE' });
}

export async function clearHistory(): Promise<void> {
  await request<void>('/search_history?id=gt.0', { method: 'DELETE' });
}

export async function deleteBookmark(kind: BookmarkKind, id: number): Promise<void> {
  await request<void>(`/${TABLES[kind]}?id=eq.${id}`, { method: 'DELETE' });
}
