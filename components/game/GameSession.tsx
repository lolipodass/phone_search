'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  ACHIEVEMENTS,
  ALL_ENEMIES,
  CLASSES,
  ENDING_BY_ID,
  ENDINGS,
  ENEMY_BY_ID,
  ITEM_BY_ID,
  RARITY_PREFIX,
  AFFIX_LABEL,
  PERCENT_AFFIXES,
  EVENT_BY_ID,
  RELIC_BY_ID,
  SKILL_BY_ID,
  STANCES,
  UPGRADES,
  upgradeCost,
  ACTS,
} from '@/lib/game/data';
import {
  CAMPFIRE_OPTIONS,
  act,
  applyRunEnd,
  atkOf,
  attack,
  buy,
  buyUpgrade,
  campfire,
  canSpare,
  check,
  chooseEvent,
  chooseLevel,
  comboBonus,
  cycleStance,
  defOf,
  descend,
  describeIntent,
  dist,
  eliteInfo,
  enemiesInRange,
  guard,
  itemRange,
  leave,
  maxHpOf,
  mercy,
  move,
  nameOf,
  newRun,
  offerLabel,
  runEchoes,
  skillRange,
  statusSummary,
  surge,
  SURGE_COST,
  takeChest,
  tileAt,
  unlockClass,
  useItem,
  useSkill,
  wait,
  xpNeed,
} from '@/lib/game/engine';
import { actOf } from '@/lib/game/generate';
import { newSeed } from '@/lib/game/rng';
import { rememberLocal, saveGame, type LoadResult } from '@/lib/game/save';
import { FLOORS, MAX_HEAT, type Gear, type MetaState, type RunState } from '@/lib/game/types';
import Board from './Board';
import MenuView, { type MenuModel, type MenuOption } from './MenuView';

type Screen = 'title' | 'class' | 'heat' | 'upgrades' | 'achievements' | 'codex' | 'help' | 'run';
type TargetPurpose = 'attack' | 'skill' | 'item' | 'act' | 'mercy';
type Mode =
  | { kind: 'none' }
  | { kind: 'menu'; menu: 'skills' | 'items' | 'pause' | 'sheet' | 'help' | 'abandon' }
  | { kind: 'acts'; uid: number }
  | { kind: 'target'; purpose: TargetPurpose; ref: number; targets: number[]; index: number };
type GameKey = 'up' | 'down' | 'left' | 'right' | 'enter' | 'back' | 'sheet' | 'exit' | number;
type SaveState = 'saved' | 'saving' | 'offline';

const KEY_MAP: Record<string, GameKey> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'enter',
  Escape: 'back',
  Backspace: 'back',
  '0': 'back',
  '#': 'sheet',
  '*': 'exit',
};

const HEAT_DESC = [
  'Standard run',
  'Foes +10% HP',
  'Foes +1 ATK',
  '+1 foe per floor',
  'Foes +1 ATK',
  'Shops cost more',
  '+1 foe per floor',
  'Campfires heal less',
  'Foes +1 ATK',
  '+1 foe per floor',
  'The true Echo',
];

const HELP_LINES = [
  'Arrows move. Enemies act after you end your turn.',
  'Red tiles show where foes will hit next. Marked lines sweep two turns later.',
  'Burn/Poison/Bleed tick each turn. Weak cuts damage, Vulnerable raises it.',
  '8 Surge spends 3 charges: AoE burst, +2 AP, and every relic effect at once.',
  '9 Stance cycles Steady → Aggressive → Reckless: more ATK, more danger.',
  'Winding-up bosses detonate next turn: leave the marked tiles or land a 4+ hit.',
  '1 Attack · 2 Skill · 3 Item · 4 ACT · 5 MERCY · 6 Guard · 7 End turn',
  'Attacks and skills cost AP. Guard halves damage.',
  'ACT raises trust. At 100% a foe turns gold and can be spared.',
  'Enter descends stairs once the floor is clear.',
  '0 menu/back · # character · * save & exit',
  'Sparing and killing both shape your ending.',
  'Chests and bosses hide relics. Achievements pay echoes.',
];

function gearLine(gear: Gear | null): string {
  if (!gear) return 'Empty';
  const stats = [
    gear.atk ? `ATK+${gear.atk}` : '',
    gear.def ? `DEF+${gear.def}` : '',
    gear.hp ? `HP+${gear.hp}` : '',
    ...gear.affixes.map(
      (affix) =>
        `${AFFIX_LABEL[affix.id]} ${affix.value}${PERCENT_AFFIXES.includes(affix.id) ? '%' : ''}`,
    ),
  ].filter(Boolean);
  return `${RARITY_PREFIX[gear.rarity]}${gear.name}${stats.length ? ` (${stats.join(', ')})` : ''}`;
}

