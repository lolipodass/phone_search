export const SAVE_VERSION = 1;
export const GRID_W = 9;
export const GRID_H = 7;
export const FLOORS = 25;
export const MAX_SKILLS = 4;
export const MAX_ITEMS = 5;
export const MAX_HEAT = 10;

export interface Pos {
  x: number;
  y: number;
}

/** '.' floor, '#' wall, '>' stairs, '~' spikes, '$' chest, '+' campfire, 'S' shop, '?' event */
export type Tile = '.' | '#' | '>' | '~' | '$' | '+' | 'S' | '?';

export type IntentKind = 'strike' | 'line' | 'burst' | 'shot' | 'heal' | 'summon';

export interface Intent {
  kind: IntentKind;
  tiles: Pos[];
  dmg: number;
}

export interface Enemy {
  uid: number;
  id: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  trust: number;
  angry: boolean;
  stun: number;
  marked: boolean;
  intent: Intent | null;
  actsUsed: number[];
  boss: boolean;
}

export type AffixId =
  | 'lifesteal'
  | 'thorns'
  | 'crit'
  | 'regen'
  | 'greed'
  | 'wisdom'
  | 'calm'
  | 'reach';

export interface Affix {
  id: AffixId;
  value: number;
}

export type GearSlot = 'weapon' | 'armor' | 'charm';

export interface Gear {
  name: string;
  slot: GearSlot;
  rarity: 0 | 1 | 2 | 3;
  atk: number;
  def: number;
  hp: number;
  affixes: Affix[];
}

export interface SkillSlot {
  id: string;
  cd: number;
}

export interface Player {
  x: number;
  y: number;
  hp: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  ap: number;
  maxAp: number;
  xp: number;
  level: number;
  gold: number;
  classId: string;
  skills: SkillSlot[];
  items: string[];
  gear: Record<GearSlot, Gear | null>;
  guard: boolean;
  shield: number;
  buffAtk: number;
  floorAtk: number;
}

export type Phase =
  | 'explore'
  | 'levelup'
  | 'chest'
  | 'shop'
  | 'campfire'
  | 'event'
  | 'dead'
  | 'ending';

export interface ShopOffer {
  kind: 'item' | 'gear' | 'mend';
  itemId?: string;
  gear?: Gear;
  price: number;
}

export interface RunState {
  seed: number;
  rng: number;
  heat: number;
  floor: number;
  turn: number;
  map: string[];
  player: Player;
  enemies: Enemy[];
  nextUid: number;
  log: string[];
  phase: Phase;
  cleared: boolean;
  kills: number;
  spares: number;
  fallen: number;
  bossKills: number;
  bossSpares: number;
  pendingLevels: number;
  offers: string[];
  chest: Gear | null;
  shop: ShopOffer[];
  eventId: string | null;
  seen: string[];
  ending: string | null;
  mods: { xp: number; trust: number; lucky: number };
}

export interface MetaState {
  echoes: number;
  runs: number;
  wins: number;
  bestFloor: number;
  heatUnlocked: number;
  upgrades: Record<string, number>;
  classes: string[];
  codex: string[];
  endings: string[];
  totalKills: number;
  totalSpares: number;
  lastHeat: number;
}

export interface GameSave {
  version: number;
  meta: MetaState;
  run: RunState | null;
}
