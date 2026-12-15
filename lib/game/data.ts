import type { AffixId, GearSlot, IntentKind, Stance, StatusId } from './types';

export interface ActOption {
  label: string;
  trust: number;
  text: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  glyph: string;
  act: number;
  hp: number;
  atk: number;
  patterns: IntentKind[];
  range: number;
  speed: number;
  xp: number;
  gold: number;
  acts: [ActOption, ActOption, ActOption];
  spare: string;
  lore: string;
  boss?: boolean;
  /** Ailment tacked onto this foe's damaging telegraphs. */
  statusOnHit?: { id: StatusId; stacks: number; turns: number; chance?: number };
  /** Flat damage reduction. Makes Vulnerable and armor-stripping skills matter. */
  def?: number;
}

/** Active stance trade-offs. Switching is free; living with it is not. */
export const STANCES: Record<Stance, { name: string; atk: number; def: number; taken: number; desc: string }> = {
  steady: { name: 'Steady', atk: 0, def: 1, taken: 1, desc: '+1 DEF' },
  aggressive: { name: 'Aggressive', atk: 2, def: 0, taken: 1, desc: '+2 ATK' },
  reckless: { name: 'Reckless', atk: 4, def: -1, taken: 1.25, desc: '+4 ATK, −1 DEF, +25% damage taken' },
};

export const STANCE_ORDER: Stance[] = ['steady', 'aggressive', 'reckless'];

export const ACTS = [
  { name: 'Hollow Library', blurb: 'Shelves whisper the names of readers who never left.' },
  { name: 'Drowned Market', blurb: 'The tide sold everything here, even the shopkeepers.' },
  { name: 'Clockwork Garden', blurb: 'Brass flowers tick in time with your heartbeat.' },
  { name: 'Ash Cathedral', blurb: 'The bells still ring for a congregation of cinders.' },
  { name: 'The Echo', blurb: 'Every step you took to get here walks beside you.' },
];

const A = (label: string, trust: number, text: string): ActOption => ({ label, trust, text });

