import {
  ACHIEVEMENTS,
  ACTS,
  CLASS_BY_ID,
  ENEMY_BY_ID,
  EVENT_BY_ID,
  EVENTS,
  ITEM_BY_ID,
  RELICS,
  RELIC_BY_ID,
  STANCES,
  STANCE_ORDER,
  SKILL_BY_ID,
  SKILLS,
  UPGRADES,
  upgradeCost,
  CLASSES,
  ITEMS,
  ELITE_TRAIT_INFO,
} from './data';
import { actOf, genFloor, genGear, genShop, makeEnemy, minionPool, rollElite } from './generate';
import { chance, int, pick, shuffle } from './rng';
import {
  FLOORS,
  GRID_H,
  GRID_W,
  MAX_HEAT,
  MAX_ITEMS,
  MAX_SKILLS,
  type AffixId,
  type Enemy,
  type Fx,
  type Gear,
  type Intent,
  type IntentKind,
  type MetaState,
  type Player,
  type Pos,
  type RunState,
  type Status,
  type StatusId,
  type Statuses,
  type Tile,
} from './types';

const DIRS: Pos[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export const dist = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const clone = <T>(value: T): T => structuredClone(value);

export const COMBO_BONUS_AT = 3;
export const comboBonus = (combo: number) => Math.floor(Math.max(0, combo) / COMBO_BONUS_AT);

/* ---------- status effects ---------- */

interface StatusHolder {
  statuses: Statuses;
}

const DOT_STATUSES: StatusId[] = ['burn', 'poison', 'bleed'];
const STATUS_LABEL: Record<StatusId, string> = {
  burn: 'Burn',
  poison: 'Poison',
  bleed: 'Bleed',
  weak: 'Weak',
  vulnerable: 'Vulnerable',
  slow: 'Slow',
  haste: 'Haste',
  regen: 'Regen',
};

export const hasStatus = (holder: StatusHolder, id: StatusId) => (holder.statuses[id]?.turns ?? 0) > 0;

/** Stack DoTs add potency; timed debuffs refresh duration. */
export function applyStatus(holder: StatusHolder, id: StatusId, stacks: number, turns: number) {
  const current = holder.statuses[id];
  if (id === 'poison') {
    const total = (current?.stacks ?? 0) + stacks;
    holder.statuses[id] = { stacks: total, turns: total };
  } else if (DOT_STATUSES.includes(id) || id === 'regen') {
    holder.statuses[id] = {
      stacks: (current?.stacks ?? 0) + stacks,
      turns: Math.max(current?.turns ?? 0, turns),
    };
  } else {
    holder.statuses[id] = { stacks: 1, turns: Math.max(current?.turns ?? 0, turns) };
  }
}

type StatusSpec = { id: StatusId; stacks: number; turns: number };

export function applySpecs(holder: StatusHolder, spec?: StatusSpec | StatusSpec[]) {
  if (!spec) return;
  for (const entry of Array.isArray(spec) ? spec : [spec]) {
    applyStatus(holder, entry.id, entry.stacks, entry.turns);
  }
}

export function clearStatuses(holder: StatusHolder) {
  for (const id of Object.keys(holder.statuses) as StatusId[]) delete holder.statuses[id];
}

/** Cleanse effects remove harm, not helpful haste/regen. */
export function clearHarmfulStatuses(holder: StatusHolder) {
  for (const id of [...DOT_STATUSES, 'weak', 'vulnerable', 'slow'] as StatusId[]) {
    delete holder.statuses[id];
  }
}

/** Short readout for the info bar, e.g. "Burn3 Weak1". */
export function statusSummary(holder: StatusHolder): string {
  return (Object.entries(holder.statuses) as [StatusId, Status][])
    .filter(([, status]) => status.turns > 0)
    .map(([id, status]) =>
      DOT_STATUSES.includes(id) || id === 'regen'
        ? `${STATUS_LABEL[id]}${status.stacks}`
        : `${STATUS_LABEL[id]}${status.turns}`,
    )
    .join(' ');
}

export const hasRelic = (run: RunState, id: string) => run.relics.includes(id);

function grantRelic(run: RunState, id?: string): boolean {
  const available = id ? [id] : RELICS.filter((relic) => !run.relics.includes(relic.id)).map((relic) => relic.id);
  const choice = available.find((candidate) => !run.relics.includes(candidate));
  if (!choice) return false;
  run.relics.push(choice);
  log(run, `Relic found: ${RELIC_BY_ID[choice].name}. ${RELIC_BY_ID[choice].desc}`);
  return true;
}

export const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
export const tileAt = (run: RunState, x: number, y: number): Tile =>
  (inBounds(x, y) ? run.map[y][x] : '#') as Tile;

function setTile(run: RunState, x: number, y: number, tile: Tile) {
  const row = run.map[y];
  run.map[y] = row.slice(0, x) + tile + row.slice(x + 1);
}

export const enemyAt = (run: RunState, x: number, y: number) =>
  run.enemies.find((enemy) => enemy.x === x && enemy.y === y);

const isPlayerAt = (run: RunState, x: number, y: number) =>
  run.player.x === x && run.player.y === y;

const isFree = (run: RunState, x: number, y: number) =>
  inBounds(x, y) && tileAt(run, x, y) !== '#' && !enemyAt(run, x, y) && !isPlayerAt(run, x, y);

const alive = (run: RunState, enemy: Enemy) => run.enemies.some((item) => item.uid === enemy.uid);

export const nameOf = (enemy: Enemy) =>
  enemy.elite?.name ?? ENEMY_BY_ID[enemy.id]?.name ?? enemy.id;

function log(run: RunState, text: string) {
  run.log.push(text);
  if (run.log.length > 40) run.log.splice(0, run.log.length - 40);
}

let fxId = 1;

function fx(run: RunState, kind: Fx['kind'], x: number, y: number, text: string) {
  run.fx.push({ id: fxId++, kind, x, y, text });
  if (run.fx.length > 12) run.fx.splice(0, run.fx.length - 12);
}

const bump = (run: RunState, power: number) => {
  run.shake = Math.max(run.shake, power);
};

/** FX and shake belong to a single action. Drop the previous action's visuals
 * before generating new ones so stale numbers never replay on later moves. */
function clearFx(run: RunState) {
  run.fx = [];
  run.shake = 0;
}

/* ---------- player stats ---------- */

export function affixTotal(player: Player, id: AffixId): number {
  let total = 0;
  for (const gear of Object.values(player.gear)) {
    if (!gear) continue;
    for (const affix of gear.affixes) if (affix.id === id) total += affix.value;
  }
  return total;
}

const gearSum = (player: Player, key: 'atk' | 'def' | 'hp') =>
  Object.values(player.gear).reduce((sum, gear) => sum + (gear ? gear[key] : 0), 0);

export const atkOf = (player: Player) =>
  player.baseAtk +
  gearSum(player, 'atk') +
  player.buffAtk +
  player.floorAtk +
  STANCES[player.stance].atk;
export const defOf = (player: Player) => player.baseDef + gearSum(player, 'def') + STANCES[player.stance].def;
export const maxHpOf = (player: Player) => player.baseHp + gearSum(player, 'hp');
export const xpNeed = (level: number) => 8 + level * 6;

function healPlayer(run: RunState, amount: number) {
  const player = run.player;
  const before = player.hp;
  player.hp = Math.min(maxHpOf(player), player.hp + Math.max(0, Math.round(amount)));
  if (player.hp > before) {
    fx(run, 'heal', player.x, player.y, `+${player.hp - before}`);
    log(run, `+${player.hp - before} HP.`);
  }
}

/* ---------- new run ---------- */

export function newMeta(): MetaState {
  return {
    echoes: 0,
    runs: 0,
    wins: 0,
    bestFloor: 0,
    heatUnlocked: 0,
    upgrades: {},
    classes: ['wanderer', 'knight', 'rogue'],
    classesPlayed: [],
    codex: [],
    endings: [],
    achievements: [],
    totalKills: 0,
    totalSpares: 0,
    lastHeat: 0,
  };
}

export function newRun(meta: MetaState, classId: string, heat: number, seed: number): RunState {
  const cls = CLASS_BY_ID[classId] ?? CLASS_BY_ID.wanderer;
  const up = (id: string) => meta.upgrades[id] ?? 0;
  const baseHp = cls.hp + up('vitality') * 3;
  const run: RunState = {
    seed,
    rng: seed,
    heat,
    floor: 1,
    turn: 1,
    map: [],
    player: {
      x: 0,
      y: 0,
      hp: baseHp,
      baseHp,
      baseAtk: cls.atk + up('might'),
      baseDef: cls.def + up('aegis'),
      ap: cls.ap,
      maxAp: cls.ap,
      xp: 0,
      level: 1,
      gold: 10 + up('purse') * 15,
      classId: cls.id,
      skills: cls.skills.map((id) => ({ id, cd: 0 })),
      items: [...cls.items, ...Array.from({ length: up('satchel') }, () => 'potion')].slice(0, MAX_ITEMS),
      gear: { weapon: null, armor: null, charm: null },
      guard: false,
      shield: 0,
      buffAtk: 0,
      floorAtk: 0,
      statuses: {},
      stance: 'steady',
      surge: 2,
      maxSurge: 6,
      statusImmune: false,
    },
    enemies: [],
    nextUid: 1,
    log: [],
    phase: 'explore',
    cleared: false,
    kills: 0,
    spares: 0,
    fallen: 0,
    bossKills: 0,
    bossSpares: 0,
    pendingLevels: 0,
    offers: [],
    chest: null,
    shop: [],
    eventId: null,
    seen: [],
    ending: null,
    mods: { xp: up('insight') * 0.1, trust: up('diplomat') * 0.1, lucky: up('lucky') },
    combo: 0,
    bestCombo: 0,
    relics: [],
    flags: [],
    chestRelic: null,
    hazard: null,
    fx: [],
    shake: 0,
  };
  if (up('tutor')) {
    const extra = shuffle(run, SKILLS).find((skill) => !cls.skills.includes(skill.id));
    if (extra) run.player.skills.push({ id: extra.id, cd: 0 });
  }
  run.player.gear.weapon = genGear(run, 0, 'weapon');
  log(run, `A ${cls.name} enters the stair. Heat ${heat}.`);
  enterFloor(run);
  return run;
}

/** A full row or column is marked two turns ahead, then sweeps the board. */
function scheduleHazard(run: RunState) {
  run.hazard = null;
  if (run.floor < 6 && run.heat < 4) return;
  if (!chance(run, 0.5)) return;
  const horizontal = chance(run, 0.5);
  const index = horizontal ? int(run, 0, GRID_H - 1) : int(run, 0, GRID_W - 1);
  const tiles: Pos[] = horizontal
    ? Array.from({ length: GRID_W }, (_, x) => ({ x, y: index }))
    : Array.from({ length: GRID_H }, (_, y) => ({ x: index, y }));
  run.hazard = {
    tiles,
    turns: 2,
    kind: actOf(run.floor) === 2 ? 'tide' : 'cinder',
    dmg: 3 + Math.floor(run.floor / 5) + run.heat,
  };
  log(run, `${run.hazard.kind === 'tide' ? 'A tide' : 'An ember wave'} gathers — step clear of the marked line!`);
}

function enterFloor(run: RunState) {
  genFloor(run);
  run.cleared = run.enemies.length === 0;
  const player = run.player;
  player.floorAtk = 0;
  player.ap = player.maxAp;
  player.guard = false;
  player.shield = 0;
  player.buffAtk = 0;
  clearStatuses(player);
  run.chestRelic = null;
  player.surge = Math.min(player.maxSurge, player.surge + 2);
  scheduleHazard(run);
  if (run.floor % 5 === 1) {
    const act = ACTS[actOf(run.floor) - 1];
    log(run, `Act ${actOf(run.floor)}: ${act.name}. ${act.blurb}`);
  }
  if (run.floor % 5 === 0) {
    const boss = run.enemies.find((enemy) => enemy.boss);
    if (boss) log(run, `${nameOf(boss)} blocks the way.`);
  } else {
    log(run, `Floor ${run.floor}.`);
    const elites = run.enemies.filter((enemy) => enemy.elite);
    if (elites.length === 1) log(run, `${nameOf(elites[0])} prowls here!`);
    else if (elites.length > 1) log(run, `${elites.length} elite foes prowl here!`);
  }
  planIntents(run);
}

/* ---------- damage, defeat, xp ---------- */

function die(run: RunState) {
  run.player.hp = 0;
  run.phase = 'dead';
  log(run, 'You fall. The Echo takes note.');
}

function hurtPlayer(run: RunState, raw: number, source?: Enemy, pierce = false) {
  if (run.phase === 'dead') return;
  const player = run.player;
  let damage = pierce ? raw : Math.max(1, raw - defOf(player));
  if (hasStatus(player, 'vulnerable')) damage = Math.ceil(damage * 1.5);
  damage = Math.max(1, Math.round(damage * STANCES[player.stance].taken));
  if (player.guard) damage = Math.ceil(damage / 2);
  if (player.shield > 0) {
    const absorbed = Math.min(player.shield, damage);
    player.shield -= absorbed;
    damage -= absorbed;
  }
  player.hp -= damage;
  if (damage > 0) {
    fx(run, 'dmg', player.x, player.y, `-${damage}`);
    bump(run, 2);
    run.combo = 0;
    log(run, `${source ? nameOf(source) : 'Hazard'} hits you for ${damage}. Combo lost!`);
  } else {
    fx(run, 'block', player.x, player.y, 'BLOCK');
    log(run, `${source ? nameOf(source) : 'Hazard'} finds no way through.`);
  }
  const thorns = affixTotal(player, 'thorns');
  if (source && thorns > 0 && alive(run, source)) hurtEnemy(run, source, thorns, true);
  if (player.hp <= 0 && hasRelic(run, 'secondchance') && !run.flags.includes('secondchance')) {
    player.hp = 1;
    run.flags.push('secondchance');
    fx(run, 'heal', player.x, player.y, 'SURVIVE');
    bump(run, 4);
    log(run, 'Second Chance flares. You survive at 1 HP!');
  }
  if (player.hp <= 0) die(run);
}

function gainXp(run: RunState, amount: number) {
  const player = run.player;
  const gained = Math.round(amount * (1 + run.mods.xp + affixTotal(player, 'wisdom') / 100));
  player.xp = Math.max(0, player.xp + gained);
  while (player.xp >= xpNeed(player.level)) {
    player.xp -= xpNeed(player.level);
    player.level++;
    run.pendingLevels++;
    log(run, `Level ${player.level}!`);
  }
}

type Outcome = 'kill' | 'spare' | 'fallen';

function resolve(run: RunState, enemy: Enemy, outcome: Outcome) {
  const def = ENEMY_BY_ID[enemy.id];
  run.enemies = run.enemies.filter((item) => item.uid !== enemy.uid);
  const greed = 1 + affixTotal(run.player, 'greed') / 100;
  if (outcome === 'spare') {
    const gold = Math.round(def.gold * greed);
    run.player.gold += gold;
    fx(run, 'gold', enemy.x, enemy.y, `+${gold}g`);
    gainXp(run, Math.ceil(def.xp * 0.7));
    if (enemy.boss) run.bossSpares++;
    else run.spares++;
    log(run, def.spare);
  } else {
    const mult = outcome === 'fallen' ? 0.5 : 1;
    const gold = Math.round(def.gold * greed * mult);
    run.player.gold += gold;
    fx(run, 'gold', enemy.x, enemy.y, `+${gold}g`);
    gainXp(run, def.xp);
    if (outcome === 'fallen') {
      run.fallen++;
      log(run, `${def.name} is struck down by its own side.`);
    } else {
      if (enemy.boss) run.bossKills++;
      else run.kills++;
      log(run, `${def.name} is destroyed.`);
    }
  }

  if (enemy.boss) {
    if (run.enemies.length) log(run, 'The rest scatter.');
    run.enemies = [];
    if (run.floor >= FLOORS) {
      finishRun(run);
      return;
    }
    healPlayer(run, maxHpOf(run.player) * 0.15);
    grantRelic(run);
  }
  if (!run.enemies.length && !run.cleared) {
    run.cleared = true;
    log(run, 'The stairs unseal. Walk to > and press Enter.');
  }
}

function finishRun(run: RunState) {
  const kills = run.kills + run.bossKills;
  const spares = run.spares + run.bossSpares;
  let ending = 'balanced';
  if (kills === 0) ending = 'pacifist';
  else if (spares === 0 && kills >= 15) ending = 'hollow';
  else if (spares >= kills * 2) ending = 'gentle';
  else if (kills >= spares * 2) ending = 'cruel';
  run.ending = ending;
  run.phase = 'ending';
}

function hurtEnemy(
  run: RunState,
  enemy: Enemy,
  amount: number,
  byPlayer: boolean,
  opts: { pierce?: boolean; noSurge?: boolean } = {},
): number {
  if (!alive(run, enemy) || amount <= 0) return 0;
  let damage = Math.round(amount);
  if (!opts.pierce && enemy.marked) {
    damage *= 2;
    enemy.marked = false;
  }
  if (!opts.pierce && hasStatus(enemy, 'vulnerable')) damage = Math.ceil(damage * 1.5);
  if (!opts.pierce && enemy.def > 0) damage = Math.max(1, damage - enemy.def);
  if (!opts.pierce && enemy.elite?.traits.includes('shielded')) {
    enemy.elite = { ...enemy.elite, traits: enemy.elite.traits.filter((trait) => trait !== 'shielded') };
    fx(run, 'block', enemy.x, enemy.y, 'WARDED');
    return 0;
  }
  enemy.hp -= damage;
  if (byPlayer) {
    enemy.trust = Math.max(0, enemy.trust - 15);
    run.combo++;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    if (run.combo % COMBO_BONUS_AT === 0) {
      fx(run, 'xp', run.player.x, run.player.y, `x${run.combo} COMBO!`);
      log(run, `Combo x${run.combo}! Bonus damage flows.`);
    }
    if (!opts.noSurge) run.player.surge = Math.min(run.player.maxSurge, run.player.surge + 1);
    if (enemy.charged && damage >= 4) {
      enemy.charged = false;
      enemy.chargeTiles = [];
      enemy.intent = null;
      fx(run, 'block', enemy.x, enemy.y, 'DISRUPT');
      log(run, `You break ${nameOf(enemy)}'s charging attack!`);
    }
  }
  if (
    enemy.boss &&
    !enemy.enraged &&
    enemy.hp > 0 &&
    enemy.hp <= enemy.maxHp / 2
  ) {
    enemy.enraged = true;
    enemy.atk += 2;
    bump(run, 5);
    log(run, `${nameOf(enemy)} ENRAGES! ATK +2, acts faster.`);
  }
  if (enemy.hp <= 0) {
    fx(run, 'dmg', enemy.x, enemy.y, 'X');
    bump(run, enemy.boss ? 6 : 3);
    if (!enemy.boss && enemy.elite) {
      log(run, `The ${nameOf(enemy)} falls!`);
      run.player.gold += 5;
    }
    resolve(run, enemy, byPlayer ? 'kill' : 'fallen');
  } else if (byPlayer) {
    fx(run, 'dmg', enemy.x, enemy.y, `-${damage}`);
  }
  return damage;
}

function addTrust(run: RunState, enemy: Enemy, amount: number) {
  if (!alive(run, enemy)) return;
  const before = enemy.trust;
  const scaled =
    amount > 0
      ? Math.round(amount * (1 + run.mods.trust + affixTotal(run.player, 'calm') / 100))
      : amount;
  enemy.trust = Math.max(0, Math.min(100, enemy.trust + scaled));
  if (amount < 0 && !enemy.angry) {
    enemy.angry = true;
    enemy.atk += 1;
    log(run, `${nameOf(enemy)} is angry! ATK +1.`);
  }
  if (before < 100 && enemy.trust >= 100) {
    enemy.intent = null;
    log(run, `${nameOf(enemy)} lowers its guard. MERCY now spares it.`);
  }
}

/** Moving an enemy drags its telegraphed attack with it, like Into the Breach. */
function moveEnemy(run: RunState, enemy: Enemy, x: number, y: number) {
  const dx = x - enemy.x;
  const dy = y - enemy.y;
  enemy.x = x;
  enemy.y = y;
  if (enemy.intent && enemy.intent.tiles.length) {
    enemy.intent.tiles = enemy.intent.tiles
      .map((tile) => ({ x: tile.x + dx, y: tile.y + dy }))
      .filter((tile) => inBounds(tile.x, tile.y) && tileAt(run, tile.x, tile.y) !== '#');
  }
  if (enemy.chargeTiles.length) {
    enemy.chargeTiles = enemy.chargeTiles
      .map((tile) => ({ x: tile.x + dx, y: tile.y + dy }))
      .filter((tile) => inBounds(tile.x, tile.y) && tileAt(run, tile.x, tile.y) !== '#');
  }
}

function pushEnemy(run: RunState, enemy: Enemy, dx: number, dy: number, steps: number) {
  for (let i = 0; i < steps && alive(run, enemy); i++) {
    const x = enemy.x + dx;
    const y = enemy.y + dy;
    if (!inBounds(x, y) || tileAt(run, x, y) === '#') {
      log(run, `${nameOf(enemy)} slams into a wall.`);
      hurtEnemy(run, enemy, 1, true);
      return;
    }
    const other = enemyAt(run, x, y);
    if (other) {
      log(run, `${nameOf(enemy)} crashes into ${nameOf(other)}.`);
      hurtEnemy(run, enemy, 1, true);
      hurtEnemy(run, other, 1, true);
      return;
    }
    if (isPlayerAt(run, x, y)) return;
    moveEnemy(run, enemy, x, y);
  }
  if (alive(run, enemy) && tileAt(run, enemy.x, enemy.y) === '~') {
    log(run, `${nameOf(enemy)} lands on spikes.`);
    hurtEnemy(run, enemy, 2, true);
    if (alive(run, enemy)) applyStatus(enemy, 'bleed', 1, 2);
  }
}

function playerHit(run: RunState, enemy: Enemy, mult: number, noSurge = false): number {
  if (!alive(run, enemy)) return 0;
  const player = run.player;
  let damage = Math.max(1, Math.round(atkOf(player) * mult));
  const bonus = comboBonus(run.combo);
  if (bonus > 0) damage += bonus;
  if (chance(run, affixTotal(player, 'crit') / 100)) {
    damage *= 2;
    log(run, 'Critical!');
  }
  if (hasStatus(player, 'weak')) damage = Math.max(1, Math.round(damage * 0.75));
  const dealt = hurtEnemy(run, enemy, damage, true, { noSurge });
  if (dealt > 0 && alive(run, enemy)) {
    fx(run, 'dmg', enemy.x, enemy.y, `-${dealt}`);
    bump(run, 1);
  }
  const steal = affixTotal(player, 'lifesteal');
  if (steal > 0 && dealt > 0) player.hp = Math.min(maxHpOf(player), player.hp + steal);
  return dealt;
}

const sign = (value: number) => (value > 0 ? 1 : value < 0 ? -1 : 0);

/* ---------- enemy AI ---------- */

function lineClear(run: RunState, from: Pos, to: Pos): boolean {
  const dx = sign(to.x - from.x);
  const dy = sign(to.y - from.y);
  let x = from.x + dx;
  let y = from.y + dy;
  while (x !== to.x || y !== to.y) {
    if (tileAt(run, x, y) === '#') return false;
    x += dx;
    y += dy;
  }
  return true;
}

function aligned(run: RunState, from: Pos, target: Pos, range: number): boolean {
  if (from.x !== target.x && from.y !== target.y) return false;
  if (dist(from, target) > range || dist(from, target) === 0) return false;
  return lineClear(run, from, target);
}

/** Nine-tile splash around the player — the footprint of a boss slam. */
function bossBurstTiles(run: RunState, enemy: Enemy): Pos[] {
  const { x, y } = run.player;
  const around = [...DIRS, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: -1 }];
  return [{ x, y }, ...around.map((dir) => ({ x: x + dir.x, y: y + dir.y }))].filter(
    (tile) =>
      inBounds(tile.x, tile.y) &&
      tileAt(run, tile.x, tile.y) !== '#' &&
      (tile.x !== enemy.x || tile.y !== enemy.y),
  );
}

