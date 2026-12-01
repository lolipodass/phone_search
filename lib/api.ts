/** Browser-side access to our Vercel route handlers. */
import { SECRET_CODE } from './config';
import type { Bookmark, Engine, HistoryItem } from './types';
import { normalizeUrl } from './url';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    cache: 'no-store',
  });

  if (!response.ok) {
    let message = '';
    try {
      const body = (await response.json()) as { error?: string; message?: string };
      message = body.error || body.message || '';
    } catch {
      // Error bodies are not always JSON.
    }
    throw new ApiError(message || `Request failed (${response.status})`, response.status);
  }

  return (await response.json()) as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

export interface CloudState {
  history: HistoryItem[];
  bookmarks: Bookmark[];
}

export function loadState(): Promise<CloudState> {
  return request<CloudState>('/api/state');
}

export async function recordSearch(query: string, engine: Engine): Promise<HistoryItem> {
  const { item } = await request<{ item: HistoryItem }>('/api/history', {
    method: 'POST',
    body: JSON.stringify({ query, engine }),
  });
  return item;
}

export function removeHistory(id: number): Promise<{ ok: true }> {
  return request(`/api/history?id=${id}`, { method: 'DELETE' });
}

export function clearHistory(): Promise<{ ok: true }> {
  return request('/api/history?all=1', { method: 'DELETE' });
}

export type BookmarkKind = 'bookmarks' | 'secret_bookmarks';

function bookmarkPath(kind: BookmarkKind): string {
  return kind === 'bookmarks' ? '/api/bookmarks' : '/api/secret-bookmarks';
}

function secretHeaders(): Record<string, string> {
  return { 'x-secret-code': SECRET_CODE };
}

export async function addBookmark(
  kind: BookmarkKind,
  label: string,
  url: string,
): Promise<Bookmark> {
  const { item } = await request<{ item: Bookmark }>(bookmarkPath(kind), {
    method: 'POST',
    headers: kind === 'secret_bookmarks' ? secretHeaders() : undefined,
    body: JSON.stringify({ label, url }),
  });
  return item;
}

export function removeBookmark(kind: BookmarkKind, id: number): Promise<{ ok: true }> {
  return request(`${bookmarkPath(kind)}?id=${id}`, {
    method: 'DELETE',
    headers: kind === 'secret_bookmarks' ? secretHeaders() : undefined,
  });
}

export async function loadSecretBookmarks(): Promise<Bookmark[]> {
  const { items } = await request<{ items: Bookmark[] }>('/api/secret-bookmarks', {
    headers: secretHeaders(),
  });
  return items;
}

/** Open a saved link, falling back to the stored value if it cannot be normalized. */
export function openBookmark(item: Bookmark): void {
  window.location.href = normalizeUrl(item.url) ?? item.url;
}