export const ENEMIES: EnemyDef[] = [
  // Act 1 — Hollow Library
  {
    id: 'inkrat', name: 'Ink Rat', glyph: 'r', act: 1, hp: 6, atk: 2, patterns: ['strike'], range: 1, speed: 1, xp: 3, gold: 3,
    acts: [A('Share crumbs', 40, 'It nibbles happily and leaves inky pawprints.'), A('Read aloud', 25, 'It tilts its head at the story.'), A('Stomp', -30, 'It hisses and bares stained teeth.')],
    spare: 'The rat scurries into a book and closes it behind itself.',
    lore: 'Born from spilled ink. Hungry for the endings of stories.',
  },
  {
    id: 'pagewisp', name: 'Page Wisp', glyph: 'w', act: 1, hp: 5, atk: 2, patterns: ['shot'], range: 3, speed: 1, xp: 3, gold: 2,
    acts: [A('Fold it', -20, 'It shrieks — paper hates creases.'), A('Smooth it', 45, 'It flutters, flattered.'), A('Ask its title', 30, '"Chapter Nine," it rustles proudly.')],
    spare: 'The wisp slips back between two dusty covers.',
    lore: 'A loose page that remembers being part of something.',
  },
  {
    id: 'bookworm', name: 'Bookworm', glyph: 'b', act: 1, hp: 8, atk: 2, patterns: ['line'], range: 3, speed: 1, xp: 4, gold: 4,
    acts: [A('Recommend a book', 45, 'It wriggles toward the shelf you pointed at.'), A('Spoil the ending', -35, 'It thrashes in outrage.'), A('Quiz it', 25, 'It answers every question, correctly.')],
    spare: 'The bookworm tunnels into an encyclopedia, content.',
    lore: 'Has eaten 40,000 books. Still prefers poetry.',
  },
  {
    id: 'dustknight', name: 'Dust Knight', glyph: 'k', act: 1, hp: 12, atk: 3, patterns: ['strike'], range: 1, speed: 1, xp: 6, gold: 6, def: 1,
    acts: [A('Salute', 35, 'It returns the salute, armor creaking.'), A('Dust it off', 40, 'A cloud of decades lifts from its shoulders.'), A('Mock its rust', -30, 'It raises its sword higher.')],
    spare: 'The knight kneels, then crumbles into a contented pile of dust.',
    lore: 'Guarded the reading room for 300 years. Nobody told it to stop.',
  },
  {
    id: 'lampmoth', name: 'Lamp Moth', glyph: 'm', act: 1, hp: 6, atk: 1, patterns: ['heal', 'shot'], range: 3, speed: 1, xp: 4, gold: 3,
    statusOnHit: { id: 'burn', stacks: 2, turns: 2 },
    acts: [A('Offer light', 50, 'It circles your lantern, mesmerized.'), A('Swat', -30, 'Its wings flare an angry orange.'), A('Hum softly', 25, 'Its wings beat in rhythm.')],
    spare: 'The moth drifts up toward a skylight you never noticed.',
    lore: 'Keeps the library lamps lit. Mends what it can.',
  },
  // Act 2 — Drowned Market
  {
    id: 'eelmerchant', name: 'Eel Merchant', glyph: 'e', act: 2, hp: 10, atk: 3, patterns: ['line'], range: 4, speed: 1, xp: 6, gold: 8,
    acts: [A('Haggle', 35, '"A shrewd one!" it grins with too many teeth.'), A('Buy nothing', -15, 'It looks deeply insulted.'), A('Compliment wares', 40, 'It polishes a wet trinket proudly.')],
    spare: 'The eel tips its hat and swims off to reopen its stall.',
    lore: 'Sells umbrellas underwater. Business is slow.',
  },
  {
    id: 'barnacle', name: 'Barnacle Brute', glyph: 'c', act: 2, hp: 16, atk: 3, patterns: ['strike'], range: 1, speed: 1, xp: 7, gold: 6, def: 2,
    acts: [A('Arm-wrestle', 30, 'It respects strength, even yours.'), A('Scrape it', -25, 'It clamps down harder.'), A('Admire its shell', 40, 'It flexes every crusty plate.')],
    spare: 'The brute settles onto a pier post and closes its shell.',
    lore: 'Clung to one dock so long it became the dock.',
  },
  {
    id: 'tidecrier', name: 'Tide Crier', glyph: 't', act: 2, hp: 11, atk: 3, patterns: ['burst'], range: 2, speed: 1, xp: 6, gold: 5,
    statusOnHit: { id: 'vulnerable', stacks: 1, turns: 2 },
    acts: [A('Listen to news', 45, '"HIGH TIDE AT NOON!" it shouts, thrilled.'), A('Shush', -30, 'It shouts even louder.'), A('Report news', 25, 'It scribbles your gossip on wet paper.')],
    spare: 'The crier rings its bell once and wanders off to spread the word.',
    lore: 'Announces the tide. The tide has never once listened.',
  },
  {
    id: 'coingull', name: 'Coin Gull', glyph: 'g', act: 2, hp: 7, atk: 2, patterns: ['shot'], range: 4, speed: 2, xp: 5, gold: 10,
    statusOnHit: { id: 'bleed', stacks: 2, turns: 2 },
    acts: [A('Toss a coin', 50, 'It catches it midair. Best friends now.'), A('Shoo', -20, 'It dives at your head.'), A('Mimic its call', 30, 'It cocks its head. "Mine?"')],
    spare: 'The gull drops a shiny button at your feet and flies off.',
    lore: 'Steals coins from the drowned. Spends them on nothing.',
  },
  {
    id: 'lanternfish', name: 'Lantern Fish', glyph: 'f', act: 2, hp: 9, atk: 2, patterns: ['heal', 'shot'], range: 3, speed: 1, xp: 6, gold: 5,
    acts: [A('Admire its glow', 45, 'Its lamp brightens with joy.'), A('Cover its light', -30, 'It sputters furiously.'), A('Ask directions', 30, 'It points its light down a dark aisle.')],
    spare: 'The lantern fish floats away, lighting the path ahead for a moment.',
    lore: 'The market\u2019s only streetlight. Works night shifts forever.',
  },
  {
    id: 'leech', name: 'Mire Leech', glyph: 'x', act: 2, hp: 10, atk: 3, patterns: ['shot', 'heal'], range: 3, speed: 1, xp: 8, gold: 7,
    statusOnHit: { id: 'poison', stacks: 2, turns: 3 },
    acts: [A('Let it feed', 45, 'It glows, deeply satisfied.'), A('Shake it off', -30, 'It clamps on tighter.'), A('Offer a drop', 30, 'It takes the drop and considers you kindly.')],
    spare: 'The leech drops into the tide, full and peaceful.',
    lore: 'It only bites what it thinks is hurting. It is rarely wrong.',
  },
  // Act 3 — Clockwork Garden
  {
    id: 'gearbee', name: 'Gear Bee', glyph: 'z', act: 3, hp: 9, atk: 3, patterns: ['strike'], range: 1, speed: 2, xp: 7, gold: 6,
    acts: [A('Offer oil', 45, 'It buzzes with satisfied clicks.'), A('Swat', -30, 'Its stinger spins up.'), A('Dance', 30, 'It joins your waggle dance perfectly.')],
    spare: 'The bee spirals off toward a brass hive.',
    lore: 'Pollinates copper roses. Produces honey that tastes like pennies.',
  },
  {
    id: 'topiary', name: 'Topiary Golem', glyph: 'o', act: 3, hp: 18, atk: 4, patterns: ['burst'], range: 2, speed: 1, xp: 9, gold: 8, def: 2,
    acts: [A('Trim it neatly', 40, 'It admires its new silhouette.'), A('Pull a branch', -35, 'Its leaves bristle.'), A('Ask its shape', 30, '"A swan," it rumbles. It is a cube.')],
    spare: 'The golem plants its roots and becomes a hedge again.',
    lore: 'Shaped by a gardener who left halfway through.',
  },
  {
    id: 'sprinkler', name: 'Sprinkler', glyph: 's', act: 3, hp: 8, atk: 3, patterns: ['shot'], range: 4, speed: 1, xp: 6, gold: 5,
    acts: [A('Unclog it', 50, 'It sprays a happy little rainbow.'), A('Kick it', -30, 'It hisses steam.'), A('Run through it', 30, 'It giggles in bubbles.')],
    spare: 'The sprinkler sinks back into the lawn, humming.',
    lore: 'Waters a garden made of metal. It rusts. It keeps going.',
  },
  {
    id: 'tingardener', name: 'Tin Gardener', glyph: 'n', act: 3, hp: 13, atk: 4, patterns: ['line'], range: 4, speed: 1, xp: 8, gold: 8,
    acts: [A('Praise the roses', 45, 'Its shears lower. "You noticed."'), A('Step on a bed', -35, 'It points its shears at you.'), A('Offer to help', 30, 'It hands you a tiny brass trowel.')],
    spare: 'The gardener returns to pruning, whistling a mechanical tune.',
    lore: 'Its master planted one real seed. It is still waiting.',
  },
  {
    id: 'cogsnail', name: 'Cog Snail', glyph: 'u', act: 3, hp: 12, atk: 2, patterns: ['heal', 'strike'], range: 1, speed: 1, xp: 7, gold: 6, def: 3,
    acts: [A('Wait patiently', 45, 'It appreciates your pace.'), A('Hurry it', -25, 'It retreats into its gearshell.'), A('Wind its key', 35, 'It purrs like a music box.')],
    spare: 'The snail inches away. You will see it again in an hour.',
    lore: 'Fastest snail in the garden. Slowest everything else.',
  },
  // Act 4 — Ash Cathedral
  {
    id: 'acolyte', name: 'Ash Acolyte', glyph: 'a', act: 4, hp: 12, atk: 4, patterns: ['shot'], range: 4, speed: 1, xp: 9, gold: 8,
    acts: [A('Pray along', 40, 'It bows its smoldering head.'), A('Blow out candle', -35, 'It flares with fury.'), A('Confess', 35, 'It listens without judgment.')],
    spare: 'The acolyte returns to its pew, praying for you now.',
    lore: 'Still waiting for a sermon that ended in flames.',
  },
  {
    id: 'bellwraith', name: 'Bell Wraith', glyph: 'h', act: 4, hp: 14, atk: 4, patterns: ['burst'], range: 2, speed: 1, xp: 9, gold: 8,
    statusOnHit: { id: 'vulnerable', stacks: 1, turns: 2 },
    acts: [A('Ring along', 40, 'It chimes in harmony.'), A('Cover ears', -20, 'It rings louder, offended.'), A('Hum a hymn', 35, 'Its tolling softens.')],
    spare: 'The wraith drifts up into the belfry and rings one gentle note.',
    lore: 'Each toll is the name of someone it misses.',
  },
  {
    id: 'emberhound', name: 'Ember Hound', glyph: 'd', act: 4, hp: 13, atk: 5, patterns: ['strike'], range: 1, speed: 2, xp: 10, gold: 9, def: 1,
    acts: [A('Pet it', 40, 'Your hand gets warm. It wags.'), A('Throw a bone', 45, 'It fetches with joy.'), A('Pour water', -40, 'It yelps and snarls.')],
    spare: 'The hound curls up by a warm altar and falls asleep.',
    lore: 'A good dog that caught fire and stayed good.',
  },
  {
    id: 'censer', name: 'Swinging Censer', glyph: 'i', act: 4, hp: 11, atk: 4, patterns: ['line'], range: 5, speed: 1, xp: 9, gold: 8,
    statusOnHit: { id: 'weak', stacks: 1, turns: 2 },
    acts: [A('Breathe the incense', 40, 'It swings proudly.'), A('Cough loudly', -25, 'It swings at you.'), A('Steady its chain', 35, 'It rests for the first time in years.')],
    spare: 'The censer settles on its hook, smoke curling gently.',
    lore: 'Swings with nobody holding it. Nobody asks why.',
  },
  {
    id: 'choirghost', name: 'Choir Ghost', glyph: 'q', act: 4, hp: 10, atk: 3, patterns: ['heal', 'shot'], range: 4, speed: 1, xp: 9, gold: 7,
    acts: [A('Sing the low part', 45, 'At last, harmony!'), A('Sing off-key', -30, 'It winces with its entire body.'), A('Applaud', 30, 'It takes a long, transparent bow.')],
    spare: 'The ghost rejoins an invisible choir. You hear them for a while.',
    lore: 'Missing one voice for 200 years. Maybe yours.',
  },
  {
    id: 'cindersaint', name: 'Cinder Saint', glyph: 'w', act: 4, hp: 14, atk: 4, patterns: ['burst', 'strike'], range: 2, speed: 1, xp: 11, gold: 10,
    statusOnHit: { id: 'burn', stacks: 3, turns: 2 },
    acts: [A('Warm your hands', 45, 'It leans into the heat, pleased.'), A('Blow on the embers', -35, 'It flares, offended and bright.'), A('Ask for a blessing', 30, 'It presses a warm ash mark to your brow.')],
    spare: 'The saint folds its hands and burns quietly, content.',
    lore: 'Canonized for a sermon nobody survived.',
  },
  // Act 5 — The Echo
  {
    id: 'shade', name: 'Your Shade', glyph: 'y', act: 5, hp: 16, atk: 5, patterns: ['strike'], range: 1, speed: 2, xp: 12, gold: 10,
    acts: [A('Forgive it', 45, 'It flickers, startled.'), A('Blame it', -35, 'It mirrors your anger exactly.'), A('Mirror it', 30, 'It copies you. You copy it. Laughter?')],
    spare: 'Your shade steps back into your shadow. It fits better now.',
    lore: 'The part of you that wanted to turn back.',
  },
  {
    id: 'static', name: 'Static', glyph: 'v', act: 5, hp: 12, atk: 5, patterns: ['shot'], range: 5, speed: 1, xp: 11, gold: 9,
    statusOnHit: { id: 'burn', stacks: 3, turns: 2 },
    acts: [A('Tune in', 45, 'For a moment, it plays your favorite song.'), A('Shout over it', -30, 'It crackles louder.'), A('Stay silent', 30, 'The noise softens.')],
    spare: 'The static fades into a quiet, clear tone.',
    lore: 'Everything you never said, at once.',
  },
  {
    id: 'mirror', name: 'Cracked Mirror', glyph: 'j', act: 5, hp: 14, atk: 5, patterns: ['line'], range: 5, speed: 1, xp: 11, gold: 10,
    acts: [A('Smile at it', 45, 'Your reflection smiles back. Genuinely.'), A('Look away', -20, 'It shows you something worse.'), A('Mend a crack', 35, 'One shard slides back into place.')],
    spare: 'The mirror turns to the wall, at peace.',
    lore: 'It shows who you were on the first floor.',
  },
  {
    id: 'hush', name: 'The Hush', glyph: 'l', act: 5, hp: 15, atk: 5, patterns: ['burst'], range: 2, speed: 1, xp: 12, gold: 10,
    acts: [A('Whisper', 40, 'It leans in to listen.'), A('Scream', -40, 'It swallows the sound and grows.'), A('Breathe slowly', 35, 'It breathes with you.')],
    spare: 'The hush settles over the floor like snow.',
    lore: 'Silence that learned to move.',
  },
  {
    id: 'memory', name: 'Memory', glyph: 'p', act: 5, hp: 12, atk: 4, patterns: ['heal', 'shot'], range: 4, speed: 1, xp: 11, gold: 9,
    acts: [A('Remember it', 50, 'It glows warmly. You were happy, once.'), A('Deny it', -35, 'It flickers in pain.'), A('Share another', 30, 'Two memories now, holding hands.')],
    spare: 'The memory tucks itself somewhere safe behind your eyes.',
    lore: 'A day at the sea. You were seven.',
  },
];