function bfsStep(run: RunState, enemy: Enemy, goal: (pos: Pos) => boolean, avoidSpikes: boolean): Pos | null {
  const start = { x: enemy.x, y: enemy.y };
  const key = (pos: Pos) => `${pos.x},${pos.y}`;
  const parents = new Map<string, Pos | null>([[key(start), null]]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift()!;
    if (goal(current) && (current.x !== start.x || current.y !== start.y)) {
      let step = current;
      let parent = parents.get(key(step));
      while (parent && (parent.x !== start.x || parent.y !== start.y)) {
        step = parent;
        parent = parents.get(key(step));
      }
      return step;
    }
    for (const dir of DIRS) {
      const next = { x: current.x + dir.x, y: current.y + dir.y };
      if (parents.has(key(next)) || !isFree(run, next.x, next.y)) continue;
      if (avoidSpikes && tileAt(run, next.x, next.y) === '~') continue;
      parents.set(key(next), current);
      queue.push(next);
    }
  }
  return null;
}

function approach(run: RunState, enemy: Enemy, goal: (pos: Pos) => boolean) {
  const step = bfsStep(run, enemy, goal, true) ?? bfsStep(run, enemy, goal, false);
  if (step) moveEnemy(run, enemy, step.x, step.y);
}

function pickPattern(run: RunState, enemy: Enemy): IntentKind {
  const def = ENEMY_BY_ID[enemy.id];
  let kind = def.patterns[(run.turn + enemy.uid) % def.patterns.length];
  if (kind === 'heal' && !run.enemies.some((item) => item.hp < item.maxHp)) {
    kind = def.patterns.find((item) => item !== 'heal') ?? 'strike';
  }
  if (kind === 'summon' && run.enemies.length >= 5) kind = 'line';
  return kind;
}

