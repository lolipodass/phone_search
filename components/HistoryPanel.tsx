'use client';

import type { MutableRefObject } from 'react';
import { ENGINE_LABEL } from '@/lib/constants';
import { focusRow } from '@/lib/focus';
import type { HistoryItem } from '@/lib/types';

type Props = {
  items: HistoryItem[];
  loading: boolean;
  rowRefs: MutableRefObject<Array<HTMLButtonElement | null>>;
  onRun: (item: HistoryItem) => void;
  onSwapEngine: (item: HistoryItem) => void;
  onBookmark: (item: HistoryItem) => void;
  onDelete: (id: number) => void;
  onClear: () => void;
  onLeaveTop: () => void;
};

export default function HistoryPanel({
  items,
  loading,
  rowRefs,
  onRun,
  onSwapEngine,
  onBookmark,
  onDelete,
  onClear,
  onLeaveTop,
}: Props) {
  // Inline ref callbacks re-run after render; clear stale entries from a
  // previously longer list so navigation cannot focus a detached button.
  rowRefs.current.length = 0;

  return (
    <>
      <button className="clear" type="button" onClick={onClear}>
        Clear all
      </button>
      <div className="list" aria-label="Search history">
        {!loading && items.length === 0 && (
          <div className="empty">No searches yet.</div>
        )}
        {items.map((item, index) => (
          <div className="row" key={item.id}>
            <button
              ref={(node) => {
                rowRefs.current[index] = node;
              }}
              className="row-main"
              type="button"
              title={`Run search: ${item.query}`}
              onClick={() => onRun(item)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  focusRow(rowRefs.current, index + 1);
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  if (index === 0) onLeaveTop();
                  else focusRow(rowRefs.current, index - 1);
                }
              }}
            >
              {item.query}
            </button>
            <button
              className="tag tag-btn"
              type="button"
              title={`Search again in ${item.engine === 'google' ? 'DuckDuckGo' : 'Google'}`}
              aria-label={`Search ${item.query} in ${item.engine === 'google' ? 'DuckDuckGo' : 'Google'}`}
              onClick={() => onSwapEngine(item)}
            >
              {ENGINE_LABEL[item.engine]}
            </button>
            <button
              className="icon-btn"
              type="button"
              title="Save as bookmark"
              aria-label={`Save ${item.query} as bookmark`}
              onClick={() => onBookmark(item)}
            >
              ☆
            </button>
            <button
              className="icon-btn danger"
              type="button"
              title="Delete"
              aria-label={`Delete ${item.query} from history`}
              onClick={() => onDelete(item.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
