'use client';

import { useCallback, useState } from 'react';
import {
  addBookmark,
  ApiError,
  errorMessage,
  loadSecretBookmarks,
  removeBookmark,
} from '@/lib/api';
import { validateBookmarkInput, type AddResult } from '@/lib/bookmarks';
import type { Bookmark } from '@/lib/types';

/** Hidden bookmark list. The code is checked by the route handler in the cloud. */
export function useSecretBookmarks(
  flash: (message: string) => void,
  onUnauthorized: () => void,
) {
  const [items, setItems] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(false);

  const clear = useCallback(() => setItems([]), []);

  const handleError = useCallback(
    (error: unknown, fallback: string) => {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }
      flash(`${fallback} ${errorMessage(error)}`);
    },
    [flash, onUnauthorized],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await loadSecretBookmarks());
    } catch (error) {
      handleError(error, 'Could not load secret links.');
    } finally {
      setLoading(false);
    }
  }, [handleError]);

  const add = useCallback(
    async (rawLabel: string, rawUrl: string): Promise<AddResult> => {
      const input = validateBookmarkInput(rawLabel, rawUrl);
      if (!input.ok) return input;
      try {
        const item = await addBookmark('secret_bookmarks', input.label, input.url);
        setItems((current) => [item, ...current]);
        flash('Saved.');
        return { ok: true };
      } catch (error) {
        handleError(error, 'Could not save the secret link.');
        return { ok: false, message: 'Could not save the secret link.', invalid: null };
      }
    },
    [flash, handleError],
  );

  const remove = useCallback(
    async (id: number) => {
      try {
        await removeBookmark('secret_bookmarks', id);
        setItems((current) => current.filter((item) => item.id !== id));
      } catch (error) {
        handleError(error, 'Could not delete that secret link.');
      }
    },
    [handleError],
  );

  return { items, loading, load, add, remove, clear };
}
