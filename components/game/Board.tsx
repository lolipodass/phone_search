'use client';

import { ENEMY_BY_ID } from '@/lib/game/data';
import { canSpare, dangerSet, enemyAt, tileAt } from '@/lib/game/engine';
import { GRID_H, GRID_W, type Fx, type RunState, type StatusId } from '@/lib/game/types';

const TILE_GLYPH: Record<string, string> = {
  '.': '·',
  '#': '#',
  '>': '>',
  '~': '^',
  '$': '$',
  '+': '+',
  S: 'S',
  '?': '?',
};

const FX_CLASS: Record<Fx['kind'], string> = {
  dmg: 'fx-dmg',
  crit: 'fx-crit',
  heal: 'fx-heal',
  block: 'fx-block',
  trust: 'fx-trust',
  gold: 'fx-gold',
  xp: 'fx-xp',
};

interface Props {
  run: RunState;
  focusUid: number | null;
  targetable: Set<number>;
  fxKey: number;
}

export default function Board({ run, focusUid, targetable, fxKey }: Props) {
  const danger = dangerSet(run);
  const focused = run.enemies.find((enemy) => enemy.uid === focusUid) ?? null;
  const focusDanger = new Set((focused?.intent?.tiles ?? []).map((tile) => `${tile.x},${tile.y}`));

  const cells = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const key = `${x},${y}`;
      const tile = tileAt(run, x, y);
      const enemy = enemyAt(run, x, y);
      const isPlayer = run.player.x === x && run.player.y === y;
      const classes = ['cell', `t-${tile === '#' ? 'wall' : tile === '.' ? 'floor' : 'feature'}`];
      if (tile === '~') classes.push('spikes');
      if (run.hazard?.tiles.some((tilePos) => tilePos.x === x && tilePos.y === y)) {
        classes.push(`hazard ${run.hazard.turns <= 1 ? 'hazard-soon' : 'hazard-warn'}`);
      }
      if (danger.has(key)) classes.push(focusDanger.has(key) ? 'danger-focus' : 'danger');

      let glyph = TILE_GLYPH[tile] ?? tile;
      if (enemy) {
        glyph = ENEMY_BY_ID[enemy.id]?.glyph ?? 'e';
        classes.push('enemy');
        if (enemy.boss) classes.push('boss');
        if (enemy.elite) classes.push('elite');
        if (enemy.enraged) classes.push('enraged');
        if (enemy.charged || enemy.intent?.charge) classes.push('charging');
        if (canSpare(enemy)) classes.push('calm');
        if (enemy.stun > 0) classes.push('stunned');
        for (const id of Object.keys(enemy.statuses) as StatusId[]) {
          if ((enemy.statuses[id]?.turns ?? 0) > 0) classes.push(`status-${id}`);
        }
        if (targetable.has(enemy.uid)) classes.push('targetable');
        if (enemy.uid === focusUid) classes.push('focus');
      }
      if (isPlayer) {
        glyph = '@';
        classes.push('player');
        if (run.player.guard) classes.push('guarding');
        for (const id of Object.keys(run.player.statuses) as StatusId[]) {
          if ((run.player.statuses[id]?.turns ?? 0) > 0) classes.push(`you-status-${id}`);
        }
      }
      cells.push(
        <span key={key} className={classes.join(' ')}>
          {glyph}
        </span>,
      );
    }
  }

  const sparks = run.fx.map((entry) => (
    <span
      key={entry.id}
      className={`fx ${FX_CLASS[entry.kind]}`}
      style={{
        left: `${((entry.x + 0.5) / GRID_W) * 100}%`,
        top: `${((entry.y + 0.3) / GRID_H) * 100}%`,
      }}
    >
      {entry.text}
    </span>
  ));

  return (
    <div
      key={fxKey}
      className={`board${run.shake > 0 ? ` shake shake-${Math.min(3, run.shake)}` : ''}`}
      aria-hidden="true"
    >
      {cells}
      {sparks}
    </div>
  );
}
