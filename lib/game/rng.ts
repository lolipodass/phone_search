/** Mulberry32. The state lives on the run so saves resume the same sequence. */
export interface RngHolder {
  rng: number;
}

export function rand(holder: RngHolder): number {
  holder.rng = (holder.rng + 0x6d2b79f5) | 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function int(holder: RngHolder, min: number, max: number): number {
  return min + Math.floor(rand(holder) * (max - min + 1));
}

export function chance(holder: RngHolder, p: number): boolean {
  return rand(holder) < p;
}

export function pick<T>(holder: RngHolder, list: readonly T[]): T {
  return list[Math.floor(rand(holder) * list.length)];
}

export function shuffle<T>(holder: RngHolder, list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand(holder) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function newSeed(): number {
  return (Math.random() * 2 ** 31) | 0;
}
