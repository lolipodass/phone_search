'use client';

import { ENEMY_BY_ID } from '@/lib/game/data';
import { canSpare, dangerSet, enemyAt, tileAt } from '@/lib/game/engine';
import { GRID_H, GRID_W, type RunState } from '@/lib/game/types';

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

interface Props {
  run: RunState;
  focusUid: number | null;
  targetable: Set<number>;
}

export default function Board({ run, focusUid, targetable }: Props) {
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
      if (danger.has(key)) classes.push(focusDanger.has(key) ? 'danger-focus' : 'danger');

      let glyph = TILE_GLYPH[tile] ?? tile;
      if (enemy) {
        glyph = ENEMY_BY_ID[enemy.id]?.glyph ?? 'e';
        classes.push('enemy');
        if (enemy.boss) classes.push('boss');
        if (canSpare(enemy)) classes.push('calm');
        if (enemy.stun > 0) classes.push('stunned');
        if (targetable.has(enemy.uid)) classes.push('targetable');
        if (enemy.uid === focusUid) classes.push('focus');
      }
      if (isPlayer) {
        glyph = '@';
        classes.push('player');
        if (run.player.guard) classes.push('guarding');
      }
      cells.push(
        <span key={key} className={classes.join(' ')}>
          {glyph}
        </span>,
      );
    }
  }

  return (
    <div className="board" aria-hidden="true">
      {cells}
    </div>
  );
}
