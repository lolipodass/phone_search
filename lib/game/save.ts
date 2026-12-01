import { newMeta } from './engine';
import { SAVE_VERSION, type GameSave, type MetaState, type RunState } from './types';

export interface LoadResult {
  meta: MetaState;
  run: RunState | null;
  cloud: boolean;
}

/** Fills fields added in later versions so older metas keep their progress. */
function migrateMeta(raw: unknown): MetaState {
  const base = newMeta();
  if (!raw || typeof raw !== 'object') return base;
  const meta = { ...base, ...(raw as Partial<MetaState>) };
  meta.upgrades = { ...(meta.upgrades ?? {}) };
  for (const id of base.classes) if (!meta.classes.includes(id)) meta.classes.push(id);
  return meta;
}

export async function loadGame(): Promise<LoadResult> {
  try {
    const response = await fetch('/api/game-save', { cache: 'no-store' });
    if (!response.ok) throw new Error('unavailable');
    const body = (await response.json()) as { save: GameSave | null };
    const save = body.save;
    if (!save) return { meta: newMeta(), run: null, cloud: true };
    const meta = migrateMeta(save.meta);
    // A run from an older engine version cannot be resumed safely; keep the meta.
    const run = save.version === SAVE_VERSION ? save.run : null;
    return { meta, run, cloud: true };
  } catch {
    return { meta: newMeta(), run: null, cloud: false };
  }
}

export async function saveGame(meta: MetaState, run: RunState | null): Promise<boolean> {
  const save: GameSave = { version: SAVE_VERSION, meta, run };
  try {
    const response = await fetch('/api/game-save', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(save),
      keepalive: true,
    });
    return response.ok;
  } catch {
    return false;
  }
}