export const BOSSES: EnemyDef[] = [
  {
    id: 'archivist', name: 'The Archivist', glyph: 'A', act: 1, hp: 34, atk: 3, patterns: ['line', 'summon', 'burst'], range: 4, speed: 1, xp: 25, gold: 30, boss: true, def: 1,
    statusOnHit: { id: 'weak', stacks: 1, turns: 2 },
    acts: [A('Return a book', 30, '"Overdue by 300 years. ...Thank you."'), A('Ask for a card', 25, 'It stamps a library card with your name.'), A('Tear a page', -40, 'Every shelf trembles.')],
    spare: 'The Archivist files your story under "Unfinished" and lets you pass.',
    lore: 'Keeper of every book. Has read none for pleasure.',
  },
  {
    id: 'tidekeeper', name: 'Old Tidekeeper', glyph: 'T', act: 2, hp: 48, atk: 4, patterns: ['burst', 'line', 'summon'], range: 4, speed: 1, xp: 35, gold: 40, boss: true, def: 1,
    statusOnHit: { id: 'vulnerable', stacks: 1, turns: 2 },
    acts: [A('Ask about the sea', 30, 'It speaks of the day the tide came in.'), A('Offer a shell', 25, 'It holds it to its ear for a long time.'), A('Mock the market', -40, 'The water rises.')],
    spare: 'The Tidekeeper lowers the water just enough for you to wade on.',
    lore: 'Flooded the market to save it. It is still not sure it worked.',
  },
  {
    id: 'engine', name: 'Gardener Engine', glyph: 'G', act: 3, hp: 62, atk: 5, patterns: ['line', 'burst', 'summon', 'shot'], range: 5, speed: 1, xp: 45, gold: 50, boss: true, def: 2,
    statusOnHit: { id: 'burn', stacks: 3, turns: 2 },
    acts: [A('Show the real seed', 35, 'Its gears slow. "Alive?"'), A('Oil its joints', 20, 'It sighs with relief.'), A('Pull a lever', -40, 'Every sprinkler turns on at once.')],
    spare: 'The Engine plants your seed and waits, for once, gladly.',
    lore: 'Built to tend a garden. Forgot what grew in one.',
  },
  {
    id: 'bellwright', name: 'The Bellwright', glyph: 'B', act: 4, hp: 76, atk: 6, patterns: ['burst', 'line', 'summon', 'burst'], range: 5, speed: 1, xp: 55, gold: 60, boss: true, def: 2,
    statusOnHit: { id: 'burn', stacks: 3, turns: 2 },
    acts: [A('Ring the small bell', 30, 'Its eyes fill with ash-tears.'), A('Say the names', 25, 'It nods at each one.'), A('Silence the bells', -45, 'The whole cathedral roars.')],
    spare: 'The Bellwright rings one final peal: for you, alive.',
    lore: 'Cast every bell. Rang them the day the cathedral burned.',
  },
  {
    id: 'echo', name: 'The Echo', glyph: 'E', act: 5, hp: 95, atk: 7, patterns: ['line', 'burst', 'summon', 'shot', 'burst'], range: 6, speed: 1, xp: 0, gold: 0, boss: true, def: 2,
    statusOnHit: { id: 'vulnerable', stacks: 1, turns: 2 },
    acts: [A('Remember the run', 25, 'It replays every choice you made.'), A('Accept it', 30, 'It falters. "You... accept me?"'), A('Deny everything', -45, 'It screams in your own voice.')],
    spare: 'The Echo lets out one last breath — yours — and goes quiet.',
    lore: 'The sum of every run. It remembers each of them.',
  },
];

