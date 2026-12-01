'use client';

import type { RefObject } from 'react';
import { ENGINES, ENGINE_LABEL } from '@/lib/constants';
import type { Engine, View } from '@/lib/types';

type Props = {
  engine: Engine;
  onEngineChange: (engine: Engine) => void;
  query: string;
  onQueryChange: (query: string) => void;
  onSubmit: () => void;
  hasHistory: boolean;
  onHistoryArrow: () => void;
  view: View;
  commandArmed: boolean;
  loading: boolean;
  message: string;
  inputRef: RefObject<HTMLInputElement | null>;
};

export default function SearchBar({
  engine,
  onEngineChange,
  query,
  onQueryChange,
  onSubmit,
  hasHistory,
  onHistoryArrow,
  view,
  commandArmed,
  loading,
  message,
  inputRef,
}: Props) {
  return (
    <>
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
              onClick={() => onEngineChange(option)}
            >
              <span className="key-hint">{index + 1}</span>
              <span>{ENGINE_LABEL[option]}</span>
            </button>
          ))}
        </div>
      </div>

      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <input
          id="search-input"
          ref={inputRef}
          className="search-input"
          type="text"
          inputMode={engine === 'url' ? 'url' : 'search'}
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={
            view === 'secret'
              ? 'Search, no history…'
              : engine === 'url'
                ? 'https://site.com'
                : 'Search…'
          }
          aria-label={engine === 'url' ? 'Website address' : 'Search query'}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              view !== 'secret' &&
              (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
              hasHistory
            ) {
              event.preventDefault();
              onHistoryArrow();
            }
          }}
        />
        <button className="go" type="submit" aria-label="Search or open address">
          Go
        </button>
      </form>

      <div className="hint">1-3 mode · 4/5 view · * + digit in field · / focus</div>
      <div className="status" role="status" aria-live="polite">
        {commandArmed ? 'Command: press 1-5' : loading ? 'Loading…' : message}
      </div>
    </>
  );
}