function planOne(run: RunState, enemy: Enemy) {
  const def = ENEMY_BY_ID[enemy.id];
  const player = run.player;
  const kind = pickPattern(run, enemy);
  const range = def.range;
  const speed = Math.max(
    0,
    def.speed +
      (enemy.elite?.traits.includes('swift') ? 1 : 0) +
      (enemy.enraged ? 1 : 0) +
      (hasStatus(enemy, 'haste') ? 1 : 0) -
      (hasStatus(enemy, 'slow') ? 1 : 0),
  );

  for (let step = 0; step < speed; step++) {
    const d = dist(enemy, player);
    if (kind === 'heal' || kind === 'summon') break;
    if (kind === 'strike') {
      if (d <= 1) break;
      approach(run, enemy, (pos) => dist(pos, player) === 1);
    } else if (kind === 'burst') {
      if (d <= 2) break;
      approach(run, enemy, (pos) => dist(pos, player) <= 2);
    } else if (kind === 'shot') {
      if (d <= range) break;
      approach(run, enemy, (pos) => dist(pos, player) <= range);
    } else if (kind === 'line') {
      if (aligned(run, enemy, player, range)) break;
      approach(run, enemy, (pos) => aligned(run, pos, player, range));
    }
  }

  // Ranged foes would rather not be in your face: step back to keep their
  // preferred distance, without breaking a beam they already have lined up.
  if ((kind === 'shot' || kind === 'line') && dist(enemy, player) === 1) {
    const retreat = DIRS.map((dir) => ({ x: enemy.x + dir.x, y: enemy.y + dir.y }))
      .filter((pos) => isFree(run, pos.x, pos.y) && dist(pos, player) > 1)
      .filter((pos) => kind !== 'line' || aligned(run, pos, player, range))
      .sort((a, b) => dist(b, player) - dist(a, player))[0];
    if (retreat) moveEnemy(run, enemy, retreat.x, retreat.y);
  }

  const d = dist(enemy, player);
  let intent: Intent | null = null;
  if (kind === 'heal') intent = { kind, tiles: [], dmg: 3 + Math.floor(run.floor / 3) };
  else if (kind === 'summon') intent = { kind, tiles: [], dmg: 0 };
  else if (kind === 'strike' && d === 1) intent = { kind, tiles: [{ x: player.x, y: player.y }], dmg: enemy.atk };
  else if (kind === 'shot' && d <= range) {
    intent = { kind, tiles: [{ x: player.x, y: player.y }], dmg: Math.max(1, enemy.atk - 1) };
  } else if (kind === 'burst' && d <= 2) {
    const tiles: Pos[] = [{ x: player.x, y: player.y }];
    const around = enemy.boss
      ? [...DIRS, { x: 1, y: 1 }, { x: -1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: -1 }]
      : DIRS;
    for (const dir of around) tiles.push({ x: player.x + dir.x, y: player.y + dir.y });
    intent = {
      kind,
      tiles: tiles.filter(
        (tile) =>
          inBounds(tile.x, tile.y) &&
          tileAt(run, tile.x, tile.y) !== '#' &&
          (tile.x !== enemy.x || tile.y !== enemy.y),
      ),
      dmg: Math.max(1, Math.ceil(enemy.atk * 0.8)),
    };
  } else if (kind === 'line' && aligned(run, enemy, player, range)) {
    const dx = sign(player.x - enemy.x);
    const dy = sign(player.y - enemy.y);
    const tiles: Pos[] = [];
    let x = enemy.x + dx;
    let y = enemy.y + dy;
    for (let i = 0; i < range && inBounds(x, y) && tileAt(run, x, y) !== '#'; i++) {
      tiles.push({ x, y });
      x += dx;
      y += dy;
    }
    intent = { kind, tiles, dmg: enemy.atk };
  }

  // Boss slam: one turn to wind up in a marked nine-tile footprint, then it
  // detonates. Heavy damage or a stun knocks the charge out of it.
  if (enemy.charged) {
    intent = {
      kind: 'burst',
      tiles: enemy.chargeTiles.length ? enemy.chargeTiles : bossBurstTiles(run, enemy),
      dmg: Math.round(enemy.atk * 2),
    };
  } else if (enemy.boss && kind === 'burst' && d <= 2 && chance(run, 0.55)) {
    const tiles = bossBurstTiles(run, enemy);
    enemy.chargeTiles = tiles;
    intent = { kind: 'burst', tiles, dmg: 0, charge: true };
  }
  if (intent && !intent.charge && def.statusOnHit && chance(run, def.statusOnHit.chance ?? 1)) {
    intent.applies = {
      id: def.statusOnHit.id,
      stacks: def.statusOnHit.stacks,
      turns: def.statusOnHit.turns,
    };
  }
  enemy.intent = intent;
}

