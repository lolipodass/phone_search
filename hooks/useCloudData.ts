'use client';

import { useCallback, useState } from 'react';
import {
  addBookmark,
  clearHistory as apiClearHistory,
  errorMessage,
  loadState,
  removeBookmark as apiRemoveBookmark,
  removeHistory as apiRemoveHistory,
} from '@/lib/api';
import { validateBookmarkInput, type AddResult } from '@/lib/bookmarks';
import type { Bookmark, HistoryItem } from '@/lib/types';

/** History and normal bookmarks. Mutations update local state in place: no extra GET. */
export function useCloudData(flash: (message: string) => void) {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    flash('');
    try {
      const state = await loadState();
      setHistory(state.history);
      setBookmarks(state.bookmarks);
    } catch (error) {
      flash(`Could not load cloud data. ${errorMessage(error)}`);
    } finally {
      setLoading(false);
    }
  }, [flash]);

  const removeHistory = useCallback(
    async (id: number) => {
      try {
        await apiRemoveHistory(id);
        setHistory((current) => current.filter((item) => item.id !== id));
      } catch {
        flash('Could not delete that entry.');
      }
    },
    [flash],
  );

  const clear = useCallback(async () => {
    try {
      await apiClearHistory();
      setHistory([]);
      flash('History cleared.');
    } catch {
      flash('Could not clear history.');
    }
  }, [flash]);

  const addLink = useCallback(
    async (rawLabel: string, rawUrl: string): Promise<AddResult> => {
      const input = validateBookmarkInput(rawLabel, rawUrl);
      if (!input.ok) return input;
      try {
        const item = await addBookmark('bookmarks', input.label, input.url);
        setBookmarks((current) => [item, ...current]);
        flash('Link saved.');
        return { ok: true };
      } catch (error) {
        flash(`Could not save the link. ${errorMessage(error)}`);
        return { ok: false, message: 'Could not save the link.', invalid: null };
      }
    },
    [flash],
  );

  const removeLink = useCallback(
    async (id: number) => {
      try {
        await apiRemoveBookmark('bookmarks', id);
        setBookmarks((current) => current.filter((item) => item.id !== id));
      } catch {
        flash('Could not delete that link.');
      }
    },
    [flash],
  );

  return { history, bookmarks, loading, loadAll, removeHistory, clear, addLink, removeLink };
}
