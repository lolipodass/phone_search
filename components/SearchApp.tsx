'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import AddBookmarkForm from '@/components/AddBookmarkForm';
import BookmarkList from '@/components/BookmarkList';
import HistoryPanel from '@/components/HistoryPanel';
import SearchBar from '@/components/SearchBar';
import { useCloudData } from '@/hooks/useCloudData';
import { useSecretBookmarks } from '@/hooks/useSecretBookmarks';
import { useShortcuts } from '@/hooks/useShortcuts';
import { openBookmark, recordSearch } from '@/lib/api';
import { ENGINES } from '@/lib/constants';
import { focusLater } from '@/lib/focus';
import { normalizeUrl, searchUrl } from '@/lib/url';
import type { Engine, HistoryItem, View } from '@/lib/types';

export default function SearchApp() {
  const [engine, setEngine] = useState<Engine>('ddg');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('history');
  const [label, setLabel] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [secretLabel, setSecretLabel] = useState('');
  const [secretUrl, setSecretUrl] = useState('');
  const [message, setMessage] = useState('');
  const [commandArmed, setCommandArmed] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLInputElement>(null);
  const secretLabelRef = useRef<HTMLInputElement>(null);
  const historyRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const bookmarkRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const commandArmedRef = useRef(false);
  const passwordBufferRef = useRef('');

  const flash = useCallback((text: string) => setMessage(text), []);
  const setCommandArmedState = useCallback((armed: boolean) => {
    commandArmedRef.current = armed;
    setCommandArmed(armed);
  }, []);

  const data = useCloudData(flash);
  // A 401 from the secret route locks the panel. The ref breaks the cycle
  // between `lock` and the hook that needs to call it.
  const lockRef = useRef<() => void>(() => {});
  const handleUnauthorized = useCallback(() => lockRef.current(), []);
  const secret = useSecretBookmarks(flash, handleUnauthorized);

  useEffect(() => {
    void data.loadAll();
  }, [data.loadAll]);

  /** Leaving the hidden area forgets everything immediately. */
  const lock = useCallback(() => {
    secret.clear();
    setSecretLabel('');
    setSecretUrl('');
    passwordBufferRef.current = '';
    setCommandArmedState(false);
    setView('history');
  }, [secret.clear, setCommandArmedState]);
  lockRef.current = lock;

  const focusSearch = useCallback(() => focusLater(() => searchRef.current), []);

  const goToHistoryRow = useCallback((index: number) => {
    setView('history');
    focusLater(() => historyRefs.current[index] ?? null);
  }, []);

  const runSearch = useCallback(
    async (text: string, selectedEngine: Engine, saveHistory = true) => {
      const value = text.trim();
      if (!value) {
        flash('Type something to search.');
        searchRef.current?.focus();
        return;
      }

      let target = '';
      if (selectedEngine === 'url') {
        const normalized = normalizeUrl(value);
        if (!normalized) {
          flash('Enter a valid web address (http or https).');
          searchRef.current?.focus();
          return;
        }
        target = normalized;
      } else {
        target = searchUrl(selectedEngine, value);
      }

      // Secret searches deliberately skip history. Elsewhere a storage failure
      // must never block the search itself.
      if (saveHistory) {
        try {
          await recordSearch(value, selectedEngine);
        } catch {
          // Search still works without history.
        }
      }

      window.location.href = target;
    },
    [flash],
  );

  /** Click the engine tag on a history row to rerun that query elsewhere. */
  const runOtherEngine = useCallback(
    (item: HistoryItem) => {
      const next: Engine = item.engine === 'google' ? 'ddg' : 'google';
      setEngine(next);
      void runSearch(item.query, next);
    },
    [runSearch],
  );

  const makeBookmarkFromHistory = useCallback(
    (item: HistoryItem) => {
      const target = searchUrl(item.engine, item.query);
      if (!target) {
        flash('This history item has no valid URL.');
        return;
      }
      setLabel(item.query);
      setUrlInput(target);
      setView('links');
      flash('Edit the name if you like, then press Add.');
      focusLater(() => labelRef.current);
    },
    [flash],
  );

  /** 1-3 select the search mode, 4-5 select the panel, then focus its first control. */
  const applyShortcut = useCallback(
    (digit: number) => {
      if (digit >= 1 && digit <= 3) {
        setEngine(ENGINES[digit - 1]);
        focusSearch();
      } else if (digit === 4) {
        lock();
        focusSearch();
      } else if (digit === 5) {
        lock();
        setView('links');
        focusLater(
          () => bookmarkRefs.current.find((row) => row !== null) ?? labelRef.current,
        );
      }
    },
    [focusSearch, lock],
  );

  const unlock = useCallback(() => {
    setView('secret');
    setMessage('');
    void secret.load();
    focusSearch();
  }, [secret.load, focusSearch]);

  useShortcuts({
    view,
    passwordBufferRef,
    commandArmedRef,
    setCommandArmedState,
    onShortcut: applyShortcut,
    onGoToHistoryRow: goToHistoryRow,
    onFocusSearch: focusSearch,
    onUnlock: unlock,
    onLock: lock,
    onMessage: flash,
  });

  const addLink = useCallback(async () => {
    const result = await data.addLink(label, urlInput);
    if (result.ok) {
      setLabel('');
      setUrlInput('');
    } else if (result.invalid === 'label') {
      labelRef.current?.focus();
    }
  }, [data.addLink, label, urlInput]);

  const addSecret = useCallback(async () => {
    const result = await secret.add(secretLabel, secretUrl);
    if (result.ok) {
      setSecretLabel('');
      setSecretUrl('');
    } else if (result.invalid === 'label') {
      secretLabelRef.current?.focus();
    }
  }, [secret.add, secretLabel, secretUrl]);

  return (
    <main className="app">
      <a className="skip" href="#search-input">
        Skip to search
      </a>

      <SearchBar
        engine={engine}
        onEngineChange={setEngine}
        query={query}
        onQueryChange={setQuery}
        onSubmit={() => void runSearch(query, engine, view !== 'secret')}
        hasHistory={data.history.length > 0}
        onHistoryArrow={() => goToHistoryRow(0)}
        view={view}
        commandArmed={commandArmed}
        loading={data.loading}
        message={message}
        inputRef={searchRef}
      />

      <div className="segment views" role="group" aria-label="Panel">
        {(['history', 'links'] as View[]).map((option, index) => (
          <button
            key={option}
            type="button"
            className={`view${view === option ? ' active' : ''}`}
            aria-pressed={view === option}
            aria-keyshortcuts={String(index + 4)}
            onClick={() => {
              if (view === 'secret') {
                lock();
                if (option === 'links') setView('links');
              } else {
                setView(option);
              }
            }}
          >
            <span className="key-hint">{index + 4}</span>
            <span>{option === 'history' ? 'History' : 'Links'}</span>
          </button>
        ))}
      </div>

      <div className="panel">
        {view === 'history' ? (
          <HistoryPanel
            items={data.history}
            loading={data.loading}
            rowRefs={historyRefs}
            onRun={(item) => void runSearch(item.query, item.engine, false)}
            onSwapEngine={runOtherEngine}
            onBookmark={makeBookmarkFromHistory}
            onDelete={(id) => void data.removeHistory(id)}
            onClear={() => void data.clear()}
            onLeaveTop={() => searchRef.current?.focus()}
          />
        ) : view === 'links' ? (
          <>
            <BookmarkList
              variant="links"
              items={data.bookmarks}
              loading={data.loading}
              rowRefs={bookmarkRefs}
              onOpen={openBookmark}
              onDelete={(id) => void data.removeLink(id)}
            />
            <AddBookmarkForm
              variant="links"
              label={label}
              url={urlInput}
              onLabelChange={setLabel}
              onUrlChange={setUrlInput}
              onSubmit={() => void addLink()}
              labelRef={labelRef}
            />
          </>
        ) : (
          <div className="secret-panel" aria-label="Secret links">
            <BookmarkList
              variant="secret"
              items={secret.items}
              loading={secret.loading}
              onOpen={openBookmark}
              onDelete={(id) => void secret.remove(id)}
            />
            <AddBookmarkForm
              variant="secret"
              label={secretLabel}
              url={secretUrl}
              onLabelChange={setSecretLabel}
              onUrlChange={setSecretUrl}
              onSubmit={() => void addSecret()}
              labelRef={secretLabelRef}
            />
          </div>
        )}
      </div>
    </main>
  );
}
