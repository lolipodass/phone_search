export const SAVE_VERSION = 4;
export const GRID_W = 9;
export const GRID_H = 7;
export const FLOORS = 25;
export const MAX_SKILLS = 4;
export const MAX_ITEMS = 5;
export const MAX_HEAT = 10;

/** Status effects. DoT statuses use `stacks` as damage/heal per turn; turn-based
 *  statuses use `turns` as remaining duration. */
export type StatusId =
  | 'burn'
  | 'poison'
  | 'bleed'
  | 'weak'
  | 'vulnerable'
  | 'slow'
  | 'haste'
  | 'regen';

export interface Status {
  stacks: number;
  turns: number;
}

export type Statuses = Partial<Record<StatusId, Status>>;

/** Offense/defense trade-off the player switches between at any time. */
export type Stance = 'steady' | 'aggressive' | 'reckless';

export interface Pos {
  x: number;
  y: number;
}

/** '.' floor, '#' wall, '>' stairs, '~' spikes, '$' chest, '+' campfire, 'S' shop, '?' event */
export type Tile = '.' | '#' | '>' | '~' | '$' | '+' | 'S' | '?';

export type IntentKind = 'strike' | 'line' | 'burst' | 'shot' | 'heal' | 'summon';

/** Elite modifiers chosen at spawn. Multiple can stack on one foe. */
export type EliteTrait = 'swift' | 'brutal' | 'tough' | 'shielded';

export interface Elite {
  traits: EliteTrait[];
  name: string;
}

/** One floating damage/heal number on the board. */
export interface Fx {
  id: number;
  kind: 'dmg' | 'crit' | 'heal' | 'block' | 'trust' | 'gold' | 'xp';
  x: number;
  y: number;
  text: string;
}

/** Screen shake strength for the latest action, in pixels. */
export interface Shake {
  power: number;
}

export interface Intent {
  kind: IntentKind;
  tiles: Pos[];
  dmg: number;
  /** Status inflicted on the player when this attack lands. */
  applies?: { id: StatusId; stacks: number; turns: number };
  /** A charge only telegraphs; it detonates on the following turn unless interrupted. */
  charge?: boolean;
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
  elite: Elite | null;
  enraged: boolean;
  statuses: Statuses;
  /** Passive armor: reduces non-piercing damage before other modifiers. */
  def: number;
  /** A boss winding up an attack; damaged by >= 4 breaks the charge. */
  charged: boolean;
  chargeTiles: Pos[];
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
  statuses: Statuses;
  stance: Stance;
  /** Spendable resource for the active Surge ability. */
  surge: number;
  maxSurge: number;
  /** While true, enemy attacks cannot inflict statuses (one enemy phase). */
  statusImmune: boolean;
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
  /** Relic revealed in the current chest, kept whichever gear option is chosen. */
  chestRelic: string | null;
  shop: ShopOffer[];
  eventId: string | null;
  seen: string[];
  ending: string | null;
  mods: { xp: number; trust: number; lucky: number };
  combo: number;
  bestCombo: number;
  /** Passive relics owned this run. */
  relics: string[];
  /** One-shot flags (e.g. Second Chance already used). */
  flags: string[];
  /** Telegraphed environmental wave; strikes when `turns` reaches zero. */
  hazard: { tiles: Pos[]; turns: number; kind: 'tide' | 'cinder'; dmg: number } | null;
  fx: Fx[];
  shake: number;
}

export interface MetaState {
  echoes: number;
  runs: number;
  wins: number;
  bestFloor: number;
  heatUnlocked: number;
  upgrades: Record<string, number>;
  classes: string[];
  classesPlayed: string[];
  codex: string[];
  endings: string[];
  achievements: string[];
  totalKills: number;
  totalSpares: number;
  lastHeat: number;
}

export interface GameSave {
  version: number;
  meta: MetaState;
  run: RunState | null;
}