interface Props {
  initial: LoadResult;
  onExit: () => void;
}

export default function GameSession({ initial, onExit }: Props) {
  const [meta, setMeta] = useState<MetaState>(initial.meta);
  const [run, setRun] = useState<RunState | null>(initial.run);
  const [screen, setScreen] = useState<Screen>(initial.run ? 'run' : 'title');
  const [mode, setMode] = useState<Mode>({ kind: 'none' });
  const [cursor, setCursor] = useState(0);
  const [pendingClass, setPendingClass] = useState('wanderer');
  const [notice, setNotice] = useState('');
  const [saveState, setSaveState] = useState<SaveState>(initial.cloud ? 'saved' : 'offline');
  const [fxKey, setFxKey] = useState(0);
  const skipFirstSave = useRef(true);
  // Always points at the newest state, including between renders.
  const latest = useRef({ meta, run });
  latest.current = { meta, run };

  useEffect(() => {
    // Snapshot immediately; the debounced cloud write may never get the chance
    // to finish if the tab is closed right after a move.
    rememberLocal(meta, run);
    if (skipFirstSave.current) {
      skipFirstSave.current = false;
      return;
    }
    if (!initial.cloud) return;
    const timer = window.setTimeout(() => {
      setSaveState('saving');
      void saveGame(meta, run).then((ok) => setSaveState(ok ? 'saved' : 'offline'));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [meta, run, initial.cloud]);

  // Feature-phone browsers often discard a tab without firing a clean exit.
  useEffect(() => {
    const flush = () => {
      const current = latest.current;
      rememberLocal(current.meta, current.run);
      if (initial.cloud) void saveGame(current.meta, current.run);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [initial.cloud]);

  const goScreen = (next: Screen, nextCursor = 0) => {
    setScreen(next);
    setCursor(nextCursor);
    setNotice('');
  };

  const setModeAndCursor = (next: Mode) => {
    setMode(next);
    setCursor(0);
  };

  const apply = (next: RunState) => {
    // No-op actions (e.g. walking into a wall) return the very same state.
    // Don't remount the board in that case, or old FX and shake replay.
    if (next !== latest.current.run) setFxKey((key) => key + 1);
    setRun(next);
    setMode({ kind: 'none' });
    setCursor(0);
    setNotice('');
  };

  const exitGame = () => {
    const current = latest.current;
    rememberLocal(current.meta, current.run);
    if (initial.cloud) void saveGame(current.meta, current.run);
    onExit();
  };

  const endRunToCamp = (finished: RunState) => {
    const next = applyRunEnd(meta, finished);
    const fresh = ACHIEVEMENTS.filter(
      (entry) => next.achievements.includes(entry.id) && !meta.achievements.includes(entry.id),
    );
    setMeta(next);
    setRun(null);
    setMode({ kind: 'none' });
    setScreen('title');
    setCursor(0);
    setNotice(fresh.length ? `Achievement: ${fresh.map((entry) => entry.name).join(', ')}!` : '');
  };

  const startRun = (classId: string, heat: number) => {
    let base = meta;
    if (run) base = applyRunEnd(meta, run);
    const played = base.classesPlayed.includes(classId)
      ? base.classesPlayed
      : [...base.classesPlayed, classId];
    base = { ...base, lastHeat: heat, classesPlayed: played };
    if (played.length >= CLASSES.length && !base.achievements.includes('allclasses')) {
      const reward = ACHIEVEMENTS.find((entry) => entry.id === 'allclasses');
      if (reward) {
        base = {
          ...base,
          echoes: base.echoes + reward.echoes,
          achievements: [...base.achievements, 'allclasses'],
        };
      }
    }
    setMeta(base);
    setRun(newRun(base, classId, heat, newSeed()));
    setMode({ kind: 'none' });
    goScreen('run');
  };

  /* ---------- explore actions ---------- */

  const startTarget = (current: RunState, purpose: TargetPurpose, ref: number, range: number) => {
    let found = enemiesInRange(current, range);
    if (purpose === 'mercy') found = [...found].sort((a, b) => Number(canSpare(b)) - Number(canSpare(a)));
    if (!found.length) {
      setMode({ kind: 'none' });
      setNotice('No target in range.');
      return;
    }
    setNotice('');
    setMode({ kind: 'target', purpose, ref, targets: found.map((enemy) => enemy.uid), index: 0 });
  };

  const confirmTarget = (current: RunState, target: Extract<Mode, { kind: 'target' }>) => {
    const uid = target.targets[target.index];
    if (target.purpose === 'attack') apply(attack(current, uid));
    else if (target.purpose === 'skill') apply(useSkill(current, target.ref, uid));
    else if (target.purpose === 'item') apply(useItem(current, target.ref, uid));
    else if (target.purpose === 'mercy') apply(mercy(current, uid));
    else setModeAndCursor({ kind: 'acts', uid });
  };

  const doAction = (current: RunState, action: number) => {
    setNotice('');
    if (action === 1) {
      const adjacent = enemiesInRange(current, 1);
      if (adjacent.length === 1) apply(attack(current, adjacent[0].uid));
      else startTarget(current, 'attack', 0, 1);
    } else if (action === 2) {
      setModeAndCursor({ kind: 'menu', menu: 'skills' });
    } else if (action === 3) {
      if (!current.player.items.length) setNotice('No items.');
      else setModeAndCursor({ kind: 'menu', menu: 'items' });
    } else if (action === 4) {
      startTarget(current, 'act', 0, 5);
    } else if (action === 5) {
      startTarget(current, 'mercy', 0, 99);
    } else if (action === 6) {
      apply(guard(current));
    } else if (action === 7) {
      apply(wait(current));
    } else if (action === 8) {
      const next = surge(current);
      if (next === current) setNotice(`Need ${SURGE_COST} surge.`);
      else apply(next);
    } else if (action === 9) {
      apply(cycleStance(current));
    }
  };

  const tryDescend = (current: RunState) => {
    const { x, y } = current.player;
    if (tileAt(current, x, y) !== '>') {
      setNotice('Find the stairs (>) to descend.');
      return;
    }
    const next = descend(current);
    if (next === current) setNotice('Clear the floor first.');
    else apply(next);
  };

  /* ---------- menus ---------- */

  const titleMenu = (): MenuModel => {
    const options: MenuOption[] = [];
    if (run) options.push({ label: 'Continue run', hint: `Floor ${run.floor}`, onSelect: () => goScreen('run') });
    options.push(
      {
        label: run ? 'New run' : 'Start run',
        hint: run ? 'Abandons the current run' : 'Choose a class',
        onSelect: () => goScreen('class'),
      },
      { label: 'Upgrades', hint: `${meta.echoes} echoes`, onSelect: () => goScreen('upgrades') },
      {
        label: 'Achievements',
        hint: `${meta.achievements.length}/${ACHIEVEMENTS.length} · echo rewards`,
        onSelect: () => goScreen('achievements'),
      },
      { label: 'Codex', hint: `${meta.codex.length}/${ALL_ENEMIES.length} foes`, onSelect: () => goScreen('codex') },
      { label: 'How to play', onSelect: () => goScreen('help') },
      { label: 'Exit to search', onSelect: exitGame },
    );
    return {
      title: 'Echo Run',
      body: [
        `Echoes ${meta.echoes} · Runs ${meta.runs} · Wins ${meta.wins}`,
        `Best floor ${meta.bestFloor}/${FLOORS} · Heat ${meta.heatUnlocked}/${MAX_HEAT}`,
        `Achievements ${meta.achievements.length}/${ACHIEVEMENTS.length}`,
        ...(initial.cloud ? [] : ['Cloud unavailable: progress is kept on this device.']),
      ],
      options,
      onBack: exitGame,
      backLabel: 'exit',
    };
  };

  const classMenu = (): MenuModel => ({
    title: 'Choose a class',
    body: [`Echoes ${meta.echoes}`],
    options: CLASSES.map((def) => {
      const owned = meta.classes.includes(def.id);
      return {
        label: owned ? def.name : `${def.name} (locked)`,
        hint: owned
          ? `${def.desc} HP ${def.hp} ATK ${def.atk} AP ${def.ap}`
          : `Unlock for ${def.cost} echoes`,
        onSelect: () => {
          if (!owned) {
            const next = unlockClass(meta, def.id);
            if (next === meta) setNotice(`Need ${def.cost} echoes.`);
            else {
              setMeta(next);
              setNotice(`${def.name} unlocked.`);
            }
            return;
          }
          if (meta.heatUnlocked > 0) {
            setPendingClass(def.id);
            goScreen('heat', Math.min(meta.lastHeat, meta.heatUnlocked));
          } else {
            startRun(def.id, 0);
          }
        },
      };
    }),
    onBack: () => goScreen('title'),
  });

  const heatMenu = (): MenuModel => ({
    title: 'Heat',
    body: ['Higher heat adds danger and multiplies echoes.'],
    options: Array.from({ length: meta.heatUnlocked + 1 }, (_, heat) => ({
      label: `Heat ${heat}`,
      hint: `${heat > 1 ? 'All previous, ' : ''}${HEAT_DESC[heat]} · +${heat * 15}% echoes`,
      onSelect: () => startRun(pendingClass, heat),
    })),
    onBack: () => goScreen('class'),
  });

  const upgradesMenu = (): MenuModel => ({
    title: 'Upgrades',
    body: [`Echoes ${meta.echoes}`],
    options: UPGRADES.map((def) => {
      const level = meta.upgrades[def.id] ?? 0;
      const maxed = level >= def.max;
      const cost = upgradeCost(def, level);
      return {
        label: `${def.name} ${level}/${def.max}`,
        hint: `${def.desc} · ${maxed ? 'MAX' : `${cost} echoes`}`,
        disabled: maxed,
        onSelect: () => {
          const next = buyUpgrade(meta, def.id);
          if (next === meta) setNotice(maxed ? 'Already maxed.' : `Need ${cost} echoes.`);
          else {
            setMeta(next);
            setNotice(`${def.name} upgraded.`);
          }
        },
      };
    }),
    onBack: () => goScreen('title'),
  });

  const achievementsMenu = (): MenuModel => {
    const entries = ACHIEVEMENTS.map((entry) => {
      const done = meta.achievements.includes(entry.id);
      return {
        label: done ? `✓ ${entry.name}` : entry.name,
        detail: [`${done ? 'Unlocked' : 'Locked'} · +${entry.echoes} echoes`, entry.desc],
      };
    });
    const current = entries[Math.min(cursor, entries.length - 1)];
    return {
      title: `Achievements ${meta.achievements.length}/${ACHIEVEMENTS.length}`,
      body: current?.detail,
      options: entries.map((entry) => ({ label: entry.label, onSelect: () => {} })),
      onBack: () => goScreen('title'),
    };
  };

  const codexMenu = (): MenuModel => {
    const entries = [
      ...ALL_ENEMIES.map((def) => {
        const seen = meta.codex.includes(def.id);
        return {
          label: seen ? `${def.glyph} ${def.name}${def.boss ? ' (boss)' : ''}` : '???',
          detail: seen ? [def.lore, `Spare: ${def.spare}`] : ['Not yet met.'],
        };
      }),
      ...ENDINGS.map((ending) => {
        const seen = meta.endings.includes(ending.id);
        return {
          label: seen ? `Ending: ${ending.title}` : 'Ending: ???',
          detail: seen ? [ending.text] : ['Not yet reached.'],
        };
      }),
    ];
    const current = entries[Math.min(cursor, entries.length - 1)];
    return {
      title: `Codex ${meta.codex.length}/${ALL_ENEMIES.length}`,
      body: current?.detail,
      options: entries.map((entry) => ({ label: entry.label, onSelect: () => {} })),
      onBack: () => goScreen('title'),
    };
  };

  const helpMenu = (onBack: () => void): MenuModel => ({
    title: 'How to play',
    body: HELP_LINES,
    options: [{ label: 'Back', onSelect: onBack }],
    onBack,
  });

  const sheetMenu = (current: RunState): MenuModel => {
    const player = current.player;
    const cls = CLASSES.find((def) => def.id === player.classId);
    return {
      title: `${cls?.name ?? 'Hero'} · Lv ${player.level}`,
      body: [
        `HP ${player.hp}/${maxHpOf(player)} · ATK ${atkOf(player)} · DEF ${defOf(player)} · AP ${player.maxAp}`,
        `XP ${player.xp}/${xpNeed(player.level)} · Gold ${player.gold} · Heat ${current.heat}`,
        `Weapon: ${gearLine(player.gear.weapon)}`,
        `Armor: ${gearLine(player.gear.armor)}`,
        `Charm: ${gearLine(player.gear.charm)}`,
        `Skills: ${player.skills.map((slot) => SKILL_BY_ID[slot.id]?.name ?? slot.id).join(', ') || 'none'}`,
        `Kills ${current.kills + current.bossKills} · Spares ${current.spares + current.bossSpares}`,
        `Stance ${STANCES[player.stance].name} · Surge ${player.surge}/${player.maxSurge} (key 8)`,
        ...(current.relics.length
          ? current.relics.map(
              (id) => `Relic: ${RELIC_BY_ID[id]?.name ?? id} — ${RELIC_BY_ID[id]?.desc ?? ''}`,
            )
          : ['Relics: none']),
        `Status: ${statusSummary(player) || 'none'}`,
      ],
      options: [{ label: 'Back', onSelect: () => setModeAndCursor({ kind: 'none' }) }],
      onBack: () => setModeAndCursor({ kind: 'none' }),
    };
  };

  const runMenu = (current: RunState): MenuModel | null => {
    const back = () => setModeAndCursor({ kind: 'none' });
    switch (current.phase) {
      case 'levelup':
        return {
          title: `Level ${current.player.level}!`,
          body: ['Choose a reward.'],
          options: current.offers.map((code, index) => ({
            label: offerLabel(code),
            onSelect: () => apply(chooseLevel(current, index)),
          })),
        };
      case 'chest': {
        const gear = current.chest;
        const equipped = gear ? current.player.gear[gear.slot] : null;
        return {
          title: 'Chest',
          body: [
            `Found: ${gearLine(gear)}`,
            `Current ${gear?.slot ?? ''}: ${gearLine(equipped)}`,
            ...(current.chestRelic
              ? [
                  `Also: ${RELIC_BY_ID[current.chestRelic]?.name ?? current.chestRelic} — ${RELIC_BY_ID[current.chestRelic]?.desc ?? ''} (yours either way)`,
                ]
              : []),
          ],
          options: [
            { label: 'Equip', onSelect: () => apply(takeChest(current, true)) },
            { label: 'Sell', hint: 'Turn it into gold', onSelect: () => apply(takeChest(current, false)) },
          ],
        };
      }
      case 'shop':
        return {
          title: 'Shop',
          body: [`Gold ${current.player.gold}`],
          options: [
            ...current.shop.map((offer, index) => {
              const label =
                offer.kind === 'item'
                  ? (ITEM_BY_ID[offer.itemId ?? '']?.name ?? 'Item')
                  : offer.kind === 'gear'
                    ? gearLine(offer.gear ?? null)
                    : 'Mend 50% HP';
              const desc = offer.kind === 'item' ? ITEM_BY_ID[offer.itemId ?? '']?.desc : offer.gear?.slot;
              return {
                label,
                hint: `${offer.price}g${desc ? ` · ${desc}` : ''}`,
                disabled: offer.price > current.player.gold,
                onSelect: () => {
                  const next = buy(current, index);
                  if (next === current) setNotice('Not enough gold or bag full.');
                  else {
                    setRun(next);
                    setNotice('');
                  }
                },
              };
            }),
            { label: 'Leave', onSelect: () => apply(leave(current)) },
          ],
          onBack: () => apply(leave(current)),
          backLabel: 'leave',
        };
      case 'campfire':
        return {
          title: 'Campfire',
          body: ['The fire crackles. Choose one.'],
          options: CAMPFIRE_OPTIONS.map((label, index) => ({
            label,
            onSelect: () => apply(campfire(current, index)),
          })),
        };
      case 'event': {
        const event = EVENT_BY_ID[current.eventId ?? ''];
        return {
          title: event?.title ?? 'Event',
          body: event ? [event.text] : [],
          options: (event?.choices ?? []).map((choice, index) => ({
            label: choice.label,
            onSelect: () => apply(chooseEvent(current, index)),
          })),
        };
      }
      case 'dead':
        return {
          title: 'You fell',
          body: [
            ...current.log.slice(-2),
            `Floor ${current.floor} · Kills ${current.kills + current.bossKills} · Spares ${current.spares + current.bossSpares}`,
            `+${runEchoes(current)} echoes`,
          ],
          options: [{ label: 'Return to camp', onSelect: () => endRunToCamp(current) }],
        };
      case 'ending': {
        const ending = ENDING_BY_ID[current.ending ?? ''];
        return {
          title: ending?.title ?? 'The End',
          body: [
            ending?.text ?? '',
            `Kills ${current.kills + current.bossKills} · Spares ${current.spares + current.bossSpares}`,
            `+${runEchoes(current)} echoes`,
          ],
          options: [{ label: 'Return to camp', onSelect: () => endRunToCamp(current) }],
        };
      }
      default:
        break;
    }

    if (mode.kind === 'menu') {
      if (mode.menu === 'sheet') return sheetMenu(current);
      if (mode.menu === 'help') return helpMenu(() => setModeAndCursor({ kind: 'menu', menu: 'pause' }));
      if (mode.menu === 'skills') {
        return {
          title: `Skills · AP ${current.player.ap}`,
          options: current.player.skills.map((slot, index) => {
            const def = SKILL_BY_ID[slot.id];
            return {
              label: `${def?.name ?? slot.id}${slot.cd > 0 ? ` (${slot.cd})` : ''}`,
              hint: def?.desc,
              disabled: slot.cd > 0,
              onSelect: () => {
                if (slot.cd > 0) return setNotice('Skill is cooling down.');
                if (def?.target === 'enemy') startTarget(current, 'skill', index, skillRange(current, slot.id));
                else apply(useSkill(current, index));
              },
            };
          }),
          onBack: back,
        };
      }
      if (mode.menu === 'items') {
        return {
          title: 'Items',
          options: current.player.items.map((id, index) => {
            const def = ITEM_BY_ID[id];
            return {
              label: def?.name ?? id,
              hint: def?.desc,
              onSelect: () => {
                if (def?.target === 'enemy') startTarget(current, 'item', index, itemRange(id));
                else apply(useItem(current, index));
              },
            };
          }),
          onBack: back,
        };
      }
      if (mode.menu === 'abandon') {
        return {
          title: 'Abandon run?',
          body: [`You keep ${runEchoes(current)} echoes.`],
          options: [
            { label: 'Keep playing', onSelect: back },
            { label: 'Abandon run', onSelect: () => endRunToCamp(current) },
          ],
          onBack: back,
        };
      }
      return {
        title: 'Paused',
        body: [`${ACTS[actOf(current.floor) - 1]?.name ?? ''} · Floor ${current.floor}/${FLOORS}`],
        options: [
          { label: 'Resume', onSelect: back },
          { label: 'Character', onSelect: () => setModeAndCursor({ kind: 'menu', menu: 'sheet' }) },
          { label: 'How to play', onSelect: () => setModeAndCursor({ kind: 'menu', menu: 'help' }) },
          { label: 'Camp menu', hint: 'Run stays saved', onSelect: () => { back(); goScreen('title'); } },
          { label: 'Abandon run', onSelect: () => setModeAndCursor({ kind: 'menu', menu: 'abandon' }) },
          { label: 'Save & exit', onSelect: exitGame },
        ],
        onBack: back,
        backLabel: 'resume',
      };
    }

    if (mode.kind === 'acts') {
      const enemy = current.enemies.find((item) => item.uid === mode.uid);
      const def = enemy ? ENEMY_BY_ID[enemy.id] : undefined;
      if (!enemy || !def) return null;
      const options: MenuOption[] = [
        { label: 'Check', hint: 'Free · learn about this foe', onSelect: () => setRun(check(current, enemy.uid)) },
        ...def.acts.map((option, index) => ({
          label: option.label,
          hint: enemy.actsUsed.includes(index) ? 'Tried before' : undefined,
          onSelect: () => apply(act(current, enemy.uid, index)),
        })),
      ];
      if (canSpare(enemy)) {
        options.push({ label: 'Spare', hint: 'They are ready', onSelect: () => apply(mercy(current, enemy.uid)) });
      }
      return {
        title: `${def.name} · trust ${Math.min(100, enemy.trust)}%`,
        body: current.log.slice(-1),
        options,
        onBack: back,
      };
    }

    return null;
  };

  const currentMenu = (): MenuModel | null => {
    if (screen === 'title') return titleMenu();
    if (screen === 'class') return classMenu();
    if (screen === 'heat') return heatMenu();
    if (screen === 'upgrades') return upgradesMenu();
    if (screen === 'achievements') return achievementsMenu();
    if (screen === 'codex') return codexMenu();
    if (screen === 'help') return helpMenu(() => goScreen('title'));
    if (run) return runMenu(run);
    return titleMenu();
  };

  const menu = currentMenu();

  const pick = (index: number) => {
    const option = menu?.options[index];
    if (!option) return;
    setCursor(index);
    option.onSelect();
  };

  /** Menus float above the game as an animated dialog, keeping the board in view. */
  const menuOverlay = (model: MenuModel) => (
    <div key={model.title} className="g-overlay" role="dialog" aria-modal="true" aria-label={model.title}>
      <div className="g-menu-panel">
        <MenuView menu={model} cursor={cursor} onPick={pick} />
        {notice && (
          <div className="g-notice g-overlay-notice" role="status" aria-live="polite">
            {notice}
          </div>
        )}
      </div>
    </div>
  );

  /* ---------- keyboard ---------- */

  const handleKey = (key: GameKey) => {
    if (key === 'exit') return exitGame();

    if (menu) {
      const count = menu.options.length;
      if (key === 'up' || key === 'left') setCursor((cursor - 1 + count) % Math.max(1, count));
      else if (key === 'down' || key === 'right') setCursor((cursor + 1) % Math.max(1, count));
      else if (key === 'enter') pick(cursor);
      else if (key === 'back') menu.onBack?.();
      else if (key === 'sheet' && run?.phase === 'explore' && screen === 'run') {
        setModeAndCursor(mode.kind === 'menu' && mode.menu === 'sheet' ? { kind: 'none' } : { kind: 'menu', menu: 'sheet' });
      } else if (typeof key === 'number' && key >= 1) pick(key - 1);
      return;
    }

    if (!run || run.phase !== 'explore') return;

    if (mode.kind === 'target') {
      const count = mode.targets.length;
      if (key === 'left' || key === 'up') setMode({ ...mode, index: (mode.index - 1 + count) % count });
      else if (key === 'right' || key === 'down') setMode({ ...mode, index: (mode.index + 1) % count });
      else if (key === 'enter') confirmTarget(run, mode);
      else if (key === 'back') {
        if (mode.purpose === 'skill') setModeAndCursor({ kind: 'menu', menu: 'skills' });
        else if (mode.purpose === 'item') setModeAndCursor({ kind: 'menu', menu: 'items' });
        else setMode({ kind: 'none' });
      }
      return;
    }

    if (key === 'up') apply(move(run, 0, -1));
    else if (key === 'down') apply(move(run, 0, 1));
    else if (key === 'left') apply(move(run, -1, 0));
    else if (key === 'right') apply(move(run, 1, 0));
    else if (key === 'enter') tryDescend(run);
    else if (key === 'back') setModeAndCursor({ kind: 'menu', menu: 'pause' });
    else if (key === 'sheet') setModeAndCursor({ kind: 'menu', menu: 'sheet' });
    else if (typeof key === 'number' && key >= 1 && key <= 9) doAction(run, key);
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let key: GameKey | undefined = KEY_MAP[event.key];
    if (key === undefined && /^[1-9]$/.test(event.key)) key = Number(event.key);
    if (key === undefined) return;
    const active = document.activeElement;
    if (key === 'enter' && active instanceof HTMLButtonElement && active.closest('.game')) return;
    event.preventDefault();
    handleKey(key);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  /* ---------- render ---------- */

  const saveLabel = saveState === 'offline' ? 'offline' : saveState === 'saving' ? 'saving…' : 'saved';
  const header = (
    <div className="g-top">
      <span className="g-brand">Echo Run</span>
      <span className={`g-save ${saveState}`}>{saveLabel}</span>
      <button type="button" className="g-exit" onMouseDown={(event) => event.preventDefault()} onClick={exitGame}>
        <span className="key-hint">*</span> Exit
      </button>
    </div>
  );

  if (screen !== 'run' || !run) {
    return (
      <section className="game" aria-label="Echo Run">
        {header}
        {menu ? menuOverlay(menu) : (
          <div className="g-notice" role="status" aria-live="polite">
            {notice}
          </div>
        )}
      </section>
    );
  }

  const player = run.player;
  const targetMode = mode.kind === 'target' ? mode : null;
  const focusUid = targetMode
    ? targetMode.targets[targetMode.index]
    : mode.kind === 'acts'
      ? mode.uid
      : ([...run.enemies].sort((a, b) => dist(a, player) - dist(b, player))[0]?.uid ?? null);
  const focus = run.enemies.find((enemy) => enemy.uid === focusUid) ?? null;
  const targetable = new Set(targetMode?.targets ?? []);
  const explore = run.phase === 'explore';
  const lastLog = run.log[run.log.length - 1] ?? '';

  const actions = ['Atk', 'Skl', 'Itm', 'Act', 'Mrc', 'Grd', 'End', 'Srg', 'Stn'];
  const purposeLabel: Record<TargetPurpose, string> = {
    attack: 'Attack',
    skill: 'Skill',
    item: 'Item',
    act: 'ACT',
    mercy: 'MERCY',
  };

  return (
    <section className="game" aria-label="Echo Run">
      {header}
      <div className="g-status">
        <span className={player.hp <= maxHpOf(player) / 3 ? 'low' : ''}>
          HP {player.hp}/{maxHpOf(player)}
          {player.shield > 0 ? ` +${player.shield}` : ''}
        </span>
        <span aria-label={`Action points ${player.ap} of ${player.maxAp}`}>
          AP {'●'.repeat(player.ap)}
          {'○'.repeat(Math.max(0, player.maxAp - player.ap))}
        </span>
        <span>F{run.floor}</span>
        <span>{player.gold}g</span>
        <span>Lv{player.level}</span>
        <span key={run.combo} className={`g-combo${comboBonus(run.combo) > 0 ? ' hot' : ''}`}>
          {run.combo > 0 ? `×${run.combo}` : '—'}
        </span>
      </div>

      <div className="g-active">
        <span className={`stance stance-${player.stance}`} title={STANCES[player.stance].desc}>
          {STANCES[player.stance].name}
        </span>
        <span className="surge" aria-label={`Surge ${player.surge} of ${player.maxSurge}`}>
          Srg {'●'.repeat(Math.min(player.surge, player.maxSurge))}
          {'○'.repeat(Math.max(0, player.maxSurge - player.surge))}
        </span>
        {run.hazard && <span className="hazard-warn">Wave {run.hazard.turns}t</span>}
      </div>

      {explore && <Board run={run} focusUid={focusUid} targetable={targetable} fxKey={fxKey} />}

      {explore && (
        <div className={`g-info${focus?.enraged ? ' enraged-line' : ''}`}>
          {focus
            ? `${ENEMY_BY_ID[focus.id]?.glyph ?? ''} ${nameOf(focus)} ${focus.hp}/${focus.maxHp} · ${describeIntent(focus)} · trust ${Math.min(100, focus.trust)}%`
            : run.cleared
              ? 'Floor clear. Find the stairs (>).'
              : 'All quiet.'}
          {focus && eliteInfo(focus) ? ` · Elite: ${eliteInfo(focus)}` : ''}
        </div>
      )}

      {explore && (statusSummary(player) || (focus && statusSummary(focus))) && (
        <div className="g-statuses" aria-label="Active status effects">
          {statusSummary(player) ? `You: ${statusSummary(player)}` : ''}
          {focus && statusSummary(focus)
            ? `${statusSummary(player) ? ' · ' : ''}${ENEMY_BY_ID[focus.id]?.glyph ?? ''} ${nameOf(focus)}: ${statusSummary(focus)}`
            : ''}
        </div>
      )}

      <ol className="g-log" aria-label="Combat log">
        {run.log.slice(-3).map((line, index) => (
          <li key={`${run.turn}-${index}`}>{line}</li>
        ))}
      </ol>
      {targetMode ? (
        <div className="g-target">
          <span>
            {purposeLabel[targetMode.purpose]}: {focus ? nameOf(focus) : ''} ({targetMode.index + 1}/
            {targetMode.targets.length})
          </span>
          <div className="g-target-buttons">
            <button type="button" className="g-act" onMouseDown={(event) => event.preventDefault()} onClick={() => handleKey('right')}>
              Next
            </button>
            <button type="button" className="g-act primary" onMouseDown={(event) => event.preventDefault()} onClick={() => confirmTarget(run, targetMode)}>
              OK
            </button>
            <button type="button" className="g-act" onMouseDown={(event) => event.preventDefault()} onClick={() => handleKey('back')}>
              0 Back
            </button>
          </div>
        </div>
      ) : (
        <div className="g-actions" role="group" aria-label="Actions">
          {actions.map((label, index) => (
            <button
              key={label}
              type="button"
              className="g-act"
              aria-keyshortcuts={String(index + 1)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => doAction(run, index + 1)}
            >
              <span className="key-hint">{index + 1}</span>
              {label}
            </button>
          ))}
          <button
            type="button"
            className="g-act"
            aria-label="Descend stairs"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => tryDescend(run)}
          >
            {'>'}
          </button>
        </div>
      )}
      <div className="g-foot">{notice || '0 menu · # stats · Enter stairs · * exit'}</div>

      {menu && menuOverlay(menu)}

      <div className="sr-only" role="status" aria-live="polite">
        {notice || lastLog}
      </div>
    </section>
  );
}