function planIntents(run: RunState) {
  for (const enemy of run.enemies) {
    if (enemy.stun > 0) {
      enemy.stun--;
      enemy.intent = null;
      continue;
    }
    if (enemy.trust >= 100) {
      enemy.intent = null;
      continue;
    }
    planOne(run, enemy);
  }
}

function executeIntents(run: RunState) {
  for (const enemy of [...run.enemies]) {
    if (!alive(run, enemy) || !enemy.intent) continue;
    const intent = enemy.intent;
    enemy.intent = null;
    if (intent.charge) {
      enemy.charged = true;
      bump(run, 3);
      log(run, `${nameOf(enemy)} gathers power! Leave the marked tiles or hit hard.`);
      continue;
    }
    if (enemy.charged) {
      enemy.charged = false;
      enemy.chargeTiles = [];
      log(run, `${nameOf(enemy)} unleashes the charged slam!`);
    }
    if (intent.kind === 'heal') {
      const target = [...run.enemies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (target && target.hp < target.maxHp) {
        target.hp = Math.min(target.maxHp, target.hp + intent.dmg);
        log(run, `${nameOf(enemy)} mends ${nameOf(target)}.`);
      }
      continue;
    }
    if (intent.kind === 'summon') {
      const spot = DIRS.map((dir) => ({ x: enemy.x + dir.x, y: enemy.y + dir.y })).find((pos) =>
        isFree(run, pos.x, pos.y),
      );
      if (spot && run.enemies.length < 5) {
        const minion = makeEnemy(run, pick(run, minionPool(run.floor)), spot.x, spot.y);
        run.enemies.push(minion);
        if (!run.seen.includes(minion.id)) run.seen.push(minion.id);
        log(run, `${nameOf(enemy)} calls a ${nameOf(minion)}.`);
      }
      continue;
    }
    const raw = Math.max(1, Math.round(intent.dmg * (hasStatus(enemy, 'weak') ? 0.75 : 1)));
    for (const tile of intent.tiles) {
      if (isPlayerAt(run, tile.x, tile.y)) {
        hurtPlayer(run, raw, enemy);
        if (intent.applies && !run.player.statusImmune && run.phase !== 'dead') {
          applyStatus(run.player, intent.applies.id, intent.applies.stacks, intent.applies.turns);
          fx(run, 'trust', run.player.x, run.player.y, STATUS_LABEL[intent.applies.id].toUpperCase());
          log(run, `${STATUS_LABEL[intent.applies.id]} clings to you.`);
        }
        if (enemy.boss && enemy.enraged && !run.player.statusImmune && run.phase !== 'dead') {
          applyStatus(run.player, 'burn', 2, 2);
        }
      }
      const other = enemyAt(run, tile.x, tile.y);
      if (other && other.uid !== enemy.uid) {
        log(run, `${nameOf(enemy)} hits ${nameOf(other)}!`);
        hurtEnemy(run, other, raw, false);
      }
      if (run.phase === 'dead' || run.phase === 'ending') return;
    }
  }
}

function tickDamage(
  holder: StatusHolder,
  id: StatusId,
  onDamage: (amount: number) => void,
) {
  const status = holder.statuses[id];
  if (!status || status.turns <= 0) return;
  onDamage(status.stacks);
  if (id === 'poison') status.stacks = Math.max(0, status.stacks - 1);
  status.turns--;
  if (status.turns <= 0 || (id === 'poison' && status.stacks <= 0)) delete holder.statuses[id];
}

/** Ailments resolve after enemy actions but before next turn's telegraphs. */
function tickStatuses(run: RunState) {
  const player = run.player;
  for (const id of DOT_STATUSES) {
    tickDamage(player, id, (amount) => {
      player.hp -= amount;
      fx(run, id === 'burn' ? 'crit' : 'dmg', player.x, player.y, `-${amount}`);
      log(run, `${STATUS_LABEL[id]} eats ${amount} HP.`);
    });
  }
  const regen = player.statuses.regen;
  if (regen && regen.turns > 0) {
    healPlayer(run, regen.stacks);
    regen.turns--;
    if (regen.turns <= 0) delete player.statuses.regen;
  }
  for (const enemy of [...run.enemies]) {
    if (!alive(run, enemy)) continue;
    for (const id of DOT_STATUSES) {
      tickDamage(enemy, id, (amount) => {
        fx(run, id === 'burn' ? 'crit' : 'dmg', enemy.x, enemy.y, `-${amount}`);
        hurtEnemy(run, enemy, amount, false, { pierce: true });
      });
    }
  }
  for (const holder of [player, ...run.enemies]) {
    for (const id of ['weak', 'vulnerable', 'slow', 'haste'] as StatusId[]) {
      const status = holder.statuses[id];
      if (!status) continue;
      status.turns--;
      if (status.turns <= 0) delete holder.statuses[id];
    }
  }
  if (player.hp <= 0 && run.phase === 'explore') die(run);
}

function tickHazard(run: RunState) {
  const hazard = run.hazard;
  if (!hazard) return;
  hazard.turns--;
  if (hazard.turns > 0) return;
  const keys = new Set(hazard.tiles.map((tile) => `${tile.x},${tile.y}`));
  const onTile = (pos: Pos) => keys.has(`${pos.x},${pos.y}`);
  bump(run, 4);
  log(run, hazard.kind === 'tide' ? 'The tide sweeps the marked line!' : 'Embers roar across the marked line!');
  if (onTile(run.player)) {
    hurtPlayer(run, hazard.dmg, undefined, true);
    if (run.phase === 'explore') {
      if (hazard.kind === 'cinder') applyStatus(run.player, 'burn', 2, 2);
      else applyStatus(run.player, 'slow', 1, 2);
    }
  }
  for (const enemy of [...run.enemies]) {
    if (!alive(run, enemy) || !onTile(enemy)) continue;
    fx(run, hazard.kind === 'cinder' ? 'crit' : 'dmg', enemy.x, enemy.y, `-${hazard.dmg}`);
    hurtEnemy(run, enemy, hazard.dmg, false, { pierce: true });
  }
  scheduleHazard(run);
}

function endTurn(run: RunState) {
  executeIntents(run);
  if (run.phase === 'dead' || run.phase === 'ending') return;
  tickStatuses(run);
  // Statuses can kill the player or finish the run, so re-check the phase.
  if (run.phase !== 'explore') return;
  tickHazard(run);
  if (run.phase !== 'explore') return;
  planIntents(run);
  const player = run.player;
  player.ap = player.maxAp + (hasStatus(player, 'haste') ? 1 : 0);
  player.guard = false;
  player.shield = 0;
  player.buffAtk = 0;
  player.statusImmune = false;
  for (const skill of player.skills) skill.cd = Math.max(0, skill.cd - 1);
  const regen = affixTotal(player, 'regen');
  if (regen) player.hp = Math.min(maxHpOf(player), player.hp + regen);
  run.turn++;
}

function openLevelUp(run: RunState) {
  const player = run.player;
  const owned = new Set(player.skills.map((skill) => skill.id));
  const pool: string[] = ['hp', 'atk', 'def', 'heal', 'gold', 'ap'];
  if (player.skills.length < MAX_SKILLS) {
    for (const skill of shuffle(run, SKILLS.filter((item) => !owned.has(item.id))).slice(0, 3)) {
      pool.push(`skill:${skill.id}`);
    }
  }
  pool.push(`item:${pick(run, ITEMS.filter((item) => item.id !== 'letter')).id}`);
  const unowned = RELICS.filter((relic) => !run.relics.includes(relic.id));
  const relicOffer = unowned.length && chance(run, 0.3) ? `relic:${pick(run, unowned).id}` : null;
  const offers = shuffle(run, pool).slice(0, 3);
  if (relicOffer && !offers.includes(relicOffer)) offers[offers.length - 1] = relicOffer;
  run.offers = offers;
  run.phase = 'levelup';
}

/** After every action: open pending level-ups, then end the turn when AP runs out. */
function settle(run: RunState): RunState {
  if (run.phase === 'explore' && run.pendingLevels > 0) openLevelUp(run);
  if (run.phase === 'explore' && run.player.ap <= 0) endTurn(run);
  if (run.phase === 'explore' && run.pendingLevels > 0) openLevelUp(run);
  return run;
}

function spend(run: RunState, ap: number) {
  run.player.ap -= ap;
}

/* ---------- player actions ---------- */

export function attack(source: RunState, uid: number): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  const enemy = run.enemies.find((item) => item.uid === uid);
  if (!enemy || dist(enemy, run.player) !== 1) {
    log(run, 'Attack needs an adjacent foe.');
    return run;
  }
  const dx = sign(enemy.x - run.player.x);
  const dy = sign(enemy.y - run.player.y);
  playerHit(run, enemy, 1);
  if (alive(run, enemy)) pushEnemy(run, enemy, dx, dy, 1);
  spend(run, 1);
  return settle(run);
}

