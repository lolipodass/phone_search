/** Wait one tick so a focus target exists after a view switch re-renders. */
export function focusLater(getNode: () => HTMLElement | null | undefined): void {
  window.setTimeout(() => getNode()?.focus(), 0);
}

export function focusRow(rows: Array<HTMLButtonElement | null>, index: number): void {
  if (!rows.length) return;
  const next = Math.max(0, Math.min(rows.length - 1, index));
  rows[next]?.focus();
}

/** Arrow keys wrap around inside the bookmark lists. */
export function focusRowCyclic(rows: Array<HTMLButtonElement | null>, index: number): void {
  const present = rows.filter((row): row is HTMLButtonElement => row !== null);
  if (!present.length) return;
  const next = ((index % present.length) + present.length) % present.length;
  present[next].focus();
}