export const ALL_ENEMIES = [...ENEMIES, ...BOSSES];
export const ENEMY_BY_ID: Record<string, EnemyDef> = Object.fromEntries(
  ALL_ENEMIES.map((enemy) => [enemy.id, enemy]),
);

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  cd: number;
  target: 'self' | 'enemy';
  range: number;
  dmg?: number;
  push?: number;
  pull?: boolean;
  stun?: boolean;
  heal?: number;
  shield?: number;
  aoe?: boolean;
  allAdjacent?: boolean;
  radius?: number;
  lifesteal?: boolean;
  swap?: boolean;
  lunge?: boolean;
  trust?: number;
  hits?: number;
  execute?: boolean;
  mark?: boolean;
  ap?: number;
  buff?: number;
  cancelIntent?: boolean;
  /** Each unspent AP left this turn adds bonus damage (multiplier per AP). */
  combo?: number;
  /** Also grants +N AP after use (Chain skills). */
  apGain?: number;
  /** Damage scales with the player's current combo counter. */
  synergy?: boolean;
  /** Ailment(s) applied by this skill (to the target, or to yourself when self-targeted). */
  status?: { id: StatusId; stacks: number; turns: number } | Array<{ id: StatusId; stacks: number; turns: number }>;
  /** Remove all negative statuses (self-targeted skills). */
  cleanse?: boolean;
}

