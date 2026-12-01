'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ENGINE_LABEL,
  ENGINES,
  type Bookmark,
  type Engine,
  type HistoryItem,
} from '@/lib/types';
import { hostnameOf, normalizeUrl, searchUrl } from '@/lib/url';
import { SECRET_CODE } from '@/lib/config';
import { useKeyController, type KeyField } from '@/hooks/useKeyController';
import Game from './Game';

type View = 'history' | 'links' | 'secret' | 'game';

export default function SearchApp() {
  const [engine, setEngine] = useState<Engine>('ddg');
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [view, setView] = useState<View>('history');
  const [label, setLabel] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [secretBookmarks, setSecretBookmarks] = useState<Bookmark[]>([]);
  const [secretLabel, setSecretLabel] = useState('');
  const [secretUrl, setSecretUrl] = useState('');
  const [secretLoading, setSecretLoading] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLInputElement>(null);
  const urlFieldRef = useRef<HTMLInputElement>(null);
  const secretLabelRef = useRef<HTMLInputElement>(null);
  const secretUrlRef = useRef<HTMLInputElement>(null);
  const historyRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const bookmarkRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const secretRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const historyGridRef = useRef<HTMLDivElement>(null);
  const bookmarksGridRef = useRef<HTMLDivElement>(null);
  const secretGridRef = useRef<HTMLDivElement>(null);
  const searchDisplayRef = useRef<HTMLButtonElement>(null);

  /** Wait one tick so a focus target exists after a view switch re-renders. */
  const focusLater = (getNode: () => HTMLElement | null | undefined) => {
    window.setTimeout(() => getNode()?.focus(), 0);
  };

  const flash = (text: string) => setMessage(text);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const [historyResponse, bookmarksResponse] = await Promise.all([
        fetch('/api/history', { cache: 'no-store' }),
        fetch('/api/bookmarks', { cache: 'no-store' }),
      ]);
      if (!historyResponse.ok || !bookmarksResponse.ok) {
        throw new Error('Could not load cloud data. Check the Supabase environment variables.');
      }
      const historyData = await historyResponse.json();
      const bookmarksData = await bookmarksResponse.json();
      setHistory(historyData.items ?? []);
      setBookmarks(bookmarksData.items ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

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
          await fetch('/api/history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: value, engine: selectedEngine }),
          });
        } catch {
          // Search still works without history.
        }
      }

      window.location.href = target;
    },
    [],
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

  const addBookmark = useCallback(async () => {
    const cleanLabel = label.trim();
    const normalized = normalizeUrl(urlInput);

    if (!cleanLabel) {
      flash('Give the link a name.');
      labelRef.current?.focus();
      return;
    }
    if (!normalized) {
      flash('Enter a valid web address (http or https).');
      return;
    }

    try {
      const response = await fetch('/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: cleanLabel, url: normalized }),
      });
      if (!response.ok) throw new Error('Could not save the link.');
      setLabel('');
      setUrlInput('');
      setMessage('Link saved.');
      await loadAll();
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Could not save the link.');
    }
  }, [label, urlInput, loadAll]);

  const makeBookmarkFromHistory = useCallback((item: HistoryItem) => {
    const target = searchUrl(item.engine, item.query);
    if (!target) {
      flash('This history item has no valid URL.');
      return;
    }
    setLabel(item.query);
    setUrlInput(target);
    setView('links');
    setMessage('Edit the name if you like, then press Add.');
    focusLater(() => labelRef.current);
  }, []);

  const removeHistory = useCallback(async (id: number) => {
    try {
      const response = await fetch(`/api/history?id=${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Could not delete.');
      setHistory((current) => current.filter((item) => item.id !== id));
    } catch {
      flash('Could not delete that entry.');
    }
  }, []);

  const clearHistory = useCallback(async () => {
    try {
      const response = await fetch('/api/history?all=1', { method: 'DELETE' });
      if (!response.ok) throw new Error('Could not clear.');
      setHistory([]);
      setMessage('History cleared.');
    } catch {
      flash('Could not clear history.');
    }
  }, []);

  const removeBookmark = useCallback(async (id: number) => {
    try {
      const response = await fetch(`/api/bookmarks?id=${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Could not delete.');
      setBookmarks((current) => current.filter((item) => item.id !== id));
    } catch {
      flash('Could not delete that link.');
    }
  }, []);

  const openBookmark = useCallback((item: Bookmark) => {
    window.location.href = normalizeUrl(item.url) ?? item.url;
  }, []);

  /** Leaving the hidden area forgets everything immediately. */
  const lock = useCallback(() => {
    setSecretBookmarks([]);
    setSecretLabel('');
    setSecretUrl('');
    setView('history');
  }, []);

  const loadSecretBookmarks = useCallback(async () => {
    setSecretLoading(true);
    try {
      const response = await fetch('/api/secret-bookmarks', {
        headers: { 'x-secret-code': SECRET_CODE },
        cache: 'no-store',
      });
      if (response.status === 401) {
        lock();
        return;
      }
      if (!response.ok) throw new Error('Could not load secret links.');
      const data = await response.json();
      setSecretBookmarks(data.items ?? []);
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Could not load secret links.');
    } finally {
      setSecretLoading(false);
    }
  }, [lock]);

  const unlock = useCallback(() => {
    setView('secret');
    setMessage('');
    void loadSecretBookmarks();
    focusLater(() => searchRef.current);
  }, [loadSecretBookmarks]);

  const addSecretBookmark = useCallback(async () => {
    const cleanLabel = secretLabel.trim();
    const normalized = normalizeUrl(secretUrl);

    if (!cleanLabel) {
      flash('Give the link a name.');
      secretLabelRef.current?.focus();
      return;
    }
    if (!normalized) {
      flash('Enter a valid web address (http or https).');
      return;
    }

    try {
      const response = await fetch('/api/secret-bookmarks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-secret-code': SECRET_CODE,
        },
        body: JSON.stringify({ label: cleanLabel, url: normalized }),
      });
      if (response.status === 401) {
        lock();
        return;
      }
      if (!response.ok) throw new Error('Could not save the secret link.');
      setSecretLabel('');
      setSecretUrl('');
      setMessage('Saved.');
      await loadSecretBookmarks();
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Could not save the secret link.');
    }
  }, [secretLabel, secretUrl, loadSecretBookmarks, lock]);

  const removeSecretBookmark = useCallback(
    async (id: number) => {
      try {
        const response = await fetch(`/api/secret-bookmarks?id=${id}`, {
          method: 'DELETE',
          headers: { 'x-secret-code': SECRET_CODE },
        });
        if (response.status === 401) {
          lock();
          return;
        }
        if (!response.ok) throw new Error('Could not delete.');
        setSecretBookmarks((current) => current.filter((item) => item.id !== id));
      } catch {
        flash('Could not delete that secret link.');
      }
    },
    [lock],
  );

  const openSecretBookmark = useCallback((item: Bookmark) => {
    window.location.href = normalizeUrl(item.url) ?? item.url;
  }, []);

  type GridKind = 'history' | 'links' | 'secret';
  type GridDirection = 'up' | 'down' | 'left' | 'right';

  /** Read the real column count from the rendered CSS grid. */
  const gridColumns = (grid: HTMLDivElement | null): number => {
    if (!grid) return 3;
    const tracks = window.getComputedStyle(grid).gridTemplateColumns
      .split(' ')
      .filter(Boolean).length;
    return tracks || 3;
  };

  /** Move focus by grid position, not by DOM order. */
  const moveGridFocus = (
    kind: GridKind,
    index: number,
    direction: GridDirection,
  ) => {
    const rows =
      kind === 'history'
        ? historyRefs.current
        : kind === 'links'
          ? bookmarkRefs.current
          : secretRefs.current;
    const grid =
      kind === 'history'
        ? historyGridRef.current
        : kind === 'links'
          ? bookmarksGridRef.current
          : secretGridRef.current;
    const present = rows.filter((row): row is HTMLButtonElement => row !== null);
    if (!present.length) return;

    const columns = gridColumns(grid);
    let next = index;
    if (direction === 'left') next = index - 1;
    else if (direction === 'right') next = index + 1;
    else if (direction === 'up') next = index - columns;
    else if (direction === 'down') next = index + columns;

    present[Math.max(0, Math.min(present.length - 1, next))]?.focus();
  };

  /** Shared arrow handler for every button inside a tile. */
  const onTileKeyDown =
    (kind: GridKind, index: number) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
      const directions: Record<string, GridDirection> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      moveGridFocus(kind, index, direction);
    };

  /** 1-3 select the search mode, 4-5 select the panel, then focus its first control. */
  const applyShortcut = useCallback((digit: number) => {
    if (digit >= 1 && digit <= 3) {
      setEngine(ENGINES[digit - 1]);
      focusLater(() => searchRef.current);
    } else if (digit === 4) {
      lock();
      focusLater(() => searchRef.current);
    } else if (digit === 5) {
      lock();
      setView('links');
      focusLater(
        () => bookmarkRefs.current.find((row) => row !== null) ?? labelRef.current,
      );
    } else if (digit === 6) {
      lock();
      setView('game');
    }
  }, [lock]);

  const fields: KeyField[] = [
    { key: 'search', ref: searchRef, value: query, setValue: setQuery },
    { key: 'name', ref: labelRef, value: label, setValue: setLabel },
    { key: 'url', ref: urlFieldRef, value: urlInput, setValue: setUrlInput },
    { key: 'secretName', ref: secretLabelRef, value: secretLabel, setValue: setSecretLabel },
    { key: 'secretUrl', ref: secretUrlRef, value: secretUrl, setValue: setSecretUrl },
  ];

  const keyboard = useKeyController({
    fields,
    onShortcut: applyShortcut,
    onCode: unlock,
    onLock: lock,
    isSecret: view === 'secret',
    suspended: view === 'game',
    onModeChange: (nextMode, activeFieldKey) => {
      if (nextMode !== 'select') return;
      const refs: Record<string, React.RefObject<HTMLInputElement | null>> = {
        search: searchRef,
        name: labelRef,
        url: urlFieldRef,
        secretName: secretLabelRef,
        secretUrl: secretUrlRef,
      };
      focusLater(() => refs[activeFieldKey]?.current);
    },
  });

  /** In T9 mode show a non-focusable display; never focus a real input. */
  const asT9Field = (
    key: string,
    input: React.ReactNode,
    value: string,
    placeholder: string,
    ariaLabel: string,
    onEnter: () => void,
    onArrow?: (event: React.KeyboardEvent<HTMLButtonElement>) => void,
  ) => {
    if (keyboard.mode !== 'type') return input;
    return (
      <button
        ref={key === 'search' ? searchDisplayRef : undefined}
        type="button"
        className={`field-display${keyboard.activeKey === key ? ' active' : ''}`}
        aria-label={ariaLabel}
        onClick={() => keyboard.setActiveKey(key)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onEnter();
          } else {
            onArrow?.(event);
          }
        }}
      >
        <span className={value ? 'display-value' : 'display-placeholder'}>
          {value || placeholder}
        </span>
      </button>
    );
  };

  const submitSearch = () => {
    void runSearch(query, engine, view !== 'secret');
  };

  const searchPlaceholder =
    view === 'secret'
      ? 'Search, no history…'
      : engine === 'url'
        ? 'https://site.com'
        : 'Search…';

  if (view === 'game') {
    return (
      <main className="app game-host">
        <Game
          onExit={() => {
            setView('history');
            focusLater(() => searchDisplayRef.current ?? searchRef.current);
          }}
        />
      </main>
    );
  }

  return (
    <main className="app">
      <a className="skip" href="#search-input">
        Skip to search
      </a>

      <div className="header">
        <span className="brand">Cloud Search</span>
        <div className="segment" role="group" aria-label="Search mode">
          {ENGINES.map((option, index) => (
            <button
              key={option}
              type="button"
              className={`seg${engine === option ? ' active' : ''}`}
              aria-pressed={engine === option}
              aria-keyshortcuts={String(index + 1)}
              onClick={() => setEngine(option)}
            >
              <span className="key-hint">{index + 1}</span>
              <span>{ENGINE_LABEL[option]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mode-badge" aria-hidden="true">
        {keyboard.mode === 'type' ? `T9 ${keyboard.lang.toUpperCase()}` : 'SEL'}
      </div>

      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
      >
        {asT9Field(
          'search',
          <input
            id="search-input"
            ref={searchRef}
            className="search-input"
            type="text"
            inputMode={engine === 'url' ? 'url' : 'search'}
            enterKeyHint="go"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder={searchPlaceholder}
            aria-label={engine === 'url' ? 'Website address' : 'Search query'}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              keyboard.onPlainChange('search', event.target.value);
            }}
            onFocus={() => keyboard.onFocusField('search', query)}
            onKeyDown={(event) => {
              if (view === 'secret' || !history.length) return;
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                moveGridFocus('history', 0, 'down');
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                moveGridFocus('history', historyRefs.current.length - 1, 'up');
              }
            }}
          />,
          query,
          searchPlaceholder,
          'Search query',
          submitSearch,
          (event) => {
            if (view === 'secret' || !history.length) return;
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              moveGridFocus('history', 0, 'down');
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              moveGridFocus('history', historyRefs.current.length - 1, 'up');
            }
          },
        )}
        <button className="go" type="submit" aria-label="Search or open address">
          Go
        </button>
      </form>

      {keyboard.mode === 'type' && keyboard.digits && (
        <div className="candidates" aria-label="Word suggestions">
          {keyboard.candidates.length === 0 && (
            <span className="candidate-empty">{keyboard.digits}</span>
          )}
          {keyboard.candidates.map((word, index) => (
            <button
              key={`${word}-${index}`}
              type="button"
              className={`candidate${keyboard.candidateIndex === index ? ' active' : ''}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => keyboard.pickCandidate(index)}
            >
              {word}
            </button>
          ))}
        </div>
      )}

      <div className="hint">
        {keyboard.mode === 'type'
          ? '2-9 letters · 0 space · 1 del · # RU/EN · * select'
          : '1-3 mode · 4/5 view · 6 game · * type'}
      </div>
      <div className="status" role="status" aria-live="polite">
        {loading ? 'Loading…' : message}
      </div>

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
        <button
          type="button"
          className="view"
          aria-keyshortcuts="6"
          onClick={() => {
            lock();
            setView('game');
          }}
        >
          <span className="key-hint">6</span>
          <span>Game</span>
        </button>
      </div>

      <div className="panel">
        {view === 'history' ? (
          <>
            <button className="clear" type="button" onClick={() => void clearHistory()}>
              Clear all
            </button>
            <div ref={historyGridRef} className="grid" aria-label="Search history">
              {!loading && history.length === 0 && (
                <div className="empty">No searches yet.</div>
              )}
              {history.map((item, index) => (
                <div className="tile" key={item.id}>
                  <button
                    ref={(node) => {
                      historyRefs.current[index] = node;
                    }}
                    className="tile-main"
                    type="button"
                    title={`Run search: ${item.query}`}
                    onClick={() => void runSearch(item.query, item.engine, false)}
                    onKeyDown={onTileKeyDown('history', index)}
                  >
                    {item.query}
                  </button>
                  <button
                    className="tile-tag tag-btn"
                    type="button"
                    title={`Search again in ${item.engine === 'google' ? 'DuckDuckGo' : 'Google'}`}
                    aria-label={`Search ${item.query} in ${item.engine === 'google' ? 'DuckDuckGo' : 'Google'}`}
                    onClick={() => runOtherEngine(item)}
                    onKeyDown={onTileKeyDown('history', index)}
                  >
                    {ENGINE_LABEL[item.engine]}
                  </button>
                  <button
                    className="tile-act tile-star"
                    type="button"
                    title="Save as bookmark"
                    aria-label={`Save ${item.query} as bookmark`}
                    onClick={() => makeBookmarkFromHistory(item)}
                    onKeyDown={onTileKeyDown('history', index)}
                  >
                    ☆
                  </button>
                  <button
                    className="tile-act tile-del"
                    type="button"
                    title="Delete"
                    aria-label={`Delete ${item.query} from history`}
                    onClick={() => void removeHistory(item.id)}
                    onKeyDown={onTileKeyDown('history', index)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : view === 'links' ? (
          <>
            <div ref={bookmarksGridRef} className="grid" aria-label="Bookmarks">
              {!loading && bookmarks.length === 0 && (
                <div className="empty">No links saved.</div>
              )}
              {bookmarks.map((item, index) => (
                <div className="tile" key={item.id}>
                  <button
                    ref={(node) => {
                      bookmarkRefs.current[index] = node;
                    }}
                    className="tile-main bookmark"
                    type="button"
                    title={item.url}
                    onClick={() => openBookmark(item)}
                    onKeyDown={onTileKeyDown('links', index)}
                  >
                    <span className="bm-label">{item.label}</span>
                    <span className="bm-host">{hostnameOf(item.url)}</span>
                  </button>
                  <button
                    className="tile-act tile-del"
                    type="button"
                    title="Delete"
                    aria-label={`Delete bookmark ${item.label}`}
                    onClick={() => void removeBookmark(item.id)}
                    onKeyDown={onTileKeyDown('links', index)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="add-form">
              {asT9Field(
                'name',
                <input
                  ref={labelRef}
                  className="add-input"
                  type="text"
                  placeholder="Name"
                  aria-label="Bookmark name"
                  value={label}
                  onChange={(event) => {
                    setLabel(event.target.value);
                    keyboard.onPlainChange('name', event.target.value);
                  }}
                  onFocus={() => keyboard.onFocusField('name', label)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void addBookmark();
                    }
                  }}
                />,
                label,
                'Name',
                'Bookmark name',
                () => void addBookmark(),
              )}
              <div className="add-url-row">
                {asT9Field(
                  'url',
                  <input
                    ref={urlFieldRef}
                    className="add-input"
                    type="url"
                    inputMode="url"
                    placeholder="https://site.com"
                    aria-label="Bookmark address"
                    value={urlInput}
                    onChange={(event) => {
                      setUrlInput(event.target.value);
                      keyboard.onPlainChange('url', event.target.value);
                    }}
                    onFocus={() => keyboard.onFocusField('url', urlInput)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void addBookmark();
                      }
                    }}
                  />,
                  urlInput,
                  'https://site.com',
                  'Bookmark address',
                  () => void addBookmark(),
                )}
                <button className="add-btn" type="button" onClick={() => void addBookmark()}>
                  Add
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="secret-panel" aria-label="Secret links">
            <div ref={secretGridRef} className="grid" aria-label="Secret bookmarks">
              {!secretLoading && secretBookmarks.length === 0 && (
                <div className="empty">No secret links.</div>
              )}
              {secretBookmarks.map((item, index) => (
                <div className="tile" key={item.id}>
                  <button
                    ref={(node) => {
                      secretRefs.current[index] = node;
                    }}
                    className="tile-main bookmark"
                    type="button"
                    title={item.url}
                    onClick={() => openSecretBookmark(item)}
                    onKeyDown={onTileKeyDown('secret', index)}
                  >
                    <span className="bm-label">{item.label}</span>
                    <span className="bm-host">{hostnameOf(item.url)}</span>
                  </button>
                  <button
                    className="tile-act tile-del"
                    type="button"
                    title="Delete"
                    aria-label={`Delete secret bookmark ${item.label}`}
                    onClick={() => void removeSecretBookmark(item.id)}
                    onKeyDown={onTileKeyDown('secret', index)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="add-form">
              {asT9Field(
                'secretName',
                <input
                  ref={secretLabelRef}
                  className="add-input"
                  type="text"
                  placeholder="Name"
                  aria-label="Secret bookmark name"
                  value={secretLabel}
                  onChange={(event) => {
                    setSecretLabel(event.target.value);
                    keyboard.onPlainChange('secretName', event.target.value);
                  }}
                  onFocus={() => keyboard.onFocusField('secretName', secretLabel)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void addSecretBookmark();
                    }
                  }}
                />,
                secretLabel,
                'Name',
                'Secret bookmark name',
                () => void addSecretBookmark(),
              )}
              <div className="add-url-row">
                {asT9Field(
                  'secretUrl',
                  <input
                    ref={secretUrlRef}
                    className="add-input"
                    type="url"
                    inputMode="url"
                    placeholder="https://site.com"
                    aria-label="Secret bookmark address"
                    value={secretUrl}
                    onChange={(event) => {
                      setSecretUrl(event.target.value);
                      keyboard.onPlainChange('secretUrl', event.target.value);
                    }}
                    onFocus={() => keyboard.onFocusField('secretUrl', secretUrl)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void addSecretBookmark();
                      }
                    }}
                  />,
                  secretUrl,
                  'https://site.com',
                  'Secret bookmark address',
                  () => void addSecretBookmark(),
                )}
                <button className="add-btn" type="button" onClick={() => void addSecretBookmark()}>
                  Add
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