function onEnterTile(run: RunState) {
  const { x, y } = run.player;
  const tile = tileAt(run, x, y);
  if (tile === '~') {
    log(run, 'Spikes!');
    hurtPlayer(run, 2, undefined, true);
    if (run.phase === 'explore') applyStatus(run.player, 'bleed', 1, 2);
  } else if (tile === '$') {
    setTile(run, x, y, '.');
    run.chest = genGear(run);
    const unowned = RELICS.filter((relic) => !run.relics.includes(relic.id));
    run.chestRelic = unowned.length && chance(run, 0.55) ? pick(run, unowned).id : null;
    run.phase = 'chest';
  } else if (tile === '+') {
    setTile(run, x, y, '.');
    run.phase = 'campfire';
  } else if (tile === 'S') {
    setTile(run, x, y, '.');
    run.shop = genShop(run);
    run.phase = 'shop';
  } else if (tile === '?') {
    setTile(run, x, y, '.');
    run.eventId = pick(run, EVENTS).id;
    run.phase = 'event';
  } else if (tile === '>') {
    log(run, run.cleared ? 'Stairs. Press Enter to descend.' : 'Sealed. Defeat or spare every foe.');
  }
}

export function move(source: RunState, dx: number, dy: number): RunState {
  if (source.phase !== 'explore') return source;
  const x = source.player.x + dx;
  const y = source.player.y + dy;
  if (!inBounds(x, y) || tileAt(source, x, y) === '#') return source;
  const enemy = enemyAt(source, x, y);
  if (enemy) return attack(source, enemy.uid);
  const run = clone(source);
  clearFx(run);
  run.player.x = x;
  run.player.y = y;
  spend(run, 1);
  onEnterTile(run);
  return settle(run);
}

export function descend(source: RunState): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  const { x, y } = run.player;
  if (tileAt(run, x, y) !== '>') {
    log(run, 'Find the stairs (>) first.');
    return run;
  }
  if (!run.cleared) {
    log(run, 'Sealed. Defeat or spare every foe.');
    return run;
  }
  run.floor++;
  if (run.floor % 5 === 1) healPlayer(run, maxHpOf(run.player) * 0.2);
  enterFloor(run);
  return run;
}

export function guard(source: RunState): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  run.player.guard = true;
  run.player.ap = 0;
  log(run, 'You brace. Damage halved until your next turn.');
  return settle(run);
}

export function wait(source: RunState): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  run.player.ap = 0;
  return settle(run);
}

export const SURGE_COST = 3;

/** Free, repeatable offense/defense trade-off. The danger is in leaving it on. */
export function cycleStance(source: RunState): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  const next = STANCE_ORDER[(STANCE_ORDER.indexOf(run.player.stance) + 1) % STANCE_ORDER.length];
  run.player.stance = next;
  fx(run, 'xp', run.player.x, run.player.y, STANCES[next].name.toUpperCase());
  log(run, `Stance: ${STANCES[next].name}. ${STANCES[next].desc}.`);
  return run;
}

