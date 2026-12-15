import {
  AFFIX_RANGE,
  BOSSES,
  ELITE_COUNT,
  ELITE_PREFIX,
  ENEMIES,
  GEAR_NAMES,
  ITEMS,
  RARITY_PREFIX,
  type EnemyDef,
} from './data';
import { chance, int, pick, rand, shuffle } from './rng';
import {
  GRID_H,
  GRID_W,
  type AffixId,
  type Elite,
  type EliteTrait,
  type Enemy,
  type Gear,
  type GearSlot,
  type Pos,
  type RunState,
  type ShopOffer,
} from './types';

export const actOf = (floor: number) => Math.min(5, Math.ceil(floor / 5));
export const isBossFloor = (floor: number) => floor % 5 === 0;

const AFFIX_IDS = Object.keys(AFFIX_RANGE) as AffixId[];
const SLOTS: GearSlot[] = ['weapon', 'armor', 'charm'];

function rollRarity(run: RunState, minimum = 0): 0 | 1 | 2 | 3 {
  const roll = rand(run) - run.mods.lucky * 0.05 - run.floor * 0.006;
  const rarity = roll < 0.04 ? 3 : roll < 0.17 ? 2 : roll < 0.47 ? 1 : 0;
  return Math.max(minimum, rarity) as 0 | 1 | 2 | 3;
}

export function genGear(run: RunState, minimum = 0, slot?: GearSlot): Gear {
  const chosen = slot ?? pick(run, SLOTS);
  const act = actOf(run.floor);
  const rarity = rollRarity(run, minimum);
  const name = RARITY_PREFIX[rarity] + pick(run, GEAR_NAMES[chosen][act - 1]);
  const atk = chosen === 'weapon' ? 1 + Math.floor((run.floor - 1) / 4) + (rarity >= 2 ? 1 : 0) : 0;
  const def =
    chosen === 'armor'
      ? (run.floor >= 8 ? 1 : 0) + (run.floor >= 17 ? 1 : 0) + (rarity >= 2 ? 1 : 0)
      : 0;
  const hp = chosen === 'armor' ? 2 + Math.floor(run.floor / 3) + rarity * 2 : 0;
  const count = chosen === 'charm' ? 1 + rarity : rarity;
  const affixes = shuffle(run, AFFIX_IDS)
    .slice(0, count)
    .map((id) => {
      const [min, max] = AFFIX_RANGE[id];
      return { id, value: int(run, min, max) };
    });
  return { name, slot: chosen, rarity, atk, def, hp, affixes };
}

const TRAITS: EliteTrait[] = ['swift', 'brutal', 'tough', 'shielded'];

export function rollElite(run: RunState, def: EnemyDef): Elite | null {
  if (def.boss) return null;
  const eliteChance = run.floor >= 25 ? 0.5 : run.floor >= 15 ? 0.3 : run.floor >= 6 ? 0.18 : 0.06;
  const boosted = eliteChance + run.heat * 0.04;
  if (!chance(run, Math.min(0.7, boosted))) return null;
  const traitCount = ELITE_COUNT[Math.min(4, 1 + Math.floor(run.heat / 3))] ?? 1;
  const traits = shuffle(run, TRAITS).slice(0, Math.min(traitCount, 2));
  const name = traits.map((trait) => ELITE_PREFIX[trait]).join('');
  return { traits, name: `${name}${def.name}`.trim() };
}

export function makeEnemy(
  run: RunState,
  def: EnemyDef,
  x: number,
  y: number,
  elite: Elite | null = null,
): Enemy {
  const step = (run.floor - 1) % 5;
  const hpScale = def.boss
    ? 1 + run.heat * 0.14
    : 1 + step * 0.12 + run.heat * 0.12 + Math.floor((run.floor - 1) / 5) * 0.05;
  const atk =
    def.atk +
    Math.floor((run.floor - 1) / 5) +
    (def.boss ? 0 : Math.floor(step / 2)) +
    Math.floor(run.heat / 2) +
    (run.floor >= 15 ? 1 : 0);
  const eliteHp = elite ? elite.traits.filter((trait) => trait === 'tough').length * 0.5 : 0;
  const eliteAtk = elite ? elite.traits.filter((trait) => trait === 'brutal').length * 2 : 0;
  const maxHp = Math.round(def.hp * hpScale * (1 + eliteHp));
  const uid = run.nextUid++;
  return {
    uid,
    id: def.id,
    x,
    y,
    hp: maxHp,
    maxHp,
    atk: atk + eliteAtk,
    trust: 0,
    angry: false,
    stun: 0,
    marked: false,
    intent: null,
    actsUsed: [],
    boss: Boolean(def.boss),
    elite,
    enraged: false,
    statuses: {},
    def: def.def ?? 0,
    charged: false,
    chargeTiles: [],
  };
}

function connected(grid: string[][], start: Pos): boolean {
  const seen = new Set<string>([`${start.x},${start.y}`]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = current.x + dx;
      const y = current.y + dy;
      const key = `${x},${y}`;
      if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) continue;
      if (grid[y][x] === '#' || seen.has(key)) continue;
      seen.add(key);
      queue.push({ x, y });
    }
  }
  let open = 0;
  for (const row of grid) for (const cell of row) if (cell !== '#') open++;
  return open === seen.size;
}

