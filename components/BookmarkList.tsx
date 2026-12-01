'use client';

import { useRef, type MutableRefObject } from 'react';
import { focusRowCyclic } from '@/lib/focus';
import { hostnameOf } from '@/lib/url';
import type { Bookmark } from '@/lib/types';

type Props = {
  variant: 'links' | 'secret';
  items: Bookmark[];
  loading: boolean;
  rowRefs?: MutableRefObject<Array<HTMLButtonElement | null>>;
  onOpen: (item: Bookmark) => void;
  onDelete: (id: number) => void;
};

export default function BookmarkList({
  variant,
  items,
  loading,
  rowRefs,
  onOpen,
  onDelete,
}: Props) {
  const localRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const refs = rowRefs ?? localRefs;
  refs.current.length = 0;

  const secret = variant === 'secret';

  return (
    <div className="list" aria-label={secret ? 'Secret bookmarks' : 'Bookmarks'}>
      {!loading && items.length === 0 && (
        <div className="empty">{secret ? 'No secret links.' : 'No links saved.'}</div>
      )}
      {items.map((item, index) => (
        <div className="row" key={item.id}>
          <button
            ref={(node) => {
              refs.current[index] = node;
            }}
            className="row-main bookmark"
            type="button"
            title={item.url}
            onClick={() => onOpen(item)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                focusRowCyclic(refs.current, index + 1);
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                focusRowCyclic(refs.current, index - 1);
              }
            }}
          >
            <span className="bm-label">{item.label}</span>
            <span className="bm-host">{hostnameOf(item.url)}</span>
          </button>
          <button
            className="icon-btn danger"
            type="button"
            title="Delete"
            aria-label={`Delete ${secret ? 'secret ' : ''}bookmark ${item.label}`}
            onClick={() => onDelete(item.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