/** Active burst. Relics only fire here, so choosing WHEN to surge is the game. */
export function surge(source: RunState): RunState {
  if (source.phase !== 'explore' || source.player.surge < SURGE_COST) return source;
  const run = clone(source);
  clearFx(run);
  const player = run.player;
  player.surge -= SURGE_COST;
  player.ap += 2;
  player.buffAtk += 2;
  player.statusImmune = true;
  clearHarmfulStatuses(player);
  bump(run, 5);
  fx(run, 'xp', player.x, player.y, 'SURGE!');
  log(run, 'SURGE! +2 AP, +2 ATK, ailments cleared, splash damage.');

  for (const enemy of run.enemies.filter((item) => dist(item, player) <= 2)) {
    const dealt = playerHit(run, enemy, 0.8, true);
    if (dealt > 0 && alive(run, enemy)) {
      if (hasRelic(run, 'emberheart')) applyStatus(enemy, 'burn', 3, 3);
      if (hasRelic(run, 'venomfang')) applyStatus(enemy, 'poison', 3, 3);
    }
  }
  if (hasRelic(run, 'wardstone')) player.shield += 10;
  if (hasRelic(run, 'swiftboots')) player.ap += 2;
  if (hasRelic(run, 'miser')) {
    player.gold += 20;
    fx(run, 'gold', player.x, player.y, '+20g');
  }
  if (hasRelic(run, 'vampire')) healPlayer(run, 8);
  if (hasRelic(run, 'thornmail')) {
    for (const enemy of run.enemies.filter((item) => dist(item, player) === 1)) {
      hurtEnemy(run, enemy, 4, true, { noSurge: true });
    }
  }
  if (hasRelic(run, 'scholar')) gainXp(run, 12);
  if (hasRelic(run, 'warherd')) player.buffAtk += 2;
  if (hasRelic(run, 'phoenix')) {
    healPlayer(run, maxHpOf(player) * 0.25);
    clearHarmfulStatuses(player);
  }
  return settle(run);
}

const reachOf = (player: Player) => affixTotal(player, 'reach');

export function enemiesInRange(run: RunState, range: number): Enemy[] {
  return run.enemies
    .filter((enemy) => dist(enemy, run.player) <= range)
    .sort((a, b) => dist(a, run.player) - dist(b, run.player) || a.y - b.y || a.x - b.x);
}

export function skillRange(run: RunState, skillId: string): number {
  const def = SKILL_BY_ID[skillId];
  return def.target === 'self' ? 0 : def.range + (def.range > 1 ? reachOf(run.player) : 0);
}

export function useSkill(source: RunState, slotIndex: number, uid?: number): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  const player = run.player;
  const slot = player.skills[slotIndex];
  if (!slot) return source;
  const def = SKILL_BY_ID[slot.id];
  if (slot.cd > 0) {
    log(run, `${def.name} recharges in ${slot.cd}.`);
    return run;
  }

  if (def.target === 'self') {
    if (def.heal) healPlayer(run, maxHpOf(player) * def.heal);
    if (def.shield) player.shield += def.shield;
    if (def.buff) player.buffAtk += def.buff;
    if (def.ap) {
      player.ap += def.ap;
      fx(run, 'xp', player.x, player.y, `+${def.ap} AP`);
    }
    if (def.cleanse) {
      clearHarmfulStatuses(player);
      log(run, 'Your ailments wash away.');
    }
    applySpecs(player, def.status);
    if (def.allAdjacent) {
      const targets = run.enemies.filter((enemy) => dist(enemy, player) === 1);
      if (!targets.length) log(run, 'Nothing adjacent.');
      for (const enemy of targets) playerHit(run, enemy, def.dmg ?? 1);
    }
    if (def.radius) {
      for (const enemy of run.enemies.filter((item) => dist(item, player) <= def.radius!)) {
        if (def.dmg) {
          playerHit(run, enemy, def.dmg);
          if (def.push && alive(run, enemy)) {
            pushEnemy(run, enemy, sign(enemy.x - player.x), sign(enemy.y - player.y), def.push);
          }
        }
        if (def.trust) addTrust(run, enemy, def.trust);
      }
    }
    log(run, `${def.name}.`);
  } else {
    const enemy = run.enemies.find((item) => item.uid === uid);
    if (!enemy || dist(enemy, player) > skillRange(run, slot.id)) {
      log(run, 'Out of range.');
      return run;
    }
    if (def.lunge) {
      const spot = DIRS.map((dir) => ({ x: enemy.x + dir.x, y: enemy.y + dir.y }))
        .filter((pos) => isFree(run, pos.x, pos.y) && ['.', '>'].includes(tileAt(run, pos.x, pos.y)))
        .sort((a, b) => dist(a, player) - dist(b, player))[0];
      if (!spot && dist(enemy, player) !== 1) {
        log(run, 'No room to land.');
        return run;
      }
      if (spot && dist(enemy, player) !== 1) {
        player.x = spot.x;
        player.y = spot.y;
      }
    }
    if (def.swap) {
      const from = { x: player.x, y: player.y };
      player.x = enemy.x;
      player.y = enemy.y;
      moveEnemy(run, enemy, from.x, from.y);
      if (tileAt(run, player.x, player.y) === '~') hurtPlayer(run, 2, undefined, true);
    }
    if (def.pull) {
      for (let i = 0; i < 6 && dist(enemy, player) > 1; i++) {
        const dx = Math.abs(player.x - enemy.x) >= Math.abs(player.y - enemy.y) ? sign(player.x - enemy.x) : 0;
        const dy = dx === 0 ? sign(player.y - enemy.y) : 0;
        if (!isFree(run, enemy.x + dx, enemy.y + dy)) break;
        moveEnemy(run, enemy, enemy.x + dx, enemy.y + dy);
      }
    }
    if (def.mark) {
      enemy.marked = true;
      log(run, `${nameOf(enemy)} is exposed.`);
    }
    if (def.synergy) {
      const bonus = run.combo * 2;
      if (bonus > 0) log(run, `Momentum rides your combo x${run.combo}.`);
      const boosted = (def.dmg ?? 1) + bonus * 0.25;
      const dealt = playerHit(run, enemy, boosted);
      if (def.lifesteal) healPlayer(run, dealt);
      slot.cd = def.cd;
      spend(run, 1);
      return settle(run);
    }
    if (def.combo) {
      const strikes = Math.max(1, player.ap + comboBonus(run.combo));
      log(run, `${def.name}: ${strikes} hits!`);
      let total = 0;
      for (let hit = 0; hit < strikes && alive(run, enemy); hit++) {
        total += playerHit(run, enemy, def.dmg ?? 1);
      }
      if (total > 0) bump(run, 2);
      slot.cd = def.cd;
      spend(run, 1);
      return settle(run);
    }
    if (def.dmg) {
      const mult = def.execute && enemy.hp <= enemy.maxHp / 2 ? def.dmg * 3 : def.dmg;
      const neighbors = def.aoe ? run.enemies.filter((item) => item.uid !== enemy.uid && dist(item, enemy) === 1) : [];
      for (let hit = 0; hit < (def.hits ?? 1); hit++) {
        const dealt = playerHit(run, enemy, mult);
        if (def.lifesteal) healPlayer(run, dealt);
      }
      for (const other of neighbors) playerHit(run, other, def.dmg);
    }
    if (def.push && alive(run, enemy)) {
      pushEnemy(run, enemy, sign(enemy.x - player.x), sign(enemy.y - player.y), def.push);
    }
    if ((def.stun || def.cancelIntent) && alive(run, enemy)) {
      enemy.intent = null;
      if (def.stun) enemy.stun = 1;
      log(run, `${nameOf(enemy)} ${def.stun ? 'is stunned' : 'calms'}.`);
    }
    if (def.trust && alive(run, enemy)) addTrust(run, enemy, def.trust);
    if (alive(run, enemy) && def.status) {
      applySpecs(enemy, def.status);
      log(run, `${def.name}: ${nameOf(enemy)} is afflicted.`);
    }
    if (!def.dmg && !def.mark && !def.stun && !def.cancelIntent && !def.status) log(run, `${def.name}.`);
  }
  slot.cd = def.cd;
  spend(run, 1);
  return settle(run);
}

export function itemRange(itemId: string): number {
  return ITEM_BY_ID[itemId]?.range ?? 0;
}