export const SKILLS: SkillDef[] = [
  { id: 'cleave', name: 'Cleave', desc: 'Hit every adjacent foe.', cd: 3, target: 'self', range: 0, dmg: 1, allAdjacent: true },
  { id: 'bash', name: 'Shield Bash', desc: 'Push 2, stun, cancels intent.', cd: 3, target: 'enemy', range: 1, dmg: 0.5, push: 2, stun: true },
  { id: 'lunge', name: 'Lunge', desc: 'Leap beside a foe and strike.', cd: 2, target: 'enemy', range: 3, dmg: 1, lunge: true },
  { id: 'arrow', name: 'Arrow', desc: 'Ranged hit, 4 tiles.', cd: 2, target: 'enemy', range: 4, dmg: 0.8 },
  { id: 'mend', name: 'Mend', desc: 'Heal 30% of max HP.', cd: 4, target: 'self', range: 0, heal: 0.3 },
  { id: 'ward', name: 'Ward', desc: 'Gain 5 shield.', cd: 3, target: 'self', range: 0, shield: 5 },
  { id: 'hook', name: 'Hook', desc: 'Pull a foe next to you.', cd: 3, target: 'enemy', range: 4, dmg: 0.5, pull: true },
  { id: 'swap', name: 'Swap', desc: 'Trade places with a foe.', cd: 3, target: 'enemy', range: 4, swap: true },
  { id: 'soothe', name: 'Soothe', desc: '+35 trust.', cd: 2, target: 'enemy', range: 4, trust: 35 },
  { id: 'stunbolt', name: 'Stun Bolt', desc: 'Stun and cancel its intent.', cd: 4, target: 'enemy', range: 3, dmg: 0.3, stun: true },
  { id: 'fireball', name: 'Fireball', desc: 'Blast target and neighbors.', cd: 4, target: 'enemy', range: 3, dmg: 1, aoe: true },
  { id: 'drain', name: 'Drain', desc: 'Hit and heal that much.', cd: 3, target: 'enemy', range: 2, dmg: 1, lifesteal: true },
  { id: 'quake', name: 'Quake', desc: 'Foes within 2 hit and pushed.', cd: 5, target: 'self', range: 0, dmg: 0.6, radius: 2, push: 1 },
  { id: 'riposte', name: 'Riposte', desc: '+3 shield, +2 ATK this turn.', cd: 3, target: 'self', range: 0, shield: 3, buff: 2 },
  { id: 'execute', name: 'Execute', desc: 'Triple damage below 50% HP.', cd: 4, target: 'enemy', range: 1, dmg: 1, execute: true },
  { id: 'echostrike', name: 'Echo Strike', desc: 'Strike twice.', cd: 3, target: 'enemy', range: 1, dmg: 0.8, hits: 2 },
  { id: 'shove', name: 'Shove', desc: 'Push 3 tiles. Walls hurt.', cd: 1, target: 'enemy', range: 1, dmg: 0, push: 3 },
  { id: 'rally', name: 'Rally', desc: '+2 AP this turn.', cd: 5, target: 'self', range: 0, ap: 2 },
  { id: 'lullaby', name: 'Lullaby', desc: 'All foes within 3 gain 20 trust.', cd: 4, target: 'self', range: 0, radius: 3, trust: 20 },
  { id: 'smite', name: 'Smite', desc: 'Heavy hit at range 5.', cd: 5, target: 'enemy', range: 5, dmg: 1.6 },
  { id: 'secondwind', name: 'Second Wind', desc: 'Heal 15% and +3 shield.', cd: 4, target: 'self', range: 0, heal: 0.15, shield: 3 },
  { id: 'expose', name: 'Expose', desc: 'Next hit on foe deals double.', cd: 2, target: 'enemy', range: 4, mark: true },
  { id: 'calm', name: 'Calm', desc: 'Cancel intent, +15 trust.', cd: 3, target: 'enemy', range: 3, cancelIntent: true, trust: 15 },
  { id: 'flurry', name: 'Flurry', desc: 'Hit once per unspent AP.', cd: 3, target: 'enemy', range: 1, dmg: 0.7, combo: 1 },
  { id: 'chainbolt', name: 'Chain Bolt', desc: 'Hit 3 foes in line 4.', cd: 4, target: 'enemy', range: 4, dmg: 0.8, aoe: true },
  { id: 'momentum', name: 'Momentum', desc: 'Damage grows with your combo.', cd: 3, target: 'enemy', range: 2, dmg: 0.5, synergy: true },
  { id: 'warriorpath', name: 'Warrior’s Path', desc: 'Lunge, mark, and strike.', cd: 4, target: 'enemy', range: 3, dmg: 1, lunge: true, mark: true },
  { id: 'ironheart', name: 'Iron Heart', desc: 'Heal 10%, +4 shield.', cd: 4, target: 'self', range: 0, heal: 0.1, shield: 4 },
  { id: 'adrenaline', name: 'Adrenaline', desc: '+2 AP this turn.', cd: 5, target: 'self', range: 0, ap: 2 },
  { id: 'hemorrhage', name: 'Hemorrhage', desc: 'Triple hit vs elites, double vs bosses.', cd: 4, target: 'enemy', range: 1, dmg: 0.6, hits: 3 },
  { id: 'ignite', name: 'Ignite', desc: 'Burn 3 for 3 turns, plus a small hit.', cd: 4, target: 'enemy', range: 3, dmg: 0.3, status: { id: 'burn', stacks: 3, turns: 3 } },
  { id: 'venom', name: 'Venom', desc: 'Poison 3 that decays each turn.', cd: 4, target: 'enemy', range: 3, dmg: 0.2, status: { id: 'poison', stacks: 3, turns: 3 } },
  { id: 'hamstring', name: 'Hamstring', desc: 'Slow 3 turns and bleed 2.', cd: 3, target: 'enemy', range: 2, dmg: 0.4, status: [{ id: 'slow', stacks: 1, turns: 3 }, { id: 'bleed', stacks: 2, turns: 2 }] },
  { id: 'sunder', name: 'Sunder', desc: 'Vulnerable for 2 turns, plus a hit.', cd: 3, target: 'enemy', range: 2, dmg: 0.7, status: { id: 'vulnerable', stacks: 1, turns: 2 } },
  { id: 'weaken', name: 'Weaken', desc: 'Foe deals 25% less damage for 2 turns.', cd: 3, target: 'enemy', range: 4, status: { id: 'weak', stacks: 1, turns: 2 } },
  { id: 'haste', name: 'Haste', desc: '+1 AP now and next turn.', cd: 5, target: 'self', range: 0, ap: 1, status: { id: 'haste', stacks: 1, turns: 3 } },
  { id: 'cleanse', name: 'Cleanse', desc: 'Clear all your ailments, heal 10%.', cd: 4, target: 'self', range: 0, heal: 0.1, cleanse: true },
];

export const SKILL_BY_ID: Record<string, SkillDef> = Object.fromEntries(
  SKILLS.map((skill) => [skill.id, skill]),
);

export interface ItemDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  target: 'self' | 'enemy';
  range: number;
}

