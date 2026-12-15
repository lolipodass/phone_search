import { newMeta } from './engine';
import { SAVE_VERSION, type GameSave, type MetaState, type RunState } from './types';

export interface LoadResult {
  meta: MetaState;
  run: RunState | null;
  cloud: boolean;
}

/** Mirror of the cloud row, used only while offline / before a write lands. */
const LOCAL_KEY = 'echo-run-save';

function hasStorage(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage;
}

function makeSave(meta: MetaState, run: RunState | null): GameSave {
  // FX and shake are single-action visuals; never persist them or they replay on load.
  const clean = run ? { ...run, fx: [], shake: 0 } : null;
  return { version: SAVE_VERSION, meta, run: clean };
}

/** Synchronous snapshot so a fast tab close can never lose the last move. */
export function rememberLocal(meta: MetaState, run: RunState | null): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(makeSave(meta, run)));
  } catch {
    // Storage can be full or blocked; cloud remains the source of truth.
  }
}

function readLocal(): GameSave | null {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    const save = JSON.parse(raw) as GameSave;
    if (typeof save?.version !== 'number' || !save.meta || typeof save.meta !== 'object') return null;
    return save;
  } catch {
    return null;
  }
}

/** Fills fields added in later versions so older metas keep their progress. */
function migrateMeta(raw: unknown): MetaState {
  const base = newMeta();
  if (!raw || typeof raw !== 'object') return base;
  const meta = { ...base, ...(raw as Partial<MetaState>) };
  meta.upgrades = { ...(meta.upgrades ?? {}) };
  for (const id of base.classes) if (!meta.classes.includes(id)) meta.classes.push(id);
  meta.classesPlayed = [...(meta.classesPlayed ?? [])];
  meta.achievements = [...(meta.achievements ?? [])];
  return meta;
}

function hydrate(save: GameSave, cloud: boolean): LoadResult {
  return {
    meta: migrateMeta(save.meta),
    // A run from an older engine version cannot be resumed safely; keep the meta.
    run: save.version === SAVE_VERSION && save.run
      ? { ...save.run, fx: [], shake: 0 }
      : null,
    cloud,
  };
}

/** Cloud writes are serialized so an older state can never overwrite a newer one. */
let writeQueue: Promise<unknown> = Promise.resolve();

async function putSave(save: GameSave): Promise<boolean> {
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

export function saveGame(meta: MetaState, run: RunState | null): Promise<boolean> {
  const save = makeSave(meta, run);
  rememberLocal(meta, run);
  const task = writeQueue.then(() => putSave(save));
  // Keep the chain alive even after a failure so later saves still run.
  writeQueue = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

export async function loadGame(): Promise<LoadResult> {
  const local = readLocal();
  try {
    const response = await fetch('/api/game-save', { cache: 'no-store' });
    if (!response.ok) throw new Error('unavailable');
    const body = (await response.json()) as { save: GameSave | null };
    const save = body.save;
    if (!save) {
      if (local) {
        // The device has progress the cloud doesn't: restore it there.
        void saveGame(local.meta, local.run);
        const restored = hydrate(local, true);
        rememberLocal(restored.meta, restored.run);
        return restored;
      }
      return { meta: newMeta(), run: null, cloud: true };
    }
    const result = hydrate(save, true);
    // Make the cloud state the local fallback from now on.
    rememberLocal(result.meta, result.run);
    return result;
  } catch {
    return local ? hydrate(local, false) : { meta: newMeta(), run: null, cloud: false };
  }
}