export function useItem(source: RunState, index: number, uid?: number): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  const player = run.player;
  const itemId = player.items[index];
  const def = ITEM_BY_ID[itemId];
  if (!def) return source;
  const enemy = run.enemies.find((item) => item.uid === uid);
  if (def.target === 'enemy' && (!enemy || dist(enemy, player) > def.range)) {
    log(run, 'Out of range.');
    return run;
  }

  switch (itemId) {
    case 'potion':
      healPlayer(run, 10);
      break;
    case 'elixir':
      healPlayer(run, maxHpOf(player));
      break;
    case 'bomb': {
      const targets = run.enemies.filter((item) => dist(item, enemy!) <= 1);
      log(run, 'Boom!');
      for (const target of targets) hurtEnemy(run, target, 5, true);
      break;
    }
    case 'smoke':
      for (const item of run.enemies) item.intent = null;
      log(run, 'Smoke fills the room. Every attack is lost.');
      break;
    case 'tea':
      log(run, `${nameOf(enemy!)} sips the tea.`);
      addTrust(run, enemy!, 45);
      break;
    case 'whetstone':
      player.floorAtk += 2;
      log(run, 'Your weapon gleams. +2 ATK this floor.');
      break;
    case 'scroll':
      player.shield += 8;
      log(run, '+8 shield.');
      break;
    case 'powder':
      enemy!.intent = null;
      enemy!.stun = 1;
      log(run, `${nameOf(enemy!)} is stunned.`);
      break;
    case 'phase': {
      const danger = dangerSet(run);
      const spots: Pos[] = [];
      for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
          if (isFree(run, x, y) && tileAt(run, x, y) === '.' && !danger.has(`${x},${y}`)) spots.push({ x, y });
        }
      }
      if (spots.length) {
        const spot = pick(run, spots);
        player.x = spot.x;
        player.y = spot.y;
        log(run, 'You blink to safety.');
      }
      break;
    }
    case 'letter':
      if (enemy!.boss) {
        log(run, `${nameOf(enemy!)} reads it, moved but proud.`);
        addTrust(run, enemy!, 25);
      } else {
        addTrust(run, enemy!, 100);
      }
      break;
    case 'spark': {
      const near = run.enemies.filter((item) => dist(item, player) <= 2);
      log(run, 'The bottle shatters — sparks arc everywhere!');
      bump(run, 3);
      for (const target of near) hurtEnemy(run, target, 6, true);
      break;
    }
    case 'bloodstone': {
      player.hp = Math.max(1, player.hp - 4);
      fx(run, 'dmg', player.x, player.y, '-4');
      log(run, 'The stone drinks. Every foe bleeds.');
      bump(run, 3);
      for (const target of [...run.enemies]) hurtEnemy(run, target, 3, true);
      break;
    }
    case 'focus':
      player.ap += 3;
      fx(run, 'xp', player.x, player.y, '+3 AP');
      log(run, 'Your mind sharpens. +3 AP this turn.');
      break;
    case 'trapkit': {
      const tile = tileAt(run, player.x, player.y);
      if (tile !== '.') {
        log(run, 'Needs plain floor under you.');
        return run;
      }
      setTile(run, player.x, player.y, '~');
      log(run, 'You rig a spike trap at your feet and step off.');
      const spot = DIRS.map((dir) => ({ x: player.x + dir.x, y: player.y + dir.y })).find((pos) =>
        isFree(run, pos.x, pos.y) && tileAt(run, pos.x, pos.y) === '.',
      );
      if (spot) {
        player.x = spot.x;
        player.y = spot.y;
      }
      break;
    }
    case 'firebomb': {
      const targets = run.enemies.filter((item) => dist(item, enemy!) <= 1);
      log(run, 'Fire blooms across the tiles!');
      bump(run, 3);
      for (const target of targets) {
        hurtEnemy(run, target, 6, true);
        if (alive(run, target)) applyStatus(target, 'burn', 2, 2);
      }
      break;
    }
    case 'antidote':
      clearHarmfulStatuses(player);
      healPlayer(run, 8);
      log(run, 'The antidote burns clean.');
      break;
    case 'chains':
      enemy!.intent = null;
      enemy!.stun = 1;
      applyStatus(enemy!, 'slow', 1, 3);
      log(run, `${nameOf(enemy!)} is chained and slowed.`);
      break;
  }
  player.items.splice(index, 1);
  spend(run, 1);
  return settle(run);
}

export function check(source: RunState, uid: number): RunState {
  const run = clone(source);
  clearFx(run);
  const enemy = run.enemies.find((item) => item.uid === uid);
  if (!enemy) return source;
  const def = ENEMY_BY_ID[enemy.id];
  const best = [...def.acts].sort((a, b) => b.trust - a.trust)[0];
  log(run, `${def.name}: HP ${enemy.hp}/${enemy.maxHp} ATK ${enemy.atk}. ${def.lore} Seems to like "${best.label}".`);
  return run;
}

export function act(source: RunState, uid: number, option: number): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  const enemy = run.enemies.find((item) => item.uid === uid);
  if (!enemy) return source;
  if (dist(enemy, run.player) > 5) {
    log(run, 'Too far to talk.');
    return run;
  }
  const choice = ENEMY_BY_ID[enemy.id].acts[option];
  if (!choice) return source;
  const repeat = enemy.actsUsed.includes(option);
  const amount = repeat && choice.trust > 0 ? Math.round(choice.trust / 2) : choice.trust;
  if (!repeat) enemy.actsUsed.push(option);
  log(run, `${choice.label}. ${choice.text}${repeat && choice.trust > 0 ? ' (less effective)' : ''}`);
  addTrust(run, enemy, enemy.boss && amount > 0 ? Math.round(amount * 0.8) : amount);
  spend(run, 1);
  return settle(run);
}

export function canSpare(enemy: Enemy): boolean {
  return enemy.trust >= 100 || (!enemy.boss && enemy.hp <= enemy.maxHp * 0.25 && enemy.trust >= 40);
}

export function mercy(source: RunState, uid: number): RunState {
  if (source.phase !== 'explore') return source;
  const run = clone(source);
  clearFx(run);
  const enemy = run.enemies.find((item) => item.uid === uid);
  if (!enemy) return source;
  if (canSpare(enemy)) {
    resolve(run, enemy, 'spare');
  } else {
    log(run, `${nameOf(enemy)} won't accept mercy yet (trust ${enemy.trust}%).`);
    addTrust(run, enemy, 5);
  }
  spend(run, 1);
  return settle(run);
}

/* ---------- menus between turns ---------- */

export function offerLabel(code: string): string {
  if (code === 'hp') return '+4 Max HP';
  if (code === 'atk') return '+1 ATK';
  if (code === 'def') return '+1 DEF';
  if (code === 'heal') return 'Full heal';
  if (code === 'gold') return '+30 gold';
  if (code === 'ap') return '+1 AP every turn';
  const [kind, id] = code.split(':');
  if (kind === 'skill') return `Learn ${SKILL_BY_ID[id].name}: ${SKILL_BY_ID[id].desc}`;
  if (kind === 'item') return `Take ${ITEM_BY_ID[id].name}: ${ITEM_BY_ID[id].desc}`;
  if (kind === 'relic') return `Relic — ${RELIC_BY_ID[id]?.name ?? id}: ${RELIC_BY_ID[id]?.desc ?? ''}`;
  return code;
}

export function chooseLevel(source: RunState, index: number): RunState {
  if (source.phase !== 'levelup') return source;
  const run = clone(source);
  clearFx(run);
  const player = run.player;
  const code = run.offers[index];
  if (!code) return source;
  if (code === 'hp') {
    player.baseHp += 4;
    player.hp += 4;
  } else if (code === 'atk') player.baseAtk += 1;
  else if (code === 'def') player.baseDef += 1;
  else if (code === 'heal') player.hp = maxHpOf(player);
  else if (code === 'gold') player.gold += 30;
  else if (code === 'ap') {
    player.maxAp += 1;
    player.ap += 1;
  } else if (code.startsWith('skill:')) player.skills.push({ id: code.slice(6), cd: 0 });
  else if (code.startsWith('item:') && player.items.length < MAX_ITEMS) player.items.push(code.slice(5));
  else if (code.startsWith('relic:')) grantRelic(run, code.slice(6));
  log(run, offerLabel(code));
  run.pendingLevels--;
  run.offers = [];
  run.phase = 'explore';
  return settle(run);
}

export const gearValue = (gear: Gear) => 6 + gear.rarity * 8 + gear.atk * 2 + gear.def * 3;

function equip(run: RunState, gear: Gear) {
  const player = run.player;
  const old = player.gear[gear.slot];
  const before = maxHpOf(player);
  player.gear[gear.slot] = gear;
  const after = maxHpOf(player);
  player.hp = Math.max(1, Math.min(after, player.hp + Math.max(0, after - before)));
  if (old) {
    const value = gearValue(old);
    player.gold += value;
    log(run, `Equipped ${gear.name}. Sold ${old.name} for ${value}g.`);
  } else {
    log(run, `Equipped ${gear.name}.`);
  }
}