export const ITEMS: ItemDef[] = [
  { id: 'potion', name: 'Potion', desc: 'Heal 10.', price: 14, target: 'self', range: 0 },
  { id: 'elixir', name: 'Elixir', desc: 'Full heal.', price: 40, target: 'self', range: 0 },
  { id: 'bomb', name: 'Bomb', desc: '5 dmg to target and neighbors.', price: 20, target: 'enemy', range: 4 },
  { id: 'smoke', name: 'Smoke', desc: 'Cancel every enemy intent.', price: 18, target: 'self', range: 0 },
  { id: 'tea', name: 'Warm Tea', desc: '+45 trust to a foe.', price: 15, target: 'enemy', range: 4 },
  { id: 'whetstone', name: 'Whetstone', desc: '+2 ATK for this floor.', price: 16, target: 'self', range: 0 },
  { id: 'scroll', name: 'Ward Scroll', desc: '+8 shield.', price: 16, target: 'self', range: 0 },
  { id: 'powder', name: 'Stun Powder', desc: 'Stun a foe, cancel intent.', price: 14, target: 'enemy', range: 3 },
  { id: 'phase', name: 'Phase Stone', desc: 'Teleport to a safe tile.', price: 18, target: 'self', range: 0 },
  { id: 'letter', name: 'Kind Letter', desc: 'A non-boss foe accepts mercy.', price: 45, target: 'enemy', range: 5 },
  { id: 'spark', name: 'Spark Bottle', desc: '6 dmg to all foes within 2.', price: 30, target: 'self', range: 0 },
  { id: 'bloodstone', name: 'Bloodstone', desc: 'Deal 3 to every foe for 4 HP.', price: 26, target: 'self', range: 0 },
  { id: 'focus', name: 'Focus Tonic', desc: '+3 AP this turn.', price: 20, target: 'self', range: 0 },
  { id: 'trapkit', name: 'Trap Kit', desc: 'Place spikes on a floor tile.', price: 18, target: 'self', range: 0 },
  { id: 'firebomb', name: 'Firebomb', desc: '6 dmg and burn 2 to a foe and neighbors.', price: 24, target: 'enemy', range: 4 },
  { id: 'antidote', name: 'Antidote', desc: 'Clear all ailments, heal 8.', price: 14, target: 'self', range: 0 },
  { id: 'chains', name: 'Chains', desc: 'Slow and stun a foe, cancel its intent.', price: 20, target: 'enemy', range: 3 },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(
  ITEMS.map((item) => [item.id, item]),
);

export interface ClassDef {
  id: string;
  name: string;
  desc: string;
  hp: number;
  atk: number;
  def: number;
  ap: number;
  skills: string[];
  items: string[];
  cost: number;
}

export const CLASSES: ClassDef[] = [
  { id: 'wanderer', name: 'Wanderer', desc: 'Balanced. Cleave and Mend.', hp: 24, atk: 3, def: 0, ap: 2, skills: ['cleave', 'mend'], items: ['potion'], cost: 0 },
  { id: 'knight', name: 'Knight', desc: 'Tough. Bash and Ward.', hp: 30, atk: 3, def: 1, ap: 2, skills: ['bash', 'ward'], items: [], cost: 0 },
  { id: 'rogue', name: 'Rogue', desc: 'Fragile, sharp. Lunge and Swap.', hp: 20, atk: 4, def: 0, ap: 2, skills: ['lunge', 'swap'], items: ['smoke'], cost: 0 },
  { id: 'mystic', name: 'Mystic', desc: 'Talker. Soothe and Fireball.', hp: 19, atk: 2, def: 0, ap: 2, skills: ['soothe', 'fireball'], items: ['tea', 'potion'], cost: 80 },
  { id: 'echo', name: 'Echo', desc: '3 AP, low HP. Echo Strike, Rally.', hp: 17, atk: 3, def: 0, ap: 3, skills: ['echostrike', 'rally'], items: ['potion'], cost: 200 },
  { id: 'pyromancer', name: 'Pyromancer', desc: 'Burns foes down. Ignite and Ward.', hp: 19, atk: 3, def: 0, ap: 2, skills: ['ignite', 'ward'], items: ['potion'], cost: 140 },
  { id: 'alchemist', name: 'Alchemist', desc: 'Poisons and cleanses. Venom and Cleanse.', hp: 21, atk: 2, def: 0, ap: 2, skills: ['venom', 'cleanse'], items: ['antidote', 'bomb'], cost: 180 },
];

export const CLASS_BY_ID: Record<string, ClassDef> = Object.fromEntries(
  CLASSES.map((item) => [item.id, item]),
);

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  max: number;
  base: number;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'vitality', name: 'Vitality', desc: '+3 max HP', max: 5, base: 15 },
  { id: 'might', name: 'Might', desc: '+1 ATK', max: 3, base: 40 },
  { id: 'aegis', name: 'Aegis', desc: '+1 DEF', max: 3, base: 45 },
  { id: 'purse', name: 'Purse', desc: '+15 starting gold', max: 4, base: 12 },
  { id: 'insight', name: 'Insight', desc: '+10% XP', max: 5, base: 20 },
  { id: 'satchel', name: 'Satchel', desc: '+1 starting Potion', max: 2, base: 25 },
  { id: 'tutor', name: 'Tutor', desc: 'Start with a 3rd skill', max: 1, base: 120 },
  { id: 'lucky', name: 'Lucky', desc: 'Better gear rarity', max: 3, base: 35 },
  { id: 'diplomat', name: 'Diplomat', desc: '+10% ACT trust', max: 3, base: 30 },
];

export function upgradeCost(def: UpgradeDef, level: number): number {
  return Math.round(def.base * (1 + level * 0.8));
}

export interface RelicDef {
  id: string;
  name: string;
  desc: string;
}

/** Relics are ACTIVE: their boon fires only when you spend Surge (key 8). */
export const RELICS: RelicDef[] = [
  { id: 'emberheart', name: 'Ember Heart', desc: 'Surge: Burn 3 on every foe it hits.' },
  { id: 'venomfang', name: 'Venom Fang', desc: 'Surge: Poison 3 on every foe it hits.' },
  { id: 'wardstone', name: 'Ward Stone', desc: 'Surge: +10 shield.' },
  { id: 'swiftboots', name: 'Swift Boots', desc: 'Surge: +2 additional AP.' },
  { id: 'miser', name: 'Miser’s Purse', desc: 'Surge: +20 gold.' },
  { id: 'vampire', name: 'Thirsty Shade', desc: 'Surge: heal 8 HP.' },
  { id: 'thornmail', name: 'Thorn Mail', desc: 'Surge: strike all adjacent foes for 4.' },
  { id: 'scholar', name: 'Scholar’s Lens', desc: 'Surge: +12 XP.' },
  { id: 'secondchance', name: 'Second Chance', desc: 'Passive: survive one lethal blow at 1 HP.' },
  { id: 'warherd', name: 'War Horn', desc: 'Surge: +2 ATK this turn.' },
  { id: 'phoenix', name: 'Phoenix Feather', desc: 'Surge: heal 25% and clear your ailments.' },
];