export function minionPool(floor: number): EnemyDef[] {
  return ENEMIES.filter((enemy) => enemy.act === actOf(floor));
}

/** Builds the map and enemies for run.floor. Mutates the run. */
export function genFloor(run: RunState) {
  const boss = isBossFloor(run.floor);
  const act = actOf(run.floor);
  let grid: string[][] = [];
  let start: Pos = { x: 0, y: 3 };

  for (let attempt = 0; attempt < 60; attempt++) {
    grid = Array.from({ length: GRID_H }, () => Array.from({ length: GRID_W }, () => '.'));
    start = { x: 0, y: int(run, 1, GRID_H - 2) };
    const stairs = { x: GRID_W - 1, y: int(run, 0, GRID_H - 1) };
    grid[stairs.y][stairs.x] = '>';
    const walls = boss ? int(run, 2, 4) : int(run, 4, 9);
    const hazards = boss ? int(run, 0, 2) : act >= 2 ? int(run, 1, 3) : int(run, 0, 1);
    const free = () => {
      for (let tries = 0; tries < 50; tries++) {
        const x = int(run, 1, GRID_W - 2);
        const y = int(run, 0, GRID_H - 1);
        if (grid[y][x] === '.' && Math.abs(x - start.x) + Math.abs(y - start.y) > 1) return { x, y };
      }
      return null;
    };
    for (let i = 0; i < walls; i++) {
      const spot = free();
      if (spot) grid[spot.y][spot.x] = '#';
    }
    for (let i = 0; i < hazards; i++) {
      const spot = free();
      if (spot) grid[spot.y][spot.x] = '~';
    }
    if (!connected(grid, start)) continue;
    if (!boss) {
      const specials: string[] = [];
      if (run.floor % 5 === 3) specials.push('S');
      if (run.floor % 5 === 4) specials.push('+');
      if (chance(run, 0.6)) specials.push('$');
      if (chance(run, 0.45)) specials.push('?');
      for (const tile of specials) {
        const spot = free();
        if (spot) grid[spot.y][spot.x] = tile;
      }
    }
    break;
  }

  run.map = grid.map((row) => row.join(''));
  run.player.x = start.x;
  run.player.y = start.y;
  run.enemies = [];

  const openSpot = (minX: number): Pos | null => {
    for (let tries = 0; tries < 80; tries++) {
      const x = int(run, minX, GRID_W - 1);
      const y = int(run, 0, GRID_H - 1);
      const tile = run.map[y][x];
      if (tile !== '.' && tile !== '~') continue;
      if (run.enemies.some((enemy) => enemy.x === x && enemy.y === y)) continue;
      if (Math.abs(x - start.x) + Math.abs(y - start.y) < 3) continue;
      return { x, y };
    }
    return null;
  };

  const pool = minionPool(run.floor);
  if (boss) {
    const def = BOSSES[act - 1];
    const spot = openSpot(5) ?? { x: 6, y: 3 };
    run.enemies.push(makeEnemy(run, def, spot.x, spot.y));
    const minion = openSpot(3);
    if (minion) run.enemies.push(makeEnemy(run, pick(run, pool), minion.x, minion.y));
    const second = openSpot(3);
    if (second && (run.heat >= 2 || run.floor >= 10)) {
      run.enemies.push(makeEnemy(run, pick(run, pool), second.x, second.y));
    }
  } else {
    const heatExtra = (run.heat >= 3 ? 1 : 0) + (run.heat >= 5 ? 1 : 0) + (run.heat >= 7 ? 1 : 0) + (run.heat >= 9 ? 1 : 0);
    const count = Math.min(8, 4 + Math.floor((run.floor - 1) / 6) + heatExtra);
    for (let i = 0; i < count; i++) {
      const spot = openSpot(3);
      if (spot) {
        const def = pick(run, pool);
        run.enemies.push(makeEnemy(run, def, spot.x, spot.y, rollElite(run, def)));
      }
    }
  }

  for (const enemy of run.enemies) {
    if (!run.seen.includes(enemy.id)) run.seen.push(enemy.id);
  }
}

export function priceMod(run: RunState): number {
  let mod = 1;
  if (run.spares > run.kills) mod *= 0.85;
  if (run.kills > 3 && run.kills > run.spares * 2) mod *= 1.25;
  if (run.heat >= 5) mod *= 1.2;
  return mod;
}

export function genShop(run: RunState): ShopOffer[] {
  const mod = priceMod(run);
  const stock = ITEMS.filter((item) => item.id !== 'letter' || run.floor >= 8);
  const offers: ShopOffer[] = shuffle(run, stock)
    .slice(0, 3)
    .map((item) => ({ kind: 'item', itemId: item.id, price: Math.round(item.price * mod) }));
  const gear = genGear(run, 1);
  offers.push({ kind: 'gear', gear, price: Math.round((20 + gear.rarity * 18 + run.floor * 2) * mod) });
  offers.push({ kind: 'mend', price: Math.round(15 * mod) });
  return offers;
}
