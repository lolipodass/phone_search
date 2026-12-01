import { normalizeUrl } from './url';

export type InvalidBookmark = {
  ok: false;
  message: string;
  invalid: 'label' | 'url' | null;
};

export type BookmarkInput =
  | { ok: true; label: string; url: string }
  | InvalidBookmark;

export type AddResult = { ok: true } | InvalidBookmark;

/** Shared validation for normal and hidden bookmarks. */
export function validateBookmarkInput(rawLabel: string, rawUrl: string): BookmarkInput {
  const label = rawLabel.trim();
  const url = normalizeUrl(rawUrl);
  if (!label) return { ok: false, message: 'Give the link a name.', invalid: 'label' };
  if (!url) {
    return {
      ok: false,
      message: 'Enter a valid web address (http or https).',
      invalid: 'url',
    };
  }
  return { ok: true, label, url };
}