export const RELIC_BY_ID: Record<string, RelicDef> = Object.fromEntries(
  RELICS.map((relic) => [relic.id, relic]),
);

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  echoes: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_win', name: 'The Way Out', desc: 'Win a run.', echoes: 25 },
  { id: 'pacifist', name: 'Not a Drop', desc: 'Win without killing anything.', echoes: 40 },
  { id: 'gentle', name: 'Gentle Echo', desc: 'Earn the Gentle Ending.', echoes: 30 },
  { id: 'combo10', name: 'Chain of Ten', desc: 'Reach a x10 combo.', echoes: 20 },
  { id: 'spares10', name: 'Ten Lives Spared', desc: 'Spare 10 foes in one run.', echoes: 20 },
  { id: 'heat5', name: 'Into the Heat', desc: 'Win at heat 5 or higher.', echoes: 40 },
  { id: 'speed', name: 'Swift Descent', desc: 'Win in under 120 turns.', echoes: 25 },
  { id: 'mythic', name: 'Shining Armor', desc: 'Equip a Mythic item.', echoes: 15 },
  { id: 'relics3', name: 'Collector', desc: 'Carry 3 relics in one run.', echoes: 20 },
  { id: 'deep', name: 'Deep Reader', desc: 'Reach floor 20.', echoes: 25 },
  { id: 'allclasses', name: 'Many Faces', desc: 'Play every class.', echoes: 30 },
];

export const AFFIX_LABEL: Record<AffixId, string> = {
  lifesteal: 'Lifesteal',
  thorns: 'Thorns',
  crit: 'Crit',
  regen: 'Regen',
  greed: 'Greed',
  wisdom: 'Wisdom',
  calm: 'Calm',
  reach: 'Reach',
};

export const AFFIX_RANGE: Record<AffixId, [number, number]> = {
  lifesteal: [1, 2],
  thorns: [1, 3],
  crit: [10, 25],
  regen: [1, 1],
  greed: [15, 40],
  wisdom: [10, 30],
  calm: [15, 40],
  reach: [1, 1],
};

export const PERCENT_AFFIXES: AffixId[] = ['crit', 'greed', 'wisdom', 'calm'];

export const GEAR_NAMES: Record<GearSlot, string[][]> = {
  weapon: [
    ['Quill Knife', 'Bone Letter-Opener', 'Shelf Plank'],
    ['Tide Hook', 'Rusted Cutlass', 'Eel Whip'],
    ['Gear Saw', 'Brass Shears', 'Cog Mace'],
    ['Ash Blade', 'Censer Flail', 'Bell Hammer'],
    ['Echo Edge', 'Mirror Shard', 'Memory Spear'],
  ],
  armor: [
    ['Paper Vest', 'Leather Cover', 'Dust Mantle'],
    ['Kelp Cloak', 'Barnacle Plate', 'Oilskin Coat'],
    ['Brass Plating', 'Gearweave', 'Hedge Armor'],
    ['Ash Robe', 'Choir Vestment', 'Ember Mail'],
    ['Echo Shroud', 'Silent Coat', 'Mirror Mail'],
  ],
  charm: [
    ['Bookmark', 'Ink Stone', 'Moth Wing'],
    ['Lucky Coin', 'Sea Glass', 'Gull Feather'],
    ['Tiny Cog', 'Copper Rose', 'Wind Key'],
    ['Ash Rosary', 'Bell Clapper', 'Candle Stub'],
    ['Old Photo', 'Seashell', 'Your Name'],
  ],
};

export const RARITY_PREFIX = ['', 'Fine ', 'Storied ', 'Mythic '];

export const ELITE_PREFIX: Record<string, string> = {
  swift: 'Swift ',
  brutal: 'Brutal ',
  tough: 'Iron ',
  shielded: 'Warded ',
};

export const ELITE_COUNT: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 4 };

export const ELITE_TRAIT_INFO: Record<string, string> = {
  swift: 'moves twice',
  brutal: '+2 ATK',
  tough: '+50% HP',
  shielded: 'blocks first hit each turn',
};

export interface EventChoice {
  label: string;
  effect: string;
  text: string;
}

export interface EventDef {
  id: string;
  title: string;
  text: string;
  choices: EventChoice[];
}

/**
 * Effect strings are `op:value` pairs joined by `|`. Supported ops:
 * heal, hurt, gold, maxhp, atk, def, xp, item, gear, relic, kind, cruel, gamble, nothing.
 */
