'use client';

import type { KeyboardEvent, RefObject } from 'react';

type Props = {
  variant: 'links' | 'secret';
  label: string;
  url: string;
  onLabelChange: (value: string) => void;
  onUrlChange: (value: string) => void;
  onSubmit: () => void;
  labelRef: RefObject<HTMLInputElement | null>;
};

export default function AddBookmarkForm({
  variant,
  label,
  url,
  onLabelChange,
  onUrlChange,
  onSubmit,
  labelRef,
}: Props) {
  const secret = variant === 'secret';
  const prefix = secret ? 'Secret bookmark' : 'Bookmark';

  const submitOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="add-form">
      <input
        ref={labelRef}
        className="add-input"
        type="text"
        placeholder="Name"
        aria-label={`${prefix} name`}
        value={label}
        onChange={(event) => onLabelChange(event.target.value)}
        onKeyDown={submitOnEnter}
      />
      <div className="add-url-row">
        <input
          className="add-input"
          type="url"
          inputMode="url"
          placeholder="https://site.com"
          aria-label={`${prefix} address`}
          value={url}
          onChange={(event) => onUrlChange(event.target.value)}
          onKeyDown={submitOnEnter}
        />
        <button className="add-btn" type="button" onClick={onSubmit}>
          Add
        </button>
      </div>
    </div>
  );
}