export function takeChest(source: RunState, take: boolean): RunState {
  if (source.phase !== 'chest' || !source.chest) return source;
  const run = clone(source);
  clearFx(run);
  if (take) equip(run, run.chest!);
  else {
    const value = gearValue(run.chest!);
    run.player.gold += value;
    log(run, `Sold ${run.chest!.name} for ${value}g.`);
  }
  if (run.chestRelic) grantRelic(run, run.chestRelic);
  run.chest = null;
  run.chestRelic = null;
  run.phase = 'explore';
  return settle(run);
}

export function buy(source: RunState, index: number): RunState {
  if (source.phase !== 'shop') return source;
  const run = clone(source);
  clearFx(run);
  const offer = run.shop[index];
  const player = run.player;
  if (!offer) return source;
  if (player.gold < offer.price) {
    log(run, 'Not enough gold.');
    return run;
  }
  if (offer.kind === 'item') {
    if (player.items.length >= MAX_ITEMS) {
      log(run, 'Your bag is full.');
      return run;
    }
    player.items.push(offer.itemId!);
    log(run, `Bought ${ITEM_BY_ID[offer.itemId!].name}.`);
  } else if (offer.kind === 'gear') {
    equip(run, offer.gear!);
  } else {
    healPlayer(run, maxHpOf(player) * 0.5);
  }
  player.gold -= offer.price;
  run.shop.splice(index, 1);
  return run;
}

export function leave(source: RunState): RunState {
  if (!['shop', 'event', 'campfire'].includes(source.phase)) return source;
  const run = clone(source);
  clearFx(run);
  run.shop = [];
  run.eventId = null;
  run.phase = 'explore';
  return settle(run);
}

export const CAMPFIRE_OPTIONS = ['Rest: heal 30%', 'Reflect: gain XP', 'Sharpen: +1 ATK, -3 max HP'];

export function campfire(source: RunState, choice: number): RunState {
  if (source.phase !== 'campfire') return source;
  const run = clone(source);
  clearFx(run);
  const player = run.player;
  if (choice === 0) healPlayer(run, maxHpOf(player) * (run.heat >= 7 ? 0.15 : 0.3));
  else if (choice === 1) gainXp(run, 12 + run.floor);
  else {
    player.baseAtk += 1;
    player.baseHp = Math.max(5, player.baseHp - 3);
    player.hp = Math.min(player.hp, maxHpOf(player));
    log(run, 'Sharper, but thinner. +1 ATK.');
  }
  run.phase = 'explore';
  return settle(run);
}

export function chooseEvent(source: RunState, index: number): RunState {
  if (source.phase !== 'event' || !source.eventId) return source;
  const run = clone(source);
  clearFx(run);
  const choice = EVENT_BY_ID[run.eventId!].choices[index];
  if (!choice) return source;
  const player = run.player;
  const ops = choice.effect.split('|').map((part) => {
    const [op, raw] = part.split(':');
    return { op, raw, value: Number(raw) };
  });
  const cost = ops.filter((op) => op.op === 'gold' && op.value < 0).reduce((sum, op) => sum - op.value, 0);
  if (cost > player.gold) {
    log(run, 'Not enough gold.');
    return run;
  }
  run.eventId = null;
  run.phase = 'explore';
  if (choice.text) log(run, choice.text);
  for (const { op, raw, value } of ops) {
    if (op === 'heal') healPlayer(run, value);
    else if (op === 'hurt') {
      player.hp = Math.max(1, player.hp - value);
      log(run, `-${value} HP.`);
    } else if (op === 'gold') player.gold = Math.max(0, player.gold + value);
    else if (op === 'maxhp') {
      player.baseHp += value;
      player.hp += value;
    } else if (op === 'atk') player.baseAtk += value;
    else if (op === 'def') player.baseDef += value;
    else if (op === 'xp') gainXp(run, value);
    else if (op === 'item') {
      if (player.items.length < MAX_ITEMS) player.items.push(raw);
      else log(run, 'Bag full — you leave it.');
    } else if (op === 'kind') run.spares += value;
    else if (op === 'cruel') run.kills += value;
    else if (op === 'gamble') {
      if (chance(run, 0.5)) {
        player.gold += 30;
        log(run, 'Heads! +30 gold.');
      } else {
        player.hp = Math.max(1, player.hp - 5);
        log(run, 'Tails. The coin bites you. -5 HP.');
      }
    } else if (op === 'gear') {
      run.chest = genGear(run, 1);
      run.phase = 'chest';
    } else if (op === 'relic') {
      grantRelic(run);
    }
  }
  return settle(run);
}

/* ---------- display helpers ---------- */

export function dangerSet(run: RunState): Set<string> {
  const set = new Set<string>();
  for (const enemy of run.enemies) {
    for (const tile of enemy.intent?.tiles ?? []) set.add(`${tile.x},${tile.y}`);
  }
  for (const tile of run.hazard?.tiles ?? []) set.add(`${tile.x},${tile.y}`);
  return set;
}

const INTENT_LABEL: Record<IntentKind, string> = {
  strike: 'Strike',
  line: 'Beam',
  burst: 'Slam',
  shot: 'Shot',
  heal: 'Mend ally',
  summon: 'Summon',
};

export function describeIntent(enemy: Enemy): string {
  if (enemy.trust >= 100) return 'Hesitating';
  if (enemy.stun > 0) return 'Stunned';
  if (enemy.charged || enemy.intent?.charge) return 'WINDING UP — hit hard to interrupt';
  if (enemy.enraged) return 'ENRAGED';
  if (!enemy.intent) return 'Moving';
  const { kind, dmg, applies } = enemy.intent;
  const base = kind === 'heal' || kind === 'summon' ? INTENT_LABEL[kind] : `${INTENT_LABEL[kind]} ${dmg}`;
  return applies ? `${base} +${STATUS_LABEL[applies.id]}` : base;
}

export function eliteInfo(enemy: Enemy): string | null {
  if (!enemy.elite) return null;
  return enemy.elite.traits.map((trait) => ELITE_TRAIT_INFO[trait] ?? trait).join(', ');
}

/* ---------- meta ---------- */

export function runEchoes(run: RunState): number {
  const won = run.phase === 'ending';
  const base =
    (run.floor - 1) * 3 +
    run.kills +
    run.spares * 2 +
    run.fallen +
    (run.bossKills + run.bossSpares) * 12 +
    (won ? 60 : 0);
  return Math.max(1, Math.round(base * (1 + run.heat * 0.15)));
}

export function applyRunEnd(source: MetaState, run: RunState): MetaState {
  const meta = clone(source);
  const won = run.phase === 'ending';
  meta.echoes += runEchoes(run);
  meta.runs++;
  if (won) {
    meta.wins++;
    if (run.heat >= meta.heatUnlocked) meta.heatUnlocked = Math.min(MAX_HEAT, run.heat + 1);
    if (run.ending && !meta.endings.includes(run.ending)) meta.endings.push(run.ending);
  }
  meta.bestFloor = Math.max(meta.bestFloor, run.floor);
  meta.totalKills += run.kills + run.bossKills;
  meta.totalSpares += run.spares + run.bossSpares;
  for (const id of run.seen) if (!meta.codex.includes(id)) meta.codex.push(id);

  const kills = run.kills + run.bossKills;
  const spares = run.spares + run.bossSpares;
  const earned: Record<string, boolean> = {
    first_win: won,
    pacifist: won && kills === 0,
    gentle: run.ending === 'gentle',
    combo10: run.bestCombo >= 10,
    spares10: spares >= 10,
    heat5: won && run.heat >= 5,
    speed: won && run.turn <= 120,
    mythic: Object.values(run.player.gear).some((gear) => gear?.rarity === 3),
    relics3: run.relics.length >= 3,
    deep: run.floor >= 20,
    allclasses: meta.classesPlayed.length >= CLASSES.length,
  };
  for (const achievement of ACHIEVEMENTS) {
    if (earned[achievement.id] && !meta.achievements.includes(achievement.id)) {
      meta.achievements.push(achievement.id);
      meta.echoes += achievement.echoes;
    }
  }
  return meta;
}

export function buyUpgrade(source: MetaState, id: string): MetaState {
  const def = UPGRADES.find((item) => item.id === id);
  const level = source.upgrades[id] ?? 0;
  if (!def || level >= def.max) return source;
  const cost = upgradeCost(def, level);
  if (source.echoes < cost) return source;
  const meta = clone(source);
  meta.echoes -= cost;
  meta.upgrades[id] = level + 1;
  return meta;
}

export function unlockClass(source: MetaState, id: string): MetaState {
  const def = CLASSES.find((item) => item.id === id);
  if (!def || source.classes.includes(id) || source.echoes < def.cost) return source;
  const meta = clone(source);
  meta.echoes -= def.cost;
  meta.classes.push(id);
  return meta;
}