export const EVENTS: EventDef[] = [
  {
    id: 'fountain', title: 'Whispering Fountain', text: 'A fountain asks for a coin and promises a wish.',
    choices: [
      { label: 'Toss 15 gold', effect: 'gold:-15|maxhp:3|heal:3', text: 'You feel sturdier.' },
      { label: 'Drink from it', effect: 'heal:8', text: 'Cool and calming.' },
      { label: 'Walk on', effect: 'nothing', text: 'The fountain sighs.' },
    ],
  },
  {
    id: 'lostchild', title: 'Lost Spirit', text: 'A small spirit tugs your sleeve. It cannot find its way.',
    choices: [
      { label: 'Guide it (-4 HP)', effect: 'hurt:4|kind:1|xp:10', text: 'It waves goodbye at a door of light.' },
      { label: 'Point vaguely', effect: 'nothing', text: 'It drifts off, uncertain.' },
      { label: 'Shoo it', effect: 'cruel:1|gold:10', text: 'It drops a coin as it flees.' },
    ],
  },
  {
    id: 'altar', title: 'Bloodstained Altar', text: 'An altar hums. A weapon rests on it, waiting for a price.',
    choices: [
      { label: 'Offer blood (-6 HP)', effect: 'hurt:6|atk:1', text: 'Power settles into your hands.' },
      { label: 'Pray', effect: 'heal:5', text: 'Something listens.' },
      { label: 'Leave', effect: 'nothing', text: 'The hum fades.' },
    ],
  },
  {
    id: 'gambler', title: 'The Gambler', text: '"Double or nothing, friend?" A coin hangs midair.',
    choices: [
      { label: 'Bet (50/50)', effect: 'gamble', text: '' },
      { label: 'Decline', effect: 'nothing', text: '"Coward," it grins, kindly.' },
    ],
  },
  {
    id: 'tinker', title: 'Wandering Tinker', text: 'A tinker offers to improve your armor for a price.',
    choices: [
      { label: 'Pay 25 gold', effect: 'gold:-25|def:1', text: 'Your armor fits better.' },
      { label: 'Trade a story', effect: 'xp:8', text: 'The tinker laughs at your tale.' },
      { label: 'Leave', effect: 'nothing', text: 'The tinker shrugs.' },
    ],
  },
  {
    id: 'chestmimic', title: 'Suspicious Chest', text: 'A chest with teeth marks. It breathes.',
    choices: [
      { label: 'Open it', effect: 'hurt:5|gear', text: 'It bites, then gives up its treasure.' },
      { label: 'Feed it gold', effect: 'gold:-10|item:elixir', text: 'It burps out an elixir.' },
      { label: 'Leave it', effect: 'nothing', text: 'It looks disappointed.' },
    ],
  },
  {
    id: 'library', title: 'Forbidden Shelf', text: 'One book glows with forgotten techniques.',
    choices: [
      { label: 'Read deeply', effect: 'xp:20|hurt:3', text: 'Your head aches with knowledge.' },
      { label: 'Skim', effect: 'xp:8', text: 'You learn a little.' },
    ],
  },
  {
    id: 'beggar', title: 'Kind Beggar', text: 'A beggar shares a crust of bread and asks for nothing.',
    choices: [
      { label: 'Give 10 gold', effect: 'gold:-10|kind:1|item:potion', text: 'They press a potion into your hand.' },
      { label: 'Share the bread', effect: 'heal:4|kind:1', text: 'You eat together in silence.' },
      { label: 'Rob them', effect: 'gold:20|cruel:2', text: 'Something in you goes cold.' },
    ],
  },
  {
    id: 'mirrorpool', title: 'Mirror Pool', text: 'The water shows you, stronger.',
    choices: [
      { label: 'Reach in', effect: 'maxhp:4|hurt:2', text: 'You pull out a little more of yourself.' },
      { label: 'Look away', effect: 'nothing', text: 'The reflection frowns.' },
    ],
  },
  {
    id: 'cache', title: 'Hidden Cache', text: 'Behind a loose stone: supplies left by another runner.',
    choices: [
      { label: 'Take it all', effect: 'item:bomb|item:potion|cruel:1', text: 'You leave nothing for the next one.' },
      { label: 'Take one', effect: 'item:potion', text: 'You leave the rest.' },
      { label: 'Add your own', effect: 'gold:-5|kind:1|xp:6', text: 'Someone will be grateful.' },
    ],
  },
  {
    id: 'ghosttrade', title: 'Ghost Trader', text: '"Your memories for my wares," it rasps.',
    choices: [
      { label: 'Trade (-12 XP)', effect: 'xp:-12|gear', text: 'You forget something small.' },
      { label: 'Refuse', effect: 'nothing', text: 'It fades, unbothered.' },
    ],
  },
  {
    id: 'shrine', title: 'Quiet Shrine', text: 'A shrine to those who chose mercy.',
    choices: [
      { label: 'Kneel', effect: 'heal:6|item:tea', text: 'A warm cup appears beside you.' },
      { label: 'Desecrate', effect: 'atk:1|cruel:3', text: 'Strength. Shame.' },
    ],
  },
  {
    id: 'training', title: 'Training Dummy', text: 'A dummy stands ready. It has seen a thousand runners.',
    choices: [
      { label: 'Spar (-3 HP)', effect: 'hurt:3|xp:14', text: 'You learn from it.' },
      { label: 'Talk to it', effect: 'kind:1|xp:4', text: 'It has been lonely.' },
    ],
  },
  {
    id: 'merchantcart', title: 'Abandoned Cart', text: 'A cart with a broken wheel and some goods.',
    choices: [
      { label: 'Search it', effect: 'gold:18', text: 'Coins under the seat.' },
      { label: 'Fix the wheel', effect: 'xp:10|kind:1', text: 'Someone will come back for it.' },
    ],
  },
  {
    id: 'relicshrine', title: 'Relic Shrine', text: 'A small object hums on a pedestal. It has been waiting for someone.',
    choices: [
      { label: 'Take it (-5 HP)', effect: 'hurt:5|relic:1', text: 'It warms against your chest.' },
      { label: 'Leave an offering', effect: 'gold:-10|relic:1|kind:1', text: 'The shrine glows, and something follows you out.' },
      { label: 'Walk on', effect: 'nothing', text: 'The hum follows you for a while.' },
    ],
  },
];

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(
  EVENTS.map((event) => [event.id, event]),
);

export interface EndingDef {
  id: string;
  title: string;
  text: string;
}

export const ENDINGS: EndingDef[] = [
  { id: 'pacifist', title: 'The Quiet Ending', text: 'You never took a life. The Echo fades into a song everyone you spared is humming.' },
  { id: 'gentle', title: 'The Gentle Ending', text: 'Mercy outweighed the blade. The floors above grow a little warmer.' },
  { id: 'balanced', title: 'The Grey Ending', text: 'You did what you had to. The Echo remembers both your hands.' },
  { id: 'cruel', title: 'The Cold Ending', text: 'You cut a path through everything. The silence after is very loud.' },
  { id: 'hollow', title: 'The Hollow Ending', text: 'Nothing was spared. Not even the part of you that wanted to.' },
];

export const ENDING_BY_ID: Record<string, EndingDef> = Object.fromEntries(
  ENDINGS.map((ending) => [ending.id, ending]),
);

export const LEVEL_OFFERS = ['hp', 'atk', 'def', 'heal', 'gold', 'ap'] as const;
